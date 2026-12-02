import { Tile } from './types';
import { PRNG } from './prng';
import { getAvailablePairs, getFreeTiles } from './rules';
import { isMatch } from './match';

/**
 * Réorganise les tuiles restantes actives en garantissant au moins une paire jouable.
 */
export function shuffleRemainingTiles(tiles: Tile[], prng: PRNG): Tile[] {
  const activeTiles = tiles.filter(t => !t.isRemoved);
  if (activeTiles.length < 2) return tiles;

  // Extraire les identifiants de produits des tuiles actives
  const productIds = activeTiles.map(t => t.productId);

  // Faire jusqu'à 50 tentatives de mélange pour trouver une configuration avec au moins une paire jouable
  let solved = false;
  let attempts = 0;

  while (!solved && attempts < 50) {
    attempts++;
    const shuffledProducts = prng.shuffle(productIds);

    // Appliquer temporairement
    activeTiles.forEach((tile, i) => {
      tile.productId = shuffledProducts[i];
    });

    const pairs = getAvailablePairs(tiles);
    if (pairs.length > 0) {
      solved = true;
      break;
    }
  }

  // Si le simple mélange aléatoire n'a pas suffi, forcer manuellement au moins une paire parmi les tuiles libres
  if (!solved) {
    const freeTiles = getFreeTiles(tiles);
    if (freeTiles.length >= 2) {
      // Donner le même produit aux deux premières tuiles libres
      const targetProduct = freeTiles[0].productId;
      // Trouver une autre tuile ayant targetProduct et échanger
      const donor = activeTiles.find(t => t.id !== freeTiles[0].id && isMatch(t.productId, targetProduct));
      if (donor && donor.id !== freeTiles[1].id) {
        const temp = freeTiles[1].productId;
        freeTiles[1].productId = donor.productId;
        donor.productId = temp;
      }
    }
  }

  return [...tiles];
}
