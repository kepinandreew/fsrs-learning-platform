// REST API Client — Ported 1:1 from legacy games/pet-battle/api.js (Locked Plan §4 & §11.2)
// Preserves ETag caching, media preloading (Proposal Hal. 9-10), clientEventId idempotency, + sessionId & resetProgress.
import { MockPetBattleServer } from './mockServer.js';

const STORAGE_CFG = 'pet_battle_api_cfg_v2';
const STORAGE_DECK_LANG = 'pb_deck_lang_v1';
const BAKING_DECK_ID = '00000000-0000-4000-8000-000000000005';
const DEFAULT_CLOUD_URL = 'https://fsrs-learning-platform.vercel.app';
const DEFAULT_API_KEY = 'lp_live_demo_pet_battle_sd_2026_secret_key';

const preloadedImages = new Map();
const preloadedAudio = new Map();
const lastItemsMeta = new Map();

export function getDeckLangOverrides() {
  if (!hasWindow()) return {};
  try { return JSON.parse(localStorage.getItem(STORAGE_DECK_LANG) || '{}') || {}; } catch { return {}; }
}

export function setDeckLangOverride(deckId, lang) {
  if (!deckId || !hasWindow()) return;
  const map = getDeckLangOverrides();
  if (!lang || lang === 'auto') delete map[deckId];
  else map[deckId] = String(lang).trim();
  try { localStorage.setItem(STORAGE_DECK_LANG, JSON.stringify(map)); } catch {}
}

export function getItemsMeta(deckId = '') {
  return lastItemsMeta.get(deckId || 'ALL') || { truncated: false, totalFetched: 0, pages: 0 };
}

function hasWindow() {
  return typeof window !== 'undefined';
}

function detectDefaultBaseUrl() {
  if (!hasWindow()) return 'http://localhost:3000';
  const h = window.location.hostname;
  if (h === 'localhost' || h === '127.0.0.1') return 'http://localhost:3000';
  return DEFAULT_CLOUD_URL;
}

function getConfigRaw() {
  if (!hasWindow()) return {};
  try {
    return JSON.parse(localStorage.getItem(STORAGE_CFG) || '{}');
  } catch {
    return {};
  }
}

export function saveConfig(next) {
  const merged = { ...getConfigRaw(), ...next };
  merged.baseUrl = String(merged.baseUrl || detectDefaultBaseUrl()).replace(/\/+$/, '');
  merged.apiKey = String(merged.apiKey || DEFAULT_API_KEY).trim();
  merged.mode = merged.mode === 'mock' ? 'mock' : 'live';
  if (hasWindow()) {
    try {
      localStorage.setItem(STORAGE_CFG, JSON.stringify(merged));
    } catch {}
  }
  return merged;
}

export function getConfig() {
  const saved = getConfigRaw();
  const params = hasWindow() ? new URLSearchParams(window.location.search) : new URLSearchParams();
  const urlMock = params.get('mock') === '1' ? 'mock' : params.get('mock') === '0' ? 'live' : '';
  const cfg = {
    baseUrl: (params.get('baseUrl') || saved.baseUrl || detectDefaultBaseUrl()).replace(/\/+$/, ''),
    apiKey: (params.get('apiKey') || saved.apiKey || DEFAULT_API_KEY).trim(),
    defaultDeckId: (params.get('deckId') || saved.defaultDeckId || '').trim(),
    mode: urlMock || (saved.mode === 'mock' ? 'mock' : 'live'),
  };
  if (params.get('baseUrl') || params.get('apiKey') || params.get('deckId') || urlMock) {
    saveConfig(cfg);
  }
  return cfg;
}

export function makeEventId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return 'evt-' + Date.now() + '-' + Math.random().toString(36).slice(2, 9);
}

export function normalizeMediaUrl(rawUrl, kind) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const u = rawUrl.trim();
  if (!/^https?:\/\//i.test(u)) return null;
  const legacy = u.match(/\/\/(?:[^/]+\.)?example\.(?:com|org|net)\/assets\/[^/]+\/([a-z0-9_-]+)\.png$/i);
  if (legacy) {
    return kind === 'image' ? `${getConfig().baseUrl}/api/assets/illustration/${legacy[1].toLowerCase()}.svg` : null;
  }
  if (/\/\/(?:[^/]+\.)?example\.(?:com|org|net)(?:\/|$)/i.test(u)) return null;
  return u;
}

async function apiFetch(path, options = {}) {
  const cfg = getConfig();
  const method = String(options.method || 'GET').toUpperCase();
  const useEtag = !options.bypassEtag && method === 'GET' && (path.startsWith('/api/items') || path.startsWith('/api/assets/manifest'));
  const etagKey = useEtag ? `pb_etag_${cfg.baseUrl}_${path}` : '';
  let cached = null;
  if (etagKey && hasWindow()) {
    try {
      cached = JSON.parse(localStorage.getItem(etagKey) || 'null');
    } catch {}
  }

  const headers = {
    'Content-Type': 'application/json',
    'X-API-Key': cfg.apiKey,
    ...(options.headers || {}),
  };
  if (cached?.etag) headers['If-None-Match'] = cached.etag;

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 10000);
  try {
    let res;
    try {
      res = await fetch(`${cfg.baseUrl}${path}`, { ...options, headers, signal: ctrl.signal });
    } catch {
      throw new Error('Server belum terhubung. Cek Base URL / X-API-Key atau gunakan Mode Demo Lab.');
    }
    if (res.status === 304 && cached?.body) return cached.body;
    const body = await res.json().catch(() => null);
    if (!res.ok || !body || body.success === false) {
      throw new Error(body?.error?.message || `Gagal menghubungi server (HTTP ${res.status})`);
    }
    const etag = res.headers.get('etag');
    if (etagKey && etag && hasWindow()) {
      try {
        localStorage.setItem(etagKey, JSON.stringify({ etag, body }));
      } catch {}
    }
    return body;
  } finally {
    clearTimeout(timer);
  }
}

export async function preloadDeckMedia(deckId) {
  if (getConfig().mode === 'mock' || !hasWindow()) return { total: 0, newlyCached: 0 };
  try {
    const qs = deckId ? `?deckId=${encodeURIComponent(deckId)}` : '';
    const res = await apiFetch(`/api/assets/manifest${qs}`);
    const assets = Array.isArray(res?.data?.assets) ? res.data.assets : [];
    let newlyCached = 0;
    assets.slice(0, 40).forEach((asset) => {
      const clean = normalizeMediaUrl(asset.url, asset.kind);
      if (!clean) return;
      if (asset.kind === 'image' && !preloadedImages.has(clean)) {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.src = clean;
        preloadedImages.set(clean, img);
        newlyCached++;
      } else if (asset.kind === 'audio' && !preloadedAudio.has(clean)) {
        const aud = new Audio();
        aud.preload = 'auto';
        aud.src = clean;
        preloadedAudio.set(clean, aud);
        newlyCached++;
      }
    });
    return { total: assets.length, newlyCached };
  } catch {
    return { total: 0, newlyCached: 0 };
  }
}

export async function registerPlayer(payload) {
  if (getConfig().mode === 'mock') return MockPetBattleServer.loginPlayer(payload);
  const res = await apiFetch('/api/auth/player/register', { method: 'POST', body: JSON.stringify(payload) });
  return res.data;
}

export async function loginPlayer(payload) {
  if (getConfig().mode === 'mock') return MockPetBattleServer.loginPlayer(payload);
  const res = await apiFetch('/api/auth/player/login', { method: 'POST', body: JSON.stringify(payload) });
  return res.data;
}

export async function resetPlayerPassword(payload) {
  if (getConfig().mode === 'mock') return MockPetBattleServer.loginPlayer(payload);
  const res = await apiFetch('/api/auth/player/reset-password', { method: 'POST', body: JSON.stringify(payload) });
  return res.data;
}

export async function fetchDecks() {
  if (getConfig().mode === 'mock') return MockPetBattleServer.fetchDecks();
  const res = await apiFetch('/api/decks');
  const all = Array.isArray(res.data) ? res.data : [];
  const filtered = all.filter((d) => d.id !== BAKING_DECK_ID);
  return filtered.length > 0 ? filtered : all;
}

export async function fetchItems(deckId, { forceRefresh = false, maxItems = 1000 } = {}) {
  const metaKey = deckId || 'ALL';
  const seen = new Set();
  const collected = [];
  let cursor = null;
  let pages = 0;
  let truncated = false;
  const isMock = getConfig().mode === 'mock';

  while (pages < 10) {
    pages += 1;
    let res;
    if (isMock) {
      res = await MockPetBattleServer.fetchItemsPage(deckId, { limit: 200, cursor });
    } else {
      const qs = new URLSearchParams({ limit: '200' });
      if (deckId) qs.set('deckId', deckId);
      if (cursor) qs.set('cursor', cursor);
      res = await apiFetch(`/api/items?${qs.toString()}`, { bypassEtag: forceRefresh });
    }
    const list = Array.isArray(res?.data) ? res.data : [];
    for (const it of list) {
      if (!it?.id || seen.has(it.id)) continue;
      seen.add(it.id);
      collected.push(isMock ? it : {
        ...it,
        imageUrl: normalizeMediaUrl(it.imageUrl, 'image'),
        audioUrl: normalizeMediaUrl(it.audioUrl, 'audio'),
      });
      if (collected.length >= maxItems) {
        truncated = Boolean(res?.meta?.nextCursor) || list.length > 0;
        break;
      }
    }
    const nextCursor = res?.meta?.nextCursor || null;
    if (!nextCursor || collected.length >= maxItems || list.length === 0) {
      if (nextCursor && collected.length >= maxItems) truncated = true;
      break;
    }
    cursor = nextCursor;
  }

  lastItemsMeta.set(metaKey, { truncated, totalFetched: collected.length, pages });
  return collected;
}

export async function fetchDueQueue(externalUserId, deckId) {
  if (getConfig().mode === 'mock') return MockPetBattleServer.fetchDueQueue(externalUserId, deckId);
  const qs = new URLSearchParams({ externalUserId, limit: '50', newLimit: '25' });
  if (deckId) qs.set('deckId', deckId);
  const res = await apiFetch(`/api/evaluation/due?${qs.toString()}`);
  return res.data;
}

function sanitizeRespMs(ms) {
  if (ms === undefined || ms === null) return undefined;
  const n = Math.round(Number(ms));
  if (!Number.isFinite(n)) return undefined;
  return Math.max(0, Math.min(600_000, n));
}

export async function submitReview(payload) {
  const bodyObj = {
    ...payload,
    ...(payload.responseTimeMs !== undefined ? { responseTimeMs: sanitizeRespMs(payload.responseTimeMs) } : {}),
    clientEventId: payload.clientEventId || makeEventId(),
  };
  if (getConfig().mode === 'mock') return MockPetBattleServer.submitReview(bodyObj);
  const res = await apiFetch('/api/evaluation/review', { method: 'POST', body: JSON.stringify(bodyObj) });
  return res.data;
}

export async function submitQuiz(payload) {
  const bodyObj = {
    ...payload,
    ...(payload.responseTimeMs !== undefined ? { responseTimeMs: sanitizeRespMs(payload.responseTimeMs) } : {}),
    clientEventId: payload.clientEventId || makeEventId(),
  };
  if (getConfig().mode === 'mock') return MockPetBattleServer.submitQuiz(bodyObj);
  const res = await apiFetch('/api/evaluation/quiz', { method: 'POST', body: JSON.stringify(bodyObj) });
  return res.data;
}

export async function fetchProgress(externalUserId) {
  if (getConfig().mode === 'mock') return MockPetBattleServer.fetchProgress(externalUserId);
  const res = await apiFetch(`/api/progress?externalUserId=${encodeURIComponent(externalUserId)}`);
  return res.data;
}

export async function saveProgress(payload) {
  if (getConfig().mode === 'mock') return MockPetBattleServer.saveProgress(payload);
  const res = await apiFetch('/api/progress', { method: 'PUT', body: JSON.stringify(payload) });
  return res.data;
}

export async function resetProgress(externalUserId, deckId) {
  if (getConfig().mode === 'mock') return MockPetBattleServer.resetProgress(externalUserId, deckId);
  const qs = new URLSearchParams({ externalUserId });
  if (deckId) qs.set('deckId', deckId);
  const res = await apiFetch(`/api/progress?${qs.toString()}`, { method: 'DELETE' });
  return res.data;
}

export async function fetchLeaderboard(deckId) {
  if (getConfig().mode === 'mock') return MockPetBattleServer.fetchLeaderboard(deckId);
  const qs = new URLSearchParams({ limit: '20' });
  if (deckId) qs.set('deckId', deckId);
  const res = await apiFetch(`/api/progress/leaderboard?${qs.toString()}`);
  return Array.isArray(res?.data?.leaderboard) ? res.data.leaderboard : [];
}

export const PetBattleAPI = {
  DEFAULT_CLOUD_URL,
  DEFAULT_API_KEY,
  getConfig,
  saveConfig,
  makeEventId,
  normalizeMediaUrl,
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
  resetProgress,
  fetchLeaderboard,
  getItemsMeta,
  getDeckLangOverrides,
  setDeckLangOverride,
  preloadedAudio,
};
