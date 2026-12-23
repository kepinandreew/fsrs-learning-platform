// 3-Wave Battle Planner (Wave 1: 2 -> Wave 2: 2 -> Boss: 3 = 7 questions; proportional down to min 3)
import { BIOMES } from '../data/biomes.js';

export function buildWavePlan(questionCount, biomeIdx = 0) {
  const biome = BIOMES[biomeIdx] || BIOMES[0];
  const n = Math.max(0, Math.min(7, Math.floor(Number(questionCount) || 0)));
  if (n === 0) return [];

  let counts;
  if (n >= 7) counts = [2, 2, 3];
  else if (n === 6) counts = [2, 1, 3];
  else if (n === 5) counts = [1, 1, 3];
  else if (n === 4) counts = [1, 1, 2];
  else if (n === 3) counts = [1, 0, 2];
  else counts = [0, 0, n];

  const waves = [];
  let cursor = 0;
  counts.forEach((cnt, idx) => {
    if (cnt <= 0) return;
    const isBoss = idx === 2;
    const unit = isBoss ? biome.boss : biome.minion;
    // Scale enemy HP proportionally if wave has fewer questions than standard
    const stdCnt = isBoss ? 3 : 2;
    const scaledHp = Math.max(20, Math.round(unit.maxHp * (cnt / stdCnt)));
    waves.push({
      waveNumber: waves.length + 1,
      isBoss,
      enemyId: unit.id,
      enemyName: isBoss ? unit.name : `${unit.name} ${idx === 1 ? 'Alpha' : ''}`.trim(),
      spriteKey: unit.spriteKey,
      maxHp: scaledHp,
      hp: scaledHp,
      startQuestionIdx: cursor,
      questionCount: cnt,
      phase2Triggered: false,
    });
    cursor += cnt;
  });

  const totalWaves = waves.length;
  return waves.map((w) => ({ ...w, totalWaves }));
}

export function resolveWaveTransition({
  hearts = 0,
  enemyHp = 0,
  waveIdx = 0,
  totalWaves = 1,
  nextQIndex = 0,
  totalQuestions = 0,
} = {}) {
  if (hearts <= 0) return 'defeat';
  if (enemyHp <= 0) {
    if (waveIdx + 1 < totalWaves) {
      return nextQIndex < totalQuestions ? 'next_wave' : 'defeat';
    }
    return 'victory';
  }
  return nextQIndex < totalQuestions ? 'continue' : 'defeat';
}
