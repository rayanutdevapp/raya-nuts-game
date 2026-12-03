import React from 'react';
import { Tile } from '../engine/types';
import { isTileFree } from '../engine/rules';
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

// Zone de jeu portrait au format 65 x 95 (rapport 0,684).
// Capacité maximale : 7 tuiles en horizontal et 9 tuiles en vertical.
// La zone prend la largeur de l'écran (jusqu'à 85 mm CSS) et reste dans la hauteur disponible.
// Les tuiles sont dimensionnées en pourcentage de la zone, sans mise à l'échelle d'image :
// le navigateur dessine à la résolution de l'écran (rendu net).
const TILE_RATIO = 65 / 95;
const MAX_COLS = 7;
const MAX_ROWS = 9;
// Proportion de la zone entière nécessaire pour conserver celle des tuiles.
const ZONE_RATIO = TILE_RATIO * MAX_COLS / MAX_ROWS;
const TILE_GAP = 0.04;      // espace entre tuiles, en fraction d'une cellule
const Z_ELEVATION = 0.05;   // décalage 3D par couche, en fraction d'une cellule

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

  // Cellule de base : 1/7 de la largeur, 1/9 de la hauteur. La zone s'adapte à l'écran
  // et conserve le ratio largeur/hauteur des tuiles, sans dépasser 7 colonnes x 9 rangées.
  const zoneWidthCss = `min(96vw, calc((100dvh - 180px) * ${ZONE_RATIO}))`;
  const scale = Math.min(MAX_COLS / (cols + 0.1), MAX_ROWS / (rows + 0.1));
  const cellW = (100 / MAX_COLS) * scale; // en % de la largeur de la zone
  const cellH = (100 / MAX_ROWS) * scale; // en % de la hauteur de la zone
  const tileW = cellW * (1 - TILE_GAP);
  const tileH = cellH * (1 - TILE_GAP);

  // Centrage du plateau dans la zone
  const offsetX = (100 - cols * cellW) / 2;
  const offsetY = (100 - rows * cellH) / 2;

  return (
    <div className="relative w-full overflow-hidden flex items-center justify-center py-2 select-none">
      <div
        className="relative"
        style={{
          ['--zw' as string]: zoneWidthCss,
          width: 'var(--zw)',
          aspectRatio: `${ZONE_RATIO}`
        } as React.CSSProperties}
      >
        {tiles.map((tile) => {
          if (tile.isRemoved) return null;

          const isSelected = selectedTileId === tile.id;
          const isHinted = hintPair ? (hintPair[0].id === tile.id || hintPair[1].id === tile.id) : false;
          const free = isTileFree(tile, tiles);
          const product = productsMap.get(tile.productId);
          const labelProduct = product;

          // Position absolue basée sur la grille
          const posX = offsetX + (tile.x - minX) * cellW + (cellW * TILE_GAP) / 2;
          const posY = offsetY + (tile.y - minY) * cellH + (cellH * TILE_GAP) / 2;

          // Décalage 3D en fonction de la couche Z
          const zElevationX = tile.z * Z_ELEVATION * cellW;
          const zElevationY = tile.z * Z_ELEVATION * cellH;
          const zIndex = Math.floor(tile.z * 100 + tile.y * 10 + tile.x);

          return (
            <button
              key={tile.id}
              type="button"
              disabled={disabled}
              onClick={() => onTileClick(tile.id)}
              style={{
                position: 'absolute',
                left: `${posX - zElevationX}%`,
                top: `${posY - zElevationY}%`,
                width: `${tileW}%`,
                height: `${tileH}%`,
                padding: `calc(var(--zw) * ${cellW * 0.0006})`,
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
                style={{ fontSize: `calc(var(--zw) * ${Math.max(0.022, cellW * 0.0013)})`, padding: '0.1em 0.15em' }}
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
