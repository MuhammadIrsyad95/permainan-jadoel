# Evaluasi aset 3D (27-12-2026)

Saat ini **tidak ada model atau tekstur dari luar** di Petualangan Guguak Tinggi. Semua bangunan, pohon, dan tekstur
dibuat lewat kode.

## Poly Haven (diperiksa lewat API katalognya)

- Lisensi: CC0, boleh dipakai komersial tanpa atribusi (https://polyhaven.com/license).
- 522 model. Yang relevan untuk kampung terlalu berat untuk web tanpa disederhanakan lebih dulu:

| Model | Poligon | Catatan |
|---|---|---|
| jacaranda_tree | 312 ribu | paling ringan di antara pohon utuh |
| island_tree_02 / tree_small_02 | 1,8 juta / 4,7 juta | terlalu berat |
| fir_tree_01 / pine_tree_01 | 7,9 juta / 17 juta | terlalu berat, jenisnya juga tidak cocok |
| shrub_03 / shrub_sorrel_01 | 17 ribu / 3 ribu | kandidat semak |
| painted_wooden_bench | 630 | kandidat bangku lapau |
| bananas | 47 ribu | buah, bukan pohon pisang |

- Tidak ditemukan rumah bergaya Indonesia, bambu, atau motor bebek.

## Belum diperiksa

Kenney, Quaternius, ambientCG (tekstur), dan Sketchfab (lisensinya berbeda-beda per model). Lisensi dan mutu harus
dicek per aset sebelum dipakai.

## Kalau nanti memakai aset

Catat di sini: nama, URL sumber, pembuat, lisensi, tanggal unduh, dan perubahan yang dilakukan. Model berat perlu
disederhanakan dan dikompres (misalnya Blender lalu glTF dengan meshopt) sebelum masuk `public/`.
