(function () {
  const { PetBattleAPI, PetSprites, PetStudySession, PetBattleSession } = window;
  const SESSION_KEY = 'pb_player_session_v1';

  function loadStoredSession() {
    try {
      return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
    } catch {
      return null;
    }
  }

  const savedSession = loadStoredSession();

  const state = {
    authMode: 'login',
    userId: savedSession?.userId || '',
    displayName: savedSession?.displayName || '',
    email: savedSession?.email || '',
    speciesId: localStorage.getItem('pb_last_species') || 'fire',
    decks: [], selectedDeckId: '', items: [],
    points: 0, exp: 0, wins: 0, dueCount: 0,
    studyQueue: [], studyIndex: 0, studyStartMs: 0, studyTimerRef: null, studyBusy: false,
    phaserGame: null, arenaScene: null,
    battleQuestions: [], battleIndex: 0, petHp: 4, petMaxHp: 4,
    enemyIdx: 0, enemyHp: 90, enemyMaxHp: 90,
    questionStartMs: 0, questionTimerRef: null, turnBusy: false,
    sessionPoints: 0, sessionExp: 0, sessionCorrect: 0, sessionTotal: 0,
    combo: 0, startStage: 1,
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

  function setAuthMessage(msg, isSuccess) {
    const el = document.getElementById('auth-msg');
    if (!el) return;
    if (!msg) {
      el.classList.add('hidden');
      return;
    }
    el.textContent = msg;
    el.className = isSuccess
      ? 'px-3 py-2 rounded-xl text-xs font-bold bg-emerald-50 border border-emerald-200 text-emerald-800'
      : 'px-3 py-2 rounded-xl text-xs font-bold bg-rose-50 border border-rose-200 text-rose-700';
  }

  function setAuthMode(mode) {
    state.authMode = mode;
    setAuthMessage(null);
    const tabLogin = document.getElementById('tab-auth-login');
    const tabReg = document.getElementById('tab-auth-register');
    const nameWrap = document.getElementById('auth-name-wrap');
    const nameInput = document.getElementById('auth-name');
    const nameLabel = document.getElementById('auth-name-label');
    const passLabel = document.getElementById('auth-pass-label');
    const speciesWrap = document.getElementById('auth-species-wrap');
    const submitBtn = document.getElementById('btn-auth-submit');
    const forgotBtn = document.getElementById('btn-forgot-toggle');

    const activeCls = 'py-2 rounded-lg text-xs font-extrabold transition-colors bg-white text-teal-900 shadow-sm';
    const idleCls = 'py-2 rounded-lg text-xs font-extrabold transition-colors text-slate-600';
    tabLogin.className = mode === 'login' ? activeCls : idleCls;
    tabReg.className = mode === 'register' ? activeCls : idleCls;

    const needName = mode === 'register' || mode === 'reset';
    nameWrap.classList.toggle('hidden', !needName);
    nameInput.required = needName;
    nameLabel.textContent = mode === 'reset' ? 'Nama Lengkap (sesuai saat mendaftar)' : 'Nama Lengkap';
    passLabel.textContent = mode === 'reset' ? 'Kata Sandi Baru (min. 4 karakter)' : 'Kata Sandi';
    speciesWrap.classList.toggle('hidden', mode === 'reset');

    submitBtn.textContent =
      mode === 'login'
        ? 'Masuk & Mulai Bermain'
        : mode === 'register'
          ? 'Daftar & Mulai Petualangan'
          : 'Simpan Kata Sandi Baru';
    forgotBtn.textContent = mode === 'reset' ? 'Kembali ke halaman Masuk' : 'Lupa kata sandi?';
  }

  function renderSpeciesPicker() {
    const hero = document.getElementById('auth-hero-pets');
    const list = Object.values(PetSprites.SPECIES);
    if (hero && !hero.innerHTML) {
      hero.innerHTML = list.map((sp) => `<div>${PetSprites.renderPetSvg(sp.id, 1, 56, 'happy')}</div>`).join('');
    }

    const esc = PetBattleAPI.escapeHtml;
    const speciesGrid = document.getElementById('species-grid');
    speciesGrid.innerHTML = list.map((sp) => {
      const active = sp.id === state.speciesId;
      return `<button type="button" data-sp="${esc(sp.id)}"
        class="p-2.5 rounded-xl border-2 flex flex-col items-center gap-1 transition-transform ${
          active ? 'border-teal-600 bg-teal-50 scale-[1.02]' : 'border-slate-200 bg-white hover:bg-slate-50'
        }">
        <div>${PetSprites.renderPetSvg(sp.id, 1, 64, active ? 'happy' : 'normal')}</div>
        <span class="text-xs font-bold text-slate-800">${esc(sp.name)}</span>
        <span class="text-[11px] text-slate-500">Elemen ${esc(sp.element)}</span>
      </button>`;
    }).join('');

    speciesGrid.querySelectorAll('button[data-sp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.speciesId = btn.getAttribute('data-sp');
        localStorage.setItem('pb_last_species', state.speciesId);
        renderSpeciesPicker();
      });
    });
  }

  async function handleAuthSubmit(e) {
    e.preventDefault();
    setAuthMessage(null);
    setBannerError(null);

    const name = document.getElementById('auth-name').value.trim();
    const email = document.getElementById('auth-email').value.trim().toLowerCase();
    const password = document.getElementById('auth-password').value;
    const btn = document.getElementById('btn-auth-submit');

    btn.disabled = true;
    try {
      let player;
      if (state.authMode === 'register') {
        player = await PetBattleAPI.registerPlayer({ name, email, password });
      } else if (state.authMode === 'reset') {
        player = await PetBattleAPI.resetPlayerPassword({ email, name, newPassword: password });
        setAuthMessage('Kata sandi berhasil diperbarui! Masuk ke permainan...', true);
      } else {
        player = await PetBattleAPI.loginPlayer({ email, password });
      }

      state.userId = player.externalUserId || email;
      state.displayName = player.displayName || name || email;
      state.email = player.email || email;
      localStorage.setItem(
        SESSION_KEY,
        JSON.stringify({ userId: state.userId, displayName: state.displayName, email: state.email }),
      );
      localStorage.setItem('pb_last_species', state.speciesId);
      await enterMainMenu();
    } catch (err) {
      setAuthMessage(err.message || 'Gagal memproses akun siswa.', false);
    } finally {
      btn.disabled = false;
    }
  }

  async function enterMainMenu() {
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
      showScreen('screen-login');
      setBannerError(err.message || 'Server REST API belum dapat dihubungi.');
    }
  }

  async function refreshDeckAndProfile() {
    if (!state.selectedDeckId || !state.userId) return;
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

    document.getElementById('header-user-badge').textContent = state.displayName || 'Belum Masuk';
    document.getElementById('menu-pet-art').innerHTML = PetSprites.renderPetSvg(sp.id, stInfo.stage, 148, 'normal');
    document.getElementById('menu-pet-title').textContent = `${sp.name} — ${stInfo.title}`;
    document.getElementById('menu-exp-label').textContent = `${state.exp} / ${stInfo.nextExp} EXP`;
    document.getElementById('menu-exp-bar').style.width = `${stInfo.progressPct}%`;
    document.getElementById('menu-points').textContent = state.points;
    document.getElementById('menu-wins').textContent = state.wins;
    document.getElementById('menu-due-info').textContent =
      state.dueCount > 0 ? `${state.dueCount} kartu siap diulas hari ini!` : 'Siap latihan kosakata baru!';

    const esc = PetBattleAPI.escapeHtml;
    const deckSel = document.getElementById('menu-deck-select');
    deckSel.innerHTML = state.decks.map((d) => `<option value="${esc(d.id)}">${esc(d.title)}</option>`).join('');
    deckSel.value = state.selectedDeckId;

    const lbEl = document.getElementById('menu-leaderboard');
    lbEl.innerHTML = leaderboard.slice(0, 5).map((row, idx) => `
      <div class="flex items-center justify-between py-1.5 px-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs">
        <span class="font-bold text-slate-700">#${idx + 1} ${esc(row.displayName || row.externalUserId)}</span>
        <span class="font-bold text-teal-700">${Number(row.points) || 0} Poin</span>
      </div>
    `).join('') || '<p class="text-xs text-slate-500">Belum ada skor tercatat.</p>';
  }

  function handleLogout() {
    localStorage.removeItem(SESSION_KEY);
    state.userId = '';
    state.displayName = '';
    state.email = '';
    document.getElementById('header-user-badge').textContent = 'Belum Masuk';
    document.getElementById('auth-password').value = '';
    setAuthMode('login');
    showScreen('screen-login');
  }

  document.addEventListener('DOMContentLoaded', () => {
    const battleCallbacks = { showScreen, setError: setBannerError, refreshDeckAndProfile };
    const studyCallbacks = {
      showScreen,
      setError: setBannerError,
      onFinished: () => PetBattleSession.startSession(state, battleCallbacks),
    };

    renderSpeciesPicker();
    setAuthMode('login');

    document.getElementById('tab-auth-login').addEventListener('click', () => setAuthMode('login'));
    document.getElementById('tab-auth-register').addEventListener('click', () => setAuthMode('register'));
    document.getElementById('btn-forgot-toggle').addEventListener('click', () => {
      setAuthMode(state.authMode === 'reset' ? 'login' : 'reset');
    });
    document.getElementById('btn-toggle-pass').addEventListener('click', (e) => {
      const inp = document.getElementById('auth-password');
      const show = inp.type === 'password';
      inp.type = show ? 'text' : 'password';
      e.currentTarget.textContent = show ? 'Sembunyi' : 'Lihat';
    });
    document.getElementById('form-player-auth').addEventListener('submit', handleAuthSubmit);
    document.getElementById('btn-switch-user').addEventListener('click', handleLogout);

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

    if (state.userId) {
      document.getElementById('auth-email').value = state.email;
      enterMainMenu();
    } else {
      PetBattleAPI.fetchDecks().catch((err) => setBannerError(err.message));
    }
  });
})();
