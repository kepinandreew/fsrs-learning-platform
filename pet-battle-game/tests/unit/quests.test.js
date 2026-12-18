import { describe, it, expect } from 'vitest';
import { updateDailyStreak, advanceDailyQuests } from '../../src/logic/quests.js';

describe('Daily Quests & Streak Logic (§9.11)', () => {
  it('increments streak on consecutive days and gently resets to 1 if missed', () => {
    const day1 = new Date(2026, 11, 17, 10, 0);
    const day2 = new Date(2026, 11, 18, 10, 0);
    const day4 = new Date(2026, 11, 20, 10, 0);

    const s1 = updateDailyStreak({ count: 0, last: '' }, day1);
    expect(s1).toEqual({ count: 1, last: '2026-12-17' });

    const s2 = updateDailyStreak(s1, day2);
    expect(s2).toEqual({ count: 2, last: '2026-12-18' });

    const sGap = updateDailyStreak(s2, day4);
    expect(sGap).toEqual({ count: 1, last: '2026-12-20' });
  });

  it('tracks daily quest targets and grants reward coins once per completed quest', () => {
    const now = new Date(2026, 11, 18, 11, 0);
    const r1 = advanceDailyQuests(null, { reviews: 5, corrects: 3 }, now);
    expect(r1.quests.done).toEqual([1, 0, 0]);
    expect(r1.rewardCoins).toBe(35);

    const r2 = advanceDailyQuests(r1.quests, { corrects: 2, wins: 1 }, now);
    expect(r2.quests.done).toEqual([1, 1, 1]);
    expect(r2.rewardCoins).toBe(90); // 40 + 50, does not double-pay quest 0
  });
});
