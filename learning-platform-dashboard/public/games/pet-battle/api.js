(function () {
  const STORAGE_CFG = 'pet_battle_api_cfg_v2';
  const BAKING_DECK_ID = '00000000-0000-4000-8000-000000000005';
  const DEFAULT_CLOUD_URL = 'https://fsrs-learning-platform.vercel.app';
  const DEFAULT_API_KEY = 'lp_live_demo_pet_battle_sd_2026_client_key';

  const preloadedImages = new Map();
  const preloadedAudio = new Map();

  function detectDefaultBaseUrl() {
    const h = window.location.hostname;
    if (h === 'localhost' || h === '127.0.0.1') return 'http://localhost:3000';
    return DEFAULT_CLOUD_URL;
  }

  function getConfig() {
    const params = new URLSearchParams(window.location.search);
    let saved = {};
    try {
      saved = JSON.parse(localStorage.getItem(STORAGE_CFG) || '{}');
    } catch {}

    const cfg = {
      baseUrl: (params.get('baseUrl') || saved.baseUrl || detectDefaultBaseUrl()).replace(/\/+$/, ''),
      apiKey: (params.get('apiKey') || saved.apiKey || DEFAULT_API_KEY).trim(),
      defaultDeckId: (params.get('deckId') || saved.defaultDeckId || '').trim(),
    };

    if (params.get('baseUrl') || params.get('apiKey') || params.get('deckId')) {
      saveConfig(cfg);
    }
    return cfg;
  }

  function saveConfig(next) {
    const merged = { ...getConfigRaw(), ...next };
    merged.baseUrl = String(merged.baseUrl || detectDefaultBaseUrl()).replace(/\/+$/, '');
    merged.apiKey = String(merged.apiKey || DEFAULT_API_KEY).trim();
    try {
      localStorage.setItem(STORAGE_CFG, JSON.stringify(merged));
    } catch {}
    return merged;
  }

  function getConfigRaw() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_CFG) || '{}');
    } catch {
      return {};
    }
  }

  function makeEventId() {
    if (window.crypto && window.crypto.randomUUID) return window.crypto.randomUUID();
    return 'evt-' + Date.now() + '-' + Math.random().toString(36).slice(2, 9);
  }

  function escapeHtml(val) {
    return String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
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

  function bindSafeCardImage(imgEl, rawUrl) {
    if (!imgEl) return;
    const clean = normalizeMediaUrl(rawUrl, 'image');
    imgEl.classList.add('hidden');
    if (!clean) {
      imgEl.dataset.reqUrl = '';
      imgEl.removeAttribute('src');
      return;
    }
    imgEl.dataset.reqUrl = clean;
    imgEl.onload = () => {
      if (imgEl.dataset.reqUrl === clean && imgEl.naturalWidth > 0) {
        imgEl.classList.remove('hidden');
      }
    };
    imgEl.onerror = () => {
      if (imgEl.dataset.reqUrl === clean) {
        imgEl.dataset.reqUrl = '';
        imgEl.removeAttribute('src');
        imgEl.classList.add('hidden');
      }
    };
    if (imgEl.getAttribute('src') === clean && imgEl.complete && imgEl.naturalWidth > 0) {
      imgEl.classList.remove('hidden');
    } else {
      imgEl.src = clean;
    }
  }

  async function apiFetch(path, options) {
    const cfg = getConfig();
    const opts = options || {};
    const method = String(opts.method || 'GET').toUpperCase();
    const useEtag = method === 'GET' && (path.startsWith('/api/items') || path.startsWith('/api/assets/manifest'));
    const etagKey = useEtag ? `pb_etag_${cfg.baseUrl}_${path}` : '';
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
        throw new Error('Gagal terhubung ke server REST API. Periksa Base URL dan X-API-Key pada Pengaturan API.');
      }
      if (res.status === 304 && cached && cached.body) {
        return cached.body;
      }
      const body = await res.json().catch(() => null);
      if (!res.ok || !body || body.success === false) {
        const msg = body?.error?.message || `Gagal menghubungi REST API (HTTP ${res.status})`;
        throw new Error(msg);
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

  // Resource Caching: pra-pemuatan aset gambar & audio ke memori lokal client (Proposal Hal. 9-10)
  async function preloadDeckMedia(deckId) {
    try {
      const qs = deckId ? `?deckId=${encodeURIComponent(deckId)}` : '';
      const res = await apiFetch(`/api/assets/manifest${qs}`);
      const assets = Array.isArray(res?.data?.assets) ? res.data.assets : [];
      let loadedCount = 0;
      assets.slice(0, 40).forEach((asset) => {
        const clean = normalizeMediaUrl(asset.url, asset.kind);
        if (!clean) return;
        if (asset.kind === 'image' && !preloadedImages.has(clean)) {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.src = clean;
          preloadedImages.set(clean, img);
          loadedCount++;
        } else if (asset.kind === 'audio' && !preloadedAudio.has(clean)) {
          const aud = new Audio();
          aud.preload = 'auto';
          aud.src = clean;
          preloadedAudio.set(clean, aud);
          loadedCount++;
        }
      });
      return { total: assets.length, newlyCached: loadedCount };
    } catch {
      return { total: 0, newlyCached: 0 };
    }
  }

  async function fetchDecks() {
    const res = await apiFetch('/api/decks');
    const all = Array.isArray(res.data) ? res.data : [];
    const filtered = all.filter((d) => d.id !== BAKING_DECK_ID);
    return filtered.length > 0 ? filtered : all;
  }

  async function fetchItems(deckId) {
    const qs = new URLSearchParams({ limit: '150' });
    if (deckId) qs.set('deckId', deckId);
    const res = await apiFetch(`/api/items?${qs.toString()}`);
    const list = Array.isArray(res.data) ? res.data : [];
    return list.map((it) => ({
      ...it,
      imageUrl: normalizeMediaUrl(it.imageUrl, 'image'),
      audioUrl: normalizeMediaUrl(it.audioUrl, 'audio'),
    }));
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

  window.PetBattleAPI = {
    escapeHtml,
    getConfig,
    saveConfig,
    normalizeMediaUrl,
    bindSafeCardImage,
    preloadDeckMedia,
    registerPlayer,
    loginPlayer,
    resetPlayerPassword,
    fetchDecks,
    fetchItems,
    fetchDueQueue,
    submitReview,
    submitQuiz,
    fetchProgress,
    saveProgress,
    fetchLeaderboard,
    preloadedAudio,
  };
})();
