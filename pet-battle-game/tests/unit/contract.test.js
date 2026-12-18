import { describe, it, expect } from 'vitest';
import {
  filterAnalyticsEvents,
  collectAnalyticsCards,
  getCardTimeline,
  exportAnalyticsCsv,
} from '../../src/core/analytics.js';
import { SHOP_ITEMS } from '../../src/data/items.js';
import { BIOMES } from '../../src/data/biomes.js';
import { migrateClientState, serializeSafeClientState, MAX_CLIENT_STATE_BYTES } from '../../src/core/save.js';

describe('FSRS Lab Analytics Filtering & Card Inspector (§5 & §9.14)', () => {
  const sampleEvents = [
    { ts: '2026-12-16T08:10:00.000Z', kind: 'dojo_review', userId: 'u1', itemId: 'fc-1', cardFront: 'Cat', lastClaim: 'EASY', retrievability: 0.92, stabilityBefore: 1.0, stabilityAfter: 4.5, responseTimeMs: 1450 },
    { ts: '2026-12-17T09:15:00.000Z', kind: 'battle_quiz', userId: 'u1', itemId: 'q-1', flashcardId: 'fc-1', cardFront: 'Cat', group: 'V', lastClaim: 'EASY', isCorrect: true, responseTimeMs: 2200, budgetMs: 15000, hitZone: 'CRITICAL' },
    { ts: '2026-12-18T10:20:00.000Z', kind: 'battle_quiz', userId: 'u2', itemId: 'q-2', flashcardId: 'fc-2', cardFront: 'Dog', group: 'P', lastClaim: 'AGAIN', isCorrect: false, responseTimeMs: 5100, budgetMs: 18000, hitZone: 'WEAK' },
  ];

  it('filters by userId and date bounds cleanly', () => {
    expect(filterAnalyticsEvents(sampleEvents, { userId: 'u1' })).toHaveLength(2);
    expect(filterAnalyticsEvents(sampleEvents, { userId: 'ALL', fromDate: '2026-12-17', toDate: '2026-12-17' })).toHaveLength(1);
    expect(filterAnalyticsEvents(sampleEvents, { userId: 'u2', fromDate: '2026-12-18' })).toHaveLength(1);
  });

  it('collects unique cards and builds chronological card timeline across Dojo + Battle', () => {
    const cards = collectAnalyticsCards(sampleEvents);
    expect(cards.map((c) => c.key)).toEqual(['fc-1', 'fc-2']);
    const timeline = getCardTimeline(sampleEvents, 'fc-1');
    expect(timeline.map((t) => t.kind)).toEqual(['dojo_review', 'battle_quiz']);
  });

  it('exports required Plan §9.14 columns in CSV', () => {
    const csv = exportAnalyticsCsv(sampleEvents);
    const header = csv.split('\n')[0];
    ['ts', 'sessionId', 'itemId', 'flashcardId', 'group', 'fallbackFlag', 'lastClaim', 'isCorrect', 'budgetMs', 'responseTimeMs', 'usedAudio', 'hitZone', 'combo', 'timeout']
      .forEach((col) => expect(header).toContain(col));
  });
});

describe('World & Shop Catalog + Backend Payload Constraints', () => {
  it('defines 6 unique biomes with distinct boss/minion keys and >=14 shop items', () => {
    expect(BIOMES).toHaveLength(6);
    const bossKeys = new Set(BIOMES.map((b) => b.boss.spriteKey));
    const minionKeys = new Set(BIOMES.map((b) => b.minion.spriteKey));
    expect(bossKeys.size).toBe(6);
    expect(minionKeys.size).toBe(6);
    expect(SHOP_ITEMS.length).toBeGreaterThanOrEqual(14);
    expect(SHOP_ITEMS.some((i) => i.category === 'decor')).toBe(true);
  });

  it('preserves equipped decor inside serialized <20KB clientState', () => {
    const state = migrateClientState({
      speciesId: 'leaf',
      equipped: { hat: 'crown', aura: 'aura_flame', decor: 'decor_sakura' },
      ownedItems: ['none', 'crown', 'decor_sakura'],
    });
    expect(state.equipped.decor).toBe('decor_sakura');
    const serialized = serializeSafeClientState(state);
    expect(serialized.equipped.decor).toBe('decor_sakura');
    expect(JSON.stringify(serialized).length).toBeLessThan(MAX_CLIENT_STATE_BYTES);
  });
});
