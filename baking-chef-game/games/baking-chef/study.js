(function () {
  const { ChefAPI, ChefSprites, ChefCatalog } = window;

  async function startSession(state, callbacks) {
    callbacks.setError(null);
    try {
      const dueData = await ChefAPI.fetchDueQueue(state.userId, state.selectedDeckId);
      const rawQueue = Array.isArray(dueData?.deckQueue) && dueData.deckQueue.length > 0
        ? dueData.deckQueue
        : [...(dueData?.due || []), ...(dueData?.new || [])];
      const flashcards = state.items.filter((i) => i.type === 'FLASHCARD');
      const byId = new Map(flashcards.map((f) => [f.id, f]));

      state.studyQueue = rawQueue
        .map((entry) => {
          const obj = entry.item || entry;
          const full = byId.get(obj.id) || obj;
          return {
            id: full.id,
            front: full.front,
            back: full.back,
            tags: Array.isArray(full.tags) ? full.tags : [],
            imageUrl: ChefAPI.normalizeMediaUrl(full.imageUrl, 'image'),
            audioUrl: ChefAPI.normalizeMediaUrl(full.audioUrl, 'audio'),
            preview: entry.preview || { AGAIN: '1 mnt', HARD: '5 mnt', GOOD: '1 hari', EASY: '3 hari' },
          };
        })
        .filter((c) => c.front && c.back)
        .slice(0, 6);

      if (state.studyQueue.length === 0) {
        callbacks.setError('Deck ini belum memiliki kartu Flashcard.');
        return;
      }

      state.studyIndex = 0;
      state.studyReviewedCount = 0;
      state.studyCoinsEarned = 0;
      state.studyBoostEarned = 0;
      document.getElementById('study-active-wrap').classList.remove('hidden');
      document.getElementById('study-complete-box').classList.add('hidden');

      callbacks.showScreen('screen-study');
      renderCard(state, callbacks);
    } catch (err) {
      callbacks.setError(err.message || 'Gagal memuat antrean Flashcard FSRS.');
    }
  }

  function revealCard(state) {
    const flipEl = document.getElementById('study-flip-card');
    if (!flipEl || flipEl.classList.contains('is-flipped')) return;
    window.ChefAudio?.SFX?.flip();
    flipEl.classList.add('is-flipped');
    document.getElementById('btn-study-reveal').classList.add('hidden');
    document.getElementById('study-rate-row').classList.remove('hidden');
  }

  function renderCard(state) {
    if (state.studyIndex >= state.studyQueue.length) {
      finishStudySession(state);
      return;
    }
    const card = state.studyQueue[state.studyIndex];
    state.studyBusy = false;
    state.studyStartMs = performance.now();

    document.getElementById('study-counter').textContent =
      `Bahan ${state.studyIndex + 1} / ${state.studyQueue.length}`;
    document.getElementById('study-bar').style.width =
      `${Math.round((state.studyIndex / state.studyQueue.length) * 100)}%`;
    document.getElementById('study-boost-pill').textContent =
      `✨ Boost ${state.clientState.flavorBoost}%`;

    const tagLabel = (card.tags && card.tags[0]) ? card.tags[0] : 'Ingredient';
    document.getElementById('study-tag').textContent = tagLabel;

    ChefAPI.bindSafeCardImage(document.getElementById('study-img'), card.imageUrl);
    document.getElementById('study-front').textContent = card.front;
    document.getElementById('study-back-front').textContent = card.front;
    document.getElementById('study-back').textContent = card.back;

    const flipEl = document.getElementById('study-flip-card');
    flipEl.classList.remove('is-flipped');
    document.getElementById('btn-study-reveal').classList.remove('hidden');
    document.getElementById('study-rate-row').classList.add('hidden');

    document.getElementById('bc-iv-again').textContent = card.preview?.AGAIN || '1 mnt';
    document.getElementById('bc-iv-hard').textContent = card.preview?.HARD || '5 mnt';
    document.getElementById('bc-iv-good').textContent = card.preview?.GOOD || '1 hari';
    document.getElementById('bc-iv-easy').textContent = card.preview?.EASY || '3 hari';
  }

  async function rateCard(state, rating, callbacks) {
    if (state.studyBusy) return;
    const card = state.studyQueue[state.studyIndex];
    if (!card) return;
    state.studyBusy = true;

    const responseTimeMs = Math.round(performance.now() - state.studyStartMs);
    if (rating === 'AGAIN') window.ChefAudio?.SFX?.wrong();
    else window.ChefAudio?.SFX?.good();

    try {
      await ChefAPI.submitReview({
        externalUserId: state.userId,
        displayName: state.displayName,
        itemId: card.id,
        rating,
        responseTimeMs,
      });

      const gain = rating === 'EASY' ? 14 : rating === 'GOOD' ? 10 : 6;
      const coinGain = rating === 'EASY' ? 6 : rating === 'GOOD' ? 4 : 2;
      const boostGain = rating === 'AGAIN' ? 10 : 20;

      state.points += gain;
      state.exp += 10;
      state.clientState.coins += coinGain;
      state.clientState.flavorBoost = Math.min(100, (state.clientState.flavorBoost || 0) + boostGain);
      state.studyReviewedCount += 1;
      state.studyCoinsEarned += coinGain;
      state.studyBoostEarned += boostGain;

      const rank = ChefCatalog.getRankForExp(state.exp);
      await ChefAPI.saveProgress({
        externalUserId: state.userId,
        displayName: state.displayName,
        deckId: state.selectedDeckId,
        points: state.points,
        exp: state.exp,
        level: rank.level,
        clientState: { ...state.clientState, lastRecipe: state.selectedRecipeId },
      }).catch(() => null);

      callbacks.syncHud?.();

      if (rating === 'AGAIN' && !card._retried) {
        state.studyQueue.push({ ...card, _retried: true });
      }

      setTimeout(() => {
        state.studyIndex += 1;
        renderCard(state, callbacks);
      }, 320);
    } catch (err) {
      state.studyBusy = false;
      callbacks.setError(err.message || 'Gagal menyimpan review kartu.');
    }
  }

  function finishStudySession(state) {
    window.ChefAudio?.SFX?.boost();
    document.getElementById('study-bar').style.width = '100%';
    document.getElementById('study-boost-pill').textContent = `✨ Boost ${state.clientState.flavorBoost}%`;
    document.getElementById('study-active-wrap').classList.add('hidden');
    document.getElementById('study-complete-box').classList.remove('hidden');
    document.getElementById('study-complete-stats').textContent =
      `${state.studyReviewedCount} bahan dipelajari • +🪙${state.studyCoinsEarned} Koin • Flavor Boost sekarang ${state.clientState.flavorBoost}%!`;
  }

  window.ChefStudySession = { startSession, renderCard, revealCard, rateCard };
})();
