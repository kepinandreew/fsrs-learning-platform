(function () {
  const { PetBattleAPI, PetSprites } = window;
  const BATTLE_TIME_LIMIT_MS = 15000;

  function shuffle(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function ensurePhaserBattle(state) {
    if (state.phaserGame) {
      state.phaserGame.scene.resume('BattleArenaScene');
      setTimeout(() => state.phaserGame.scale.resize(
        Math.max(300, document.getElementById('phaser-battle-canvas').clientWidth || 640),
        Math.max(260, document.getElementById('phaser-battle-canvas').clientHeight || 340),
      ), 40);
      return;
    }
    const host = document.getElementById('phaser-battle-canvas');
    const rect = host.getBoundingClientRect();
    window.onBattleArenaReady = (scene) => {
      state.arenaScene = scene;
      syncArenaState(state);
    };
    state.phaserGame = new Phaser.Game({
      type: Phaser.AUTO,
      parent: 'phaser-battle-canvas',
      width: Math.max(300, Math.round(rect.width) || 640),
      height: Math.max(260, Math.round(rect.height) || 340),
      backgroundColor: '#090d16',
      scale: { mode: Phaser.Scale.RESIZE, autoCenter: Phaser.Scale.NO_CENTER },
      scene: [window.BattleArenaScene],
    });
  }

  function syncArenaState(state) {
    if (!state.arenaScene) return;
    const sp = PetSprites.SPECIES[state.speciesId] || PetSprites.SPECIES.fire;
    const stInfo = PetSprites.getEvolutionStage(state.exp);
    const en = PetSprites.ENEMIES[state.enemyIdx % PetSprites.ENEMIES.length];
    state.arenaScene.setBattleState({
      speciesId: sp.id,
      stage: stInfo.stage,
      hatId: state.equippedHat || 'none',
      petName: sp.name,
      enemyIdx: en.idx,
      enemyName: en.name,
      petHp: state.petHp,
      petMaxHp: state.petMaxHp,
      enemyHp: state.enemyHp,
      enemyMaxHp: state.enemyMaxHp,
    });
  }

  function syncUltimateBtn(state) {
    const btn = document.getElementById('btn-ultimate-toggle');
    if (!btn) return;
    const sp = PetSprites.SPECIES[state.speciesId] || PetSprites.SPECIES.fire;
    const ready = (state.mana || 0) >= 100 || (state.combo || 0) >= 3;
    btn.disabled = !ready;
    if (!ready) {
      state.ultimateArmed = false;
      btn.classList.remove('is-armed');
      btn.textContent = `⚡ Ultimate (${sp.ultName || 'Super'}): Mana ${state.mana || 0}%`;
    } else if (state.ultimateArmed) {
      btn.classList.add('is-armed');
      btn.textContent = `⚡ ${sp.ultName || 'ULTIMATE'} SIAP! Jawab benar = 1.8x DMG!`;
    } else {
      btn.classList.remove('is-armed');
      btn.textContent = `⚡ AKTIFKAN ${sp.ultName || 'ULTIMATE'} (1.8x DMG)!`;
    }
  }

  async function startSession(state, callbacks) {
    clearInterval(state.studyTimerRef);
    clearInterval(state.questionTimerRef);
    if (state.items.length === 0) await callbacks.refreshDeckAndProfile();

    const quizzes = state.items.filter(
      (i) => i.type === 'MULTIPLE_CHOICE' && Array.isArray(i.choices) && i.choices.length >= 2,
    );
    if (quizzes.length === 0) {
      callbacks.setError('Deck ini belum memiliki soal Multiple Choice untuk dievaluasi.');
      callbacks.showScreen('screen-menu');
      return;
    }

    state.battleQuestions = shuffle(quizzes).slice(0, 6);
    state.battleIndex = 0; state.petMaxHp = 4; state.petHp = 4;
    state.enemyIdx = Number.isInteger(state.selectedStageIdx) ? state.selectedStageIdx : state.wins % PetSprites.ENEMIES.length;
    state.enemyMaxHp = PetSprites.ENEMIES[state.enemyIdx].maxHp;
    state.enemyHp = state.enemyMaxHp;
    state.sessionPoints = 0; state.sessionExp = 0; state.sessionCorrect = 0; state.sessionTotal = 0;
    state.combo = 0; state.ultimateArmed = false;
    state.startStage = PetSprites.getEvolutionStage(state.exp).stage;

    callbacks.showScreen('screen-battle');
    ensurePhaserBattle(state);
    setTimeout(() => syncArenaState(state), 60);
    renderQuestion(state, callbacks);
  }

  function updateTimerUI(remMs) {
    const ratio = Math.max(0, Math.min(1, remMs / BATTLE_TIME_LIMIT_MS));
    const bar = document.getElementById('battle-timer-bar');
    bar.style.width = `${(ratio * 100).toFixed(1)}%`;
    bar.className = ratio > 0.55
      ? 'h-full bg-emerald-400 transition-all'
      : ratio > 0.27
        ? 'h-full bg-amber-400 transition-all'
        : 'h-full bg-rose-500 transition-all fuse-danger';
    document.getElementById('battle-timer-sec').textContent = `${(remMs / 1000).toFixed(1)}s`;
    document.getElementById('battle-hit-zone').textContent =
      ratio >= 0.65 ? '🔥 Critical Zone' : ratio >= 0.3 ? '⚡ Normal Hit' : '🛡️ Weak Hit';
  }

  function startCountdown(state, callbacks) {
    state.questionStartMs = performance.now();
    state.questionTimerRef = setInterval(() => {
      const rem = BATTLE_TIME_LIMIT_MS - (performance.now() - state.questionStartMs);
      if (rem <= 0) {
        updateTimerUI(0); clearInterval(state.questionTimerRef); handleTimeout(state, callbacks);
      } else updateTimerUI(rem);
    }, 80);
  }

  function renderQuestion(state, callbacks) {
    clearInterval(state.questionTimerRef);
    if (state.enemyHp <= 0 || state.petHp <= 0 || state.battleIndex >= state.battleQuestions.length) {
      finishSession(state, callbacks);
      return;
    }
    const q = state.battleQuestions[state.battleIndex];
    state.turnBusy = false;
    state.questionStartMs = performance.now();
    syncUltimateBtn(state);

    document.getElementById('battle-turn-label').textContent =
      `Gelombang ${state.battleIndex + 1} / ${state.battleQuestions.length}`;
    document.getElementById('battle-question-text').textContent = q.question;
    document.getElementById('battle-feedback').classList.add('hidden');
    PetBattleAPI.bindSafeCardImage(document.getElementById('battle-question-img'), q.imageUrl);

    const esc = PetBattleAPI.escapeHtml;
    const letters = ['A', 'B', 'C', 'D'];
    const choiceWrap = document.getElementById('battle-choices');
    choiceWrap.innerHTML = q.choices.map((txt, idx) => `
      <button type="button" data-idx="${idx}" class="choice-btn choice-c${idx % 4} flex items-center gap-3 text-sm">
        <span class="w-7 h-7 rounded-lg bg-black/25 text-white grid place-items-center text-xs font-extrabold shrink-0">${letters[idx] || idx + 1}</span>
        <span>${esc(txt)}</span>
      </button>
    `).join('');

    choiceWrap.querySelectorAll('.choice-btn').forEach((btn) => {
      btn.addEventListener('click', () => answerQuestion(state, Number(btn.getAttribute('data-idx')), callbacks));
    });

    updateTimerUI(BATTLE_TIME_LIMIT_MS);
    startCountdown(state, callbacks);
  }

  function handleTimeout(state, callbacks) {
    if (state.turnBusy) return;
    state.turnBusy = true;
    PetSprites.SoundFX.wrong();
    state.sessionTotal += 1;
    state.combo = 0;
    state.ultimateArmed = false;
    const comboEl = document.getElementById('battle-combo-badge');
    if (comboEl) comboEl.classList.add('hidden');
    state.petHp = Math.max(0, state.petHp - 1);
    syncArenaState(state);

    const fb = document.getElementById('battle-feedback');
    fb.textContent = 'Waktu 15 detik habis! Bos lawan menyerang (-1 HP).';
    fb.className = 'mt-3 px-3 py-2 rounded-xl bg-rose-950/90 border border-rose-400 text-xs font-bold text-rose-100';
    fb.classList.remove('hidden');

    const next = () => {
      state.battleIndex += 1;
      setTimeout(() => renderQuestion(state, callbacks), 600);
    };
    if (state.arenaScene) state.arenaScene.playEnemyAttack(next);
    else next();
  }

  async function answerQuestion(state, selectedIndex, callbacks) {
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
      const comboEl = document.getElementById('battle-combo-badge');

      if (res.isCorrect) {
        const useUlt = Boolean(state.ultimateArmed && ((state.mana || 0) >= 100 || (state.combo || 0) >= 3));
        if (useUlt) {
          PetSprites.SoundFX.ultimate?.();
          state.mana = 0;
          state.ultimateArmed = false;
        } else {
          PetSprites.SoundFX.hit();
          state.mana = Math.min(100, (state.mana || 0) + 20);
        }

        state.sessionCorrect += 1;
        state.combo = (state.combo || 0) + 1;
        if (state.combo >= 2) PetSprites.SoundFX.combo?.(state.combo);
        if (comboEl) {
          comboEl.textContent = state.combo >= 3 ? `🔥 FEVER x${state.combo}!` : `⚡ Combo x${state.combo}`;
          comboEl.classList.toggle('hidden', state.combo < 2);
        }
        buttons.forEach((b) => {
          if (Number(b.getAttribute('data-idx')) === selectedIndex) b.classList.add('anim-pop');
        });

        const stInfo = PetSprites.getEvolutionStage(state.exp);
        const hitZone = useUlt ? 'CRITICAL' : ratio >= 0.65 ? 'CRITICAL' : ratio >= 0.3 ? 'NORMAL' : 'WEAK';
        const baseMult = hitZone === 'CRITICAL' ? 1.35 : hitZone === 'NORMAL' ? 1.0 : 0.75;
        const dmg = Math.max(14, Math.round(stInfo.baseAtk * baseMult * (useUlt ? 1.8 : 1)));
        const pts = Math.round((res.score || 100) * 0.25) + (state.combo >= 2 ? 5 : 0);

        state.enemyHp = Math.max(0, state.enemyHp - dmg);
        state.points += pts;
        state.coins = (state.coins || 0) + pts;
        state.exp += 18;
        state.sessionPoints += pts;
        state.sessionExp += 18;
        if (callbacks.syncTopHud) callbacks.syncTopHud();

        fb.textContent = `${useUlt ? '⚡ ULTIMATE HIT!' : 'Mantap!'} -${dmg} HP Lawan (+${pts} Koin). ${res.explanation || ''}`;
        fb.className = 'mt-3 px-3 py-2 rounded-xl bg-emerald-950/90 border border-emerald-400 text-xs font-bold text-emerald-100 anim-pop';
        syncArenaState(state);
        const next = () => {
          state.battleIndex += 1;
          setTimeout(() => renderQuestion(state, callbacks), 650);
        };
        if (state.arenaScene) state.arenaScene.playPlayerAttack(dmg, hitZone, next, useUlt);
        else next();
      } else {
        PetSprites.SoundFX.wrong();
        state.combo = 0;
        state.ultimateArmed = false;
        if (comboEl) comboEl.classList.add('hidden');
        buttons.forEach((b) => {
          if (Number(b.getAttribute('data-idx')) === selectedIndex) b.classList.add('anim-shake');
        });
        state.petHp = Math.max(0, state.petHp - 1);
        fb.textContent = `Belum tepat (-1 HP). ${res.explanation || ''}`;
        fb.className = 'mt-3 px-3 py-2 rounded-xl bg-rose-950/90 border border-rose-400 text-xs font-bold text-rose-100 anim-shake';
        syncArenaState(state);
        const next = () => {
          state.battleIndex += 1;
          setTimeout(() => renderQuestion(state, callbacks), 750);
        };
        if (state.arenaScene) state.arenaScene.playEnemyAttack(next);
        else next();
      }
    } catch (err) {
      state.turnBusy = false;
      buttons.forEach((b) => { b.disabled = false; });
      startCountdown(state, callbacks);
      callbacks.setError(err.message || 'Gagal mengirim jawaban kuis ke server.');
    }
  }

  async function finishSession(state, callbacks) {
    clearInterval(state.questionTimerRef);
    const won = state.enemyHp <= 0 || (state.petHp > 0 && state.sessionCorrect >= Math.ceil(state.sessionTotal * 0.6));
    if (won) {
      state.wins += 1;
      state.points += 30;
      state.coins = (state.coins || 0) + 30;
      state.sessionPoints += 30;
      state.unlockedStage = Math.max(state.unlockedStage || 0, Math.min(2, state.enemyIdx + 1));
    }
    if (callbacks.syncTopHud) callbacks.syncTopHud();

    const endStage = PetSprites.getEvolutionStage(state.exp);
    const evolved = endStage.stage > state.startStage;
    if (evolved) PetSprites.SoundFX.evolve?.();
    else if (won) PetSprites.SoundFX.victory?.();

    await PetBattleAPI.saveProgress({
      externalUserId: state.userId,
      displayName: state.displayName,
      deckId: state.selectedDeckId,
      points: state.points,
      exp: state.exp,
      level: endStage.stage,
      clientState: callbacks.buildClientState
        ? callbacks.buildClientState()
        : { game: 'pet-battle', speciesId: state.speciesId, wins: state.wins },
    }).catch(() => null);

    const acc = state.sessionTotal > 0 ? Math.round((state.sessionCorrect / state.sessionTotal) * 100) : 0;
    const starsEl = document.getElementById('sum-stars');
    if (starsEl) starsEl.textContent = won ? (acc >= 85 ? '★★★' : '★★☆') : '★☆☆';
    document.getElementById('sum-title').textContent = evolved
      ? '✨ EVOLUSI BARU TERBUKA!'
      : won
        ? '🏆 Pertarungan Menang!'
        : 'Sesi Arena Selesai';
    document.getElementById('sum-pet-art').innerHTML =
      PetSprites.renderPetSvg(state.speciesId, endStage.stage, 152, won ? 'happy' : 'normal', state.equippedHat);
    document.getElementById('sum-stats').textContent =
      `Akurasi: ${state.sessionCorrect}/${state.sessionTotal} (${acc}%) • +${state.sessionPoints} Poin & Koin • +${state.sessionExp} EXP`;
    document.getElementById('sum-evo-note').textContent = evolved
      ? `Selamat! Monstermu berevolusi menjadi ${endStage.title}!`
      : endStage.title;
    callbacks.showScreen('screen-summary');
  }

  window.PetBattleSession = { startSession, syncUltimateBtn };
})();
