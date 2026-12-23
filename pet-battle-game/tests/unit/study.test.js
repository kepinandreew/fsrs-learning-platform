import { describe, it, expect } from 'vitest';
import { buildStudyQueue, countPendingStudyCards, getCardRarityFrame, computeStudyRewards } from '../../src/logic/study.js';
import { MockPetBattleServer } from '../../src/core/mockServer.js';

describe('Dojo Flashcard Logic (Fase 4)', () => {
  it('builds server-ordered queue capped at 8 cards preserving preview intervals', async () => {
    const items = await MockPetBattleServer.fetchItems();
    const dueData = await MockPetBattleServer.fetchDueQueue();
    const queue = buildStudyQueue(dueData, items, 8);

    expect(queue.length).toBe(8);
    expect(queue[0].front).toBe('Cat'); // AGAIN priorityRank 0 first
    expect(queue[0].preview.AGAIN).toBe('1 mnt');
    expect(queue.every((c) => c._retried === false)).toBe(true);
  });

  it('computes rarity frames and FSRS rewards consistently with legacy study.js', () => {
    expect(getCardRarityFrame('NEW', 0).tier).toBe('bronze');
    expect(getCardRarityFrame('LEARNING', 1).tier).toBe('silver');
    expect(getCardRarityFrame('REVIEW', 6).tier).toBe('gold');

    expect(computeStudyRewards('AGAIN')).toEqual({ expGain: 5, manaGain: 15, coinsGain: 5 });
    expect(computeStudyRewards('GOOD')).toEqual({ expGain: 12, manaGain: 30, coinsGain: 12 });
    expect(computeStudyRewards('EASY')).toEqual({ expGain: 15, manaGain: 30, coinsGain: 15 });
  });

  it('decrements pending Dojo count after non-AGAIN review and preserves count on AGAIN', async () => {
    const uid = 'dojo-count-test@demo.local';
    await MockPetBattleServer.resetProgress(uid);
    const before = await MockPetBattleServer.fetchDueQueue(uid);
    const beforeCount = countPendingStudyCards(before);
    expect(beforeCount).toBe(6);

    await MockPetBattleServer.submitReview({ externalUserId: uid, itemId: 'fc-01', rating: 'AGAIN' });
    const afterAgain = await MockPetBattleServer.fetchDueQueue(uid);
    expect(countPendingStudyCards(afterAgain)).toBe(6);

    await MockPetBattleServer.submitReview({ externalUserId: uid, itemId: 'fc-01', rating: 'GOOD' });
    const afterGood = await MockPetBattleServer.fetchDueQueue(uid);
    expect(countPendingStudyCards(afterGood)).toBe(5);
  });
});
