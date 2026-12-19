(function (root) {
  'use strict';

  const STRINGS = {
    appTitle: 'Toko Kue Ajaib Chef Pip',
    bootLoading: 'Memanaskan oven ajaib...',
    bootError: 'Ups, bahannya gagal dimuat. Coba lagi ya!',
    bootRetry: 'Coba Lagi',
    bootTips: [
      'Mengulang kartu di Pantry bikin ingatan makin kuat!',
      'Kumpulkan Bumbu Ajaib dari Pantry untuk bantu di Dapur!',
      'Jawab 3 benar berturut-turut untuk nyalakan Mode Fever!',
      'Setiap kue punya warna suasana yang berbeda-beda!',
    ],

    loginTab: 'Masuk',
    registerTab: 'Daftar Baru',
    resetTab: 'Lupa Sandi',
    emailLabel: 'Email Siswa',
    nameLabel: 'Nama Koki Cilik',
    resetNameLabel: 'Nama Lengkap Saat Daftar',
    passLabel: 'Kata Sandi',
    newPassLabel: 'Kata Sandi Baru (min. 4)',
    showPass: 'Lihat',
    hidePass: 'Sembunyi',
    loginBtn: 'Masuk ke Toko!',
    registerBtn: 'Buka Toko Kue!',
    resetBtn: 'Simpan Sandi Baru',
    forgotLink: 'Lupa kata sandi?',
    backLoginLink: 'Kembali ke Masuk',
    loginFriendlyErr: 'Ups, email atau kata sandinya belum cocok. Coba lagi ya!',
    offlineBanner: 'Mode offline: memakai data tersimpan',

    hubCookBtn: 'MASAK!',
    hubPantryBtn: 'Pantry',
    hubShopBtn: 'Toko',
    hubAlbumBtn: 'Album',
    hubRankBtn: 'Peringkat',
    hubDecksBtn: 'Topik',
    hubNewBadge: 'BARU',
    hubSpecialTitle: 'Menu Spesial Hari Ini',
    hubNoMcHint: 'Belum ada soal di topik ini',
    hubNoFcHint: 'Belum ada kartu di topik ini',
    hubNewDeckToast: 'Ada topik & pesanan baru!',
    hubNewOrderToast: 'Ada pesanan baru di etalase!',
    hubSyncing: 'Mengambil resep dari dapur pusat...',
    hubDeckDeactivated: 'Topik sebelumnya tidak aktif, dipindah ke topik tersedia.',

    deckModalTitle: 'Rak Topik Belajar',
    deckRefreshBtn: 'Cek Resep Baru',
    deckSearchPlaceholder: 'Cari topik...',
    deckEmptyMsg: 'Topik ini belum punya kartu atau soal.',

    pantryTitle: 'Rak Pantry',
    pantryReveal: 'Lihat!',
    pantryDoneTitle: 'Bahan Lengkap!',
    pantryToKitchen: 'Langsung Masak!',
    pantryToHub: 'Ke Toko',
    pantryRates: {
      AGAIN: 'Lupa',
      HARD: 'Susah',
      GOOD: 'Bisa',
      EASY: 'Mudah!',
    },

    kitchenStepLabel: 'Langkah {cur} / {total}',
    kitchenBoostBtn: 'Bumbu Ajaib',
    kitchenChecking: 'Sedang mengecek...',
    kitchenNextBtn: 'Lanjut',
    kitchenSkippedItem: 'Soal ini sudah diganti di pusat.',
    kitchenConfirmExit: 'Keluar ke Toko sekarang?',

    chefTips: [
      'Ayo pilih bahan yang paling tepat!',
      'Kocok terus sampai adonannya lembut!',
      'Pelanggan pasti senang sama kuemu!',
      'Jangan takut salah, kita belajar bareng!',
    ],

    praiseShort: ['Hebat!', 'Keren, Chef!', 'Tepat sekali!', 'Pintar!', 'Yummy!'],
    tryShort: ['Hampir tepat! Yuk ingat lagi!', 'Tidak apa-apa, coba lagi nanti!', 'Tetap semangat, Chef!'],
  };

  function format(template, vars) {
    if (!template) return '';
    return String(template).replace(/\{(\w+)\}/g, (_, k) => (vars && vars[k] !== undefined ? String(vars[k]) : ''));
  }

  const api = { STRINGS, format };
  root.ChefBC = root.ChefBC || {};
  root.ChefBC.i18n = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
