(function (root) {
  'use strict';

  const CACHE_PREFIX = 'bc_deck_cache_v3_';
  const ATTEMPT_KEY = 'bc_local_attempts_v3';
  const MAX_ATTEMPTS = 500;

  function loadDeckCache(deckId) {
    if (!deckId || typeof localStorage === 'undefined') return null;
    try {
      return JSON.parse(localStorage.getItem(`${CACHE_PREFIX}${deckId}`) || 'null');
    } catch {
      return null;
    }
  }

  function saveDeckCache(deckId, payload) {
    if (!deckId || typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(`${CACHE_PREFIX}${deckId}`, JSON.stringify(payload));
    } catch {}
  }

  function loadLocalAttempts() {
    if (typeof localStorage === 'undefined') return {};
    try {
      return JSON.parse(localStorage.getItem(ATTEMPT_KEY) || '{}');
    } catch {
      return {};
    }
  }

  function recordLocalAttempt(itemId, isCorrect) {
    if (!itemId || typeof localStorage === 'undefined') return loadLocalAttempts();
    const map = loadLocalAttempts();
    map[itemId] = { correct: Boolean(isCorrect), t: Date.now() };
    const entries = Object.entries(map);
    if (entries.length > MAX_ATTEMPTS) {
      entries.sort((a, b) => (b[1].t || 0) - (a[1].t || 0));
      const trimmed = {};
      for (const [k, v] of entries.slice(0, MAX_ATTEMPTS)) trimmed[k] = v;
      try { localStorage.setItem(ATTEMPT_KEY, JSON.stringify(trimmed)); } catch {}
      return trimmed;
    }
    try { localStorage.setItem(ATTEMPT_KEY, JSON.stringify(map)); } catch {}
    return map;
  }

  function mergeItemsDelta(existingItems, deltaItems) {
    const byId = new Map((existingItems || []).map((i) => [i.id, i]));
    for (const item of (deltaItems || [])) {
      if (item.isActive === false) byId.delete(item.id);
      else byId.set(item.id, item);
    }
    return Array.from(byId.values());
  }

  // Ambil semua item deck memakai cursor pagination penuh atau delta sync (updatedSince).
  async function syncDeckItems(api, deckId, opts) {
    const options = opts || {};
    const onProgress = typeof options.onProgress === 'function' ? options.onProgress : null;
    const cached = loadDeckCache(deckId);

    try {
      // Delta sync bila sudah ada cache & serverTime dan tidak dipaksa full sync
      if (!options.forceFull && cached && Array.isArray(cached.items) && cached.items.length > 0 && cached.serverTime) {
        const deltaRes = await api.fetchItemsDelta(deckId, cached.serverTime);
        const merged = mergeItemsDelta(cached.items, deltaRes.items || []);
        const nextCache = {
          items: merged,
          serverTime: deltaRes.serverTime || new Date().toISOString(),
          savedAt: Date.now(),
        };
        saveDeckCache(deckId, nextCache);
        return { items: merged, offline: false, usedDelta: true };
      }

      // Full cursor pagination (limit=200 per halaman sampai nextCursor === null)
      const all = [];
      let cursor = null;
      let pageCount = 0;
      let serverTime = null;
      const seenCursors = new Set();

      do {
        pageCount += 1;
        if (onProgress) onProgress(pageCount);
        const page = await api.fetchItemsPage(deckId, cursor, 200);
        if (Array.isArray(page.items)) all.push(...page.items);
        if (page.serverTime) serverTime = page.serverTime;
        cursor = page.nextCursor || null;
        if (cursor && seenCursors.has(cursor)) break;
        if (cursor) seenCursors.add(cursor);
      } while (cursor && pageCount < 50);

      const nextCache = {
        items: all,
        serverTime: serverTime || new Date().toISOString(),
        savedAt: Date.now(),
      };
      saveDeckCache(deckId, nextCache);
      return { items: all, offline: false, usedDelta: false };
    } catch (err) {
      if (cached && Array.isArray(cached.items)) {
        return { items: cached.items, offline: true, error: err };
      }
      throw err;
    }
  }

  const api = {
    loadDeckCache,
    saveDeckCache,
    loadLocalAttempts,
    recordLocalAttempt,
    mergeItemsDelta,
    syncDeckItems,
  };

  root.ChefBC = root.ChefBC || {};
  root.ChefBC.deckSync = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
