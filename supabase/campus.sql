-- ============================================================
-- Campus (2026-12-04)
-- À lancer dans Supabase > SQL Editor, APRÈS school_admin_5.sql.
-- Peut être relancé sans risque.
--
-- - une école a un ou plusieurs campus (ex. ESME : Paris, Lille, Bordeaux, Lyon),
--   indiqués à l'inscription puis gérés dans « Réglages » de l'Espace école
-- - un étudiant appartient à un campus de son école (modifiable dans ses Paramètres)
-- - une association est présente sur un ou plusieurs campus de son école
-- Les campus sont transmis à l'inscription via les métadonnées :
--   école       : school_campuses        (tableau JSON de noms, ex. ["Paris","Lille"])
--   étudiant    : campus_id              (UUID)
--   organisateur: association_campus_ids (UUID séparés par des virgules, nouvelle asso)
-- ============================================================


-- ============================================================
-- 1. Tables
-- ============================================================

CREATE TABLE IF NOT EXISTS public.school_campuses (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id  UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  name       TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 80),
  position   INT  NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS school_campuses_name_unique ON public.school_campuses (school_id, lower(trim(name)));
ALTER TABLE public.school_campuses ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.association_campuses (
  association_id UUID NOT NULL REFERENCES public.associations(id) ON DELETE CASCADE,
  campus_id      UUID NOT NULL REFERENCES public.school_campuses(id) ON DELETE CASCADE,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (association_id, campus_id)
);
CREATE INDEX IF NOT EXISTS association_campuses_campus_idx ON public.association_campuses (campus_id);
ALTER TABLE public.association_campuses ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS campus_id UUID REFERENCES public.school_campuses(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS profiles_campus_idx ON public.profiles (campus_id);


-- ============================================================
-- 2. Garde-fous
-- ============================================================

-- Profil : le campus doit appartenir à l'école du profil. Si l'école change
-- (join_school, retrait par l'école…), l'ancien campus est effacé.
-- Nom « profiles_validate_campus » : s'exécute après profiles_protect_school (ordre alphabétique).
CREATE OR REPLACE FUNCTION public.profiles_validate_campus()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.campus_id IS NULL THEN RETURN NEW; END IF;
  IF NEW.school_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.school_campuses c WHERE c.id = NEW.campus_id AND c.school_id = NEW.school_id
  ) THEN
    RETURN NEW;
  END IF;
  -- Campus devenu invalide parce que l'école a changé : on l'efface sans erreur.
  IF TG_OP = 'UPDATE' AND NEW.school_id IS DISTINCT FROM OLD.school_id
     AND NEW.campus_id IS NOT DISTINCT FROM OLD.campus_id THEN
    NEW.campus_id := NULL;
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'campus_not_found';
END;
$$;
DROP TRIGGER IF EXISTS profiles_validate_campus ON public.profiles;
CREATE TRIGGER profiles_validate_campus BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.profiles_validate_campus();

-- Association ↔ campus : le campus doit être un campus de l'école de l'association.
CREATE OR REPLACE FUNCTION public.association_campuses_check()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.associations a
    JOIN public.school_campuses c ON c.school_id = a.school_id
    WHERE a.id = NEW.association_id AND c.id = NEW.campus_id
  ) THEN
    RAISE EXCEPTION 'campus_not_found';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS association_campuses_check ON public.association_campuses;
CREATE TRIGGER association_campuses_check BEFORE INSERT OR UPDATE ON public.association_campuses
  FOR EACH ROW EXECUTE FUNCTION public.association_campuses_check();

-- Peut gérer les campus d'une association : l'école, l'admin plateforme,
-- ou un organisateur validé de cette association.
CREATE OR REPLACE FUNCTION public.can_manage_association(_association_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_role(auth.uid(), 'admin')
    OR EXISTS (SELECT 1 FROM public.associations a
               WHERE a.id = _association_id AND public.is_school_admin(a.school_id))
    OR EXISTS (SELECT 1 FROM public.profiles p
               WHERE p.id = auth.uid() AND p.association_id = _association_id
                 AND p.membership_status = 'approved');
$$;
REVOKE EXECUTE ON FUNCTION public.can_manage_association(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_manage_association(UUID) TO authenticated;


-- ============================================================
-- 3. Inscription : campus transmis dans les métadonnées
-- ============================================================
-- Trigger séparé de handle_new_user (non modifié). Son nom le fait passer
-- après on_auth_user_created (ordre alphabétique) : profil, école et association existent déjà.
CREATE OR REPLACE FUNCTION public.handle_new_user_campus()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _meta      JSONB := COALESCE(NEW.raw_user_meta_data, '{}'::jsonb);
  _type      TEXT  := COALESCE(_meta->>'account_type', _meta->>'role', 'participant');
  _uuid_re   CONSTANT TEXT := '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$';
  _school_id UUID;
  _assoc_id  UUID;
  _names     JSONB;
  _name      TEXT;
  _pos       INT := 0;
  _cid       TEXT;
BEGIN
  IF _type = 'school' THEN
    SELECT id INTO _school_id FROM public.schools WHERE created_by = NEW.id ORDER BY created_at DESC LIMIT 1;
    IF _school_id IS NULL THEN RETURN NEW; END IF;
    BEGIN
      _names := (_meta->>'school_campuses')::jsonb;
    EXCEPTION WHEN OTHERS THEN _names := NULL;
    END;
    IF _names IS NULL OR jsonb_typeof(_names) <> 'array' THEN RETURN NEW; END IF;
    FOR _name IN SELECT left(trim(value), 80) FROM jsonb_array_elements_text(_names) LOOP
      CONTINUE WHEN _name = '';
      EXIT WHEN _pos >= 30;
      INSERT INTO public.school_campuses (school_id, name, position)
      VALUES (_school_id, _name, _pos)
      ON CONFLICT DO NOTHING;
      _pos := _pos + 1;
    END LOOP;
    RETURN NEW;
  END IF;

  -- Étudiant / organisateur : campus personnel, s'il est bien sur l'école rattachée.
  IF _meta->>'campus_id' ~ _uuid_re THEN
    UPDATE public.profiles p SET campus_id = (_meta->>'campus_id')::uuid
    WHERE p.id = NEW.id AND EXISTS (
      SELECT 1 FROM public.school_campuses c WHERE c.id = (_meta->>'campus_id')::uuid AND c.school_id = p.school_id
    );
  END IF;

  -- Organisateur qui vient de créer son association : ses campus.
  IF _type = 'organizer' AND COALESCE(_meta->>'association_campus_ids', '') <> '' THEN
    SELECT a.id INTO _assoc_id FROM public.associations a
    JOIN public.profiles p ON p.association_id = a.id
    WHERE p.id = NEW.id AND a.created_by = NEW.id;
    IF _assoc_id IS NOT NULL THEN
      FOREACH _cid IN ARRAY string_to_array(_meta->>'association_campus_ids', ',') LOOP
        _cid := trim(_cid);
        CONTINUE WHEN _cid !~ _uuid_re;
        INSERT INTO public.association_campuses (association_id, campus_id)
        SELECT _assoc_id, c.id FROM public.school_campuses c
        JOIN public.associations a ON a.id = _assoc_id AND a.school_id = c.school_id
        WHERE c.id = _cid::uuid
        ON CONFLICT DO NOTHING;
      END LOOP;
    END IF;
  END IF;

  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RETURN NEW; -- un campus mal renseigné ne bloque jamais l'inscription (modifiable ensuite)
END;
$$;
REVOKE EXECUTE ON FUNCTION public.handle_new_user_campus() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS on_auth_user_created_campus ON auth.users;
CREATE TRIGGER on_auth_user_created_campus AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user_campus();


-- ============================================================
-- 4. Règles d'accès (RLS)
-- ============================================================

-- Campus : publics pour les écoles validées (liste à l'inscription) ; l'école gère les siens.
DROP POLICY IF EXISTS "school_campuses_select_public" ON public.school_campuses;
CREATE POLICY "school_campuses_select_public" ON public.school_campuses FOR SELECT TO anon
  USING (EXISTS (SELECT 1 FROM public.schools s WHERE s.id = school_id AND s.status = 'active'));
DROP POLICY IF EXISTS "school_campuses_select_auth" ON public.school_campuses;
CREATE POLICY "school_campuses_select_auth" ON public.school_campuses FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.schools s WHERE s.id = school_id AND s.status = 'active')
    OR public.is_school_admin(school_id)
    OR public.has_role(auth.uid(), 'admin')
  );
DROP POLICY IF EXISTS "school_campuses_insert" ON public.school_campuses;
CREATE POLICY "school_campuses_insert" ON public.school_campuses FOR INSERT TO authenticated
  WITH CHECK (public.is_school_admin(school_id) OR public.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "school_campuses_update" ON public.school_campuses;
CREATE POLICY "school_campuses_update" ON public.school_campuses FOR UPDATE TO authenticated
  USING (public.is_school_admin(school_id) OR public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.is_school_admin(school_id) OR public.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "school_campuses_delete" ON public.school_campuses;
CREATE POLICY "school_campuses_delete" ON public.school_campuses FOR DELETE TO authenticated
  USING (public.is_school_admin(school_id) OR public.has_role(auth.uid(), 'admin'));

-- Campus des associations : publics ; l'école, l'admin et les organisateurs validés de l'asso les gèrent.
DROP POLICY IF EXISTS "association_campuses_select" ON public.association_campuses;
CREATE POLICY "association_campuses_select" ON public.association_campuses FOR SELECT TO anon, authenticated
  USING (true);
DROP POLICY IF EXISTS "association_campuses_insert" ON public.association_campuses;
CREATE POLICY "association_campuses_insert" ON public.association_campuses FOR INSERT TO authenticated
  WITH CHECK (public.can_manage_association(association_id));
DROP POLICY IF EXISTS "association_campuses_delete" ON public.association_campuses;
CREATE POLICY "association_campuses_delete" ON public.association_campuses FOR DELETE TO authenticated
  USING (public.can_manage_association(association_id));

GRANT SELECT ON public.school_campuses, public.association_campuses TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.school_campuses TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.association_campuses TO authenticated;
