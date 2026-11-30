# Guide de l'Administrateur — Back-Office Raya Nuts

## Accès au Back-Office
- **URL** : `/admin` (ou lien "Admin" au bas de l'accueil)
- **Authentification** : Réservée aux comptes listés dans la table `admins` (ou compte admin créé dans Supabase Auth).
- **Compte Démo / Test local** :
  - Identifiant : `admin@raya-foods.com`
  - Mot de passe : `raya2026`

---

## Fonctionnalités Clés & Processus d'Administration

### 1. Suivi des Métriques de la Foire (Onglet Statistiques)
- **Participants Uniques** : Nombre de leads qualifiés collectés avec numéro algérien valide.
- **Parties Jouées** : Total de l'activité sur le stand.
- **Taux de Victoire & Score Record** : Données d'engagement en temps réel.
- **Audit Anti-Triche** : Parties légitimes vs tentatives frauduleuses bloquées.

### 2. Workflow de Vérification des 3 Gagnants (Onglet Top 3 & Finalistes)
Les abonnements Instagram et TikTok sont déclaratifs lors de l'inscription. Pour les prétendants au podium, l'équipe Raya Nuts doit vérifier visuellement leurs comptes :
1. Les finalistes apparaissent triés par meilleur score validé (puis temps le plus court).
2. Cliquez sur les liens directs Instagram et TikTok pour ouvrir le profil du joueur dans un nouvel onglet.
3. Vérifiez qu'il suit bien `@raya.nuts` et `@rayanuts`.
4. Cliquez sur :
   - **Vérifié (icône verte)** si les abonnements sont conformes.
   - **Refusé (icône rouge)** si le joueur n'est pas abonné.
5. **Rétrogradation dynamique** : Si un finaliste du Top 3 est refusé, il est écarté du podium et le 4ème prend automatiquement sa place dans la liste des lauréats potentiels !

### 3. Clôture Officielle du Concours (Onglet Dates & Clôture)
À la fin du 9ème jour de foire :
1. Assurez-vous que les 3 premiers finalistes ont le statut **Vérifié**.
2. Cliquez sur le bouton rouge **« Clôturer le Concours et Déclarer les 3 Gagnants »**.
3. Le système fige définitivement la table `gagnants`, verrouille le statut à `clos` et bloque toute nouvelle tentative de jeu.

### 4. Exports CSV / Excel (Toutes les vues)
- **Participants** : Export de la base de prospects pour futures campagnes SMS/Marketing.
- **Parties** : Journal complet pour audit technique.
- **Classement & Gagnants** : Document officiel pour la cérémonie de remise des prix.
