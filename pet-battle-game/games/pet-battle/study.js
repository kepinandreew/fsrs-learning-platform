(function () {
  const { PetBattleAPI, PetSprites } = window;

  async function startSession(state, callbacks) {
    callbacks.setError(null);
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
        callbacks.setError('Deck ini belum memiliki kartu Flashcard aktif.');
        return;
      }

      state.studyIndex = 0;
      callbacks.showScreen('screen-study');
      renderCard(state, callbacks);
    } catch (err) {
      callbacks.setError(err.message || 'Gagal memuat jadwal Flashcard FSRS dari server.');
    }
  }

  function revealCurrentCard() {
    const flipEl = document.getElementById('study-flip-card');
    if (flipEl && flipEl.classList.contains('is-flipped')) return;
    PetSprites.SoundFX.flip();
    if (flipEl) flipEl.classList.add('is-flipped');
    document.getElementById('btn-reveal-card').classList.add('hidden');
    document.getElementById('study-rating-row').classList.remove('hidden');
  }

  function renderCard(state, callbacks) {
    clearInterval(state.studyTimerRef);
    const total = state.studyQueue.length;
    if (state.studyIndex >= total) {
      callbacks.onFinished();
      return;
    }

    const card = state.studyQueue[state.studyIndex];
    const stInfo = PetSprites.getEvolutionStage(state.exp);
    state.studyBusy = false;
    state.studyStartMs = performance.now();

    document.getElementById('study-step-text').textContent = `Kartu ${state.studyIndex + 1}/${total}`;
    document.getElementById('study-progress-fill').style.width = `${Math.round((state.studyIndex / total) * 100)}%`;
    document.getElementById('study-exp-badge').textContent = `${state.exp} EXP`;
    const manaBadge = document.getElementById('study-mana-badge');
    if (manaBadge) manaBadge.textContent = `⚡ Mana ${state.mana || 0}%`;
    document.getElementById('study-timer-text').textContent = '00:00';

    state.studyTimerRef = setInterval(() => {
      const sec = Math.floor((performance.now() - state.studyStartMs) / 1000);
      const mm = String(Math.floor(sec / 60)).padStart(2, '0');
      const ss = String(sec % 60).padStart(2, '0');
      document.getElementById('study-timer-text').textContent = `${mm}:${ss}`;
    }, 500);

    const flipEl = document.getElementById('study-flip-card');
    if (flipEl) flipEl.classList.remove('is-flipped');

    PetBattleAPI.bindSafeCardImage(document.getElementById('study-card-img'), card.imageUrl);
    document.getElementById('study-front').textContent = card.front;
    const backWord = document.getElementById('study-back-word');
    if (backWord) backWord.textContent = card.front;
    document.getElementById('study-back').textContent = card.back;
    document.getElementById('btn-reveal-card').classList.remove('hidden');
    document.getElementById('study-rating-row').classList.add('hidden');
    document.getElementById('study-status-msg').textContent =
      'Ketuk kartu untuk membalik 3D & kumpulkan Mana Ultimate!';

    document.getElementById('iv-again').textContent = card.preview?.AGAIN || '1 mnt';
    document.getElementById('iv-hard').textContent = card.preview?.HARD || '5 mnt';
    document.getElementById('iv-good').textContent = card.preview?.GOOD || '1 hari';
    document.getElementById('iv-easy').textContent = card.preview?.EASY || '3 hari';

    document.getElementById('study-pet-mascot').innerHTML =
      PetSprites.renderPetSvg(state.speciesId, stInfo.stage, 144, 'normal', state.equippedHat);
  }

  async function rateCard(state, rating, callbacks) {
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
      const manaGain = rating === 'AGAIN' ? 15 : 30;
      state.exp += expGain;
      state.points += expGain;
      state.coins = (state.coins || 0) + expGain;
      state.mana = Math.min(100, (state.mana || 0) + manaGain);
      if (callbacks.syncTopHud) callbacks.syncTopHud();

      const manaBadge = document.getElementById('study-mana-badge');
      if (manaBadge) manaBadge.textContent = `⚡ Mana ${state.mana}%`;

      const stInfo = PetSprites.getEvolutionStage(state.exp);
      document.getElementById('study-pet-mascot').innerHTML =
        PetSprites.renderPetSvg(state.speciesId, stInfo.stage, 144, rating === 'AGAIN' ? 'normal' : 'happy', state.equippedHat);

      const c = res?.card;
      const nextText = c?.scheduledDays > 0 ? `${c.scheduledDays} hari lagi` : `${c?.scheduledMinutes || 1} mnt lagi`;
      document.getElementById('study-status-msg').textContent =
        `+${expGain} EXP & +${manaGain}% Mana! • Ulas lagi: ${nextText}`;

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
        clientState: callbacks.buildClientState ? callbacks.buildClientState() : { game: 'pet-battle', speciesId: state.speciesId, wins: state.wins },
      });

      setTimeout(() => {
        state.studyIndex += 1;
        renderCard(state, callbacks);
      }, 560);
    } catch (err) {
      state.studyBusy = false;
      callbacks.setError(err.message || 'Gagal menyimpan penilaian FSRS.');
    }
  }

  window.PetStudySession = { startSession, renderCard, rateCard, revealCurrentCard };
})();
