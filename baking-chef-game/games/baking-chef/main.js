(function () {
  const { ChefAPI, ChefSprites, ChefCatalog, ChefAudio, ChefStudySession, ChefRecipeSession } = window;
  const SESSION_KEY = 'bc_player_session_v1';
  const CLIENT_STATE_KEY_PREFIX = 'bc_client_state_v2_';

  function loadStoredSession() {
    try {
      return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
    } catch {
      return null;
    }
  }

  function loadLocalClientState(userId) {
    if (!userId) return null;
    try {
      return JSON.parse(localStorage.getItem(`${CLIENT_STATE_KEY_PREFIX}${userId}`) || 'null');
    } catch {
      return null;
    }
  }

  function saveLocalClientState(userId, cs) {
    if (!userId || !cs) return;
    try {
      localStorage.setItem(`${CLIENT_STATE_KEY_PREFIX}${userId}`, JSON.stringify(cs));
    } catch {}
  }

  const savedSession = loadStoredSession();

  const state = {
    authMode: 'login',
    userId: savedSession?.userId || '',
    displayName: savedSession?.displayName || '',
    email: savedSession?.email || '',
    selectedRecipeId: ChefCatalog.RECIPES[0].id,
    decks: [],
    selectedDeckId: '',
    items: [],
    points: 0,
    exp: 0,
    dueCount: 0,
    clientState: ChefCatalog.normalizeClientState(null, ChefCatalog.RECIPES[0].id),
    studyQueue: [],
    studyIndex: 0,
    studyStartMs: 0,
    studyBusy: false,
    studyReviewedCount: 0,
    studyCoinsEarned: 0,
    studyBoostEarned: 0,
    hubGame: null,
    hubScene: null,
    phaserGame: null,
    kitchenScene: null,
    recipeSteps: [],
    stepIndex: 0,
    stepStartMs: 0,
    stepBusy: false,
    boostUsedInStep: false,
    sessionScore: 0,
    sessionCorrect: 0,
    sessionTotal: 0,
    combo: 0,
    maxCombo: 0,
    elapsedTimerRef: null,
    sessionStartMs: 0,
    shopBusy: false,
  };

  function showScreen(id) {
    ['screen-login', 'screen-menu', 'screen-study', 'screen-kitchen', 'screen-summary'].forEach((s) => {
      const el = document.getElementById(s);
      if (el) el.classList.toggle('hidden', s !== id);
    });
    const hudStats = document.getElementById('hud-stats-row');
    if (hudStats) hudStats.classList.toggle('hidden', id === 'screen-login' || !state.userId);
    if (id === 'screen-menu') {
      ensureHubPhaser();
      setTimeout(() => syncHubScene(), 70);
    }
  }

  function applyThemeVariables() {
    const theme = ChefCatalog.getThemeById(state.clientState.equippedTheme);
    const root = document.documentElement;
    root.style.setProperty('--bc-awning-a', theme.awningA);
    root.style.setProperty('--bc-awning-b', theme.awningB);
  }

  function syncHud() {
    applyThemeVariables();
    saveLocalClientState(state.userId, state.clientState);
    const userBadge = document.getElementById('header-user-badge');
    if (userBadge) userBadge.textContent = state.displayName || 'Belum Masuk';
    const coinsEl = document.getElementById('hud-coins');
    if (coinsEl) coinsEl.textContent = `🪙 ${state.clientState.coins}`;
    const boostEl = document.getElementById('hud-boost');
    if (boostEl) boostEl.textContent = `✨ ${state.clientState.flavorBoost}%`;
    const bgmBtn = document.getElementById('btn-toggle-bgm');
    if (bgmBtn) bgmBtn.textContent = ChefAudio.isMuted() ? '🔇 OFF' : '🎵 ON';
  }

  function ensureHubPhaser() {
    if (state.hubGame) {
      setTimeout(() => state.hubGame.scale.refresh(), 50);
      return;
    }
    const host = document.getElementById('phaser-hub-canvas');
    if (!host) return;
    const rect = host.getBoundingClientRect();
    window.onBakeryHubReady = (scene) => {
      state.hubScene = scene;
      syncHubScene();
    };
    state.hubGame = new Phaser.Game({
      type: Phaser.AUTO,
      parent: 'phaser-hub-canvas',
      width: Math.max(300, Math.round(rect.width) || 680),
      height: Math.max(220, Math.round(rect.height) || 280),
      backgroundColor: '#fff3e6',
      scale: { mode: Phaser.Scale.RESIZE, autoCenter: Phaser.Scale.NO_CENTER },
      scene: [window.BakeryHubScene],
    });
  }

  function syncHubScene() {
    if (!state.hubScene) return;
    const recipe = ChefCatalog.getRecipeById(state.selectedRecipeId);
    const customer = ChefCatalog.CUSTOMERS[recipe.customerId] || ChefCatalog.CUSTOMERS.bear;
    state.hubScene.setHubState({
      recipeId: recipe.id,
      customerId: customer.id,
      customerName: customer.name,
      orderQuote: recipe.orderQuote,
      hatId: state.clientState.equippedHat,
      themeId: state.clientState.equippedTheme,
      bakedCounts: state.clientState.bakedCounts,
      recipeStars: state.clientState.recipeStars,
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

    const activeCls = 'py-2 rounded-xl text-xs font-extrabold transition-colors bg-white text-[#c93664] shadow-sm';
    const idleCls = 'py-2 rounded-xl text-xs font-extrabold transition-colors text-slate-600';
    tabLogin.className = mode === 'login' ? activeCls : idleCls;
    tabReg.className = mode === 'register' ? activeCls : idleCls;

    const needName = mode === 'register' || mode === 'reset';
    nameWrap.classList.toggle('hidden', !needName);
    nameInput.required = needName;
    nameLabel.textContent = mode === 'reset' ? 'Nama Lengkap (sesuai saat mendaftar)' : 'Nama Koki Cilik';
    passLabel.textContent = mode === 'reset' ? 'Kata Sandi Baru (min. 4 karakter)' : 'Kata Sandi';

    submitBtn.textContent =
      mode === 'login'
        ? 'Masuk ke Toko Kue!'
        : mode === 'register'
          ? 'Daftar & Buka Toko Kue!'
          : 'Simpan Kata Sandi Baru';
    forgotBtn.textContent = mode === 'reset' ? 'Kembali ke halaman Masuk' : 'Lupa kata sandi?';
  }

  function renderAuthHero() {
    const hero = document.getElementById('auth-hero-art');
    if (!hero) return;
    const cakes = ['cupcake', 'shortcake', 'choco']
      .map((id) => ChefSprites.renderCakeHtml(id, 54))
      .join('');
    hero.innerHTML = `${ChefSprites.renderChefHtml('happy', 76, 'none')}${cakes}`;
  }

  async function handleAuthSubmit(e) {
    e.preventDefault();
    ChefAudio.startBgm();
    ChefAudio.SFX.click();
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
        setAuthMessage('Kata sandi berhasil diperbarui! Membuka toko kue...', true);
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

    const remoteCs = matched?.clientState || null;
    const localCs = loadLocalClientState(state.userId);
    const mergedRaw = remoteCs && Object.keys(remoteCs).length > 2 ? remoteCs : (localCs || remoteCs);
    state.clientState = ChefCatalog.normalizeClientState(mergedRaw, state.selectedRecipeId);
    if (state.clientState.lastRecipe) state.selectedRecipeId = state.clientState.lastRecipe;

    syncHud();
    renderMenuScreen();
    syncHubScene();
  }

  function renderMenuScreen() {
    const rank = ChefCatalog.getRankForExp(state.exp);
    const activeRecipe = ChefCatalog.getRecipeById(state.selectedRecipeId);
    const activeCust = ChefCatalog.CUSTOMERS[activeRecipe.customerId] || ChefCatalog.CUSTOMERS.bear;

    document.getElementById('menu-chef-title').textContent =
      `${state.displayName || 'Koki Cilik'} — Lv.${rank.level} ${rank.title}`;
    document.getElementById('menu-order-note').textContent =
      `Pesanan ${activeCust.name}: ${activeRecipe.title} (+🪙${activeRecipe.coinReward})`;
    document.getElementById('menu-points').textContent = `${state.points} pts`;

    document.getElementById('menu-exp-label').textContent =
      rank.nextExp > rank.currentExp ? `${rank.currentExp} / ${rank.nextExp} EXP` : `${rank.currentExp} EXP (MAX)`;
    document.getElementById('menu-exp-bar').style.width = `${rank.pct}%`;

    const boost = state.clientState.flavorBoost || 0;
    document.getElementById('menu-boost-label').textContent = `${boost}%`;
    document.getElementById('menu-boost-bar').style.width = `${Math.max(4, boost)}%`;

    document.getElementById('menu-due-note').textContent =
      state.dueCount > 0 ? `🔥 ${state.dueCount} bahan perlu diulas hari ini!` : '✨ Semua bahan siap diracik!';

    const esc = ChefAPI.escapeHtml;
    const deckSel = document.getElementById('menu-deck-select');
    deckSel.innerHTML = state.decks.map((d) => `<option value="${esc(d.id)}">${esc(d.title)}</option>`).join('');
    deckSel.value = state.selectedDeckId;

    const recipeList = document.getElementById('recipe-grid');
    recipeList.innerHTML = ChefCatalog.RECIPES.map((r) => {
      const active = r.id === state.selectedRecipeId;
      const stars = state.clientState.recipeStars[r.id] || 0;
      const baked = state.clientState.bakedCounts[r.id] || 0;
      const starStr = [1, 2, 3].map((i) => (i <= stars ? '⭐' : '☆')).join('');
      return `<button type="button" data-rid="${esc(r.id)}" class="recipe-tile p-3 text-left flex items-center gap-3 ${active ? 'is-selected' : ''}">
        ${ChefSprites.renderCakeHtml(r.id, 56)}
        <div class="min-w-0 flex-1">
          <div class="flex items-center justify-between gap-1">
            <span class="font-display text-sm font-bold text-[#4a2511] truncate">${esc(r.shortTitle)}</span>
            <span class="text-[11px] shrink-0">${starStr}</span>
          </div>
          <div class="text-[11px] font-bold text-slate-500 truncate">${esc(r.ingredients.join(' • '))}</div>
          <div class="flex items-center gap-1.5 mt-1">
            <span class="px-1.5 py-0.5 rounded-md bg-[#fef3c7] text-[#92400e] text-[10px] font-extrabold">+🪙${r.coinReward}</span>
            ${baked > 0 ? `<span class="px-1.5 py-0.5 rounded-md bg-[#d1fae5] text-[#065f46] text-[10px] font-extrabold">Dimasak ${baked}x</span>` : ''}
          </div>
        </div>
      </button>`;
    }).join('');

    recipeList.querySelectorAll('button[data-rid]').forEach((b) => {
      b.addEventListener('click', () => {
        ChefAudio.SFX.click();
        state.selectedRecipeId = b.getAttribute('data-rid');
        state.clientState.lastRecipe = state.selectedRecipeId;
        renderMenuScreen();
        syncHubScene();
      });
    });
  }

  function renderShopModal() {
    document.getElementById('shop-coin-balance').textContent = `🪙 ${state.clientState.coins}`;
    const esc = ChefAPI.escapeHtml;

    const hatsWrap = document.getElementById('shop-hats-grid');
    hatsWrap.innerHTML = ChefCatalog.SHOP_HATS.map((hat) => {
      const owned = state.clientState.ownedHats.includes(hat.id);
      const equipped = state.clientState.equippedHat === hat.id;
      const canBuy = state.clientState.coins >= hat.price;
      const btnText = equipped ? '✓ Dipakai' : owned ? 'Pakai' : `Beli 🪙${hat.price}`;
      const btnCls = equipped
        ? 'btn-mint px-3 py-1.5 text-xs'
        : owned
          ? 'btn-outline px-3 py-1.5 text-xs'
          : 'btn-warm px-3 py-1.5 text-xs';
      return `<div class="p-3 rounded-2xl border-2 ${equipped ? 'border-[#10b981] bg-emerald-50/50' : 'border-[#f3d5c6] bg-white'} flex items-center justify-between gap-2">
        <div class="flex items-center gap-2.5 min-w-0">
          <div class="w-10 h-10 rounded-xl bg-[#fff1f5] border border-[#f9c6d7] grid place-items-center text-xl shrink-0">${hat.badge}</div>
          <div class="min-w-0">
            <div class="text-xs font-extrabold text-[#4a2511] truncate">${esc(hat.name)}</div>
            <div class="text-[11px] text-slate-500 leading-tight">${esc(hat.desc)}</div>
          </div>
        </div>
        <button type="button" data-shop-hat="${esc(hat.id)}" class="${btnCls} shrink-0" ${equipped || (!owned && !canBuy) ? 'disabled' : ''}>${btnText}</button>
      </div>`;
    }).join('');

    const themesWrap = document.getElementById('shop-themes-grid');
    themesWrap.innerHTML = ChefCatalog.SHOP_THEMES.map((theme) => {
      const owned = state.clientState.ownedThemes.includes(theme.id);
      const equipped = state.clientState.equippedTheme === theme.id;
      const canBuy = state.clientState.coins >= theme.price;
      const btnText = equipped ? '✓ Dipakai' : owned ? 'Pasang' : `Beli 🪙${theme.price}`;
      const btnCls = equipped
        ? 'btn-mint px-3 py-1.5 text-xs'
        : owned
          ? 'btn-outline px-3 py-1.5 text-xs'
          : 'btn-warm px-3 py-1.5 text-xs';
      return `<div class="p-3 rounded-2xl border-2 ${equipped ? 'border-[#10b981] bg-emerald-50/50' : 'border-[#f3d5c6] bg-white'} flex items-center justify-between gap-2">
        <div class="flex items-center gap-2.5 min-w-0">
          <div class="w-10 h-10 rounded-xl border-2 border-white shadow shrink-0" style="background:${theme.swatch};"></div>
          <div class="min-w-0">
            <div class="text-xs font-extrabold text-[#4a2511] truncate">${esc(theme.name)}</div>
            <div class="text-[11px] text-slate-500 leading-tight">${esc(theme.desc)}</div>
          </div>
        </div>
        <button type="button" data-shop-theme="${esc(theme.id)}" class="${btnCls} shrink-0" ${equipped || (!owned && !canBuy) ? 'disabled' : ''}>${btnText}</button>
      </div>`;
    }).join('');

    hatsWrap.querySelectorAll('button[data-shop-hat]').forEach((b) => {
      b.addEventListener('click', () => handleShopAction('hat', b.getAttribute('data-shop-hat')));
    });
    themesWrap.querySelectorAll('button[data-shop-theme]').forEach((b) => {
      b.addEventListener('click', () => handleShopAction('theme', b.getAttribute('data-shop-theme')));
    });
  }

  async function handleShopAction(kind, id) {
    if (state.shopBusy) return;
    state.shopBusy = true;
    try {
      if (kind === 'hat') {
        const hat = ChefCatalog.getHatById(id);
        if (!state.clientState.ownedHats.includes(hat.id)) {
          if (state.clientState.coins < hat.price) return;
          state.clientState.coins -= hat.price;
          state.clientState.ownedHats.push(hat.id);
          ChefAudio.SFX.coin();
        } else {
          ChefAudio.SFX.pop();
        }
        state.clientState.equippedHat = hat.id;
      } else {
        const theme = ChefCatalog.getThemeById(id);
        if (!state.clientState.ownedThemes.includes(theme.id)) {
          if (state.clientState.coins < theme.price) return;
          state.clientState.coins -= theme.price;
          state.clientState.ownedThemes.push(theme.id);
          ChefAudio.SFX.coin();
        } else {
          ChefAudio.SFX.pop();
        }
        state.clientState.equippedTheme = theme.id;
      }

      syncHud();
      syncHubScene();
      renderShopModal();

      const rank = ChefCatalog.getRankForExp(state.exp);
      await ChefAPI.saveProgress({
        externalUserId: state.userId,
        displayName: state.displayName,
        deckId: state.selectedDeckId,
        points: state.points,
        exp: state.exp,
        level: rank.level,
        clientState: state.clientState,
      }).catch(() => null);
    } finally {
      state.shopBusy = false;
    }
  }

  async function openLeaderboardModal() {
    ChefAudio.SFX.click();
    const modal = document.getElementById('modal-leaderboard');
    const listEl = document.getElementById('leaderboard-list');
    const titleEl = document.getElementById('leaderboard-deck-name');
    const curDeck = state.decks.find((d) => d.id === state.selectedDeckId);
    titleEl.textContent = curDeck ? `Topik: ${curDeck.title}` : 'Papan Peringkat Global';
    listEl.innerHTML = '<p class="text-xs font-bold text-slate-500 text-center py-4">Memuat daftar koki terbaik...</p>';
    modal.classList.remove('hidden');

    try {
      const rows = await ChefAPI.fetchLeaderboard(state.selectedDeckId);
      if (!rows.length) {
        listEl.innerHTML = '<p class="text-xs font-bold text-slate-500 text-center py-4">Belum ada koki di papan peringkat. Ayo jadi yang pertama!</p>';
        return;
      }
      const esc = ChefAPI.escapeHtml;
      listEl.innerHTML = rows.slice(0, 10).map((row, idx) => {
        const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`;
        const isMe = row.externalUserId === state.userId;
        const name = row.displayName || row.externalUserId || 'Koki';
        return `<div class="p-2.5 rounded-2xl border-2 flex items-center justify-between gap-2 ${isMe ? 'border-[#ff5d8f] bg-[#fff1f5]' : 'border-[#f3d5c6] bg-white'}">
          <div class="flex items-center gap-2.5 min-w-0">
            <span class="w-7 text-center font-display text-sm font-bold">${medal}</span>
            <div class="min-w-0">
              <div class="text-xs font-extrabold text-[#4a2511] truncate">${esc(name)} ${isMe ? '(Kamu)' : ''}</div>
              <div class="text-[10px] font-bold text-slate-500">Lv.${row.level || 1} • ${row.exp || 0} EXP</div>
            </div>
          </div>
          <span class="px-2.5 py-1 rounded-full bg-[#fef3c7] text-[#92400e] text-xs font-extrabold shrink-0">${row.points || 0} pts</span>
        </div>`;
      }).join('');
    } catch {
      listEl.innerHTML = '<p class="text-xs font-bold text-rose-600 text-center py-4">Gagal memuat peringkat koki saat ini.</p>';
    }
  }

  function handleLogout() {
    ChefAudio.SFX.click();
    localStorage.removeItem(SESSION_KEY);
    state.userId = '';
    state.displayName = '';
    state.email = '';
    document.getElementById('auth-password').value = '';
    syncHud();
    setAuthMode('login');
    showScreen('screen-login');
  }

  document.addEventListener('DOMContentLoaded', () => {
    const callbacks = { showScreen, setError, refreshDeckData, syncHud };

    renderAuthHero();
    setAuthMode('login');
    syncHud();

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

    document.getElementById('btn-toggle-bgm').addEventListener('click', () => {
      ChefAudio.toggleMute();
      syncHud();
    });

    document.getElementById('menu-deck-select').addEventListener('change', async (e) => {
      state.selectedDeckId = e.target.value;
      await refreshDeckData();
    });

    document.getElementById('btn-start-study').addEventListener('click', () => {
      ChefAudio.startBgm();
      ChefAudio.SFX.click();
      ChefStudySession.startSession(state, callbacks);
    });
    document.getElementById('btn-start-cooking').addEventListener('click', () => {
      ChefAudio.startBgm();
      ChefAudio.SFX.click();
      ChefRecipeSession.startSession(state, callbacks);
    });

    // Pantry Flashcard controls
    document.getElementById('btn-study-back').addEventListener('click', async () => {
      ChefAudio.SFX.click();
      await refreshDeckData();
      showScreen('screen-menu');
    });
    document.getElementById('btn-study-speak').addEventListener('click', (e) => {
      e.stopPropagation();
      const c = state.studyQueue[state.studyIndex];
      if (c) ChefSprites.speakWord(c.front, c.audioUrl);
    });
    document.getElementById('study-flip-card').addEventListener('click', () => {
      ChefStudySession.revealCard(state);
    });
    document.getElementById('btn-study-reveal').addEventListener('click', () => {
      ChefStudySession.revealCard(state);
    });
    document.querySelectorAll('button[data-rate]').forEach((b) => {
      b.addEventListener('click', () => ChefStudySession.rateCard(state, b.getAttribute('data-rate'), callbacks));
    });
    document.getElementById('btn-study-to-menu').addEventListener('click', async () => {
      ChefAudio.SFX.click();
      await refreshDeckData();
      showScreen('screen-menu');
    });
    document.getElementById('btn-study-to-kitchen').addEventListener('click', () => {
      ChefAudio.SFX.click();
      ChefRecipeSession.startSession(state, callbacks);
    });

    // Kitchen controls
    document.getElementById('btn-kitchen-back').addEventListener('click', async () => {
      ChefAudio.SFX.click();
      clearInterval(state.elapsedTimerRef);
      await refreshDeckData();
      showScreen('screen-menu');
    });
    document.getElementById('btn-use-boost').addEventListener('click', () => {
      ChefRecipeSession.applyFlavorBoost(state, callbacks);
    });

    // Summary controls
    document.getElementById('btn-sum-cook-again').addEventListener('click', () => {
      ChefAudio.SFX.click();
      ChefRecipeSession.startSession(state, callbacks);
    });
    document.getElementById('btn-sum-shop').addEventListener('click', () => {
      ChefAudio.SFX.click();
      renderShopModal();
      document.getElementById('modal-shop').classList.remove('hidden');
    });
    document.getElementById('btn-sum-menu').addEventListener('click', async () => {
      ChefAudio.SFX.click();
      await refreshDeckData();
      showScreen('screen-menu');
    });

    // Shop & Leaderboard Modals
    document.getElementById('btn-open-shop').addEventListener('click', () => {
      ChefAudio.SFX.click();
      renderShopModal();
      document.getElementById('modal-shop').classList.remove('hidden');
    });
    document.getElementById('btn-close-shop').addEventListener('click', () => {
      document.getElementById('modal-shop').classList.add('hidden');
    });
    document.getElementById('btn-open-leaderboard').addEventListener('click', openLeaderboardModal);
    document.getElementById('btn-close-leaderboard').addEventListener('click', () => {
      document.getElementById('modal-leaderboard').classList.add('hidden');
    });

    // Settings Modal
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
