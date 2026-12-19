(function (root) {
  'use strict';

  const ob = root.ChefBC && root.ChefBC.orderBuilder
    ? root.ChefBC.orderBuilder
    : (typeof require === 'function' ? require('./order-builder.js') : null);
  const dp = root.ChefBC && root.ChefBC.deckProfiles
    ? root.ChefBC.deckProfiles
    : (typeof require === 'function' ? require('../data/deck-profiles.js') : null);

  function adaptDeck({ deck, items, unlockedCustomers, dueFlashcardIds, localAttemptMap, prevDeckSig, prevOrderKeys }) {
    const { flashcards, quizzes } = ob.classifyItems(items);
    const signature = ob.computeDeckSignature(items);
    const profile = deck && dp ? dp.getDeckProfile(deck.id) : null;
    const orders = ob.buildOrderList({
      deck,
      quizzes,
      flashcards,
      unlockedCustomers,
      dueFlashcardIds,
      localAttemptMap,
      profile,
      prevOrderKeys: prevDeckSig && prevDeckSig !== signature ? prevOrderKeys : null,
    });

    const changed = Boolean(prevDeckSig && prevDeckSig !== signature);
    return {
      deck,
      cover: ob.computeDeckCover(deck),
      flashcards,
      quizzes,
      orders,
      signature,
      changed,
      hasFlashcards: flashcards.length > 0,
      hasQuizzes: quizzes.length > 0,
      isEmpty: flashcards.length === 0 && quizzes.length === 0,
    };
  }

  const api = { adaptDeck };
  root.ChefBC = root.ChefBC || {};
  root.ChefBC.deckAdapter = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
