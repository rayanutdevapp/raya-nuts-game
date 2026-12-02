-- ====================================================================
-- Raya Nuts Game - Correctif permissions vue classement
-- Cause : "permission denied for view parties_comptees" lors de la
-- lecture de public.classement depuis le client/admin.
-- Solution : intégrer parties_comptees et missions_accomplies en CTE
-- directement dans public.classement (avec security_invoker = false).
-- ====================================================================

CREATE OR REPLACE VIEW public.classement
WITH (security_invoker = false) AS
WITH parties_comptees AS (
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
    WHERE x.rn <= 5
),
missions_accomplies AS (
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
    FROM j WHERE j.meilleur_score >= 2500
),
pts AS (
    SELECT
        pc.participant_id,
        SUM(pc.score)::INTEGER AS points_parties,
        COUNT(*)::INTEGER AS parties_comptees,
        MIN(pc.duree_ms)::INTEGER AS meilleur_temps,
        MAX(pc.fin_at) AS derniere_partie
    FROM parties_comptees pc
    GROUP BY pc.participant_id
),
bonus AS (
    SELECT ma.participant_id, SUM(ma.bonus)::INTEGER AS bonus_missions
    FROM missions_accomplies ma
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

DROP VIEW IF EXISTS public.parties_comptees;
DROP VIEW IF EXISTS public.missions_accomplies;

GRANT SELECT ON public.classement TO anon, authenticated, service_role;
