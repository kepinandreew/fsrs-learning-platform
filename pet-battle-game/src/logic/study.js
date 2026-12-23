// Pure Dojo Flashcard FSRS-5 Queue & Reward Helpers (Preserves legacy study.js rules + retry flagging)
const DEFAULT_PREVIEW = { AGAIN: '1 mnt', HARD: '5 mnt', GOOD: '1 hari', EASY: '3 hari' };

export function countPendingStudyCards(dueData) {
  if (!dueData || typeof dueData !== 'object') return 0;
  if (dueData.counts && typeof dueData.counts === 'object') {
    const totalDue = Math.max(0, Number(dueData.counts.totalDue) || 0);
    const totalNew = Math.max(0, Number(dueData.counts.returnedNew) || 0);
    return totalDue + totalNew;
  }
  const dueLen = Array.isArray(dueData.due) ? dueData.due.length : 0;
  const newLen = Array.isArray(dueData.new) ? dueData.new.length : 0;
  return dueLen + newLen;
}

export function buildStudyQueue(dueData, items = [], maxCards = 8) {
  const rawQueue = Array.isArray(dueData?.deckQueue) && dueData.deckQueue.length > 0
    ? dueData.deckQueue
    : [...(dueData?.due || []), ...(dueData?.new || [])];

  const byId = new Map(
    items.filter((i) => i && i.type === 'FLASHCARD' && i.isActive !== false).map((f) => [f.id, f]),
  );

  return rawQueue
    .map((entry) => {
      const itemObj = entry.item || entry;
      const full = byId.get(itemObj.id) || itemObj;
      const cardMeta = entry.card || null;
      return {
        id: full.id,
        front: full.front,
        back: full.back,
        imageUrl: full.imageUrl || null,
        audioUrl: full.audioUrl || null,
        preview: entry.preview || DEFAULT_PREVIEW,
        cardState: cardMeta?.state || 'NEW',
        isDue: Boolean(cardMeta?.isDue),
        priorityRank: Number.isFinite(entry.priorityRank)
          ? entry.priorityRank
          : Number.isFinite(cardMeta?.priorityRank)
            ? cardMeta.priorityRank
            : 99,
        stability: Number(cardMeta?.stability) || 0,
        _retried: false,
      };
    })
    .filter((c) => c.front && c.back)
    .slice(0, maxCards);
}

export function getCardRarityFrame(cardState, stability = 0) {
  if (cardState === 'REVIEW' && Number(stability) >= 4) {
    return { tier: 'gold', strokeHex: 0xfacc15, badgeText: '⭐ Mantap', badgeBg: 0xfef08a };
  }
  if (cardState === 'LEARNING' || cardState === 'RELEARNING' || cardState === 'REVIEW') {
    return { tier: 'silver', strokeHex: 0x38bdf8, badgeText: '📘 Belajar', badgeBg: 0xe0f2fe };
  }
  return { tier: 'bronze', strokeHex: 0xd97706, badgeText: '🌱 Baru', badgeBg: 0xfef3c7 };
}

export function computeStudyRewards(rating) {
  const expGain = rating === 'EASY' ? 15 : rating === 'GOOD' ? 12 : rating === 'HARD' ? 8 : 5;
  const manaGain = rating === 'AGAIN' ? 15 : 30;
  return { expGain, manaGain, coinsGain: expGain };
}
