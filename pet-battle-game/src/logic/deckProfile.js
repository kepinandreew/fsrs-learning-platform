// Pure Dynamic Deck Helpers: Choice Shuffle Map, Responsive Choice Grid, Deck Profile & TTS Language Detection

export function buildChoiceOrder(choices = [], rng = Math.random) {
  const list = Array.isArray(choices) ? choices.map((text, origIdx) => ({ origIdx, text: String(text ?? '') })) : [];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

export function resolveDisplayIndexForOriginal(order = [], originalIndex = -1) {
  if (!Array.isArray(order) || originalIndex < 0) return -1;
  return order.findIndex((entry) => entry.origIdx === originalIndex);
}

export function getChoiceGridLayout(choiceCount = 4, isPortrait = false) {
  const n = Math.max(1, Math.min(6, Math.floor(Number(choiceCount) || 4)));
  if (n <= 2) return { cols: isPortrait ? 1 : 2, rows: isPortrait ? 2 : 1 };
  if (n === 3) return { cols: isPortrait ? 1 : 3, rows: isPortrait ? 3 : 1 };
  if (n === 4) return { cols: isPortrait ? 2 : 4, rows: isPortrait ? 2 : 1 };
  return { cols: isPortrait ? 2 : 3, rows: isPortrait ? 3 : 2 };
}

export function computeDeckProfile(items = [], deckMeta = null) {
  const active = (Array.isArray(items) ? items : []).filter((i) => i && i.isActive !== false);
  const fcs = active.filter((i) => i.type === 'FLASHCARD');
  const mcs = active.filter((i) => i.type === 'MULTIPLE_CHOICE' && Array.isArray(i.choices) && i.choices.length >= 2);
  const linkedMc = mcs.filter((m) => Boolean(m.sourceFlashcardId)).length;
  const unlinkedMc = mcs.length - linkedMc;
  const withImage = active.filter((i) => Boolean(i.imageUrl)).length;
  const withAudio = active.filter((i) => Boolean(i.audioUrl)).length;
  const maxChoices = mcs.reduce((m, q) => Math.max(m, q.choices.length), 0);
  const maxQuestionLen = mcs.reduce((m, q) => Math.max(m, String(q.question || '').length), 0);
  const maxChoiceLen = mcs.reduce((m, q) => Math.max(m, ...q.choices.map((c) => String(c || '').length)), 0);
  const maxFrontLen = fcs.reduce((m, f) => Math.max(m, String(f.front || '').length), 0);

  let status = 'ready';
  let badge = 'Siap';
  if (fcs.length === 0 && mcs.length === 0) {
    status = 'empty';
    badge = 'Kosong';
  } else if (fcs.length > 0 && mcs.length === 0) {
    status = 'dojo_only';
    badge = 'Dojo saja';
  } else if (fcs.length === 0 && mcs.length > 0) {
    status = 'battle_only';
    badge = 'Battle saja';
  } else if (mcs.length < 7) {
    status = 'ready';
    badge = `Singkat (${mcs.length})`;
  }

  return {
    deckId: deckMeta?.id || '',
    totalActive: active.length,
    flashcards: fcs.length,
    multipleChoice: mcs.length,
    linkedMc,
    unlinkedMc,
    withImage,
    withAudio,
    maxChoices,
    maxQuestionLen,
    maxChoiceLen,
    maxFrontLen,
    status,
    badge,
    shortBattle: mcs.length > 0 && mcs.length < 7,
    veryShortBattle: mcs.length > 0 && mcs.length < 3,
    noLinkedMc: mcs.length > 0 && linkedMc === 0,
    partialLinkedMc: linkedMc > 0 && linkedMc < mcs.length,
    manyChoices: maxChoices > 4,
    hasImages: withImage > 0,
    hasAudio: withAudio > 0,
  };
}

const ID_WORDS = new Set([
  'yang', 'dan', 'di', 'ke', 'dari', 'untuk', 'adalah', 'ini', 'itu', 'tidak', 'apa',
  'berapa', 'berapakah', 'manakah', 'siapa', 'bagaimana', 'mengapa', 'dengan', 'pada',
  'atau', 'dalam', 'saat', 'karena', 'juga', 'bisa', 'oleh', 'kita', 'kamu', 'pilih',
  'warna', 'arti', 'kata', 'buah', 'hewan', 'selamat', 'pagi', 'terima', 'kasih',
]);

const EN_WORDS = new Set([
  'the', 'is', 'are', 'what', 'which', 'who', 'where', 'when', 'how', 'why', 'and',
  'of', 'in', 'to', 'for', 'with', 'this', 'that', 'good', 'cat', 'dog', 'apple',
  'water', 'sun', 'book', 'school', 'milk', 'star', 'bird', 'morning', 'night', 'red',
  'green', 'blue', 'yellow', 'choose', 'find', 'have', 'has',
]);

function normalizeLangTag(raw) {
  const s = String(raw || '').trim().toLowerCase();
  if (!s) return null;
  if (s === 'en' || s.startsWith('en-')) return 'en-US';
  if (s === 'id' || s.startsWith('id-')) return 'id-ID';
  return /^[a-z]{2}(-[a-z]{2})?$/i.test(s) ? raw.trim() : null;
}

export function extractTagLanguage(tags = []) {
  if (!Array.isArray(tags)) return null;
  for (const t of tags) {
    const m = String(t || '').trim().match(/^lang:([a-z]{2}(?:-[a-z]{2})?)$/i);
    if (m) return normalizeLangTag(m[1]);
  }
  return null;
}

export function detectTextLanguage(text = '', tags = []) {
  const fromTag = extractTagLanguage(tags);
  if (fromTag) return fromTag;

  const clean = String(text || '').toLowerCase();
  if (!clean) return 'id-ID';

  // Pure numbers/math symbols -> Indonesian reading
  if (/^[0-9\s+\-×÷*/=?.!,()]+$/.test(clean)) return 'id-ID';

  const tokens = clean.split(/[^a-z]+/).filter(Boolean);
  if (tokens.length === 0) return 'id-ID';

  let idScore = 0;
  let enScore = 0;
  for (const w of tokens) {
    if (ID_WORDS.has(w)) idScore += 2;
    if (EN_WORDS.has(w)) enScore += 2;
  }
  if (enScore > idScore) return 'en-US';
  if (idScore > enScore) return 'id-ID';

  // Single short word fallback (e.g. flashcard front "Apple" / "Cat" without Indonesian affixes)
  const hasIdMorph = /(meng|ber|ter|kan|nya|lah|kah|peng|se)/.test(clean);
  if (tokens.length <= 2 && /^[a-z\s]+$/.test(clean) && !hasIdMorph && tokens.some((w) => EN_WORDS.has(w))) {
    return 'en-US';
  }
  return 'id-ID';
}

export function resolveDeckLanguages({ deckId = '', items = [], overrides = {} } = {}) {
  const override = deckId && overrides && overrides[deckId];
  const normOverride = override && override !== 'auto' ? normalizeLangTag(override) : null;
  if (normOverride) {
    return {
      front: normOverride,
      back: normOverride === 'en-US' ? 'id-ID' : 'en-US',
      question: normOverride,
      source: 'override',
    };
  }

  const active = (Array.isArray(items) ? items : []).filter((i) => i && i.isActive !== false);
  const fcs = active.filter((i) => i.type === 'FLASHCARD');
  const mcs = active.filter((i) => i.type === 'MULTIPLE_CHOICE');

  // Check explicit lang: tag on flashcards first
  const fcTagLang = fcs.map((f) => extractTagLanguage(f.tags)).find(Boolean);
  const mcTagLang = mcs.map((m) => extractTagLanguage(m.tags)).find(Boolean);

  const frontSample = fcs.slice(0, 12).map((f) => f.front).join(' ');
  const backSample = fcs.slice(0, 12).map((f) => f.back).join(' ');
  const qSample = mcs.slice(0, 12).map((m) => m.question).join(' ');

  const front = fcTagLang || detectTextLanguage(frontSample);
  const back = detectTextLanguage(backSample);
  const question = mcTagLang || detectTextLanguage(qSample);

  return {
    front,
    back: back === front ? (front === 'en-US' ? 'id-ID' : 'en-US') : back,
    question,
    source: fcTagLang || mcTagLang ? 'tag' : 'auto',
  };
}
