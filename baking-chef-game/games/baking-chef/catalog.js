(function () {
  const RECIPES = [
    {
      id: 'cupcake',
      title: 'Vanilla Berry Cupcake',
      shortTitle: 'Berry Cupcake',
      ingredients: ['Flour', 'Sugar', 'Butter', 'Eggs', 'Vanilla'],
      batterColor: '#fde68a',
      batterRim: '#f472b6',
      batterHex: 0xfde68a,
      customerId: 'bunny',
      orderQuote: 'Aku mau Vanilla Berry Cupcake yang manis!',
      coinReward: 25,
    },
    {
      id: 'choco',
      title: 'Triple Choco Lava',
      shortTitle: 'Choco Lava',
      ingredients: ['Flour', 'Milk', 'Chocolate', 'Butter', 'Eggs'],
      batterColor: '#78350f',
      batterRim: '#451a03',
      batterHex: 0x92400e,
      customerId: 'bear',
      orderQuote: 'Tolong buatkan Triple Choco Lava hangat!',
      coinReward: 30,
    },
    {
      id: 'shortcake',
      title: 'Strawberry Shortcake',
      shortTitle: 'Shortcake',
      ingredients: ['Flour', 'Sugar', 'Milk', 'Butter', 'Strawberry'],
      batterColor: '#fbcfe8',
      batterRim: '#f43f5e',
      batterHex: 0xfbcfe8,
      customerId: 'cat',
      orderQuote: 'Meow~ Aku ingin Strawberry Shortcake segar!',
      coinReward: 30,
    },
    {
      id: 'pancake',
      title: 'Golden Honey Pancake',
      shortTitle: 'Honey Pancake',
      ingredients: ['Flour', 'Milk', 'Eggs', 'Butter', 'Honey'],
      batterColor: '#fcd34d',
      batterRim: '#d97706',
      batterHex: 0xfcd34d,
      customerId: 'bear',
      orderQuote: 'Madu dan pancake hangat pasti lezat!',
      coinReward: 25,
    },
    {
      id: 'cinnamon',
      title: 'Swirl Cinnamon Roll',
      shortTitle: 'Cinnamon Roll',
      ingredients: ['Flour', 'Sugar', 'Butter', 'Milk', 'Cinnamon'],
      batterColor: '#f5d0a9',
      batterRim: '#b45309',
      batterHex: 0xf5d0a9,
      customerId: 'bunny',
      orderQuote: 'Harum kayu manisnya menggoda sekali!',
      coinReward: 35,
    },
    {
      id: 'cheesetart',
      title: 'Creamy Cheese Tart',
      shortTitle: 'Cheese Tart',
      ingredients: ['Flour', 'Eggs', 'Butter', 'Cheese', 'Salt'],
      batterColor: '#fef08a',
      batterRim: '#eab308',
      batterHex: 0xfef08a,
      customerId: 'cat',
      orderQuote: 'Buatkan Creamy Cheese Tart keju lumer ya!',
      coinReward: 35,
    },
  ];

  const CUSTOMERS = {
    bear: {
      id: 'bear',
      name: 'Bobo Beruang',
      happyQuotes: ['Mmm! Manis & lembut sekali!', 'Kue terbaik di kota! ★★★', 'Aku pasti kembali lagi besok!'],
      okQuotes: ['Enak! Terima kasih Chef!', 'Lumayan lezat, aku suka!'],
      tryQuotes: ['Wah, rasanya unik! Ayo coba lagi!'],
    },
    bunny: {
      id: 'bunny',
      name: 'Mimi Kelinci',
      happyQuotes: ['Kyaaa! Cantik & lezat sekali!', 'Aromanya bikin hati senang! ★★★', 'Chef hebat banget!'],
      okQuotes: ['Manisnya pas! Terima kasih!', 'Suka banget sama tampilannya!'],
      tryQuotes: ['Semangat Chef! Lain kali pasti makin lezat!'],
    },
    cat: {
      id: 'cat',
      name: 'Mochi Kucing',
      happyQuotes: ['Purrfect!! Lezatnya meleleh!', 'Meow~ Bintang tiga untukmu! ★★★', 'Favoritku sepanjang masa!'],
      okQuotes: ['Meow, enak! Makasih ya Chef!', 'Hangat dan bikin kenyang!'],
      tryQuotes: ['Meow~ Jangan menyerah, coba racik lagi!'],
    },
  };

  const SHOP_HATS = [
    { id: 'none', name: 'Topi Koki Klasik', desc: 'Topi putih pita pink bawaan koki.', price: 0, badge: '👩‍🍳' },
    { id: 'berry-bow', name: 'Pita Stroberi', desc: 'Pita manis berkilau di topi koki.', price: 40, badge: '🎀' },
    { id: 'star-glasses', name: 'Kacamata Bintang', desc: 'Tampil keren ala koki selebriti!', price: 80, badge: '🌟' },
    { id: 'gold-crown', name: 'Mahkota Master Chef', desc: 'Mahkota emas juara toko kue!', price: 150, badge: '👑' },
  ];

  const SHOP_THEMES = [
    {
      id: 'strawberry',
      name: 'Pastel Stroberi',
      desc: 'Nuansa krim vanila & stroberi manis.',
      price: 0,
      swatch: '#FF5D8F',
      awningA: '#FF6B9D',
      awningB: '#FFF9F0',
      tintHex: 0xffe4ec,
      bannerBg: '#C93664',
    },
    {
      id: 'matcha',
      name: 'Matcha Mint',
      desc: 'Nuansa hijau pistachio yang segar.',
      price: 60,
      swatch: '#10B981',
      awningA: '#2EC4B6',
      awningB: '#F4FFF8',
      tintHex: 0xd1fae5,
      bannerBg: '#047857',
    },
    {
      id: 'caramel',
      name: 'Karamel Cokelat',
      desc: 'Nuansa emas madu & cokelat hangat.',
      price: 100,
      swatch: '#F59E0B',
      awningA: '#F59E0B',
      awningB: '#FFFBEB',
      tintHex: 0xfef3c7,
      bannerBg: '#B45309',
    },
    {
      id: 'blueberry',
      name: 'Langit Blueberry',
      desc: 'Nuansa ungu-biru ajaib penuh bintang.',
      price: 140,
      swatch: '#6366F1',
      awningA: '#818CF8',
      awningB: '#F5F3FF',
      tintHex: 0xe0e7ff,
      bannerBg: '#4338CA',
    },
  ];

  const CHEF_RANKS = [
    { level: 1, title: 'Koki Pemula', minExp: 0 },
    { level: 2, title: 'Koki Muda', minExp: 120 },
    { level: 3, title: 'Patissier Andal', minExp: 280 },
    { level: 4, title: 'Master Kue', minExp: 500 },
    { level: 5, title: 'Grand Chef', minExp: 800 },
  ];

  function getRankForExp(exp) {
    const val = Math.max(0, Number(exp) || 0);
    let current = CHEF_RANKS[0];
    let next = CHEF_RANKS[1] || null;
    for (let i = 0; i < CHEF_RANKS.length; i++) {
      if (val >= CHEF_RANKS[i].minExp) {
        current = CHEF_RANKS[i];
        next = CHEF_RANKS[i + 1] || null;
      }
    }
    if (!next) {
      return { level: current.level, title: current.title, currentExp: val, nextExp: val, pct: 100 };
    }
    const span = Math.max(1, next.minExp - current.minExp);
    const pct = Math.max(6, Math.min(100, Math.round(((val - current.minExp) / span) * 100)));
    return { level: current.level, title: current.title, currentExp: val, nextExp: next.minExp, pct };
  }

  function normalizeClientState(raw, fallbackRecipeId) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const validHatIds = new Set(SHOP_HATS.map((h) => h.id));
    const validThemeIds = new Set(SHOP_THEMES.map((t) => t.id));
    const validRecipeIds = new Set(RECIPES.map((r) => r.id));

    const ownedHats = Array.isArray(src.ownedHats)
      ? Array.from(new Set(['none', ...src.ownedHats.filter((id) => validHatIds.has(id))]))
      : ['none'];
    const ownedThemes = Array.isArray(src.ownedThemes)
      ? Array.from(new Set(['strawberry', ...src.ownedThemes.filter((id) => validThemeIds.has(id))]))
      : ['strawberry'];

    const equippedHat = validHatIds.has(src.equippedHat) && ownedHats.includes(src.equippedHat) ? src.equippedHat : 'none';
    const equippedTheme = validThemeIds.has(src.equippedTheme) && ownedThemes.includes(src.equippedTheme) ? src.equippedTheme : 'strawberry';

    const recipeStars = {};
    if (src.recipeStars && typeof src.recipeStars === 'object') {
      Object.entries(src.recipeStars).forEach(([k, v]) => {
        if (validRecipeIds.has(k)) recipeStars[k] = Math.max(0, Math.min(3, Number(v) || 0));
      });
    }

    const bakedCounts = {};
    if (src.bakedCounts && typeof src.bakedCounts === 'object') {
      Object.entries(src.bakedCounts).forEach(([k, v]) => {
        if (validRecipeIds.has(k)) bakedCounts[k] = Math.max(0, Number(v) || 0);
      });
    }

    const lastRecipe = validRecipeIds.has(src.lastRecipe)
      ? src.lastRecipe
      : (validRecipeIds.has(fallbackRecipeId) ? fallbackRecipeId : RECIPES[0].id);

    return {
      game: 'baking-chef',
      coins: Math.max(0, Math.round(Number(src.coins) || 0)),
      flavorBoost: Math.max(0, Math.min(100, Math.round(Number(src.flavorBoost) || 0))),
      ownedHats,
      equippedHat,
      ownedThemes,
      equippedTheme,
      recipeStars,
      bakedCounts,
      lastRecipe,
    };
  }

  function getRecipeById(id) {
    return RECIPES.find((r) => r.id === id) || RECIPES[0];
  }

  function getThemeById(id) {
    return SHOP_THEMES.find((t) => t.id === id) || SHOP_THEMES[0];
  }

  function getHatById(id) {
    return SHOP_HATS.find((h) => h.id === id) || SHOP_HATS[0];
  }

  window.ChefCatalog = {
    RECIPES,
    CUSTOMERS,
    SHOP_HATS,
    SHOP_THEMES,
    CHEF_RANKS,
    getRankForExp,
    normalizeClientState,
    getRecipeById,
    getThemeById,
    getHatById,
  };
})();
