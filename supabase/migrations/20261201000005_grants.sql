-- ====================================================================
-- Raya Nuts Game - Droits d'accès au niveau table
-- Cause : la RLS filtre les lignes, mais les rôles anon / authenticated /
-- service_role doivent d'abord avoir le droit d'accéder aux tables
-- (sinon erreur 42501 "permission denied for table ...").
-- ====================================================================

GRANT USAGE ON SCHEMA public TO anon, authenticated;

-- Dashboard admin (la RLS limite toujours l'accès aux seuls admins)
GRANT SELECT, UPDATE ON public.participants TO authenticated;
GRANT SELECT, UPDATE ON public.parties TO authenticated;
GRANT SELECT, UPDATE ON public.concours_config TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.gagnants TO authenticated;
GRANT SELECT ON public.admins TO authenticated;

-- Lecture publique prévue par les politiques RLS
GRANT SELECT ON public.concours_config TO anon;
GRANT SELECT ON public.gagnants TO anon;

-- Edge Functions (service_role contourne la RLS mais a besoin des droits table)
GRANT ALL ON public.participants, public.parties, public.concours_config,
             public.gagnants, public.admins TO service_role;
