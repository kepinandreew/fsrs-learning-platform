(function (root) {
  'use strict';

  // Katalog tampilan murni (bukan resep statis). Seluruh isi pesanan berasal dari deck di database.
  const CAKE_DESIGNS = [
    {
      id: 'cupcake',
      title: 'Berry Cupcake',
      shortTitle: 'Cupcake',
      moodColor: '#FFB3CF',
      moodAccent: '#FFE8F0',
      moodHex: 0xffb3cf,
      batterHex: 0xfde68a,
      tintVariants: [0xff6b9d, 0x6ec6ff, 0xffc83d, 0xa78bfa],
      bgKey: 'mood_cupcake',
    },
    {
      id: 'choco',
      title: 'Choco Lava',
      shortTitle: 'Choco Lava',
      moodColor: '#8B4A2B',
      moodAccent: '#FFC83D',
      moodHex: 0x8b4a2b,
      batterHex: 0x92400e,
      tintVariants: [0x6b351b, 0xff8fab, 0x3ddbb2, 0xffc83d],
      bgKey: 'mood_choco',
    },
    {
      id: 'shortcake',
      title: 'Strawberry Shortcake',
      shortTitle: 'Shortcake',
      moodColor: '#FF6B81',
      moodAccent: '#FFF4E0',
      moodHex: 0xff6b81,
      batterHex: 0xfbcfe8,
      tintVariants: [0xff4f81, 0x3ddbb2, 0xffb703, 0xc084fc],
      bgKey: 'mood_shortcake',
    },
    {
      id: 'pancake',
      title: 'Honey Pancake',
      shortTitle: 'Pancake',
      moodColor: '#FFC83D',
      moodAccent: '#FFF1C2',
      moodHex: 0xffc83d,
      batterHex: 0xfcd34d,
      tintVariants: [0xffb703, 0xff6b9d, 0x6ec6ff, 0x3ddbb2],
      bgKey: 'mood_pancake',
    },
    {
      id: 'cinnamon',
      title: 'Cinnamon Roll',
      shortTitle: 'Cinnamon Roll',
      moodColor: '#D98B4F',
      moodAccent: '#FFE3C7',
      moodHex: 0xd98b4f,
      batterHex: 0xf5d0a9,
      tintVariants: [0xfff4e0, 0xf59e0b, 0xff8fab, 0x6ee7b7],
      bgKey: 'mood_cinnamon',
    },
    {
      id: 'cheesetart',
      title: 'Cheese Tart',
      shortTitle: 'Cheese Tart',
      moodColor: '#FFE066',
      moodAccent: '#FFF8D6',
      moodHex: 0xffe066,
      batterHex: 0xfef08a,
      tintVariants: [0xffc83d, 0xfb7185, 0x7b61ff, 0x3ddbb2],
      bgKey: 'mood_cheesetart',
    },
  ];

  const INGREDIENT_ICONS = [
    { id: 'flour', label: 'Tepung', color: 0xfff4e0 },
    { id: 'sugar', label: 'Gula', color: 0xffe4ec },
    { id: 'butter', label: 'Mentega', color: 0xffc83d },
    { id: 'eggs', label: 'Telur', color: 0xfde68a },
    { id: 'vanilla', label: 'Vanila', color: 0xfef3c7 },
    { id: 'milk', label: 'Susu', color: 0xe0f2fe },
    { id: 'chocolate', label: 'Cokelat', color: 0x8b4a2b },
    { id: 'strawberry', label: 'Stroberi', color: 0xff4f81 },
    { id: 'honey', label: 'Madu', color: 0xf59e0b },
    { id: 'cinnamon', label: 'Kayu Manis', color: 0xd97706 },
    { id: 'cheese', label: 'Keju', color: 0xffe066 },
    { id: 'salt', label: 'Garam', color: 0x6ec6ff },
  ];

  const JAR_SHAPES = ['star', 'circle', 'triangle', 'diamond', 'heart', 'square'];
  const JAR_COLORS = [0xff4f81, 0xffc83d, 0x3ddbb2, 0x6ec6ff, 0x7b61ff, 0xff8a5b];

  const DECK_COVER_PALETTES = [
    { bg: '#FF4F81', hex: 0xff4f81, light: '#FFE4EC' },
    { bg: '#3DDBB2', hex: 0x3ddbb2, light: '#D1FAE5' },
    { bg: '#FFC83D', hex: 0xffc83d, light: '#FEF3C7' },
    { bg: '#7B61FF', hex: 0x7b61ff, light: '#EDE9FE' },
    { bg: '#6EC6FF', hex: 0x6ec6ff, light: '#E0F2FE' },
    { bg: '#FF8A5B', hex: 0xff8a5b, light: '#FFEDD5' },
    { bg: '#F472B6', hex: 0xf472b6, light: '#FCE7F3' },
    { bg: '#10B981', hex: 0x10b981, light: '#D1FAE5' },
    { bg: '#F59E0B', hex: 0xf59e0b, light: '#FEF3C7' },
    { bg: '#3B82F6', hex: 0x3b82f6, light: '#DBEAFE' },
    { bg: '#EC4899', hex: 0xec4899, light: '#FCE7F3' },
    { bg: '#8B5CF6', hex: 0x8b5cf6, light: '#EDE9FE' },
  ];

  // ID dan harga dipertahankan dari v1 agar akun lama tetap kompatibel 100%.
  const SHOP_HATS = [
    { id: 'none', name: 'Topi Koki Klasik', desc: 'Topi putih pita pink bawaan Chef Pip.', price: 0, badge: '👩‍🍳' },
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
      swatch: '#FF4F81',
      awningA: 0xff4f81,
      awningB: 0xfff4e0,
      tintHex: 0xffe4ec,
      bannerBg: 0xc72e5e,
    },
    {
      id: 'matcha',
      name: 'Matcha Mint',
      desc: 'Nuansa hijau pistachio yang segar.',
      price: 60,
      swatch: '#3DDBB2',
      awningA: 0x3ddbb2,
      awningB: 0xf4fff8,
      tintHex: 0xd1fae5,
      bannerBg: 0x1fa583,
    },
    {
      id: 'caramel',
      name: 'Karamel Cokelat',
      desc: 'Nuansa emas madu & cokelat hangat.',
      price: 100,
      swatch: '#FFC83D',
      awningA: 0xffc83d,
      awningB: 0xfffbeb,
      tintHex: 0xfef3c7,
      bannerBg: 0xd9961a,
    },
    {
      id: 'blueberry',
      name: 'Langit Blueberry',
      desc: 'Nuansa ungu-biru ajaib penuh bintang.',
      price: 140,
      swatch: '#7B61FF',
      awningA: 0x7b61ff,
      awningB: 0xf5f3ff,
      tintHex: 0xe0e7ff,
      bannerBg: 0x4f46e5,
    },
  ];

  // Lv 1-5 dipertahankan persis; Lv 6-7 tambahan baru dengan hadiah koin satu kali.
  const CHEF_RANKS = [
    { level: 1, title: 'Koki Pemula', minExp: 0, rewardCoins: 0 },
    { level: 2, title: 'Koki Muda', minExp: 120, rewardCoins: 20 },
    { level: 3, title: 'Patissier Andal', minExp: 280, rewardCoins: 35 },
    { level: 4, title: 'Master Kue', minExp: 500, rewardCoins: 50 },
    { level: 5, title: 'Grand Chef', minExp: 800, rewardCoins: 75 },
    { level: 6, title: 'Chef Bintang', minExp: 1200, rewardCoins: 100 },
    { level: 7, title: 'Legenda Dapur', minExp: 1800, rewardCoins: 150 },
  ];

  function getCakeById(id) {
    return CAKE_DESIGNS.find((c) => c.id === id) || CAKE_DESIGNS[0];
  }

  function getHatById(id) {
    return SHOP_HATS.find((h) => h.id === id) || SHOP_HATS[0];
  }

  function getThemeById(id) {
    return SHOP_THEMES.find((t) => t.id === id) || SHOP_THEMES[0];
  }

  const api = {
    CAKE_DESIGNS,
    INGREDIENT_ICONS,
    JAR_SHAPES,
    JAR_COLORS,
    DECK_COVER_PALETTES,
    SHOP_HATS,
    SHOP_THEMES,
    CHEF_RANKS,
    getCakeById,
    getHatById,
    getThemeById,
  };

  root.ChefBC = root.ChefBC || {};
  root.ChefBC.catalog = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
