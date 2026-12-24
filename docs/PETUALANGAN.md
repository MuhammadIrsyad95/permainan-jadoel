# Petualangan Guguak Tinggi

Game utama baru: menjelajahi Jorong Guguak Tinggi (Nagari Guguak Tabek Sarojo, Kec. IV Koto, Agam). Kelereng dan
Parok-Parok menjadi mini-game yang ditemukan di kampung.

**Status: MVP open world bisa dimainkan** (24-12-2026, belum di-commit).

## Yang sudah ada

- MAIN GAME → Petualangan Guguak Tinggi. Area jalan x -280..520, z -750..580 meter dari Masjid Rambuti, delapan zona.
- Masjid Jami' Rambuti dengan model sendiri (dua lantai, dua tangga depan, kubah perak, menara terbuka), Kantor Wali
  Nagari, SD 16 dan lapangan, Masjid Tabek Sarojo, mushala, surau, lapau, toko, gapura, dan Jembatan Guranti.
- Jalan, lari, lompat, duduk di lapau, sepeda (gas dan rem), kamera (seret, roda, cubit), joystick.
- Peta kecil dan peta besar (geser, zoom, pilih tujuan, rute mengikuti jalan). Menu jeda: peta, misi, tas, karakter,
  pengaturan.
- 8 misi utama berantai, 8 misi sampingan, 6 tempat tersembunyi, jajanan dan pakaian yang dibeli dengan koin.
- Warga berdiri, berjalan, dan bersepeda; anak bermain bola; ayam, kucing, burung, anjing. Suara lingkungan sintetis,
  tanpa musik.
- Kelereng dan Parok-Parok dibuka dari kampung, dengan tombol kembali ke posisi semula.
- Progres tersimpan (`permainan-jadoel:kampung:v1`); simpanan versi lama diterima.

Kode: `src/config/guguak.ts` (data peta), `src/shared/kampung/` (dunia, penempatan, rute, misi; diuji di
`tests/kampung.test.ts`), `src/game/kampung/` (3D), `src/components/screens/KampungScreen.tsx` dan `kampung/` (HUD,
peta, menu), `src/store/kampung.ts`.

Nama warga fiktif. Tingkat keyakinan tiap tempat ada di `src/shared/kampung/places.ts` (terverifikasi / perkiraan) dan
tampil di peta besar. Rupa bangunan, tinggi tanah, lapangan, sawah, dan kolam adalah perkiraan. Satu bangunan OSM yang
menimpa serambi masjid tidak digambar terpisah.

## Performa (Edge di laptop; layar ukuran HP bukan HP asli)

Kualitas tinggi 37-74 draw call, 140-380 ribu segitiga, sekitar 60 FPS. Rendah: sekitar 38 draw call, 170 ribu
segitiga, 58 FPS dengan CPU diperlambat 4x. Memori JS sekitar 75 MB dan tidak naik setelah keluar-masuk.

## Belum ada

Uji di HP asli, uji dengar suara, panjat pohon, misi tambahan bertema pekerjaan harian, waktu yang berubah (selalu
sore). Di celah sangat sempit antar rumah kamera tertutup atap; karakter tampil sebagai siluet.

## Denah dasar

![Denah Guguak Tinggi](peta/guguak-tinggi.svg)

Sumber: jalan, sungai, dan bangunan dari **OpenStreetMap** (© OpenStreetMap contributors, lisensi ODbL; atribusi ini
wajib tampil di game). Titik landmark dari **Google Maps**. Citra satelit tidak disimpan di repo. Diambil 24-12-2026.

## Landmark terverifikasi

Posisi relatif terhadap Masjid Jami' Rambuti. Tinggi tanah perkiraan kasar (SRTM, resolusi ±30 m).

| Tempat | Lat, lon | Timur | Utara | Tinggi |
| --- | --- | --- | --- | --- |
| Masjid Jami' Rambuti | -0.3288608, 100.3661018 | 0 m | 0 m | ±954 m |
| Masjid Jami' Tabek Sarojo | -0.3229118, 100.3680786 | 220 m | 658 m | ±950 m |
| Selmira Boutique | -0.3267311, 100.3649391 | -129 m | 235 m | ±957 m |
| Lapau Kelok Bareco | -0.3299615, 100.3696906 | 399 m | -122 m | ±959 m |
| Jembatan Guranti | -0.3331318, 100.3660535 | -5 m | -472 m | ±932 m |

Pengamatan: permukiman memanjang utara–selatan di dataran yang relatif rata; di barat tanah turun ke lembah sungai
(sampai ±925 m, sekitar 300 m dari masjid); jembatan ±20 m lebih rendah dari kampung. Sawah tampak di citra satelit
terutama di barat lembah dan tenggara.

## Belum diverifikasi

- Batas petak sawah dan jenis vegetasi (OSM hampir tidak punya data ini).
- Bentuk, tinggi, dan warna bangunan, termasuk tampilan kedua masjid, lapau, dan jembatan (belum ada foto).
- Nama ruas jalan per segmen: Google Maps menulis "Jl. Guguak Tinggi" dan "Jl. Tabek Sarojo", OSM tidak menamainya.
- Apakah usaha yang disebut masih ada.
- Dua screenshot satelit dari pemilik proyek belum diterima.

## Riset lapangan lanjutan (24-12-2026)

Rincian: [peta/GUGUAK_STREETVIEW_RESEARCH.md](peta/GUGUAK_STREETVIEW_RESEARCH.md) · peta
[peta/guguak-poi.html](peta/guguak-poi.html). Belum ada perubahan kode dari riset ini.

- Street View tersedia (61 panorama, 2022 dan 2024); warung, surau, sekolah, lapangan, dan jembatan sudah didaftar.
- Butir "Belum diverifikasi" di atas sebagian terjawab: rupa bangunan yang terlihat dari jalan kini tercatat, dan sawah
  luas terlihat di timur serta selatan Lapau.
- Koreksi yang disarankan: sawah di selatan masjid sebenarnya tebing bambu, gonjong terlalu banyak, model masjid dan
  lapau belum mirip, lapangan bola di samping SD 16 layak jadi lokasi misi.

## Rancangan visual

Konsep, zona, landmark, aset, dan performa: [peta/GUGUAK_DESAIN_VISUAL.md](peta/GUGUAK_DESAIN_VISUAL.md).
