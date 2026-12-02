-- ====================================================================
-- Raya Nuts Game - Classement par 24 h, gagnant du jour, réseau social facultatif
-- Jour = jour calendaire en heure d'Alger (Africa/Algiers), comme get_daily_attempt_count.
-- Prérequis : 20261201000005_grants.sql
-- ====================================================================

-- --------------------------------------------------------------------
-- 1. Réseaux sociaux : au moins un des deux (Instagram OU TikTok)
-- --------------------------------------------------------------------
ALTER TABLE public.participants
    ALTER COLUMN instagram SET DEFAULT '',
    ALTER COLUMN tiktok SET DEFAULT '';

DO $$ BEGIN
    ALTER TABLE public.participants
        ADD CONSTRAINT chk_au_moins_un_reseau
        CHECK (length(trim(instagram)) > 0 OR length(trim(tiktok)) > 0);
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Inscription : même signature qu'avant, un seul pseudo suffit
CREATE OR REPLACE FUNCTION public.register_participant(
    p_nom TEXT,
    p_prenom TEXT,
    p_telephone TEXT,
    p_instagram TEXT,
    p_tiktok TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_row public.participants;
BEGIN
    IF length(trim(coalesce(p_nom, ''))) = 0 OR length(trim(coalesce(p_prenom, ''))) = 0 THEN
        RAISE EXCEPTION 'Nom et prénom obligatoires';
    END IF;

    IF p_telephone IS NULL OR p_telephone !~ '^(\+213|0)[567][0-9]{8}$' THEN
        RAISE EXCEPTION 'Numéro de téléphone algérien invalide';
    END IF;

    IF length(trim(coalesce(p_instagram, ''))) = 0 AND length(trim(coalesce(p_tiktok, ''))) = 0 THEN
        RAISE EXCEPTION 'Renseignez au moins un pseudo Instagram ou TikTok';
    END IF;

    -- Un seul compte par numéro : si le numéro existe déjà, on renvoie le profil existant
    INSERT INTO public.participants (
        nom, prenom, telephone, instagram, tiktok,
        confirme_abonnements, accepte_reglement, accepte_donnees, statut_verification
    )
    VALUES (
        trim(p_nom), trim(p_prenom), p_telephone,
        trim(coalesce(p_instagram, '')), trim(coalesce(p_tiktok, '')),
        true, true, true, 'en_attente'
    )
    ON CONFLICT (telephone) DO UPDATE SET telephone = EXCLUDED.telephone
    RETURNING * INTO v_row;

    RETURN jsonb_build_object(
        'id', v_row.id,
        'nom', v_row.nom,
        'prenom', v_row.prenom,
        'telephone', v_row.telephone,
        'instagram', v_row.instagram,
        'tiktok', v_row.tiktok
    );
END;
$$;

-- --------------------------------------------------------------------
-- 2. Jour calendaire en heure d'Alger
-- --------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.jour_algerie(ts TIMESTAMPTZ)
RETURNS DATE
LANGUAGE sql
STABLE
AS $$
    SELECT (ts AT TIME ZONE 'Africa/Algiers')::date;
$$;

-- --------------------------------------------------------------------
-- 3. Classement par jour (meilleure partie validée de chaque joueur, chaque jour)
--    Anonymisé comme la vue "classement" : prénom + initiale, aucun téléphone.
-- --------------------------------------------------------------------
CREATE OR REPLACE VIEW public.classement_jour AS
WITH meilleurs AS (
    SELECT DISTINCT ON (p.participant_id, public.jour_algerie(p.debut_at))
        public.jour_algerie(p.debut_at) AS jour,
        p.participant_id,
        part.prenom,
        part.nom,
        p.score,
        p.duree_ms,
        p.fin_at
    FROM public.parties p
    JOIN public.participants part ON part.id = p.participant_id
    WHERE p.statut = 'validee'
    ORDER BY p.participant_id, public.jour_algerie(p.debut_at),
             p.score DESC, p.duree_ms ASC, p.fin_at ASC
)
SELECT
    m.jour,
    ROW_NUMBER() OVER (
        PARTITION BY m.jour
        ORDER BY m.score DESC, m.duree_ms ASC, m.fin_at ASC
    ) AS rang,
    m.participant_id,
    TRIM(m.prenom) || ' ' || UPPER(SUBSTRING(TRIM(m.nom) FROM 1 FOR 1)) || '.' AS pseudo,
    m.score,
    m.duree_ms,
    m.fin_at
FROM meilleurs m;

-- Top N du jour (défaut : aujourd'hui, heure d'Alger)
CREATE OR REPLACE FUNCTION public.get_daily_leaderboard(
    p_jour DATE DEFAULT NULL,
    limit_count INTEGER DEFAULT 50
)
RETURNS TABLE (
    rang BIGINT,
    participant_id UUID,
    pseudo TEXT,
    score INTEGER,
    duree_ms INTEGER
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
    SELECT rang, participant_id, pseudo, score, duree_ms
    FROM public.classement_jour
    WHERE jour = COALESCE(p_jour, public.jour_algerie(now()))
    ORDER BY rang ASC
    LIMIT LEAST(limit_count, 100);
$$;

-- Rang et score d'un joueur pour un jour donné (défaut : aujourd'hui)
CREATE OR REPLACE FUNCTION public.get_participant_daily_rank(
    p_participant_id UUID,
    p_jour DATE DEFAULT NULL
)
RETURNS TABLE (
    rang BIGINT,
    participant_id UUID,
    pseudo TEXT,
    score INTEGER,
    duree_ms INTEGER
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
    SELECT rang, participant_id, pseudo, score, duree_ms
    FROM public.classement_jour
    WHERE participant_id = p_participant_id
      AND jour = COALESCE(p_jour, public.jour_algerie(now()));
$$;

GRANT SELECT ON public.classement_jour TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.jour_algerie(TIMESTAMPTZ) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_daily_leaderboard(DATE, INTEGER) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_participant_daily_rank(UUID, DATE) TO anon, authenticated, service_role;

-- --------------------------------------------------------------------
-- 4. Gagnants du jour (un par jour), désignés par l'admin après vérification manuelle
-- --------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.gagnants_jour (
    jour DATE PRIMARY KEY,
    participant_id UUID NOT NULL REFERENCES public.participants(id) ON DELETE CASCADE,
    score INTEGER NOT NULL,
    duree_ms INTEGER NOT NULL,
    cadeau TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.gagnants_jour ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Lecture publique des gagnants du jour" ON public.gagnants_jour;
CREATE POLICY "Lecture publique des gagnants du jour"
ON public.gagnants_jour
FOR SELECT
TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS "Admins gerent les gagnants du jour" ON public.gagnants_jour;
CREATE POLICY "Admins gerent les gagnants du jour"
ON public.gagnants_jour
FOR ALL
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Service role controle gagnants du jour" ON public.gagnants_jour;
CREATE POLICY "Service role controle gagnants du jour"
ON public.gagnants_jour
FOR ALL
TO service_role
USING (true)
WITH CHECK (true);

GRANT SELECT ON public.gagnants_jour TO anon;
GRANT SELECT, INSERT, UPDATE ON public.gagnants_jour TO authenticated;
GRANT ALL ON public.gagnants_jour TO service_role;

-- --------------------------------------------------------------------
-- 5. Fidélité (admin uniquement) : jours joués par participant, pour un éventuel
--    tirage final ou des points de régularité. security_invoker => la RLS de
--    "parties" s'applique, seuls les admins voient quelque chose.
-- --------------------------------------------------------------------
CREATE OR REPLACE VIEW public.fidelite
WITH (security_invoker = true) AS
SELECT
    p.participant_id,
    COUNT(DISTINCT public.jour_algerie(p.debut_at)) AS jours_joues,
    COUNT(*) AS parties_validees,
    MAX(p.score) AS meilleur_score
FROM public.parties p
WHERE p.statut = 'validee'
GROUP BY p.participant_id;

GRANT SELECT ON public.fidelite TO authenticated, service_role;
