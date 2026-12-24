# Rancangan visual: Petualangan Guguak Tinggi

Disusun 24-12-2026 dari [riset Street View](GUGUAK_STREETVIEW_RESEARCH.md). Ini rancangan; belum ada kode yang diubah.

## Konsep

**Dunia kecil yang padat dan bisa dijelajahi bebas**, seperti GTA versi mini: satu pusat ramai, jalan yang membentuk
putaran, gang sebagai jalan pintas, penanda besar yang terlihat dari jauh, dan kegiatan di tiap sudut. Bukan salinan
peta: letak besar mengikuti kenyataan, rumah dan warung bersifat mewakili.

Tiga aturan rasa:

1. **Selalu ada patokan.** Menara masjid terlihat dari hampir semua zona; gunung di selatan menunjukkan arah.
2. **Tiap zona beda dalam sekali lihat** lewat warna tanah, kepadatan, dan tanaman, bukan lewat detail rumah.
3. **Selalu ada yang bisa dilakukan dalam 30 detik berjalan:** warga, misi, permainan, atau benda yang dicari.

Gaya: low-poly berwarna rata, tanpa tekstur foto. Palet: seng cokelat tua dan berkarat, logam merah, dinding krem-putih
dengan selingan hijau, toska, merah muda, kuning; hijau padi terang; hijau bambu tua; tanah dan beton abu hangat.
Pagi yang cerah berkabut tipis, seperti rekaman Street View.

## Peta zona

![Pembagian zona](guguak-zona.svg)

| Zona | Isi dan suasana | Ciri pembeda | Kegiatan |
| --- | --- | --- | --- |
| Z4 Pusat Nagari | Masjid, pelataran paving, kios, kantor wali nagari | Terbuka, ramai, menara | Titik awal, lapor misi, belanja |
| Z3 Gang Permukiman | Rumah rapat, gang beton, jemuran, parabola | Sempit, berliku | Antar barang, kejar anjing, jalan pintas |
| Z2 Lapangan & Sekolah | Lapangan bergawang, SD hijau beratap merah, kebun | Paling lapang | Kelereng, Parok-Parok, lomba lari |
| Z1 Tabek Sarojo | Rumah, masjid beratap merah bertingkat | Ujung utara | Perjalanan antar jauh |
| Z5 Kelok Bambu | Jalan menikung di antara tebing bambu, tembok panah merah-kuning | Teduh, lorong hijau | Balap, perjalanan menegangkan |
| Z6 Sawah & Kolam | Padi, parit, pematang, kolam, surau, lapau | Luas, pandangan gunung | Cari benda, tangkap belalang, jajan |
| Z7 Kampung Selatan | Rumah renggang, jalan menurun | Peralihan ke lembah | Misi penghubung |
| Z8 Ngarai & Jembatan | Tebing, sungai, jembatan gantung | Tinggi dan sunyi | Penemuan, menyeberang, foto pemandangan |

Jalur utama: Z4 → Z3 → Z2 → Z1 kembali lewat jalan Tabek Sarojo (putaran), dengan cabang Z4 → Z5 → Z6 ke timur dan
Z4 → Z7 → Z8 ke selatan.

**Ukuran:** batas jalan kaki x -280..520, z -750..580 (dari 600 × 460 m menjadi sekitar 800 × 1330 m). Lari 6,5 m/dt:
ujung ke ujung kira-kira 3,5 menit. Sepeda (±10 m/dt) disarankan agar tidak melelahkan; sebuah sepeda terlihat di
salah satu rumah.

**Nama di layar:** hanya Masjid Jami' Rambuti, Masjid Jami' Tabek Sarojo, Jembatan Guranti, Batang Sianok, Ngarai
Sianok, Jalan Guguak Tinggi, Jalan Tabek Sarojo, Jalan Anwar Agus, dan Jalan Labuah Baru. Lapau, toko, surau kecil,
dan warga memakai nama umum. Akibatnya "Lapau Kelok Bareco" dan "Selmira Boutique" yang sekarang ada di game diganti
(usul: "Lapau Kelok", "Tukang Jahit").

## Kontur

Data ketinggian terbuka (resolusi ±90 m, dibaca kasar), relatif terhadap pelataran masjid:

| Tempat | Selisih tinggi | Di game |
| --- | --- | --- |
| Pusat kampung dan jalan utama | 0 sampai +8 m | Hampir rata, naik-turun halus |
| Bukit tenggara (belakang sawah) | +15 sampai +28 m | Latar, tidak perlu dinaiki |
| Lembah barat, sejajar masjid | -45 sampai -55 m | Tebing curam mulai ±220 m di barat |
| Ngarai barat laut | sampai -110 m | Latar jauh |
| Sekitar jembatan | -10 sampai -25 m | Jalan menurun lalu jembatan ±150 m |

Sekarang game memakai lembah sedalam 24 m dan tanah rata. Rancangan: satu **peta tinggi** kecil (kisi 10 m) yang
dipakai bersama oleh gambar, tabrakan, dan penempatan benda. Pusat kampung diratakan; tebing tidak bisa dipanjat;
jembatan menjadi jalur khusus.

## Landmark yang dibuat khusus

| Kode | Landmark | Yang harus mirip | Prioritas |
| --- | --- | --- | --- |
| M1 | Masjid Jami' Rambuti | Dua lantai krem-abu, dua tangga depan simetris, kubah perak dengan kubah kecil, menara tinggi terpisah | 1 |
| M2 | Pelataran dan kantor wali nagari | Paving, gedung bergonjong merah bata, deretan kios seng | 1 |
| M3 | Lapangan bola dan SD | Rumput luas, gawang, bangunan panjang hijau beratap merah | 1 |
| M5 | Jembatan Guranti | Gantung, sempit, lantai terang, sisi berjaring, rangka menara; hanya pejalan dan motor | 1 |
| M7 | Sawah | Petak padi, parit, pematang, kolam, gunung di belakang | 1 |
| M8 | Ngarai | Dinding tebing, bambu di bibir, Batang Sianok di dasar | 1 |
| M6 | Kelok tebing bambu | Tikungan, dinding tanah hijau, tembok panah merah-kuning, rumpun bambu | 2 |
| M4 | Masjid Jami' Tabek Sarojo | Atap merah bertingkat, menara segi delapan berkubah perak | 2 |
| M9 | Gapura bergonjong | Gerbang melintang di jalan | 3 |

Lapangan disebut "Lapangan" saja; kemungkinan itu Lapangan Maru belum dipastikan. Rupa jembatan diambil dari foto
pengguna Google Maps, bukan Street View.

## Daftar aset 3D

Semua dibuat lewat kode seperti sekarang (tanpa unduhan, tanpa biaya). "Segitiga" adalah batas per buah.

| Aset | Variasi | Segitiga | Cara gambar |
| --- | --- | --- | --- |
| Rumah limas seng | 3 warna dinding dan atap acak | 150 | Instans |
| Rumah lama panggung berdinding papan | 1 | 250 | Instans |
| Rumah tembok baru | 2 (satu dan dua lantai berbalkon) | 250 | Instans |
| Kios/warung | 2 | 200 | Instans |
| Rumah bergonjong | 1, paling banyak 1 dari 40 rumah | 200 | Instans |
| Gudang kayu/seng | 1 | 60 | Instans |
| Pagar tembok-teralis, pagar bambu | 2 | 40 per ruas | Instans, warna acak |
| Rumpun bambu | 2 | 120 | Instans |
| Pisang, kelapa/pinang, pohon rindang, semak | 4 | 80 | Instans |
| Rumpun padi | 1 | 8 | Instans, hanya dekat |
| Tiang listrik dan kabel | 1 | 30 | Instans |
| Parabola, jemuran, motor parkir, bangku | 4 | 60 | Instans, hanya dekat |
| Tebing dan dinding tanah | potongan 10 m | 100 | Digabung per zona |
| Air (sungai, kolam, parit) | pita datar | - | Satu gabungan |
| Landmark M1 | khusus | 3.000 | Satu gabungan |
| Landmark lain | khusus | 800-1.500 | Satu gabungan per landmark |
| Gunung dan bukit latar | 2 gunung, bukit keliling | 600 total | Satu gabungan |
| Warga (tubuh bersama), anjing, ayam, sepeda | sedikit | 600 | Terbatas: 8 warga di dekat pemain |
| Papan nama jalan, penanda misi | - | 20 | Kanvas teks |

## Rancangan performa

Ukuran game sekarang (Edge di laptop ini, diam di titik awal):

| Layar | Draw call | Segitiga | FPS |
| --- | --- | --- | --- |
| 1366 × 768 | 127 | ±53.000 | 60 |
| 844 × 390 (ukuran HP, bukan HP asli) | 149 | ±57.000 | 60 |

Batas rancangan: **HP** paling banyak 150 draw call dan 120.000 segitiga, minimal 30 FPS; **laptop** 250 draw call dan
300.000 segitiga, 60 FPS. Draw call HP sudah di batas, jadi aset baru tidak boleh menambah jenis gambar di dekat pemain
tanpa menghapus yang lain.

1. **Petak 60 m, tiga jarak** (sudah ada): dekat detail penuh, menengah tanpa hiasan, jauh hanya siluet. Siluet
   digabung per zona, bukan per petak.
2. **Satu material bersama** berwarna per titik; instans untuk semua benda berulang.
3. **Tanah dipotong per petak** supaya yang di belakang kamera tidak digambar.
4. **Padi, benda kecil, warga** hanya dalam 40-60 m.
5. **Kabut** menutup batas pandang (90-480 m, seperti sekarang).
6. **Bayangan** statis (sudah); dimatikan di kualitas rendah.
7. **Ikuti pengaturan kualitas yang sudah ada** (`src/config/quality.ts`): rendah mengurangi padi, benda kecil, dan
   jarak detail.
8. **Peta mini** digambar sekali sebagai SVG; hanya penanda yang bergerak.

Uji tiap tahap: draw call dan segitiga di enam titik (pusat, gang, lapangan, kelok, sawah, jembatan), lalu dicoba di
satu HP asli.

## Tahap pengerjaan

Tiap tahap tetap bisa dimainkan.

1. **Bentuk bumi:** peta tinggi, ngarai, sawah dipindah ke tempat yang benar, kelok bambu, kolam, gunung latar.
2. **Pusat nagari:** M1 dan M2, atap dan warna rumah sesuai pengamatan, nama usaha diganti.
3. **Perluasan:** lapangan dan SD ke utara, jembatan ke selatan, Tabek Sarojo.
4. **Rasa open-world:** peta layar penuh dengan penanda, penemuan tempat, sepeda, ayam dan motor lewat.
5. **Misi per zona.**

Risiko terbesar ada di tahap 1: tabrakan, kamera, dan posisi warga sekarang menganggap tanah rata.

## Keputusan yang menunggu

1. Sepeda dimasukkan atau tidak.
2. Nama pengganti untuk lapau dan toko.
3. Apakah area timur (Kubu Parabek, di luar Guguak Tinggi) tetap dipakai sebagai Zona 6. Rancangan ini memakainya,
   karena sawah luas ada di sana.
