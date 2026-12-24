# Permainan Jadoel

*Permainan Masa Kecil, Hidup Kembali.*

Permainan tradisional Indonesia dalam 3D di browser.

**Kelereng** adalah game utama, **Parok-Parok** game kedua. Permainan lain dan room online disembunyikan dari menu,
kodenya tetap ada (aktifkan lagi lewat [src/config/features.ts](src/config/features.ts)).

Dokumentasi: [status dan catatan pengembangan](docs/STATUS.md) · [aturan Parok-Parok](docs/PAROK.md) ·
[rencana online](docs/PHASE2.md).

## Kelereng

| Mode | Isi |
| --- | --- |
| Tantangan Para Jagoan | Sepuluh lawan berurutan: Pikri, Rizkan, Fahmi, Hamdi, Da Ar, Da Im, Darian, Dalan, Da Ki Katuntang, Rudi Kaluang. Setelah menang lawan Rudi, terbuka mode Impossible |
| Petualangan | Guci, Sikumbang, Rambuti, Tanah Lapang, Lapau Omde |
| VS Teman | Coming Soon |
| Latihan Bebas | Sendiri atau lawan Udin |

Dibuat oleh **Muhammad Irsyad** · <https://github.com/MuhammadIrsyad95> · <https://github.com/MuhammadIrsyad95/permainan-jadoel>

## Parok-Parok

Permainan kartu dari Guguak Tinggi, Sumatera Barat: tekan, tarik ke belakang, dan lepas untuk melempar kolok (pecahan
keramik berbentuk D) guna melepaskan kartu dari kotak 6 meter di depan. Setiap cycle semua pemain melempar dua kali:
dari garis, lalu dari tempat koloknya berhenti. Aturan lengkap di [docs/PAROK.md](docs/PAROK.md).

## Menjalankan di Windows

Butuh Node.js 20.9 atau lebih baru. `npm test` butuh Node 24; di Node 20 jalankan per berkas:
`node --import tsx --test tests/parok.test.ts`.

Jika Node dipasang lewat `fnm` dan `npm` tidak dikenali di PowerShell, aktifkan dulu di terminal tersebut:

```powershell
fnm env --use-on-cd --shell powershell | Out-String | Invoke-Expression
```

Lalu:

```powershell
npm install
npm run dev
```

Untuk bermain **online**, jalankan juga server game di terminal kedua:

```powershell
npm run dev:server
```

Server game mendengarkan di port 2567. Tanpa server ini, mode sendiri tetap jalan.

Buka <http://localhost:3000>. Jika PowerShell menolak menjalankan `npm.ps1`, pakai `npm.cmd`.

Untuk mencoba di HP pada Wi-Fi yang sama, buka `http://<IP-komputer>:3000`.

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Server pengembangan (frontend) |
| `npm run dev:server` | Server game, muat ulang otomatis |
| `npm run start:server` | Server game tanpa muat ulang |
| `npm run build` lalu `npm start` | Versi produksi |
| `npm run typecheck` | Pemeriksaan TypeScript |
| `npm run lint` | ESLint |
| `npm test` | Uji aturan, fisika, AI, progres, Hall of Fame, dan server online (perlu Node 24) |
| `npm run test:firebase` | Uji akun dan Security Rules dengan emulator |

## Kesulitan dan keadilan

Semua mode Kelereng memakai satu simulasi Rapier ([src/shared/kelereng/simulation.ts](src/shared/kelereng/simulation.ts)).
Jagoan komputer membayangkan beberapa sentilan dengan simulasi itu, memilih satu, lalu menyentil dengan tangan
yang tidak sempurna ([src/shared/kelereng/ai.ts](src/shared/kelereng/ai.ts)). Keluarannya sama persis bentuknya
dengan input pemain (posisi berdiri, arah, tenaga). Watak tiap jagoan ada di
[src/config/opponents.ts](src/config/opponents.ts), arena di [src/config/stages.ts](src/config/stages.ts), dan
target level di [src/config/adventure.ts](src/config/adventure.ts).

Progres (jagoan yang dikalahkan, bintang arena, tutorial) disimpan di browser (`localStorage`), belum disinkronkan
antar perangkat.

## Hall of Fame

Berisi pemain yang mengalahkan Rudi Kaluang. Browser tidak bisa menulisnya:

1. Server Next.js (`/api/ranked/start`) membuat acakan pertandingan dan menyimpannya di `ranked/{uid}`.
2. Setelah menang, browser hanya mengirim daftar sentilannya (`/api/ranked/submit`).
3. Server memutar ulang seluruh pertandingan, termasuk sentilan Rudi, lalu menulis `hallOfFame/{uid}` bila pemain
   benar-benar menang. Tiap tiket hanya bisa dipakai sekali.

Kedua node hanya diakses lewat Admin SDK; [database.rules.json](database.rules.json) yang sudah ada menolak akses
browser, jadi tidak perlu diubah. Untuk mengaktifkannya, isi `GOOGLE_APPLICATION_CREDENTIALS` (lokal) atau
`FIREBASE_SERVICE_ACCOUNT` (hosting) untuk server Next.js, lihat [.env.example](.env.example). Tanpa itu game tetap
jalan dan kemenangan tidak dicatat.

Batasnya: server memastikan pertandingannya sah, bukan bahwa manusia yang membidik. Program yang menghitung sentilan
terbaik masih bisa menang, dan batas waktu Magrib tidak diperiksa server.

## Bermain online

1. Room online sedang disembunyikan. Setel `onlineVs` di `src/config/features.ts` menjadi `true`, lalu pilih **VS Teman** (Petak Umpet perlu `otherGames` juga).
2. Isi nama, lalu cari pemain publik, buat room privat, atau masukkan kode 6 karakter.
3. Untuk mengundang teman, bagikan kode atau tautan undangan dari ruang tunggu.

Jika koneksi putus atau halaman dimuat ulang, kursi pemain ditahan 45 detik. Dua pemain di satu komputer bisa memakai dua jendela browser.

### Petak Umpet

Satu orang jaga dan menunggu 20 detik sementara yang lain bersembunyi, lalu mencari selama 120 detik. Pencari menghadap ke pemain dan menekan **KETEMU!** (Spasi atau E). Yang bersembunyi selamat jika menyentuh tiang jaga. Peran jaga bergiliran tiap ronde.

## Akun, profil, dan peringkat (Firebase)

Opsional. Tanpa konfigurasi ini game berjalan seperti biasa, tanpa akun. Semuanya muat di paket gratis Spark; tidak perlu Blaze, billing, atau Cloud Functions.

### Menghubungkan ke project `permainan-jadoel`

1. Firebase Console → **Project settings → General → Your apps**. Jika belum ada Web app, tambahkan satu. Salin `apiKey` dan `appId`.
2. Salin `.env.example` menjadi `.env.local`, lalu isi. `databaseURL` ada di halaman Realtime Database.
3. **Project settings → Service accounts → Generate new private key**. Simpan file JSON itu **di luar folder project**.
4. Salin `server/.env.example` menjadi `server/.env`, lalu isi URL database dan path absolut ke file JSON tadi.
5. Realtime Database → **Rules**: tempel isi [database.rules.json](database.rules.json), lalu **Publish**.
6. Pastikan Authentication → Sign-in method → **Anonymous** aktif.
7. Jalankan ulang `npm run dev` dan `npm run dev:server`. Log server harus menampilkan `verifying ID tokens` tanpa peringatan.

Kunci service account memberi akses penuh ke project. Jangan di-commit, jangan dikirim lewat chat, dan jangan diberi awalan `NEXT_PUBLIC_`.

### Cara kerjanya

- Pemain otomatis masuk sebagai tamu (Anonymous Auth). Saat bergabung ke room, browser mengirim ID token; server memverifikasinya dan mengambil UID dari token.
- Hanya server yang menulis statistik (`leaderboard/{uid}`). Browser hanya boleh menulis profilnya sendiri (`users/{uid}`).
- Kelereng: skor tertinggi menang. Pertandingan yang ditinggalkan sebelum ada sentilan tidak dihitung.
- Petak Umpet: yang bersembunyi menang jika tidak ketemu; pencari menang jika menemukan semua. Keluar di tengah ronde dihitung kalah.
- Pertandingan antara dua kursi dengan akun yang sama tidak dicatat. Dua jendela biasa di satu browser memakai akun yang sama; untuk menguji dua pemain, pakai jendela penyamaran atau browser lain.

### Batasan

- Akun tamu tersimpan di browser. Menghapus data situs atau **Reset Akun Tamu** membuat ID baru; statistik lama tetap ada di peringkat.
- Orang yang memakai dua akun atau bekerja sama masih bisa menambah kemenangan dengan sengaja kalah.
- Kuota Spark untuk Realtime Database antara lain 100 koneksi serentak, 1 GB penyimpanan, dan 10 GB unduhan per bulan.
- Hasil yang gagal disimpan (misalnya database tidak terjangkau) hanya dicatat di log server, tidak diulang.

### Menguji tanpa project asli

Butuh Java 21. `npm run test:firebase` menjalankan emulator Auth dan Database lalu menguji login, room, pencatatan hasil, dan Security Rules.

## Cara bermain Kelereng

Keluarkan kelereng dari garis. Kelereng emas bernilai 3 poin, lainnya 1. Jika ada yang keluar dan gacoanmu berhenti di luar lingkaran, kamu menyentil lagi tanpa mengurangi jatah.

| Komputer | Aksi |
| --- | --- |
| Mouse | Membidik |
| Tahan klik kiri atau Spasi | Mengisi tenaga, lepas untuk menyentil |
| Klik kanan | Membatalkan |
| W A S D | Berjalan mengelilingi lingkaran |
| Q / E atau ← → | Menggeser bidikan |
| H / C / F / Esc / R | Bantuan / kamera / layar penuh / jeda / ulangi (saat jeda) |

Di layar sentuh: geser ke arah berlawanan dari sasaran seperti ketapel lalu lepas, dan gunakan joystick untuk berjalan.

## Struktur

```
src/
  app/                  Halaman Next.js (App Router), ikon, manifest
  components/
    layout/GameShell    Menyatukan canvas 3D dan layar UI
    screens/            Menu, pilih permainan, karakter, pengaturan, HUD, jeda, hasil
    ui/                 Tombol dan panel
  game/
    scenes/             Stage (canvas), KelerengScene, PetakScene
    parok/              Adegan 3D Parok-Parok
    marble/             rules.ts (aturan murni), kelereng, garis bidik
    environment/        Kampung prosedural, arena (StageView), tekstur, ayam, layangan
    characters/         Karakter anak
    camera/  controls/  Kamera dan input
  config/  store/  hooks/  lib/
  net/                  Koneksi ke server game
  shared/               Protokol, simulasi fisika, AI: dipakai browser dan server
    parok/              Aturan dan fisika Parok-Parok
  server/               Logika Hall of Fame (server Next.js)
server/                 Server Colyseus (workspace terpisah)
tests/                  Uji aturan, bot, dan server
```

Semua model, tekstur, dan suara dibuat lewat kode. Satu-satunya berkas gambar ada di `public/games/`. Tidak ada
background music.

## Server game

Server bersifat otoritatif: browser hanya mengirim niat (sentilan atau arah jalan), server yang memvalidasi, menghitung, dan menyiarkan hasil. Rancangannya ada di [docs/PHASE2.md](docs/PHASE2.md).

| Variabel | Untuk | Bawaan |
| --- | --- | --- |
| `NEXT_PUBLIC_GAME_SERVER_URL` | Alamat server game (frontend, dibaca saat build) | `ws://<alamat halaman>:2567` di localhost dan LAN |
| `PORT` | Port server game | 2567 |
| `RECONNECT_SECONDS` | Lama kursi ditahan | 45 |
| `TURN_SECONDS` | Batas giliran Kelereng | 30 |
| `PETAK_HIDE_SECONDS` / `PETAK_SEEK_SECONDS` | Waktu sembunyi / cari | 20 / 120 |

### Deploy

Server game **belum di-deploy**. Frontend bisa ditaruh di Vercel, tetapi server WebSocket butuh host yang prosesnya hidup terus. Di host itu jalankan `npm install` lalu `npm run start:server` dari akar repositori (server memakai `src/shared`), pasang TLS, dan isi `NEXT_PUBLIC_GAME_SERVER_URL=wss://...` sebelum membangun frontend.

Room disimpan di memori satu proses. Di server produksi, set variabel Firebase yang sama seperti `server/.env` lewat pengaturan host.
