// Automatic Adaptive Pace & Hit Zones (Locked Plan §6 — No manual difficulty menu)

export const MIN_BUDGET_SEC = 15;
export const MAX_BUDGET_SEC = 40;
export const DEFAULT_NEW_PLAYER_M = 1.25;
export const MAX_SHIFT_PER_BATTLE = 0.1;

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

export function computeQuestionBudgetMs(questionText = '', choices = [], multiplier = DEFAULT_NEW_PLAYER_M) {
  const qLen = String(questionText || '').trim().length;
  const cLen = Array.isArray(choices)
    ? choices.reduce((sum, c) => sum + String(c || '').trim().length, 0)
    : 0;
  const readingSec = (qLen + cLen) / 5;
  const m = clamp(Number(multiplier) || DEFAULT_NEW_PLAYER_M, 0.85, 1.35);
  const budgetSec = clamp((10 + readingSec) * m, MIN_BUDGET_SEC, MAX_BUDGET_SEC);
  return Math.round(budgetSec * 1000);
}

export function getHitZone(remainingMs, budgetMs) {
  const safeBudget = Math.max(1, Number(budgetMs) || 15000);
  const ratio = clamp(Number(remainingMs) / safeBudget, 0, 1);
  if (ratio >= 0.65) return { zone: 'CRITICAL', mult: 1.35, ratio };
  if (ratio >= 0.3) return { zone: 'NORMAL', mult: 1.0, ratio };
  return { zone: 'WEAK', mult: 0.75, ratio };
}

export function computeTargetMultiplier(recent = []) {
  if (!Array.isArray(recent) || recent.length === 0) return DEFAULT_NEW_PLAYER_M;
  const window10 = recent.slice(-10);
  const total = window10.length;
  const correctCount = window10.filter((r) => Boolean(r && (r === 1 || r.correct))).length;
  const timeouts = window10.filter((r) => Boolean(r && typeof r === 'object' && r.timeout)).length;
  const acc = correctCount / total;

  if (acc < 0.5 || timeouts >= 3) return 1.35;
  if (acc < 0.75) return 1.15;
  if (acc < 0.9) return 1.0;

  const ratios = window10
    .map((r) => (r && typeof r === 'object' && typeof r.ratio === 'number' ? r.ratio : 0.5))
    .sort((a, b) => a - b);
  const mid = Math.floor(ratios.length / 2);
  const medianRatio = ratios.length % 2 === 1 ? ratios[mid] : (ratios[mid - 1] + ratios[mid]) / 2;
  return medianRatio < 0.4 ? 0.85 : 1.0;
}

export function updatePaceAfterBattle(currentPace, sessionOutcomes = []) {
  const prevM = clamp(Number(currentPace?.m) || DEFAULT_NEW_PLAYER_M, 0.85, 1.35);
  const prevRecent = Array.isArray(currentPace?.recent) ? currentPace.recent : [];
  const normalized = sessionOutcomes.map((o) => ({
    c: o.correct ? 1 : 0,
    t: o.timeout ? 1 : 0,
    r: Number((o.responseRatio ?? 0.5).toFixed(2)),
  }));
  const combined = [...prevRecent, ...normalized].slice(-10);

  const expanded = combined.map((item) =>
    typeof item === 'number'
      ? { correct: item === 1, timeout: false, ratio: 0.5 }
      : { correct: item.c === 1, timeout: item.t === 1, ratio: typeof item.r === 'number' ? item.r : 0.5 },
  );

  const targetM = computeTargetMultiplier(expanded);
  const delta = clamp(targetM - prevM, -MAX_SHIFT_PER_BATTLE, MAX_SHIFT_PER_BATTLE);
  const nextM = Number(clamp(prevM + delta, 0.85, 1.35).toFixed(2));
  return { m: nextM, recent: combined };
}
