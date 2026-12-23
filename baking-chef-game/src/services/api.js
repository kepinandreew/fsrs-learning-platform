(function (root) {
  'use strict';

  const STORAGE_CFG = 'baking_chef_api_cfg_v2';
  const DEFAULT_BAKING_DECK_ID = '00000000-0000-4000-8000-000000000005';
  const DEFAULT_CLOUD_URL = 'https://fsrs-learning-platform.vercel.app';
  const DEFAULT_API_KEY = 'lp_live_demo_pet_battle_sd_2026_client_key';

  function detectDefaultBaseUrl() {
    const h = typeof window !== 'undefined' ? window.location.hostname : '';
    if (h === 'localhost' || h === '127.0.0.1') return 'http://localhost:3000';
    return DEFAULT_CLOUD_URL;
  }

  function getConfig() {
    const search = typeof window !== 'undefined' ? window.location.search : '';
    const params = new URLSearchParams(search);
    let saved = {};
    try {
      saved = JSON.parse(localStorage.getItem(STORAGE_CFG) || '{}');
    } catch {}
    const cfg = {
      baseUrl: (params.get('baseUrl') || saved.baseUrl || detectDefaultBaseUrl()).replace(/\/+$/, ''),
      apiKey: (params.get('apiKey') || saved.apiKey || DEFAULT_API_KEY).trim(),
      defaultDeckId: (params.get('deckId') || saved.defaultDeckId || DEFAULT_BAKING_DECK_ID).trim(),
    };
    if (params.get('baseUrl') || params.get('apiKey') || params.get('deckId')) {
      saveConfig(cfg);
    }
    return cfg;
  }

  function saveConfig(next) {
    let cur = {};
    try {
      cur = JSON.parse(localStorage.getItem(STORAGE_CFG) || '{}');
    } catch {}
    const merged = { ...cur, ...next };
    merged.baseUrl = String(merged.baseUrl || detectDefaultBaseUrl()).replace(/\/+$/, '');
    merged.apiKey = String(merged.apiKey || DEFAULT_API_KEY).trim();
    try {
      localStorage.setItem(STORAGE_CFG, JSON.stringify(merged));
    } catch {}
    return merged;
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function makeEventId() {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
    return 'bc-' + Date.now() + '-' + Math.random().toString(36).slice(2, 9);
  }

  function normalizeMediaUrl(rawUrl, kind) {
    if (!rawUrl || typeof rawUrl !== 'string') return null;
    const u = rawUrl.trim();
    if (!/^https?:\/\//i.test(u)) return null;
    const legacy = u.match(/\/\/(?:[^/]+\.)?example\.(?:com|org|net)\/assets\/[^/]+\/([a-z0-9_-]+)\.png$/i);
    if (legacy) {
      if (kind === 'image') {
        return `${getConfig().baseUrl}/api/assets/illustration/${legacy[1].toLowerCase()}.svg`;
      }
      return null;
    }
    if (/\/\/(?:[^/]+\.)?example\.(?:com|org|net)(?:\/|$)/i.test(u)) return null;
    return u;
  }

  async function apiFetch(path, options) {
    const cfg = getConfig();
    const opts = options || {};
    const method = String(opts.method || 'GET').toUpperCase();
    const useEtag = method === 'GET' && (path.startsWith('/api/items') || path.startsWith('/api/assets/manifest'));
    const etagKey = useEtag ? `bc_etag_${cfg.baseUrl}_${path}` : '';
    let cached = null;
    if (etagKey) {
      try {
        cached = JSON.parse(localStorage.getItem(etagKey) || 'null');
      } catch {}
    }

    const headers = {
      'Content-Type': 'application/json',
      'X-API-Key': cfg.apiKey,
      ...(opts.headers || {}),
    };
    if (cached && cached.etag) headers['If-None-Match'] = cached.etag;

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 10000);
    try {
      let res;
      try {
        res = await fetch(`${cfg.baseUrl}${path}`, {
          ...opts,
          headers,
          signal: ctrl.signal,
        });
      } catch {
        throw new Error('Gagal terhubung ke server REST API dapur pusat.');
      }
      if (res.status === 304 && cached && cached.body) {
        return cached.body;
      }
      const body = await res.json().catch(() => null);
      if (!res.ok || !body || body.success === false) {
        const err = new Error(body?.error?.message || `HTTP ${res.status}`);
        err.status = res.status;
        err.code = body?.error?.code;
        err.data = body?.error?.details || body?.data;
        throw err;
      }
      const etag = res.headers.get('etag');
      if (etagKey && etag) {
        try {
          localStorage.setItem(etagKey, JSON.stringify({ etag, body }));
        } catch {}
      }
      return body;
    } finally {
      clearTimeout(timer);
    }
  }

  function mapClientItem(it) {
    return {
      ...it,
      imageUrl: normalizeMediaUrl(it.imageUrl, 'image'),
      audioUrl: normalizeMediaUrl(it.audioUrl, 'audio'),
    };
  }

  async function fetchDecks() {
    const res = await apiFetch('/api/decks');
    const list = Array.isArray(res.data) ? res.data : [];
    return list.sort((a, b) => (a.id === DEFAULT_BAKING_DECK_ID ? -1 : b.id === DEFAULT_BAKING_DECK_ID ? 1 : 0));
  }

  async function fetchItemsPage(deckId, cursor, limit) {
    const qs = new URLSearchParams({ limit: String(limit || 200) });
    if (deckId) qs.set('deckId', deckId);
    if (cursor) qs.set('cursor', cursor);
    const res = await apiFetch(`/api/items?${qs.toString()}`);
    const list = Array.isArray(res.data) ? res.data.map(mapClientItem) : [];
    return {
      items: list,
      nextCursor: res.meta ? res.meta.nextCursor || null : null,
      serverTime: res.meta ? res.meta.serverTime || null : null,
    };
  }

  async function fetchItemsDelta(deckId, updatedSince) {
    const all = [];
    let cursor = null;
    let serverTime = null;
    let guard = 0;
    do {
      guard += 1;
      const qs = new URLSearchParams({ limit: '200', updatedSince });
      if (deckId) qs.set('deckId', deckId);
      if (cursor) qs.set('cursor', cursor);
      const res = await apiFetch(`/api/items?${qs.toString()}`);
      if (Array.isArray(res.data)) all.push(...res.data.map(mapClientItem));
      if (res.meta && res.meta.serverTime) serverTime = res.meta.serverTime;
      cursor = res.meta ? res.meta.nextCursor || null : null;
    } while (cursor && guard < 20);
    return { items: all, serverTime };
  }

  async function fetchDueQueue(externalUserId, deckId) {
    const qs = new URLSearchParams({ externalUserId, limit: '50', newLimit: '25' });
    if (deckId) qs.set('deckId', deckId);
    const res = await apiFetch(`/api/evaluation/due?${qs.toString()}`);
    return res.data;
  }

  async function submitReview(payload) {
    const res = await apiFetch('/api/evaluation/review', {
      method: 'POST',
      body: JSON.stringify({ ...payload, clientEventId: makeEventId() }),
    });
    return res.data;
  }

  async function submitQuiz(payload) {
    const res = await apiFetch('/api/evaluation/quiz', {
      method: 'POST',
      body: JSON.stringify({ ...payload, clientEventId: makeEventId() }),
    });
    return res.data;
  }

  async function fetchProgress(externalUserId) {
    const res = await apiFetch(`/api/progress?externalUserId=${encodeURIComponent(externalUserId)}`);
    return res.data;
  }

  async function saveProgress(payload) {
    const res = await apiFetch('/api/progress', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    return res.data;
  }

  async function fetchLeaderboard(deckId) {
    const qs = new URLSearchParams({ limit: '20' });
    if (deckId) qs.set('deckId', deckId);
    const res = await apiFetch(`/api/progress/leaderboard?${qs.toString()}`);
    return Array.isArray(res?.data?.leaderboard) ? res.data.leaderboard : [];
  }

  async function registerPlayer(payload) {
    const res = await apiFetch('/api/auth/player/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return res.data;
  }

  async function loginPlayer(payload) {
    const res = await apiFetch('/api/auth/player/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return res.data;
  }

  async function resetPlayerPassword(payload) {
    const res = await apiFetch('/api/auth/player/reset-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return res.data;
  }

  const api = {
    DEFAULT_BAKING_DECK_ID,
    escapeHtml,
    getConfig,
    saveConfig,
    normalizeMediaUrl,
    registerPlayer,
    loginPlayer,
    resetPlayerPassword,
    fetchDecks,
    fetchItemsPage,
    fetchItemsDelta,
    fetchDueQueue,
    submitReview,
    submitQuiz,
    fetchProgress,
    saveProgress,
    fetchLeaderboard,
  };

  root.ChefBC = root.ChefBC || {};
  root.ChefBC.api = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
