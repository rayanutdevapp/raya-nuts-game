-- ====================================================================
-- Raya Nuts Game - Migration Phase 1: Schéma Initial & Sécurité (RLS)
-- Foire de la Production Nationale
-- ====================================================================

-- 1. Extensions nécessaires
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 2. Types énumérés
DO $$ BEGIN
    CREATE TYPE verification_status AS ENUM ('en_attente', 'verifie', 'refuse');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE partie_status AS ENUM ('en_cours', 'validee', 'rejetee');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE concours_status AS ENUM ('actif', 'clos');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- 3. Table des participants
CREATE TABLE IF NOT EXISTS public.participants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nom TEXT NOT NULL,
    prenom TEXT NOT NULL,
    telephone TEXT NOT NULL UNIQUE,
    instagram TEXT NOT NULL,
    tiktok TEXT NOT NULL,
    confirme_abonnements BOOLEAN NOT NULL DEFAULT false,
    accepte_reglement BOOLEAN NOT NULL DEFAULT false,
    accepte_donnees BOOLEAN NOT NULL DEFAULT false,
    statut_verification verification_status NOT NULL DEFAULT 'en_attente',
    ip_inscription TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_telephone_format CHECK (telephone ~ '^(\+213|0)[567][0-9]{8}$')
);

-- Index pour recherche rapide
CREATE INDEX IF NOT EXISTS idx_participants_telephone ON public.participants (telephone);
CREATE INDEX IF NOT EXISTS idx_participants_created_at ON public.participants (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_participants_statut ON public.participants (statut_verification);

-- 4. Table des parties de jeu
CREATE TABLE IF NOT EXISTS public.parties (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    participant_id UUID NOT NULL REFERENCES public.participants(id) ON DELETE CASCADE,
    graine TEXT NOT NULL,
    niveau INTEGER NOT NULL DEFAULT 1,
    debut_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    fin_at TIMESTAMPTZ,
    coups JSONB NOT NULL DEFAULT '[]'::jsonb,
    score INTEGER NOT NULL DEFAULT 0,
    duree_ms INTEGER NOT NULL DEFAULT 0,
    statut partie_status NOT NULL DEFAULT 'en_cours',
    motif_rejet TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Index pour recherche et anti-triche
CREATE INDEX IF NOT EXISTS idx_parties_participant_id ON public.parties (participant_id);
CREATE INDEX IF NOT EXISTS idx_parties_statut ON public.parties (statut);
CREATE INDEX IF NOT EXISTS idx_parties_score_duree ON public.parties (score DESC, duree_ms ASC);
CREATE INDEX IF NOT EXISTS idx_parties_debut_at ON public.parties (debut_at DESC);

-- 5. Table de configuration du concours (Singleton)
CREATE TABLE IF NOT EXISTS public.concours_config (
    id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    date_debut TIMESTAMPTZ NOT NULL DEFAULT now(),
    date_fin TIMESTAMPTZ NOT NULL DEFAULT (now() + INTERVAL '9 days'),
    statut concours_status NOT NULL DEFAULT 'actif',
    nb_gagnants INTEGER NOT NULL DEFAULT 3,
    reglement_url TEXT NOT NULL DEFAULT '/reglement',
    tentatives_max_par_jour INTEGER NOT NULL DEFAULT 5,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 6. Table des gagnants officiels
CREATE TABLE IF NOT EXISTS public.gagnants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    participant_id UUID NOT NULL REFERENCES public.participants(id) ON DELETE CASCADE,
    rang INTEGER NOT NULL CHECK (rang >= 1 AND rang <= 10),
    verifie BOOLEAN NOT NULL DEFAULT false,
    cadeau TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT unq_gagnants_rang UNIQUE (rang)
);

-- 7. Table des administrateurs (reliée à Supabase auth.users)
CREATE TABLE IF NOT EXISTS public.admins (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'admin',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 8. Vue classement public (Anonymisé : aucune fuite de téléphone ni données privées)
CREATE OR REPLACE VIEW public.classement AS
WITH meilleurs_scores AS (
    SELECT DISTINCT ON (p.participant_id)
        p.participant_id,
        part.prenom,
        part.nom,
        p.score,
        p.duree_ms,
        p.fin_at
    FROM public.parties p
    JOIN public.participants part ON part.id = p.participant_id
    WHERE p.statut = 'validee'
    ORDER BY p.participant_id, p.score DESC, p.duree_ms ASC, p.fin_at ASC
)
SELECT
    ROW_NUMBER() OVER (ORDER BY ms.score DESC, ms.duree_ms ASC, ms.fin_at ASC) AS rang,
    ms.participant_id,
    TRIM(ms.prenom) || ' ' || UPPER(SUBSTRING(TRIM(ms.nom) FROM 1 FOR 1)) || '.' AS pseudo,
    ms.score,
    ms.duree_ms,
    ms.fin_at
FROM meilleurs_scores ms;

-- 9. Fonctions utilitaires sécurisées
-- Obtenir le rang et score d'un participant donné
CREATE OR REPLACE FUNCTION public.get_participant_rank(p_participant_id UUID)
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
    FROM public.classement
    WHERE participant_id = p_participant_id;
$$;

-- Obtenir le top N du classement (défaut 50)
CREATE OR REPLACE FUNCTION public.get_top_leaderboard(limit_count INTEGER DEFAULT 50)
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
    FROM public.classement
    ORDER BY rang ASC
    LIMIT LEAST(limit_count, 100);
$$;

-- Compter les parties jouées par un participant aujourd'hui
CREATE OR REPLACE FUNCTION public.get_daily_attempt_count(p_participant_id UUID)
RETURNS INTEGER
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
    SELECT COUNT(*)::INTEGER
    FROM public.parties
    WHERE participant_id = p_participant_id
      AND debut_at >= date_trunc('day', now() AT TIME ZONE 'Africa/Algiers') AT TIME ZONE 'Africa/Algiers';
$$;
