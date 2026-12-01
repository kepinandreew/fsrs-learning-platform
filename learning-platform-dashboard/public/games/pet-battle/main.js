(function () {
  const { PetBattleAPI, PetSprites } = window;
  const BATTLE_TIME_LIMIT_MS = 15000; // 15 detik sesuai Proposal Hal. 12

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
    studyRevealed: false,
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

  function shuffle(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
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
    if (matched) {
      state.points = Number(matched.points) || 0;
      state.exp = Number(matched.exp) || 0;
      if (matched.clientState?.speciesId && PetSprites.SPECIES[matched.clientState.speciesId]) {
        state.speciesId = matched.clientState.speciesId;
      }
      state.wins = Number(matched.clientState?.wins) || 0;
    } else {
      state.points = 0;
      state.exp = 0;
      state.wins = 0;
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

    const deckSel = document.getElementById('menu-deck-select');
    deckSel.innerHTML = state.decks.map((d) => `<option value="${d.id}">${d.title}</option>`).join('');
    deckSel.value = state.selectedDeckId;

    const lbEl = document.getElementById('menu-leaderboard');
    lbEl.innerHTML = leaderboard.slice(0, 5).map((row, idx) => `
      <div class="flex items-center justify-between py-1.5 px-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs">
        <span class="font-bold text-slate-700">#${idx + 1} ${row.displayName || row.externalUserId}</span>
        <span class="font-bold text-blue-700">${row.points || 0} Poin</span>
      </div>
    `).join('') || '<p class="text-xs text-slate-500">Belum ada data peringkat.</p>';
  }

  // Fase 1: Latihan Flashcard (Sesuai Gambar 2 Proposal Hal. 12)
  async function startFlashcardSession() {
    setBannerError(null);
    try {
      const dueData = await PetBattleAPI.fetchDueQueue(state.userId, state.selectedDeckId);
      const rawQueue = Array.isArray(dueData?.deckQueue) && dueData.deckQueue.length > 0
        ? dueData.deckQueue
        : [...(dueData?.due || []), ...(dueData?.new || [])];

      const flashcards = state.items.filter((i) => i.type === 'FLASHCARD');
      const byId = new Map(flashcards.map((f) => [f.id, f]));

      state.studyQueue = rawQueue
        .map((entry) => {
          const itemObj = entry.item || entry;
          const full = byId.get(itemObj.id) || itemObj;
          return {
            id: full.id,
            front: full.front,
            back: full.back,
            imageUrl: PetBattleAPI.normalizeMediaUrl(full.imageUrl, 'image'),
            audioUrl: PetBattleAPI.normalizeMediaUrl(full.audioUrl, 'audio'),
            preview: entry.preview || { AGAIN: '1 mnt', HARD: '5 mnt', GOOD: '1 hari', EASY: '3 hari' },
          };
        })
        .filter((c) => c.front && c.back)
        .slice(0, 8);

      if (state.studyQueue.length === 0) {
        setBannerError('Deck ini belum memiliki kartu Flashcard aktif.');
        return;
      }

      state.studyIndex = 0;
      showScreen('screen-study');
      renderStudyCard();
    } catch (err) {
      setBannerError(err.message || 'Gagal memuat jadwal Flashcard FSRS dari server.');
    }
  }

  function renderStudyCard() {
    clearInterval(state.studyTimerRef);
    const total = state.studyQueue.length;
    if (state.studyIndex >= total) {
      startBattleSession();
      return;
    }

    const card = state.studyQueue[state.studyIndex];
    const stInfo = PetSprites.getEvolutionStage(state.exp);
    state.studyRevealed = false;
    state.studyBusy = false;
    state.studyStartMs = performance.now();

    document.getElementById('study-step-text').textContent =
      `Kartu ${state.studyIndex + 1}/${total} (${stInfo.title})`;
    document.getElementById('study-progress-fill').style.width =
      `${Math.round((state.studyIndex / total) * 100)}%`;
    document.getElementById('study-exp-badge').textContent = `${state.exp} EXP`;
    document.getElementById('study-timer-text').textContent = '00:00';

    state.studyTimerRef = setInterval(() => {
      const sec = Math.floor((performance.now() - state.studyStartMs) / 1000);
      const mm = String(Math.floor(sec / 60)).padStart(2, '0');
      const ss = String(sec % 60).padStart(2, '0');
      document.getElementById('study-timer-text').textContent = `${mm}:${ss}`;
    }, 500);

    PetBattleAPI.bindSafeCardImage(document.getElementById('study-card-img'), card.imageUrl);
    document.getElementById('study-front').textContent = card.front;
    document.getElementById('study-back').textContent = card.back;
    document.getElementById('study-back-box').classList.add('hidden');
    document.getElementById('btn-reveal-card').classList.remove('hidden');
    document.getElementById('study-rating-row').classList.add('hidden');
    document.getElementById('study-status-msg').textContent = 'Ingat arti katanya, lalu buka jawaban.';

    document.getElementById('iv-again').textContent = card.preview?.AGAIN || '1 mnt';
    document.getElementById('iv-hard').textContent = card.preview?.HARD || '5 mnt';
    document.getElementById('iv-good').textContent = card.preview?.GOOD || '1 hari';
    document.getElementById('iv-easy').textContent = card.preview?.EASY || '3 hari';

    document.getElementById('study-pet-mascot').innerHTML =
      PetSprites.renderPetSvg(state.speciesId, stInfo.stage, 148, 'normal');
  }

  async function rateCurrentCard(rating) {
    if (state.studyBusy) return;
    const card = state.studyQueue[state.studyIndex];
    if (!card) return;
    state.studyBusy = true;
    clearInterval(state.studyTimerRef);

    const responseTimeMs = Math.round(performance.now() - state.studyStartMs);
    if (rating === 'AGAIN') PetSprites.SoundFX.wrong();
    else PetSprites.SoundFX.good();

    try {
      const res = await PetBattleAPI.submitReview({
        externalUserId: state.userId,
        displayName: state.displayName,
        itemId: card.id,
        rating,
        responseTimeMs,
      });

      const expGain = rating === 'EASY' ? 15 : rating === 'GOOD' ? 12 : rating === 'HARD' ? 8 : 5;
      state.exp += expGain;
      state.points += expGain;

      const stInfo = PetSprites.getEvolutionStage(state.exp);
      document.getElementById('study-pet-mascot').innerHTML =
        PetSprites.renderPetSvg(state.speciesId, stInfo.stage, 148, rating === 'AGAIN' ? 'normal' : 'happy');

      const c = res?.card;
      const nextText = c?.scheduledDays > 0 ? `${c.scheduledDays} hari lagi` : `${c?.scheduledMinutes || 1} menit lagi`;
      document.getElementById('study-status-msg').textContent =
        `Tersimpan ke FSRS (+${expGain} EXP) • Jadwal ulang: ${nextText}`;

      if (rating === 'AGAIN' && !card._retried) {
        state.studyQueue.push({ ...card, _retried: true });
      }

      await PetBattleAPI.saveProgress({
        externalUserId: state.userId,
        displayName: state.displayName,
        deckId: state.selectedDeckId,
        points: state.points,
        exp: state.exp,
        level: stInfo.stage,
        clientState: { game: 'pet-battle', speciesId: state.speciesId, wins: state.wins },
      });

      setTimeout(() => {
        state.studyIndex += 1;
        renderStudyCard();
      }, 550);
    } catch (err) {
      state.studyBusy = false;
      setBannerError(err.message || 'Gagal menyimpan penilaian FSRS.');
    }
  }

  // Fase 2: Battle Arena Kuis Pilihan Ganda (Phaser.js + Timer 15 Detik)
  function ensurePhaserBattle() {
    if (state.phaserGame) return;
    const host = document.getElementById('phaser-battle-canvas');
    const rect = host.getBoundingClientRect();
    window.onBattleArenaReady = (scene) => {
      state.arenaScene = scene;
      syncArenaState();
    };
    state.phaserGame = new Phaser.Game({
      type: Phaser.AUTO,
      parent: 'phaser-battle-canvas',
      width: Math.max(300, Math.round(rect.width) || 640),
      height: Math.max(240, Math.round(rect.height) || 290),
      backgroundColor: '#dbeafe',
      scale: { mode: Phaser.Scale.RESIZE, autoCenter: Phaser.Scale.NO_CENTER },
      scene: [window.BattleArenaScene],
    });
  }

  function syncArenaState() {
    if (!state.arenaScene) return;
    const sp = PetSprites.SPECIES[state.speciesId] || PetSprites.SPECIES.fire;
    const stInfo = PetSprites.getEvolutionStage(state.exp);
    const en = PetSprites.ENEMIES[state.enemyIdx % PetSprites.ENEMIES.length];
    state.arenaScene.setBattleState({
      speciesId: sp.id,
      stage: stInfo.stage,
      petName: sp.name,
      enemyIdx: en.idx,
      enemyName: en.name,
      petHp: state.petHp,
      petMaxHp: state.petMaxHp,
      enemyHp: state.enemyHp,
      enemyMaxHp: state.enemyMaxHp,
    });
  }

  async function startBattleSession() {
    clearInterval(state.studyTimerRef);
    clearInterval(state.questionTimerRef);
    if (state.items.length === 0) {
      await refreshDeckAndProfile();
    }

    const quizzes = state.items.filter(
      (i) => i.type === 'MULTIPLE_CHOICE' && Array.isArray(i.choices) && i.choices.length >= 2,
    );
    if (quizzes.length === 0) {
      setBannerError('Deck ini belum memiliki soal Multiple Choice untuk dievaluasi.');
      showScreen('screen-menu');
      return;
    }

    state.battleQuestions = shuffle(quizzes).slice(0, 6);
    state.battleIndex = 0;
    state.petMaxHp = 4;
    state.petHp = 4;
    state.enemyIdx = state.wins % PetSprites.ENEMIES.length;
    const en = PetSprites.ENEMIES[state.enemyIdx];
    state.enemyMaxHp = en.maxHp;
    state.enemyHp = en.maxHp;
    state.sessionPoints = 0;
    state.sessionExp = 0;
    state.sessionCorrect = 0;
    state.sessionTotal = 0;
    state.startStage = PetSprites.getEvolutionStage(state.exp).stage;

    showScreen('screen-battle');
    ensurePhaserBattle();
    setTimeout(syncArenaState, 60);
    renderBattleQuestion();
  }

  function renderBattleQuestion() {
    clearInterval(state.questionTimerRef);
    if (
      state.enemyHp <= 0 ||
      state.petHp <= 0 ||
      state.battleIndex >= state.battleQuestions.length
    ) {
      finishBattleSession();
      return;
    }

    const q = state.battleQuestions[state.battleIndex];
    state.turnBusy = false;
    state.questionStartMs = performance.now();

    document.getElementById('battle-turn-label').textContent =
      `Soal ${state.battleIndex + 1} / ${state.battleQuestions.length}`;
    document.getElementById('battle-question-text').textContent = q.question;
    document.getElementById('battle-feedback').classList.add('hidden');
    PetBattleAPI.bindSafeCardImage(document.getElementById('battle-question-img'), q.imageUrl);

    const letters = ['A', 'B', 'C', 'D'];
    const choiceWrap = document.getElementById('battle-choices');
    choiceWrap.innerHTML = q.choices.map((txt, idx) => `
      <button type="button" data-idx="${idx}" class="choice-btn flex items-center gap-2.5 text-sm">
        <span class="w-7 h-7 rounded-lg bg-blue-100 text-blue-800 grid place-items-center text-xs font-extrabold shrink-0">${letters[idx] || idx + 1}</span>
        <span>${txt}</span>
      </button>
    `).join('');

    choiceWrap.querySelectorAll('.choice-btn').forEach((btn) => {
      btn.addEventListener('click', () => handleAnswerQuiz(Number(btn.getAttribute('data-idx'))));
    });

    updateBattleTimerUI(BATTLE_TIME_LIMIT_MS);
    state.questionTimerRef = setInterval(() => {
      const rem = BATTLE_TIME_LIMIT_MS - (performance.now() - state.questionStartMs);
      if (rem <= 0) {
        updateBattleTimerUI(0);
        clearInterval(state.questionTimerRef);
        handleBattleTimeout();
      } else {
        updateBattleTimerUI(rem);
      }
    }, 80);
  }

  function updateBattleTimerUI(remMs) {
    const ratio = Math.max(0, Math.min(1, remMs / BATTLE_TIME_LIMIT_MS));
    document.getElementById('battle-timer-bar').style.width = `${(ratio * 100).toFixed(1)}%`;
    document.getElementById('battle-timer-sec').textContent = `${(remMs / 1000).toFixed(1)}s`;
    const zone = ratio >= 0.65 ? 'Critical Hit' : ratio >= 0.3 ? 'Normal Hit' : 'Weak Hit';
    document.getElementById('battle-hit-zone').textContent = zone;
  }

  function handleBattleTimeout() {
    if (state.turnBusy) return;
    state.turnBusy = true;
    PetSprites.SoundFX.wrong();
    state.sessionTotal += 1;
    state.petHp = Math.max(0, state.petHp - 1);
    syncArenaState();

    const fb = document.getElementById('battle-feedback');
    fb.textContent = 'Waktu 15 detik habis! Monster lawan menyerang (-1 HP).';
    fb.className = 'mt-3 px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700';
    fb.classList.remove('hidden');

    const next = () => {
      state.battleIndex += 1;
      setTimeout(renderBattleQuestion, 600);
    };
    if (state.arenaScene) state.arenaScene.playEnemyAttack(next);
    else next();
  }

  async function handleAnswerQuiz(selectedIndex) {
    if (state.turnBusy) return;
    state.turnBusy = true;
    clearInterval(state.questionTimerRef);

    const q = state.battleQuestions[state.battleIndex];
    const responseTimeMs = Math.round(performance.now() - state.questionStartMs);
    const ratio = Math.max(0, Math.min(1, (BATTLE_TIME_LIMIT_MS - responseTimeMs) / BATTLE_TIME_LIMIT_MS));
    const buttons = document.querySelectorAll('#battle-choices .choice-btn');
    buttons.forEach((b) => (b.disabled = true));

    try {
      const res = await PetBattleAPI.submitQuiz({
        externalUserId: state.userId,
        displayName: state.displayName,
        itemId: q.id,
        selectedIndex,
        responseTimeMs,
      });

      state.sessionTotal += 1;
      buttons.forEach((b) => {
        const idx = Number(b.getAttribute('data-idx'));
        if (idx === res.correctIndex) b.classList.add('is-correct');
        else if (idx === selectedIndex && !res.isCorrect) b.classList.add('is-wrong');
      });

      const fb = document.getElementById('battle-feedback');
      fb.classList.remove('hidden');

      if (res.isCorrect) {
        PetSprites.SoundFX.hit();
        state.sessionCorrect += 1;
        const stInfo = PetSprites.getEvolutionStage(state.exp);
        const hitZone = ratio >= 0.65 ? 'CRITICAL' : ratio >= 0.3 ? 'NORMAL' : 'WEAK';
        const mult = hitZone === 'CRITICAL' ? 1.35 : hitZone === 'NORMAL' ? 1.0 : 0.7;
        const dmg = Math.max(12, Math.round(stInfo.baseAtk * mult));
        const pts = Math.round((res.score || 100) * 0.25);

        state.enemyHp = Math.max(0, state.enemyHp - dmg);
        state.points += pts;
        state.exp += 18;
        state.sessionPoints += pts;
        state.sessionExp += 18;

        fb.textContent = `Benar! ${hitZone} Hit (-${dmg} HP Lawan, +${pts} Poin). ${res.explanation || ''}`;
        fb.className = 'mt-3 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800';

        syncArenaState();
        const next = () => {
          state.battleIndex += 1;
          setTimeout(renderBattleQuestion, 650);
        };
        if (state.arenaScene) state.arenaScene.playPlayerAttack(dmg, hitZone, next);
        else next();
      } else {
        PetSprites.SoundFX.wrong();
        state.petHp = Math.max(0, state.petHp - 1);
        fb.textContent = `Kurang tepat (-1 HP). ${res.explanation || ''}`;
        fb.className = 'mt-3 px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700';

        syncArenaState();
        const next = () => {
          state.battleIndex += 1;
          setTimeout(renderBattleQuestion, 750);
        };
        if (state.arenaScene) state.arenaScene.playEnemyAttack(next);
        else next();
      }
    } catch (err) {
      state.turnBusy = false;
      setBannerError(err.message || 'Gagal mengirim jawaban kuis ke server.');
    }
  }

  async function finishBattleSession() {
    clearInterval(state.questionTimerRef);
    const won = state.enemyHp <= 0 || (state.petHp > 0 && state.sessionCorrect >= Math.ceil(state.sessionTotal * 0.6));
    if (won) {
      state.wins += 1;
      state.points += 30;
      state.sessionPoints += 30;
    }

    const endStage = PetSprites.getEvolutionStage(state.exp);
    await PetBattleAPI.saveProgress({
      externalUserId: state.userId,
      displayName: state.displayName,
      deckId: state.selectedDeckId,
      points: state.points,
      exp: state.exp,
      level: endStage.stage,
      clientState: { game: 'pet-battle', speciesId: state.speciesId, wins: state.wins },
    }).catch(() => null);

    const acc = state.sessionTotal > 0 ? Math.round((state.sessionCorrect / state.sessionTotal) * 100) : 0;
    document.getElementById('sum-title').textContent = won ? 'Pertarungan Selesai — Menang!' : 'Sesi Evaluasi Selesai';
    document.getElementById('sum-pet-art').innerHTML =
      PetSprites.renderPetSvg(state.speciesId, endStage.stage, 140, won ? 'happy' : 'normal');
    document.getElementById('sum-stats').textContent =
      `Skor Kuis: ${state.sessionCorrect}/${state.sessionTotal} (${acc}%) • +${state.sessionPoints} Poin • +${state.sessionExp} EXP`;
    document.getElementById('sum-evo-note').textContent =
      endStage.stage > state.startStage ? `Selamat! Monster berevolusi ke ${endStage.title}!` : endStage.title;

    showScreen('screen-summary');
  }

  function bindEvents() {
    document.getElementById('input-student-id').value = state.userId;
    document.getElementById('input-student-name').value = state.displayName;
    renderLoginChoices();

    document.getElementById('btn-enter-game').addEventListener('click', enterMainMenu);
    document.getElementById('btn-switch-user').addEventListener('click', () => showScreen('screen-login'));

    document.getElementById('menu-deck-select').addEventListener('change', async (e) => {
      state.selectedDeckId = e.target.value;
      await refreshDeckAndProfile();
    });

    document.getElementById('btn-start-study').addEventListener('click', startFlashcardSession);
    document.getElementById('btn-start-battle').addEventListener('click', startBattleSession);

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
      state.studyRevealed = true;
      document.getElementById('study-back-box').classList.remove('hidden');
      document.getElementById('btn-reveal-card').classList.add('hidden');
      document.getElementById('study-rating-row').classList.remove('hidden');
    });

    document.querySelectorAll('button[data-rate]').forEach((btn) => {
      btn.addEventListener('click', () => rateCurrentCard(btn.getAttribute('data-rate')));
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

    // Pengaturan Koneksi API
    document.getElementById('btn-open-settings').addEventListener('click', () => {
      const cfg = PetBattleAPI.getConfig();
      document.getElementById('cfg-base-url').value = cfg.baseUrl;
      document.getElementById('cfg-api-key').value = cfg.apiKey;
      document.getElementById('modal-settings').classList.remove('hidden');
    });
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
  }

  document.addEventListener('DOMContentLoaded', bindEvents);
})();
