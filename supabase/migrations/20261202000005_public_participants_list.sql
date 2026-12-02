-- ====================================================================
-- Raya Nuts Game - Liste publique des participants (concurrence)
-- Visible par tous les joueurs : prénom + initiale du nom uniquement.
-- Aucun téléphone, aucun pseudo Instagram/TikTok n'est exposé.
-- Les participants sans score validé apparaissent après les classés.
-- ====================================================================

CREATE OR REPLACE FUNCTION public.get_public_participants(limit_count INTEGER DEFAULT 200)
RETURNS TABLE (
    rang BIGINT,
    participant_id UUID,
    pseudo TEXT,
    score INTEGER,
    duree_ms INTEGER,
    parties_jouees INTEGER
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
    WITH best AS (
        SELECT DISTINCT ON (p.participant_id)
            p.participant_id, p.score, p.duree_ms, p.fin_at
        FROM public.parties p
        WHERE p.statut = 'validee'
        ORDER BY p.participant_id, p.score DESC, p.duree_ms ASC, p.fin_at ASC
    ),
    ranked AS (
        SELECT b.*,
               ROW_NUMBER() OVER (ORDER BY b.score DESC, b.duree_ms ASC, b.fin_at ASC) AS rang
        FROM best b
    ),
    cnt AS (
        SELECT pa.participant_id, COUNT(*)::INTEGER AS n
        FROM public.parties pa
        GROUP BY pa.participant_id
    )
    SELECT
        r.rang,
        part.id,
        TRIM(part.prenom) || ' ' || UPPER(SUBSTRING(TRIM(part.nom) FROM 1 FOR 1)) || '.',
        r.score,
        r.duree_ms,
        COALESCE(c.n, 0)
    FROM public.participants part
    LEFT JOIN ranked r ON r.participant_id = part.id
    LEFT JOIN cnt c ON c.participant_id = part.id
    WHERE part.statut_verification <> 'refuse'
    ORDER BY r.rang ASC NULLS LAST, part.created_at ASC
    LIMIT LEAST(limit_count, 500);
$$;

REVOKE ALL ON FUNCTION public.get_public_participants(INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_participants(INTEGER) TO anon, authenticated;
