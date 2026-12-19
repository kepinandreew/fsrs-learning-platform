(function (root) {
  'use strict';

  const MISSION_POOL = [
    { id: 'study5', type: 'studyCards', target: 5, title: 'Pelajari 5 kartu di Pantry', rewardCoins: 20, rewardBoost: 15 },
    { id: 'bake2', type: 'bakeOrders', target: 2, title: 'Masak 2 kue hari ini', rewardCoins: 30, rewardBoost: 10 },
    { id: 'star3', type: 'threeStars', target: 1, title: 'Raih 3 bintang sekali', rewardCoins: 35, rewardBoost: 15 },
    { id: 'streak3', type: 'maxCombo3', target: 1, title: 'Nyalakan Mode Fever (Streak x3)', rewardCoins: 30, rewardBoost: 20 },
    { id: 'correct8', type: 'correctQuiz', target: 8, title: 'Jawab 8 bahan dengan tepat', rewardCoins: 25, rewardBoost: 15 },
    { id: 'bake1', type: 'bakeOrders', target: 1, title: 'Selesaikan 1 pesanan pelanggan', rewardCoins: 20, rewardBoost: 10 },
  ];

  const STREAK_MILESTONES = {
    3: 25,
    7: 60,
    14: 120,
  };

  function getLocalDayKey(dateObj) {
    const d = dateObj instanceof Date ? dateObj : new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function hashDay(dayKey) {
    let h = 2166136261;
    const s = String(dayKey || '');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function pickDailyMissions(dayKey) {
    const seed = hashDay(dayKey);
    const pool = [...MISSION_POOL];
    const picked = [];
    for (let i = 0; i < 3 && pool.length > 0; i++) {
      const idx = (seed + i * 7) % pool.length;
      picked.push(pool.splice(idx, 1)[0]);
    }
    return picked;
  }

  function ensureDailyMissions(missionsState, dayKey) {
    const today = dayKey || getLocalDayKey();
    if (missionsState && missionsState.day === today && Array.isArray(missionsState.list) && missionsState.list.length === 3) {
      return missionsState;
    }
    const defs = pickDailyMissions(today);
    return {
      day: today,
      list: defs.map((d) => ({ id: d.id, p: 0, claimed: false })),
    };
  }

  function getMissionDef(id) {
    return MISSION_POOL.find((m) => m.id === id) || MISSION_POOL[0];
  }

  function applyMissionEvent(missionsState, eventType, delta, dayKey) {
    const state = ensureDailyMissions(missionsState, dayKey);
    const amount = Math.max(0, Number(delta) || 0);
    if (amount === 0) return state;

    const list = state.list.map((entry) => {
      const def = getMissionDef(entry.id);
      if (def.type !== eventType) return entry;
      const nextP = Math.min(def.target, (Number(entry.p) || 0) + amount);
      return { ...entry, p: nextP };
    });
    return { day: state.day, list };
  }

  function parseDayOffset(prevDay, todayDay) {
    if (!prevDay || !todayDay) return null;
    const a = new Date(`${prevDay}T00:00:00Z`);
    const b = new Date(`${todayDay}T00:00:00Z`);
    if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return null;
    return Math.round((b.getTime() - a.getTime()) / 86400000);
  }

  // Naikkan streak bila bermain di hari berturut-turut; terlewat -> reset ke 1 tanpa penalti koin.
  function advanceStreak(streakState, todayDay) {
    const today = todayDay || getLocalDayKey();
    const curCount = Math.max(0, Number(streakState && streakState.count) || 0);
    const last = (streakState && streakState.last) || '';

    if (last === today && curCount > 0) {
      return { streak: { count: curCount, last: today }, bonusCoins: 0, advanced: false };
    }

    const diff = parseDayOffset(last, today);
    const nextCount = diff === 1 ? curCount + 1 : 1;
    const bonusCoins = STREAK_MILESTONES[nextCount] || 0;
    return {
      streak: { count: nextCount, last: today },
      bonusCoins,
      advanced: true,
    };
  }

  const api = {
    MISSION_POOL,
    STREAK_MILESTONES,
    getLocalDayKey,
    pickDailyMissions,
    ensureDailyMissions,
    getMissionDef,
    applyMissionEvent,
    advanceStreak,
  };

  root.ChefBC = root.ChefBC || {};
  root.ChefBC.missions = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
