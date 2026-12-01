# Design Spec: Penyelarasan Proposal TA ISTTS, Penyederhanaan Fitur, & Restrukturisasi Kode Natural (Pendekatan 2)

**Tanggal:** 2026-12-01  
**Judul Resmi TA:** Pengembangan Layanan Flash Card Berbasis REST API dengan Implementasi Algoritma FSRS  
**Mahasiswa:** Kevin Andrew Wijaya (NRP 220310638 — Informatika ISTTS Surabaya)

---

## 1. Tujuan & Alasan (Intent & Why)

Aplikasi saat ini telah berfungsi penuh di produksi, namun memiliki beberapa ciri khas hasil generasi AI (*AI telltales*) serta kelebihan fitur (*feature creep*) di luar dokumen Proposal Tugas Akhir resmi yang telah disetujui penguji (Ir. Edwin Pramana, Ph.D; Grace Levina Dewi, S.Kom., M.Kom.; Dr. Eka Rahayu Setyaningsih, S.Kom., M.Kom.; Kevin Setiono, S.Kom., M.Kom.) dan dosen pembimbing (Evan Kusuma Susanto, S.Kom., M.Kom.).

Tujuan perombakan ini adalah:
1. **Menyelaraskan 100% perilaku sistem dan fitur UI dengan Proposal TA resmi** (termasuk Batasan Program No. 1–9, Pesan Reviewer 1–4, serta Mockup Gambar 2 & Gambar 3).
2. **Menghilangkan tampilan dan struktur kode "buatan AI"** (palet ungu-neon SaaS, banjir emoji di dashboard, istilah brosur marketing, file tunggal 2.700–4.900 baris, dan komentar banner ASCII kaku).
3. **Mempertahankan sentuhan Phaser.js sebagai inti visual kedua Game Client** (*Pet Battle & Evolution* dan *Baking Chef*), namun menyederhanakan alur dan tombol antarmukanya agar bersih, mudah dipahami anak SD, dan mudah dijelaskan baris demi baris saat sidang.

---

## 2. Goals, Non-Goals, & Anti-Goals

### Goals
- **Kepatuhan Batasan No. 5 Proposal (Hal. 16):** Game client murni bertindak sebagai front-end REST API—tidak menyimpan database soal lokal (`FALLBACK_DECKS`), tidak memiliki mode offline / outbox lokal, tidak memakai PWA Service Worker (`sw-games.js`), dan tidak menghitung jadwal FSRS secara mandiri di sisi client.
- **Kepatuhan Pesan 5 Reviewer 2 — Dynamic FSRS Adjustment (Hal. 7, 16, 17):** Menyambungkan kembali sinyal perilaku `{ responseTimeMs, quizAccuracy }` ke `engine.review(card, grade, now, signals)` di backend `evaluation.service.ts` sehingga jawaban benar yang sangat lambat atau akurasi kuis rendah memberi penalti kesulitan sementara (`difficultyPenalty`) yang memperpendek interval review.
- **Kepatuhan Syarat No. 6 / Reviewer 4 — Resource Caching Multimedia (Hal. 9–10, 20–21):** Mempertahankan endpoint `GET /api/assets/manifest`, dukungan `ETag` (`304 Not Modified`), serta *preloading* aset gambar/audio ke dalam memori/tekstur client & Phaser.js pada awal sesi.
- **Kepatuhan Domain Materi Batasan No. 8 (Hal. 17):** Fokus materi contoh dan preset pada kosakata Bahasa Inggris dasar tematik untuk siswa SD (menghapus preset Bahasa Perancis di AI Generator dan mengarsipkan deck non-Inggris jika tidak dipakai).
- **Dashboard Akademik Bersih (React + Tailwind):** Palet warna putih bersih (`bg-white`), latar abu terang (`bg-slate-50`), *border* abu tipis (`border-slate-200`), aksen biru standar (`blue-600`), tanpa efek *blur glow*, tanpa gradien ungu-violet, tanpa emoji di label/tombol, dan copywriting lugas berbahasa Indonesia akademik.
- **Pemangkasan Fitur Dashboard di Luar Proposal (dengan 2 Alat Bantu Pendekatan 2):**
  - **Dipertahankan:**
    1. Manajemen Kredensial Aplikasi (`X-API-Key`, target retensi standar, dan **QR Link Akses Game Siswa** untuk memudahkan uji coba 10 anak SD).
    2. Manajemen Bank Soal (CRUD Deck & Materi Flashcard/Multiple Choice terkait `sourceFlashcardId`, filter sederhana, URL gambar/audio, ekspor/impor CSV sederhana).
    3. AI Content Generator (ekstraksi teks/PDF via Gemini API menjadi draf Flashcard & Multiple Choice untuk ditinjau guru sebelum disimpan—tanpa embel-embel klaim "2nd-Pass AI Audit" di UI Bank Soal).
    4. Monitoring & Learning Analytics yang menampilkan **tepat 4 indikator rumus Proposal Hal. 13–14** (*Retention State* $R_{avg}$, *Mastery Prediction* $S \ge 7$ hari, *Difficult Topics*, *Completion Time Estimation*), grafik kurva retensi, tabel progres siswa & riwayat review/kuis (mendukung pemantauan 10 siswa × 5 sesi + ekspor CSV tabel sederhana), serta **tab Uji Simulasi FSRS sederhana** untuk mendemokan *Rencana Uji Coba No. 2*.
  - **Dihapus dari UI Dashboard:** *Live API Inspector*, *Tuning Manual 19 Bobot FSRS (`w0..w18`)*, *Panel Kalibrasi RMSE/Brier/Log-Loss & Optimizer Bobot*, *Proyeksi 14 Hari*, *Cetak Rapor A4*, *Time-Travel Geser Hari*, dan *Tombol Audit AI di Bank Soal*.
- **Penyederhanaan Kedua Game Client Phaser.js (Sesuai Mockup Gambar 2 & Gambar 3):**
  - **Dihapus dari kedua game:** Tombol *PWA Install* + file manifest/SW PWA, *Mode Offline & Outbox*, *Peti Harian 0/5*, *6 Lencana Achievement*, *Sapu Ulangan*, *Modal Tutorial Pop-up otomatis*, *4 Boss Tier Selector*, *Jurus Pamungkas Ultimate Bar*, *3 Rush Mode*, *Whisk Emas Fever Bar*, serta *Mini-game Ketuk Oven 180°C & Ketuk Topping Kue*.
  - **Dipertahankan & Diperkuat di Phaser.js:**
    1. **Pet Battle & Evolution** (`/pet-battle.html` + aset modular di `/games/pet-battle/`):
       - Pilih profil siswa (`siswa_01` s.d. `siswa_10` atau input ID siswa untuk uji coba 10 anak SD × 5 sesi) & pilih monster pendamping.
       - Menu ringkas: profil monster (Level, EXP bar menuju evolusi, Poin), pilih deck Bahasa Inggris SD, tombol **Mulai Latihan Kartu (Flashcard)** dan **Masuk Battle Arena (Kuis)**.
       - **Fase 1 — Flashcard Training (mengikuti Gambar 2 Hal. 12):** Header berisi tombol Menu, EXP/Progress Bar kartu harian, dan EXP; area utama menampilkan kartu Flashcard (gambar ilustrasi, kata Inggris, tombol audio pelafalan, arti setelah dibalik, dan 4 tombol FSRS `Again | Hard | Good | Easy` beserta estimasi interval dari server) berdampingan dengan karakter monster pendamping yang bereaksi senang/semangat.
       - **Fase 2 — Battle Arena (Phaser.js Turn-Based RPG):** Kanvas **Phaser 3** menampilkan arena, monster pemain vs monster lawan, HP bar kedua pihak, animasi serangan proyektil/efek partikel & ekspresi terkena serangan; panel bawah menampilkan soal Multiple Choice dari materi flashcard dengan timer bar **15 detik** (sesuai Proposal Hal. 12: *Critical Hit*, *Normal Hit*, *Weak Hit* berdasarkan `responseTimeMs`).
    2. **Baking Chef** (`/baking-chef.html` + aset modular di `/games/baking-chef/`):
       - Pilih profil siswa (`siswa_01` s.d. `siswa_10`) & pilih resep kue.
       - **Fase 1 — Sesi Latihan Kosakata Bahan Kue (Flashcard FSRS):** Kartu bahan kue (gambar ilustrasi, nama Inggris, audio pelafalan, arti Indonesia, 4 tombol `Again | Hard | Good | Easy` + progress bar).
       - **Fase 2 — Sesi Evaluasi Resep (Phaser.js Kitchen — mengikuti Gambar 3 Hal. 13):** Kanvas **Phaser 3** santai menampilkan dapur kue, karakter koki, mangkuk adonan (*mixing bowl*) yang terisi bertahap setiap bahan benar dimasukkan, dan kue jadi di akhir resep; panel bawah menampilkan instruksi urutan bahan resep + 4 tombol pilihan ganda `A | B | C | D` yang memanggil `/api/evaluation/quiz`.
- **Modularisasi File & Pembersihan Gaya Komentar AI:**
  - Tidak ada lagi file `.html` atau `.tsx` ribuan baris. Masing-masing game dipecah menjadi HTML kerangka tipis (~120–180 baris) + modul CSS & JS terpisah (`style.css`, `api.js`, `sprites.js`, `scene.js`, `main.js`, rata-rata `120–350` baris per file).
  - Halaman React yang besar (`AnalyticsPage.tsx`, `QuestionBankPage.tsx`, `AppsPage.tsx`) dipecah menjadi sub-komponen terfokus (`120–300` baris per file).
  - Menghapus seluruh blok komentar dekoratif `// =====...` dan header `@file` `@description` kaku di backend maupun frontend; menyisakan komentar teknis singkat yang wajar ditulis mahasiswa pada rumus/logika inti.

### Non-Goals
- Mengubah skema tabel database PostgreSQL/Prisma (`schema.prisma`) yang sudah berjalan di produksi Supabase—skema saat ini tetap utuh agar data yang ada tidak rusak dan tidak perlu migrasi destruktif.
- Menghapus endpoint backend yang sudah diuji unit test bila tidak mengganggu (cukup rapikan kode & komentar, serta aktifkan kembali `Dynamic FSRS Adjustment` di `reviewCard`).

### Anti-Goals (Hal yang Akan Menggagalkan Tujuan Walaupun Jalan Teknis)
- Menyisakan gradien neon ungu-pink, *glassmorphism* berlebihan, atau deretan emoji di UI Dashboard pengembang.
- Menyisakan satu file `.html` atau `.js` di atas ~500 baris yang langsung terlihat hasil *dump* LLM saat dibuka di teks editor dosen.
- Menyisakan fitur `Mode Offline` atau `Service Worker PWA` yang melanggar tertulis **Batasan No. 5 Proposal**.

---

## 3. Pendekatan yang Dipertimbangkan (Approaches)

1. **Pendekatan 1 — Selaras Ketat 1:1 Murni Proposal:** Memangkas seluruh fitur di luar teks proposal termasuk QR Link dan Simulator FSRS. Sangat ketat, tetapi menyulitkan pembagian link saat uji lapangan 10 anak SD dan kurang praktis saat mendemokan pengujian rumus FSRS di sidang.
2. **Pendekatan 2 (Dipilih) — Selaras Proposal + Simpan 2 Alat Bantu Praktis (QR Link Siswa & Uji Simulasi FSRS Sederhana):** Menyederhanakan seluruh UI Dashboard ke tema akademik putih–biru, menyederhanakan kedua game Phaser.js sesuai Mockup Gambar 2 & Gambar 3, menghapus PWA/Offline, memecah seluruh file raksasa menjadi modul kecil, namun tetap menyimpan modal **QR Akses Game** di halaman Aplikasi dan tab **Simulasi FSRS** sederhana di halaman Analytics. *(Mudah dilepas kapan saja bila nantinya tidak diperlukan).*

---

## 4. Rancangan Teknis Per Komponen

### A. Backend (`learning-platform-backend`)
1. **Aktifkan `Dynamic FSRS Adjustment` sesuai Proposal Hal. 7 & 16 (`src/modules/evaluation/evaluation.service.ts`):**
   - Pada `reviewCard(app, input)`: ambil akurasi kuis terkait flashcard (`const quizAccuracy = input.quizAccuracy ?? (await deriveQuizAccuracy(user.id, item.id));`), lalu teruskan sinyal `{ responseTimeMs: input.responseTimeMs, quizAccuracy: quizAccuracy ?? undefined }` sebagai argumen ke-4 pada `engine.review(card, GRADE[input.rating], now, signals)`.
   - Perbarui juga `getDueCards` preview agar opsional menyertakan pratinjau konsisten, dan sesuaikan unit test di `tests/api/evaluation.test.ts` untuk memverifikasi `difficultyPenalty > 0` saat `responseTimeMs` lambat atau `quizAccuracy` rendah pada kartu `GOOD`/`EASY`.
2. **Pembersihan Komentar Kode:**
   - Bersihkan garis pembatas `// ====` dan JSDoc kaku di `src/**/*.ts`, `prisma/seed.ts`, dan `README.md`.

### B. Developer Dashboard (`learning-platform-dashboard`)
1. **Tema Visual & Navigasi (`src/components/Layout.tsx`, `src/pages/LoginPage.tsx`, `src/index.css`):**
   - Sidebar putih/abu gelap sederhana tanpa gradien ungu (`bg-slate-900` polos atau `bg-white border-r border-slate-200` — kita gunakan **sidebar putih bersih dengan aksen biru `blue-600`** seperti dashboard admin Bootstrap/Tailwind mahasiswa pada umumnya, header sederhana bertuliskan **FSRS Learning Platform — Dashboard Pengembang**).
   - `LoginPage.tsx`: Form kartu putih sederhana di tengah latar `bg-slate-100` (tanpa panel marketing kiri berlampu blur dan tanpa jargon berlebih; tetap sediakan tombol kecil *"Isi Akun Demo"* agar mudah dites).
2. **Modularisasi Halaman:**
   - `src/pages/AppsPage.tsx` (~250 baris) + `src/components/apps/QrShareModal.tsx` (~130 baris):
     - Daftar aplikasi, buat aplikasi baru (nama, deskripsi, target retensi `0.70–0.99`), salin/putar/nonaktifkan `X-API-Key`, dan tombol **Bagikan Link / QR Game**. Tanpa *Live API Inspector* dan tanpa *Tuning 19 Bobot*.
   - `src/pages/QuestionBankPage.tsx` (~280 baris) + `src/components/bank/ItemForm.tsx` (~200 baris) + `src/components/bank/ItemList.tsx` (~200 baris):
     - Pilih/buat/hapus Deck, form tambah/edit Flashcard & Multiple Choice (dengan tautan `sourceFlashcardId` serta input `imageUrl` / `audioUrl` + pratinjau gambar kecil), filter tipe & pencarian, paginasi sederhana, serta ekspor/impor CSV. Tanpa tombol *Audit AI* di Bank Soal.
   - `src/pages/AiGeneratorPage.tsx` (~280 baris):
     - Pilih deck tujuan, input teks materi atau unggah PDF (preset contoh khusus **Kosakata Bahasa Inggris SD** sesuai Batasan 8), jumlah kartu, tombol **Buat Draf Soal**, tabel/daftar tinjau & edit draf Flashcard + Pilihan Ganda, lalu **Simpan ke Deck**.
   - `src/pages/AnalyticsPage.tsx` (~180 baris) yang memuat 3 sub-komponen bersih:
     - `src/components/analytics/MetricsOverview.tsx` (~220 baris): Tepat **4 kartu indikator Proposal Hal. 13–14** lengkap dengan label rumus singkat ($R_{avg}$, $S \ge 7$ hari, *Difficult Topics*, *Completion Time*) + grafik garis retensi memori.
     - `src/components/analytics/StudentMonitoringTable.tsx` (~240 baris): Filter aplikasi/deck/siswa, tombol **Unduh CSV**, tabel rekap siswa (mendukung evaluasi 10 siswa SD × 5 sesi: jumlah review, rata-rata `response time`, rata-rata stabilitas $S$, dan akurasi kuis pilihan ganda), serta daftar log review & status kartu FSRS.
     - `src/components/analytics/FsrsSimulatorTab.tsx` (~180 baris): Urutan klik tombol `Again / Hard / Good / Easy` untuk melihat tabel perubahan $D$, $S$, $R$, dan interval hari sesuai rumus FSRS.

### C. Dua Aplikasi Game Client Phaser.js (`public/pet-battle.html` + `public/games/pet-battle/*` & `public/baking-chef.html` + `public/games/baking-chef/*`)
1. **Konfigurasi Routing Statis (`learning-platform-dashboard/vercel.json`) & Sinkronisasi Folder Mandiri:**
   - Perbarui regex `vercel.json` agar mengecualikan `games/` selain `pet-battle.html`, `baking-chef.html`, dan `assets/`.
   - Hapus file PWA yang melanggar Batasan 5 (`sw-games.js`, `manifest-pet-battle.json`, `manifest-baking-chef.json`, `icon-pet-battle.svg`, `icon-baking-chef.svg`) dan perbarui `scripts/check-games-syntax.mjs` agar memvalidasi seluruh file `.js` modular pada `public/games/**` serta folder mandiri `pet-battle-game/` dan `baking-chef-game/`.
2. **Arsitektur File Game 1 — Pet Battle & Evolution (`pet-battle.html` + `games/pet-battle/`):**
   - `pet-battle.html` (~150 baris): Struktur layar bersih (Pilih Siswa/Monster -> Menu Utama -> Latihan Flashcard [layout 2 kolom sesuai Gambar 2 Proposal: Kartu di kiri, Monster + Status EXP di kanan] -> Battle Arena Phaser.js -> Ringkasan Skor).
   - `games/pet-battle/style.css` (~130 baris): Styling kartu, tombol 4 rating FSRS, dan tata letak responsif PC/tablet tanpa efek neon berlebihan.
   - `games/pet-battle/api.js` (~160 baris): Klien REST API murni (`X-API-Key`), `ETag` cache, serta **Resource Preloader** (`GET /api/assets/manifest` -> pra-muat `Image` & `Audio` ke memori cache browser/Phaser sesuai Syarat No. 6 Proposal).
   - `games/pet-battle/sprites.js` (~260 baris): SVG vektor monster pendamping (3 elemen × 3 tahap evolusi bersih) dan monster lawan untuk dirender menjadi tekstur Phaser 3.
   - `games/pet-battle/battle-scene.js` (~280 baris): Kelas `Phaser.Scene` (`BattleArenaScene`) yang menggambar latar arena 2D, HP bar pemain & musuh, animasi idle bernapas, animasi serangan turn-based (*Critical Hit / Normal Hit / Weak Hit* dari rasio timer **15 detik**), teks angka *damage* melayang, dan ekspresi menang/kalah.
   - `games/pet-battle/main.js` (~300 baris): Pengendali sesi latihan Flashcard FSRS (`/api/evaluation/due` & `/api/evaluation/review` dengan `responseTimeMs`), sesi Battle Multiple Choice (`/api/evaluation/quiz` timer **15 detik**), audio pelafalan kata, dan sinkronisasi progres (`/api/progress`).
3. **Arsitektur File Game 2 — Baking Chef (`baking-chef.html` + `games/baking-chef/`):**
   - `baking-chef.html` (~140 baris): Struktur layar santai (*chill game* sesuai Gambar 3 Proposal: Pilih Siswa & Resep -> Latihan Kosakata Bahan Flashcard FSRS -> Dapur Evaluasi Resep Phaser.js -> Ringkasan Kue Selesai).
   - `games/baking-chef/style.css` (~120 baris): Warna krem-hangat patisserie ramah anak yang rapi dan sederhana.
   - `games/baking-chef/api.js` (~150 baris): Klien REST API murni (`X-API-Key`), preloader aset multimedia `/api/assets/manifest`, pengambilan antrean FSRS & pengiriman hasil review/kuis/progres.
   - `games/baking-chef/sprites.js` (~220 baris): SVG karakter koki, mangkuk adonan, dan ilustrasi kue hasil resep untuk tekstur Phaser 3.
   - `games/baking-chef/kitchen-scene.js` (~250 baris): Kelas `Phaser.Scene` (`KitchenScene`) yang merender meja dapur, koki yang bereaksi senang/bingung, animasi bahan masuk ke mangkuk adonan setiap langkah benar, serta tampilan kue matang di akhir sesi (tanpa mini-game tap oven/topping yang rumit).
   - `games/baking-chef/main.js` (~280 baris): Alur latihan kartu bahan FSRS dan kuis urutan bahan resep (*recipe sequencing* Multiple Choice 4 opsi A/B/C/D sesuai Gambar 3 Proposal).

---

## 5. Keputusan Teknis untuk Implementer (Builder Calls)
- Penyimpanan lokal di browser game (`localStorage`) **hanya** digunakan untuk menyimpan preferensi sesi ringan (ID siswa terakhir yang dipilih, konfigurasi URL/API key dari parameter QR, dan cache ETag HTTP), **bukan** database soal cadangan atau kalkulasi jadwal FSRS lokal. Bila server tidak terjangkau, game menampilkan pesan koneksi ke server REST API secara jujur sesuai arsitektur client-server.
- Folder `pet-battle-game/` dan `baking-chef-game/` di akar repositori tetap disinkronkan dengan struktur modular baru (`index.html` + subfolder aset `games/...` atau relatif `css/` & `js/`) sehingga tetap membuktikan klaim Tabel 2 Proposal Hal. 19 (*game client Phaser.js terpisah dan independen dari backend*).
- Seluruh pengujian unit & rute HTTP Vitest di backend diperbarui dan wajib lulus 100% bersama `npm run check:games` dan `npm run build` dashboard sebelum di-deploy ke Vercel.
