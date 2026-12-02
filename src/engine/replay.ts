import { GameConfig, Move, ValidationResult } from './types';
import { generateBoard } from './generator';
import { isTileFree } from './rules';
import { DEFAULT_CONFIG } from './game';
import { isMatch, matchKey } from './match';

export interface ValidateGamePayload {
  seed: string;
  level: number;
  moves: Move[];
  durationMs: number;
  config?: GameConfig;
  minAllowedDurationMs?: number;
}

/**
 * Rejoue rigoureusement une partie complète à partir de sa graine et de sa liste de coups.
 * Recalcule le score exact et vérifie chaque règle anti-triche :
 * - Coups chronologiques
 * - Tuiles existantes et actives
 * - Tuiles libres au moment du coup
 * - Produits identiques
 * - Durée globale réaliste (> seuil physique minimum par coup)
 * - Toutes les paires complétées pour déclarer victoire
 */
export function replayAndValidateGame(payload: ValidateGamePayload): ValidationResult {
  const {
    seed,
    level,
    moves,
    durationMs,
    config = DEFAULT_CONFIG,
    minAllowedDurationMs = 15000 // 15s minimum absolu pour une partie complète
  } = payload;

  // 1. Contrôle de la durée minimale
  if (durationMs < minAllowedDurationMs) {
    return {
      valid: false,
      score: 0,
      durationMs,
      pairsCompleted: 0,
      totalPairs: 0,
      reason: `Durée de partie suspecte (${Math.round(durationMs / 1000)}s < ${minAllowedDurationMs / 1000}s). Vitesse surhumaine détectée.`
    };
  }

  // 2. Générer le plateau initial identique grâce à la graine
  const tiles = generateBoard({ seed, level });
  const totalPairs = tiles.length / 2;

  if (moves.length === 0) {
    return {
      valid: false,
      score: 0,
      durationMs,
      pairsCompleted: 0,
      totalPairs,
      reason: 'Aucun coup soumis.'
    };
  }

  let calculatedScore = 0;
  let combo = 0;
  let lastMoveTime = 0;
  let pairsCompleted = 0;

  // 3. Rejouer chaque coup l'un après l'autre
  for (let i = 0; i < moves.length; i++) {
    const move = moves[i];

    // Vérification de la chronologie des coups
    if (move.t < lastMoveTime) {
      return {
        valid: false,
        score: 0,
        durationMs,
        pairsCompleted,
        totalPairs,
        reason: `Coup #${i + 1} anachronique (${move.t}ms < ${lastMoveTime}ms).`
      };
    }

    // Intervalle minimal réaliste entre deux coups (au moins 200ms pour les réflexes humains)
    if (i > 0 && (move.t - lastMoveTime) < 200) {
      return {
        valid: false,
        score: 0,
        durationMs,
        pairsCompleted,
        totalPairs,
        reason: `Intervalle entre coup #${i} et #${i + 1} irréaliste (${move.t - lastMoveTime}ms < 200ms).`
      };
    }

    // Recherche des deux tuiles
    const t1 = tiles.find(t => t.id === move.tileId1);
    const t2 = tiles.find(t => t.id === move.tileId2);

    if (!t1 || !t2) {
      return {
        valid: false,
        score: 0,
        durationMs,
        pairsCompleted,
        totalPairs,
        reason: `Coup #${i + 1} : tuile introuvable sur le plateau.`
      };
    }

    if (t1.isRemoved || t2.isRemoved) {
      return {
        valid: false,
        score: 0,
        durationMs,
        pairsCompleted,
        totalPairs,
        reason: `Coup #${i + 1} : tentative de rejouer une tuile déjà retirée.`
      };
    }

    // Vérification de la liberté des deux tuiles
    if (!isTileFree(t1, tiles)) {
      return {
        valid: false,
        score: 0,
        durationMs,
        pairsCompleted,
        totalPairs,
        reason: `Coup #${i + 1} : la tuile ${t1.id} est bloquée (non libre).`
      };
    }

    if (!isTileFree(t2, tiles)) {
      return {
        valid: false,
        score: 0,
        durationMs,
        pairsCompleted,
        totalPairs,
        reason: `Coup #${i + 1} : la tuile ${t2.id} est bloquée (non libre).`
      };
    }

    // Vérification de l'identité des produits
    if (!isMatch(t1.productId, t2.productId) || matchKey(t1.productId) !== matchKey(move.productId)) {
      return {
        valid: false,
        score: 0,
        durationMs,
        pairsCompleted,
        totalPairs,
        reason: `Coup #${i + 1} : mismatch de produits (${t1.productId} vs ${t2.productId}).`
      };
    }

    // Calcul du score et combo
    const isCombo = i > 0 && (move.t - lastMoveTime) <= config.comboWindowMs;
    combo = isCombo ? combo + 1 : 0;
    const comboMultiplier = Math.min(1 + combo * 0.3, config.maxComboMultiplier);
    const points = Math.round(config.basePairScore * comboMultiplier);

    calculatedScore += points;

    // Retirer les tuiles pour les prochains coups
    t1.isRemoved = true;
    t2.isRemoved = true;
    pairsCompleted++;
    lastMoveTime = move.t;
  }

  // 4. Bonus de rapidité si la partie est gagnée (toutes les paires complétées)
  if (pairsCompleted === totalPairs) {
    // Bonus temps : jusqu'à 600 points si résolu en moins de 3 minutes
    const timeBonus = Math.max(0, Math.round((180000 - durationMs) / 1000) * 5);
    calculatedScore += timeBonus;
  } else {
    // Partie incomplète
    return {
      valid: false,
      score: calculatedScore,
      durationMs,
      pairsCompleted,
      totalPairs,
      reason: `Partie non terminée : ${pairsCompleted}/${totalPairs} paires complétées.`
    };
  }

  return {
    valid: true,
    score: calculatedScore,
    durationMs,
    pairsCompleted,
    totalPairs
  };
}
