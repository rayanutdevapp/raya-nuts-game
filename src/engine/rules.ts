import { Tile } from './types';
import { isMatch } from './match';

/**
 * Vérifie si une tuile est libre (sélectionnable et jouable).
 * Règles officielles Mahjong Solitaire :
 * 1. Rien n'est posé au-dessus d'elle (couche z supérieure couvrant sa surface).
 * 2. Au moins un de ses deux côtés (gauche ou droite) est complètement dégagé sur sa couche z.
 */
export function isTileFree(tile: Tile, allTiles: Tile[]): boolean {
  if (tile.isRemoved) return false;

  const activeTiles = allTiles.filter(t => !t.isRemoved && t.id !== tile.id);

  // 1. Vérification du dessus : y a-t-il une tuile active à z > tile.z qui chevauche ?
  // On considère un chevauchement si |x - x_other| < 1.0 et |y - y_other| < 1.0
  const isCovered = activeTiles.some(other => {
    if (other.z <= tile.z) return false;
    const overlapX = Math.abs(other.x - tile.x) < 0.99;
    const overlapY = Math.abs(other.y - tile.y) < 0.99;
    return overlapX && overlapY;
  });

  if (isCovered) return false;

  // 2. Vérification des côtés gauche et droite sur la même couche z
  // Côté gauche bloqué si une tuile existe à x = tile.x - 1 avec chevauchement en Y
  const isLeftBlocked = activeTiles.some(other => {
    if (other.z !== tile.z) return false;
    const isAdjacentLeft = Math.abs(tile.x - other.x - 1.0) < 0.05;
    const overlapY = Math.abs(other.y - tile.y) < 0.99;
    return isAdjacentLeft && overlapY;
  });

  // Côté droite bloqué si une tuile existe à x = tile.x + 1 avec chevauchement en Y
  const isRightBlocked = activeTiles.some(other => {
    if (other.z !== tile.z) return false;
    const isAdjacentRight = Math.abs(other.x - tile.x - 1.0) < 0.05;
    const overlapY = Math.abs(other.y - tile.y) < 0.99;
    return isAdjacentRight && overlapY;
  });

  // La tuile est libre si AU MOINS un côté est dégagé
  return !isLeftBlocked || !isRightBlocked;
}

/**
 * Retourne toutes les tuiles actuellement libres
 */
export function getFreeTiles(tiles: Tile[]): Tile[] {
  return tiles.filter(tile => isTileFree(tile, tiles));
}

/**
 * Trouve toutes les paires jouables immédiatement disponibles
 */
export function getAvailablePairs(tiles: Tile[]): Array<[Tile, Tile]> {
  const freeTiles = getFreeTiles(tiles);
  const pairs: Array<[Tile, Tile]> = [];

  for (let i = 0; i < freeTiles.length; i++) {
    for (let j = i + 1; j < freeTiles.length; j++) {
      if (isMatch(freeTiles[i].productId, freeTiles[j].productId)) {
        pairs.push([freeTiles[i], freeTiles[j]]);
      }
    }
  }

  return pairs;
}

/**
 * Vérifie si le plateau est bloqué (plus aucun coup légal disponible)
 */
export function isGameBlocked(tiles: Tile[]): boolean {
  const remainingTiles = tiles.filter(t => !t.isRemoved);
  if (remainingTiles.length === 0) return false; // Déjà gagné
  return getAvailablePairs(tiles).length === 0;
}
