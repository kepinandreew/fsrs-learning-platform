(function (root) {
  'use strict';

  const DEFAULT_PREVIEW = { AGAIN: '1 mnt', HARD: '5 mnt', GOOD: '1 hari', EASY: '3 hari' };

  function buildStudyQueue(dueData, allItems, api) {
    const rawQueue = (dueData && Array.isArray(dueData.deckQueue) && dueData.deckQueue.length > 0)
      ? dueData.deckQueue
      : [...((dueData && dueData.due) || []), ...((dueData && dueData.new) || [])];

    const flashcards = (allItems || []).filter((i) => i.type === 'FLASHCARD');
    const byId = new Map(flashcards.map((f) => [f.id, f]));

    const mapped = rawQueue
      .map((entry) => {
        const obj = entry.item || entry;
        const full = byId.get(obj.id) || obj;
        return {
          id: full.id,
          front: full.front,
          back: full.back,
          tags: Array.isArray(full.tags) ? full.tags : [],
          imageUrl: api ? api.normalizeMediaUrl(full.imageUrl, 'image') : (full.imageUrl || null),
          audioUrl: api ? api.normalizeMediaUrl(full.audioUrl, 'audio') : (full.audioUrl || null),
          preview: entry.preview || DEFAULT_PREVIEW,
          _retried: false,
        };
      })
      .filter((c) => c.front && c.back);

    // Fallback ke semua flashcard di deck jika antrean server kosong
    if (mapped.length === 0 && flashcards.length > 0) {
      return flashcards.slice(0, 6).map((full) => ({
        id: full.id,
        front: full.front,
        back: full.back,
        tags: Array.isArray(full.tags) ? full.tags : [],
        imageUrl: api ? api.normalizeMediaUrl(full.imageUrl, 'image') : (full.imageUrl || null),
        audioUrl: api ? api.normalizeMediaUrl(full.audioUrl, 'audio') : (full.audioUrl || null),
        preview: DEFAULT_PREVIEW,
        _retried: false,
      }));
    }

    return mapped.slice(0, 6);
  }

  function applyCardRatingResult(storeState, card, rating, scoring, missions, progress) {
    const reward = scoring.computePantryRatingReward(rating);
    const today = missions.getLocalDayKey();

    storeState.points += reward.points;
    storeState.exp += reward.exp;
    const rank = scoring.getRankForExp(storeState.exp);
    storeState.level = rank.level;

    storeState.accountState.coins += reward.coins;
    storeState.accountState.flavorBoost = Math.min(100, (storeState.accountState.flavorBoost || 0) + reward.boost);
    storeState.accountState.missions = missions.applyMissionEvent(
      storeState.accountState.missions,
      'studyCards',
      1,
      today,
    );

    const payloadClientState = progress.buildClientStatePayload(storeState.accountState, storeState.deckState);
    return { reward, rank, payloadClientState };
  }

  const api = { buildStudyQueue, applyCardRatingResult };
  root.ChefBC = root.ChefBC || {};
  root.ChefBC.studySession = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
