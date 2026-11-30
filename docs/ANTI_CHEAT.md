# Système Anti-Triche & Rejeu Serveur — Raya Nuts Game

## 1. Principes Fondamentaux de Sécurité

Dans un concours avec récompenses réelles, la triche client (manipulation du JavaScript, requêtes forgées via Postman/curl, modification de score dans la console devtools) est courante.  
**Raya Nuts Game résout intégralement ce problème selon le principe d'Autorité Serveur Totale (Server-Authoritative Game Engine)**.

### Règle d'or : Aucun score n'est jamais transmis par le client
Le client ne transmet **jamais** de score, de temps validé ou de résultat au serveur. Le client envoie uniquement la liste brute des coups qu'il prétend avoir joués :
```json
{
  "partie_id": "8b584985-c54d-4e92-9653-6bb2ec27c86a",
  "moves": [
    { "t": 1250, "tileId1": "tile_3", "tileId2": "tile_8", "productId": 4 },
    { "t": 2890, "tileId1": "tile_1", "tileId2": "tile_12", "productId": 6 }
  ],
  "duration_ms": 68400
}
```

---

## 2. Déroulement du Contrôle dans l'Edge Function `submit-game`

Lorsque l'Edge Function reçoit la soumission, elle exécute la séquence d'audit suivante :

### 1. Protection Anti-Rejeu (Replay Attack)
- Le serveur vérifie que la ligne `parties` associée est bien au statut `'en_cours'`.
- Si la partie est déjà `'validee'` ou `'rejetee'`, la requête est immédiatement rejetée (code HTTP 409). Il est impossible de rejouer deux fois la même partie gagnante.

### 2. Contrôle de Vitesse Surhumaine (Bot Detection)
- Durée minimale absolue : **15 secondes** pour résoudre un plateau de 36 tuiles (18 paires). Toute partie inférieure à ce seuil est rejetée avec le motif :  
  `"Durée de partie suspecte (< 15s). Vitesse surhumaine détectée."`
- Intervalle minimal entre 2 coups : au moins **200 ms**. Le temps de réaction humain + geste tactile ne peut pas être inférieur à ce seuil physique.

### 3. Simulation Intégrale à partir de la Graine
- Le serveur génère le plateau initial exact grâce à la `graine` (seed) enregistrée lors de `start-game`.
- Le serveur applique chaque coup l'un après l'autre :
  1. *Existence* : les deux tuiles doivent exister et ne pas avoir déjà été retirées.
  2. *Règle 3D du Mahjong* : les deux tuiles doivent être **légalement libres** au moment précis où le coup a été joué (dessus dégagé + gauche ou droite libre).
  3. *Identité des produits* : les deux tuiles doivent afficher le même produit Raya Nuts.
  4. *Calcul officiel du score* : le serveur applique lui-même les points de base, les bonus produits et les multiplicateurs de combos.
- Le serveur vérifie que **100% des paires** ont été complétées pour déclarer victoire.

---

## 3. Quotas Quotidiens & Rate Limiting

- **Limite de 5 parties par participant et par jour** (calibré sur le fuseau horaire algérien `Africa/Algiers`).
- Au-delà de 5 tentatives dans la même journée, `start-game` refuse la création d'une nouvelle partie (code HTTP 429).
- Le serveur vérifie également la cohérence de l'adresse IP et de l'User-Agent.
