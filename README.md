# Pengembangan Layanan Flash Card Berbasis REST API dengan Implementasi Algoritma FSRS

Repositori Tugas Akhir ini mengimplementasikan layanan *Learning Platform* terpusat berbasis **REST API** yang memisahkan logika penjadwalan pengulangan berjarak **FSRS (*Free Spaced Repetition Scheduler*)** dan evaluasi **Multiple Choice** dari antarmuka aplikasi *client*.

## Komponen Utama

```text
├── learning-platform-backend/      # Server REST API (Node.js, Express, TypeScript, Prisma, PostgreSQL)
│   ├── prisma/schema.prisma        # Skema relasional developer, app, deck, item, card state, & log
│   ├── src/
│   │   ├── fsrs/                   # Perhitungan DSR (Difficulty, Stability, Retrievability) & Dynamic Adjustment
│   │   ├── middlewares/            # Autentikasi JWT (Developer Dashboard) & X-API-Key (Aplikasi Client)
│   │   └── modules/                # Endpoint auth, apps, decks, items, ai, evaluation, progress, & analytics
│   └── tests/                      # Pengujian unit & integrasi endpoint menggunakan Vitest
│
├── learning-platform-dashboard/    # Antarmuka Developer Dashboard (React, TypeScript, Tailwind CSS, Vite)
│   ├── src/pages/                  # Manajemen Kredensial, Bank Soal, AI Generator, & Learning Analytics
│   └── public/
│       ├── pet-battle.html         # Game Client 1: Pet Battle & Evolution (Phaser 3)
│       ├── baking-chef.html        # Game Client 2: Baking Chef (Phaser 3)
│       └── games/                  # Modul CSS, REST API preloader, sprite, & Phaser Scene tiap game
│
├── pet-battle-game/                # Paket mandiri Game Client 1
└── baking-chef-game/               # Paket mandiri Game Client 2
```

## Menjalankan Proyek Secara Lokal

```bash
# 1. Backend REST API
cd learning-platform-backend
npm install
npx prisma migrate deploy
npm test
npm run dev

# 2. Developer Dashboard & Game Client
cd ../learning-platform-dashboard
npm install
npm run dev
```

## Ringkasan Benchmark & Validasi

Pengukuran penuh terhadap backend produksi (`https://fsrs-learning-platform.vercel.app`, 5 sampel per endpoint setelah warm-up TLS) tersedia di [BENCHMARK_REPORT.md](learning-platform-backend/docs/BENCHMARK_REPORT.md).

| Pengujian | Hasil |
| :--- | :--- |
| Throughput mesin FSRS-5 in-memory (10.000 siklus) | `27.74 ms` total (`2.77 µs/op`, `~360.510 ops/detik`) |
| `GET /health` | Rata-rata `162 ms` (p95 `170.6 ms`) |
| `GET /api/decks` (`X-API-Key`) | Rata-rata `174.4 ms` (p95 `184.6 ms`) |
| `GET /api/items?limit=100` (`X-API-Key`) | Rata-rata `173.3 ms` (p95 `180.2 ms`) |
| `GET /api/items?limit=100` (`If-None-Match` ETag) | `304 Not Modified`, hemat **100% bandwidth** (`29.596 B`) |
| `GET /api/evaluation/due` (`X-API-Key`) | Rata-rata `189.6 ms` (p95 `214.6 ms`) |
| `GET /api/dashboard/analytics/summary` (`Bearer JWT`) | Rata-rata `189.2 ms` (p95 `225 ms`) |
| Isolasi autentikasi `X-API-Key` & `Bearer JWT` | **Lulus 100%** (tanpa/palsu → `401`) |
