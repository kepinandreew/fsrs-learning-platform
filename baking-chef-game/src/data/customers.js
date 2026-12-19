(function (root) {
  'use strict';

  const CUSTOMERS = {
    bear: {
      id: 'bear',
      name: 'Bobo Beruang',
      starter: true,
      unlockText: 'Tersedia dari awal',
      colorHex: 0xc88a55,
      orderTemplates: [
        'Aku mau {cake} bertopik {topic}!',
        'Buatkan aku {cake} tentang {topic} ya!',
        'Pesan {cake} spesial {topic}, Chef!',
        'Wah, {cake} rasa {topic} pasti lezat!',
        'Tolong siapkan {cake} topik {topic}!',
        'Perutku lapar! Mau {cake} ({topic})!',
      ],
      happyQuotes: ['Mmm! Manis & lembut sekali!', 'Kue terbaik di kota! ★★★', 'Aku pasti kembali lagi besok!'],
      okQuotes: ['Enak! Terima kasih Chef!', 'Lumayan lezat, aku suka!'],
      tryQuotes: ['Wah, rasanya unik! Ayo coba lagi!'],
    },
    bunny: {
      id: 'bunny',
      name: 'Mimi Kelinci',
      starter: true,
      unlockText: 'Tersedia dari awal',
      colorHex: 0xffb3cf,
      orderTemplates: [
        'Kyaa! Aku mau {cake} bertopik {topic}!',
        'Boleh pesan {cake} soal {topic}, Chef?',
        'Pasti lucu deh {cake} rasa {topic}!',
        'Siapkan {cake} tema {topic} untukku ya!',
        'Aku suka {cake} tentang {topic}!',
        'Ayo buat {cake} bertopik {topic} bersama!',
      ],
      happyQuotes: ['Kyaaa! Cantik & lezat sekali!', 'Aromanya bikin hati senang! ★★★', 'Chef Pip hebat banget!'],
      okQuotes: ['Manisnya pas! Terima kasih!', 'Suka banget sama tampilannya!'],
      tryQuotes: ['Semangat Chef! Lain kali pasti makin lezat!'],
    },
    cat: {
      id: 'cat',
      name: 'Mochi Kucing',
      starter: true,
      unlockText: 'Tersedia dari awal',
      colorHex: 0xfde68a,
      orderTemplates: [
        'Meow~ Aku ingin {cake} bertopik {topic}!',
        'Buatkan {cake} tentang {topic}, meow!',
        'Pesan satu {cake} tema {topic} hangat ya!',
        'Meow, {cake} soal {topic} terdengar enak!',
        'Chef, racikkan {cake} topik {topic}!',
        'Purr~ Aku tunggu {cake} ({topic}) ya!',
      ],
      happyQuotes: ['Purrfect!! Lezatnya meleleh!', 'Meow~ Bintang tiga untukmu! ★★★', 'Favoritku sepanjang masa!'],
      okQuotes: ['Meow, enak! Makasih ya Chef!', 'Hangat dan bikin kenyang!'],
      tryQuotes: ['Meow~ Jangan menyerah, coba racik lagi!'],
    },
    duck: {
      id: 'duck',
      name: 'Dodo Bebek',
      starter: false,
      unlockRule: { type: 'totalBaked', count: 3 },
      unlockText: 'Terbuka setelah memasak 3 kue!',
      colorHex: 0xffc83d,
      orderTemplates: [
        'Kwek! Aku pesan {cake} bertopik {topic}!',
        'Ayo buat {cake} seru soal {topic}, kwek!',
        'Kwek-kwek! {cake} rasa {topic} dong!',
        'Chef Pip, buatkan {cake} tentang {topic}!',
        'Wah asyik, ada {cake} tema {topic}!',
        'Kwek! Aku tidak sabar cicip {cake} ({topic})!',
      ],
      happyQuotes: ['Kwek-kwek!! Rasanya bikin menari!', 'Enak banget sampai mau terbang! ★★★', 'Chef paling top sedunia!'],
      okQuotes: ['Kwek! Lumayan gurih dan manis!', 'Makasih Chef, perutku senang!'],
      tryQuotes: ['Kwek~ Tidak apa-apa, ayo masak lagi!'],
    },
    fox: {
      id: 'fox',
      name: 'Rara Rubah',
      starter: false,
      unlockRule: { type: 'firstThreeStar' },
      unlockText: 'Terbuka setelah meraih 3 bintang pertama!',
      colorHex: 0xff8a5b,
      orderTemplates: [
        'Halo Chef! Siapkan {cake} bertopik {topic} ya.',
        'Aku dengar {cake} topik {topic} di sini enak!',
        'Mari kita uji {cake} tema {topic} buatanmu!',
        'Satu {cake} elegan bertopik {topic}, silakan!',
        'Penasaran dengan {cake} soal {topic}!',
        'Buatkan {cake} ({topic}) terbaikmu ya, Chef!',
      ],
      happyQuotes: ['Luar biasa! Rasanya sangat istimewa!', 'Bintang tiga penuh untuk Chef Pip! ★★★', 'Toko kue terbaik yang pernah kukunjungi!'],
      okQuotes: ['Cukup memuaskan, terima kasih Chef!', 'Rasa yang manis dan hangat!'],
      tryQuotes: ['Terus berlatih ya Chef, aku percaya padamu!'],
    },
  };

  const CUSTOMER_ORDER = ['bear', 'bunny', 'cat', 'duck', 'fox'];
  const STARTER_CUSTOMERS = ['bear', 'bunny', 'cat'];

  function evaluateUnlockedCustomers(clientState) {
    const baked = clientState && clientState.bakedCounts ? clientState.bakedCounts : {};
    const stars = clientState && clientState.recipeStars ? clientState.recipeStars : {};
    const prevUnlocked = (clientState && clientState.bc && clientState.bc.acct && Array.isArray(clientState.bc.acct.unlockedCustomers))
      ? clientState.bc.acct.unlockedCustomers
      : [];

    const totalBaked = Object.values(baked).reduce((sum, n) => sum + (Number(n) || 0), 0);
    const hasThreeStar = Object.values(stars).some((s) => Number(s) >= 3);

    const out = new Set([...STARTER_CUSTOMERS, ...prevUnlocked.filter((id) => Boolean(CUSTOMERS[id]))]);
    if (totalBaked >= 3) out.add('duck');
    if (hasThreeStar) out.add('fox');

    return CUSTOMER_ORDER.filter((id) => out.has(id));
  }

  function formatOrderQuote(customerId, cakeTitle, topicTitle, seedNum) {
    const cust = CUSTOMERS[customerId] || CUSTOMERS.bear;
    const pool = cust.orderTemplates;
    const tpl = pool[Math.abs(Number(seedNum) || 0) % pool.length];
    return tpl.replace('{cake}', cakeTitle).replace('{topic}', topicTitle);
  }

  const api = {
    CUSTOMERS,
    CUSTOMER_ORDER,
    STARTER_CUSTOMERS,
    evaluateUnlockedCustomers,
    formatOrderQuote,
  };

  root.ChefBC = root.ChefBC || {};
  root.ChefBC.customers = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
