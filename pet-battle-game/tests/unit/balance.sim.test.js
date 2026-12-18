import { describe, it, expect } from 'vitest';
import { computePlayerDamage, PLAYER_MAX_HEARTS, MANA_PER_CORRECT, EXP_PER_CORRECT, isUltimateReady } from '../../src/logic/damage.js';
import { buildWavePlan } from '../../src/logic/waves.js';
import { getEvolutionInfo } from '../../src/logic/evolution.js';

function simulateSessions(accuracy, runs = 2500, startExp = 0, biomeIdx = 0) {
  let seed = 1234567;
  const rng = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  let wins = 0;
  let totalHeartsLeft = 0;

  for (let r = 0; r < runs; r++) {
    const waves = buildWavePlan(7, biomeIdx);
    let hearts = PLAYER_MAX_HEARTS;
    let mana = rng() < 0.4 ? 60 : 0;
    let combo = 0;
    let correct = 0;
    let answered = 0;
    let bossDefeated = false;

    for (let wi = 0; wi < waves.length && hearts > 0; wi++) {
      const wave = waves[wi];
      let enemyHp = wave.maxHp;
      for (let qi = 0; qi < wave.questionCount && hearts > 0; qi++) {
        answered++;
        if (rng() < accuracy) {
          correct++;
          combo++;
          const useUlt = isUltimateReady({ mana, combo });
          if (useUlt) mana = 0;
          else mana = Math.min(100, mana + MANA_PER_CORRECT);

          const rollZone = rng();
          const hitZone = rollZone < 0.45 ? 'CRITICAL' : rollZone < 0.85 ? 'NORMAL' : 'WEAK';
          const dmg = computePlayerDamage({ exp: startExp, hitZone, isUltimate: useUlt });
          enemyHp = Math.max(0, enemyHp - dmg);
        } else {
          combo = 0;
          hearts = Math.max(0, hearts - 1);
        }
      }
      if (wave.isBoss && enemyHp <= 0) bossDefeated = true;
    }

    const won = hearts > 0 && (bossDefeated || correct >= Math.ceil(answered * 0.6));
    if (won) wins++;
    totalHeartsLeft += hearts;
  }

  return { winRate: wins / runs, avgHeartsLeft: totalHeartsLeft / runs };
}

describe('10,000-Session Monte Carlo Battle & Evolution Balance (§13)', () => {
  it('produces fair kid-friendly win curves across 30% / 50% / 70% / 90% accuracy (10,000 total runs)', () => {
    const s30 = simulateSessions(0.3, 2500, 0, 0);
    const s50 = simulateSessions(0.5, 2500, 0, 0);
    const s70 = simulateSessions(0.7, 2500, 0, 0);
    const s90 = simulateSessions(0.9, 2500, 0, 0);

    // 30% guessing should rarely win (< 18%)
    expect(s30.winRate).toBeLessThan(0.18);
    // 50% struggling learner has moderate challenge (~20%..55%)
    expect(s50.winRate).toBeGreaterThan(0.15);
    expect(s50.winRate).toBeLessThan(0.6);
    // 70% solid learner wins reliably (> 70%)
    expect(s70.winRate).toBeGreaterThan(0.7);
    // 90% strong learner wins > 96% with healthy hearts remaining
    expect(s90.winRate).toBeGreaterThan(0.96);
    expect(s90.avgHeartsLeft).toBeGreaterThan(3.8);
  });

  it('reaches Lv.2 around Biome 2 and Lv.3 around Biome 4-5 without ever exceeding Stage 3', () => {
    // ~5.5 correct per battle * 22 EXP + ~36 EXP per Dojo session = ~155 EXP per biome loop
    expect(getEvolutionInfo(0, 'fire').stage).toBe(1);
    expect(getEvolutionInfo(220, 'fire').stage).toBe(2); // After ~1.5-2 biomes
    expect(getEvolutionInfo(620, 'fire').stage).toBe(3); // Around Biome 4-5
    expect(getEvolutionInfo(99999, 'fire').stage).toBe(3); // Strictly capped at Stage 3 (no Lv.4)
  });
});
