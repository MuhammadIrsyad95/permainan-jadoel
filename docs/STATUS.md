# Status proyek dan catatan pengembangan

Baca ini dulu di sesi baru. Aturan Parok-Parok ada di [PAROK.md](PAROK.md), cara menjalankan dan Firebase di
[README](../README.md), rencana fase online (historis) di [PHASE2.md](PHASE2.md).

## Checkpoint

| | |
| --- | --- |
| Commit | `e083cc26cce4a0c21520bb0c7e30e54643616290` |
| Pesan | `feat: improve Parok-Parok cycle and throwing mechanics` |
| Branch / remote | `main` / `origin/main` |
| Status | sudah commit dan push |

Perubahan yang belum di-commit (termasuk pembaruan dokumentasi ini saat ditulis) **bukan** bagian checkpoint.
Push ke `main` mungkin memicu deploy otomatis bila repo tersambung ke Vercel (belum dipastikan). Deploy manual belum
pernah dilakukan.

**Arah baru:** INYIAK HARIMAU (Petualangan Guguak Tinggi) adalah game utama (MVP open world sudah di-push `378dccb`; peningkatan mini GTA dan penyempurnaan visual di-commit lokal, belum di-push); lihat [PETUALANGAN.md](PETUALANGAN.md).

## Fakta implementasi

Fokus: **Kelereng** game utama, **Parok-Parok** game kedua.

### Grafik

- Sementara: di kampung, dan bila pengguna memilih TINGGI, kualitas tidak pernah diturunkan otomatis (hanya peringatan di console). OTOMATIS di Kelereng dan Parok-Parok tetap seperti semula.

- Masuk kampung: layar loading bertahap menutupi dunia sampai lengkap (`store/villageLoad.ts`, `VillageLoading.tsx`); semua shader dikompilasi di baliknya; susunan kampung disimpan selama halaman terbuka. Kode kampung tetap baru diunduh setelah permainannya dipilih.

### Kekuatan harimau (kampung) — belum divalidasi

- Spasi ketuk/tahan: lompat/super jump. Shift di udara: glide; di darat: sprint lalu super sprint; ke dinding: wall run. X: air dash. J/K/L: pukul/tendang/cakar. G: ground smash. T: tenaga harimau.
- Belum diuji di browser; test, lint, dan build sengaja ditunda sampai tahap validasi akhir.

### Nama dan HUD

- Game utama bernama **INYIAK HARIMAU** (dulu Petualangan Guguak Tinggi). Platform tetap PERMAINAN JADOEL; id internal `kampung` dan kunci simpanan tidak berubah.
- Logo, cover, dan icon **belum dibuat** (masih placeholder). Slot, skrip `npm run aset:inyiak`, dan brief gambar: [ASET_INYIAK.md](ASET_INYIAK.md).
- HP: joystick kiri bawah; tombol bulat kanan bawah (Cakar/tahan: ground smash, Lompat, Lari/Glide, Dash, Harimau, Pukul/tahan: tendang).

### Arah visual (keputusan pemilik)

- Hero tetap **anak laki-laki yang sama** (rambut hitam, seragam merah-putih, sandal biru); jangan dibuat dewasa atau chibi.
- Acuan: gameplay Prototype 2, open world GTA, lingkungan dan atmosfer Ghost of Tsushima.
- Model hero baru di `game/kampung/heroBody.ts` (proporsi natural, wajah, tangan, kaki, siku, kedipan, alis, rim light). Warga (`people.ts`), menu Karakter, Kelereng, dan Parok-Parok masih gaya lama. Belum dicek di browser.

### Arahan besar: aksi supernatural (sesi 28-12-2026)

Visi: open-world supernatural action, Minangkabau tempo dahulu; hero pendekar berpakaian silat hitam pewaris Harimau. Urutan: hero, combat, lingkungan, musuh, open world, presentasi.

Sudah ditulis, **belum pernah dijalankan atau dicek** (tanpa test, lint, tsc, build):
- Hero: baju silat hitam, galembong, sisampiang, deta (pakaian yang dibeli di kampung tetap bisa menggantikannya).
- Tangkis (V), Elak (Z), counter; NYAWA hero; tiga jenis lawan (`shared/kampung/foes.ts`, `game/kampung/Foes.tsx`): Siluman Kera, Pendekar Bayangan, Cindaku Rimba.
- `FEATURES.modern` sekarang `true` (kendaraan dan benda modern tampil lagi).

Belum: Rumah Gadang dan arsitektur lama (bangunan sekarang masih bergaya sekarang), tekstur PBR, sungai dan hutan baru, Palasik dan siluman ular, quest cerita, NPC pendekar, kuncian, model rig GLB, audio khusus.

### Bangunan (keputusan pemilik)

- Bangunan memakai gaya **Guguak Tinggi sekarang** (beton, bata, papan, atap seng/genteng). Jangan jadikan semua rumah gadang atau bergonjong; dunia tidak boleh terasa seperti desa museum. Rumah Gadang hanya boleh sebagai landmark khusus.
- Keputusan terakhir: dunia kembali ke **Guguak Tinggi seperti semula** (`FEATURES.modern = true`: jalan aspal dan paving, kendaraan, parabola, tiang listrik; tanpa kabut, pakis, batu, pematang, dan tambahan pohon). Cerita tetap tempo dahulu.

### Zaman 1100 (dibatalkan pemilik; kodenya tetap ada di balik saklar)

Keputusan terbaru: Guguak Tinggi seperti awal (`FEATURES.modern = true`, `FEATURES.ancient = false`). Butir di bawah hanya menjelaskan versi 1100 yang sekarang mati.

- `FEATURES.ancient = true`, `modern = false`: Guguak Tinggi sekitar tahun 1100 (rekaan, tidak ada catatan rupa aslinya). Rumah panggung kayu sederhana beratap ijuk/rumbia tanpa ukiran dan gonjong; masjid diganti balai, menara diganti gardu bambu, sekolah diganti rumah, lapangan jadi sasaran silek; jalan tanah; jembatan kayu (`game/kampung/ancient.ts`). Peta dan collision tetap.
- Belum disesuaikan: sepeda (dipakai misi), teks misi, nama di peta, pakaian warga.

### Tambahan

- U / tahan tombol Harimau saat tenaga penuh: Auman Raja Harimau (kena semua lawan di sekitar, tenaga habis).
- Pipeline hero GLB: `game/kampung/HeroModel.tsx` + `config/heroModel.json` (lihat ASET_INYIAK.md). Belum ada modelnya.

### HP landscape (khusus INYIAK HARIMAU)

- MULAI BERMAIN meminta fullscreen dan kunci landscape (`lib/landscape.ts`); bila tidak bisa, overlay "putar HP" (`kampung/LandscapeGate.tsx`) menutup layar dan dunia berhenti. Keluar kampung melepas kunci. Belum dicek di HP.

### Menu dan navigasi

- Menu utama (gaya launcher): hero besar INYIAK HARIMAU dengan tombol MULAI BERMAIN, lalu GAME LAINNYA (Kelereng, Parok-Parok, Segera Hadir) sebagai kartu kecil, lalu Hall of Fame, Karakter, Pengaturan, Tentang & Credits, bar akun, "Dibuat oleh: Muhammad Irsyad".
- Di menu utama, kampung 3D bisa diputar dengan drag atau swipe mendatar.
- Tombol kembali dari game ("Pilih Permainan") membuka halaman yang sama.
- Saklar di `src/config/features.ts`: `otherGames: false` (Petak Umpet dan lainnya) dan `onlineVs: false` (room online).
  Kodenya tetap ada.

### Kelereng

- Mode: Tantangan Para Jagoan, Petualangan, Latihan Bebas (sendiri atau lawan Udin), Tutorial. VS Teman: Coming Soon.
- Sentilan: latihan sendiri 10, lawan bot 8, tantangan 8 per pemain. Waktu membidik lawan bot 4 menit sampai Magrib
  (bedug). Kena dan gacoan berhenti di luar garis: sentil lagi tanpa mengurangi jatah.
- Gacoan (beda fisika): Si Bening, Gacoan Jumbo, Mata Kucing, Kelereng Susu.
- Petualangan, berurutan: Guci, Sikumbang, Rambuti, Tanah Lapang, Lapau Omde. Bintang 3 / 2 / 1 untuk sisa sentilan
  ≥5 / ≥3 / lainnya.
- Fisika Rapier deterministik, dipakai browser, AI, dan server ([simulation.ts](../src/shared/kelereng/simulation.ts)).

### Karakter dan lawan

- Karakter pemain: pakaian (Seragam SD, Kaos Main, Pramuka), rambut, topi, warna kulit. Baju Silat dan destar khusus Rudi.
- Sepuluh jagoan berurutan: Pikri, Rizkan, Fahmi, Hamdi, Da Ar, Da Im, Darian, Dalan, Da Ki Katuntang, Rudi Kaluang.
  Menang atas Rudi membuka Impossible. Darian, Dalan, dan Da Ki Katuntang saat ini memakai profil AI dan tampilan yang sama.
- Kemampuan jagoan hanya diatur lewat ketelitian AI; fisikanya sama dengan pemain.

### Hall of Fame, progres, akun

- Hall of Fame: hanya penakluk Rudi Kaluang, diverifikasi server dengan memutar ulang pertandingan (rinci di README).
- Progres tersimpan di browser (`permainan-jadoel:progress:v1`), belum disinkronkan antar perangkat.
- Akun tamu Firebase, profil, dan leaderboard opsional.

### Pengaturan

Grafik (Otomatis / Rendah / Sedang / Tinggi), Suara ON/OFF, Tampilkan FPS. Tersimpan di `permainan-jadoel:v1`
bersama gacoan, tampilan karakter, rekor latihan, dan nama tamu.

### Audio

Semua suara disintesis WebAudio ([audio.ts](../src/lib/audio.ts)): efek permainan, klik, fanfare, kicau burung,
bedug. **Tidak ada background music.**

### Environment dan visual

- Kampung Minangkabau prosedural: rumah gadang bergonjong, rangkiang, sawah, pegunungan, papan **LAPAU** dan
  **SD TANAH LAPANG**; arena Lapau berpapan **LAPAU OMDE**.
- Langit, awan, layangan, ayam, penonton. Kepadatan dan bayangan mengikuti preset grafik.
- Semua model dan tekstur dibuat lewat kode. Satu-satunya gambar: `public/games/*.jpg` untuk halaman utama (`kampung-hero.jpg` adalah render dari game sendiri).

### Teknologi

Next.js 16 (App Router, Turbopack), React 19, three 0.182 + React Three Fiber + drei, Zustand, Tailwind CSS 4,
Rapier (Kelereng), Firebase (opsional), Colyseus (workspace `server/`, belum di-deploy), TypeScript.

Next.js versi ini berbeda dari yang umum dikenal: baca panduan di `node_modules/next/dist/docs/` sebelum memakai API
Next.js baru (lihat [AGENTS.md](../AGENTS.md)).

## Keputusan desain

- Model, tekstur, dan suara dibuat lewat kode; biaya Rp0 (paket gratis Firebase Spark, tanpa billing).
- Lawan komputer tidak boleh curang secara fisika.
- Kolok hanya berbeda rupa.
- Background music pernah ditambahkan lalu dihapus atas permintaan.
- Link GitHub dihapus dari UI (masih boleh ada di dokumentasi).
- Parok: dua lemparan per cycle, kartu sisa menetap, tanpa animasi berjalan saat pindah sisi.

## Aturan yang tidak boleh diubah tanpa persetujuan pemilik

Proses:

1. Jangan commit, push, atau deploy tanpa diminta. Jangan force push.
2. Jangan mengubah Firebase Security Rules, konfigurasi deployment, atau konfigurasi Git.
3. Jangan memasukkan credential ke frontend atau GitHub (`.env.local`, `server/.env`, JSON service account, `secrets/`).
4. Jangan mengaktifkan layanan berbayar.
5. Jangan mengklaim sudah diuji bila belum benar-benar diuji.
6. Jangan menghapus repo atau file proyek.

Permainan:

1. Aturan klaim kartu Parok (seluruh kartu di luar garis dan terlepas).
2. Aturan cycle Parok: dua lemparan, urutan kedua dari kolok terjauh, urutan cycle berikutnya dari perolehan.
3. Kartu sisa tetap di arena.
4. Enam variasi kolok dengan fisika sama.
5. Jarak lempar 6 meter dan kontrol tarik-lepas.
6. Keadilan fisika Kelereng dan verifikasi Hall of Fame.
7. Nama LAPAU dan SD TANAH LAPANG.

Cara kerja yang disukai: bahasa Indonesia, laporan singkat, perubahan minimum, pengujian terarah dan dibatasi waktu
(tanpa simulasi panjang), tanpa dependency atau refactor besar kalau tidak diminta.

## Selesai

- Kelereng: semua mode di atas, sepuluh jagoan, Impossible, petualangan, tutorial, Hall of Fame.
- Parok-Parok: layar awal dan pratinjau, ante, mode Singkat dan Normal, cycle dua lemparan, lemparan kedua dari posisi
  kolok, kartu sisa menetap, urutan dari perolehan, benturan antar-kolok, penanda Sisi 1/2, debu dan suara.
- Menu utama dan pilih permainan; kampung Minangkabau.

## Belum selesai

- Parok: animasi berjalan dan memungut kolok (tidak diminta untuk saat ini).
- Parok: layar ringkasan cycle dan angka kartu beranimasi (pernah diminta; kemudian HUD sengaja diringkas jadi pop-up `+N Kartu`).
- Parok: bentuk benturan sesuai bentuk D.
- VS Teman / online (disembunyikan; server belum di-hosting).
- Congklak, Engklek, Lompat Tali, Layangan.
- Sinkronisasi progres antar perangkat.

## Bug dan keterbatasan yang diketahui

- Keterbatasan collision Parok: lihat [PAROK.md](PAROK.md#keterbatasan-collision-yang-diketahui).
- Parok: label "Sisi 2" mengikuti urutan lemparan. Kalau kolok berhenti sebelum melewati kotak, pelempar berdiri di
  tempat koloknya walau itu masih di belahan Sisi 1.
- `npm test` gagal menemukan berkas di Node 20 (pola glob); perlu Node 24, atau jalankan per berkas:
  `node --import tsx --test tests/parok.test.ts`.
- `tests/parok.test.ts` punya satu baris kosong berlebih di akhir (ditandai `git diff --check`).
- Permainan pernah dikeluhkan terasa lambat. Memindahkan AI Kelereng ke Web Worker pernah dicoba lalu dibatalkan;
  tidak ada di kode sekarang.
- Verifikasi Hall of Fame tidak bisa memastikan manusia yang membidik, dan tidak memeriksa batas waktu Magrib.

## Pengujian terakhir (pada checkpoint)

| Pemeriksaan | Hasil |
| --- | --- |
| `npm run typecheck`, ESLint, `npm run build` | lolos |
| Parok | 18/18 |
| Kelereng | 8/8 |
| Petak, progres, aturan, Hall of Fame | 20/20, dijalankan ulang saat dokumentasi ini ditulis |
| Browser desktop | satu cycle Parok penuh tanpa error |
| `tests/server/`, `npm run test:firebase` | **tidak** dijalankan |

## Belum diuji

- HP asli (termasuk cubit untuk zoom) dan layar potret sesudah perubahan cycle.
- Sentuhan sesudah perubahan cycle (sebelumnya diuji dengan emulasi).
- Suara dengan didengar langsung.
- Parok: permainan panjang sampai selesai di browser, 4 bot dengan banyak kolok di arena, dan lemparan kedua dari
  posisi sangat dekat atau di atas kotak.

## Rencana dan ide (belum diimplementasikan, belum disetujui)

- Ringkasan cycle Parok dengan tabel dan tombol "Lanjut".
- Animasi karakter berjalan dan memungut kolok.
- Benturan kolok berbentuk D.
- Membedakan profil AI Darian, Dalan, dan Da Ki Katuntang.
- Menghosting server online lalu menyalakan `onlineVs`.
- Game lainnya (lihat tahapan di PHASE2.md).
