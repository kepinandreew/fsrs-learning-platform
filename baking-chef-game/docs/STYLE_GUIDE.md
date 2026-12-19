# Style Guide — Toko Kue Ajaib Chef Pip (Fase 0)

Dokumen ini menjadi acuan baku untuk seluruh pembuatan aset gambar dan UI di Phaser 3 (`baking-chef-game`).

---

## 1. Identitas Visual: Candy-Gloss Chibi 2D
- **Referensi rasa:** game casual mobile modern yang hangat, mengilap, jenuh, dan ramah anak 6–10 tahun (*Cookie Run*, *Cooking Diary*, *Toca Kitchen*).
- **Kontras dengan versi lama:** tidak memakai warna pucat/kusam, tidak ada gaya campuran (clipart vs semi-3D), tidak ada karakter terpotong kaku di pinggang tanpa pose dinamis.
- **Kesan utama:** *tactile* (terasa seperti permen/jelly yang enak ditekan), bulat, ceria, dan penuh cahaya hangat.

---

## 2. Palet Warna Baku

### 2.1 Warna Inti & UI
| Token | Hex | Kegunaan |
|---|---|---|
| `cream` | `#FFF4E0` | Latar panel, kartu, kanvas terang |
| `vanilla` | `#FFE8B8` | Latar sekunder, papan kayu muda |
| `cocoa` | `#3B1F14` | **Semua outline** & teks utama |
| `cocoa-soft` | `#7A4A35` | Teks sekunder, bayangan kayu |
| `raspberry` | `#FF4F81` | Tombol aksi utama, pita Chef Pip |
| `raspberry-dark` | `#C72E5E` | Bibir bawah tombol 3D & bayangan pink |
| `butter` | `#FFC83D` | Koin, bintang, cahaya hangat, fever |
| `butter-dark` | `#D9961A` | Bibir bawah tombol kuning & outline emas |
| `mint` | `#3DDBB2` | Jawaban benar, sukses, sarung tangan oven |
| `mint-dark` | `#1FA583` | Bibir bawah tombol mint |
| `blueberry` | `#7B61FF` | Aksen sekunder, mode Fever/ajaib |
| `sky` | `#6EC6FF` | Ikon Pantry, tombol "Mudah!" |
| `oops` | `#FF8A5B` | Feedback salah yang lembut (jingga hangat, bukan merah marah) |

### 2.2 Mood Warna per Desain Kue (6)
| ID Desain | Warna Dominan | Aksen | Suasana |
|---|---|---|---|
| `cupcake` | `#FFB3CF` | `#FFE8F0` | Langit pink, awan gula |
| `choco` | `#8B4A2B` | `#FFC83D` | Dapur cokelat hangat, lampu emas |
| `shortcake` | `#FF6B81` | `#FFF4E0` | Taman stroberi segar |
| `pancake` | `#FFC83D` | `#FFF1C2` | Pagi cerah, sinar madu |
| `cinnamon` | `#D98B4F` | `#FFE3C7` | Senja karamel hangat |
| `cheesetart` | `#FFE066` | `#FFF8D6` | Dapur krem keju lembut |

---

## 3. Aturan Menggambar Karakter & Aset

### 3.1 Proporsi Chibi
- **Rasio kepala : badan = 1 : 1.4** (kepala besar ekspresif, badan mungil membulat).
- **Mata:** besar oval, iris cokelat hangat dengan gradien karamel, **2 highlight putih** (satu bulat besar di kiri atas, satu titik kecil di kanan bawah).
- **Pipi:** oval lembut coral/pink dengan 2–3 garis blush halus atau gradasi lembut.
- **Tangan & kaki:** membulat (tanpa jari yang terlalu kurus/realistis), pose dinamis (*full-body* untuk scene yang memperlihatkan karakter penuh).

### 3.2 Outline & Shading (3-Step Glossy)
1. **Outline:** selalu berwarna cokelat tua `#3B1F14` (bukan hitam pekat `#000000`), ketebalan konsisten **6–8 px** pada kanvas sumber 1024×1024, ujung membulat (*round cap & join*). Garis detail dalam lebih tipis (2–3 px, lebih terang dari outline luar).
2. **Shading 3 tingkat:** warna dasar cerah/jenuh → bayangan sel (*cel shadow*) lembut hangat → highlight lengkung putih (*specular gloss* opacity 55–75%) di bagian atas-kiri (arah cahaya konsisten **dari kiri atas 45°**).
3. **Bayangan lantai:** elips lembut cokelat transparan (`rgba(59, 31, 20, 0.18)`) di bawah karakter dan objek meja.

### 3.3 Desain Chef Pip (Karakter Utama)
- Anak koki chibi ceria netral gender, rambut cokelat kastanye bergelombang manis.
- **Topi koki putih tinggi mengembang** dengan pita `raspberry` (`#FF4F81`).
- **Celemek (apron) krem** (`#FFF4E0`) di atas baju koki putih dengan kancing bintang `butter` (`#FFC83D`).
- **Sarung tangan oven (atau manset) mint** (`#3DDBB2`) sebagai ciri khas warna segar.
- **8 pose target (Fase 1):** `idle`, `wave`, `happy`, `oops`, `mixing_a`, `mixing_b`, `celebrate`, `think`.
- **3 overlay dandanan:** Pita Stroberi, Kacamata Bintang, Mahkota Master Chef (selaras titik tambat kepala).

### 3.4 Aturan "Do & Don't"
- **DO:** bentuk bulat membal, warna hangat jenuh, outline `#3B1F14`, kilap permen yang bersih, latar belakang dengan pencahayaan hangat dan kedalaman parallax.
- **DON'T:** hitam pekat `#000000`, gradasi keruh/abu-abu, tekstur foto/realistis pada makanan, teks acak tertanam di dalam gambar, elemen menakutkan atau sudut tajam.

---

## 4. Lembar Visual Acuan (Fase 0)

### Sheet 1 — Moodboard, Palet, Proporsi & Aturan Shading
![Style Guide Sheet 1 — Moodboard & Palet](C:/Users/vinz/.gemini/antigravity/brain/af2ff616-8200-4a81-b262-f40d9e7047d1/style_guide_sheet1_moodboard_1797580774526.jpg)

### Sheet 2 — Chef Pip (3 Pose), Pelanggan, Kue, Toples, UI Kit & Potongan Hub
![Style Guide Sheet 2 — Karakter, Aset & UI Kit](C:/Users/vinz/.gemini/antigravity/brain/af2ff616-8200-4a81-b262-f40d9e7047d1/style_guide_sheet2_characters_ui_1797580772178.jpg)

> [!NOTE]
> Jika gaya visual di kedua lembar ini sudah sesuai ekspektasimu, beri persetujuan untuk lanjut ke **Fase 1 (Produksi Aset)** dan **Fase 1b (Audio)**. Jika ada yang ingin diubah (misalnya warna rambut Chef Pip, ketebalan outline, tingkat gloss, atau suasana background), sebutkan sebelum kita memproduksi ±175 aset berikutnya.
