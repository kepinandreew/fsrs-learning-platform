(function () {
  const { ChefAPI, ChefSprites, ChefStudySession, ChefRecipeSession } = window;
  const SESSION_KEY = 'bc_player_session_v1';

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
    selectedRecipeId: ChefSprites.RECIPES[0].id,
    decks: [],
    selectedDeckId: '',
    items: [],
    points: 0,
    exp: 0,
    dueCount: 0,
    studyQueue: [],
    studyIndex: 0,
    studyStartMs: 0,
    studyBusy: false,
    phaserGame: null,
    kitchenScene: null,
    recipeSteps: [],
    stepIndex: 0,
    stepStartMs: 0,
    stepBusy: false,
    sessionScore: 0,
    sessionCorrect: 0,
    sessionTotal: 0,
    combo: 0,
    elapsedTimerRef: null,
    sessionStartMs: 0,
  };

  function showScreen(id) {
    ['screen-login', 'screen-menu', 'screen-study', 'screen-kitchen', 'screen-summary'].forEach((s) => {
      const el = document.getElementById(s);
      if (el) el.classList.toggle('hidden', s !== id);
    });
  }

  function setError(msg) {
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
    const submitBtn = document.getElementById('btn-auth-submit');
    const forgotBtn = document.getElementById('btn-forgot-toggle');

    const activeCls = 'py-2 rounded-lg text-xs font-extrabold transition-colors bg-white text-orange-950 shadow-sm';
    const idleCls = 'py-2 rounded-lg text-xs font-extrabold transition-colors text-slate-600';
    tabLogin.className = mode === 'login' ? activeCls : idleCls;
    tabReg.className = mode === 'register' ? activeCls : idleCls;

    const needName = mode === 'register' || mode === 'reset';
    nameWrap.classList.toggle('hidden', !needName);
    nameInput.required = needName;
    nameLabel.textContent = mode === 'reset' ? 'Nama Lengkap (sesuai saat mendaftar)' : 'Nama Lengkap';
    passLabel.textContent = mode === 'reset' ? 'Kata Sandi Baru (min. 4 karakter)' : 'Kata Sandi';

    submitBtn.textContent =
      mode === 'login'
        ? 'Masuk ke Dapur'
        : mode === 'register'
          ? 'Daftar & Mulai Memasak'
          : 'Simpan Kata Sandi Baru';
    forgotBtn.textContent = mode === 'reset' ? 'Kembali ke halaman Masuk' : 'Lupa kata sandi?';
  }

  function renderAuthHero() {
    const hero = document.getElementById('auth-hero-chef');
    if (!hero) return;
    const cakes = ChefSprites.RECIPES.slice(0, 2)
      .map((r) => `<div>${ChefSprites.renderCakeSvg(r.id, 46)}</div>`)
      .join('');
    hero.innerHTML = `<div>${ChefSprites.renderChefSvg('happy', 64)}</div>${cakes}`;
  }

  async function handleAuthSubmit(e) {
    e.preventDefault();
    setAuthMessage(null);
    setError(null);

    const name = document.getElementById('auth-name').value.trim();
    const email = document.getElementById('auth-email').value.trim().toLowerCase();
    const password = document.getElementById('auth-password').value;
    const btn = document.getElementById('btn-auth-submit');

    btn.disabled = true;
    try {
      let player;
      if (state.authMode === 'register') {
        player = await ChefAPI.registerPlayer({ name, email, password });
      } else if (state.authMode === 'reset') {
        player = await ChefAPI.resetPlayerPassword({ email, name, newPassword: password });
        setAuthMessage('Kata sandi berhasil diperbarui! Membuka dapur...', true);
      } else {
        player = await ChefAPI.loginPlayer({ email, password });
      }

      state.userId = player.externalUserId || email;
      state.displayName = player.displayName || name || email;
      state.email = player.email || email;
      localStorage.setItem(
        SESSION_KEY,
        JSON.stringify({ userId: state.userId, displayName: state.displayName, email: state.email }),
      );
      await enterKitchenMenu();
    } catch (err) {
      setAuthMessage(err.message || 'Gagal memproses akun siswa.', false);
    } finally {
      btn.disabled = false;
    }
  }

  async function enterKitchenMenu() {
    setError(null);
    try {
      const cfg = ChefAPI.getConfig();
      state.decks = await ChefAPI.fetchDecks();
      if (!state.selectedDeckId || !state.decks.some((d) => d.id === state.selectedDeckId)) {
        state.selectedDeckId =
          state.decks.find((d) => d.id === cfg.defaultDeckId)?.id || state.decks[0]?.id || '';
      }
      await refreshDeckData();
      showScreen('screen-menu');
    } catch (err) {
      showScreen('screen-login');
      setError(err.message || 'Server REST API belum dapat dihubungi.');
    }
  }

  async function refreshDeckData() {
    if (!state.selectedDeckId || !state.userId) return;
    const [items, prog, due] = await Promise.all([
      ChefAPI.fetchItems(state.selectedDeckId),
      ChefAPI.fetchProgress(state.userId).catch(() => null),
      ChefAPI.fetchDueQueue(state.userId, state.selectedDeckId).catch(() => null),
    ]);

    state.items = items;
    ChefAPI.preloadDeckMedia(state.selectedDeckId);

    const rows = Array.isArray(prog?.progress) ? prog.progress : [];
    const matched = rows.find((r) => (r.deck?.id || r.deckId) === state.selectedDeckId) || rows[0];
    state.points = matched ? Number(matched.points) || 0 : 0;
    state.exp = matched ? Number(matched.exp) || 0 : 0;
    state.dueCount = Number(due?.counts?.totalDue) || 0;
    renderMenuScreen();
  }

  function renderMenuScreen() {
    document.getElementById('header-user-badge').textContent = state.displayName || 'Belum Masuk';
    document.getElementById('menu-chef-art').innerHTML = ChefSprites.renderChefSvg('happy', 132);
    document.getElementById('menu-points').textContent = `${state.points} pts`;
    document.getElementById('menu-exp').textContent = `${state.exp} EXP`;
    document.getElementById('menu-due-note').textContent =
      state.dueCount > 0 ? `${state.dueCount} bahan perlu diulas hari ini!` : 'Siap menghafal kosakata bahan kue!';

    const esc = ChefAPI.escapeHtml;
    const deckSel = document.getElementById('menu-deck-select');
    deckSel.innerHTML = state.decks.map((d) => `<option value="${esc(d.id)}">${esc(d.title)}</option>`).join('');
    deckSel.value = state.selectedDeckId;

    const recipeList = document.getElementById('recipe-grid');
    recipeList.innerHTML = ChefSprites.RECIPES.map((r) => {
      const active = r.id === state.selectedRecipeId;
      return `<button type="button" data-rid="${esc(r.id)}"
        class="p-3 rounded-xl border-2 text-left flex items-center gap-3 transition-transform ${
          active ? 'border-orange-600 bg-orange-50 scale-[1.01]' : 'border-slate-200 bg-white hover:bg-orange-50/40'
        }">
        <div>${ChefSprites.renderCakeSvg(r.id, 52)}</div>
        <div class="min-w-0">
          <div class="flex items-center gap-1.5">
            <span class="text-xs font-extrabold text-slate-900 truncate">${esc(r.title)}</span>
            <span class="px-1.5 py-0.5 rounded bg-orange-100 text-orange-800 text-[10px] font-bold shrink-0">${r.ingredients.length} Bahan</span>
          </div>
          <div class="text-[11px] text-slate-500 truncate">${esc(r.ingredients.join(', '))}</div>
        </div>
      </button>`;
    }).join('');

    recipeList.querySelectorAll('button[data-rid]').forEach((b) => {
      b.addEventListener('click', () => {
        state.selectedRecipeId = b.getAttribute('data-rid');
        renderMenuScreen();
      });
    });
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
    const recipeCallbacks = { showScreen, setError, refreshDeckData };
    const studyCallbacks = {
      showScreen,
      setError,
      onFinished: () => ChefRecipeSession.startSession(state, recipeCallbacks),
    };

    renderAuthHero();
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
      await refreshDeckData();
    });
    document.getElementById('btn-start-study').addEventListener('click', () => ChefStudySession.startSession(state, studyCallbacks));
    document.getElementById('btn-start-cooking').addEventListener('click', () => ChefRecipeSession.startSession(state, recipeCallbacks));
    document.getElementById('btn-study-back').addEventListener('click', async () => {
      await refreshDeckData();
      showScreen('screen-menu');
    });
    document.getElementById('btn-study-speak').addEventListener('click', () => {
      const c = state.studyQueue[state.studyIndex];
      if (c) ChefSprites.speakWord(c.front, c.audioUrl);
    });
    document.getElementById('btn-study-reveal').addEventListener('click', () => {
      ChefSprites.SoundFX.pop();
      document.getElementById('study-back-wrap').classList.remove('hidden');
      document.getElementById('btn-study-reveal').classList.add('hidden');
      document.getElementById('study-rate-row').classList.remove('hidden');
    });
    document.querySelectorAll('button[data-rate]').forEach((b) => {
      b.addEventListener('click', () => ChefStudySession.rateCard(state, b.getAttribute('data-rate'), studyCallbacks));
    });
    document.getElementById('btn-kitchen-back').addEventListener('click', async () => {
      clearInterval(state.elapsedTimerRef);
      await refreshDeckData();
      showScreen('screen-menu');
    });
    document.getElementById('btn-sum-menu').addEventListener('click', async () => {
      await refreshDeckData();
      showScreen('screen-menu');
    });

    const openSettings = () => {
      const cfg = ChefAPI.getConfig();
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
      ChefAPI.saveConfig({
        baseUrl: document.getElementById('cfg-base-url').value,
        apiKey: document.getElementById('cfg-api-key').value,
      });
      document.getElementById('modal-settings').classList.add('hidden');
      setError(null);
    });

    if (state.userId) {
      document.getElementById('auth-email').value = state.email;
      enterKitchenMenu();
    } else {
      ChefAPI.fetchDecks().catch((err) => setError(err.message));
    }
  });
})();
