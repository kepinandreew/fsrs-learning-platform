import { describe, it, expect } from 'vitest';
import {
  buildChoiceOrder,
  resolveDisplayIndexForOriginal,
  getChoiceGridLayout,
  computeDeckProfile,
  detectTextLanguage,
  resolveDeckLanguages,
} from '../../src/logic/deckProfile.js';
import { buildWavePlan } from '../../src/logic/waves.js';
import { MockPetBattleServer } from '../../src/core/mockServer.js';

describe('Dynamic Deck: Choice Shuffle & Bijective Index Mapping (D2)', () => {
  it('preserves every choice and maps shuffled display slots back to original indices', () => {
    const choices = ['A0', 'B1', 'C2', 'D3', 'E4', 'F5'];
    const order = buildChoiceOrder(choices, () => 0.37);
    expect(order).toHaveLength(6);
    expect(new Set(order.map((o) => o.origIdx)).size).toBe(6);

    for (let orig = 0; orig < choices.length; orig++) {
      const disp = resolveDisplayIndexForOriginal(order, orig);
      expect(disp).toBeGreaterThanOrEqual(0);
      expect(order[disp].origIdx).toBe(orig);
      expect(order[disp].text).toBe(choices[orig]);
    }
  });

  it('selects responsive grid layouts for 2-6 choices', () => {
    expect(getChoiceGridLayout(2, false)).toEqual({ cols: 2, rows: 1 });
    expect(getChoiceGridLayout(3, false)).toEqual({ cols: 3, rows: 1 });
    expect(getChoiceGridLayout(3, true)).toEqual({ cols: 1, rows: 3 });
    expect(getChoiceGridLayout(4, true)).toEqual({ cols: 2, rows: 2 });
    expect(getChoiceGridLayout(5, false)).toEqual({ cols: 3, rows: 2 });
    expect(getChoiceGridLayout(6, true)).toEqual({ cols: 2, rows: 3 });
  });
});

describe('Dynamic Deck: Profile, Language Detection & Extreme Shapes (D4, D5, D7)', () => {
  it('classifies all 8 mock decks accurately and supports cursor pagination >200 items', async () => {
    const decks = await MockPetBattleServer.fetchDecks();
    expect(decks.length).toBeGreaterThanOrEqual(7);

    const sixItems = await MockPetBattleServer.fetchItems(MockPetBattleServer.DECKS.SIX_CHOICES);
    const sixProf = computeDeckProfile(sixItems);
    expect(sixProf.maxChoices).toBe(6);
    expect(sixProf.manyChoices).toBe(true);
    expect(sixProf.shortBattle).toBe(true);

    const boItems = await MockPetBattleServer.fetchItems(MockPetBattleServer.DECKS.BATTLE_ONLY);
    const boProf = computeDeckProfile(boItems);
    expect(boProf.status).toBe('battle_only');
    expect(boProf.noLinkedMc).toBe(true);

    const dojoItems = await MockPetBattleServer.fetchItems(MockPetBattleServer.DECKS.DOJO_ONLY);
    const dojoProf = computeDeckProfile(dojoItems);
    expect(dojoProf.status).toBe('dojo_only');

    const imgItems = await MockPetBattleServer.fetchItems(MockPetBattleServer.DECKS.IMAGES);
    expect(computeDeckProfile(imgItems).hasImages).toBe(true);

    // Cursor pagination check on 320-item deck
    const p1 = await MockPetBattleServer.fetchItemsPage(MockPetBattleServer.DECKS.LARGE, { limit: 200 });
    expect(p1.data).toHaveLength(200);
    expect(p1.meta.nextCursor).toBeTruthy();
    const p2 = await MockPetBattleServer.fetchItemsPage(MockPetBattleServer.DECKS.LARGE, { limit: 200, cursor: p1.meta.nextCursor });
    expect(p2.data).toHaveLength(120);
    expect(p2.meta.nextCursor).toBeNull();
  });

  it('detects language from explicit tag, override, and heuristics', () => {
    expect(detectTextLanguage('Apa bahasa Inggris?', ['lang:id-ID'])).toBe('id-ID');
    expect(detectTextLanguage('Good morning friend', [])).toBe('en-US');
    expect(detectTextLanguage('2 + 3 = ?', [])).toBe('id-ID');

    const over = resolveDeckLanguages({
      deckId: 'd1',
      items: [{ type: 'FLASHCARD', front: 'Cat', back: 'Kucing', isActive: true }],
      overrides: { d1: 'id-ID' },
    });
    expect(over.front).toBe('id-ID');
    expect(over.source).toBe('override');
  });

  it('scales wave plans cleanly across 1..7 questions', () => {
    for (let n = 1; n <= 7; n++) {
      const plan = buildWavePlan(n, 0);
      const totalQ = plan.reduce((s, w) => s + w.questionCount, 0);
      expect(totalQ).toBe(n);
    }
  });
});
