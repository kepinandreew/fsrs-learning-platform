import { describe, it, expect } from 'vitest';
import { selectSmartBattleQuestions, computeHonestyReport } from '../../src/logic/selector.js';
import { MockPetBattleServer } from '../../src/core/mockServer.js';

describe('Penguji Cerdas — Smart Battle Question Selector (§5)', () => {
  it('enforces P=3, V=3, F=1 quota and strictly excludes NEW cards when pool is sufficient', async () => {
    const items = await MockPetBattleServer.fetchItems();
    const dueData = await MockPetBattleServer.fetchDueQueue();

    const { questions, summary } = selectSmartBattleQuestions({
      items,
      dueData,
      targetCount: 7,
      rng: () => 0.42,
    });

    expect(questions.length).toBe(7);
    expect(summary.P).toBe(3);
    expect(summary.V).toBe(3);
    expect(summary.F).toBe(1);
    expect(summary.NEW).toBe(0);
    expect(summary.fallbackFlag).toBeNull();

    // Verify max 1 question per sourceFlashcardId
    const fcIds = questions.map((q) => q.sourceFlashcardId).filter(Boolean);
    expect(new Set(fcIds).size).toBe(fcIds.length);
  });

  it('preserves at least 2 V (spot-check) questions on smaller sessions when V >= 2', async () => {
    const items = await MockPetBattleServer.fetchItems();
    const dueData = await MockPetBattleServer.fetchDueQueue();

    const { summary } = selectSmartBattleQuestions({ items, dueData, targetCount: 4 });
    expect(summary.total).toBe(4);
    expect(summary.V).toBeGreaterThanOrEqual(2);
    expect(summary.NEW).toBe(0);
  });

  it('falls back to NEW cards with fallback_new flag ONLY when non-NEW pool is smaller than targetCount', () => {
    const items = [
      { id: 'mc1', type: 'MULTIPLE_CHOICE', question: 'Q1', choices: ['A', 'B'], sourceFlashcardId: 'fc1' },
      { id: 'mc2', type: 'MULTIPLE_CHOICE', question: 'Q2', choices: ['A', 'B'], sourceFlashcardId: 'fc2' },
      { id: 'mc3', type: 'MULTIPLE_CHOICE', question: 'Q3', choices: ['A', 'B'], sourceFlashcardId: 'fc3' },
    ];
    const dueData = {
      deckQueue: [
        { item: { id: 'fc1' }, card: { state: 'LEARNING', lastRating: 'AGAIN', isDue: true, stability: 0.5 } },
        { item: { id: 'fc2' }, card: null }, // NEW
        { item: { id: 'fc3' }, card: null }, // NEW
      ],
    };

    const { questions, summary } = selectSmartBattleQuestions({ items, dueData, targetCount: 3 });
    expect(questions.length).toBe(3);
    expect(summary.P).toBe(1);
    expect(summary.NEW).toBe(2);
    expect(summary.fallbackFlag).toBe('fallback_new');
  });

  it('avoids 30-minute cooldown items when non-cooldown alternatives exist', async () => {
    const items = await MockPetBattleServer.fetchItems();
    const dueData = await MockPetBattleServer.fetchDueQueue();
    // Put mc-01 (one of the 4 P items) and mc-free-1 (one of the 2 F items) in cooldown
    const cooldown = new Set(['mc-01', 'mc-free-1']);

    const { questions } = selectSmartBattleQuestions({ items, dueData, recentAnsweredIds: cooldown, targetCount: 7 });
    const pickedIds = questions.map((q) => q.id);
    expect(pickedIds).not.toContain('mc-01');
    expect(pickedIds).not.toContain('mc-free-1');
  });

  it('computes Klaim vs Bukti and Honesty Index accurately', () => {
    const report = computeHonestyReport([
      { kind: 'battle_quiz', group: 'V', lastClaim: 'EASY', isCorrect: true, timeout: false },
      { kind: 'battle_quiz', group: 'V', lastClaim: 'EASY', isCorrect: false, timeout: false },
      { kind: 'battle_quiz', group: 'V', lastClaim: 'GOOD', isCorrect: true, timeout: false },
      { kind: 'battle_quiz', group: 'V', lastClaim: 'GOOD', isCorrect: true, timeout: false },
      { kind: 'battle_quiz', group: 'P', lastClaim: 'AGAIN', isCorrect: false, timeout: false }, // ignored (not V)
    ]);
    expect(report.totalSpotChecks).toBe(4);
    expect(report.provenCount).toBe(3);
    expect(report.overclaimCount).toBe(1);
    expect(report.honestyIndexPct).toBe(75);
    expect(report.byClaim.EASY).toEqual({ total: 2, proven: 1 });
    expect(report.byClaim.GOOD).toEqual({ total: 2, proven: 2 });
  });
});
