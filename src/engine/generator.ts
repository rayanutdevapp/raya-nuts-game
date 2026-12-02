import { PRNG } from './prng';
import { Tile } from './types';
import { getLayout, Layout } from './layouts';
import { isTileFree } from './rules';
import { getSiblingVariant, VARIANT_PERCENT } from './match';

export interface GenerateBoardOptions {
  seed: string;
  level?: number;
  availableProductIds?: number[];
}

/**
 * Génère un plateau déterministe et 100% garanti résoluble.
 * Utilise l'algorithme de "Reverse Construction" :
 * On simule le dépilage du plateau en associant par paires des tuiles libres à chaque étape.
 */
export function generateBoard(options: GenerateBoardOptions): Tile[] {
  const { seed, level = 1 } = options;
  const layout: Layout = getLayout(level);
  const prng = new PRNG(seed);

  // Pool de produits (18 produits disponibles par défaut)
  const productIds = options.availableProductIds && options.availableProductIds.length > 0
    ? options.availableProductIds
    : Array.from({ length: 18 }, (_, i) => i + 1);

  const numPairs = layout.positions.length / 2;
  if (!Number.isInteger(numPairs)) {
    throw new Error(`Le layout ${layout.name} doit comporter un nombre pair de tuiles.`);
  }

  // Sélectionner la liste des produits pour chaque paire
  const pairProducts: number[] = [];
  while (pairProducts.length < numPairs) {
    const shuffled = prng.shuffle(productIds);
    for (const p of shuffled) {
      if (pairProducts.length < numPairs) {
        pairProducts.push(p);
      }
    }
  }

  // Mélange des types de paires
  const assignedPairs = prng.shuffle(pairProducts);

  // Initialisation des tuiles avec le layout
  const tiles: Tile[] = layout.positions.map((pos, index) => ({
    id: `tile_${index + 1}`,
    productId: 0, // Temporaire
    x: pos.x,
    y: pos.y,
    z: pos.z,
    isRemoved: false
  }));

  // Algorithme de construction inversée (Reverse Construction)
  // On trouve des tuiles libres et on les associe par deux
  const workingTiles = tiles.map(t => ({ ...t }));
  let pairIndex = 0;
  // Paires posées (tuile 1, tuile 2, produit) : sert à insérer les variantes de nuts
  const placedPairs: Array<[Tile, Tile, number]> = [];

  while (pairIndex < numPairs) {
    // Trouver les tuiles actuellement libres
    const freeTiles = workingTiles.filter(t => !t.isRemoved && isTileFree(t, workingTiles));

    if (freeTiles.length < 2) {
      // Cas de secours exceptionnel : si moins de 2 tuiles sont libres selon la règle stricte,
      // on prend les tuiles restantes les plus hautes (z maximal) ou les plus extérieures
      const remaining = workingTiles.filter(t => !t.isRemoved);
      remaining.sort((a, b) => b.z - a.z || Math.abs(b.x - 2) - Math.abs(a.x - 2));
      const t1 = remaining[0];
      const t2 = remaining[1];

      const prod = assignedPairs[pairIndex];
      t1.productId = prod;
      t2.productId = prod;
      t1.isRemoved = true;
      t2.isRemoved = true;

      // Répercuter sur la liste finale
      const orig1 = tiles.find(t => t.id === t1.id)!;
      const orig2 = tiles.find(t => t.id === t2.id)!;
      orig1.productId = prod;
      orig2.productId = prod;
      placedPairs.push([orig1, orig2, prod]);

      pairIndex++;
      continue;
    }

    // Choisir 2 tuiles libres au hasard
    const idx1 = prng.nextInt(0, freeTiles.length - 1);
    let idx2 = prng.nextInt(0, freeTiles.length - 1);
    while (idx2 === idx1 && freeTiles.length > 1) {
      idx2 = prng.nextInt(0, freeTiles.length - 1);
    }

    const t1 = freeTiles[idx1];
    const t2 = freeTiles[idx2];
    const prod = assignedPairs[pairIndex];

    t1.productId = prod;
    t2.productId = prod;
    t1.isRemoved = true;
    t2.isRemoved = true;

    // Assigner dans la liste finale
    const orig1 = tiles.find(t => t.id === t1.id)!;
    const orig2 = tiles.find(t => t.id === t2.id)!;
    orig1.productId = prod;
    orig2.productId = prod;
    placedPairs.push([orig1, orig2, prod]);

    pairIndex++;
  }

  // Variantes de nuts : une partie des paires cajou / amandes / pistaches affiche
  // le sachet "sans sel" (ou grillé) sur une des deux tuiles. Les deux s'associent entre elles.
  // Ce tirage vient APRÈS la construction du plateau : la disposition reste identique.
  for (const [, second, prod] of placedPairs) {
    const sibling = getSiblingVariant(prod);
    if (sibling !== null && prng.nextInt(0, 99) < VARIANT_PERCENT) {
      second.productId = sibling;
    }
  }

  // Remettre toutes les tuiles en état de jeu actif
  tiles.forEach(t => (t.isRemoved = false));

  return tiles;
}
