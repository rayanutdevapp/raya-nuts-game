-- ====================================================================
-- Raya Nuts Game - Migration Phase 1: Données Initiales & Configuration
-- ====================================================================

-- 1. Initialisation de la configuration par défaut du concours (Foire 9 jours)
INSERT INTO public.concours_config (
    id,
    date_debut,
    date_fin,
    statut,
    nb_gagnants,
    reglement_url,
    tentatives_max_par_jour
)
VALUES (
    1,
    now(),
    now() + INTERVAL '9 days',
    'actif',
    3,
    '/reglement',
    5
)
ON CONFLICT (id) DO UPDATE SET
    nb_gagnants = EXCLUDED.nb_gagnants,
    tentatives_max_par_jour = EXCLUDED.tentatives_max_par_jour,
    reglement_url = EXCLUDED.reglement_url;

-- 2. Trigger automatique pour insérer dans public.admins lors de la création d'un utilisateur admin
-- (Exemple lors du signup via Supabase Auth ou attribution directe)
CREATE OR REPLACE FUNCTION public.handle_new_admin_user()
RETURNS trigger AS $$
BEGIN
    IF (NEW.raw_user_meta_data->>'is_admin')::boolean = true OR NEW.email LIKE '%@raya-foods.com' THEN
        INSERT INTO public.admins (id, email, role)
        VALUES (NEW.id, NEW.email, 'admin')
        ON CONFLICT (id) DO NOTHING;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created_admin ON auth.users;
CREATE TRIGGER on_auth_user_created_admin
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_admin_user();
