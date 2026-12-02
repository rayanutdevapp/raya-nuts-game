import React from 'react';
import { Tile } from '../engine/types';
import { isTileFree } from '../engine/rules';
import { matchKey } from '../engine/match';
import productsData from '../data/products.json';

interface MahjongBoardProps {
  tiles: Tile[];
  selectedTileId: string | null;
  hintPair: [Tile, Tile] | null;
  onTileClick: (tileId: string) => void;
  disabled?: boolean;
}

// Map rapide des produits par ID
const productsMap = new Map(productsData.map(p => [p.id, p]));

// Zone de jeu fixe (portrait) : 65 mm de large x 95 mm de haut.
// Capacité maximale : 7 tuiles en horizontal et 9 tuiles en vertical.
// Toutes les tailles sont en mm CSS (pas de transform: scale) : le navigateur dessine
// directement à la résolution de l'écran, donc rendu net sur les écrans haute densité.
const ZONE_WIDTH_MM = 65;
const ZONE_HEIGHT_MM = 95;
const MAX_COLS = 7;
const MAX_ROWS = 9;
const BASE_CELL_W_MM = ZONE_WIDTH_MM / MAX_COLS;
const BASE_CELL_H_MM = ZONE_HEIGHT_MM / MAX_ROWS;
const TILE_GAP_MM = 0.5;
const Z_ELEVATION_MM = 0.5;

export const MahjongBoard: React.FC<MahjongBoardProps> = ({
  tiles,
  selectedTileId,
  hintPair,
  onTileClick,
  disabled = false
}) => {
  // Bornes réelles du plateau (en unités de tuile)
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  tiles.forEach(t => {
    if (t.x < minX) minX = t.x;
    if (t.x > maxX) maxX = t.x;
    if (t.y < minY) minY = t.y;
    if (t.y > maxY) maxY = t.y;
  });
  if (!isFinite(minX)) { minX = 0; maxX = 0; minY = 0; maxY = 0; }

  const cols = maxX - minX + 1;
  const rows = maxY - minY + 1;

  // Agrandit le plateau pour remplir la zone, sans jamais dépasser 7 colonnes x 9 rangées
  const scale = Math.min(MAX_COLS / (cols + 0.2), MAX_ROWS / (rows + 0.2));
  const cellW = BASE_CELL_W_MM * scale;
  const cellH = BASE_CELL_H_MM * scale;
  const tileWidth = cellW - TILE_GAP_MM;
  const tileHeight = cellH - TILE_GAP_MM;

  // Centrage du plateau dans la zone 65 x 95 mm
  const offsetX = (ZONE_WIDTH_MM - cols * cellW) / 2;
  const offsetY = (ZONE_HEIGHT_MM - rows * cellH) / 2;
  const labelFontMm = Math.max(1.7, cellW * 0.2);

  return (
    <div className="relative w-full overflow-hidden flex items-center justify-center py-2 select-none">
      <div
        className="relative"
        style={{
          width: `${ZONE_WIDTH_MM}mm`,
          height: `${ZONE_HEIGHT_MM}mm`
        }}
      >
        {tiles.map((tile) => {
          if (tile.isRemoved) return null;

          const isSelected = selectedTileId === tile.id;
          const isHinted = hintPair ? (hintPair[0].id === tile.id || hintPair[1].id === tile.id) : false;
          const free = isTileFree(tile, tiles);
          const product = productsMap.get(tile.productId);
          // Libellé commun à la famille (ex. cajou et cajou sans sel affichent tous deux "Cajou")
          const labelProduct = productsMap.get(matchKey(tile.productId)) ?? product;

          // Position absolue basée sur la grille
          const posX = offsetX + (tile.x - minX) * cellW + TILE_GAP_MM / 2;
          const posY = offsetY + (tile.y - minY) * cellH + TILE_GAP_MM / 2;

          // Décalage 3D en fonction de la couche Z
          const zElevation = tile.z * Z_ELEVATION_MM;
          const zIndex = Math.floor(tile.z * 100 + tile.y * 10 + tile.x);

          return (
            <button
              key={tile.id}
              type="button"
              disabled={disabled}
              onClick={() => onTileClick(tile.id)}
              style={{
                position: 'absolute',
                left: `${posX - zElevation}mm`,
                top: `${posY - zElevation}mm`,
                width: `${tileWidth}mm`,
                height: `${tileHeight}mm`,
                padding: `${cellW * 0.05}mm`,
                zIndex
              }}
              className={`
                group rounded-md border flex flex-col items-center justify-between
                transition-all duration-150 transform active:scale-95
                ${isSelected
                  ? 'bg-gradient-to-b from-white to-neutral-100 border-raya-red ring-2 ring-raya-red tile-selected-shadow -translate-y-1'
                  : isHinted
                  ? 'bg-gradient-to-b from-raya-gold-light to-raya-gold border-raya-gold-dark ring-2 ring-raya-gold-dark tile-hint-shadow animate-bounce-subtle'
                  : free
                  ? 'bg-gradient-to-b from-neutral-100 to-neutral-200 border-neutral-300 tile-shadow hover:brightness-105'
                  : 'bg-gradient-to-b from-neutral-300 to-neutral-400 border-neutral-500 opacity-60 brightness-75 cursor-not-allowed'
                }
              `}
            >
              {/* Image produit optimisée WebP */}
              <div className="w-full flex-1 flex items-center justify-center overflow-hidden pt-0.5">
                {product?.image ? (
                  <img
                    src={product.image}
                    alt={product.name}
                    className="max-h-full max-w-full object-contain filter drop-shadow-sm pointer-events-none"
                    decoding="async"
                    draggable={false}
                  />
                ) : (
                  <span className="text-xs font-bold text-neutral-700">#{tile.productId}</span>
                )}
              </div>

              {/* Libellé court pour lisibilité immédiate à la foire */}
              <div
                className={`
                  w-full text-center rounded font-extrabold truncate uppercase tracking-tight leading-none
                  ${isSelected
                    ? 'bg-raya-red text-white'
                    : isHinted
                    ? 'bg-raya-gold-dark text-black'
                    : 'bg-neutral-800 text-neutral-100'
                  }
                `}
                style={{ fontSize: `${labelFontMm}mm`, padding: '0.25mm 0.2mm' }}
              >
                {labelProduct?.shortName || `P-${tile.productId}`}
              </div>

              {/* Relief 3D latéral */}
              {tile.z > 0 && (
                <div
                  className="absolute bottom-[-3px] right-[-3px] left-[3px] h-[3px] bg-neutral-600/40 rounded-b-lg pointer-events-none"
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
