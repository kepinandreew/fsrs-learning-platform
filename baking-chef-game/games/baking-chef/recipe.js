(function () {
  const { ChefAPI, ChefSprites } = window;

  function ensureKitchenPhaser(state) {
    if (state.phaserGame) return;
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
      height: Math.max(240, Math.round(rect.height) || 280),
      backgroundColor: '#fef3c7',
      scale: { mode: Phaser.Scale.RESIZE, autoCenter: Phaser.Scale.NO_CENTER },
      scene: [window.KitchenScene],
    });
  }

  function syncKitchenScene(state, mood, completed) {
    if (!state.kitchenScene) return;
    const recipe = ChefSprites.RECIPES.find((r) => r.id === state.selectedRecipeId) || ChefSprites.RECIPES[0];
    const ratio = state.recipeSteps.length > 0 ? state.stepIndex / state.recipeSteps.length : 0;
    state.kitchenScene.setKitchenState({
      mood: mood || 'normal',
      fillRatio: completed ? 1 : ratio,
      recipeTitle: recipe.title,
      recipeId: recipe.id,
      completed: Boolean(completed),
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
    const recipe = ChefSprites.RECIPES.find((r) => r.id === state.selectedRecipeId) || ChefSprites.RECIPES[0];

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
    state.sessionStartMs = performance.now();

    document.getElementById('kitchen-elapsed').textContent = '00:00';
    state.elapsedTimerRef = setInterval(() => {
      const sec = Math.floor((performance.now() - state.sessionStartMs) / 1000);
      const mm = String(Math.floor(sec / 60)).padStart(2, '0');
      const ss = String(sec % 60).padStart(2, '0');
      document.getElementById('kitchen-elapsed').textContent = `${mm}:${ss}`;
    }, 500);

    callbacks.showScreen('screen-kitchen');
    ensureKitchenPhaser(state);
    setTimeout(() => syncKitchenScene(state, 'normal', false), 60);
    renderStep(state, callbacks);
  }

  function renderStep(state, callbacks) {
    if (state.stepIndex >= state.recipeSteps.length) {
      finishSession(state, callbacks);
      return;
    }
    const q = state.recipeSteps[state.stepIndex];
    state.stepBusy = false;
    state.stepStartMs = performance.now();

    document.getElementById('kitchen-score-badge').textContent = `SCORE: ${state.points} pts`;
    document.getElementById('kitchen-step-label').textContent =
      `Langkah Resep ${state.stepIndex + 1} / ${state.recipeSteps.length}`;
    document.getElementById('kitchen-question').textContent = q.question;
    document.getElementById('kitchen-feedback').classList.add('hidden');

    const esc = ChefAPI.escapeHtml;
    const letters = ['A', 'B', 'C', 'D'];
    const wrap = document.getElementById('kitchen-choices');
    wrap.innerHTML = q.choices.map((c, idx) => `
      <button type="button" data-idx="${idx}" class="ing-btn flex items-center gap-2.5 text-sm">
        <span class="w-7 h-7 rounded-lg bg-orange-200 text-orange-950 grid place-items-center text-xs font-extrabold shrink-0">${letters[idx] || idx + 1}</span>
        <span>${esc(c)}</span>
      </button>
    `).join('');

    wrap.querySelectorAll('.ing-btn').forEach((btn) => {
      btn.addEventListener('click', () => selectOption(state, Number(btn.getAttribute('data-idx')), callbacks));
    });
  }

  async function selectOption(state, selectedIndex, callbacks) {
    if (state.stepBusy) return;
    state.stepBusy = true;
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
      if (res.isCorrect) {
        ChefSprites.SoundFX.good();
        state.sessionCorrect += 1;
        state.combo = (state.combo || 0) + 1;
        if (comboEl) {
          comboEl.textContent = `Streak x${state.combo}!`;
          comboEl.classList.toggle('hidden', state.combo < 2);
        }
        buttons.forEach((b) => {
          if (Number(b.getAttribute('data-idx')) === selectedIndex) b.classList.add('anim-pop');
        });
        const pts = Math.round((res.score || 100) * 0.25);
        state.points += pts;
        state.exp += 15;
        state.sessionScore += pts;

        fb.textContent = `Tepat sekali! Bahan dimasukkan ke adonan (+${pts} pts). ${res.explanation || ''}`;
        fb.className = 'mt-3 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800 anim-pop';

        state.stepIndex += 1;
        syncKitchenScene(state, 'happy', state.stepIndex >= state.recipeSteps.length);
        const rightText = q.choices[res.correctIndex] || 'Bahan';
        if (state.kitchenScene) {
          state.kitchenScene.playAddIngredient(rightText, () => setTimeout(() => renderStep(state, callbacks), 450));
        } else {
          setTimeout(() => renderStep(state, callbacks), 600);
        }
      } else {
        ChefSprites.SoundFX.wrong();
        state.combo = 0;
        if (comboEl) comboEl.classList.add('hidden');
        buttons.forEach((b) => {
          if (Number(b.getAttribute('data-idx')) === selectedIndex) b.classList.add('anim-shake');
        });
        fb.textContent = `Belum tepat. Jawaban benar: "${q.choices[res.correctIndex]}". ${res.explanation || ''}`;
        fb.className = 'mt-3 px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700 anim-shake';
        syncKitchenScene(state, 'oops', false);
        if (state.kitchenScene && state.kitchenScene.playWrongIngredient) {
          state.kitchenScene.playWrongIngredient();
        }
        state.stepIndex += 1;
        setTimeout(() => renderStep(state, callbacks), 1100);
      }
    } catch (err) {
      state.stepBusy = false;
      buttons.forEach((b) => {
        b.disabled = false;
      });
      callbacks.setError(err.message || 'Gagal memvalidasi jawaban resep.');
    }
  }

  async function finishSession(state, callbacks) {
    clearInterval(state.elapsedTimerRef);
    syncKitchenScene(state, 'happy', true);
    const recipe = ChefSprites.RECIPES.find((r) => r.id === state.selectedRecipeId) || ChefSprites.RECIPES[0];

    await ChefAPI.saveProgress({
      externalUserId: state.userId,
      displayName: state.displayName,
      deckId: state.selectedDeckId,
      points: state.points,
      exp: state.exp,
      level: Math.max(1, Math.floor(state.exp / 120) + 1),
      clientState: { game: 'baking-chef', lastRecipe: recipe.id },
    }).catch(() => null);

    const acc = state.sessionTotal > 0 ? Math.round((state.sessionCorrect / state.sessionTotal) * 100) : 0;
    const stars = acc >= 85 ? '★★★ Sempurna!' : acc >= 60 ? '★★☆ Lezat!' : '★☆☆ Terus Berlatih!';
    document.getElementById('sum-cake-art').innerHTML = ChefSprites.renderCakeSvg(recipe.id, 136);
    document.getElementById('sum-recipe-title').textContent = `${recipe.title} Matang! (${stars})`;
    document.getElementById('sum-stats').textContent =
      `Ketepatan Resep: ${state.sessionCorrect}/${state.sessionTotal} (${acc}%) • +${state.sessionScore} Poin`;
    callbacks.showScreen('screen-summary');
  }

  window.ChefRecipeSession = { startSession };
})();
