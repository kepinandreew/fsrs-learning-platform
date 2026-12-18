// Central Reactive Store — Scenes talk to Store; Store talks to PetBattleAPI (Plan §11.2)
import { PetBattleAPI } from './api.js';
import { createDefaultClientState, migrateClientState, serializeSafeClientState } from './save.js';
import { getEvolutionInfo } from '../logic/evolution.js';

const SESSION_KEY = 'pb_player_session_v1';

function readStoredSession() {
  if (typeof localStorage === 'undefined') return null;
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
  } catch {
    return null;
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
      leaderboard: [],
      points: 0,
      exp: 0,
      selectedBiomeIdx: 0,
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
    this.patch({ userId: '', displayName: '', email: '', items: [], dueData: null });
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

  async refreshDeckData() {
    const { selectedDeckId, userId } = this.state;
    if (!selectedDeckId || !userId) return this.state;

    const [items, progData, dueData, leaderboard] = await Promise.all([
      PetBattleAPI.fetchItems(selectedDeckId),
      PetBattleAPI.fetchProgress(userId).catch(() => null),
      PetBattleAPI.fetchDueQueue(userId, selectedDeckId).catch(() => null),
      PetBattleAPI.fetchLeaderboard(selectedDeckId).catch(() => []),
    ]);

    PetBattleAPI.preloadDeckMedia(selectedDeckId);

    const rows = Array.isArray(progData?.progress) ? progData.progress : [];
    const matched = rows.find((r) => (r.deck?.id || r.deckId) === selectedDeckId) || rows[0];
    const points = matched ? Number(matched.points) || 0 : 0;
    const exp = matched ? Number(matched.exp) || 0 : 0;
    const migrated = migrateClientState(matched?.clientState, points);
    const dueCount = Number(dueData?.counts?.totalDue) || 0;

    this.patch({
      items,
      dueData,
      dueCount,
      leaderboard,
      points,
      exp,
      selectedBiomeIdx: Math.min(this.state.selectedBiomeIdx, migrated.unlockedStage),
      client: migrated,
    });
    return this.state;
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
