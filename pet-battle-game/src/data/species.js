// 3 Starter Species x 3 Evolution Stages (Locked Plan §2 & §7 — No Lv.4)
export const SPECIES = {
  fire: {
    id: 'fire',
    element: 'Api',
    ultName: 'Meteor Matahari',
    primaryHex: 0xff8a1e,
    sparkHex: 0xfde047,
    auraHex: 0xf97316,
    stages: [
      { stage: 1, name: 'Ignimon', title: 'Lv.1 Bayi Api', scale: 1.0, spritePrefix: 'ignimon_lv1' },
      { stage: 2, name: 'Blazeon', title: 'Lv.2 Ksatria Bara', scale: 1.18, spritePrefix: 'ignimon_lv2' },
      { stage: 3, name: 'Solarex', title: 'Lv.3 Raja Matahari', scale: 1.4, spritePrefix: 'ignimon_lv3' },
    ],
  },
  water: {
    id: 'water',
    element: 'Air',
    ultName: 'Pusaran Samudra',
    primaryHex: 0x38bdf8,
    sparkHex: 0xbae6fd,
    auraHex: 0x0284c7,
    stages: [
      { stage: 1, name: 'Aquamon', title: 'Lv.1 Bayi Tirta', scale: 1.0, spritePrefix: 'aquamon_lv1' },
      { stage: 2, name: 'Tidalon', title: 'Lv.2 Penjaga Arus', scale: 1.18, spritePrefix: 'aquamon_lv2' },
      { stage: 3, name: 'Poseidra', title: 'Lv.3 Raja Samudra', scale: 1.4, spritePrefix: 'aquamon_lv3' },
    ],
  },
  leaf: {
    id: 'leaf',
    element: 'Daun',
    ultName: 'Badai Zamrud',
    primaryHex: 0x4ade80,
    sparkHex: 0xfef08a,
    auraHex: 0x16a34a,
    stages: [
      { stage: 1, name: 'Leafmon', title: 'Lv.1 Bayi Rimba', scale: 1.0, spritePrefix: 'leafmon_lv1' },
      { stage: 2, name: 'Floraon', title: 'Lv.2 Sayap Mekar', scale: 1.18, spritePrefix: 'leafmon_lv2' },
      { stage: 3, name: 'Sylvarch', title: 'Lv.3 Raja Rimba', scale: 1.4, spritePrefix: 'leafmon_lv3' },
    ],
  },
};

// Balanced for 6 Biomes (§7): Lv.2 around Biome 2, Lv.3 around Biome 4-5
export const EVOLUTION_THRESHOLDS = [
  { stage: 1, minExp: 0, nextExp: 200, baseAtk: 20 },
  { stage: 2, minExp: 200, nextExp: 600, baseAtk: 26 },
  { stage: 3, minExp: 600, nextExp: 1200, baseAtk: 34 },
];
