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
