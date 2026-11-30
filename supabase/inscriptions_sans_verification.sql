-- Inscriptions sans vérification étudiante (2026-11-30)
-- Nouvelle règle : un compte non vérifié peut s'inscrire (et rejoindre la liste d'attente)
-- à tous les événements qui ne sont pas « privé ». Les événements privés restent réservés
-- aux étudiants vérifiés de l'école.
-- Les organisateurs n'ont plus besoin d'être vérifiés pour créer un événement : il suffit d'être
-- rattaché à une école (qui valide l'asso et le rattachement).
-- Remplace check_registration_allowed (school_admin_2.sql), join_waitlist (waitlist.sql)
-- et le trigger events_require_verified (student_verification.sql).
-- À exécuter dans l'éditeur SQL de Supabase. Idempotent.

-- 1. Inscriptions --------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.check_registration_allowed()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  ev RECORD;
BEGIN
  IF auth.uid() IS NULL OR public.has_role(auth.uid(), 'admin') THEN
    RETURN NEW;
  END IF;
  SELECT status, approval_status, school_id, school INTO ev FROM public.events WHERE id = NEW.event_id;

  IF ev.approval_status NOT IN ('not_required', 'approved') THEN
    RAISE EXCEPTION 'event_not_available';
  END IF;
  -- Seuls les événements privés demandent d'être membre vérifié de l'école.
  IF ev.status = 'private' THEN
    IF NOT public.can_see_private_event(ev.school_id, ev.school)
       OR NOT public.is_verified(auth.uid()) THEN
      RAISE EXCEPTION 'event_private' USING HINT = 'Événement réservé aux étudiants vérifiés de l''école.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.check_registration_allowed() FROM PUBLIC, anon, authenticated;

-- 2. Liste d'attente -----------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.join_waitlist(_event_id UUID)
RETURNS JSON LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
#variable_conflict use_column
DECLARE
  _uid    UUID := auth.uid();
  _ev     RECORD;
  _free   INTEGER;
  _offers INTEGER;
  _entry  RECORD;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;

  SELECT * INTO _ev FROM public.events WHERE id = _event_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'event_not_found'; END IF;
  -- Vérification exigée seulement pour les événements privés (école).
  IF _ev.status = 'private' AND NOT public.is_verified(_uid) THEN RAISE EXCEPTION 'account_not_verified'; END IF;
  IF _ev.status NOT IN ('published', 'private') THEN RAISE EXCEPTION 'event_closed'; END IF;
  IF _ev.starts_at <= now() THEN RAISE EXCEPTION 'event_started'; END IF;
  IF _ev.status = 'private' AND NOT EXISTS (
       SELECT 1 FROM public.profiles p
        WHERE p.id = _uid AND p.school <> '' AND lower(trim(p.school)) = lower(trim(_ev.school))) THEN
    RAISE EXCEPTION 'private_event';
  END IF;

  IF EXISTS (SELECT 1 FROM public.registrations
              WHERE event_id = _event_id AND user_id = _uid AND guest_email IS NULL
                AND status IN ('pending', 'registered', 'attended')) THEN
    RAISE EXCEPTION 'already_registered';
  END IF;

  _free := public.event_raw_free_spots(_event_id);
  SELECT count(*) INTO _offers FROM public.waitlist WHERE event_id = _event_id AND status = 'offered';
  IF _free IS NULL OR _free - _offers > 0 THEN RAISE EXCEPTION 'event_not_full'; END IF;

  -- Revenir après avoir quitté / laissé expirer : retour en fin de file.
  INSERT INTO public.waitlist AS w (event_id, user_id, priority)
  VALUES (_event_id, _uid, CASE WHEN public.is_association_member(_uid, _event_id) THEN 1 ELSE 0 END)
  ON CONFLICT (event_id, user_id) DO UPDATE
     SET status = 'waiting',
         position = nextval('public.waitlist_position_seq'),
         priority = EXCLUDED.priority,
         joined_at = now(),
         offered_at = NULL, offer_expires_at = NULL, offer_notified_at = NULL, responded_at = NULL
   WHERE w.status IN ('accepted', 'expired', 'left');

  SELECT id, status INTO _entry FROM public.waitlist WHERE event_id = _event_id AND user_id = _uid;
  RETURN json_build_object('status', _entry.status, 'rank', public.waitlist_rank(_entry.id));
END;
$$;

-- 3. Création d'événements -------------------------------------------------------------
-- Les organisateurs n'ont plus à vérifier un email d'école (une asso peut avoir son propre
-- Gmail) : c'est l'école qui valide l'association et le rattachement (events_school_scope).
-- On remplace donc le verrou « compte vérifié » par « rattaché à une école ».
CREATE OR REPLACE FUNCTION public.require_event_school()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  r RECORD;
BEGIN
  IF auth.uid() IS NULL OR public.has_role(auth.uid(), 'admin') THEN
    RETURN NEW;
  END IF;
  SELECT * INTO r FROM public.organizer_scope(NEW.organizer_id);
  IF r.school_id IS NULL THEN
    RAISE EXCEPTION 'school_required' USING HINT = 'Rattache-toi à ton école dans Paramètres.';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.require_event_school() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS events_require_verified ON public.events;
DROP TRIGGER IF EXISTS events_require_school ON public.events;
CREATE TRIGGER events_require_school
  BEFORE INSERT ON public.events
  FOR EACH ROW EXECUTE FUNCTION public.require_event_school();
