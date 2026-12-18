// Built-in Mock FSRS API for offline development, Playwright E2E, and instant demo (Plan §11.5)
// Matches exact response shapes of learning-platform-backend without altering live mode.

const MOCK_DECK_ID = '11111111-1111-4000-8000-000000000101';

const SEED_CARDS = [
  { fcId: 'fc-01', front: 'Cat', back: 'Kucing', q: 'Apa bahasa Inggris dari "Kucing"?', choices: ['Cat', 'Dog', 'Bird', 'Fish'], ans: 0, state: 'LEARNING', lastRating: 'AGAIN', isDue: true, stability: 0.4, difficulty: 6.8 },
  { fcId: 'fc-02', front: 'Apple', back: 'Apel', q: 'Buah merah manis dalam bahasa Inggris adalah...', choices: ['Banana', 'Apple', 'Grape', 'Mango'], ans: 1, state: 'RELEARNING', lastRating: 'HARD', isDue: true, stability: 1.1, difficulty: 6.2 },
  { fcId: 'fc-03', front: 'Book', back: 'Buku', q: 'Benda yang kita baca di sekolah adalah...', choices: ['Chair', 'Shoe', 'Book', 'Spoon'], ans: 2, state: 'REVIEW', lastRating: 'GOOD', isDue: true, stability: 2.5, difficulty: 5.1 },
  { fcId: 'fc-04', front: 'Water', back: 'Air', q: 'Apa arti kata "Water"?', choices: ['Api', 'Tanah', 'Udara', 'Air'], ans: 3, state: 'LEARNING', lastRating: 'HARD', isDue: false, stability: 0.9, difficulty: 5.9 },
  { fcId: 'fc-05', front: 'Sun', back: 'Matahari', q: 'Benda langit yang bersinar terang di siang hari adalah...', choices: ['Sun', 'Moon', 'Rain', 'Cloud'], ans: 0, state: 'REVIEW', lastRating: 'EASY', isDue: false, stability: 14.2, difficulty: 3.4 },
  { fcId: 'fc-06', front: 'Dog', back: 'Anjing', q: 'Hewan peliharaan yang menggonggong disebut...', choices: ['Duck', 'Dog', 'Frog', 'Cow'], ans: 1, state: 'REVIEW', lastRating: 'EASY', isDue: false, stability: 9.6, difficulty: 3.8 },
  { fcId: 'fc-07', front: 'School', back: 'Sekolah', q: 'Apa arti kata "School"?', choices: ['Pasar', 'Rumah', 'Sekolah', 'Taman'], ans: 2, state: 'REVIEW', lastRating: 'GOOD', isDue: false, stability: 6.0, difficulty: 4.5 },
  { fcId: 'fc-08', front: 'Milk', back: 'Susu', q: 'Minuman putih sehat di pagi hari dalam bahasa Inggris adalah...', choices: ['Tea', 'Juice', 'Soup', 'Milk'], ans: 3, state: 'REVIEW', lastRating: 'GOOD', isDue: false, stability: 4.3, difficulty: 4.8 },
  { fcId: 'fc-09', front: 'Star', back: 'Bintang', q: 'Apa bahasa Inggris dari "Bintang"?', choices: ['Star', 'Tree', 'Rock', 'Leaf'], ans: 0, state: 'NEW', lastRating: null, isDue: false, stability: 0, difficulty: 5.0 },
  { fcId: 'fc-10', front: 'Bird', back: 'Burung', q: 'Hewan bersayap yang terbang di langit adalah...', choices: ['Fish', 'Bird', 'Snake', 'Goat'], ans: 1, state: 'NEW', lastRating: null, isDue: false, stability: 0, difficulty: 5.0 },
];

const FREE_MC = [
  { id: 'mc-free-1', q: 'Pilih sapaan bahasa Inggris di pagi hari!', choices: ['Good Morning', 'Good Night', 'Goodbye', 'Sorry'], ans: 0 },
  { id: 'mc-free-2', q: 'Warna daun yang segar dalam bahasa Inggris adalah...', choices: ['Red', 'Green', 'Blue', 'Black'], ans: 1 },
];

const MOCK_STORAGE_KEY = 'pb_mock_progress_v1';

function readMockStorage() {
  if (typeof localStorage === 'undefined') return {};
  try { return JSON.parse(localStorage.getItem(MOCK_STORAGE_KEY) || '{}'); } catch { return {}; }
}

function writeMockStorage(mapObj) {
  if (typeof localStorage === 'undefined') return;
  try { localStorage.setItem(MOCK_STORAGE_KEY, JSON.stringify(mapObj)); } catch {}
}

const mockMem = {
  progressByUser: new Map(Object.entries(readMockStorage())),
  attempts: [],
};

function priorityRankOf(c) {
  if (c.state === 'NEW') return 3;
  if (c.lastRating === 'AGAIN') return 0;
  if (c.lastRating === 'HARD' || c.state === 'LEARNING' || c.state === 'RELEARNING') return 1;
  if (c.isDue) return 2;
  if (c.lastRating === 'EASY') return 5;
  return 4;
}

export const MockPetBattleServer = {
  deckId: MOCK_DECK_ID,

  async loginPlayer({ email, name }) {
    const cleanEmail = String(email || 'siswa@demo.local').trim().toLowerCase();
    return {
      externalUserId: cleanEmail,
      email: cleanEmail,
      displayName: name || cleanEmail.split('@')[0] || 'Petualang',
    };
  },

  async fetchDecks() {
    return [{ id: MOCK_DECK_ID, title: 'Kosakata SD Kelas 1–4 (Demo Lab FSRS)', description: 'Deck simulasi lengkap P/V/F & NEW' }];
  },

  async fetchItems(deckId = MOCK_DECK_ID) {
    const items = [];
    SEED_CARDS.forEach((c, idx) => {
      items.push({
        id: c.fcId,
        deckId,
        type: 'FLASHCARD',
        front: c.front,
        back: c.back,
        imageUrl: null,
        audioUrl: null,
        isActive: true,
      });
      items.push({
        id: `mc-0${idx + 1}`,
        deckId,
        type: 'MULTIPLE_CHOICE',
        question: c.q,
        choices: c.choices,
        sourceFlashcardId: c.fcId,
        imageUrl: null,
        audioUrl: null,
        isActive: true,
        _ans: c.ans,
      });
    });
    FREE_MC.forEach((f) => {
      items.push({
        id: f.id,
        deckId,
        type: 'MULTIPLE_CHOICE',
        question: f.q,
        choices: f.choices,
        sourceFlashcardId: null,
        imageUrl: null,
        audioUrl: null,
        isActive: true,
        _ans: f.ans,
      });
    });
    return items;
  },

  async fetchDueQueue() {
    const now = Date.now();
    const deckQueue = SEED_CARDS.map((c) => {
      const rank = priorityRankOf(c);
      const preview = { AGAIN: '1 mnt', HARD: '5 mnt', GOOD: '2 hari', EASY: '5 hari' };
      if (c.state === 'NEW') {
        return { item: { id: c.fcId, type: 'FLASHCARD', front: c.front, back: c.back }, card: null, preview, priorityRank: 3 };
      }
      const dueDate = new Date(c.isDue ? now - 3600_000 : now + c.stability * 86400_000).toISOString();
      return {
        item: { id: c.fcId, type: 'FLASHCARD', front: c.front, back: c.back },
        card: {
          state: c.state,
          lastRating: c.lastRating,
          due: dueDate,
          isDue: c.isDue,
          scheduledDays: Math.max(1, Math.round(c.stability)),
          stability: c.stability,
          difficulty: c.difficulty,
          reps: 3,
          lapses: c.lastRating === 'AGAIN' ? 1 : 0,
          priorityRank: rank,
          retrievability: c.isDue ? 0.84 : 0.96,
        },
        preview,
        priorityRank: rank,
      };
    }).sort((a, b) => a.priorityRank - b.priorityRank);

    const due = deckQueue.filter((e) => e.card && (e.card.isDue || e.priorityRank <= 1));
    const fresh = deckQueue.filter((e) => e.card === null);
    return {
      due,
      new: fresh,
      deckQueue,
      counts: { totalDue: due.length, returnedDue: due.length, returnedNew: fresh.length },
      serverTime: new Date(now).toISOString(),
    };
  },

  async submitQuiz({ itemId, selectedIndex, responseTimeMs = 4000 }) {
    const all = await this.fetchItems();
    const found = all.find((i) => i.id === itemId);
    const correctIndex = found?._ans ?? 0;
    const isCorrect = Number(selectedIndex) === correctIndex;
    const t = Math.min(Math.max(Number(responseTimeMs) || 0, 0), 15000);
    const score = isCorrect ? 100 + Math.round(50 * (1 - t / 15000)) : 0;
    mockMem.attempts.push({ itemId, isCorrect, responseTimeMs });
    return {
      duplicate: false,
      isCorrect,
      selectedIndex,
      correctIndex,
      explanation: `Jawaban yang tepat adalah "${found?.choices?.[correctIndex] || ''}".`,
      score,
      responseTimeMs,
      sourceFlashcardId: found?.sourceFlashcardId || null,
      topicAccuracy: isCorrect ? 1.0 : 0.4,
    };
  },

  async submitReview({ itemId, rating, responseTimeMs = 3500 }) {
    const scheduledDays = rating === 'EASY' ? 4 : rating === 'GOOD' ? 1 : 0;
    const scheduledMinutes = scheduledDays > 0 ? 0 : rating === 'HARD' ? 5 : 1;
    return {
      duplicate: false,
      card: { itemId, state: scheduledDays > 0 ? 'REVIEW' : 'LEARNING', difficulty: 5.0, stability: 2.8, scheduledDays, scheduledMinutes },
      log: { rating, retrievability: 0.91, stabilityBefore: 1.5, stabilityAfter: 2.8, difficultyBefore: 5.2, difficultyAfter: 5.0, difficultyPenalty: responseTimeMs > 8000 ? 0.5 : 0, responseTimeMs },
    };
  },

  async fetchProgress(externalUserId) {
    const row = mockMem.progressByUser.get(externalUserId);
    return { progress: row ? [row] : [] };
  },

  async saveProgress(payload) {
    const row = {
      deckId: payload.deckId || MOCK_DECK_ID,
      points: payload.points ?? 0,
      exp: payload.exp ?? 0,
      level: payload.level ?? 1,
      clientState: payload.clientState || {},
    };
    mockMem.progressByUser.set(payload.externalUserId, row);
    writeMockStorage(Object.fromEntries(mockMem.progressByUser));
    return row;
  },

  async resetProgress(externalUserId) {
    mockMem.progressByUser.delete(externalUserId);
    writeMockStorage(Object.fromEntries(mockMem.progressByUser));
    return { reset: true };
  },

  async fetchLeaderboard() {
    return [
      { displayName: 'Alya Putri', points: 420 },
      { displayName: 'Bima Sakti', points: 315 },
      { displayName: 'Citra Kirana', points: 240 },
    ];
  },
};
