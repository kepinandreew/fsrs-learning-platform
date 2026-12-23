// Built-in Multi-Deck Mock FSRS API for offline development, Playwright E2E, and dynamic-deck QA (Plan §11.5 & D7)
// Matches exact response shapes of learning-platform-backend without altering live mode.

const DECKS = {
  VOCAB: '11111111-1111-4000-8000-000000000101',
  MATH: '11111111-1111-4000-8000-000000000102',
  SIX_CHOICES: '11111111-1111-4000-8000-000000000103',
  LONG_TEXT: '11111111-1111-4000-8000-000000000104',
  IMAGES: '11111111-1111-4000-8000-000000000105',
  LARGE: '11111111-1111-4000-8000-000000000106',
  BATTLE_ONLY: '11111111-1111-4000-8000-000000000107',
  DOJO_ONLY: '11111111-1111-4000-8000-000000000108',
};

const MOCK_DECK_ID = DECKS.VOCAB;

function svgData(label, bg, accent) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="160" viewBox="0 0 240 160">
    <rect width="240" height="160" rx="22" fill="${bg}"/>
    <circle cx="120" cy="70" r="42" fill="${accent}" opacity="0.9"/>
    <text x="120" y="79" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="30" fill="#ffffff">${label}</text>
    <rect x="34" y="124" width="172" height="18" rx="9" fill="#ffffff" opacity="0.65"/>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const VOCAB_CARDS = [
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

const VOCAB_FREE_MC = [
  { id: 'mc-free-1', q: 'Pilih sapaan bahasa Inggris di pagi hari!', choices: ['Good Morning', 'Good Night', 'Goodbye', 'Sorry'], ans: 0 },
  { id: 'mc-free-2', q: 'Warna daun yang segar dalam bahasa Inggris adalah...', choices: ['Red', 'Green', 'Blue', 'Black'], ans: 1 },
];

const MATH_CARDS = [
  { fcId: 'm-fc-1', front: '2 + 3 = ?', back: '5', q: 'Berapakah hasil dari 2 + 3?', choices: ['4', '5', '6'], ans: 1, state: 'LEARNING', lastRating: 'HARD', isDue: true, stability: 0.8, difficulty: 5.5 },
  { fcId: 'm-fc-2', front: '4 × 2 = ?', back: '8', q: 'Hasil perkalian 4 × 2 adalah...', choices: ['6', '8', '10'], ans: 1, state: 'REVIEW', lastRating: 'GOOD', isDue: false, stability: 4.0, difficulty: 4.5 },
  { fcId: 'm-fc-3', front: '9 - 4 = ?', back: '5', q: 'Jika kamu punya 9 kelereng lalu hilang 4, sisanya adalah...', choices: ['3', '5', '7'], ans: 1, state: 'REVIEW', lastRating: 'EASY', isDue: false, stability: 9.0, difficulty: 3.5 },
  { fcId: 'm-fc-4', front: '12 ÷ 3 = ?', back: '4', q: '12 dibagi 3 sama dengan...', choices: ['4', '5', '6'], ans: 0, state: 'LEARNING', lastRating: 'AGAIN', isDue: true, stability: 0.5, difficulty: 6.4 },
  { fcId: 'm-fc-5', front: '7 + 6 = ?', back: '13', q: 'Berapa 7 + 6?', choices: ['12', '13'], ans: 1, state: 'NEW', lastRating: null, isDue: false, stability: 0, difficulty: 5.0 },
];

const SIX_CHOICE_CARDS = [
  { fcId: 's6-fc-1', front: 'Planet Merah', back: 'Mars', q: 'Planet manakah yang dijuluki Planet Merah?', choices: ['Merkurius', 'Venus', 'Bumi', 'Jupiter', 'Mars', 'Saturnus'], ans: 4, state: 'LEARNING', lastRating: 'HARD', isDue: true, stability: 0.9, difficulty: 5.7 },
  { fcId: 's6-fc-2', front: 'Ibu kota Jawa Barat', back: 'Bandung', q: 'Kota manakah yang menjadi ibu kota Jawa Barat?', choices: ['Bogor', 'Bekasi', 'Depok', 'Cirebon', 'Tasikmalaya', 'Bandung'], ans: 5, state: 'REVIEW', lastRating: 'EASY', isDue: false, stability: 10.2, difficulty: 3.6 },
  { fcId: 's6-fc-3', front: 'Hewan berkantung', back: 'Kanguru', q: 'Pilih hewan berkantung yang melompat jauh!', choices: ['Kucing', 'Rusa', 'Zebra', 'Kuda', 'Kanguru'], ans: 4, state: 'REVIEW', lastRating: 'GOOD', isDue: false, stability: 5.1, difficulty: 4.3 },
  { fcId: 's6-fc-4', front: 'Indra penciuman', back: 'Hidung', q: 'Alat indra untuk mencium aroma bunga adalah...', choices: ['Mata', 'Telinga', 'Lidah', 'Kulit', 'Rambut', 'Hidung'], ans: 5, state: 'LEARNING', lastRating: 'AGAIN', isDue: true, stability: 0.5, difficulty: 6.5 },
];

const LONG_TEXT_CARDS = [
  {
    fcId: 'lt-fc-1',
    front: 'Proses tumbuhan hijau membuat makanan sendiri dengan bantuan cahaya matahari, air dari tanah, dan karbon dioksida dari udara disebut apa?',
    back: 'Fotosintesis adalah proses penting pada daun hijau yang menghasilkan zat makanan (glukosa) serta melepaskan oksigen yang sangat dibutuhkan manusia dan hewan untuk bernapas setiap hari.',
    q: 'Pada siang hari yang cerah, tumbuhan hijau di halaman sekolah menyerap air melalui akar dan karbon dioksida melalui daun untuk membuat makanannya sendiri dengan bantuan sinar matahari. Proses apakah yang sedang berlangsung tersebut?',
    choices: [
      'Respirasi anaerob yang hanya berlangsung di akar tumbuhan saat malam hari tanpa cahaya',
      'Transpirasi berlebihan yang menyebabkan seluruh daun berubah menjadi kuning dan gugur',
      'Fotosintesis yang menghasilkan glukosa sebagai sumber energi serta oksigen bagi makhluk hidup',
      'Fermentasi alami yang mengubah buah manis menjadi cairan bersoda di dalam batang pohon',
    ],
    ans: 2,
    state: 'LEARNING',
    lastRating: 'HARD',
    isDue: true,
    stability: 0.8,
    difficulty: 6.0,
  },
  {
    fcId: 'lt-fc-2',
    front: 'Mengapa kita harus menghemat air bersih saat mandi, menyikat gigi, dan mencuci tangan setiap hari di rumah maupun di sekolah?',
    back: 'Karena persediaan air bersih terbatas dan sangat dibutuhkan seluruh makhluk hidup. Mematikan keran saat menyikat gigi membantu menjaga ketersediaan air bersih bagi generasi berikutnya.',
    q: 'Di antara kebiasaan berikut ini, manakah tindakan paling tepat yang bisa dilakukan siswa sekolah dasar untuk menghemat air bersih setiap hari di lingkungan rumah maupun sekolah?',
    choices: [
      'Membiarkan keran terus mengalir deras selama menggosok gigi agar kamar mandi terasa sejuk',
      'Mematikan keran air ketika sedang menyabuni tangan atau menggosok gigi lalu membukanya saat membilas',
      'Menyiram halaman beraspal setiap siang hari dengan selang air bertekanan tinggi tanpa henti',
    ],
    ans: 1,
    state: 'REVIEW',
    lastRating: 'GOOD',
    isDue: false,
    stability: 5.5,
    difficulty: 4.4,
  },
  {
    fcId: 'lt-fc-3',
    front: 'Bagian jantung dan pembuluh darah bekerja bersama-sama memompa serta mengedarkan sari makanan dan oksigen ke seluruh tubuh.',
    back: 'Sistem peredaran darah menjaga agar otak, otot, dan seluruh organ tubuh menerima oksigen dan nutrisi supaya kita tetap sehat dan aktif belajar.',
    q: 'Apa fungsi utama sistem peredaran darah di dalam tubuh manusia ketika kita berlari atau bermain?',
    choices: [
      'Mengedarkan oksigen dan sari makanan ke seluruh organ tubuh secara terus-menerus',
      'Menyimpan seluruh cadangan makanan padat di dalam tulang kaki dan tangan',
      'Menghasilkan gelombang suara agar kita dapat berbicara dengan keras di lapangan',
    ],
    ans: 0,
    state: 'REVIEW',
    lastRating: 'EASY',
    isDue: false,
    stability: 8.2,
    difficulty: 3.9,
  },
];

const IMAGE_CARDS = [
  { fcId: 'im-fc-1', front: 'Segitiga', back: 'Bangun datar 3 sisi', img: svgData('△', '#DBEAFE', '#2563EB'), q: 'Bangun datar pada gambar ini memiliki berapa sisi?', choices: ['2 sisi', '3 sisi', '4 sisi', '5 sisi'], ans: 1, state: 'LEARNING', lastRating: 'HARD', isDue: true, stability: 1.0, difficulty: 5.2 },
  { fcId: 'im-fc-2', front: 'Lingkaran', back: 'Bangun datar tanpa sudut', img: svgData('○', '#FCE7F3', '#DB2777'), q: 'Bangun datar pada gambar di atas adalah...', choices: ['Persegi', 'Lingkaran', 'Trapesium', 'Segitiga'], ans: 1, state: 'REVIEW', lastRating: 'GOOD', isDue: false, stability: 5.0, difficulty: 4.1 },
  { fcId: 'im-fc-3', front: 'Persegi', back: 'Bangun 4 sisi sama panjang', img: svgData('□', '#DCFCE7', '#16A34A'), q: 'Pilih ciri bangun datar pada gambar ini!', choices: ['4 sisi sama panjang', 'Tidak punya sudut', 'Hanya 3 sudut', 'Berbentuk bintang'], ans: 0, state: 'REVIEW', lastRating: 'EASY', isDue: false, stability: 9.8, difficulty: 3.3 },
  { fcId: 'im-fc-4', front: 'Bintang', back: 'Simbol langit malam', img: svgData('★', '#FEF9C3', '#CA8A04'), q: 'Apa nama bentuk pada gambar di atas?', choices: ['Bulan', 'Awan', 'Bintang', 'Pelangi'], ans: 2, state: 'NEW', lastRating: null, isDue: false, stability: 0, difficulty: 5.0 },
];

const BATTLE_ONLY_MC = [
  { id: 'bo-mc-1', q: 'Planet terdekat dari Matahari adalah...', choices: ['Merkurius', 'Mars', 'Bumi', 'Saturnus'], ans: 0 },
  { id: 'bo-mc-2', q: 'Sumber cahaya utama di siang hari adalah...', choices: ['Lampu', 'Matahari', 'Bulan', 'Lilin'], ans: 1 },
  { id: 'bo-mc-3', q: 'Air mendidih pada suhu sekitar...', choices: ['50°C', '75°C', '100°C', '10°C'], ans: 2 },
  { id: 'bo-mc-4', q: 'Alat untuk melihat benda sangat kecil adalah...', choices: ['Teleskop', 'Mikroskop', 'Kompas', 'Penggaris'], ans: 1 },
  { id: 'bo-mc-5', q: 'Hewan pemakan tumbuhan disebut...', choices: ['Karnivora', 'Omnivora', 'Herbivora'], ans: 2 },
];

const DOJO_ONLY_CARDS = [
  { fcId: 'do-fc-1', front: 'Selamat Pagi', back: 'Sapaan di waktu pagi', state: 'LEARNING', lastRating: 'AGAIN', isDue: true, stability: 0.5, difficulty: 6.1 },
  { fcId: 'do-fc-2', front: 'Terima Kasih', back: 'Ungkapan rasa syukur', state: 'REVIEW', lastRating: 'GOOD', isDue: true, stability: 2.2, difficulty: 4.8 },
  { fcId: 'do-fc-3', front: 'Permisi', back: 'Kata sopan saat lewat', state: 'NEW', lastRating: null, isDue: false, stability: 0, difficulty: 5.0 },
  { fcId: 'do-fc-4', front: 'Maaf', back: 'Kata saat berbuat salah', state: 'NEW', lastRating: null, isDue: false, stability: 0, difficulty: 5.0 },
];

const LARGE_CARDS = Array.from({ length: 160 }, (_, i) => {
  const n = i + 1;
  return {
    fcId: `lg-fc-${String(n).padStart(3, '0')}`,
    front: `Kartu #${n}`,
    back: `Jawaban kartu nomor ${n}`,
    q: `Berapakah nomor kartu setelah ${n - 1}?`,
    choices: [String(n - 1), String(n), String(n + 1), String(n + 2)],
    ans: 1,
    state: i < 20 ? 'LEARNING' : i < 80 ? 'REVIEW' : 'NEW',
    lastRating: i < 10 ? 'AGAIN' : i < 20 ? 'HARD' : i < 50 ? 'GOOD' : i < 80 ? 'EASY' : null,
    isDue: i < 25,
    stability: i < 20 ? 0.8 : i < 80 ? 5.2 : 0,
    difficulty: 5.0,
  };
});

const DECK_LIST = [
  { id: DECKS.VOCAB, title: 'Kosakata SD Kelas 1–4 (Demo Lab FSRS)', description: 'Deck simulasi lengkap P/V/F & NEW (EN–ID)' },
  { id: DECKS.MATH, title: 'Matematika Ceria (3 Pilihan)', description: 'Uji soal 2–3 pilihan & TTS Bahasa Indonesia' },
  { id: DECKS.SIX_CHOICES, title: 'Kuis 6 Pilihan (Opsi Banyak)', description: 'Uji 5–6 pilihan dengan jawaban benar di indeks 4 & 5' },
  { id: DECKS.LONG_TEXT, title: 'Teks Panjang (Uji Fit-Box)', description: 'Uji soal, kartu, dan pilihan panjang' },
  { id: DECKS.IMAGES, title: 'Geometri Bergambar (SVG)', description: 'Uji tampilan gambar pada kartu & soal' },
  { id: DECKS.LARGE, title: 'Deck Besar (320 Item)', description: 'Uji paginasi cursor > 200 item' },
  { id: DECKS.BATTLE_ONLY, title: 'Sains Singkat (Battle Saja)', description: 'Tanpa flashcard & tanpa kartu sumber (5 soal)' },
  { id: DECKS.DOJO_ONLY, title: 'Etika Sopan (Dojo Saja)', description: 'Hanya flashcard, belum ada soal pilihan ganda' },
];

const MOCK_STORAGE_KEY = 'pb_mock_progress_v2';

function readMockStorage() {
  if (typeof localStorage === 'undefined') return {};
  try { return JSON.parse(localStorage.getItem(MOCK_STORAGE_KEY) || '{}'); } catch { return {}; }
}

function writeMockStorage(mapObj) {
  if (typeof localStorage === 'undefined') return;
  try { localStorage.setItem(MOCK_STORAGE_KEY, JSON.stringify(mapObj)); } catch {}
}

// Structure: { [userId]: { [deckId]: progressRow } }
const mockMem = {
  progressByUser: readMockStorage(),
  reviewedByUser: {},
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

function buildItemsForDeck(deckId) {
  const mkPairList = (cards, prefix, tags = []) => {
    const out = [];
    cards.forEach((c, idx) => {
      out.push({
        id: c.fcId,
        deckId,
        type: 'FLASHCARD',
        front: c.front,
        back: c.back,
        tags,
        imageUrl: c.img || null,
        audioUrl: null,
        isActive: true,
      });
      if (c.q && Array.isArray(c.choices)) {
        out.push({
          id: `${prefix}-mc-${String(idx + 1).padStart(3, '0')}`,
          deckId,
          type: 'MULTIPLE_CHOICE',
          question: c.q,
          choices: c.choices,
          sourceFlashcardId: c.fcId,
          tags,
          imageUrl: c.img || null,
          audioUrl: null,
          isActive: true,
          _ans: c.ans,
        });
      }
    });
    return out;
  };

  if (deckId === DECKS.MATH) return mkPairList(MATH_CARDS, 'math', ['lang:id-ID', 'math']);
  if (deckId === DECKS.SIX_CHOICES) return mkPairList(SIX_CHOICE_CARDS, 's6', ['lang:id-ID']);
  if (deckId === DECKS.LONG_TEXT) return mkPairList(LONG_TEXT_CARDS, 'lt', ['lang:id-ID']);
  if (deckId === DECKS.IMAGES) return mkPairList(IMAGE_CARDS, 'im', ['lang:id-ID', 'visual']);
  if (deckId === DECKS.LARGE) return mkPairList(LARGE_CARDS, 'lg', ['lang:id-ID']);
  if (deckId === DECKS.BATTLE_ONLY) {
    return BATTLE_ONLY_MC.map((m) => ({
      id: m.id,
      deckId,
      type: 'MULTIPLE_CHOICE',
      question: m.q,
      choices: m.choices,
      sourceFlashcardId: null,
      tags: ['lang:id-ID'],
      imageUrl: null,
      audioUrl: null,
      isActive: true,
      _ans: m.ans,
    }));
  }
  if (deckId === DECKS.DOJO_ONLY) {
    return DOJO_ONLY_CARDS.map((c) => ({
      id: c.fcId,
      deckId,
      type: 'FLASHCARD',
      front: c.front,
      back: c.back,
      tags: ['lang:id-ID'],
      imageUrl: null,
      audioUrl: null,
      isActive: true,
    }));
  }

  const out = mkPairList(VOCAB_CARDS, 'vc', ['lang:en-US', 'vocab']);
  VOCAB_FREE_MC.forEach((f) => {
    out.push({
      id: f.id,
      deckId,
      type: 'MULTIPLE_CHOICE',
      question: f.q,
      choices: f.choices,
      sourceFlashcardId: null,
      tags: ['lang:id-ID', 'vocab'],
      imageUrl: null,
      audioUrl: null,
      isActive: true,
      _ans: f.ans,
    });
  });
  return out;
}

function getSeedCardsForDeck(deckId) {
  if (deckId === DECKS.MATH) return MATH_CARDS;
  if (deckId === DECKS.SIX_CHOICES) return SIX_CHOICE_CARDS;
  if (deckId === DECKS.LONG_TEXT) return LONG_TEXT_CARDS;
  if (deckId === DECKS.IMAGES) return IMAGE_CARDS;
  if (deckId === DECKS.LARGE) return LARGE_CARDS.slice(0, 50);
  if (deckId === DECKS.BATTLE_ONLY) return [];
  if (deckId === DECKS.DOJO_ONLY) return DOJO_ONLY_CARDS;
  return VOCAB_CARDS;
}

export const MockPetBattleServer = {
  deckId: MOCK_DECK_ID,
  DECKS,

  async loginPlayer({ email, name }) {
    const cleanEmail = String(email || 'siswa@demo.local').trim().toLowerCase();
    return {
      externalUserId: cleanEmail,
      email: cleanEmail,
      displayName: name || cleanEmail.split('@')[0] || 'Petualang',
    };
  },

  async fetchDecks() {
    return DECK_LIST.map((d) => {
      const items = buildItemsForDeck(d.id);
      const flashcards = items.filter((i) => i.type === 'FLASHCARD').length;
      const multipleChoice = items.filter((i) => i.type === 'MULTIPLE_CHOICE').length;
      return {
        ...d,
        counts: { total: items.length, flashcards, multipleChoice },
      };
    });
  },

  async fetchItemsPage(deckId = MOCK_DECK_ID, { limit = 200, cursor = null } = {}) {
    const all = buildItemsForDeck(deckId);
    const startIdx = cursor ? Math.max(0, all.findIndex((i) => i.id === cursor) + 1) : 0;
    const page = all.slice(startIdx, startIdx + limit);
    const hasMore = startIdx + limit < all.length;
    return {
      success: true,
      data: page,
      meta: {
        nextCursor: hasMore ? page[page.length - 1]?.id || null : null,
        serverTime: new Date().toISOString(),
      },
    };
  },

  async fetchItems(deckId = MOCK_DECK_ID) {
    return buildItemsForDeck(deckId);
  },

  async fetchDueQueue(externalUserId, deckId = MOCK_DECK_ID) {
    const now = Date.now();
    const reviewedSet = mockMem.reviewedByUser[externalUserId] || new Set();
    const cards = getSeedCardsForDeck(deckId);
    const deckQueue = cards.map((c) => {
      const done = reviewedSet.has(c.fcId);
      const effCard = done ? { ...c, state: 'REVIEW', lastRating: 'GOOD', isDue: false, stability: Math.max(2.8, c.stability || 2.8) } : c;
      const rank = priorityRankOf(effCard);
      const preview = { AGAIN: '1 mnt', HARD: '5 mnt', GOOD: '2 hari', EASY: '5 hari' };
      if (effCard.state === 'NEW') {
        return { item: { id: effCard.fcId, type: 'FLASHCARD', front: effCard.front, back: effCard.back, imageUrl: effCard.img || null }, card: null, preview, priorityRank: 3 };
      }
      const dueDate = new Date(effCard.isDue ? now - 3600_000 : now + effCard.stability * 86400_000).toISOString();
      return {
        item: { id: effCard.fcId, type: 'FLASHCARD', front: effCard.front, back: effCard.back, imageUrl: effCard.img || null },
        card: {
          state: effCard.state,
          lastRating: effCard.lastRating,
          due: dueDate,
          isDue: effCard.isDue,
          scheduledDays: Math.max(1, Math.round(effCard.stability)),
          stability: effCard.stability,
          difficulty: effCard.difficulty,
          reps: done ? 4 : 3,
          lapses: effCard.lastRating === 'AGAIN' ? 1 : 0,
          priorityRank: rank,
          retrievability: effCard.isDue ? 0.84 : 0.96,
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
    let found = null;
    for (const d of DECK_LIST) {
      const list = buildItemsForDeck(d.id);
      found = list.find((i) => i.id === itemId);
      if (found) break;
    }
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

  async submitReview({ externalUserId, itemId, rating, responseTimeMs = 3500 }) {
    const scheduledDays = rating === 'EASY' ? 4 : rating === 'GOOD' ? 1 : 0;
    const scheduledMinutes = scheduledDays > 0 ? 0 : rating === 'HARD' ? 5 : 1;
    if (externalUserId && itemId && rating !== 'AGAIN') {
      if (!mockMem.reviewedByUser[externalUserId]) mockMem.reviewedByUser[externalUserId] = new Set();
      mockMem.reviewedByUser[externalUserId].add(itemId);
    }
    return {
      duplicate: false,
      card: { itemId, state: scheduledDays > 0 ? 'REVIEW' : 'LEARNING', difficulty: 5.0, stability: 2.8, scheduledDays, scheduledMinutes },
      log: { rating, retrievability: 0.91, stabilityBefore: 1.5, stabilityAfter: 2.8, difficultyBefore: 5.2, difficultyAfter: 5.0, difficultyPenalty: responseTimeMs > 8000 ? 0.5 : 0, responseTimeMs },
    };
  },

  async fetchProgress(externalUserId) {
    const userMap = mockMem.progressByUser[externalUserId] || {};
    const rows = Object.values(userMap);
    return { progress: rows };
  },

  async saveProgress(payload) {
    const uid = payload.externalUserId;
    const did = payload.deckId || MOCK_DECK_ID;
    const row = {
      deckId: did,
      displayName: payload.displayName || uid,
      points: payload.points ?? 0,
      exp: payload.exp ?? 0,
      level: payload.level ?? 1,
      clientState: payload.clientState || {},
    };
    if (!mockMem.progressByUser[uid]) mockMem.progressByUser[uid] = {};
    mockMem.progressByUser[uid][did] = row;
    writeMockStorage(mockMem.progressByUser);
    return row;
  },

  async resetProgress(externalUserId, deckId) {
    if (!deckId) {
      delete mockMem.progressByUser[externalUserId];
      delete mockMem.reviewedByUser[externalUserId];
    } else {
      if (mockMem.progressByUser[externalUserId]) delete mockMem.progressByUser[externalUserId][deckId];
      delete mockMem.reviewedByUser[externalUserId];
    }
    writeMockStorage(mockMem.progressByUser);
    return { reset: true };
  },

  async fetchLeaderboard(deckId = MOCK_DECK_ID) {
    const entries = [
      { displayName: 'Alya Putri', points: 420 },
      { displayName: 'Bima Sakti', points: 315 },
      { displayName: 'Citra Kirana', points: 240 },
    ];
    for (const [uid, decks] of Object.entries(mockMem.progressByUser || {})) {
      const row = decks?.[deckId];
      if (!row) continue;
      entries.push({
        externalUserId: uid,
        displayName: row.displayName || uid,
        points: Number(row.points) || 0,
      });
    }
    return entries.sort((a, b) => (Number(b.points) || 0) - (Number(a.points) || 0));
  },
};
