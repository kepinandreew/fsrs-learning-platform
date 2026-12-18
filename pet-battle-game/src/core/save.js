// clientState v1 -> v2 Migration & <20KB Backend Guard (Locked Plan §11.3)
import { DEFAULT_NEW_PLAYER_M } from './pace.js';

export const MAX_CLIENT_STATE_BYTES = 20_000;

function todayLocalIso(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createDefaultClientState(speciesId = 'fire', now = new Date()) {
  const today = todayLocalIso(now);
  return {
    v: 2,
    game: 'pet-battle',
    speciesId: ['fire', 'water', 'leaf'].includes(speciesId) ? speciesId : 'fire',
    wins: 0,
    coins: 0,
    mana: 0,
    unlockedStage: 0,
    ownedItems: ['none'],
    equipped: { hat: 'none', aura: 'aura_none', decor: 'decor_none' },
    stageStars: {},
    streak: { count: 0, last: '' },
    quests: { date: today, done: [0, 0, 0], prog: { reviews: 0, corrects: 0, wins: 0 }, claimed: false },
    pace: { m: DEFAULT_NEW_PLAYER_M, recent: [] },
    tutorial: false,
    settings: { sfx: 1, bgm: 1, reduceMotion: 0 },
  };
}

export function migrateClientState(raw, fallbackPoints = 0, now = new Date()) {
  const base = createDefaultClientState(raw?.speciesId || 'fire', now);
  if (!raw || typeof raw !== 'object') {
    base.coins = Math.max(0, Number(fallbackPoints) || 0);
    return base;
  }

  const ownedFromV1 = Array.isArray(raw.ownedHats) ? raw.ownedHats : [];
  const ownedFromV2 = Array.isArray(raw.ownedItems) ? raw.ownedItems : [];
  const mergedOwned = Array.from(new Set(['none', ...ownedFromV1, ...ownedFromV2].filter((x) => typeof x === 'string')));

  const hat = typeof raw.equipped?.hat === 'string'
    ? raw.equipped.hat
    : typeof raw.equippedHat === 'string'
      ? raw.equippedHat
      : 'none';
  const aura = typeof raw.equipped?.aura === 'string' ? raw.equipped.aura : 'aura_none';
  const decor = typeof raw.equipped?.decor === 'string' ? raw.equipped.decor : 'decor_none';

  const stageStars = {};
  if (raw.stageStars && typeof raw.stageStars === 'object') {
    for (const [k, v] of Object.entries(raw.stageStars)) {
      const idx = Number(k);
      if (Number.isInteger(idx) && idx >= 0 && idx < 6) {
        stageStars[String(idx)] = Math.max(0, Math.min(3, Number(v) || 0));
      }
    }
  }

  const recentRaw = Array.isArray(raw.pace?.recent) ? raw.pace.recent.slice(-10) : [];
  const mVal = Number(raw.pace?.m);

  return {
    v: 2,
    game: 'pet-battle',
    speciesId: ['fire', 'water', 'leaf'].includes(raw.speciesId) ? raw.speciesId : base.speciesId,
    wins: Math.max(0, Math.floor(Number(raw.wins) || 0)),
    coins: raw.coins !== undefined ? Math.max(0, Math.floor(Number(raw.coins) || 0)) : Math.max(0, Math.floor(Number(fallbackPoints) || 0)),
    mana: Math.max(0, Math.min(100, Math.floor(Number(raw.mana) || 0))),
    unlockedStage: Math.max(0, Math.min(5, Math.floor(Number(raw.unlockedStage) || 0))),
    ownedItems: mergedOwned.slice(0, 40),
    equipped: { hat, aura, decor },
    stageStars,
    streak: {
      count: Math.max(0, Math.floor(Number(raw.streak?.count) || 0)),
      last: typeof raw.streak?.last === 'string' ? raw.streak.last.slice(0, 10) : '',
    },
    quests: {
      date: typeof raw.quests?.date === 'string' ? raw.quests.date.slice(0, 10) : base.quests.date,
      done: Array.isArray(raw.quests?.done) ? raw.quests.done.slice(0, 3).map((x) => (x ? 1 : 0)) : [0, 0, 0],
      prog: {
        reviews: Math.max(0, Math.floor(Number(raw.quests?.prog?.reviews) || 0)),
        corrects: Math.max(0, Math.floor(Number(raw.quests?.prog?.corrects) || 0)),
        wins: Math.max(0, Math.floor(Number(raw.quests?.prog?.wins) || 0)),
      },
      claimed: Boolean(raw.quests?.claimed),
    },
    pace: {
      m: Number.isFinite(mVal) ? Math.max(0.85, Math.min(1.35, Number(mVal.toFixed(2)))) : DEFAULT_NEW_PLAYER_M,
      recent: recentRaw,
    },
    tutorial: Boolean(raw.tutorial),
    settings: {
      sfx: raw.settings?.sfx === 0 ? 0 : 1,
      bgm: raw.settings?.bgm === 0 ? 0 : 1,
      reduceMotion: raw.settings?.reduceMotion === 1 ? 1 : 0,
    },
  };
}

export function serializeSafeClientState(state) {
  const clean = migrateClientState(state, state?.coins || 0);
  // Mirror v1 hat fields for backward compatibility if old dashboard inspects them
  const payload = {
    ...clean,
    ownedHats: clean.ownedItems,
    equippedHat: clean.equipped.hat,
  };
  if (JSON.stringify(payload).length > MAX_CLIENT_STATE_BYTES) {
    payload.pace.recent = payload.pace.recent.slice(-5);
    payload.ownedItems = payload.ownedItems.slice(0, 20);
    payload.ownedHats = payload.ownedItems;
  }
  return payload;
}
