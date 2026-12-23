# Permainan Jadoel

*Permainan Masa Kecil, Hidup Kembali.*

Permainan tradisional Indonesia dalam 3D di browser. Permainan yang sudah bisa dimainkan: **Kelereng** (latihan sendiri atau lawan bot).

## Menjalankan di Windows

Butuh Node.js 20.9 atau lebih baru (proyek ini diuji dengan Node 24).

Jika Node dipasang lewat `fnm` dan `npm` tidak dikenali di PowerShell, aktifkan dulu di terminal tersebut:

```powershell
fnm env --use-on-cd --shell powershell | Out-String | Invoke-Expression
```

Lalu:

```powershell
npm install
npm run dev
```

Buka <http://localhost:3000>. Jika PowerShell menolak menjalankan `npm.ps1`, pakai `npm.cmd`.

Untuk mencoba di HP pada Wi-Fi yang sama, buka `http://<IP-komputer>:3000`.

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Server pengembangan |
| `npm run build` lalu `npm start` | Versi produksi |
| `npm run typecheck` | Pemeriksaan TypeScript |
| `npm run lint` | ESLint |
| `npm test` | Uji aturan permainan |

## Cara bermain

Keluarkan kelereng dari lingkaran. Kelereng emas bernilai 3 poin, lainnya 1. Jika ada yang keluar dan gacoanmu berhenti di luar lingkaran, kamu menyentil lagi tanpa mengurangi jatah.

| Komputer | Aksi |
| --- | --- |
| Mouse | Membidik |
| Tahan klik kiri atau Spasi | Mengisi tenaga, lepas untuk menyentil |
| Klik kanan | Membatalkan |
| W A S D | Berjalan mengelilingi lingkaran |
| Q / E atau ← → | Menggeser bidikan |
| C / F / Esc / R | Kamera / layar penuh / jeda / ulangi (saat jeda) |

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
    scenes/             Stage (canvas), GameWorld (fisika), KelerengScene
    marble/             rules.ts (aturan murni), bot.ts, kelereng, garis bidik
    physics/            Tanah, pembatas, batu
    environment/        Kampung prosedural, tekstur, ayam, layangan
    characters/         Karakter anak
    camera/  controls/  Kamera dan input
  config/  store/  hooks/  lib/
tests/                  Uji aturan dan bot
```

Semua model, tekstur, dan suara dibuat lewat kode, jadi tidak ada file aset yang perlu diunduh.

## Catatan untuk multiplayer (belum dibuat)

`src/game/marble/rules.ts` tidak bergantung pada React, Three.js, atau fisika. Server otoritatif (mis. Colyseus) bisa memakainya, menerima `ShotCommand` dari klien, mensimulasikan fisika, lalu mengirim `ShotOutcome` dan state pertandingan. Server tersebut sebaiknya menjadi proyek terpisah dari frontend Next.js.
