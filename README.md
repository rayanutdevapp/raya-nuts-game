# Raya Nuts Game 🥜🎮

> **Grand Jeu Concours Mahjong Solitaire Mobile (PWA) pour la Foire de la Production Nationale**  
> Marque : **Raya Nuts** (Raya Foods) • Concours officiel de 9 jours • 3 Gagnants récompensés.

[![React](https://img.shields.io/badge/React-18.3-blue.svg)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-blue.svg)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-6.2-purple.svg)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-3.4-38bdf8.svg)](https://tailwindcss.com/)
[![Supabase](https://img.shields.io/badge/Supabase-Database%20%26%20Edge%20Functions-3ecf8e.svg)](https://supabase.com/)
[![Vitest](https://img.shields.io/badge/Vitest-18%20Tests%20Passed-green.svg)](https://vitest.dev/)

---

## 📱 Aperçu & Fonctionnalités

- **Mobile-First & PWA** : Conçu sur-mesure pour les écrans de smartphones (360–430 px) Android & iPhone, jouable instantanément par scan QR code sans installation préalable.
- **Identité Raya Nuts** : Couleurs officielles, logo vectoriel, catalogue de 18 produits réels optimisés en WebP (Gamme "Nos Nuts", Chocas, Clusters, Nutsy...).
- **Moteur Mahjong Déterministe 3D** :
  - Génération déterministe par simulation inversée (« Reverse Construction ») : **garantie mathématique de résolubilité**.
  - Règle 3D des tuiles libres (dessus dégagé + côté gauche ou droit libre).
  - Gestion des combos rapides (< 3.5s), chronomètre, aides (Undo, Hint, Shuffle avec préservation de résolubilité).
  - Synthétiseur audio & haptique ultra-léger (Web Audio API).
- **Parcours Concours & Engagement** :
  - Formulaire d'inscription rapide avec validation stricte du numéro algérien (05/06/07, +213).
  - Incitation à l'abonnement direct sur Instagram (`@raya.nuts`) et TikTok (`@rayanuts`).
  - Persistance de session sur l'appareil.
- **Sécurité & Anti-Triche Serveur (Edge Functions)** :
  - `start-game` : initialisation serveur, vérification des quotas quotidiens (5 parties/jour) et génération de la graine.
  - `submit-game` : **aucun score accepté du client**. Rejeu intégral sur le serveur coup par coup, validation chronologique et physique (> 15s), recalcul du score officiel.
- **Back-Office Administrateur (`/admin`)** :
  - Dashboard KPIs (taux de victoire, inscriptions/jour, pics d'affluence).
  - Workflow d'audit des finalistes (liens directs vers profils Instagram/TikTok, boutons Vérifier / Refuser avec promotion automatique du suivant).
  - Clôture officielle du concours avec gel des gagnants.
  - Exports CSV complets en 1 clic (Participants, Parties, Classement, Gagnants).

---

## 🛠️ Stack Technique

- **Front** : React 18 + Vite 6 + TypeScript + Tailwind CSS + Lucide Icons + Canvas-Confetti + Vite PWA.
- **Backend** : Supabase (PostgreSQL 15, Row Level Security, Edge Functions Deno, Realtime, Supabase Auth).
- **Hébergement** : Vercel (Équipe `raya-ad67`) + GitHub (`rayanutdevapp/raya-nuts-game`).

---

## 🚀 Démarrage Rapide (Local)

### 1. Installation des dépendances
```bash
npm install
```

### 2. Configuration des variables d'environnement
Copiez `.env.example` vers `.env.local` :
```bash
cp .env.example .env.local
```
Renseignez vos clés Supabase (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, etc.).

### 3. Lancer les tests unitaires du moteur & Edge Functions
```bash
npm test
```
*18 tests passent avec succès (générateur déterministe, solvabilité, règles 3D, replay anti-triche).*

### 4. Lancer le serveur de développement local
```bash
npm run dev
```
Ouvrez [http://localhost:3000](http://localhost:3000) (ou flashez l'IP réseau sur votre smartphone connecté au même Wi-Fi).

### 5. Accès au Back-Office Admin
Rendez-vous sur [http://localhost:3000/admin](http://localhost:3000/admin).  
Identifiants en mode démo / test local :
- **Email** : `admin@raya-foods.com`
- **Mot de passe** : `raya2026`

---

## 📂 Structure du Projet

```
raya-nuts-game/
├── public/
│   ├── brand/               # Logos officiels Raya Foods (SVG)
│   ├── products/            # 18 images WebP 256px optimisées
│   └── qr/                  # QR Codes haute définition (PNG 1024px & SVG)
├── src/
│   ├── components/
│   │   ├── admin/           # Dashboard complet Back-Office
│   │   ├── GameScreen.tsx   # Écran de jeu Mahjong interactif
│   │   ├── HomeScreen.tsx   # Accueil & vitrine du concours
│   │   ├── MahjongBoard.tsx # Rendu 3D responsive des tuiles
│   │   ├── RegistrationModal.tsx # Inscription & abonnements réseaux
│   │   ├── VictoryModal.tsx # Écran de victoire & confettis
│   │   └── LeaderboardScreen.tsx # Top 50 en temps réel
│   ├── context/             # Support bilingue FR / AR (RTL)
│   ├── data/                # products.json (18 produits réels catalogués)
│   ├── engine/              # Moteur Mahjong pur déterministe testé
│   │   ├── generator.ts     # Construction inversée solvable
│   │   ├── rules.ts         # Règles 3D tuiles libres
│   │   ├── game.ts          # Machine à états du jeu
│   │   └── replay.ts        # Simulateur anti-triche
│   ├── lib/                 # Client Supabase & persistance session
│   └── utils/               # Audio synthétisé, validation mobile algérien, exports CSV
├── supabase/
│   ├── migrations/          # Scripts SQL (01 schema, 02 RLS, 03 seed)
│   └── functions/           # Edge Functions Deno (start-game, submit-game)
└── docs/                    # Documentation technique approfondie
```

---

## 📜 Documentation Technique

- [Architecture & Conception](docs/ARCHITECTURE.md)
- [Base de Données & Politiques RLS](docs/DATABASE.md)
- [Système Anti-Triche & Replay Serveur](docs/ANTI_CHEAT.md)
- [Guide de l'Administrateur](docs/ADMIN_GUIDE.md)
- [Checklist de Déploiement Vercel & Supabase](docs/DEPLOYMENT_CHECKLIST.md)
