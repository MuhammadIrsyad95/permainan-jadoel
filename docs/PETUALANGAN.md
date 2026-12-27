# Petualangan Guguak Tinggi

Game utama baru: menjelajahi Jorong Guguak Tinggi (Nagari Guguak Tabek Sarojo, Kec. IV Koto, Agam). Kelereng dan
Parok-Parok menjadi mini-game yang ditemukan di kampung.

**Status:** MVP di-commit dan di-push (`378dccb`, 24-12-2026). Peningkatan "mini GTA" dan penyempurnaan visual di bawah sudah di-commit lokal, belum di-push.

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

## Peningkatan mini GTA

- **Gerak:** lari (WASD), jalan (C), sprint bertenaga (Shift), lompat.
- **Aksi:** pukul (J), tendang (K), kombinasi pukul-pukul-tendang jadi tendangan putar; samsak, tumpukan kaleng, dan
  batok kelapa yang bisa diambil dan dilempar (E). Anak-anak, orang tua, guru, dan tokoh selalu menghindar. Memukul
  orang dewasa: teguran, lalu warga menolak bicara, lalu diantar ke masjid dan denda 10 koin. Halaman masjid bebas
  perkelahian.
- **Kendaraan:** sepeda, motor bebek, motor matic, pickup (F naik/turun, H klakson); roda berputar; pickup tidak bisa
  masuk gang.
- **Rupa:** permukaan dibuat di shader (seng berkarat, plester bernoda, papan, butiran), rumah papan berpondasi dan
  bertangga, pagar berwarna, daun pada pohon, bambu, dan semak, parabola, jemuran, langit berawan, garis jalan dan
  parit, perabot tepi jalan. Disesuaikan dengan pengamatan Street View (10 titik sekitar masjid, gang, dan kelok
  bambu); jenis rumah tiap bangunan adalah **perkiraan**, bukan salinan rumah aslinya. Butiran dimatikan di kualitas
  rendah.
- Kode: `src/shared/kampung/combat.ts` dan `vehicles.ts` (diuji di `tests/kampung-gerak.test.ts`),
  `src/game/kampung/actors.ts`, `targets.tsx`, `atmosphere.tsx`.
- Resource Petualangan tidak dimuat saat main Kelereng atau Parok-Parok.
- Karakter masih bergaya kartun; suara masih sintetis.

## Kemiripan visual (25-12-2026)

Dibandingkan dengan Street View (Mei 2022 dan Januari 2024) dari titik dan arah yang sama atau berdekatan. Gambar Street
View hanya dilihat, tidak disimpan dan tidak dipakai sebagai aset.

- **Dibuat ulang:** Masjid Jami' Rambuti dan menaranya, Kantor Wali Nagari, deretan lapau, rumah dua lantai toska, rumah
  semen abu-abu, rumah putih bersalut salem, gedung berdinding seng (`src/shared/kampung/observed.ts`,
  `src/game/kampung/observed.ts`).
- **Jalan dan kelok:** sekitar masjid berpaving, tanpa garis cat; tembok kelok kuning dengan panah merah; tebing kelok
  ditumbuhi bambu, semak, dan pohon. Kios dan bendera rekaan di halaman dihapus.
- **Masih berbeda:** posisi dan ukuran mengikuti denah OpenStreetMap sehingga bisa bergeser beberapa meter; kebun berpagar
  di utara masjid belum ada; spanduk, parkiran, dan barang dagangan jauh lebih sedikit; tebing kelok lebih jarang
  daripada aslinya; rumah di luar titik amatan masih bentuk **perkiraan**.
- **Performa belum dipastikan:** pengukuran terakhir (satu kali, build produksi) 54 / 31 / 55 FPS untuk kualitas
  rendah / sedang / tinggi, dan 31 / 25 FPS dengan CPU diperlambat 4x (rendah / sedang). Lebih rendah daripada
  pengukuran sebelumnya (49-61 FPS) dan angkanya tidak konsisten; perlu dicek di perangkat asli.

## Performa MVP (Edge di laptop; layar ukuran HP bukan HP asli)

Kualitas tinggi 37-74 draw call, 140-380 ribu segitiga, sekitar 60 FPS. Rendah: sekitar 38 draw call, 170 ribu
segitiga, 58 FPS dengan CPU diperlambat 4x. Memori JS sekitar 75 MB dan tidak naik setelah keluar-masuk.

## Belum ada

Uji di HP asli, uji dengar suara, panjat pohon, misi tambahan bertema pekerjaan harian, waktu yang berubah (selalu
sore). Di celah sangat sempit antar rumah kamera sangat dekat ke dinding.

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

## Upgrade grafis tahap 1 (belum di-commit)

Cahaya sore dengan bayangan lebih jelas, langit dengan matahari dan awan, detail serta relief tanah di shader, rumput lebih
rapat dan daun bergerak tertiup angin, serta kontur erosi di lahan jauh dari jalan dan bangunan. Belum: material PBR
penuh, shader air, volumetric light, partikel, bloom dan color grading. Satu pengukuran build produksi di titik awal:
60 FPS di tiga kualitas, 66-108 draw call, 443-764 ribu segitiga.

## Upgrade grafis tahap 2 (belum di-commit)

Tekstur material prosedural dengan relief, material PBR di kualitas Tinggi, relief kusen dan atap seng, shader air,
daun beterbangan, serta bloom, color grading, dan berkas cahaya di kualitas Tinggi. **Performa belum memenuhi target:**
satu pengukuran build produksi 60 / 46 / 27 FPS (Rendah / Sedang / Tinggi); angka 60 FPS pada catatan tahap 1 tidak
berlaku lagi.

## Upgrade grafis tahap 3 (belum di-commit)

Tiga bangunan dibuat penuh (`src/game/kampung/hero.ts`): rumah semen abu-abu, rumah dua lantai salem, dan deretan
lapau, dengan dinding berbukaan, rangka atap, dan seng bergelombang. Pohon dekat pemain memakai batang bercabang dan
daun terpisah (`trees.ts`); jauh tetap tajuk kartu. Evaluasi aset luar: [ASET_3D.md](ASET_3D.md).

FPS (median tiga kali, build produksi, tanpa batas frame): dekat masjid 136 / 86 / 51, Kelok Bambu 204 / 88 / 54
(Rendah / Sedang / Tinggi). Tinggi belum mencapai 60. Menggantikan angka tahap 2.
