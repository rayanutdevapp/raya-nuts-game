import { GameConfig, GameState, GameStatus, Move, MoveRecord, Tile } from './types';
import { generateBoard } from './generator';
import { isTileFree, getAvailablePairs, isGameBlocked } from './rules';
import { PRNG } from './prng';
import { shuffleRemainingTiles } from './shuffle';
import { isMatch, matchKey } from './match';

export const DEFAULT_CONFIG: GameConfig = {
  basePairScore: 100,
  comboWindowMs: 3500,
  maxComboMultiplier: 3.0,
  hintPenalty: 30,
  shufflePenalty: 50,
  undoPenalty: 20,
  maxHints: 3,
  maxShuffles: 2,
  maxUndos: 3
};

/**
 * Crée une nouvelle partie déterministe
 */
export function createGame(
  seed: string,
  level: number = 1,
  config: GameConfig = DEFAULT_CONFIG
): GameState {
  const tiles = generateBoard({ seed, level });
  const totalPairs = tiles.length / 2;

  return {
    seed,
    level,
    tiles,
    selectedTileId: null,
    moves: [],
    moveHistory: [],
    score: 0,
    combo: 0,
    lastMatchTime: 0,
    status: 'playing',
    startTime: Date.now(),
    endTime: null,
    hintsRemaining: config.maxHints,
    shufflesRemaining: config.maxShuffles,
    undosRemaining: config.maxUndos,
    pairsRemaining: totalPairs,
    totalPairs
  };
}

export interface TileSelectionResult {
  state: GameState;
  action: 'selected' | 'unselected' | 'matched' | 'invalid';
  matchedTiles?: [Tile, Tile];
  pointsGained?: number;
}

/**
 * Traite la sélection d'une tuile par le joueur
 */
export function selectTile(
  state: GameState,
  tileId: string,
  now: number = Date.now(),
  config: GameConfig = DEFAULT_CONFIG
): TileSelectionResult {
  if (state.status !== 'playing') {
    return { state, action: 'invalid' };
  }

  const targetTile = state.tiles.find(t => t.id === tileId);
  if (!targetTile || targetTile.isRemoved) {
    return { state, action: 'invalid' };
  }

  // Vérifier si la tuile est légalement libre
  if (!isTileFree(targetTile, state.tiles)) {
    return { state, action: 'invalid' };
  }

  // Si aucune tuile n'était sélectionnée, on sélectionne celle-ci
  if (!state.selectedTileId) {
    return {
      state: {
        ...state,
        selectedTileId: tileId
      },
      action: 'selected'
    };
  }

  // Si la même tuile est cliquée, on la désélectionne
  if (state.selectedTileId === tileId) {
    return {
      state: {
        ...state,
        selectedTileId: null
      },
      action: 'unselected'
    };
  }

  // Une première tuile était déjà sélectionnée : tentative d'appariement
  const firstTile = state.tiles.find(t => t.id === state.selectedTileId)!;

  // Si les deux tuiles ont le même produit : MATCH !
  if (isMatch(firstTile.productId, targetTile.productId)) {
    const elapsedSinceStart = now - state.startTime;
    const timeSinceLastMatch = now - state.lastMatchTime;

    // Calcul du combo
    const isCombo = state.lastMatchTime > 0 && timeSinceLastMatch <= config.comboWindowMs;
    const newCombo = isCombo ? state.combo + 1 : 0;
    const comboMultiplier = Math.min(1 + newCombo * 0.3, config.maxComboMultiplier);

    const pointsGained = Math.round(config.basePairScore * comboMultiplier);

    // Enregistrer le coup
    const move: Move = {
      t: elapsedSinceStart,
      tileId1: firstTile.id,
      tileId2: targetTile.id,
      productId: matchKey(firstTile.productId)
    };

    const historyRecord: MoveRecord = {
      tile1: { ...firstTile },
      tile2: { ...targetTile },
      scoreGained: pointsGained,
      comboGained: newCombo,
      timestamp: now
    };

    // Marquer les tuiles comme retirées
    const updatedTiles = state.tiles.map(t => {
      if (t.id === firstTile.id || t.id === targetTile.id) {
        return { ...t, isRemoved: true };
      }
      return t;
    });

    const newPairsRemaining = state.pairsRemaining - 1;
    let newStatus: GameStatus = state.status;
    let endTime = state.endTime;

    if (newPairsRemaining === 0) {
      newStatus = 'won';
      endTime = now;
    } else if (isGameBlocked(updatedTiles)) {
      newStatus = 'blocked';
    }

    const nextState: GameState = {
      ...state,
      tiles: updatedTiles,
      selectedTileId: null,
      moves: [...state.moves, move],
      moveHistory: [...state.moveHistory, historyRecord],
      score: state.score + pointsGained,
      combo: newCombo,
      lastMatchTime: now,
      pairsRemaining: newPairsRemaining,
      status: newStatus,
      endTime
    };

    return {
      state: nextState,
      action: 'matched',
      matchedTiles: [firstTile, targetTile],
      pointsGained
    };
  }

  // Produits différents : on bascule simplement la sélection sur la nouvelle tuile libre
  return {
    state: {
      ...state,
      selectedTileId: tileId
    },
    action: 'selected'
  };
}

/**
 * Annule le dernier coup (Undo)
 */
export function undoLastMove(
  state: GameState,
  config: GameConfig = DEFAULT_CONFIG
): GameState {
  if (state.moveHistory.length === 0 || state.undosRemaining <= 0) {
    return state;
  }

  const lastRecord = state.moveHistory[state.moveHistory.length - 1];
  const newHistory = state.moveHistory.slice(0, -1);
  const newMoves = state.moves.slice(0, -1);

  // Restaurer les deux tuiles
  const updatedTiles = state.tiles.map(t => {
    if (t.id === lastRecord.tile1.id || t.id === lastRecord.tile2.id) {
      return { ...t, isRemoved: false };
    }
    return t;
  });

  const penalty = config.undoPenalty;
  const newScore = Math.max(0, state.score - lastRecord.scoreGained - penalty);

  return {
    ...state,
    tiles: updatedTiles,
    selectedTileId: null,
    moves: newMoves,
    moveHistory: newHistory,
    score: newScore,
    combo: 0,
    undosRemaining: state.undosRemaining - 1,
    pairsRemaining: state.pairsRemaining + 1,
    status: 'playing',
    endTime: null
  };
}

/**
 * Demande un indice (Hint)
 */
export function requestHint(
  state: GameState,
  config: GameConfig = DEFAULT_CONFIG
): { state: GameState; hintPair: [Tile, Tile] | null } {
  if (state.hintsRemaining <= 0 || state.status !== 'playing') {
    return { state, hintPair: null };
  }

  const pairs = getAvailablePairs(state.tiles);
  if (pairs.length === 0) {
    return { state, hintPair: null };
  }

  const bestPair = pairs[0];
  const newScore = Math.max(0, state.score - config.hintPenalty);

  const nextState: GameState = {
    ...state,
    score: newScore,
    hintsRemaining: state.hintsRemaining - 1
  };

  return { state: nextState, hintPair: bestPair };
}

/**
 * Effectue un mélange garanti solvable (Shuffle)
 */
export function performShuffle(
  state: GameState,
  config: GameConfig = DEFAULT_CONFIG
): GameState {
  if (state.shufflesRemaining <= 0 || state.status === 'won') {
    return state;
  }

  const prng = new PRNG(`${state.seed}_shuffle_${state.shufflesRemaining}`);
  const shuffledTiles = shuffleRemainingTiles(state.tiles, prng);
  const newScore = Math.max(0, state.score - config.shufflePenalty);

  const isBlocked = isGameBlocked(shuffledTiles);

  return {
    ...state,
    tiles: shuffledTiles,
    selectedTileId: null,
    score: newScore,
    shufflesRemaining: state.shufflesRemaining - 1,
    status: isBlocked ? 'blocked' : 'playing'
  };
}
