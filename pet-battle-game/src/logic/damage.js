// Pure Battle Damage, Mana, Stars, & Reward Formulas (Locked Plan §9.8 & §9.9)
import { getEvolutionInfo } from './evolution.js';

export const PLAYER_MAX_HEARTS = 5;
export const MANA_PER_CORRECT = 20;
export const EXP_PER_CORRECT = 22;
export const VICTORY_BONUS_COINS = 30;
export const PARTICIPATION_COINS = 10;

export function getZoneMultiplier(hitZone) {
  if (hitZone === 'CRITICAL') return 1.35;
  if (hitZone === 'NORMAL') return 1.0;
  return 0.75;
}

export function computePlayerDamage({ exp = 0, hitZone = 'NORMAL', isUltimate = false }) {
  const { baseAtk } = getEvolutionInfo(exp);
  const zoneMult = isUltimate ? 1.35 : getZoneMultiplier(hitZone);
  const ultMult = isUltimate ? 1.8 : 1.0;
  return Math.max(14, Math.round(baseAtk * zoneMult * ultMult));
}

export function isUltimateReady({ mana = 0, combo = 0 }) {
  return (Number(mana) || 0) >= 100 || (Number(combo) || 0) >= 3;
}

export function computeAnswerCoins({ serverScore = 100, combo = 1 }) {
  return Math.max(5, Math.round((Number(serverScore) || 100) * 0.25) + ((Number(combo) || 0) >= 2 ? 5 : 0));
}

export function computeBattleStars({ won, correct = 0, total = 0 }) {
  if (!won) return 0;
  const acc = total > 0 ? correct / total : 0;
  if (acc >= 0.9) return 3;
  if (acc >= 0.7) return 2;
  return 1;
}
