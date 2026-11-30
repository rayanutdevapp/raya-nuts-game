# Architecture Technique — Raya Nuts Game

## 1. Vue d'Ensemble

L'application **Raya Nuts Game** est un jeu-concours mobile-first conçu pour supporter un fort trafic lors des 9 jours de la Foire de la Production Nationale. L'architecture sépare strictement le rendu côté client et la validation des scores côté serveur.

```
+-------------------------------------------------------------+
|                      CLIENT MOBILE (PWA)                    |
|   React + Vite + TypeScript + Tailwind CSS (360-430 px)     |
|   - Formulaire d'inscription (nom, tél algérien, réseaux)    |
|   - Moteur de rendu Mahjong 3D responsive                   |
|   - Web Audio API & Retours haptiques (Vibrations)          |
|   - Session locale stockée (localStorage)                   |
+------------------------------+------------------------------+
                               |
                   Appels HTTP REST / Edge Functions
                               |
+------------------------------v------------------------------+
|               SUPABASE BACKEND & EDGE FUNCTIONS             |
|   1. start-game:                                            |
|      - Vérifie quota 5 parties/jour                         |
|      - Vérifie dates concours (actif / clos)                |
|      - Génère graine (seed) aléatoire                       |
|      - Crée la partie (statut: 'en_cours')                  |
|                                                             |
|   2. submit-game:                                           |
|      - Reçoit la liste des coups bruts [{t, t1, t2}]        |
|      - Rejoue la partie avec le moteur officiel             |
|      - Vérifie légalité physique et règles 3D               |
|      - Recalcule le score officiel & met à jour BDD         |
+------------------------------+------------------------------+
                               |
+------------------------------v------------------------------+
|                POSTGRESQL & ROW LEVEL SECURITY               |
|   - participants (données privées protégées par RLS)        |
|   - parties (écriture réservée au service_role)             |
|   - vue classement (lecture publique anonymisée)            |
|   - concours_config (paramètres & clôture)                  |
|   - gagnants (les 3 lauréats officiels vérifiés)            |
|   - Supabase Realtime (diffusion live du Top 50)            |
+-------------------------------------------------------------+
```

## 2. Choix Technologiques & Justifications

- **React + Vite** : Démarrage quasi-instantané, bundles minifiés optimisés, aucun lag d'interface sur smartphone même sous connexion 3G de foire.
- **Tailwind CSS** : Palette Raya Foods officielle (`raya-red`, `raya-gold`, etc.), styles optimisés, aucune feuille de style superflue.
- **Web Audio API** : Générateur de sons synthétisés embarqué (`src/utils/sound.ts`). Aucun fichier audio lourd à télécharger, latence nulle, feedback immédiat lors des taps.
- **PWA Service Worker** : Mise en cache des tuiles WebP des produits et des assets, permettant une fluidité absolue même en cas de réseau instable dans les halls d'exposition.
- **Supabase Realtime** : WebSocket léger pour mettre à jour instantanément le classement du stand lorsqu'un joueur bat un record.
