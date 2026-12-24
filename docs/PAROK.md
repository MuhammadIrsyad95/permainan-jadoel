# Parok-Parok: aturan dan implementasi

Permainan kartu gambar dari Guguak Tinggi, Sumatera Barat. Satu-satunya dokumen aturan Parok-Parok.
Status, daftar pekerjaan, dan hal yang belum diuji ada di [STATUS.md](STATUS.md).

Keadaan yang ditulis di sini: commit `e083cc2` (`main`).

## 1. Peserta dan perlengkapan

- Satu pemain manusia (kursi 0) dan 1–4 teman bot. Offline, di satu perangkat.
- Teman: Buyuang, Upiak, Ujang, Sutan; Pikri mengisi bila pemain memakai salah satu karakter mereka.
- Setiap pemain punya satu **kolok** (pecahan keramik berbentuk D) dan stok **100 kartu** gambar.
- Kotak sasaran ada di tengah arena, **6 meter** dari garis lempar.
- Layar awal: karakter ("Punyaku" atau salah satu teman), nama (bawaan "Pemain 1", maks. 14 huruf), jumlah teman,
  kolok, lama permainan, dan jumlah pasang.

## 2. Jumlah pasang (ante)

- Dipilih sebelum mulai: 5, 10 (bawaan), 15, 20, 30, atau Custom 1–100. Berlaku untuk semua pemain.
- Dipasang **hanya di awal setiap cycle**, diambil dari stok, ditaruh di kotak.
- Stok kurang dari ante: pasang semua sisa stok.
- Mode **Singkat**: 3 cycle, ante selalu 10. Mode **Normal**: sampai tinggal satu pemain yang bisa memasang.

## 3. Cycle: dua lemparan setiap pemain

### Lemparan pertama (Sisi 1)

- Semua melempar dari garis.
- Urutan cycle 1 diundi acak. Cycle berikutnya lihat bagian 4.
- Kolok yang sudah dilempar **tetap di arena** dan tetap bisa ditabrak.

### Lemparan kedua (Sisi 2)

- Setelah semua melempar sekali, semua karakter **langsung pindah** ke Sisi 2 (tanpa animasi berjalan, sesuai
  keputusan pemilik proyek).
- Urutan: kolok **terjauh** dari kotak lebih dulu, terdekat terakhir. Selisih di bawah ±5 cm dianggap sama dan
  memakai urutan lemparan pertama. Urutan ini ditetapkan sekali di awal lemparan kedua.
- Kolok **hanya diambil saat pemiliknya mendapat giliran**. Yang belum giliran tidak memegang kolok.
- Pelempar berdiri di posisi koloknya sendiri dan melempar dari titik itu, menghadap kotak. Kalau koloknya sempat
  digeser orang lain, ia melempar dari posisi yang baru.
- Sisa kolok tetap di arena.

### Akhir cycle

- Selesai setelah semua melempar dua kali.
- **Selesai lebih awal** bila arena sudah kosong (tidak ada lagi yang bisa direbut). Ini keputusan implementasi yang
  sudah diberitahukan ke pemilik proyek, tetapi belum disetujui secara tegas.
- Perolehan tiap pemain ditampilkan satu baris di HUD, kolok diangkat, cycle baru mulai dari Sisi 1.

## 4. Urutan cycle berikutnya

Berdasarkan jumlah kartu yang **benar-benar diperoleh** pada cycle sebelumnya, terbanyak lebih dulu. Seri: pakai
urutan lemparan pertama cycle sebelumnya.

## 5. Kartu dan aturan klaim

- Kartu boleh diambil **hanya kalau seluruh bagiannya di luar garis kotak** dan **terlepas sepenuhnya** dari
  tumpukan, yaitu tidak menyentuh kartu yang masih di kotak, langsung maupun lewat rantai kartu lain. Titik tengah
  kartu tidak pernah menentukan.
- Jarak ≤ 4 mm (skala adegan) dihitung bersentuhan.
- Semua kartu yang memenuhi syarat setelah satu lemparan menjadi milik pelempar.
- Kartu yang tersisa **tetap di arena antar-cycle**, pada posisi dan arah yang sama. Tidak dikembalikan ke stok dan
  tidak disusun ulang. Pasangan baru ditambahkan di atasnya.
- Kartu tidak pernah dibuat atau hilang: `jumlah stok + kartu di arena` selalu `jumlah pemain × 100`.

## 6. Gugur dan menang

- Pemain yang stoknya 0 **di awal cycle** gugur ("KEHABISAN KARTU") dan tidak mendapat giliran lagi.
- Kalau pemain manusia gugur: pilih **Tonton sampai selesai** atau **Akhiri & lihat hasil**.
- Permainan berakhir bila kurang dari 2 pemain bisa memasang, setelah 3 cycle di mode Singkat, atau lewat
  "Akhiri & lihat hasil" (menu Jeda).
- Pemenang: stok terbanyak. Bisa seri.

## 7. Kontrol

- Tekan layar, tarik ke belakang (bawah), lepas. Panjang tarikan = tenaga, arah tarikan = arah (maks. ±0,35 rad).
  Tarikan terlalu pendek atau ke atas dibatalkan. Sama untuk mouse dan sentuh.
- Kolok keluar dari tangan kanan dan putarannya membawanya sedikit ke kanan.

## 8. Kolok dan fisika

Fisika Parok **buatan sendiri dan deterministik** ([physics.ts](../src/shared/parok/physics.ts)), bukan Rapier.

- Kolok yang sama dipakai untuk kedua lemparan.
- Berbenturan dengan **tanah** (memantul kecil, meluncur, berhenti), **kartu** (menggeser, mengangkat, memutar,
  membalik), dan **kolok lain** (saling dorong dan bertukar momentum), baik diam maupun meluncur.
- Lemparan kedua dari jarak dekat dilepas lebih rendah agar tidak melambung melewati tumpukan.
- Bot memakai aturan dan fisika yang sama, dengan bidikan yang tidak sempurna ([bot.ts](../src/shared/parok/bot.ts)).

### Keterbatasan collision yang diketahui

- Bentuk benturan kolok adalah **lingkaran** (radius 0,85 × radius kolok), bukan bentuk D persis.
- Kolok yang dilempar masih bisa **terlihat menimpa sebagian kartu** saat melaju di atas 0,8 m/s: saat cepat, hanya
  sistem hantaman yang menggerakkan kartu. Dorongan penuh pernah dicoba dan membuat hampir separuh lemparan menyapu
  seluruh tumpukan, jadi dibatalkan.
- Kolok yang masih di udara (lebih dari ±12 cm) melewati kolok di tanah.
- Kolok yang terdorong tidak dibatasi tepi arena (kolok yang dilempar dibatasi radius 8).
- Satu lemparan dibatasi 6 detik simulasi.

## 9. Visual dan audio

### Enam variasi kolok

Hanya rupa yang berbeda; **fisikanya sama persis**.

| ID | Nama | Bentuk |
| --- | --- | --- |
| `merah` | Keramik Merah | D |
| `hijau` | Keramik Hijau | D |
| `motif` | Keramik Motif | lebar, bermotif |
| `tanah` | Genteng Tanah | genteng |
| `biru` | Porselen Biru | runcing |
| `belang` | Keramik Belang | lebar, belang |

- Pratinjau 3D kolok (putar dan zoom) dan karakter di layar awal.
- Efek debu saat kolok menyentuh tanah, meluncur, dan menghantam.
- Kedua sisi lapangan dibedakan: **Sisi 1** oranye, **Sisi 2** biru, dengan garis batas dan tanda.
- Suara (dibuat lewat kode): lemparan, gesekan, benturan (juga untuk kolok dengan kolok), kartu jatuh, dan dapat
  kartu. **Tidak ada background music.** Suara ON/OFF mengikuti Pengaturan.

## 10. Informasi di layar

- Cycle, Lemparan 1/2, Sisi, jumlah kartu di arena, ante.
- Giliran sekarang dan urutan berikutnya.
- Per pemain: stok, perolehan cycle ini, total perolehan, status gugur.
- Perolehan cycle sebelumnya (satu baris) dan pesan setelah tiap lemparan.
- Layar hasil: stok, total direbut, status, dan kartu yang masih di arena.

## 11. Berkas

| Berkas | Isi |
| --- | --- |
| `src/config/parok.ts` | Angka aturan, kolok, teman |
| `src/shared/parok/cards.ts` | Geometri kartu dan aturan klaim |
| `src/shared/parok/match.ts` | Cycle, urutan, ante, gugur, titik lempar (`throwOrigin`), posisi tunggu (`waitingSpot`) |
| `src/shared/parok/physics.ts` | Simulasi satu lemparan (`ThrowSim`) |
| `src/shared/parok/bot.ts`, `aim.ts` | Bot dan hitungan tarikan |
| `src/store/parok.ts` | State layar dan pilihan tersimpan |
| `src/game/parok/` | Adegan 3D, gambar kartu, bentuk kolok, posisi pelempar |
| `src/components/screens/parok/` | Layar awal, HUD, hasil, pratinjau |
| `tests/parok.test.ts` | Uji aturan dan fisika |

Pilihan yang tersimpan di browser (`permainan-jadoel:parok:v1`): kolok, jumlah teman, mode, ante, dan tutorial sudah
dilihat. Nama, karakter, dan pertandingan yang berjalan tidak disimpan.
