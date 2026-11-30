# Checklist de Déploiement & Mise en Ligne

## 1. Supabase (Base de Données & Edge Functions)

1. **Créer un projet Supabase** :
   - Région : Francfort (`eu-central-1`) ou la plus proche de l'Algérie.
2. **Appliquer les migrations SQL** dans l'éditeur SQL Supabase :
   - `supabase/migrations/20261130000001_initial_schema.sql`
   - `supabase/migrations/20261130000002_rls_and_policies.sql`
   - `supabase/migrations/20261130000003_seed_data.sql`
3. **Déployer les Edge Functions** via Supabase CLI :
   ```bash
   supabase functions deploy start-game --no-verify-jwt
   supabase functions deploy submit-game --no-verify-jwt
   ```
4. **Créer le premier administrateur** :
   Dans *Authentication > Users*, ajoutez l'email de l'administrateur (ex: `admin@raya-foods.com`), puis insérez son UUID dans la table `public.admins`.

---

## 2. GitHub (`rayanutdevapp/raya-nuts-game`)

1. Lier le dépôt distant :
   ```bash
   git remote add origin https://github.com/rayanutdevapp/raya-nuts-game.git
   git push -u origin main
   ```

---

## 3. Vercel (Équipe `raya-ad67`)

1. Importer le dépôt `rayanutdevapp/raya-nuts-game` sous l'équipe `raya-ad67`.
2. **Variables d'Environnement Vercel** :
   - `VITE_SUPABASE_URL` = `https://<votre-projet>.supabase.co`
   - `VITE_SUPABASE_ANON_KEY` = `<clé-anon-publique>`
   - `VITE_APP_URL` = `https://raya-nuts-game.vercel.app`
   - `VITE_APP_ENV` = `production`
3. **Paramètres de Build** :
   - Framework Preset : `Vite`
   - Build Command : `npm run build`
   - Output Directory : `dist`
4. Déployer en Production !

---

## 4. Vérifications sur le Stand de la Foire (Test 3G & Mobile)

- [ ] Flasher le QR Code affiché sur le kakémono avec un smartphone Android et un iPhone.
- [ ] Tester l'inscription avec un vrai numéro algérien (05/06/07).
- [ ] Vérifier la redirection vers Instagram (`@raya.nuts`) et TikTok (`@rayanuts`).
- [ ] Jouer une partie complète et vérifier le temps de chargement des tuiles WebP.
- [ ] Vérifier que le score apparaît immédiatement dans le classement en direct.
- [ ] Tester la coupure réseau momentanée : la PWA continue de fonctionner de manière fluide.
- [ ] Se connecter à `/admin` pour vérifier la prise en compte du nouveau score.
