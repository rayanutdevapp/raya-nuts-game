-- ====================================================================
-- Raya Nuts Game - Migration Phase 1: Politiques de Sécurité RLS
-- ====================================================================

-- 1. Activation de la RLS sur toutes les tables
ALTER TABLE public.participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.parties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.concours_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gagnants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admins ENABLE ROW LEVEL SECURITY;

-- 2. Fonction helper pour vérifier si l'utilisateur courant est admin
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.admins
        WHERE id = auth.uid()
    );
$$;

-- --------------------------------------------------------------------
-- 3. Politiques pour la table "participants"
-- --------------------------------------------------------------------
-- Les administrateurs ont un accès complet
CREATE POLICY "Admins ont acces complet aux participants"
ON public.participants
FOR ALL
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

-- Inscription publique : tout visiteur peut insérer son formulaire d'inscription
CREATE POLICY "Inscription publique autorisee"
ON public.participants
FOR INSERT
TO anon, authenticated
WITH CHECK (true);

-- Le service_role (Edge Functions) a accès complet
CREATE POLICY "Service role controle total participants"
ON public.participants
FOR ALL
TO service_role
USING (true)
WITH CHECK (true);

-- Lecture de son propre profil (si identifié par id)
CREATE POLICY "Participant peut lire son propre profil"
ON public.participants
FOR SELECT
TO anon, authenticated
USING (
    -- Permet de relire ses infos avec son propre ID de session
    id::text = coalesce(current_setting('request.headers', true)::json->>'x-participant-id', '')
    OR public.is_admin()
);

-- --------------------------------------------------------------------
-- 4. Politiques pour la table "parties"
-- --------------------------------------------------------------------
-- SEULES les Edge Functions (service_role) écrivent les parties et les scores
CREATE POLICY "Service role controle total parties"
ON public.parties
FOR ALL
TO service_role
USING (true)
WITH CHECK (true);

-- Les admins peuvent consulter et invalider des parties
CREATE POLICY "Admins ont acces complet aux parties"
ON public.parties
FOR ALL
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

-- Les participants peuvent consulter l'historique de leurs propres parties (en lecture seule)
CREATE POLICY "Participant lit ses propres parties"
ON public.parties
FOR SELECT
TO anon, authenticated
USING (
    participant_id::text = coalesce(current_setting('request.headers', true)::json->>'x-participant-id', '')
    OR public.is_admin()
);

-- Note: AUCUNE politique INSERT ou UPDATE pour anon ou authenticated sur parties.
-- Tout passe obligatoirement par les Edge Functions (start-game & submit-game).

-- --------------------------------------------------------------------
-- 5. Politiques pour la table "concours_config"
-- --------------------------------------------------------------------
-- Tout le monde (public) peut lire la configuration (dates, statut, reglement)
CREATE POLICY "Lecture publique de la configuration du concours"
ON public.concours_config
FOR SELECT
TO anon, authenticated
USING (true);

-- Seuls les admins peuvent modifier la configuration
CREATE POLICY "Admins modifient la configuration"
ON public.concours_config
FOR ALL
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

CREATE POLICY "Service role controle config"
ON public.concours_config
FOR ALL
TO service_role
USING (true)
WITH CHECK (true);

-- --------------------------------------------------------------------
-- 6. Politiques pour la table "gagnants"
-- --------------------------------------------------------------------
-- Lecture publique des gagnants officiels
CREATE POLICY "Lecture publique des gagnants"
ON public.gagnants
FOR SELECT
TO anon, authenticated
USING (true);

-- Gestion exclusive par les admins
CREATE POLICY "Admins gerent les gagnants"
ON public.gagnants
FOR ALL
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

CREATE POLICY "Service role controle gagnants"
ON public.gagnants
FOR ALL
TO service_role
USING (true)
WITH CHECK (true);

-- --------------------------------------------------------------------
-- 7. Politiques pour la table "admins"
-- --------------------------------------------------------------------
CREATE POLICY "Admins lisent et gerent les admins"
ON public.admins
FOR ALL
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

CREATE POLICY "Service role controle admins"
ON public.admins
FOR ALL
TO service_role
USING (true)
WITH CHECK (true);

-- --------------------------------------------------------------------
-- 8. Droits d'accès sur la vue "classement" et fonctions
-- --------------------------------------------------------------------
GRANT SELECT ON public.classement TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_participant_rank(UUID) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_top_leaderboard(INTEGER) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_daily_attempt_count(UUID) TO anon, authenticated, service_role;

-- --------------------------------------------------------------------
-- 9. Configuration Supabase Realtime
-- --------------------------------------------------------------------
-- Active la réplication temps réel pour les tables publiques utiles
ALTER PUBLICATION supabase_realtime ADD TABLE public.parties;
ALTER PUBLICATION supabase_realtime ADD TABLE public.concours_config;
ALTER PUBLICATION supabase_realtime ADD TABLE public.gagnants;
