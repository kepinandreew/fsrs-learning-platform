(function (root) {
  'use strict';

  function createSession(order, dueQueue, localAttemptMap, orderBuilder) {
    const dueIds = (dueQueue || []).map((e) => (e.item ? e.item.id : e.id)).filter(Boolean);
    const steps = orderBuilder.pickSessionSteps(order, dueIds, localAttemptMap, Math.random);
    return {
      order,
      steps,
      stepIndex: 0,
      correct: 0,
      total: 0,
      combo: 0,
      maxCombo: 0,
      sessionScore: 0,
      missedItems: [],
      stepResults: [],
      boostUsedInStep: false,
      busy: false,
      startMs: Date.now(),
      stepStartMs: Date.now(),
    };
  }

  function resolveBoostEliminations(step, allItems) {
    const q = step && step.item;
    if (!q || !Array.isArray(step.displayChoices) || step.displayChoices.length < 3) return [];
    const flashcards = (allItems || []).filter((i) => i.type === 'FLASHCARD');
    const linked = q.sourceFlashcardId ? flashcards.find((f) => f.id === q.sourceFlashcardId) : null;
    const norm = (s) => String(s || '').trim().toLowerCase();

    let matchDisplayIdx = -1;
    if (linked) {
      matchDisplayIdx = step.displayChoices.findIndex(
        (c) => norm(c) === norm(linked.back) || norm(c) === norm(linked.front),
      );
    }
    if (matchDisplayIdx < 0 && Number.isInteger(q.correctIndex)) {
      matchDisplayIdx = step.choiceMap.indexOf(q.correctIndex);
    }
    if (matchDisplayIdx < 0) return [];

    const wrongIndices = step.displayChoices
      .map((_, i) => i)
      .filter((i) => i !== matchDisplayIdx);
    const maxToRemove = Math.min(2, Math.max(1, step.displayChoices.length - 2));
    return wrongIndices.slice(0, maxToRemove);
  }

  function finalizeKitchenSession(storeState, session, deps) {
    const { scoring, missions, customers, progress } = deps;
    const today = missions.getLocalDayKey();
    const order = session.order;
    const summary = scoring.computeSessionSummary(
      session.correct,
      session.total,
      session.maxCombo,
      order.baseCoinReward,
    );

    const prevLevel = scoring.getRankForExp(storeState.exp).level;
    storeState.exp += summary.exp;
    const rank = scoring.getRankForExp(storeState.exp);
    storeState.level = rank.level;

    const isRetry = Boolean(order && order.isRetry);
    // Update deck stars & baked counts (Menu Spesial & retry-missed tidak menyimpan bintang/hitungan masak)
    const isNewCakeInAlbum = !isRetry && !storeState.accountState.album.cakes.includes(order.cakeId);
    if (!order.isSpecial && !isRetry) {
      const prevStars = storeState.deckState.recipeStars[order.orderKey] || 0;
      storeState.deckState.recipeStars[order.orderKey] = Math.max(prevStars, summary.stars);
      storeState.deckState.bakedCounts[order.orderKey] = (storeState.deckState.bakedCounts[order.orderKey] || 0) + 1;
      storeState.deckState.lastOrder = order.orderKey;
    } else if (!isRetry) {
      storeState.deckState.bakedCounts.__special__ = (storeState.deckState.bakedCounts.__special__ || 0) + 1;
    }

    // Album koleksi
    if (!storeState.accountState.album.cakes.includes(order.cakeId)) {
      storeState.accountState.album.cakes.push(order.cakeId);
    }
    if (!storeState.accountState.album.customers.includes(order.customerId)) {
      storeState.accountState.album.customers.push(order.customerId);
    }

    // Coins + Level rewards
    storeState.accountState.coins += summary.coins;
    const levelRewards = scoring.collectNewLevelRewards(storeState.exp, storeState.accountState.levelRewards);
    let levelBonusCoins = 0;
    levelRewards.forEach((lr) => {
      storeState.accountState.levelRewards.push(lr.level);
      levelBonusCoins += lr.rewardCoins;
    });
    storeState.accountState.coins += levelBonusCoins;

    // Daily streak
    const streakRes = missions.advanceStreak(storeState.accountState.streak, today);
    storeState.accountState.streak = streakRes.streak;
    if (streakRes.bonusCoins > 0) storeState.accountState.coins += streakRes.bonusCoins;

    // Daily missions (retry-missed tidak dihitung sebagai masak kue baru atau 3 bintang resep utama)
    let m = storeState.accountState.missions;
    if (!isRetry) {
      m = missions.applyMissionEvent(m, 'bakeOrders', 1, today);
      if (summary.stars >= 3) m = missions.applyMissionEvent(m, 'threeStars', 1, today);
    }
    if (session.maxCombo >= 3) m = missions.applyMissionEvent(m, 'maxCombo3', 1, today);
    if (session.correct > 0) m = missions.applyMissionEvent(m, 'correctQuiz', session.correct, today);
    storeState.accountState.missions = m;

    // Unlock pelanggan baru (Dodo Bebek / Rara Rubah)
    const prevUnlocked = new Set(storeState.accountState.unlockedCustomers);
    const nextUnlocked = customers.evaluateUnlockedCustomers({
      recipeStars: storeState.deckState.recipeStars,
      bakedCounts: storeState.deckState.bakedCounts,
      bc: { acct: { unlockedCustomers: storeState.accountState.unlockedCustomers } },
    });
    // Juga cek total baked termasuk jika Menu Spesial baru selesai
    storeState.accountState.unlockedCustomers = nextUnlocked;
    const newlyUnlockedCustomers = nextUnlocked.filter((id) => !prevUnlocked.has(id));

    const payloadClientState = progress.buildClientStatePayload(storeState.accountState, storeState.deckState);

    return {
      summary,
      rank,
      leveledUp: rank.level > prevLevel,
      levelRewards,
      levelBonusCoins,
      streakRes,
      newlyUnlockedCustomers,
      isNewCakeInAlbum,
      payloadClientState,
    };
  }

  const api = { createSession, resolveBoostEliminations, finalizeKitchenSession };
  root.ChefBC = root.ChefBC || {};
  root.ChefBC.recipeSession = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
