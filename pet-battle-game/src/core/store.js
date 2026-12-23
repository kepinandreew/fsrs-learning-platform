// Central Reactive Store — Scenes talk to Store; Store talks to PetBattleAPI (Plan §11.2)
import { PetBattleAPI } from './api.js';
import { createDefaultClientState, migrateClientState, serializeSafeClientState } from './save.js';
import { getEvolutionInfo } from '../logic/evolution.js';
import { computeDeckProfile, resolveDeckLanguages } from '../logic/deckProfile.js';
import { buildStudyQueue } from '../logic/study.js';

const SESSION_KEY = 'pb_player_session_v1';
const LAST_BIOME_KEY = 'pb_last_biome_idx_v1';

function readStoredSession() {
  if (typeof localStorage === 'undefined') return null;
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
  } catch {
    return null;
  }
}

function readLastBiomeIdx() {
  if (typeof localStorage === 'undefined') return 0;
  try {
    const n = Number(localStorage.getItem(LAST_BIOME_KEY));
    return Number.isInteger(n) && n >= 0 && n <= 5 ? n : 0;
  } catch {
    return 0;
  }
}

class GameStore {
  constructor() {
    const saved = readStoredSession();
    const initialSpecies = (typeof localStorage !== 'undefined' && localStorage.getItem('pb_last_species')) || 'fire';
    this.listeners = new Set();
    this.state = {
      userId: saved?.userId || '',
      displayName: saved?.displayName || '',
      email: saved?.email || '',
      decks: [],
      selectedDeckId: '',
      items: [],
      dueData: null,
      dueCount: 0,
      deckProfile: computeDeckProfile([]),
      deckLangs: { front: 'id-ID', back: 'id-ID', question: 'id-ID', source: 'auto' },
      itemsMeta: { truncated: false, totalFetched: 0, pages: 0 },
      pendingDeckSetup: null,
      lastItemsFetchAt: 0,
      leaderboard: [],
      points: 0,
      exp: 0,
      selectedBiomeIdx: readLastBiomeIdx(),
      lastBattleResult: null,
      client: createDefaultClientState(initialSpecies),
    };
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit() {
    for (const fn of this.listeners) fn(this.state);
  }

  patch(partial) {
    this.state = { ...this.state, ...partial };
    if (partial.selectedBiomeIdx !== undefined && typeof localStorage !== 'undefined') {
      try { localStorage.setItem(LAST_BIOME_KEY, String(Math.max(0, Math.min(5, Number(partial.selectedBiomeIdx) || 0)))); } catch {}
    }
    this.emit();
  }

  patchClient(partial) {
    this.state = {
      ...this.state,
      client: { ...this.state.client, ...partial },
    };
    if (partial.speciesId && typeof localStorage !== 'undefined') {
      try { localStorage.setItem('pb_last_species', partial.speciesId); } catch {}
    }
    this.emit();
  }

  setSession({ userId, displayName, email }) {
    this.patch({ userId, displayName, email });
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(SESSION_KEY, JSON.stringify({ userId, displayName, email }));
      } catch {}
    }
  }

  clearSession() {
    if (typeof localStorage !== 'undefined') {
      try { localStorage.removeItem(SESSION_KEY); } catch {}
    }
    this.patch({ userId: '', displayName: '', email: '', items: [], dueData: null, pendingDeckSetup: null });
  }

  async loadDecksAndProfile() {
    const cfg = PetBattleAPI.getConfig();
    const decks = await PetBattleAPI.fetchDecks();
    let selectedDeckId = this.state.selectedDeckId;
    if (!selectedDeckId || !decks.some((d) => d.id === selectedDeckId)) {
      selectedDeckId = cfg.defaultDeckId && decks.some((d) => d.id === cfg.defaultDeckId)
        ? cfg.defaultDeckId
        : decks[0]?.id || '';
    }
    this.patch({ decks, selectedDeckId });
    if (selectedDeckId && this.state.userId) {
      await this.refreshDeckData();
    }
    return this.state;
  }

  async refreshDeckData({ forceRefresh = false } = {}) {
    const { selectedDeckId, userId, decks } = this.state;
    if (!selectedDeckId || !userId) return this.state;

    const [items, progData, dueData, leaderboard] = await Promise.all([
      PetBattleAPI.fetchItems(selectedDeckId, { forceRefresh }),
      PetBattleAPI.fetchProgress(userId).catch(() => null),
      PetBattleAPI.fetchDueQueue(userId, selectedDeckId).catch(() => null),
      PetBattleAPI.fetchLeaderboard(selectedDeckId).catch(() => []),
    ]);

    PetBattleAPI.preloadDeckMedia(selectedDeckId);

    const rows = Array.isArray(progData?.progress) ? progData.progress : [];
    const matched = rows.find((r) => (r.deck?.id || r.deckId) === selectedDeckId) || null;
    const otherRow = !matched ? rows.find((r) => (r.deck?.id || r.deckId) !== selectedDeckId) || null : null;

    let points = 0;
    let exp = 0;
    let migrated = createDefaultClientState(this.state.client.speciesId || 'fire');
    let pendingDeckSetup = null;

    if (matched) {
      points = Number(matched.points) || 0;
      exp = Number(matched.exp) || 0;
      migrated = migrateClientState(matched.clientState, points);
    } else if (otherRow) {
      const otherClient = migrateClientState(otherRow.clientState, Number(otherRow.points) || 0);
      pendingDeckSetup = {
        deckId: selectedDeckId,
        otherDeckId: otherRow.deck?.id || otherRow.deckId || '',
        otherSpeciesId: otherClient.speciesId,
        otherCoins: otherClient.coins,
        otherOwnedItems: otherClient.ownedItems,
        otherEquipped: otherClient.equipped,
      };
    }

    const curDeck = decks.find((d) => d.id === selectedDeckId) || null;
    const deckProfile = computeDeckProfile(items, curDeck);
    const deckLangs = resolveDeckLanguages({
      deckId: selectedDeckId,
      items,
      overrides: PetBattleAPI.getDeckLangOverrides(),
    });
    const dueCount = buildStudyQueue(dueData, items, 8).length;

    this.patch({
      items,
      dueData,
      dueCount,
      deckProfile,
      deckLangs,
      itemsMeta: PetBattleAPI.getItemsMeta(selectedDeckId),
      pendingDeckSetup,
      lastItemsFetchAt: Date.now(),
      leaderboard,
      points,
      exp,
      selectedBiomeIdx: matched ? Math.min(this.state.selectedBiomeIdx, migrated.unlockedStage) : 0,
      client: migrated,
    });
    return this.state;
  }

  refreshDeckLanguages() {
    const { selectedDeckId, items } = this.state;
    const deckLangs = resolveDeckLanguages({
      deckId: selectedDeckId,
      items,
      overrides: PetBattleAPI.getDeckLangOverrides(),
    });
    this.patch({ deckLangs });
  }

  async resolvePendingDeckSetup(mode = 'fresh') {
    const setup = this.state.pendingDeckSetup;
    if (!setup) return;
    const fresh = createDefaultClientState(mode === 'carry' ? setup.otherSpeciesId : 'fire');
    if (mode === 'carry') {
      fresh.coins = Math.max(0, Number(setup.otherCoins) || 0);
      fresh.ownedItems = Array.isArray(setup.otherOwnedItems) ? [...setup.otherOwnedItems] : ['none'];
      fresh.equipped = { ...(setup.otherEquipped || { hat: 'none', aura: 'aura_none', decor: 'decor_none' }) };
      fresh.tutorial = true;
    }
    this.patch({
      pendingDeckSetup: null,
      points: 0,
      exp: 0,
      selectedBiomeIdx: 0,
      client: fresh,
    });
    await this.persistProgress();
  }

  async persistProgress() {
    const { userId, displayName, selectedDeckId, points, exp, client } = this.state;
    if (!userId || !selectedDeckId) return null;
    const evo = getEvolutionInfo(exp, client.speciesId);
    return PetBattleAPI.saveProgress({
      externalUserId: userId,
      displayName,
      deckId: selectedDeckId,
      points: Math.max(0, Math.round(Number(points) || 0)),
      exp: Math.max(0, Math.round(Number(exp) || 0)),
      level: Math.max(1, Math.min(3, Math.round(evo.stage))),
      clientState: serializeSafeClientState(client),
    }).catch(() => null);
  }
}

export const gameStore = new GameStore();
