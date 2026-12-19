(function (root) {
  'use strict';

  function isDemoMode() {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('demo') === '1';
  }

  const MOCK_DECKS = [
    {
      id: '00000000-0000-4000-8000-000000000005',
      title: 'Bakery Vocabulary (EN)',
      description: 'Kosakata bahan kue & peralatan dapur',
      counts: { total: 10, flashcards: 4, multipleChoice: 6 },
    },
    {
      id: '11111111-1111-4000-8000-000000000002',
      title: 'Hewan & Alam (IPA)',
      description: 'Contoh deck baru dari database untuk uji adaptivitas',
      counts: { total: 9, flashcards: 3, multipleChoice: 6 },
    },
  ];

  const MOCK_ITEMS = {
    '00000000-0000-4000-8000-000000000005': [
      { id: 'fc-1', type: 'FLASHCARD', front: 'Flour', back: 'Tepung Terigu', tags: ['Bahan Dasar'] },
      { id: 'fc-2', type: 'FLASHCARD', front: 'Sugar', back: 'Gula Pasir', tags: ['Bahan Dasar'] },
      { id: 'fc-3', type: 'FLASHCARD', front: 'Butter', back: 'Mentega', tags: ['Bahan Dasar'] },
      { id: 'fc-4', type: 'FLASHCARD', front: 'Strawberry', back: 'Stroberi', tags: ['Buah'] },
      { id: 'mc-1', type: 'MULTIPLE_CHOICE', question: 'Apa arti dari kata "Flour" saat membuat kue?', choices: ['Tepung', 'Garam', 'Madu', 'Susu'], correctIndex: 0, sourceFlashcardId: 'fc-1', explanation: 'Flour artinya tepung terigu!', tags: ['Bahan Dasar'] },
      { id: 'mc-2', type: 'MULTIPLE_CHOICE', question: 'Apa arti dari "Sugar"?', choices: ['Keju', 'Gula', 'Telur', 'Cokelat'], correctIndex: 1, sourceFlashcardId: 'fc-2', explanation: 'Sugar adalah gula yang memberi rasa manis.', tags: ['Bahan Dasar'] },
      { id: 'mc-3', type: 'MULTIPLE_CHOICE', question: 'Apa arti dari "Butter"?', choices: ['Vanila', 'Mentega', 'Susu', 'Tepung'], correctIndex: 1, sourceFlashcardId: 'fc-3', explanation: 'Butter adalah mentega agar kue harum dan lembut.', tags: ['Bahan Dasar'] },
      { id: 'mc-4', type: 'MULTIPLE_CHOICE', question: 'Apa arti dari "Strawberry"?', choices: ['Stroberi', 'Cokelat', 'Madu', 'Kayu Manis'], correctIndex: 0, sourceFlashcardId: 'fc-4', explanation: 'Strawberry adalah buah stroberi merah segar!', tags: ['Buah'] },
      { id: 'mc-5', type: 'MULTIPLE_CHOICE', question: 'Apa arti dari "Chocolate"?', choices: ['Keju', 'Cokelat', 'Garam'], correctIndex: 1, explanation: 'Chocolate artinya cokelat!', tags: ['Rasa'] },
      { id: 'mc-6', type: 'MULTIPLE_CHOICE', question: 'Apa arti dari "Milk"?', choices: ['Susu', 'Air'], correctIndex: 0, explanation: 'Milk artinya susu.', tags: ['Bahan Dasar'] },
    ],
    '11111111-1111-4000-8000-000000000002': [
      { id: 'ani-fc-1', type: 'FLASHCARD', front: 'Mammalia', back: 'Hewan menyusui', tags: ['Hewan'] },
      { id: 'ani-mc-1', type: 'MULTIPLE_CHOICE', question: 'Hewan yang bernapas dengan insang adalah...', choices: ['Ikan', 'Kucing', 'Kelinci', 'Burung'], correctIndex: 0, explanation: 'Ikan menggunakan insang untuk bernapas di air.', tags: ['Hewan Air'] },
      { id: 'ani-mc-2', type: 'MULTIPLE_CHOICE', question: 'Hewan pemakan tumbuhan disebut...', choices: ['Karnivora', 'Herbivora', 'Omnivora', 'Insektivora'], correctIndex: 1, explanation: 'Herbivora adalah pemakan tumbuhan.', tags: ['Hewan Air'] },
      { id: 'ani-mc-3', type: 'MULTIPLE_CHOICE', question: 'Katak mengalami metamorfosis...', choices: ['Sempurna', 'Tidak sempurna', 'Tidak ada'], correctIndex: 0, explanation: 'Katak mengalami metamorfosis sempurna dari berudu hingga katak dewasa.', tags: ['Hewan Air'] },
      { id: 'ani-mc-4', type: 'MULTIPLE_CHOICE', question: 'Tumbuhan membuat makanan lewat proses...', choices: ['Respirasi', 'Fotosintesis', 'Transpirasi', 'Akar'], correctIndex: 1, explanation: 'Fotosintesis mengubah cahaya matahari menjadi makanan.', tags: ['Tumbuhan'] },
      { id: 'ani-mc-5', type: 'MULTIPLE_CHOICE', question: 'Bagian tumbuhan yang menyerap air adalah...', choices: ['Daun', 'Batang', 'Akar', 'Bunga'], correctIndex: 2, explanation: 'Akar menyerap air dan mineral dari tanah.', tags: ['Tumbuhan'] },
      { id: 'ani-mc-6', type: 'MULTIPLE_CHOICE', question: 'Zat hijau daun disebut...', choices: ['Klorofil', 'Stomata', 'Xilem', 'Floem'], correctIndex: 0, explanation: 'Klorofil membuat daun berwarna hijau.', tags: ['Tumbuhan'] },
    ],
  };

  function findItem(itemId) {
    for (const list of Object.values(MOCK_ITEMS)) {
      const hit = list.find((i) => i.id === itemId);
      if (hit) return hit;
    }
    return null;
  }

  function installMockIfRequested() {
    if (!isDemoMode() || !root.ChefBC || !root.ChefBC.api) return false;
    const orig = root.ChefBC.api;
    root.ChefBC.api = {
      ...orig,
      async fetchDecks() { return MOCK_DECKS; },
      async fetchItemsPage(deckId) {
        const raw = MOCK_ITEMS[deckId] || MOCK_ITEMS[MOCK_DECKS[0].id];
        // Mirror live backend toClientItem(): omit correctIndex & explanation
        const items = raw.map(({ correctIndex: _c, explanation: _e, ...rest }) => rest);
        return {
          items,
          nextCursor: null,
          serverTime: new Date().toISOString(),
        };
      },
      async fetchItemsDelta() {
        return { items: [], serverTime: new Date().toISOString() };
      },
      async fetchDueQueue(_uid, deckId) {
        const list = (MOCK_ITEMS[deckId] || []).filter((i) => i.type === 'FLASHCARD');
        return { deckQueue: list.map((item) => ({ item })), counts: { totalDue: list.length } };
      },
      async submitReview(payload) {
        return { duplicate: false, card: { itemId: payload.itemId, state: 'REVIEW' } };
      },
      async submitQuiz(payload) {
        const item = findItem(payload.itemId);
        const correctIndex = item ? item.correctIndex : 0;
        const isCorrect = payload.selectedIndex === correctIndex;
        return {
          isCorrect,
          correctIndex,
          score: isCorrect ? 100 : 0,
          explanation: (item && item.explanation) || '',
        };
      },
      async fetchProgress() {
        return {
          progress: [{
            deckId: MOCK_DECKS[0].id,
            points: 180,
            exp: 145,
            level: 2,
            clientState: { game: 'baking-chef', coins: 85, flavorBoost: 60, recipeStars: { cupcake: 3 } },
          }],
        };
      },
      async saveProgress(p) { return p; },
      async fetchLeaderboard() {
        return [
          { externalUserId: 'top-1', displayName: 'Chef Luna', level: 4, exp: 540, points: 620 },
          { externalUserId: 'demo-qa', displayName: 'Chef Demo', level: 2, exp: 145, points: 180 },
          { externalUserId: 'top-3', displayName: 'Koki Bima', level: 1, exp: 80, points: 110 },
        ];
      },
    };
    return true;
  }

  root.ChefBC = root.ChefBC || {};
  root.ChefBC.mockApi = { isDemoMode, installMockIfRequested };
})(typeof window !== 'undefined' ? window : globalThis);
