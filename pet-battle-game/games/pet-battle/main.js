(function () {
  const { PetBattleAPI, PetSprites, PetStudySession, PetBattleSession } = window;

  const PRESET_STUDENTS = Array.from({ length: 10 }, (_, i) => {
    const n = String(i + 1).padStart(2, '0');
    return { id: `siswa_${n}`, label: `Siswa ${n}` };
  });

  const state = {
    userId: localStorage.getItem('pb_last_user') || 'siswa_01',
    displayName: localStorage.getItem('pb_last_name') || 'Siswa 01',
    speciesId: localStorage.getItem('pb_last_species') || 'fire',
    decks: [],
    selectedDeckId: '',
    items: [],
    points: 0,
    exp: 0,
    wins: 0,
    dueCount: 0,
    studyQueue: [],
    studyIndex: 0,
    studyStartMs: 0,
    studyTimerRef: null,
    studyBusy: false,
    phaserGame: null,
    arenaScene: null,
    battleQuestions: [],
    battleIndex: 0,
    petHp: 4,
    petMaxHp: 4,
    enemyIdx: 0,
    enemyHp: 90,
    enemyMaxHp: 90,
    questionStartMs: 0,
    questionTimerRef: null,
    turnBusy: false,
    sessionPoints: 0,
    sessionExp: 0,
    sessionCorrect: 0,
    sessionTotal: 0,
    startStage: 1,
  };

  function showScreen(screenId) {
    ['screen-login', 'screen-menu', 'screen-study', 'screen-battle', 'screen-summary'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.classList.toggle('hidden', id !== screenId);
    });
  }

  function setBannerError(msg) {
    const box = document.getElementById('api-error-banner');
    const txt = document.getElementById('api-error-text');
    if (!box || !txt) return;
    if (msg) {
      txt.textContent = msg;
      box.classList.remove('hidden');
    } else {
      box.classList.add('hidden');
    }
  }

  function renderLoginChoices() {
    const studentGrid = document.getElementById('student-grid');
    studentGrid.innerHTML = PRESET_STUDENTS.map((s) => {
      const active = s.id === state.userId;
      return `<button type="button" data-uid="${s.id}" data-uname="${s.label}"
        class="px-3 py-2 rounded-xl border-2 text-xs font-bold ${
          active ? 'border-blue-600 bg-blue-50 text-blue-800' : 'border-slate-200 bg-white text-slate-700'
        }">${s.label}<div class="text-[10px] font-normal text-slate-400">${s.id}</div></button>`;
    }).join('');

    studentGrid.querySelectorAll('button[data-uid]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.userId = btn.getAttribute('data-uid');
        state.displayName = btn.getAttribute('data-uname');
        document.getElementById('input-student-id').value = state.userId;
        document.getElementById('input-student-name').value = state.displayName;
        renderLoginChoices();
      });
    });

    const speciesGrid = document.getElementById('species-grid');
    speciesGrid.innerHTML = Object.values(PetSprites.SPECIES).map((sp) => {
      const active = sp.id === state.speciesId;
      return `<button type="button" data-sp="${sp.id}"
        class="p-3 rounded-xl border-2 flex flex-col items-center gap-1 ${
          active ? 'border-blue-600 bg-blue-50' : 'border-slate-200 bg-white'
        }">
        <div>${PetSprites.renderPetSvg(sp.id, 1, 72, 'normal')}</div>
        <span class="text-xs font-bold text-slate-800">${sp.name}</span>
        <span class="text-[11px] text-slate-500">Elemen ${sp.element}</span>
      </button>`;
    }).join('');

    speciesGrid.querySelectorAll('button[data-sp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.speciesId = btn.getAttribute('data-sp');
        renderLoginChoices();
      });
    });
  }

  async function enterMainMenu() {
    const customId = document.getElementById('input-student-id').value.trim();
    const customName = document.getElementById('input-student-name').value.trim();
    if (customId) state.userId = customId;
    if (customName) state.displayName = customName;

    localStorage.setItem('pb_last_user', state.userId);
    localStorage.setItem('pb_last_name', state.displayName);
    localStorage.setItem('pb_last_species', state.speciesId);

    setBannerError(null);
    try {
      const cfg = PetBattleAPI.getConfig();
      state.decks = await PetBattleAPI.fetchDecks();
      if (!state.selectedDeckId || !state.decks.some((d) => d.id === state.selectedDeckId)) {
        state.selectedDeckId =
          cfg.defaultDeckId && state.decks.some((d) => d.id === cfg.defaultDeckId)
            ? cfg.defaultDeckId
            : state.decks[0]?.id || '';
      }
      await refreshDeckAndProfile();
      showScreen('screen-menu');
    } catch (err) {
      setBannerError(err.message || 'Server REST API belum dapat dihubungi. Periksa pengaturan URL & X-API-Key.');
    }
  }

  async function refreshDeckAndProfile() {
    if (!state.selectedDeckId) return;
    const [items, progData, dueData, lbRows] = await Promise.all([
      PetBattleAPI.fetchItems(state.selectedDeckId),
      PetBattleAPI.fetchProgress(state.userId).catch(() => null),
      PetBattleAPI.fetchDueQueue(state.userId, state.selectedDeckId).catch(() => null),
      PetBattleAPI.fetchLeaderboard(state.selectedDeckId).catch(() => []),
    ]);

    state.items = items;
    PetBattleAPI.preloadDeckMedia(state.selectedDeckId);

    const rows = Array.isArray(progData?.progress) ? progData.progress : [];
    const matched = rows.find((r) => (r.deck?.id || r.deckId) === state.selectedDeckId) || rows[0];
    state.points = matched ? Number(matched.points) || 0 : 0;
    state.exp = matched ? Number(matched.exp) || 0 : 0;
    state.wins = matched ? Number(matched.clientState?.wins) || 0 : 0;
    if (matched?.clientState?.speciesId && PetSprites.SPECIES[matched.clientState.speciesId]) {
      state.speciesId = matched.clientState.speciesId;
    }
    state.dueCount = Number(dueData?.counts?.totalDue) || 0;
    renderMenuUI(lbRows);
  }

  function renderMenuUI(leaderboard) {
    const sp = PetSprites.SPECIES[state.speciesId] || PetSprites.SPECIES.fire;
    const stInfo = PetSprites.getEvolutionStage(state.exp);

    document.getElementById('header-user-badge').textContent = `${state.displayName} (${state.userId})`;
    document.getElementById('menu-pet-art').innerHTML = PetSprites.renderPetSvg(sp.id, stInfo.stage, 148, 'normal');
    document.getElementById('menu-pet-title').textContent = `${sp.name} — ${stInfo.title}`;
    document.getElementById('menu-exp-label').textContent = `${state.exp} / ${stInfo.nextExp} EXP`;
    document.getElementById('menu-exp-bar').style.width = `${stInfo.progressPct}%`;
    document.getElementById('menu-points').textContent = state.points;
    document.getElementById('menu-wins').textContent = state.wins;
    document.getElementById('menu-due-info').textContent =
      state.dueCount > 0 ? `${state.dueCount} kartu terjadwal review sekarang` : 'Siap latihan kosakata baru';

    const esc = PetBattleAPI.escapeHtml;
    const deckSel = document.getElementById('menu-deck-select');
    deckSel.innerHTML = state.decks.map((d) => `<option value="${esc(d.id)}">${esc(d.title)}</option>`).join('');
    deckSel.value = state.selectedDeckId;

    const lbEl = document.getElementById('menu-leaderboard');
    lbEl.innerHTML = leaderboard.slice(0, 5).map((row, idx) => `
      <div class="flex items-center justify-between py-1.5 px-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs">
        <span class="font-bold text-slate-700">#${idx + 1} ${esc(row.displayName || row.externalUserId)}</span>
        <span class="font-bold text-blue-700">${Number(row.points) || 0} Poin</span>
      </div>
    `).join('') || '<p class="text-xs text-slate-500">Belum ada data peringkat.</p>';
  }

  document.addEventListener('DOMContentLoaded', () => {
    const battleCallbacks = { showScreen, setError: setBannerError, refreshDeckAndProfile };
    const studyCallbacks = {
      showScreen,
      setError: setBannerError,
      onFinished: () => PetBattleSession.startSession(state, battleCallbacks),
    };

    document.getElementById('input-student-id').value = state.userId;
    document.getElementById('input-student-name').value = state.displayName;
    renderLoginChoices();

    document.getElementById('btn-enter-game').addEventListener('click', enterMainMenu);
    document.getElementById('btn-switch-user').addEventListener('click', () => showScreen('screen-login'));
    document.getElementById('menu-deck-select').addEventListener('change', async (e) => {
      state.selectedDeckId = e.target.value;
      await refreshDeckAndProfile();
    });
    document.getElementById('btn-start-study').addEventListener('click', () => PetStudySession.startSession(state, studyCallbacks));
    document.getElementById('btn-start-battle').addEventListener('click', () => PetBattleSession.startSession(state, battleCallbacks));
    document.getElementById('btn-study-back-menu').addEventListener('click', async () => {
      clearInterval(state.studyTimerRef);
      await refreshDeckAndProfile();
      showScreen('screen-menu');
    });
    document.getElementById('btn-speak-word').addEventListener('click', () => {
      const card = state.studyQueue[state.studyIndex];
      if (card) PetSprites.speakWord(card.front, card.audioUrl);
    });
    document.getElementById('btn-reveal-card').addEventListener('click', () => {
      PetSprites.SoundFX.flip();
      document.getElementById('study-back-box').classList.remove('hidden');
      document.getElementById('btn-reveal-card').classList.add('hidden');
      document.getElementById('study-rating-row').classList.remove('hidden');
    });
    document.querySelectorAll('button[data-rate]').forEach((btn) => {
      btn.addEventListener('click', () => PetStudySession.rateCard(state, btn.getAttribute('data-rate'), studyCallbacks));
    });
    document.getElementById('btn-battle-quit').addEventListener('click', async () => {
      clearInterval(state.questionTimerRef);
      await refreshDeckAndProfile();
      showScreen('screen-menu');
    });
    document.getElementById('btn-sum-menu').addEventListener('click', async () => {
      await refreshDeckAndProfile();
      showScreen('screen-menu');
    });
    const openSettings = () => {
      const cfg = PetBattleAPI.getConfig();
      document.getElementById('cfg-base-url').value = cfg.baseUrl;
      document.getElementById('cfg-api-key').value = cfg.apiKey;
      document.getElementById('modal-settings').classList.remove('hidden');
    };
    document.getElementById('btn-open-settings').addEventListener('click', openSettings);
    const bannerBtn = document.getElementById('btn-banner-settings');
    if (bannerBtn) bannerBtn.addEventListener('click', openSettings);
    PetBattleAPI.fetchDecks().catch((err) => setBannerError(err.message));
    document.getElementById('btn-close-settings').addEventListener('click', () => {
      document.getElementById('modal-settings').classList.add('hidden');
    });
    document.getElementById('btn-save-settings').addEventListener('click', () => {
      PetBattleAPI.saveConfig({
        baseUrl: document.getElementById('cfg-base-url').value,
        apiKey: document.getElementById('cfg-api-key').value,
      });
      document.getElementById('modal-settings').classList.add('hidden');
      setBannerError(null);
    });
  });
})();
