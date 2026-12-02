/**
 * Familles de produits : les variantes d'un même fruit sec s'associent entre elles.
 * [produit de base, variante]  (identifiants de src/data/products.json)
 */
export const VARIANT_FAMILIES: ReadonlyArray<readonly [number, number]> = [
  [5, 12], // Noix de cajou grillées / Cajou sans sel
  [4, 13], // Amandes grillées / Amandes sans sel
  [6, 14]  // Pistaches grillées / Pistaches sans sel
];

/** Pourcentage de paires de nuts dont une des deux tuiles affiche la variante. */
export const VARIANT_PERCENT = 40;

/** Identifiant "de famille" utilisé pour comparer deux tuiles (la variante renvoie le produit de base). */
export function matchKey(productId: number): number {
  for (const [base, variant] of VARIANT_FAMILIES) {
    if (productId === variant) return base;
  }
  return productId;
}

/** Deux tuiles s'associent si elles sont identiques ou si ce sont des variantes du même fruit sec. */
export function isMatch(a: number, b: number): boolean {
  return matchKey(a) === matchKey(b);
}

/** Retourne l'autre sachet de la famille (base <-> variante), ou null si le produit n'a pas de variante. */
export function getSiblingVariant(productId: number): number | null {
  for (const [base, variant] of VARIANT_FAMILIES) {
    if (productId === base) return variant;
    if (productId === variant) return base;
  }
  return null;
}
