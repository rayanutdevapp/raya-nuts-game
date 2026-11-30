import { TilePosition } from './types';

export interface Layout {
  id: number;
  name: string;
  description: string;
  tileCount: number;
  positions: TilePosition[];
}

/**
 * Layout Niveau 1 : Pyramide Raya (36 tuiles = 18 paires)
 * Dimensions adaptées au mobile portrait (4 à 5 colonnes, 6 à 7 rangées)
 */
function createPyramidLayout(): TilePosition[] {
  const positions: TilePosition[] = [];

  // Couche 0 (Base - 24 tuiles)
  // 4 colonnes x 6 rangées
  for (let y = 0; y < 6; y++) {
    for (let x = 0; x < 4; x++) {
      positions.push({ x, y, z: 0 });
    }
  }

  // Couche 1 (Milieu - 10 tuiles)
  // 2 colonnes x 5 rangées décalées au centre
  for (let y = 0.5; y <= 4.5; y += 1) {
    for (let x = 1; x <= 2; x += 1) {
      positions.push({ x, y, z: 1 });
    }
  }

  // Couche 2 (Sommet - 2 tuiles)
  positions.push({ x: 1.5, y: 2, z: 2 });
  positions.push({ x: 1.5, y: 3, z: 2 });

  return positions;
}

/**
 * Layout Niveau 2 : Stand de Foire (44 tuiles = 22 paires)
 */
function createFairStandLayout(): TilePosition[] {
  const positions: TilePosition[] = [];

  // Couche 0 : Grille avec ailes latérales (32 tuiles)
  for (let y = 0; y < 7; y++) {
    for (let x = 0; x < 4; x++) {
      positions.push({ x: x + 0.5, y, z: 0 });
    }
  }
  // Deux tuiles ailes à gauche et droite au centre
  positions.push({ x: -0.5, y: 3, z: 0 });
  positions.push({ x: 4.5, y: 3, z: 0 });
  positions.push({ x: -0.5, y: 4, z: 0 });
  positions.push({ x: 4.5, y: 4, z: 0 });

  // Couche 1 : Coeur central (10 tuiles)
  for (let y = 1; y < 6; y++) {
    positions.push({ x: 1.5, y, z: 1 });
    positions.push({ x: 2.5, y, z: 1 });
  }

  // Couche 2 : Totem central (2 tuiles)
  positions.push({ x: 2, y: 2.5, z: 2 });
  positions.push({ x: 2, y: 3.5, z: 2 });

  return positions;
}

/**
 * Layout Niveau 3 : La Noisette Royale (52 tuiles = 26 paires)
 */
function createRoyalNutLayout(): TilePosition[] {
  const positions: TilePosition[] = [];

  // Couche 0 : Losange étendu (36 tuiles)
  for (let y = 0; y < 8; y++) {
    const width = (y === 0 || y === 7) ? 2 : (y === 1 || y === 6) ? 4 : 6;
    const startX = (6 - width) / 2;
    for (let i = 0; i < width; i++) {
      positions.push({ x: startX + i, y, z: 0 });
    }
  }

  // Couche 1 : Couronne intermédiaire (12 tuiles)
  for (let y = 2; y <= 5; y++) {
    for (let x = 1.5; x <= 3.5; x += 1) {
      positions.push({ x, y, z: 1 });
    }
  }

  // Couche 2 : Cœur de pistache (4 tuiles)
  positions.push({ x: 2, y: 3, z: 2 });
  positions.push({ x: 3, y: 3, z: 2 });
  positions.push({ x: 2, y: 4, z: 2 });
  positions.push({ x: 3, y: 4, z: 2 });

  return positions;
}

export const LAYOUTS: Record<number, Layout> = {
  1: {
    id: 1,
    name: 'Pyramide Raya',
    description: 'Niveau Découverte — 36 tuiles (18 paires)',
    tileCount: 36,
    positions: createPyramidLayout()
  },
  2: {
    id: 2,
    name: 'Stand de Foire',
    description: 'Niveau Foire — 44 tuiles (22 paires)',
    tileCount: 44,
    positions: createFairStandLayout()
  },
  3: {
    id: 3,
    name: 'La Noisette Royale',
    description: 'Niveau Maître — 52 tuiles (26 paires)',
    tileCount: 52,
    positions: createRoyalNutLayout()
  }
};

export function getLayout(level: number = 1): Layout {
  return LAYOUTS[level] || LAYOUTS[1];
}
