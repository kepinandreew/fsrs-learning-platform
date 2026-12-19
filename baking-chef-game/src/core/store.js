(function (root) {
  'use strict';

  const SESSION_KEY = 'bc_player_session_v1';
  const SETTINGS_KEY = 'bc_settings_v3';
  const PENDING_SYNC_KEY = 'bc_pending_sync_v1';

  function readJson(key, fallback) {
    try {
      const v = localStorage.getItem(key);
      return v ? JSON.parse(v) : fallback;
    } catch {
      return fallback;
    }
  }

  function writeJson(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch {}
  }

  function createStore() {
    const listeners = new Map();
    const savedSession = readJson(SESSION_KEY, null);
    const savedSettings = readJson(SETTINGS_KEY, {});
    const savedPending = readJson(PENDING_SYNC_KEY, null);
    const prog = root.ChefBC.progress;
    const mis = root.ChefBC.missions;
    const today = mis.getLocalDayKey();

    const state = {
      user: savedSession && savedSession.userId
        ? { userId: savedSession.userId, displayName: savedSession.displayName || '', email: savedSession.email || '' }
        : { userId: '', displayName: '', email: '' },
      decks: [],
      selectedDeckId: '',
      items: [],
      adaptedDeck: null,
      selectedOrderKey: '',
      dueQueue: [],
      dueCount: 0,
      points: 0,
      exp: 0,
      level: 1,
      accountState: prog.normalizeAccountState(null, today),
      deckState: prog.normalizeDeckState(null, ''),
      ifUnmodifiedSince: undefined,
      offlineMode: false,
      syncPending: Boolean(Array.isArray(savedPending) && savedPending.length > 0),
      lastSyncMs: 0,
      settings: {
        musicVol: savedSettings.musicVol !== undefined ? Number(savedSettings.musicVol) : 0.65,
        sfxVol: savedSettings.sfxVol !== undefined ? Number(savedSettings.sfxVol) : 0.9,
        voiceVol: savedSettings.voiceVol !== undefined ? Number(savedSettings.voiceVol) : 0.95,
        voiceEnabled: savedSettings.voiceEnabled !== undefined ? Boolean(savedSettings.voiceEnabled) : true,
        autoRead: savedSettings.autoRead !== undefined ? Boolean(savedSettings.autoRead) : false,
        reduceMotion: savedSettings.reduceMotion !== undefined ? Boolean(savedSettings.reduceMotion) : false,
        muted: savedSettings.muted !== undefined ? Boolean(savedSettings.muted) : false,
      },
    };

    function on(event, fn) {
      if (!listeners.has(event)) listeners.set(event, new Set());
      listeners.get(event).add(fn);
      return () => off(event, fn);
    }

    function off(event, fn) {
      const set = listeners.get(event);
      if (set) set.delete(fn);
    }

    function emit(event, payload) {
      const set = listeners.get(event);
      if (!set) return;
      for (const fn of set) {
        try { fn(payload, state); } catch {}
      }
    }

    function setUser(user) {
      state.user = user && user.userId
        ? { userId: user.userId, displayName: user.displayName || user.email, email: user.email || '' }
        : { userId: '', displayName: '', email: '' };
      if (state.user.userId) writeJson(SESSION_KEY, state.user);
      else try { localStorage.removeItem(SESSION_KEY); } catch {}
      emit('user', state.user);
    }

    function updateSettings(partial) {
      state.settings = { ...state.settings, ...partial };
      writeJson(SETTINGS_KEY, state.settings);
      emit('settings', state.settings);
    }

    function getSelectedOrder() {
      const list = state.adaptedDeck && Array.isArray(state.adaptedDeck.orders) ? state.adaptedDeck.orders : [];
      return list.find((o) => o.orderKey === state.selectedOrderKey) || list[0] || null;
    }

    function readPendingQueue() {
      const arr = readJson(PENDING_SYNC_KEY, []);
      return Array.isArray(arr) ? arr : [];
    }

    function writePendingQueue(arr) {
      const list = Array.isArray(arr) ? arr.slice(-12) : [];
      if (list.length > 0) writeJson(PENDING_SYNC_KEY, list);
      else try { localStorage.removeItem(PENDING_SYNC_KEY); } catch {}
      state.syncPending = list.length > 0;
      emit('sync', { pendingCount: list.length, syncPending: state.syncPending });
    }

    function enqueuePendingSync(payload) {
      if (!payload || !payload.externalUserId || !payload.deckId) return;
      const q = readPendingQueue();
      // Keep only the latest snapshot per (userId, deckId) to stay compact
      const next = q.filter((p) => !(p.externalUserId === payload.externalUserId && p.deckId === payload.deckId));
      next.push({ ...payload, queuedAt: Date.now() });
      writePendingQueue(next);
    }

    async function flushPendingSync(api) {
      if (!api || typeof api.saveProgress !== 'function') return { flushed: 0, remaining: readPendingQueue().length };
      const q = readPendingQueue();
      if (q.length === 0) {
        if (state.syncPending) {
          state.syncPending = false;
          emit('sync', { pendingCount: 0, syncPending: false });
        }
        return { flushed: 0, remaining: 0 };
      }
      const remaining = [];
      let flushed = 0;
      for (const item of q) {
        try {
          const { queuedAt: _q, ...body } = item;
          await api.saveProgress(body);
          flushed += 1;
        } catch {
          remaining.push(item);
        }
      }
      writePendingQueue(remaining);
      return { flushed, remaining: remaining.length };
    }

    async function saveProgressSafe(api, payload) {
      if (!api || !payload || !payload.externalUserId || !payload.deckId) return false;
      try {
        await api.saveProgress(payload);
        // Remove any older queued snapshot for the same (user, deck)
        const q = readPendingQueue().filter((p) => !(p.externalUserId === payload.externalUserId && p.deckId === payload.deckId));
        writePendingQueue(q);
        return true;
      } catch {
        enqueuePendingSync(payload);
        return false;
      }
    }

    return {
      state,
      on,
      off,
      emit,
      setUser,
      updateSettings,
      getSelectedOrder,
      enqueuePendingSync,
      flushPendingSync,
      saveProgressSafe,
      getPendingSyncCount: () => readPendingQueue().length,
    };
  }

  root.ChefBC = root.ChefBC || {};
  root.ChefBC.createStore = createStore;
})(typeof window !== 'undefined' ? window : globalThis);
