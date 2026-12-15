(function () {
  const { ChefAPI, ChefSprites, ChefStudySession, ChefRecipeSession } = window;

  const PRESET_STUDENTS = Array.from({ length: 10 }, (_, i) => {
    const n = String(i + 1).padStart(2, '0');
    return { id: `siswa_${n}`, label: `Siswa ${n}` };
  });

  const state = {
    userId: localStorage.getItem('bc_last_user') || 'siswa_01',
    displayName: localStorage.getItem('bc_last_name') || 'Siswa 01',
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

  function renderLoginStudents() {
    const grid = document.getElementById('student-grid');
    grid.innerHTML = PRESET_STUDENTS.map((s) => {
      const active = s.id === state.userId;
      return `<button type="button" data-uid="${s.id}" data-uname="${s.label}"
        class="px-3 py-2 rounded-xl border-2 text-xs font-bold ${
          active ? 'border-orange-600 bg-orange-50 text-orange-950' : 'border-slate-200 bg-white text-slate-700'
        }">${s.label}<div class="text-[10px] font-normal text-slate-400">${s.id}</div></button>`;
    }).join('');

    grid.querySelectorAll('button[data-uid]').forEach((b) => {
      b.addEventListener('click', () => {
        state.userId = b.getAttribute('data-uid');
        state.displayName = b.getAttribute('data-uname');
        document.getElementById('input-student-id').value = state.userId;
        document.getElementById('input-student-name').value = state.displayName;
        renderLoginStudents();
      });
    });
  }

  async function enterKitchenMenu() {
    const uid = document.getElementById('input-student-id').value.trim();
    const uname = document.getElementById('input-student-name').value.trim();
    if (uid) state.userId = uid;
    if (uname) state.displayName = uname;

    localStorage.setItem('bc_last_user', state.userId);
    localStorage.setItem('bc_last_name', state.displayName);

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
      setError(err.message || 'Server REST API belum dapat dihubungi.');
    }
  }

  async function refreshDeckData() {
    if (!state.selectedDeckId) return;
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
    document.getElementById('header-user-badge').textContent = `${state.displayName} (${state.userId})`;
    document.getElementById('menu-chef-art').innerHTML = ChefSprites.renderChefSvg('happy', 132);
    document.getElementById('menu-points').textContent = `${state.points} pts`;
    document.getElementById('menu-exp').textContent = `${state.exp} EXP`;
    document.getElementById('menu-due-note').textContent =
      state.dueCount > 0 ? `${state.dueCount} bahan perlu diulas hari ini` : 'Siap menghafal kosakata bahan kue';

    const esc = ChefAPI.escapeHtml;
    const deckSel = document.getElementById('menu-deck-select');
    deckSel.innerHTML = state.decks.map((d) => `<option value="${esc(d.id)}">${esc(d.title)}</option>`).join('');
    deckSel.value = state.selectedDeckId;

    const recipeList = document.getElementById('recipe-grid');
    recipeList.innerHTML = ChefSprites.RECIPES.map((r) => {
      const active = r.id === state.selectedRecipeId;
      return `<button type="button" data-rid="${esc(r.id)}"
        class="p-3 rounded-xl border-2 text-left flex items-center gap-3 ${
          active ? 'border-orange-600 bg-orange-50' : 'border-slate-200 bg-white'
        }">
        <div>${ChefSprites.renderCakeSvg(r.id, 52)}</div>
        <div>
          <div class="text-xs font-extrabold text-slate-900">${esc(r.title)}</div>
          <div class="text-[11px] text-slate-500">${esc(r.ingredients.join(', '))}</div>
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

  document.addEventListener('DOMContentLoaded', () => {
    const recipeCallbacks = { showScreen, setError, refreshDeckData };
    const studyCallbacks = {
      showScreen,
      setError,
      onFinished: () => ChefRecipeSession.startSession(state, recipeCallbacks),
    };

    document.getElementById('input-student-id').value = state.userId;
    document.getElementById('input-student-name').value = state.displayName;
    renderLoginStudents();

    document.getElementById('btn-enter-kitchen').addEventListener('click', enterKitchenMenu);
    document.getElementById('btn-switch-user').addEventListener('click', () => showScreen('screen-login'));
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
    ChefAPI.fetchDecks().catch((err) => setError(err.message));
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
  });
})();
