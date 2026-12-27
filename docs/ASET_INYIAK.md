# Aset visual INYIAK HARIMAU

Status: **artwork belum dibuat.** Slot dan integrasinya sudah ada; game memakai placeholder sampai file masuk.

## Cara memasang

1. Buat gambar dengan pembuat gambar pilihan (cek syarat lisensi dan pemakaian komersialnya).
2. Simpan sumbernya di `art-source/inyiak-harimau/` (tidak ikut Git) dengan nama persis:
   `cover-landscape`, `cover-portrait`, `logo`, `icon` (`.png`, `.webp`, atau `.jpg`).
3. Jalankan `npm run aset:inyiak`. Hasil WebP masuk ke `public/assets/inyiak-harimau/` dan
   `src/config/inyiakArt.json` terisi. Boleh bertahap: yang belum ada tetap placeholder.

| File | Ukuran | Dipakai di |
| --- | --- | --- |
| cover-landscape | 2560×1440 | hero menu utama (kartu game utama) dan loading, layar mendatar |
| cover-portrait | 1200×1800 | sama, layar tegak (HP) |
| logo | PNG transparan, lebar ≥1200 | judul di menu utama dan loading |
| icon | 512×512 | lambang di menu utama, loading, menu jeda |

Ikon tab dan PWA tetap milik PERMAINAN JADOEL.

## Karakter (acuan wajib)

Lampirkan **screenshot karakter dari dalam kampung** (bukan menu Karakter, yang masih gaya lama) sebagai referensi utama
di setiap prompt. Jangan mengubah usia, wajah, atau identitasnya. Sumber model: `src/game/kampung/heroBody.ts`,
`src/config/character.ts`.

Tampilan bawaan: **anak laki-laki usia SD**, proporsi anak yang natural (bukan chibi); mata cokelat tua; alis hitam;
rambut hitam cepak; kulit sawo matang (#d99a6c); seragam putih dengan bawahan dan dasi merah; kaki dan lengan
telanjang; sandal jepit biru. Karakter bisa diganti pemain, jadi cover memakai tampilan bawaan.

Buat cover landscape dulu, lalu pakai hasilnya sebagai referensi untuk portrait, logo, dan icon agar konsisten.

## Prompt

Cover **tidak memuat tulisan**: game menumpuk logo di atasnya (ejaan selalu benar dan tetap tajam). Untuk versi
promosi berjudul, gabungkan cover dan logo di editor gambar.

### cover-landscape

> Cinematic key art for an original video game, 16:9, high-end semi-realistic 3D game render, natural child proportions (not chibi, not an adult), realistic skin,
> hair and fabric materials, mood inspired by open-world action games. A young
> Indonesian elementary school child hero (keep the face, proportions and outfit of the reference image: short black
> hair, warm tan skin, white school shirt, red shorts and red tie, blue flip-flops) crouches in a heroic pose on the
> ridge of a rusty corrugated metal roof. Glowing amber tiger eyes; a translucent spirit tiger of orange and gold
> energy rises behind, with glowing claw trails from one hand. Below and beyond: a highland village in Guguak Tinggi,
> West Sumatra, at golden hour: rusty zinc roofs, timber and plastered houses, a mosque with a silver dome and an
> open minaret, bamboo cliffs, rice terraces, misty green hills. Only a few buildings have curved Minangkabau horned
> roofs. Hero placed right of centre, face in the upper half; the left 40% and the bottom stay darker and calm for a
> logo and buttons. Dramatic rim light, volumetric haze, floating embers, rich detail. No text, no logos, no
> watermark, no blood, no weapons.

### cover-portrait

> Same hero, outfit, village, lighting and style as the reference cover, recomposed as vertical 2:3 key art. Hero
> centred, head at about one quarter from the top, spirit tiger filling the sky behind. The bottom 45% is dark,
> quiet rooftops and village for a logo and a button. No text, no watermark.

### logo

> Professional video game title logo reading exactly "INYIAK HARIMAU", two stacked words. Heavy custom lettering
> with sharp claw-like terminals, forged gold with black outline and deep red accents, a fierce tiger head emblem
> with three claw slashes integrated behind the words. Flat plain background for removal, centred, readable at small
> sizes. No other text.

Banyak pembuat gambar tidak menghasilkan transparansi: hapus latarnya dulu, dan periksa ejaannya.

### icon

> Square game app icon: a bold, front-facing tiger head emblem in gold, black and deep red, glowing amber eyes,
> three claw slashes, strong silhouette, few details, dark background, readable at 48 pixels. No text. Same design
> language as the logo.

## Catatan lokasi

Arsitektur mengikuti amatan di [PETUALANGAN.md](PETUALANGAN.md) (seng berkarat, rumah papan dan semen, Masjid Jami'
Rambuti, tebing bambu, sawah; gonjong jangan berlebihan). Hasil AI adalah **ilustrasi**, bukan gambar akurat tempat
aslinya. Jangan memakai foto Street View sebagai referensi unggahan.

## Model 3D hero (GLB)

Pipeline sudah ada, modelnya **belum ada**. Siapkan satu file `.glb` berangka (tanpa kompresi Draco), menghadap +Z,
berlisensi jelas, dengan klip animasi bernama: `idle`, `walk`, `run`, `sprint`, `jump`, `fall`, `glide`, `dash`,
`land`, `crouch`, `guard`, `dodge`, `sit`, dan jurus `pukul`, `pukul2`, `tendang`, `putar`, `cakar`, `cakar2`,
`terkam`, `udara`, `gempur`. Klip yang tidak ada memakai cadangan.

Simpan di `public/assets/inyiak-harimau/models/hero.glb`, lalu isi `src/config/heroModel.json`:
`"url": "/assets/inyiak-harimau/models/hero.glb"` (`height` tinggi dalam meter, `turn` putaran radian bila hadapnya salah).
Cakar bercahaya dan mata harimau belum menempel pada model GLB.
