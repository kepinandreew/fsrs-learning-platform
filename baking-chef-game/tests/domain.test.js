'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const catalog = require('../src/data/catalog.js');
const customers = require('../src/data/customers.js');
const missions = require('../src/data/missions.js');
const deckProfiles = require('../src/data/deck-profiles.js');
const scoring = require('../src/domain/scoring.js');
const progress = require('../src/domain/progress.js');
const orderBuilder = require('../src/domain/order-builder.js');
const deckAdapter = require('../src/domain/deck-adapter.js');
const deckSync = require('../src/domain/deck-sync.js');
const studySession = require('../src/domain/study-session.js');
const recipeSession = require('../src/domain/recipe-session.js');

function makeQuiz(idx, extra) {
  return {
    id: `q-${String(idx).padStart(4, '0')}`,
    type: 'MULTIPLE_CHOICE',
    question: `Pertanyaan nomor ${idx}?`,
    choices: ['Pilihan A', 'Pilihan B', 'Pilihan C', 'Pilihan D'],
    correctIndex: 1,
    createdAt: `2026-10-01T00:${String(idx % 60).padStart(2, '0')}:00Z`,
    updatedAt: `2026-10-01T00:${String(idx % 60).padStart(2, '0')}:00Z`,
    ...(extra || {}),
  };
}

function makeCard(idx, extra) {
  return {
    id: `fc-${String(idx).padStart(4, '0')}`,
    type: 'FLASHCARD',
    front: `Word ${idx}`,
    back: `Arti ${idx}`,
    ...(extra || {}),
  };
}

test('7A.9 edge-case: empty deck', () => {
  const res = deckAdapter.adaptDeck({
    deck: { id: 'd-empty', title: 'Kosong' },
    items: [],
    unlockedCustomers: customers.STARTER_CUSTOMERS,
  });
  assert.equal(res.isEmpty, true);
  assert.equal(res.hasFlashcards, false);
  assert.equal(res.hasQuizzes, false);
  assert.equal(res.orders.length, 0);
});

test('7A.9 edge-case: flashcard-only & quiz-only decks', () => {
  const fcOnly = deckAdapter.adaptDeck({
    deck: { id: 'd-fc', title: 'Kartu Saja' },
    items: [makeCard(1), makeCard(2)],
  });
  assert.equal(fcOnly.hasFlashcards, true);
  assert.equal(fcOnly.hasQuizzes, false);
  assert.equal(fcOnly.orders.length, 0);

  const mcOnly = deckAdapter.adaptDeck({
    deck: { id: 'd-mc', title: 'Kuis Saja' },
    items: [makeQuiz(1), makeQuiz(2), makeQuiz(3)],
  });
  assert.equal(mcOnly.hasFlashcards, false);
  assert.equal(mcOnly.hasQuizzes, true);
  assert.ok(mcOnly.orders.length >= 2); // 1 group + Menu Spesial
});

test('7A.9 edge-case: single question deck -> Pesanan Mini + Menu Spesial', () => {
  const res = deckAdapter.adaptDeck({
    deck: { id: 'd-one', title: 'Satu Soal' },
    items: [makeQuiz(1)],
  });
  assert.equal(res.orders[0].isMini, true);
  assert.equal(res.orders[0].stepCount, 1);
  assert.equal(res.orders[1].isSpecial, true);
});

test('7A.9 edge-case: 2, 3, 5, 6 choices & malformed items skipped safely', () => {
  const items = [
    makeQuiz(1, { choices: ['Ya', 'Tidak'], correctIndex: 0 }),
    makeQuiz(2, { choices: ['A', 'B', 'C'], correctIndex: 2 }),
    makeQuiz(3, { choices: ['1', '2', '3', '4', '5'], correctIndex: 4 }),
    makeQuiz(4, { choices: ['1', '2', '3', '4', '5', '6'], correctIndex: 5 }),
    makeQuiz(5, { choices: ['OnlyOne'], correctIndex: 0 }), // invalid -> skip
    makeQuiz(6, { choices: ['A', 'B'], correctIndex: 9 }), // invalid -> skip
  ];
  const res = deckAdapter.adaptDeck({ deck: { id: 'd-var', title: 'Variasi' }, items });
  assert.equal(res.quizzes.length, 4);
  const steps = orderBuilder.pickSessionSteps(res.orders[0], [], {}, () => 0.42);
  assert.equal(steps.length, 4);
  steps.forEach((s) => {
    assert.equal(s.displayChoices.length, s.item.choices.length);
    const mappedCorrect = s.choiceMap.indexOf(s.item.correctIndex);
    assert.ok(mappedCorrect >= 0);
    assert.equal(s.displayChoices[mappedCorrect], s.item.choices[s.item.correctIndex]);
  });
});

test('7A.9 edge-case: 8 tags & >20 tags cap + untagged stability on item addition', () => {
  const tagged8 = [];
  for (let t = 0; t < 8; t++) {
    for (let k = 0; k < 4; k++) {
      tagged8.push(makeQuiz(t * 10 + k, { tags: [`Topik ${t}`] }));
    }
  }
  const r8 = deckAdapter.adaptDeck({ deck: { id: 'd-t8', title: '8 Tag' }, items: tagged8 });
  const regular8 = r8.orders.filter((o) => !o.isSpecial);
  assert.equal(regular8.length, 8);

  // Adding a new question to untagged deck preserves orderKey of earlier chunks
  const base12 = Array.from({ length: 12 }, (_, i) => makeQuiz(i + 1));
  const rBefore = deckAdapter.adaptDeck({ deck: { id: 'd-untag', title: 'Matematika' }, items: base12 });
  const rAfter = deckAdapter.adaptDeck({
    deck: { id: 'd-untag', title: 'Matematika' },
    items: [...base12, makeQuiz(99, { createdAt: '2026-12-01T00:00:00Z' })],
    prevDeckSig: rBefore.signature,
    prevOrderKeys: rBefore.orders.map((o) => o.orderKey),
  });
  assert.equal(rAfter.changed, true);
  assert.equal(rAfter.orders[0].orderKey, rBefore.orders[0].orderKey);
});

test('7A.9 edge-case: 500-item large deck + long text + emoji/math + media', () => {
  const large = Array.from({ length: 500 }, (_, i) =>
    makeQuiz(i + 1, {
      question: i === 0 ? '∑(x²) + 🧪 ' + 'Panjang '.repeat(40) : `Soal ${i}`,
      choices: i === 0
        ? ['Opsi panjang '.repeat(12), '½ × πr² 🚀', 'C', 'D']
        : ['A', 'B', 'C', 'D'],
    }),
  );
  const res = deckAdapter.adaptDeck({ deck: { id: 'd-500', title: 'Deck Besar' }, items: large });
  assert.equal(res.quizzes.length, 500);
  assert.equal(res.orders.filter((o) => !o.isSpecial).length, 50);
  assert.equal(res.orders[0].stepCount, 5);
});

test('7A.9 edge-case: full cursor pagination & delta sync merge', async () => {
  const pages = [
    { items: [makeQuiz(1), makeQuiz(2)], nextCursor: 'c2', serverTime: '2026-12-18T10:00:00Z' },
    { items: [makeQuiz(3)], nextCursor: null, serverTime: '2026-12-18T10:00:01Z' },
  ];
  let idx = 0;
  const mockApi = {
    async fetchItemsPage() { return pages[idx++]; },
    async fetchItemsDelta() {
      return {
        items: [{ ...makeQuiz(2), isActive: false }, makeQuiz(4)],
        serverTime: '2026-12-18T10:05:00Z',
      };
    },
  };
  const full = await deckSync.syncDeckItems(mockApi, 'd-pag', { forceFull: true });
  assert.equal(full.items.length, 3);
  const deltaMerged = deckSync.mergeItemsDelta(full.items, [
    { ...makeQuiz(2), isActive: false },
    makeQuiz(4),
  ]);
  assert.equal(deltaMerged.length, 3);
  assert.ok(deltaMerged.some((i) => i.id === 'q-0004'));
  assert.ok(!deltaMerged.some((i) => i.id === 'q-0002'));
});

test('7A.7 cross-deck account extraction, v2 migration & 20KB payload cap', () => {
  const rows = [
    {
      deckId: 'deck-a',
      points: 120,
      exp: 90,
      level: 1,
      updatedAt: '2026-12-10T00:00:00Z',
      clientState: {
        game: 'baking-chef',
        coins: 45,
        ownedHats: ['none', 'berry-bow'],
        equippedHat: 'berry-bow',
        recipeStars: { cupcake: 3 },
        bakedCounts: { cupcake: 2 },
      },
    },
    {
      deckId: 'deck-b',
      points: 200,
      exp: 150,
      level: 2,
      updatedAt: '2026-12-18T00:00:00Z',
      clientState: {
        game: 'baking-chef',
        bc: {
          v: 3,
          acct: { t: 1700000000000, coins: 99, flavorBoost: 60, ownedHats: ['none', 'berry-bow', 'gold-crown'], equippedHat: 'gold-crown' },
          deck: { lastOrder: 'ord_abc123', deckSig: '10_xyz' },
        },
        recipeStars: { ord_abc123: 2 },
        bakedCounts: { ord_abc123: 4 },
      },
    },
  ];
  const ext = progress.extractProgressState(rows, 'deck-a', '2026-12-18');
  assert.equal(ext.points, 200);
  assert.equal(ext.exp, 150);
  assert.equal(ext.level, 2);
  assert.equal(ext.account.coins, 99);
  assert.equal(ext.account.equippedHat, 'gold-crown');
  assert.equal(ext.deck.recipeStars.cupcake, 3);
  assert.ok(ext.account.unlockedCustomers.includes('duck')); // 2 + 4 = 6 >= 3 baked
  assert.ok(ext.account.unlockedCustomers.includes('fox')); // cupcake 3 star

  // Verify payload size well below 20KB even with 250 keys
  const hugeStars = {};
  for (let i = 0; i < 250; i++) hugeStars[`ord_${i}`] = 3;
  const payload = progress.buildClientStatePayload(ext.account, { recipeStars: hugeStars, bakedCounts: hugeStars, lastOrder: 'ord_1', deckSig: '500_sig' });
  const bytes = Buffer.byteLength(JSON.stringify(payload), 'utf8');
  assert.ok(bytes < 6000, `Expected < 6000 bytes, got ${bytes}`);
});

test('Scoring, missions determinism & streak rules', () => {
  assert.equal(scoring.computeQuizPoints(100, 3, true), 60);
  assert.deepEqual(scoring.computeSessionSummary(5, 5, 5, 25), { acc: 100, stars: 3, coins: 38, exp: 105 });
  assert.equal(scoring.getRankForExp(1800).level, 7);

  const m1 = missions.pickDailyMissions('2026-12-18').map((m) => m.id);
  const m2 = missions.pickDailyMissions('2026-12-18').map((m) => m.id);
  assert.deepEqual(m1, m2);
  assert.equal(m1.length, 3);

  const s1 = missions.advanceStreak({ count: 2, last: '2026-12-17' }, '2026-12-18');
  assert.equal(s1.streak.count, 3);
  assert.equal(s1.bonusCoins, 25);

  const sReset = missions.advanceStreak({ count: 5, last: '2026-12-15' }, '2026-12-18');
  assert.equal(sReset.streak.count, 1);
  assert.equal(sReset.bonusCoins, 0);
});

test('Legacy baking deck profile preserves cupcake/choco star keys', () => {
  const prof = deckProfiles.getDeckProfile('00000000-0000-4000-8000-000000000005');
  assert.ok(prof);
  const items = [
    makeQuiz(1, { question: 'Which word means Flour?' }),
    makeQuiz(2, { question: 'Which word means Chocolate?' }),
    makeQuiz(3, { question: 'Extra new quiz from DB?' }),
  ];
  const res = deckAdapter.adaptDeck({
    deck: { id: '00000000-0000-4000-8000-000000000005', title: 'Bakery Vocab' },
    items,
  });
  assert.ok(res.orders.some((o) => o.orderKey === 'cupcake'));
  assert.ok(res.orders.some((o) => o.orderKey === 'choco'));
  // Extra quiz added in DB still appears automatically!
  assert.ok(res.orders.some((o) => o.items.some((q) => q.id === 'q-0003')));
});


test('Study session queue + rating reward + Pantry boost', () => {
  const cards = [makeCard(1), makeCard(2)];
  const q = studySession.buildStudyQueue({ deckQueue: [] }, cards, null);
  assert.equal(q.length, 2);

  const st = {
    points: 0,
    exp: 0,
    level: 1,
    accountState: progress.normalizeAccountState(null, '2026-12-18'),
    deckState: progress.normalizeDeckState(null, 'cupcake'),
  };
  const { reward } = studySession.applyCardRatingResult(st, q[0], 'EASY', scoring, missions, progress);
  assert.equal(reward.coins, 6);
  assert.equal(reward.boost, 20);
  assert.equal(st.accountState.coins, 6);
  assert.equal(st.accountState.flavorBoost, 20);
});

test('Recipe session finalize updates stars, album, streak, missions & unlocks Dodo/Rara', () => {
  const order = {
    orderKey: 'ord_test',
    title: 'Hewan Air',
    cakeId: 'shortcake',
    customerId: 'bear',
    baseCoinReward: 30,
    isSpecial: false,
    items: [makeQuiz(1), makeQuiz(2), makeQuiz(3)],
  };
  const sess = recipeSession.createSession(order, [], {}, orderBuilder);
  assert.equal(sess.steps.length, 3);
  sess.correct = 3;
  sess.total = 3;
  sess.maxCombo = 3;

  const st = {
    points: 100,
    exp: 110, // +69 -> 179 -> Level 2!
    level: 1,
    accountState: progress.normalizeAccountState({ coins: 10, unlockedCustomers: ['bear', 'bunny', 'cat'] }, '2026-12-18'),
    deckState: progress.normalizeDeckState({ bakedCounts: { other: 2 } }, 'ord_test'),
  };

  const out = recipeSession.finalizeKitchenSession(st, sess, { scoring, missions, customers, progress });
  assert.equal(out.summary.stars, 3);
  assert.equal(out.leveledUp, true);
  assert.equal(out.rank.level, 2);
  assert.equal(st.deckState.recipeStars.ord_test, 3);
  assert.equal(st.deckState.bakedCounts.ord_test, 1);
  assert.ok(out.newlyUnlockedCustomers.includes('duck')); // total baked = 3
  assert.ok(out.newlyUnlockedCustomers.includes('fox'));  // first 3-star!
  assert.ok(st.accountState.album.cakes.includes('shortcake'));
});

test('Menu Spesial counts toward Dodo Bebek unlock without storing recipeStars', () => {
  const specialOrder = {
    orderKey: 'special_daily',
    title: 'Menu Spesial Hari Ini',
    cakeId: 'cupcake',
    customerId: 'bunny',
    baseCoinReward: 35,
    isSpecial: true,
    items: [makeQuiz(1), makeQuiz(2)],
  };
  const st = {
    points: 0,
    exp: 0,
    level: 1,
    accountState: progress.normalizeAccountState({ coins: 0, unlockedCustomers: ['bear', 'bunny', 'cat'] }, '2026-12-19'),
    deckState: progress.normalizeDeckState({ bakedCounts: { cupcake: 2 } }, 'cupcake'),
  };
  const sess = recipeSession.createSession(specialOrder, [], {}, orderBuilder);
  sess.correct = 2;
  sess.total = 2;
  sess.maxCombo = 2;

  const out = recipeSession.finalizeKitchenSession(st, sess, { scoring, missions, customers, progress });
  assert.equal(st.deckState.recipeStars.special_daily, undefined);
  assert.equal(st.deckState.bakedCounts.__special__, 1);
  assert.ok(out.newlyUnlockedCustomers.includes('duck'));
});

test('TTS language detection separates English vocab from Indonesian prompts', () => {
  const createAudioManager = require('../src/core/audio-manager.js') || globalThis.ChefBC.createAudioManager;
  const fakeStore = { state: { settings: { muted: false, musicVol: 0.5, sfxVol: 0.5, voiceEnabled: true } }, on() {} };
  const audio = createAudioManager(fakeStore);
  assert.equal(audio.detectSpeechLang('Flour'), 'en-US');
  assert.equal(audio.detectSpeechLang('Which word means Butter?'), 'en-US');
  assert.equal(audio.detectSpeechLang('Pilih jawaban yang tepat untuk membuat kue!'), 'id-ID');
  assert.equal(audio.detectSpeechLang('Tepung terigu'), 'id-ID');
});

test('Live backend MC items without correctIndex/explanation/createdAt are accepted', () => {
  const liveItems = [
    {
      id: 'live-fc-1',
      deckId: '00000000-0000-4000-8000-000000000005',
      type: 'FLASHCARD',
      front: 'Flour',
      back: 'Tepung',
      updatedAt: '2026-12-18T00:00:00Z',
      isActive: true,
    },
    {
      id: 'live-mc-1',
      deckId: '00000000-0000-4000-8000-000000000005',
      type: 'MULTIPLE_CHOICE',
      question: 'What does Flour mean?',
      choices: ['Tepung', 'Gula', 'Garam', 'Susu'],
      sourceFlashcardId: 'live-fc-1',
      updatedAt: '2026-12-18T00:00:00Z',
      isActive: true,
    },
  ];
  const res = deckAdapter.adaptDeck({
    deck: { id: '00000000-0000-4000-8000-000000000005', title: 'English Food & Baking Vocabulary' },
    items: liveItems,
  });
  assert.equal(res.hasFlashcards, true);
  assert.equal(res.hasQuizzes, true);
  assert.equal(res.quizzes.length, 1);
  assert.ok(res.orders.length >= 2);
});

test('Kitchen session initializes missedItems and stepResults', () => {
  const order = {
    orderKey: 'ord_retry',
    title: 'Uji Ulang',
    cakeId: 'cupcake',
    customerId: 'bear',
    baseCoinReward: 25,
    isSpecial: false,
    items: [makeQuiz(1), makeQuiz(2)],
  };
  const sess = recipeSession.createSession(order, [], {}, orderBuilder);
  assert.ok(Array.isArray(sess.missedItems));
  assert.equal(sess.missedItems.length, 0);
  assert.deepEqual(sess.stepResults, []);
});

test('retry-missed session does not complete bakeOrders or threeStars daily missions', () => {
  const today = missions.getLocalDayKey();
  const st = {
    points: 0,
    exp: 0,
    level: 1,
    accountState: progress.normalizeAccountState({}, today),
    deckState: progress.normalizeDeckState({}),
  };
  const retryOrder = {
    orderKey: 'ord_retry_1',
    title: 'Latihan Ulang (1 Soal)',
    cakeId: 'cupcake',
    customerId: 'bear',
    baseCoinReward: 25,
    isSpecial: true,
    isRetry: true,
  };
  recipeSession.finalizeKitchenSession(
    st,
    { order: retryOrder, correct: 1, total: 1, maxCombo: 1 },
    { scoring, missions, customers, progress },
  );
  const bake = st.accountState.missions.list.find((m) => m.id === 'bakeOrders');
  const star3 = st.accountState.missions.list.find((m) => m.id === 'threeStars');
  if (bake) assert.equal(bake.p, 0);
  if (star3) assert.equal(star3.p, 0);
  assert.equal(st.deckState.bakedCounts.__special__ || 0, 0);
});
