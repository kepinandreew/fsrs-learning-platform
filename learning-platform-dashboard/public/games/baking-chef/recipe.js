(function () {
  const { ChefAPI, ChefCatalog } = window;

  function ensureKitchenPhaser(state) {
    if (state.phaserGame) {
      setTimeout(() => state.phaserGame.scale.refresh(), 50);
      return;
    }
    const host = document.getElementById('phaser-kitchen-canvas');
    const rect = host.getBoundingClientRect();
    window.onKitchenReady = (scene) => {
      state.kitchenScene = scene;
      syncKitchenScene(state, 'normal', false);
    };
    state.phaserGame = new Phaser.Game({
      type: Phaser.AUTO,
      parent: 'phaser-kitchen-canvas',
      width: Math.max(300, Math.round(rect.width) || 640),
      height: Math.max(240, Math.round(rect.height) || 300),
      backgroundColor: '#fff3e6',
      scale: { mode: Phaser.Scale.RESIZE, autoCenter: Phaser.Scale.NO_CENTER },
      scene: [window.KitchenScene],
    });
  }

  function syncKitchenScene(state, mood, completed) {
    if (!state.kitchenScene) return;
    const recipe = ChefCatalog.getRecipeById(state.selectedRecipeId);
    const total = Math.max(1, state.recipeSteps.length);
    const ratio = state.recipeSteps.length > 0 ? state.stepIndex / total : 0;
    state.kitchenScene.setKitchenState({
      mood: mood || 'normal',
      fillRatio: completed ? 1 : ratio,
      recipeTitle: recipe.title,
      recipeId: recipe.id,
      completed: Boolean(completed),
      hatId: state.clientState.equippedHat,
      themeId: state.clientState.equippedTheme,
      combo: state.combo || 0,
    });
  }

  async function startSession(state, callbacks) {
    clearInterval(state.elapsedTimerRef);
    if (state.items.length === 0) await callbacks.refreshDeckData();

    const quizzes = state.items.filter(
      (i) => i.type === 'MULTIPLE_CHOICE' && Array.isArray(i.choices) && i.choices.length >= 2,
    );
    if (quizzes.length === 0) {
      callbacks.setError('Deck ini belum memiliki soal Multiple Choice.');
      callbacks.showScreen('screen-menu');
      return;
    }

    const flashcards = state.items.filter((i) => i.type === 'FLASHCARD');
    const fcById = new Map(flashcards.map((f) => [f.id, f]));
    const recipe = ChefCatalog.getRecipeById(state.selectedRecipeId);

    const ordered = [];
    recipe.ingredients.forEach((ingName) => {
      const match = quizzes.find((q) => {
        const linked = q.sourceFlashcardId ? fcById.get(q.sourceFlashcardId) : null;
        return (
          (linked && String(linked.front).toLowerCase() === ingName.toLowerCase()) ||
          String(q.question).toLowerCase().includes(ingName.toLowerCase())
        );
      });
      if (match && !ordered.includes(match)) ordered.push(match);
    });
    quizzes.forEach((q) => {
      if (ordered.length < 5 && !ordered.includes(q)) ordered.push(q);
    });

    state.recipeSteps = ordered.slice(0, 5);
    state.stepIndex = 0;
    state.sessionScore = 0;
    state.sessionCorrect = 0;
    state.sessionTotal = 0;
    state.combo = 0;
    state.maxCombo = 0;
    state.boostUsedInStep = false;
    state.sessionStartMs = performance.now();

    document.getElementById('kitchen-elapsed').textContent = '00:00';
    document.getElementById('kitchen-combo-badge').classList.add('hidden');
    document.getElementById('phaser-kitchen-canvas').classList.remove('fever-glow');

    state.elapsedTimerRef = setInterval(() => {
      const sec = Math.floor((performance.now() - state.sessionStartMs) / 1000);
      const mm = String(Math.floor(sec / 60)).padStart(2, '0');
      const ss = String(sec % 60).padStart(2, '0');
      document.getElementById('kitchen-elapsed').textContent = `${mm}:${ss}`;
    }, 500);

    callbacks.showScreen('screen-kitchen');
    ensureKitchenPhaser(state);
    setTimeout(() => syncKitchenScene(state, 'normal', false), 70);
    renderStep(state, callbacks);
  }

  function renderStepDots(state) {
    const wrap = document.getElementById('kitchen-step-dots');
    if (!wrap) return;
    wrap.innerHTML = state.recipeSteps.map((_s, idx) => {
      if (idx < state.stepIndex) {
        return '<span class="w-5 h-5 rounded-full bg-[#10b981] text-white text-[10px] font-extrabold grid place-items-center">✓</span>';
      }
      if (idx === state.stepIndex) {
        return `<span class="w-5 h-5 rounded-full bg-[#ff5d8f] text-white text-[10px] font-extrabold grid place-items-center anim-pop">${idx + 1}</span>`;
      }
      return `<span class="w-5 h-5 rounded-full bg-[#f3d5c6] text-[#7c2d12] text-[10px] font-extrabold grid place-items-center">${idx + 1}</span>`;
    }).join('');
  }

  function updateBoostButton(state) {
    const btn = document.getElementById('btn-use-boost');
    if (!btn) return;
    const boost = state.clientState.flavorBoost || 0;
    btn.disabled = state.stepBusy || state.boostUsedInStep || boost < 50;
    btn.textContent = state.boostUsedInStep
      ? '✨ Bumbu Ajaib Aktif!'
      : `✨ Bumbu Ajaib 50/50 (${boost}%)`;
  }

  function renderStep(state, callbacks) {
    if (state.stepIndex >= state.recipeSteps.length) {
      finishSession(state, callbacks);
      return;
    }
    const q = state.recipeSteps[state.stepIndex];
    state.stepBusy = false;
    state.boostUsedInStep = false;
    state.stepStartMs = performance.now();

    document.getElementById('kitchen-score-badge').textContent = `${state.points} pts`;
    document.getElementById('kitchen-step-label').textContent =
      `Langkah ${state.stepIndex + 1} / ${state.recipeSteps.length}`;
    document.getElementById('kitchen-question').textContent = q.question;
    document.getElementById('kitchen-feedback').classList.add('hidden');
    renderStepDots(state);
    updateBoostButton(state);

    const esc = ChefAPI.escapeHtml;
    const letters = ['A', 'B', 'C', 'D'];
    const badgeColors = [
      'bg-[#ffe4ec] text-[#be123c] border-[#fda4af]',
      'bg-[#fef3c7] text-[#b45309] border-[#fcd34d]',
      'bg-[#d1fae5] text-[#047857] border-[#6ee7b7]',
      'bg-[#e0f2fe] text-[#0369a1] border-[#7dd3fc]',
    ];
    const wrap = document.getElementById('kitchen-choices');
    wrap.innerHTML = q.choices.map((c, idx) => `
      <button type="button" data-idx="${idx}" class="ing-btn flex items-center gap-2.5 text-sm">
        <span class="w-7 h-7 rounded-xl border ${badgeColors[idx % badgeColors.length]} grid place-items-center text-xs font-extrabold shrink-0">${letters[idx] || idx + 1}</span>
        <span class="leading-tight">${esc(c)}</span>
      </button>
    `).join('');

    wrap.querySelectorAll('.ing-btn').forEach((btn) => {
      btn.addEventListener('click', () => selectOption(state, Number(btn.getAttribute('data-idx')), callbacks));
    });
  }

  function applyFlavorBoost(state, callbacks) {
    if (state.stepBusy || state.boostUsedInStep) return;
    if ((state.clientState.flavorBoost || 0) < 50) return;

    const q = state.recipeSteps[state.stepIndex];
    if (!q || !Array.isArray(q.choices) || q.choices.length < 2) return;

    state.clientState.flavorBoost = Math.max(0, state.clientState.flavorBoost - 50);
    state.boostUsedInStep = true;
    window.ChefAudio?.SFX?.boost();
    callbacks.syncHud?.();
    updateBoostButton(state);

    if (state.kitchenScene && state.kitchenScene.playFlavorBoost) {
      state.kitchenScene.playFlavorBoost();
    }

    // Jika soal terhubung dengan Flashcard di deck ini, eliminasi 2 pilihan salah secara aman (50/50)
    const flashcards = state.items.filter((i) => i.type === 'FLASHCARD');
    const linked = q.sourceFlashcardId ? flashcards.find((f) => f.id === q.sourceFlashcardId) : null;
    const norm = (s) => String(s || '').trim().toLowerCase();
    const matchedIdx = linked
      ? q.choices.findIndex((c) => norm(c) === norm(linked.back) || norm(c) === norm(linked.front))
      : -1;

    if (matchedIdx >= 0 && q.choices.length >= 3) {
      const buttons = Array.from(document.querySelectorAll('#kitchen-choices .ing-btn'));
      const wrongButtons = buttons.filter((b) => Number(b.getAttribute('data-idx')) !== matchedIdx);
      wrongButtons.slice(0, Math.min(2, Math.max(1, buttons.length - 2))).forEach((b) => {
        b.disabled = true;
        b.classList.add('is-eliminated');
      });
    }

    const fb = document.getElementById('kitchen-feedback');
    if (fb) {
      fb.textContent = matchedIdx >= 0
        ? '✨ Bumbu Ajaib aktif! 2 pilihan salah disingkirkan + bonus Poin 2x!'
        : '✨ Bumbu Ajaib aktif! Bonus Poin 2x & Perisai Streak untuk langkah ini!';
      fb.className = 'px-3.5 py-2.5 rounded-2xl bg-sky-50 border-2 border-sky-300 text-xs font-extrabold text-sky-800 anim-pop';
      fb.classList.remove('hidden');
    }
  }

  async function selectOption(state, selectedIndex, callbacks) {
    if (state.stepBusy) return;
    state.stepBusy = true;
    updateBoostButton(state);

    const q = state.recipeSteps[state.stepIndex];
    const responseTimeMs = Math.round(performance.now() - state.stepStartMs);
    const buttons = document.querySelectorAll('#kitchen-choices .ing-btn');
    buttons.forEach((b) => (b.disabled = true));

    try {
      const res = await ChefAPI.submitQuiz({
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

      const fb = document.getElementById('kitchen-feedback');
      fb.classList.remove('hidden');

      const comboEl = document.getElementById('kitchen-combo-badge');
      const canvasHost = document.getElementById('phaser-kitchen-canvas');

      if (res.isCorrect) {
        window.ChefAudio?.SFX?.good();
        state.sessionCorrect += 1;
        state.combo = (state.combo || 0) + 1;
        state.maxCombo = Math.max(state.maxCombo || 0, state.combo);
        if (state.combo >= 2) window.ChefAudio?.SFX?.combo(state.combo);

        if (comboEl) {
          comboEl.textContent = state.combo >= 3 ? `🔥 Fever x${state.combo}!` : `✨ Streak x${state.combo}!`;
          comboEl.classList.toggle('hidden', state.combo < 2);
        }
        if (canvasHost) canvasHost.classList.toggle('fever-glow', state.combo >= 3);

        buttons.forEach((b) => {
          if (Number(b.getAttribute('data-idx')) === selectedIndex) b.classList.add('anim-pop');
        });

        const feverBonus = state.combo >= 3 ? 5 : 0;
        const basePts = Math.round((res.score || 100) * 0.25) + feverBonus;
        const pts = state.boostUsedInStep ? basePts * 2 : basePts;
        state.points += pts;
        state.exp += 18;
        state.sessionScore += pts;

        fb.textContent = `Tepat sekali! Bahan dimasukkan ke mangkuk (+${pts} pts). ${res.explanation || ''}`;
        fb.className = 'px-3.5 py-2.5 rounded-2xl bg-emerald-50 border-2 border-emerald-300 text-xs font-extrabold text-emerald-800 anim-pop';

        state.stepIndex += 1;
        const isLast = state.stepIndex >= state.recipeSteps.length;
        syncKitchenScene(state, 'happy', false);
        const rightText = q.choices[res.correctIndex] || 'Bahan';

        const proceedNext = () => {
          if (isLast && state.kitchenScene && state.kitchenScene.playBakeClimax) {
            state.kitchenScene.playBakeClimax(() => setTimeout(() => renderStep(state, callbacks), 700));
          } else {
            setTimeout(() => renderStep(state, callbacks), 380);
          }
        };

        if (state.kitchenScene) {
          state.kitchenScene.playAddIngredient(rightText, proceedNext);
        } else {
          setTimeout(proceedNext, 500);
        }
      } else {
        window.ChefAudio?.SFX?.wrong();
        if (!state.boostUsedInStep) {
          state.combo = 0;
          if (comboEl) comboEl.classList.add('hidden');
          if (canvasHost) canvasHost.classList.remove('fever-glow');
        }

        buttons.forEach((b) => {
          if (Number(b.getAttribute('data-idx')) === selectedIndex) b.classList.add('anim-shake');
        });
        fb.textContent = `Ups, hampir tepat! Jawaban benar: "${q.choices[res.correctIndex]}". ${res.explanation || ''}`;
        fb.className = 'px-3.5 py-2.5 rounded-2xl bg-rose-50 border-2 border-rose-300 text-xs font-extrabold text-rose-700 anim-shake';
        syncKitchenScene(state, 'oops', false);
        if (state.kitchenScene && state.kitchenScene.playWrongIngredient) {
          state.kitchenScene.playWrongIngredient();
        }
        state.stepIndex += 1;
        const isLast = state.stepIndex >= state.recipeSteps.length;
        setTimeout(() => {
          if (isLast && state.kitchenScene && state.kitchenScene.playBakeClimax) {
            state.kitchenScene.playBakeClimax(() => setTimeout(() => renderStep(state, callbacks), 700));
          } else {
            renderStep(state, callbacks);
          }
        }, 1050);
      }
    } catch (err) {
      state.stepBusy = false;
      buttons.forEach((b) => {
        if (!b.classList.contains('is-eliminated')) b.disabled = false;
      });
      updateBoostButton(state);
      callbacks.setError(err.message || 'Gagal memvalidasi jawaban resep.');
    }
  }

  async function finishSession(state, callbacks) {
    clearInterval(state.elapsedTimerRef);
    const recipe = ChefCatalog.getRecipeById(state.selectedRecipeId);
    const customer = ChefCatalog.CUSTOMERS[recipe.customerId] || ChefCatalog.CUSTOMERS.bear;

    const acc = state.sessionTotal > 0 ? Math.round((state.sessionCorrect / state.sessionTotal) * 100) : 0;
    const starCount = acc >= 85 ? 3 : acc >= 55 ? 2 : 1;
    const coinReward = Math.round(recipe.coinReward * (starCount === 3 ? 1.2 : starCount === 2 ? 0.9 : 0.6)) + (state.maxCombo >= 3 ? 8 : 0);
    const expGain = state.sessionCorrect * 18 + 15;

    state.clientState.coins = (state.clientState.coins || 0) + coinReward;
    state.clientState.recipeStars[recipe.id] = Math.max(state.clientState.recipeStars[recipe.id] || 0, starCount);
    state.clientState.bakedCounts[recipe.id] = (state.clientState.bakedCounts[recipe.id] || 0) + 1;
    state.clientState.lastRecipe = recipe.id;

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

    callbacks.syncHud?.();

    const quotePool = starCount === 3 ? customer.happyQuotes : starCount === 2 ? customer.okQuotes : customer.tryQuotes;
    const quote = quotePool[Math.floor(Math.random() * quotePool.length)];
    const starsHtml = [1, 2, 3].map((i) =>
      i <= starCount
        ? '<span class="anim-pop inline-block drop-shadow">⭐</span>'
        : '<span class="opacity-30 inline-block">⭐</span>',
    ).join('');

    document.getElementById('sum-stars-row').innerHTML = starsHtml;
    document.getElementById('sum-customer-art').innerHTML = window.ChefSprites.renderCustomerHtml(customer.id, 92);
    document.getElementById('sum-customer-name').textContent = customer.name;
    document.getElementById('sum-customer-quote').textContent = `"${quote}"`;
    document.getElementById('sum-cake-art').innerHTML = window.ChefSprites.renderCakeHtml(recipe.id, 118);

    const titleMood = starCount === 3 ? 'Sempurna!' : starCount === 2 ? 'Lezat Sekali!' : 'Ayo Coba Lagi!';
    document.getElementById('sum-recipe-title').textContent = `${recipe.title} — ${titleMood}`;
    document.getElementById('sum-stats').textContent =
      `Ketepatan Resep: ${state.sessionCorrect}/${state.sessionTotal} (${acc}%) • Streak Terbaik x${state.maxCombo || 1} • +${state.sessionScore} Poin`;

    document.getElementById('sum-coins-gain').textContent = `+🪙 ${coinReward} Koin`;
    document.getElementById('sum-exp-gain').textContent = `+⭐ ${expGain} EXP`;
    document.getElementById('sum-rank-badge').textContent = `Lv.${rank.level} ${rank.title}`;

    window.ChefAudio?.SFX?.coin();
    callbacks.showScreen('screen-summary');
  }

  window.ChefRecipeSession = { startSession, applyFlavorBoost };
})();
