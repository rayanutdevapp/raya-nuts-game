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

export const MahjongBoard: React.FC<MahjongBoardProps> = ({
  tiles,
  selectedTileId,
  hintPair,
  onTileClick,
  disabled = false
}) => {
  // Calcul dynamique des bornes pour centrer et adapter l'échelle
  const activeTiles = tiles.filter(t => !t.isRemoved);

  let minX = 0, maxX = 4, minY = 0, maxY = 6;
  tiles.forEach(t => {
    if (t.x < minX) minX = t.x;
    if (t.x > maxX) maxX = t.x;
    if (t.y < minY) minY = t.y;
    if (t.y > maxY) maxY = t.y;
  });

  const cols = maxX - minX + 1;
  const rows = maxY - minY + 1;

  // Dimensions relatives d'une tuile (adaptées portrait 360-430px)
  // Sur un écran de 380px de large, avec 5 colonnes, une tuile fait ~58px
  const tileWidth = 56;
  const tileHeight = 68;

  const boardWidth = cols * tileWidth + 30;
  const boardHeight = rows * tileHeight + 40;

  return (
    <div className="relative w-full overflow-hidden flex items-center justify-center py-2 select-none">
      <div
        className="relative"
        style={{
          width: `${boardWidth}px`,
          height: `${boardHeight}px`,
          maxWidth: '100vw',
          transform: 'scale(clamp(0.72, 90vw / 360, 1))',
          transformOrigin: 'center center'
        }}
      >
        {tiles.map((tile) => {
          if (tile.isRemoved) return null;

          const isSelected = selectedTileId === tile.id;
          const isHinted = hintPair ? (hintPair[0].id === tile.id || hintPair[1].id === tile.id) : false;
          const free = isTileFree(tile, tiles);
          const product = productsMap.get(tile.productId);

          // Position absolue basée sur la grille
          const posX = (tile.x - minX) * tileWidth + 12;
          const posY = (tile.y - minY) * tileHeight + 12;

          // Décalage 3D en fonction de la couche Z
          const zElevation = tile.z * 4;
          const zIndex = Math.floor(tile.z * 100 + tile.y * 10 + tile.x);

          return (
            <button
              key={tile.id}
              type="button"
              disabled={disabled}
              onClick={() => onTileClick(tile.id)}
              style={{
                position: 'absolute',
                left: `${posX - zElevation}px`,
                top: `${posY - zElevation}px`,
                width: `${tileWidth - 4}px`,
                height: `${tileHeight - 4}px`,
                zIndex
              }}
              className={`
                group rounded-lg border flex flex-col items-center justify-between p-1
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
                    loading="lazy"
                  />
                ) : (
                  <span className="text-xs font-bold text-neutral-700">#{tile.productId}</span>
                )}
              </div>

              {/* Libellé court pour lisibilité immédiate à la foire */}
              <div
                className={`
                  w-full text-center py-0.5 px-0.5 rounded text-[9px] font-extrabold truncate uppercase tracking-tight
                  ${isSelected
                    ? 'bg-raya-red text-white'
                    : isHinted
                    ? 'bg-raya-gold-dark text-black'
                    : 'bg-neutral-800 text-neutral-100'
                  }
                `}
              >
                {product?.shortName || `P-${tile.productId}`}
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
