(function (root) {
  'use strict';

  // Profil kurasi OPSIONAL untuk deck tertentu.
  // Deck tanpa entri di sini otomatis memakai Mesin Adaptif Deck (deck-adapter.js) 100%.
  const DECK_PROFILES = {
    // Deck baking bawaan: menjaga kompatibilitas orderKey (cupcake, choco, dll.) dengan bintang v1/v2.
    '00000000-0000-4000-8000-000000000005': {
      curatedOrders: [
        {
          orderKey: 'cupcake',
          title: 'Vanilla Berry Cupcake',
          cakeId: 'cupcake',
          tintIdx: 0,
          customerId: 'bunny',
          keywords: ['flour', 'sugar', 'butter', 'eggs', 'vanilla'],
          quote: 'Aku mau Vanilla Berry Cupcake yang manis!',
        },
        {
          orderKey: 'choco',
          title: 'Triple Choco Lava',
          cakeId: 'choco',
          tintIdx: 0,
          customerId: 'bear',
          keywords: ['flour', 'milk', 'chocolate', 'butter', 'eggs'],
          quote: 'Tolong buatkan Triple Choco Lava hangat!',
        },
        {
          orderKey: 'shortcake',
          title: 'Strawberry Shortcake',
          cakeId: 'shortcake',
          tintIdx: 0,
          customerId: 'cat',
          keywords: ['flour', 'sugar', 'milk', 'butter', 'strawberry'],
          quote: 'Meow~ Aku ingin Strawberry Shortcake segar!',
        },
        {
          orderKey: 'pancake',
          title: 'Golden Honey Pancake',
          cakeId: 'pancake',
          tintIdx: 0,
          customerId: 'bear',
          keywords: ['flour', 'milk', 'eggs', 'butter', 'honey'],
          quote: 'Madu dan pancake hangat pasti lezat!',
        },
        {
          orderKey: 'cinnamon',
          title: 'Swirl Cinnamon Roll',
          cakeId: 'cinnamon',
          tintIdx: 0,
          customerId: 'bunny',
          keywords: ['flour', 'sugar', 'butter', 'milk', 'cinnamon'],
          quote: 'Harum kayu manisnya menggoda sekali!',
        },
        {
          orderKey: 'cheesetart',
          title: 'Creamy Cheese Tart',
          cakeId: 'cheesetart',
          tintIdx: 0,
          customerId: 'cat',
          keywords: ['flour', 'eggs', 'butter', 'cheese', 'salt'],
          quote: 'Buatkan Creamy Cheese Tart keju lumer ya!',
        },
      ],
    },
  };

  function getDeckProfile(deckId) {
    return DECK_PROFILES[deckId] || null;
  }

  const api = { DECK_PROFILES, getDeckProfile };
  root.ChefBC = root.ChefBC || {};
  root.ChefBC.deckProfiles = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
