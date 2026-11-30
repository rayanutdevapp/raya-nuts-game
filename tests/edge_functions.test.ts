import { describe, it, expect } from 'vitest';
import { replayAndValidate, Move } from '../supabase/functions/_shared/replay_engine';
import { createGame } from '../src/engine/game';
import { getAvailablePairs } from '../src/engine/rules';

describe('Supabase Edge Functions - Replay Engine Tests', () => {
  it('rejette une partie sans coups', () => {
    const result = replayAndValidate('seed_empty', 1, [], 30000);
    expect(result.valid).toBe(false);
    expect(result.reason).toContain('Partie incomplète');
  });

  it('rejette une durée inférieure à 15 secondes (Anti-Bot)', () => {
    const moves: Move[] = [
      { t: 100, tileId1: 'tile_1', tileId2: 'tile_2', productId: 1 }
    ];
    const result = replayAndValidate('seed_fast', 1, moves, 12000);
    expect(result.valid).toBe(false);
    expect(result.reason).toContain('Durée de partie suspecte');
  });

  it('rejette un intervalle inférieur à 200ms entre deux coups (Réflexes impossibles)', () => {
    const seed = 'seed_fast_moves';
    const state = createGame(seed, 1);
    const [p1] = getAvailablePairs(state.tiles);

    const moves: Move[] = [
      { t: 1000, tileId1: p1[0].id, tileId2: p1[1].id, productId: p1[0].productId },
      { t: 1080, tileId1: 'tile_99', tileId2: 'tile_98', productId: 2 } // Espacé de seulement 80ms
    ];
    const result = replayAndValidate(seed, 1, moves, 20000);
    expect(result.valid).toBe(false);
    expect(result.reason).toContain('Intervalle surhumain');
  });
});
