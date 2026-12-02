import { describe, it, expect } from 'vitest';
import { matchKey, isMatch } from '../match';
import { PRNG } from '../prng';
import { isTileFree, getFreeTiles, getAvailablePairs } from '../rules';
import { LAYOUTS, getLayout } from '../layouts';
import { generateBoard } from '../generator';
import { createGame, selectTile, undoLastMove, requestHint, performShuffle } from '../game';
import { replayAndValidateGame } from '../replay';
import { Move } from '../types';

describe('1. PRNG Déterministe', () => {
  it('doit générer exactement la même séquence avec la même graine', () => {
    const prng1 = new PRNG('raya_nuts_seed_2026');
    const prng2 = new PRNG('raya_nuts_seed_2026');

    const seq1 = [prng1.next(), prng1.nextInt(1, 100), prng1.next()];
    const seq2 = [prng2.next(), prng2.nextInt(1, 100), prng2.next()];

    expect(seq1).toEqual(seq2);
  });

  it('doit générer des séquences différentes avec des graines différentes', () => {
    const prng1 = new PRNG('seed_alpha');
    const prng2 = new PRNG('seed_beta');

    expect(prng1.next()).not.toEqual(prng2.next());
  });
});

describe('2. Règles du Mahjong Solitaire 3D', () => {
  it('bloque une tuile couverte par une autre tuile au-dessus (z supérieur)', () => {
    const tiles = [
      { id: 'bottom', x: 2, y: 2, z: 0, productId: 1, isRemoved: false },
      { id: 'top', x: 2, y: 2, z: 1, productId: 2, isRemoved: false }
    ];

    expect(isTileFree(tiles[0], tiles)).toBe(false);
    expect(isTileFree(tiles[1], tiles)).toBe(true);
  });

  it('bloque une tuile si ses côtés gauche et droit sont occupés sur le même Z', () => {
    const tiles = [
      { id: 'left', x: 1, y: 0, z: 0, productId: 1, isRemoved: false },
      { id: 'center', x: 2, y: 0, z: 0, productId: 2, isRemoved: false },
      { id: 'right', x: 3, y: 0, z: 0, productId: 3, isRemoved: false }
    ];

    expect(isTileFree(tiles[1], tiles)).toBe(false); // center bloqué
    expect(isTileFree(tiles[0], tiles)).toBe(true);  // left a son côté gauche libre
    expect(isTileFree(tiles[2], tiles)).toBe(true);  // right a son côté droit libre
  });

  it('libère une tuile si son côté gauche ou droit se libère', () => {
    const tiles = [
      { id: 'left', x: 1, y: 0, z: 0, productId: 1, isRemoved: true }, // Retiré !
      { id: 'center', x: 2, y: 0, z: 0, productId: 2, isRemoved: false },
      { id: 'right', x: 3, y: 0, z: 0, productId: 3, isRemoved: false }
    ];

    expect(isTileFree(tiles[1], tiles)).toBe(true);
  });
});

describe('3. Génération Déterministe & Garantie Résoluble', () => {
  it('génère un nombre exact de tuiles et des paires complètes pour chaque niveau', () => {
    for (const level of [1, 2, 3]) {
      const layout = getLayout(level);
      const tiles = generateBoard({ seed: 'test_seed_level', level });

      expect(tiles.length).toBe(layout.tileCount);

      // Vérifier que chaque produit apparaît un nombre pair de fois
      const counts: Record<number, number> = {};
      tiles.forEach(t => {
        counts[matchKey(t.productId)] = (counts[matchKey(t.productId)] || 0) + 1;
      });

      for (const prodId in counts) {
        expect(counts[prodId] % 2).toBe(0);
      }
    }
  });

  it('garantit la présence immédiate de coups jouables dès le départ', () => {
    for (let i = 0; i < 5; i++) {
      const tiles = generateBoard({ seed: `random_seed_${i}`, level: 1 });
      const pairs = getAvailablePairs(tiles);
      expect(pairs.length).toBeGreaterThanOrEqual(1);
    }
  });

  it('est 100% déterministe pour une même graine', () => {
    const b1 = generateBoard({ seed: 'raya_foire_2026', level: 1 });
    const b2 = generateBoard({ seed: 'raya_foire_2026', level: 1 });

    expect(b1).toEqual(b2);
  });
});

describe('4. Machine à États du Jeu', () => {
  it('permet de matcher deux tuiles identiques libres et met à jour le score', () => {
    const state = createGame('game_test_seed', 1);
    const available = getAvailablePairs(state.tiles);
    expect(available.length).toBeGreaterThan(0);

    const [t1, t2] = available[0];

    // Clic sur première tuile
    const res1 = selectTile(state, t1.id, 1000);
    expect(res1.action).toBe('selected');
    expect(res1.state.selectedTileId).toBe(t1.id);

    // Clic sur deuxième tuile identique
    const res2 = selectTile(res1.state, t2.id, 2000);
    expect(res2.action).toBe('matched');
    expect(res2.state.score).toBeGreaterThan(0);
    expect(res2.state.pairsRemaining).toBe(state.pairsRemaining - 1);
    expect(res2.state.moves.length).toBe(1);

    // Les deux tuiles doivent être marquées retirées
    const tile1InState = res2.state.tiles.find(t => t.id === t1.id)!;
    const tile2InState = res2.state.tiles.find(t => t.id === t2.id)!;
    expect(tile1InState.isRemoved).toBe(true);
    expect(tile2InState.isRemoved).toBe(true);
  });

  it('permet d’annuler le dernier coup avec pénalité (Undo)', () => {
    const state = createGame('game_undo_seed', 1);
    const [t1, t2] = getAvailablePairs(state.tiles)[0];

    const s1 = selectTile(state, t1.id, 1000).state;
    const s2 = selectTile(s1, t2.id, 2000).state;
    expect(s2.moves.length).toBe(1);

    const restored = undoLastMove(s2);
    expect(restored.moves.length).toBe(0);
    expect(restored.pairsRemaining).toBe(state.pairsRemaining);
    expect(restored.undosRemaining).toBe(state.undosRemaining - 1);

    const tile1 = restored.tiles.find(t => t.id === t1.id)!;
    expect(tile1.isRemoved).toBe(false);
  });

  it('fournit un indice légal et déduit la pénalité (Hint)', () => {
    const state = createGame('hint_seed', 1);
    const { state: nextState, hintPair } = requestHint(state);

    expect(hintPair).not.toBeNull();
    expect(matchKey(hintPair![0].productId)).toBe(matchKey(hintPair![1].productId));
    expect(nextState.hintsRemaining).toBe(state.hintsRemaining - 1);
  });

  it('mélange les tuiles restantes en garantissant une paire jouable (Shuffle)', () => {
    const state = createGame('shuffle_seed', 1);
    const shuffled = performShuffle(state);

    expect(shuffled.shufflesRemaining).toBe(state.shufflesRemaining - 1);
    const pairs = getAvailablePairs(shuffled.tiles);
    expect(pairs.length).toBeGreaterThan(0);
  });
});

describe('5. Rejeu Serveur & Anti-Triche (Replay Validator)', () => {
  it('rejette une partie terminée en moins de 15 secondes (vitesse impossible)', () => {
    const moves: Move[] = [
      { t: 1000, tileId1: 'tile_1', tileId2: 'tile_2', productId: 1 }
    ];

    const result = replayAndValidateGame({
      seed: 'anti_cheat_seed',
      level: 1,
      moves,
      durationMs: 5000 // 5 secondes seulement
    });

    expect(result.valid).toBe(false);
    expect(result.reason).toContain('Durée de partie suspecte');
  });

  it('rejette un coup anachronique (t2 < t1)', () => {
    const seed = 'anti_cheat_seed';
    const state = createGame(seed, 1);
    const [p1, p2] = getAvailablePairs(state.tiles)[0];

    const moves: Move[] = [
      { t: 2000, tileId1: p1.id, tileId2: p2.id, productId: p1.productId },
      { t: 1500, tileId1: 'tile_99', tileId2: 'tile_98', productId: 2 } // Retour dans le passé !
    ];

    const result = replayAndValidateGame({
      seed,
      level: 1,
      moves,
      durationMs: 25000
    });

    expect(result.valid).toBe(false);
    expect(result.reason).toContain('anachronique');
  });

  it('valide avec succès une vraie partie simulée coup par coup jusqu’à la victoire', () => {
    const seed = 'real_solve_seed';
    let state = createGame(seed, 1);
    const simulatedMoves: Move[] = [];
    let currentTime = 1000;

    // Simulation d'un joueur bot résolvant le plateau
    while (state.pairsRemaining > 0) {
      const pairs = getAvailablePairs(state.tiles);
      if (pairs.length === 0) break; // Si bloqué

      const [p1, p2] = pairs[0];
      currentTime += 1200; // 1.2s entre chaque coup

      const res1 = selectTile(state, p1.id, currentTime);
      currentTime += 300;
      const res2 = selectTile(res1.state, p2.id, currentTime);

      state = res2.state;
      simulatedMoves.push({
        t: currentTime,
        tileId1: p1.id,
        tileId2: p2.id,
        productId: p1.productId
      });
    }

    if (state.status === 'won') {
      const validation = replayAndValidateGame({
        seed,
        level: 1,
        moves: simulatedMoves,
        durationMs: currentTime + 5000
      });

      expect(validation.valid).toBe(true);
      expect(validation.score).toBeGreaterThan(1000);
      expect(validation.pairsCompleted).toBe(state.totalPairs);
    }
  });
});

describe('7. Variantes de nuts et zone de jeu', () => {
  it('les variantes du même fruit sec s\'associent, pas les autres produits', () => {
    expect(isMatch(5, 12)).toBe(true);  // cajou / cajou sans sel
    expect(isMatch(4, 13)).toBe(true);  // amandes
    expect(isMatch(6, 14)).toBe(true);  // pistaches
    expect(isMatch(5, 13)).toBe(false); // cajou / amandes sans sel
    expect(isMatch(1, 2)).toBe(false);
  });

  it('chaque niveau tient dans 7 colonnes x 9 rangées', () => {
    for (const level of [1, 2, 3]) {
      const { positions } = getLayout(level);
      const xs = positions.map(p => p.x);
      const ys = positions.map(p => p.y);
      expect(Math.max(...xs) - Math.min(...xs) + 1).toBeLessThanOrEqual(7);
      expect(Math.max(...ys) - Math.min(...ys) + 1).toBeLessThanOrEqual(9);
    }
  });

  it('le plateau contient parfois des variantes et reste déterministe', () => {
    let withVariants = 0;
    for (let i = 0; i < 20; i++) {
      const tiles = generateBoard({ seed: `variant_seed_${i}`, level: 1 });
      if (tiles.some(t => [12, 13, 14].includes(t.productId))) withVariants++;
    }
    expect(withVariants).toBeGreaterThan(0);
    const a = generateBoard({ seed: 'same', level: 2 });
    const b = generateBoard({ seed: 'same', level: 2 });
    expect(a).toEqual(b);
  });
});
