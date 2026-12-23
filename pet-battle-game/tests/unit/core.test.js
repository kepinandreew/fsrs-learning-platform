import { describe, it, expect } from 'vitest';
import { createResponseClock } from '../../src/core/clock.js';
import { computeQuestionBudgetMs, getHitZone, updatePaceAfterBattle, DEFAULT_NEW_PLAYER_M } from '../../src/core/pace.js';
import { migrateClientState, serializeSafeClientState, MAX_CLIENT_STATE_BYTES } from '../../src/core/save.js';
import { resolveWaveTransition } from '../../src/logic/waves.js';

describe('ResponseClock (FSRS Integrity Rule 1 & §6)', () => {
  it('ignores entry animation before start() and excludes audio/modal pause durations', () => {
    let now = 1000;
    const clock = createResponseClock(() => now);

    // 600ms entry animation before clock.start() -> must NOT count!
    now = 1600;
    expect(clock.elapsedMs()).toBe(0);

    clock.start();
    now = 3600; // +2000ms thinking
    expect(clock.elapsedMs()).toBe(2000);

    // Player taps 🔊 audio for 2500ms -> clock must pause
    clock.pause('audio');
    now = 5000;
    // Overlapping pause modal opens at 5000ms while audio still playing
    clock.pause('modal');
    now = 6100; // audio ends after 2500ms total, modal still open
    clock.resume('audio');
    expect(clock.isPaused()).toBe(true);

    now = 7100; // modal closes 1000ms later (total paused = 3500ms)
    clock.resume('modal');
    expect(clock.isPaused()).toBe(false);

    now = 8300; // +1200ms more thinking -> total active = 3200ms
    const finalMs = clock.stop();
    now = 9900; // post-answer attack animation -> must NOT count!

    expect(finalMs).toBe(3200);
    expect(clock.elapsedMs()).toBe(3200);
    const snap = clock.snapshot();
    expect(snap.usedAudio).toBe(true);
    expect(snap.audioDurationMs).toBe(2500);
    expect(snap.pauseDurationMs).toBe(3500);
  });
});

describe('Automatic Pace & Hit Zones (§6)', () => {
  it('clamps question budget between 15s and 40s based on text length and multiplier', () => {
    // Short question: (10 + (10+12)/5) * 1.0 = 14.4 -> clamped to 15000ms
    expect(computeQuestionBudgetMs('Apa "Cat"?', ['Kucing', 'Anjing'], 1.0)).toBe(15000);
    // Medium question with new player m=1.25
    const med = computeQuestionBudgetMs('Apa bahasa Inggris dari hewan peliharaan Kucing?', ['Cat', 'Dog', 'Bird', 'Fish'], DEFAULT_NEW_PLAYER_M);
    expect(med).toBeGreaterThanOrEqual(15000);
    expect(med).toBeLessThanOrEqual(40000);
    // Very long text -> clamped to 40000ms
    expect(computeQuestionBudgetMs('A'.repeat(200), ['B'.repeat(50), 'C'.repeat(50)], 1.35)).toBe(40000);
  });

  it('shifts multiplier m by at most ±0.10 per battle', () => {
    const start = { m: 1.25, recent: [] };
    const fastPerfect = Array.from({ length: 10 }, () => ({ correct: true, timeout: false, responseRatio: 0.25 }));
    const after1 = updatePaceAfterBattle(start, fastPerfect);
    // Target is 0.85, but max shift from 1.25 in 1 battle is -0.10 -> 1.15
    expect(after1.m).toBe(1.15);
    const after2 = updatePaceAfterBattle(after1, fastPerfect);
    expect(after2.m).toBe(1.05);
  });

  it('maps remaining time ratio to Critical / Normal / Weak hit zones', () => {
    expect(getHitZone(7000, 10000).zone).toBe('CRITICAL');
    expect(getHitZone(4500, 10000).zone).toBe('NORMAL');
    expect(getHitZone(2000, 10000).zone).toBe('WEAK');
  });
});

describe('clientState v1 -> v2 Migration (§11.3)', () => {
  it('migrates legacy v1 fields without data loss and stays well under 20KB', () => {
    const legacyV1 = {
      game: 'pet-battle',
      speciesId: 'water',
      wins: 4,
      coins: 120,
      mana: 80,
      unlockedStage: 2,
      ownedHats: ['none', 'wizard', 'crown'],
      equippedHat: 'crown',
    };
    const v2 = migrateClientState(legacyV1, 95);
    expect(v2.v).toBe(2);
    expect(v2.speciesId).toBe('water');
    expect(v2.wins).toBe(4);
    expect(v2.coins).toBe(120);
    expect(v2.mana).toBe(80);
    expect(v2.unlockedStage).toBe(2);
    expect(v2.ownedItems).toEqual(['none', 'wizard', 'crown']);
    expect(v2.equipped.hat).toBe('crown');

    const serialized = serializeSafeClientState(v2);
    expect(JSON.stringify(serialized).length).toBeLessThan(MAX_CLIENT_STATE_BYTES);
    expect(serialized.equippedHat).toBe('crown');
  });
});

describe('Wave Transition Rule (No Skip on Wrong Answer / Timeout)', () => {
  it('advances waves ONLY when enemy HP reaches 0', () => {
    // Enemy still has 13/40 HP even after reaching wave question index boundary -> stay on same wave!
    expect(resolveWaveTransition({ hearts: 4, enemyHp: 13, waveIdx: 0, totalWaves: 3, nextQIndex: 2, totalQuestions: 7 })).toBe('continue');
    // Enemy defeated with more waves & questions remaining -> advance wave
    expect(resolveWaveTransition({ hearts: 5, enemyHp: 0, waveIdx: 0, totalWaves: 3, nextQIndex: 2, totalQuestions: 7 })).toBe('next_wave');
    // Final boss defeated -> victory
    expect(resolveWaveTransition({ hearts: 3, enemyHp: 0, waveIdx: 2, totalWaves: 3, nextQIndex: 7, totalQuestions: 7 })).toBe('victory');
    // Out of hearts -> defeat even if enemy HP hits 0
    expect(resolveWaveTransition({ hearts: 0, enemyHp: 0, waveIdx: 0, totalWaves: 3, nextQIndex: 2, totalQuestions: 7 })).toBe('defeat');
    // Out of questions while enemy still alive -> defeat (no fake victory)
    expect(resolveWaveTransition({ hearts: 4, enemyHp: 13, waveIdx: 0, totalWaves: 3, nextQIndex: 7, totalQuestions: 7 })).toBe('defeat');
  });
});
