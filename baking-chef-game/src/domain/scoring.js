(function (root) {
  'use strict';

  const cat = root.ChefBC && root.ChefBC.catalog
    ? root.ChefBC.catalog
    : (typeof require === 'function' ? require('../data/catalog.js') : null);

  function computeQuizPoints(apiScore, comboAfterCorrect, boostUsed) {
    const base = Math.round((Number(apiScore) || 100) * 0.25) + (comboAfterCorrect >= 3 ? 5 : 0);
    return boostUsed ? base * 2 : base;
  }

  function computeSessionSummary(correct, total, maxCombo, baseCoinReward) {
    const safeTotal = Math.max(0, Number(total) || 0);
    const safeCorrect = Math.max(0, Math.min(safeTotal, Number(correct) || 0));
    const acc = safeTotal > 0 ? Math.round((safeCorrect / safeTotal) * 100) : 0;
    const stars = acc >= 85 ? 3 : acc >= 55 ? 2 : 1;
    const mult = stars === 3 ? 1.2 : stars === 2 ? 0.9 : 0.6;
    const comboBonus = (Number(maxCombo) || 0) >= 3 ? 8 : 0;
    const coins = Math.round((Number(baseCoinReward) || 25) * mult) + comboBonus;
    const exp = safeCorrect * 18 + 15;
    return { acc, stars, coins, exp };
  }

  function computePantryRatingReward(rating) {
    const r = String(rating || 'GOOD').toUpperCase();
    return {
      points: r === 'EASY' ? 14 : r === 'GOOD' ? 10 : 6,
      coins: r === 'EASY' ? 6 : r === 'GOOD' ? 4 : 2,
      exp: 10,
      boost: r === 'AGAIN' ? 10 : 20,
    };
  }

  function getRankForExp(exp) {
    const ranks = cat.CHEF_RANKS;
    const val = Math.max(0, Number(exp) || 0);
    let current = ranks[0];
    let next = ranks[1] || null;
    for (let i = 0; i < ranks.length; i++) {
      if (val >= ranks[i].minExp) {
        current = ranks[i];
        next = ranks[i + 1] || null;
      }
    }
    if (!next) {
      return { level: current.level, title: current.title, currentExp: val, nextExp: val, pct: 100 };
    }
    const span = Math.max(1, next.minExp - current.minExp);
    const pct = Math.max(6, Math.min(100, Math.round(((val - current.minExp) / span) * 100)));
    return { level: current.level, title: current.title, currentExp: val, nextExp: next.minExp, pct };
  }

  function collectNewLevelRewards(exp, claimedLevels) {
    const claimed = new Set(Array.isArray(claimedLevels) ? claimedLevels.map(Number) : []);
    const rank = getRankForExp(exp);
    const newlyUnlocked = [];
    for (const r of cat.CHEF_RANKS) {
      if (r.level > 1 && r.level <= rank.level && !claimed.has(r.level)) {
        newlyUnlocked.push({ level: r.level, title: r.title, rewardCoins: r.rewardCoins });
      }
    }
    return newlyUnlocked;
  }

  const api = {
    computeQuizPoints,
    computeSessionSummary,
    computePantryRatingReward,
    getRankForExp,
    collectNewLevelRewards,
  };

  root.ChefBC = root.ChefBC || {};
  root.ChefBC.scoring = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
