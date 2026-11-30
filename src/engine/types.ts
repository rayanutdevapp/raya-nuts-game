export interface TilePosition {
  x: number;
  y: number;
  z: number;
}

export interface Tile extends TilePosition {
  id: string;
  productId: number;
  isRemoved: boolean;
}

export interface Move {
  t: number; // Horodatage relatif en ms depuis debut_at
  tileId1: string;
  tileId2: string;
  productId: number;
}

export interface MoveRecord {
  tile1: Tile;
  tile2: Tile;
  scoreGained: number;
  comboGained: number;
  timestamp: number;
}

export type GameStatus = 'idle' | 'playing' | 'won' | 'blocked' | 'abandoned';

export interface GameConfig {
  basePairScore: number;
  comboWindowMs: number;
  maxComboMultiplier: number;
  hintPenalty: number;
  shufflePenalty: number;
  undoPenalty: number;
  maxHints: number;
  maxShuffles: number;
  maxUndos: number;
}

export interface GameState {
  seed: string;
  level: number;
  tiles: Tile[];
  selectedTileId: string | null;
  moves: Move[];
  moveHistory: MoveRecord[];
  score: number;
  combo: number;
  lastMatchTime: number;
  status: GameStatus;
  startTime: number;
  endTime: number | null;
  hintsRemaining: number;
  shufflesRemaining: number;
  undosRemaining: number;
  pairsRemaining: number;
  totalPairs: number;
}

export interface ValidationResult {
  valid: boolean;
  score: number;
  durationMs: number;
  pairsCompleted: number;
  totalPairs: number;
  reason?: string;
}
