-- ====================================================================
-- Raya Nuts Game - Score cumulé + missions du jour
--
-- Règles :
--  * Chaque jour (heure d'Alger), les 5 MEILLEURES parties validées d'un
--    participant sont comptées. Les points s'additionnent sur les 9 jours.
--  * Missions du jour (réinitialisées chaque jour) : points bonus ajoutés
--    au total. Tout est calculé côté serveur à partir des parties validées
--    par l'anti-triche : rien ne peut être falsifié depuis le navigateur.
--  * Départage : total le plus élevé, puis meilleur temps, puis premier arrivé.
--
-- Seuils des missions (modifiables ici ET dans get_my_missions) :
--  echauffement : 3 parties validées dans la journée        -> +150 pts
--  eclair       : une partie terminée en moins de 2 min 30  -> +200 pts
--  gros_score   : une partie avec un score >= 2500          -> +300 pts
-- ====================================================================

-- 1. Parties comptées : 5 meilleures parties validées par participant et par jour
CREATE OR REPLACE VIEW public.parties_comptees AS
SELECT x.id, x.participant_id, x.score, x.duree_ms, x.fin_at, x.jour
FROM (
    SELECT
        p.id, p.participant_id, p.score, p.duree_ms, p.fin_at,
        (p.fin_at AT TIME ZONE 'Africa/Algiers')::date AS jour,
        ROW_NUMBER() OVER (
            PARTITION BY p.participant_id, (p.fin_at AT TIME ZONE 'Africa/Algiers')::date
            ORDER BY p.score DESC, p.duree_ms ASC, p.fin_at ASC
        ) AS rn
    FROM public.parties p
    WHERE p.statut = 'validee' AND p.fin_at IS NOT NULL
) x
WHERE x.rn <= 5;

-- 2. Missions accomplies (une fois par jour et par mission)
CREATE OR REPLACE VIEW public.missions_accomplies AS
WITH j AS (
    SELECT
        p.participant_id,
        (p.fin_at AT TIME ZONE 'Africa/Algiers')::date AS jour,
        COUNT(*)::INTEGER AS nb,
        MIN(p.duree_ms) AS meilleur_temps,
        MAX(p.score) AS meilleur_score
    FROM public.parties p
    WHERE p.statut = 'validee' AND p.fin_at IS NOT NULL
    GROUP BY p.participant_id, (p.fin_at AT TIME ZONE 'Africa/Algiers')::date
)
SELECT j.participant_id, j.jour, 'echauffement'::TEXT AS mission_id, 150 AS bonus
FROM j WHERE j.nb >= 3
UNION ALL
SELECT j.participant_id, j.jour, 'eclair'::TEXT, 200
FROM j WHERE j.meilleur_temps < 150000
UNION ALL
SELECT j.participant_id, j.jour, 'gros_score'::TEXT, 300
FROM j WHERE j.meilleur_score >= 2500;

-- Ces deux vues sont internes : jamais lisibles directement par les visiteurs
REVOKE ALL ON public.parties_comptees FROM anon, authenticated;
REVOKE ALL ON public.missions_accomplies FROM anon, authenticated;

-- 3. Classement public CUMULÉ (mêmes 6 premières colonnes qu'avant)
CREATE OR REPLACE VIEW public.classement AS
WITH pts AS (
    SELECT
        pc.participant_id,
        SUM(pc.score)::INTEGER AS points_parties,
        COUNT(*)::INTEGER AS parties_comptees,
        MIN(pc.duree_ms)::INTEGER AS meilleur_temps,
        MAX(pc.fin_at) AS derniere_partie
    FROM public.parties_comptees pc
    GROUP BY pc.participant_id
),
bonus AS (
    SELECT ma.participant_id, SUM(ma.bonus)::INTEGER AS bonus_missions
    FROM public.missions_accomplies ma
    GROUP BY ma.participant_id
),
tot AS (
    SELECT
        pts.participant_id,
        (pts.points_parties + COALESCE(b.bonus_missions, 0))::INTEGER AS total,
        pts.meilleur_temps,
        pts.derniere_partie,
        pts.parties_comptees,
        COALESCE(b.bonus_missions, 0)::INTEGER AS bonus_missions
    FROM pts
    LEFT JOIN bonus b ON b.participant_id = pts.participant_id
)
SELECT
    ROW_NUMBER() OVER (ORDER BY t.total DESC, t.meilleur_temps ASC, t.derniere_partie ASC) AS rang,
    t.participant_id,
    TRIM(part.prenom) || ' ' || UPPER(SUBSTRING(TRIM(part.nom) FROM 1 FOR 1)) || '.' AS pseudo,
    t.total AS score,
    t.meilleur_temps AS duree_ms,
    t.derniere_partie AS fin_at,
    t.parties_comptees,
    t.bonus_missions
FROM tot t
JOIN public.participants part ON part.id = t.participant_id
WHERE part.statut_verification <> 'refuse';

GRANT SELECT ON public.classement TO anon, authenticated, service_role;

-- 4. Missions du jour d'un participant (progression en direct)
CREATE OR REPLACE FUNCTION public.get_my_missions(p_participant_id UUID)
RETURNS TABLE (
    mission_id TEXT,
    progression INTEGER,
    cible INTEGER,
    bonus INTEGER,
    accomplie BOOLEAN
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
    WITH j AS (
        SELECT
            COUNT(*)::INTEGER AS nb,
            MIN(p.duree_ms) AS meilleur_temps,
            COALESCE(MAX(p.score), 0)::INTEGER AS meilleur_score
        FROM public.parties p
        WHERE p.participant_id = p_participant_id
          AND p.statut = 'validee'
          AND p.fin_at IS NOT NULL
          AND (p.fin_at AT TIME ZONE 'Africa/Algiers')::date = (now() AT TIME ZONE 'Africa/Algiers')::date
    )
    SELECT 'echauffement'::TEXT, LEAST(j.nb, 3), 3, 150, (j.nb >= 3) FROM j
    UNION ALL
    SELECT 'eclair'::TEXT,
           CASE WHEN j.meilleur_temps < 150000 THEN 1 ELSE 0 END,
           1, 200, COALESCE(j.meilleur_temps < 150000, false)
    FROM j
    UNION ALL
    SELECT 'gros_score'::TEXT, LEAST(j.meilleur_score, 2500), 2500, 300, (j.meilleur_score >= 2500) FROM j;
$$;

REVOKE ALL ON FUNCTION public.get_my_missions(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_my_missions(UUID) TO anon, authenticated;

-- 5. Liste publique des participants (reprend maintenant le classement cumulé)
DROP FUNCTION IF EXISTS public.get_public_participants(INTEGER);

CREATE FUNCTION public.get_public_participants(limit_count INTEGER DEFAULT 200)
RETURNS TABLE (
    rang BIGINT,
    participant_id UUID,
    pseudo TEXT,
    score INTEGER,
    duree_ms INTEGER,
    parties_jouees INTEGER,
    bonus_missions INTEGER
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
    SELECT
        c.rang,
        part.id,
        TRIM(part.prenom) || ' ' || UPPER(SUBSTRING(TRIM(part.nom) FROM 1 FOR 1)) || '.',
        c.score,
        c.duree_ms,
        COALESCE(c.parties_comptees, 0),
        COALESCE(c.bonus_missions, 0)
    FROM public.participants part
    LEFT JOIN public.classement c ON c.participant_id = part.id
    WHERE part.statut_verification <> 'refuse'
    ORDER BY c.rang ASC NULLS LAST, part.created_at ASC
    LIMIT LEAST(limit_count, 500);
$$;

REVOKE ALL ON FUNCTION public.get_public_participants(INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_participants(INTEGER) TO anon, authenticated;
