(function () {
  const { PetBattleAPI, PetAudio, PetSprites, PetStudySession, PetBattleSession } = window;
  const SESSION_KEY = 'pb_player_session_v1';

  function loadStoredSession() {
    try { return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); } catch { return null; }
  }

  const savedSession = loadStoredSession();
  const state = {
    authMode: 'login',
    userId: savedSession?.userId || '', displayName: savedSession?.displayName || '', email: savedSession?.email || '',
    speciesId: localStorage.getItem('pb_last_species') || 'fire',
    decks: [], selectedDeckId: '', items: [],
    points: 0, coins: 0, exp: 0, wins: 0, mana: 0, dueCount: 0,
    selectedStageIdx: 0, unlockedStage: 0, ownedHats: ['none'], equippedHat: 'none',
    studyQueue: [], studyIndex: 0, studyStartMs: 0, studyTimerRef: null, studyBusy: false,
    hubGame: null, hubScene: null, phaserGame: null, arenaScene: null,
    battleQuestions: [], battleIndex: 0, petHp: 4, petMaxHp: 4, enemyIdx: 0, enemyHp: 90, enemyMaxHp: 90,
    questionStartMs: 0, questionTimerRef: null, turnBusy: false,
    sessionPoints: 0, sessionExp: 0, sessionCorrect: 0, sessionTotal: 0, combo: 0, ultimateArmed: false, startStage: 1,
  };

  function buildClientState() {
    return {
      game: 'pet-battle', speciesId: state.speciesId, wins: state.wins, coins: state.coins,
      mana: state.mana, unlockedStage: state.unlockedStage, ownedHats: state.ownedHats, equippedHat: state.equippedHat,
    };
  }

  function syncTopHud() {
    const row = document.getElementById('hud-stats-row');
    if (row) row.classList.toggle('hidden', !state.userId);
    document.getElementById('header-user-badge').textContent = state.displayName || 'Belum Masuk';
    document.getElementById('hud-coins').textContent = `🪙 ${state.coins || 0}`;
    document.getElementById('hud-mana').textContent = `⚡ ${state.mana || 0}%`;
    const bgmBtn = document.getElementById('btn-toggle-bgm');
    if (bgmBtn && PetAudio) bgmBtn.textContent = PetAudio.isMuted() ? '🔇 OFF' : '🎵 ON';
  }

  function ensureHubPhaser() {
    if (state.hubGame) {
      state.hubGame.scene.resume('MonsterHubScene');
      setTimeout(() => {
        const host = document.getElementById('phaser-hub-canvas');
        if (host) state.hubGame.scale.resize(Math.max(300, host.clientWidth || 720), Math.max(240, host.clientHeight || 290));
        syncHubScene();
      }, 40);
      return;
    }
    const host = document.getElementById('phaser-hub-canvas');
    if (!host || !window.MonsterHubScene) return;
    const rect = host.getBoundingClientRect();
    window.onMonsterHubReady = (scene) => { state.hubScene = scene; syncHubScene(); };
    window.onHubStageSelect = (idx) => { state.selectedStageIdx = idx; updateStageLabel(); };
    state.hubGame = new Phaser.Game({
      type: Phaser.AUTO, parent: 'phaser-hub-canvas',
      width: Math.max(300, Math.round(rect.width) || 720), height: Math.max(240, Math.round(rect.height) || 290),
      backgroundColor: '#0284c7', scale: { mode: Phaser.Scale.RESIZE, autoCenter: Phaser.Scale.NO_CENTER },
      scene: [window.MonsterHubScene],
    });
  }

  function syncHubScene() {
    if (!state.hubScene) return;
    const stInfo = PetSprites.getEvolutionStage(state.exp);
    state.hubScene.setHubState({
      speciesId: state.speciesId, stage: stInfo.stage, hatId: state.equippedHat,
      selectedStageIdx: state.selectedStageIdx, unlockedStage: state.unlockedStage, mana: state.mana,
    });
  }

  function showScreen(screenId) {
    ['screen-login', 'screen-menu', 'screen-study', 'screen-battle', 'screen-summary'].forEach((id) => {
      document.getElementById(id)?.classList.toggle('hidden', id !== screenId);
    });
    if (state.hubGame && screenId !== 'screen-menu') state.hubGame.scene.pause('MonsterHubScene');
    if (state.phaserGame && screenId !== 'screen-battle') state.phaserGame.scene.pause('BattleArenaScene');
    if (screenId === 'screen-menu') ensureHubPhaser();
  }

  function setBannerError(msg) {
    const box = document.getElementById('api-error-banner');
    const txt = document.getElementById('api-error-text');
    if (!box || !txt) return;
    if (msg) { txt.textContent = msg; box.classList.remove('hidden'); }
    else box.classList.add('hidden');
  }

  function setAuthMessage(msg, isSuccess) {
    const el = document.getElementById('auth-msg');
    if (!el) return;
    if (!msg) return el.classList.add('hidden');
    el.textContent = msg;
    el.className = isSuccess
      ? 'px-3 py-2 rounded-xl text-xs font-bold bg-emerald-50 border border-emerald-200 text-emerald-800'
      : 'px-3 py-2 rounded-xl text-xs font-bold bg-rose-50 border border-rose-200 text-rose-700';
  }

  function setAuthMode(mode) {
    state.authMode = mode;
    setAuthMessage(null);
    const activeCls = 'py-2 rounded-lg text-xs font-extrabold bg-white text-teal-900 shadow-sm';
    const idleCls = 'py-2 rounded-lg text-xs font-extrabold text-slate-600';
    document.getElementById('tab-auth-login').className = mode === 'login' ? activeCls : idleCls;
    document.getElementById('tab-auth-register').className = mode === 'register' ? activeCls : idleCls;

    const needName = mode === 'register' || mode === 'reset';
    document.getElementById('auth-name-wrap').classList.toggle('hidden', !needName);
    document.getElementById('auth-name').required = needName;
    document.getElementById('auth-name-label').textContent = mode === 'reset' ? 'Nama Lengkap (sesuai saat daftar)' : 'Nama Lengkap';
    document.getElementById('auth-pass-label').textContent = mode === 'reset' ? 'Kata Sandi Baru (min. 4 karakter)' : 'Kata Sandi';
    document.getElementById('auth-species-wrap').classList.toggle('hidden', mode === 'reset');
    document.getElementById('btn-auth-submit').textContent =
      mode === 'login' ? 'Masuk ke Pulau Monster' : mode === 'register' ? 'Daftar & Mulai Petualangan' : 'Simpan Kata Sandi Baru';
    document.getElementById('btn-forgot-toggle').textContent = mode === 'reset' ? 'Kembali ke halaman Masuk' : 'Lupa kata sandi?';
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
          active ? 'border-teal-600 bg-teal-50 scale-[1.03]' : 'border-slate-200 bg-white hover:bg-slate-50'
        }">
        <div>${PetSprites.renderPetSvg(sp.id, 1, 62, active ? 'happy' : 'normal')}</div>
        <span class="text-xs font-bold text-slate-800">${esc(sp.name)}</span>
        <span class="text-[10px] font-semibold text-teal-700">${esc(sp.ultName)}</span>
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
    setAuthMessage(null); setBannerError(null);
    if (PetAudio && !PetAudio.isMuted()) PetAudio.startBgm();
    const name = document.getElementById('auth-name').value.trim();
    const email = document.getElementById('auth-email').value.trim().toLowerCase();
    const password = document.getElementById('auth-password').value;
    const btn = document.getElementById('btn-auth-submit');
    btn.disabled = true;
    try {
      const player = state.authMode === 'register'
        ? await PetBattleAPI.registerPlayer({ name, email, password })
        : state.authMode === 'reset'
          ? await PetBattleAPI.resetPlayerPassword({ email, name, newPassword: password })
          : await PetBattleAPI.loginPlayer({ email, password });
      state.userId = player.externalUserId || email;
      state.displayName = player.displayName || name || email;
      state.email = player.email || email;
      localStorage.setItem(SESSION_KEY, JSON.stringify({ userId: state.userId, displayName: state.displayName, email: state.email }));
      localStorage.setItem('pb_last_species', state.speciesId);
      await enterMainMenu();
    } catch (err) { setAuthMessage(err.message || 'Gagal memproses akun siswa.', false); }
    finally { btn.disabled = false; }
  }

  async function enterMainMenu() {
    setBannerError(null);
    try {
      const cfg = PetBattleAPI.getConfig();
      state.decks = await PetBattleAPI.fetchDecks();
      if (!state.selectedDeckId || !state.decks.some((d) => d.id === state.selectedDeckId)) {
        state.selectedDeckId = cfg.defaultDeckId && state.decks.some((d) => d.id === cfg.defaultDeckId) ? cfg.defaultDeckId : state.decks[0]?.id || '';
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
    const cs = matched?.clientState || {};
    state.points = matched ? Number(matched.points) || 0 : 0; state.exp = matched ? Number(matched.exp) || 0 : 0;
    state.wins = Number(cs.wins) || 0; state.coins = cs.coins !== undefined ? Number(cs.coins) : state.points;
    state.mana = Number(cs.mana) || 0; state.unlockedStage = Number(cs.unlockedStage) || 0;
    state.ownedHats = Array.isArray(cs.ownedHats) && cs.ownedHats.length ? cs.ownedHats : ['none'];
    state.equippedHat = cs.equippedHat || 'none';
    if (cs.speciesId && PetSprites.SPECIES[cs.speciesId]) state.speciesId = cs.speciesId;
    state.dueCount = Number(dueData?.counts?.totalDue) || 0;
    renderMenuUI(lbRows);
  }

  function updateStageLabel() {
    const en = PetSprites.ENEMIES[state.selectedStageIdx] || PetSprites.ENEMIES[0];
    document.getElementById('menu-stage-badge').textContent = `Target Arena: Stage ${state.selectedStageIdx + 1} • ${en.stageName} (${en.name}, ${en.maxHp} HP)`;
  }

  function renderMenuUI(leaderboard) {
    const sp = PetSprites.SPECIES[state.speciesId] || PetSprites.SPECIES.fire;
    const stInfo = PetSprites.getEvolutionStage(state.exp);
    syncTopHud(); updateStageLabel();
    document.getElementById('menu-pet-title').textContent = `${sp.name} — ${stInfo.title}`;
    document.getElementById('menu-exp-label').textContent = `${state.exp} / ${stInfo.nextExp} EXP`;
    document.getElementById('menu-exp-bar').style.width = `${stInfo.progressPct}%`;
    document.getElementById('menu-mana-label').textContent = `${state.mana}%`;
    document.getElementById('menu-mana-bar').style.width = `${state.mana}%`;
    document.getElementById('menu-points').textContent = state.points;
    document.getElementById('menu-wins').textContent = state.wins;
    document.getElementById('menu-due-info').textContent = state.dueCount > 0 ? `🔥 ${state.dueCount} kartu jatuh tempo` : '✨ Siap latihan kata baru';

    const esc = PetBattleAPI.escapeHtml;
    const deckSel = document.getElementById('menu-deck-select');
    deckSel.innerHTML = state.decks.map((d) => `<option value="${esc(d.id)}">${esc(d.title)}</option>`).join('');
    deckSel.value = state.selectedDeckId;

    document.getElementById('menu-leaderboard').innerHTML = leaderboard.slice(0, 8).map((row, idx) => `
      <div class="flex items-center justify-between py-2 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
        <span class="font-bold text-slate-800">#${idx + 1} ${esc(row.displayName || row.externalUserId)}</span>
        <span class="font-extrabold text-teal-700">${Number(row.points) || 0} Poin</span>
      </div>
    `).join('') || '<p class="text-xs text-slate-500">Belum ada skor tercatat.</p>';
    syncHubScene();
  }

  function renderShopModal() {
    const stInfo = PetSprites.getEvolutionStage(state.exp);
    const esc = PetBattleAPI.escapeHtml;
    document.getElementById('shop-coins-label').textContent = `🪙 ${state.coins} Koin`;
    const grid = document.getElementById('shop-grid');
    grid.innerHTML = PetSprites.HATS.map((h) => {
      const owned = state.ownedHats.includes(h.id);
      const equipped = state.equippedHat === h.id;
      const label = equipped ? 'Dipakai ✓' : owned ? 'Pakai' : `Beli 🪙 ${h.cost}`;
      return `<button type="button" data-hat="${esc(h.id)}" class="p-3 rounded-xl border-2 flex flex-col items-center gap-1 ${
        equipped ? 'border-teal-600 bg-teal-50' : 'border-slate-200 bg-white hover:bg-slate-50'
      }">
        <div>${PetSprites.renderPetSvg(state.speciesId, stInfo.stage, 68, 'happy', h.id)}</div>
        <span class="text-xs font-bold text-slate-900">${esc(h.name)}</span>
        <span class="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${
          equipped ? 'bg-teal-600 text-white' : owned ? 'bg-slate-200 text-slate-800' : 'bg-amber-100 text-amber-900'
        }">${label}</span>
      </button>`;
    }).join('');

    grid.querySelectorAll('button[data-hat]').forEach((b) => {
      b.addEventListener('click', async () => {
        const hat = PetSprites.HATS.find((x) => x.id === b.getAttribute('data-hat'));
        if (!hat) return;
        if (!state.ownedHats.includes(hat.id)) {
          if (state.coins < hat.cost) return setBannerError(`Koin belum cukup! Butuh ${hat.cost} Koin.`);
          state.coins -= hat.cost;
          state.ownedHats.push(hat.id);
        }
        state.equippedHat = hat.id;
        PetSprites.SoundFX.good();
        syncTopHud(); syncHubScene(); renderShopModal();
        if (state.selectedDeckId) {
          await PetBattleAPI.saveProgress({
            externalUserId: state.userId, displayName: state.displayName, deckId: state.selectedDeckId,
            points: state.points, exp: state.exp, level: stInfo.stage, clientState: buildClientState(),
          }).catch(() => null);
        }
      });
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    const sharedCb = { showScreen, setError: setBannerError, refreshDeckAndProfile, buildClientState, syncTopHud };
    const studyCb = { ...sharedCb, onFinished: () => PetBattleSession.startSession(state, sharedCb) };
    renderSpeciesPicker(); setAuthMode('login'); syncTopHud();
    document.body.addEventListener('pointerdown', () => { if (PetAudio && !PetAudio.isMuted()) PetAudio.startBgm(); }, { once: true });

    document.getElementById('btn-toggle-bgm').addEventListener('click', () => { PetAudio?.toggleMute(); syncTopHud(); });
    document.getElementById('tab-auth-login').addEventListener('click', () => setAuthMode('login'));
    document.getElementById('tab-auth-register').addEventListener('click', () => setAuthMode('register'));
    document.getElementById('btn-forgot-toggle').addEventListener('click', () => setAuthMode(state.authMode === 'reset' ? 'login' : 'reset'));
    document.getElementById('btn-toggle-pass').addEventListener('click', (e) => {
      const inp = document.getElementById('auth-password');
      const show = inp.type === 'password';
      inp.type = show ? 'text' : 'password'; e.currentTarget.textContent = show ? 'Sembunyi' : 'Lihat';
    });
    document.getElementById('form-player-auth').addEventListener('submit', handleAuthSubmit);
    document.getElementById('btn-switch-user').addEventListener('click', () => {
      localStorage.removeItem(SESSION_KEY);
      state.userId = ''; state.displayName = ''; state.email = '';
      document.getElementById('auth-password').value = '';
      syncTopHud(); setAuthMode('login'); showScreen('screen-login');
    });
    document.getElementById('btn-feed-pet').addEventListener('click', () => state.hubScene?.feedTreat());
    document.getElementById('menu-deck-select').addEventListener('change', async (e) => { state.selectedDeckId = e.target.value; await refreshDeckAndProfile(); });
    document.getElementById('btn-start-study').addEventListener('click', () => PetStudySession.startSession(state, studyCb));
    document.getElementById('btn-start-battle').addEventListener('click', () => PetBattleSession.startSession(state, sharedCb));
    document.getElementById('btn-sum-battle').addEventListener('click', () => PetBattleSession.startSession(state, sharedCb));
    document.getElementById('btn-study-back-menu').addEventListener('click', async () => { clearInterval(state.studyTimerRef); await refreshDeckAndProfile(); showScreen('screen-menu'); });
    document.getElementById('btn-speak-word').addEventListener('click', (e) => { e.stopPropagation(); const c = state.studyQueue[state.studyIndex]; if (c) PetSprites.speakWord(c.front, c.audioUrl); });
    document.getElementById('btn-reveal-card').addEventListener('click', () => PetStudySession.revealCurrentCard());
    document.getElementById('study-flip-card').addEventListener('click', () => PetStudySession.revealCurrentCard());
    document.querySelectorAll('button[data-rate]').forEach((b) => b.addEventListener('click', () => PetStudySession.rateCard(state, b.getAttribute('data-rate'), studyCb)));
    document.getElementById('btn-ultimate-toggle').addEventListener('click', () => {
      if ((state.mana || 0) >= 100 || (state.combo || 0) >= 3) {
        state.ultimateArmed = !state.ultimateArmed;
        PetSprites.SoundFX.flip();
        PetBattleSession.syncUltimateBtn(state);
      }
    });
    document.getElementById('btn-battle-quit').addEventListener('click', async () => { clearInterval(state.questionTimerRef); await refreshDeckAndProfile(); showScreen('screen-menu'); });
    document.getElementById('btn-sum-menu').addEventListener('click', async () => { await refreshDeckAndProfile(); showScreen('screen-menu'); });

    document.getElementById('btn-open-shop').addEventListener('click', () => { renderShopModal(); document.getElementById('modal-shop').classList.remove('hidden'); });
    document.getElementById('btn-close-shop').addEventListener('click', () => document.getElementById('modal-shop').classList.add('hidden'));
    document.getElementById('btn-open-leaderboard').addEventListener('click', () => document.getElementById('modal-leaderboard').classList.remove('hidden'));
    document.getElementById('btn-close-leaderboard').addEventListener('click', () => document.getElementById('modal-leaderboard').classList.add('hidden'));

    const openSettings = () => {
      const cfg = PetBattleAPI.getConfig();
      document.getElementById('cfg-base-url').value = cfg.baseUrl; document.getElementById('cfg-api-key').value = cfg.apiKey;
      document.getElementById('modal-settings').classList.remove('hidden');
    };
    document.getElementById('btn-open-settings').addEventListener('click', openSettings);
    document.getElementById('btn-banner-settings')?.addEventListener('click', openSettings);
    document.getElementById('btn-close-settings').addEventListener('click', () => document.getElementById('modal-settings').classList.add('hidden'));
    document.getElementById('btn-save-settings').addEventListener('click', () => {
      PetBattleAPI.saveConfig({ baseUrl: document.getElementById('cfg-base-url').value, apiKey: document.getElementById('cfg-api-key').value });
      document.getElementById('modal-settings').classList.add('hidden'); setBannerError(null);
    });
    if (state.userId) { document.getElementById('auth-email').value = state.email; enterMainMenu(); }
    else PetBattleAPI.fetchDecks().catch((err) => setBannerError(err.message));
  });
})();
