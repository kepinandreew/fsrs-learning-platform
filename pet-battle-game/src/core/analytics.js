// Local-Only FSRS Research Analytics Logger (Locked Plan §2 #14 & §9.14)
// Stored in IndexedDB (max 5,000 events) with in-memory fallback for Node/Vitest. NEVER sent to backend.

const DB_NAME = 'pb_fsrs_analytics_v2';
const STORE_NAME = 'events';
const MAX_EVENTS = 5000;

let memoryEvents = [];

function hasIndexedDB() {
  return typeof indexedDB !== 'undefined' && indexedDB !== null;
}

function openDb() {
  return new Promise((resolve) => {
    if (!hasIndexedDB()) return resolve(null);
    let settled = false;
    const done = (val) => {
      if (settled) return;
      settled = true;
      resolve(val);
    };
    const timer = setTimeout(() => done(null), 350);
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: 'id', autoIncrement: true });
          store.createIndex('ts', 'ts', { unique: false });
          store.createIndex('userId', 'userId', { unique: false });
        }
      };
      req.onsuccess = () => { clearTimeout(timer); done(req.result); };
      req.onerror = () => { clearTimeout(timer); done(null); };
      req.onblocked = () => { clearTimeout(timer); done(null); };
    } catch {
      clearTimeout(timer);
      done(null);
    }
  });
}

export async function recordAnalyticsEvent(event) {
  const entry = {
    ts: new Date().toISOString(),
    epochMs: Date.now(),
    ...event,
  };
  memoryEvents.push(entry);
  if (memoryEvents.length > MAX_EVENTS) {
    memoryEvents = memoryEvents.slice(-MAX_EVENTS);
  }

  try {
    const db = await openDb();
    if (!db) return entry;
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.add(entry);
      const countReq = store.count();
      countReq.onsuccess = () => {
        const extra = countReq.result - MAX_EVENTS;
        if (extra > 0) {
          let removed = 0;
          const curReq = store.openCursor();
          curReq.onsuccess = (e) => {
            const cursor = e.target.result;
            if (cursor && removed < extra) {
              cursor.delete();
              removed++;
              cursor.continue();
            }
          };
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Keep memory fallback silently so gameplay never breaks
  }
  return entry;
}

export async function listAnalyticsEvents(userId = '') {
  try {
    const db = await openDb();
    if (db) {
      const rows = await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => reject(req.error);
      });
      return userId ? rows.filter((r) => !r.userId || r.userId === userId) : rows;
    }
  } catch {}
  return userId ? memoryEvents.filter((r) => !r.userId || r.userId === userId) : [...memoryEvents];
}

export async function getRecentAnsweredItemIds(userId = '', withinMs = 30 * 60 * 1000, nowMs = Date.now()) {
  const all = await listAnalyticsEvents(userId);
  const cutoff = nowMs - withinMs;
  const ids = new Set();
  for (const ev of all) {
    if (ev.kind === 'battle_quiz' && !ev.timeout && (ev.epochMs || 0) >= cutoff && ev.itemId) {
      ids.add(ev.itemId);
    }
  }
  return ids;
}

export async function clearLocalAnalytics() {
  memoryEvents = [];
  try {
    const db = await openDb();
    if (!db) return;
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {}
}

function eventLocalDate(ev) {
  if (!ev?.ts) return '';
  const d = new Date(ev.ts);
  if (Number.isNaN(d.getTime())) return String(ev.ts).slice(0, 10);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function resolveCardKey(ev) {
  if (!ev) return '';
  if (ev.kind === 'battle_quiz') return ev.flashcardId || ev.itemId || '';
  return ev.itemId || ev.flashcardId || '';
}

export function filterAnalyticsEvents(events = [], { userId = 'ALL', fromDate = '', toDate = '' } = {}) {
  return events.filter((ev) => {
    if (userId && userId !== 'ALL' && ev.userId && ev.userId !== userId) return false;
    const day = eventLocalDate(ev);
    if (fromDate && day && day < fromDate) return false;
    if (toDate && day && day > toDate) return false;
    return true;
  });
}

export function collectAnalyticsCards(events = []) {
  const map = new Map();
  for (const ev of events) {
    const key = resolveCardKey(ev);
    if (!key) continue;
    const prev = map.get(key);
    const label = ev.cardFront || prev?.label || key;
    map.set(key, { key, label, count: (prev?.count || 0) + 1 });
  }
  return Array.from(map.values()).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

export function getCardTimeline(events = [], cardKey = '') {
  if (!cardKey) return [];
  return events.filter((ev) => resolveCardKey(ev) === cardKey);
}

export function exportAnalyticsCsv(events = []) {
  const cols = [
    'ts', 'kind', 'userId', 'sessionId', 'itemId', 'flashcardId',
    'group', 'fallbackFlag', 'lastClaim', 'isCorrect', 'timeout', 'retry',
    'budgetMs', 'responseTimeMs', 'usedAudio', 'audioDurationMs', 'pauseDurationMs',
    'hitZone', 'combo',
  ];
  const esc = (v) => {
    const s = v === undefined || v === null ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const header = cols.join(',');
  const lines = events.map((ev) => cols.map((c) => esc(ev[c])).join(','));
  return [header, ...lines].join('\n');
}
