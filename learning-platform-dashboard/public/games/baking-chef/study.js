(function () {
  const { ChefAPI, ChefSprites } = window;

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
      callbacks.showScreen('screen-study');
      renderCard(state, callbacks);
    } catch (err) {
      callbacks.setError(err.message || 'Gagal memuat antrean Flashcard FSRS.');
    }
  }

  function renderCard(state, callbacks) {
    if (state.studyIndex >= state.studyQueue.length) {
      callbacks.onFinished();
      return;
    }
    const card = state.studyQueue[state.studyIndex];
    state.studyBusy = false;
    state.studyStartMs = performance.now();

    document.getElementById('study-counter').textContent =
      `Bahan ${state.studyIndex + 1} / ${state.studyQueue.length}`;
    document.getElementById('study-bar').style.width =
      `${Math.round((state.studyIndex / state.studyQueue.length) * 100)}%`;

    ChefAPI.bindSafeCardImage(document.getElementById('study-img'), card.imageUrl);
    document.getElementById('study-front').textContent = card.front;
    document.getElementById('study-back').textContent = card.back;
    document.getElementById('study-back-wrap').classList.add('hidden');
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
    if (rating === 'AGAIN') ChefSprites.SoundFX.wrong();
    else ChefSprites.SoundFX.good();

    try {
      await ChefAPI.submitReview({
        externalUserId: state.userId,
        displayName: state.displayName,
        itemId: card.id,
        rating,
        responseTimeMs,
      });

      const gain = rating === 'EASY' ? 14 : rating === 'GOOD' ? 10 : 6;
      state.points += gain;
      state.exp += 10;

      await ChefAPI.saveProgress({
        externalUserId: state.userId,
        displayName: state.displayName,
        deckId: state.selectedDeckId,
        points: state.points,
        exp: state.exp,
        level: Math.max(1, Math.floor(state.exp / 120) + 1),
        clientState: { game: 'baking-chef', lastRecipe: state.selectedRecipeId },
      }).catch(() => null);

      if (rating === 'AGAIN' && !card._retried) {
        state.studyQueue.push({ ...card, _retried: true });
      }

      setTimeout(() => {
        state.studyIndex += 1;
        renderCard(state, callbacks);
      }, 350);
    } catch (err) {
      state.studyBusy = false;
      callbacks.setError(err.message || 'Gagal menyimpan review kartu.');
    }
  }

  window.ChefStudySession = { startSession, renderCard, rateCard };
})();
