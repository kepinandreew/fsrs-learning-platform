(function (root) {
  'use strict';

  const cat = root.ChefBC && root.ChefBC.catalog
    ? root.ChefBC.catalog
    : (typeof require === 'function' ? require('../data/catalog.js') : null);

  function hashStr(str) {
    let h = 2166136261;
    const s = String(str || '');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function hash6(str) {
    return hashStr(str).toString(36).padStart(6, '0').slice(0, 6);
  }

  function isValidQuiz(it) {
    if (!it || it.type !== 'MULTIPLE_CHOICE') return false;
    if (!it.question || !String(it.question).trim()) return false;
    if (!Array.isArray(it.choices) || it.choices.length < 2 || it.choices.length > 6) return false;
    if (it.correctIndex !== undefined && it.correctIndex !== null) {
      const idx = Number(it.correctIndex);
      if (!Number.isInteger(idx) || idx < 0 || idx >= it.choices.length) return false;
    }
    return true;
  }

  function isValidFlashcard(it) {
    if (!it || it.type !== 'FLASHCARD') return false;
    return Boolean(it.front && String(it.front).trim() && it.back && String(it.back).trim());
  }

  function classifyItems(items) {
    const list = Array.isArray(items) ? items : [];
    const flashcards = [];
    const quizzes = [];
    for (const it of list) {
      if (isValidFlashcard(it)) flashcards.push(it);
      else if (isValidQuiz(it)) quizzes.push(it);
    }
    return { flashcards, quizzes };
  }

  function computeDeckSignature(items) {
    const list = Array.isArray(items) ? items : [];
    const sigSource = list
      .map((i) => `${i.id}:${i.updatedAt || i.createdAt || ''}`)
      .sort()
      .join('|');
    return `${list.length}_${hash6(sigSource)}`;
  }

  function computeDeckCover(deck) {
    const id = (deck && deck.id) || 'default';
    const title = String((deck && deck.title) || 'Topik').trim();
    const h = hashStr(id);
    const palette = cat.DECK_COVER_PALETTES[h % cat.DECK_COVER_PALETTES.length];
    const icon = cat.INGREDIENT_ICONS[(h >>> 4) % cat.INGREDIENT_ICONS.length];
    const words = title.split(/\s+/).filter(Boolean);
    const initials = words.length >= 2
      ? (words[0][0] + words[1][0]).toUpperCase()
      : title.slice(0, 2).toUpperCase();
    return { palette, icon, initials };
  }

  const api = {
    hashStr,
    hash6,
    isValidQuiz,
    isValidFlashcard,
    classifyItems,
    computeDeckSignature,
    computeDeckCover,
  };

  root.ChefBC = root.ChefBC || {};
  root.ChefBC.orderHelpers = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
