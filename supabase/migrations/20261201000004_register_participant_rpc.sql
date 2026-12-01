-- ====================================================================
-- Raya Nuts Game - Correctif inscription
-- Cause : INSERT ... RETURNING exige une politique SELECT, que les
-- visiteurs anonymes n'ont pas (volontairement). L'inscription passe
-- donc par une fonction SECURITY DEFINER qui renvoie uniquement les
-- champs publics du profil, et gère le numéro déjà inscrit.
-- ====================================================================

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

    IF length(trim(coalesce(p_instagram, ''))) = 0 OR length(trim(coalesce(p_tiktok, ''))) = 0 THEN
        RAISE EXCEPTION 'Pseudos Instagram et TikTok obligatoires';
    END IF;

    -- Un seul compte par numéro : si le numéro existe déjà, on renvoie le profil existant
    INSERT INTO public.participants (
        nom, prenom, telephone, instagram, tiktok,
        confirme_abonnements, accepte_reglement, accepte_donnees, statut_verification
    )
    VALUES (
        trim(p_nom), trim(p_prenom), p_telephone, trim(p_instagram), trim(p_tiktok),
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

REVOKE ALL ON FUNCTION public.register_participant(TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.register_participant(TEXT, TEXT, TEXT, TEXT, TEXT) TO anon, authenticated;
