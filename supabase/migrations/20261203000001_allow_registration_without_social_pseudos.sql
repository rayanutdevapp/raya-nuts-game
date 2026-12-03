CREATE OR REPLACE FUNCTION public.register_participant(
    p_nom text,
    p_prenom text,
    p_telephone text,
    p_instagram text,
    p_tiktok text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_row public.participants;
BEGIN
    IF length(trim(coalesce(p_nom, ''))) = 0 OR length(trim(coalesce(p_prenom, ''))) = 0 THEN
        RAISE EXCEPTION 'Nom et prénom obligatoires';
    END IF;

    IF p_telephone IS NULL OR p_telephone !~ '^(\+213|0)[567][0-9]{8}$' THEN
        RAISE EXCEPTION 'Numéro de téléphone algérien invalide';
    END IF;

    -- Les pseudos Instagram et TikTok sont facultatifs.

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
$function$;

REVOKE ALL ON FUNCTION public.register_participant(text, text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.register_participant(text, text, text, text, text) TO anon, authenticated;
