// Cosmetic Shop Catalog: Hats, Auras & Island Decor (Coins only; never affects leaderboard points or FSRS)
export const SHOP_ITEMS = [
  { id: 'none', category: 'hat', name: 'Polos', cost: 0, desc: 'Tampilan asli' },
  { id: 'wizard', category: 'hat', name: 'Topi Penyihir', cost: 45, desc: 'Topi ungu bintang' },
  { id: 'shades', category: 'hat', name: 'Kacamata Keren', cost: 70, desc: 'Gaya jagoan' },
  { id: 'crown', category: 'hat', name: 'Mahkota Emas', cost: 110, desc: 'Mahkota raja' },
  { id: 'halo', category: 'hat', name: 'Lingkar Bintang', cost: 150, desc: 'Cahaya juara' },
  { id: 'pirate', category: 'hat', name: 'Topi Kapten', cost: 130, desc: 'Petualang laut' },
  { id: 'aura_none', category: 'aura', name: 'Tanpa Aura', cost: 0, desc: 'Aura alami' },
  { id: 'aura_spark', category: 'aura', name: 'Aura Emas', cost: 85, desc: 'Kilau bintang emas' },
  { id: 'aura_flame', category: 'aura', name: 'Aura Api', cost: 120, desc: 'Cincin bara hangat' },
  { id: 'aura_aqua', category: 'aura', name: 'Aura Air', cost: 120, desc: 'Gelembung berkilau' },
  { id: 'decor_none', category: 'decor', name: 'Pulau Polos', cost: 0, desc: 'Halaman alami' },
  { id: 'decor_lantern', category: 'decor', name: 'Lentera Bintang', cost: 60, desc: 'Lentera hangat pulau' },
  { id: 'decor_fountain', category: 'decor', name: 'Kolam Kristal', cost: 95, desc: 'Pancuran air jernih' },
  { id: 'decor_camp', category: 'decor', name: 'Tenda Kemah', cost: 115, desc: 'Kemah petualang' },
  { id: 'decor_sakura', category: 'decor', name: 'Pohon Sakura', cost: 140, desc: 'Pohon bunga mekar' },
];

export function getShopItem(id) {
  return SHOP_ITEMS.find((x) => x.id === id) || null;
}
