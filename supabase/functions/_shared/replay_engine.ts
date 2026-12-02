// Moteur pur de replay et validation anti-triche pour Supabase Edge Functions (Deno)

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
  t: number;
  tileId1: string;
  tileId2: string;
  productId: number;
}

export interface ValidationResult {
  valid: boolean;
  score: number;
  durationMs: number;
  pairsCompleted: number;
  totalPairs: number;
  reason?: string;
}

class PRNG {
  private state: number;

  constructor(seed: string | number) {
    this.state = typeof seed === 'number' ? seed : this.hashString(seed);
  }

  private hashString(str: string): number {
    let hash = 1779033703 ^ str.length;
    for (let i = 0; i < str.length; i++) {
      hash = Math.imul(hash ^ str.charCodeAt(i), 3432918353);
      hash = (hash << 13) | (hash >>> 19);
    }
    return hash >>> 0;
  }

  next(): number {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  nextInt(min: number, max: number): number {
    return Math.floor(this.next() * (max - min + 1)) + min;
  }

  shuffle<T>(array: T[]): T[] {
    const copy = [...array];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = this.nextInt(0, i);
      const temp = copy[i];
      copy[i] = copy[j];
      copy[j] = temp;
    }
    return copy;
  }
}

function isTileFree(tile: Tile, allTiles: Tile[]): boolean {
  if (tile.isRemoved) return false;
  const activeTiles = allTiles.filter(t => !t.isRemoved && t.id !== tile.id);

  // 1. Couche supérieure
  const isCovered = activeTiles.some(other => {
    if (other.z <= tile.z) return false;
    return Math.abs(other.x - tile.x) < 0.99 && Math.abs(other.y - tile.y) < 0.99;
  });
  if (isCovered) return false;

  // 2. Côté gauche & droit
  const isLeftBlocked = activeTiles.some(other => {
    if (other.z !== tile.z) return false;
    return Math.abs(tile.x - other.x - 1.0) < 0.05 && Math.abs(other.y - tile.y) < 0.99;
  });

  const isRightBlocked = activeTiles.some(other => {
    if (other.z !== tile.z) return false;
    return Math.abs(other.x - tile.x - 1.0) < 0.05 && Math.abs(other.y - tile.y) < 0.99;
  });

  return !isLeftBlocked || !isRightBlocked;
}

function getLayoutPositions(level: number): TilePosition[] {
  const positions: TilePosition[] = [];
  if (level === 2) {
    // Niveau 2 : Stand de Foire (44 tuiles = 22 paires)
    for (let y = 0; y < 7; y++) {
      for (let x = 0; x < 4; x++) {
        positions.push({ x: x + 0.5, y, z: 0 });
      }
    }
    positions.push({ x: -0.5, y: 3, z: 0 });
    positions.push({ x: 4.5, y: 3, z: 0 });
    positions.push({ x: -0.5, y: 4, z: 0 });
    positions.push({ x: 4.5, y: 4, z: 0 });
    for (let y = 1; y < 6; y++) {
      positions.push({ x: 1.5, y, z: 1 });
      positions.push({ x: 2.5, y, z: 1 });
    }
    positions.push({ x: 2, y: 2.5, z: 2 });
    positions.push({ x: 2, y: 3.5, z: 2 });
  } else if (level === 3) {
    // Niveau 3 : La Noisette Royale (52 tuiles = 26 paires)
    for (let y = 0; y < 8; y++) {
      const width = (y === 0 || y === 7) ? 2 : (y === 1 || y === 6) ? 4 : 6;
      const startX = (6 - width) / 2;
      for (let i = 0; i < width; i++) {
        positions.push({ x: startX + i, y, z: 0 });
      }
    }
    for (let y = 2; y <= 5; y++) {
      for (let x = 1.5; x <= 3.5; x += 1) {
        positions.push({ x, y, z: 1 });
      }
    }
    positions.push({ x: 2, y: 3, z: 2 });
    positions.push({ x: 3, y: 3, z: 2 });
    positions.push({ x: 2, y: 4, z: 2 });
    positions.push({ x: 3, y: 4, z: 2 });
  } else {
    // Niveau 1 (défaut) : Pyramide Raya (36 tuiles = 18 paires)
    for (let y = 0; y < 6; y++) {
      for (let x = 0; x < 4; x++) {
        positions.push({ x, y, z: 0 });
      }
    }
    for (let y = 0.5; y <= 4.5; y += 1) {
      for (let x = 1; x <= 2; x += 1) {
        positions.push({ x, y, z: 1 });
      }
    }
    positions.push({ x: 1.5, y: 2, z: 2 });
    positions.push({ x: 1.5, y: 3, z: 2 });
  }
  return positions;
}

function generateBoard(seed: string, level: number): Tile[] {
  const positions = getLayoutPositions(level);
  const prng = new PRNG(seed);
  const numPairs = positions.length / 2;

  const productPool = Array.from({ length: 18 }, (_, i) => i + 1);
  const pairProducts: number[] = [];
  while (pairProducts.length < numPairs) {
    const shuffled = prng.shuffle(productPool);
    for (const p of shuffled) {
      if (pairProducts.length < numPairs) pairProducts.push(p);
    }
  }

  const assignedPairs = prng.shuffle(pairProducts);
  const tiles: Tile[] = positions.map((pos, i) => ({
    id: `tile_${i + 1}`,
    productId: 0,
    x: pos.x,
    y: pos.y,
    z: pos.z,
    isRemoved: false
  }));

  const working = tiles.map(t => ({ ...t }));
  let pairIndex = 0;

  while (pairIndex < numPairs) {
    const freeTiles = working.filter(t => !t.isRemoved && isTileFree(t, working));
    let t1: Tile, t2: Tile;

    if (freeTiles.length >= 2) {
      const idx1 = prng.nextInt(0, freeTiles.length - 1);
      let idx2 = prng.nextInt(0, freeTiles.length - 1);
      while (idx2 === idx1 && freeTiles.length > 1) {
        idx2 = prng.nextInt(0, freeTiles.length - 1);
      }
      t1 = freeTiles[idx1];
      t2 = freeTiles[idx2];
    } else {
      const remaining = working.filter(t => !t.isRemoved);
      remaining.sort((a, b) => b.z - a.z);
      t1 = remaining[0];
      t2 = remaining[1];
    }

    const prod = assignedPairs[pairIndex];
    t1.productId = prod;
    t2.productId = prod;
    t1.isRemoved = true;
    t2.isRemoved = true;

    const o1 = tiles.find(t => t.id === t1.id)!;
    const o2 = tiles.find(t => t.id === t2.id)!;
    o1.productId = prod;
    o2.productId = prod;

    pairIndex++;
  }

  tiles.forEach(t => (t.isRemoved = false));
  return tiles;
}

export function replayAndValidate(
  seed: string,
  level: number,
  moves: Move[],
  durationMs: number
): ValidationResult {
  // Durée minimale 15 secondes
  if (durationMs < 15000) {
    return {
      valid: false,
      score: 0,
      durationMs,
      pairsCompleted: 0,
      totalPairs: 0,
      reason: `Durée de partie suspecte (${Math.round(durationMs / 1000)}s < 15s). Détection bot.`
    };
  }

  const tiles = generateBoard(seed, level);
  const totalPairs = tiles.length / 2;

  let calculatedScore = 0;
  let combo = 0;
  let lastMoveTime = 0;
  let pairsCompleted = 0;

  for (let i = 0; i < moves.length; i++) {
    const move = moves[i];

    if (move.t < lastMoveTime) {
      return {
        valid: false,
        score: 0,
        durationMs,
        pairsCompleted,
        totalPairs,
        reason: `Coup #${i + 1} anachronique.`
      };
    }

    if (i > 0 && (move.t - lastMoveTime) < 200) {
      return {
        valid: false,
        score: 0,
        durationMs,
        pairsCompleted,
        totalPairs,
        reason: `Intervalle surhumain (< 200ms) détecté au coup #${i + 1}.`
      };
    }

    const t1 = tiles.find(t => t.id === move.tileId1);
    const t2 = tiles.find(t => t.id === move.tileId2);

    if (!t1 || !t2 || t1.isRemoved || t2.isRemoved) {
      return {
        valid: false,
        score: 0,
        durationMs,
        pairsCompleted,
        totalPairs,
        reason: `Coup #${i + 1} : tuiles invalides ou déjà jouées.`
      };
    }

    if (!isTileFree(t1, tiles) || !isTileFree(t2, tiles)) {
      return {
        valid: false,
        score: 0,
        durationMs,
        pairsCompleted,
        totalPairs,
        reason: `Coup #${i + 1} : tentative de retirer une tuile bloquée.`
      };
    }

    if (t1.productId !== t2.productId || t1.productId !== move.productId) {
      return {
        valid: false,
        score: 0,
        durationMs,
        pairsCompleted,
        totalPairs,
        reason: `Coup #${i + 1} : tuiles non appariées (${t1.productId} vs ${t2.productId}).`
      };
    }

    const isCombo = i > 0 && (move.t - lastMoveTime) <= 3500;
    combo = isCombo ? combo + 1 : 0;
    const multiplier = Math.min(1 + combo * 0.3, 3.0);
    const points = Math.round(100 * multiplier);
    calculatedScore += points;

    t1.isRemoved = true;
    t2.isRemoved = true;
    pairsCompleted++;
    lastMoveTime = move.t;
  }

  if (pairsCompleted === totalPairs) {
    const timeBonus = Math.max(0, Math.round((180000 - durationMs) / 1000) * 5);
    calculatedScore += timeBonus;
  } else {
    return {
      valid: false,
      score: calculatedScore,
      durationMs,
      pairsCompleted,
      totalPairs,
      reason: `Partie incomplète (${pairsCompleted}/${totalPairs} paires).`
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
