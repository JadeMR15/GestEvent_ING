-- ============================================================
-- Bannière des écoles — 2026-11-20
-- À lancer APRÈS school_admin_2.sql (utilise is_school_admin et has_role).
-- Affichée à droite de l'en-tête de l'Espace école, en fondu jusqu'au nom.
-- Fichiers rangés par école : school-banners/<school_id>/banner-<horodatage>.<ext>
-- Modifiable par les administrateurs de l'école et l'équipe Plav'.
-- ============================================================

ALTER TABLE public.schools ADD COLUMN IF NOT EXISTS banner_path TEXT;

-- Bucket public (simple image décorative), 5 Mo, images uniquement.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('school-banners', 'school-banners', true, 5242880,
        ARRAY['image/png', 'image/jpeg', 'image/webp'])
ON CONFLICT (id) DO UPDATE SET public = true, file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "school_banners_insert" ON storage.objects;
CREATE POLICY "school_banners_insert" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'school-banners'
    AND (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
    AND (public.is_school_admin(((storage.foldername(name))[1])::uuid) OR public.has_role(auth.uid(), 'admin')));
DROP POLICY IF EXISTS "school_banners_update" ON storage.objects;
CREATE POLICY "school_banners_update" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'school-banners'
    AND (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
    AND (public.is_school_admin(((storage.foldername(name))[1])::uuid) OR public.has_role(auth.uid(), 'admin')));
DROP POLICY IF EXISTS "school_banners_delete" ON storage.objects;
CREATE POLICY "school_banners_delete" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'school-banners'
    AND (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
    AND (public.is_school_admin(((storage.foldername(name))[1])::uuid) OR public.has_role(auth.uid(), 'admin')));

CREATE OR REPLACE FUNCTION public.set_school_banner(_school_id UUID, _path TEXT)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT (public.is_school_admin(_school_id) OR public.has_role(auth.uid(), 'admin')) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  IF _path IS NOT NULL AND split_part(_path, '/', 1) <> _school_id::text THEN
    RAISE EXCEPTION 'invalid_path';
  END IF;
  UPDATE public.schools SET banner_path = _path WHERE id = _school_id;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.set_school_banner(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_school_banner(UUID, TEXT) TO authenticated;
