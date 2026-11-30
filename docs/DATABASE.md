# Modèle de Données & Sécurité (PostgreSQL / Supabase)

## 1. Schéma Relationnel

### Table `public.participants`
Stocke les inscrits au concours.
- `id` (UUID, PK)
- `nom` (TEXT)
- `prenom` (TEXT)
- `telephone` (TEXT, UNIQUE, indexé) : Format E.164 normalisé algérien (`+2135...`, `+2136...`, `+2137...`).
- `instagram` (TEXT) : Pseudo Instagram.
- `tiktok` (TEXT) : Pseudo TikTok.
- `confirme_abonnements` (BOOLEAN) : Déclaration d'abonnement aux comptes de la marque.
- `accepte_reglement` (BOOLEAN)
- `accepte_donnees` (BOOLEAN)
- `statut_verification` (ENUM : `en_attente`, `verifie`, `refuse`)
- `created_at` (TIMESTAMPTZ)

### Table `public.parties`
Historique complet des sessions de jeu.
- `id` (UUID, PK)
- `participant_id` (UUID, FK -> `participants.id`)
- `graine` (TEXT) : Graine serveur déterministe.
- `niveau` (INTEGER) : 1, 2 ou 3.
- `debut_at` (TIMESTAMPTZ) : Date exacte d'initialisation par le serveur.
- `fin_at` (TIMESTAMPTZ)
- `coups` (JSONB) : Tableau des coups soumis `[{t, tileId1, tileId2, productId}]`.
- `score` (INTEGER) : Score officiel recalculé par le serveur.
- `duree_ms` (INTEGER)
- `statut` (ENUM : `en_cours`, `validee`, `rejetee`)
- `motif_rejet` (TEXT)

### Table `public.concours_config`
Table singleton (ID = 1) gérant les règles du concours.
- `date_debut` (TIMESTAMPTZ)
- `date_fin` (TIMESTAMPTZ)
- `statut` (ENUM : `actif`, `clos`)
- `nb_gagnants` (INTEGER, défaut 3)
- `tentatives_max_par_jour` (INTEGER, défaut 5)

### Table `public.gagnants`
Les 3 lauréats officiels audités à la clôture.
- `id` (UUID, PK)
- `participant_id` (UUID, FK -> `participants.id`)
- `rang` (INTEGER, 1 à 3, UNIQUE)
- `verifie` (BOOLEAN, toujours true)
- `cadeau` (TEXT)

### Table `public.admins`
Administrateurs habilités via Supabase Auth (`auth.users`).

---

## 2. Vue Publique Anonymisée `classement`

```sql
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
```

> **Sécurité des Données (RGPD / Protection de la vie privée)** :  
> Le public n'accède qu'au prénom et à la première lettre du nom (`Amine B.`). Aucun numéro de téléphone ni compte social n'est exposé dans la vue publique.

---

## 3. Politiques RLS (Row Level Security)

1. `participants` : 
   - `INSERT` autorisé à tout visiteur (formulaire d'inscription).
   - `SELECT` restreint aux administrateurs ou à son propre identifiant de session.
2. `parties` :
   - `INSERT` et `UPDATE` **strictement interdits aux clients** (seul le rôle `service_role` des Edge Functions peut créer ou valider un score).
   - `SELECT` restreint à ses propres parties ou aux administrateurs.
3. `concours_config` & `gagnants` :
   - `SELECT` public en lecture seule.
   - `UPDATE` réservé aux administrateurs.
