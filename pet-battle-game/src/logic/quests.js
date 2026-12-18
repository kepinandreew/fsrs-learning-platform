// Pure Daily Quest & Streak Logic (Locked Plan §9.11 — no harsh penalty if streak breaks)

export const DAILY_QUEST_DEFS = [
  { id: 'study_5', title: 'Dojo: Ulas 5 kartu Flashcard', target: 5, metric: 'reviews', rewardCoins: 35 },
  { id: 'quiz_5', title: 'Arena: Jawab 5 soal benar', target: 5, metric: 'corrects', rewardCoins: 40 },
  { id: 'win_1', title: 'Menang 1 pertarungan Arena', target: 1, metric: 'wins', rewardCoins: 50 },
];

export function localDateKey(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function diffDaysLocal(prevKey, todayKey) {
  if (!prevKey || !todayKey) return null;
  const a = new Date(`${prevKey}T00:00:00`);
  const b = new Date(`${todayKey}T00:00:00`);
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return null;
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}

export function updateDailyStreak(streakObj, now = new Date()) {
  const today = localDateKey(now);
  const last = streakObj?.last || '';
  const count = Math.max(0, Number(streakObj?.count) || 0);
  if (last === today) return { count: Math.max(1, count), last: today };
  const diff = diffDaysLocal(last, today);
  return { count: diff === 1 ? count + 1 : 1, last: today };
}

export function syncDailyQuests(questsObj, now = new Date()) {
  const today = localDateKey(now);
  if (questsObj?.date === today && Array.isArray(questsObj.done)) {
    return {
      date: today,
      done: questsObj.done.slice(0, 3).map((x) => (x ? 1 : 0)),
      prog: {
        reviews: Math.max(0, Number(questsObj.prog?.reviews) || 0),
        corrects: Math.max(0, Number(questsObj.prog?.corrects) || 0),
        wins: Math.max(0, Number(questsObj.prog?.wins) || 0),
      },
      claimed: Boolean(questsObj.claimed),
    };
  }
  return { date: today, done: [0, 0, 0], prog: { reviews: 0, corrects: 0, wins: 0 }, claimed: false };
}

export function advanceDailyQuests(questsObj, delta = {}, now = new Date()) {
  const cur = syncDailyQuests(questsObj, now);
  const prog = {
    reviews: cur.prog.reviews + Math.max(0, Number(delta.reviews) || 0),
    corrects: cur.prog.corrects + Math.max(0, Number(delta.corrects) || 0),
    wins: cur.prog.wins + Math.max(0, Number(delta.wins) || 0),
  };
  let rewardCoins = 0;
  const done = DAILY_QUEST_DEFS.map((q, idx) => {
    const met = prog[q.metric] >= q.target;
    if (met && !cur.done[idx]) rewardCoins += q.rewardCoins;
    return met || cur.done[idx] ? 1 : 0;
  });
  return { quests: { ...cur, prog, done }, rewardCoins };
}
