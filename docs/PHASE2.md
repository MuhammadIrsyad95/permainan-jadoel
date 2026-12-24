# Fase 2: Audit dan Rencana

> Dokumen historis rencana mode online. Room online saat ini disembunyikan dari menu; keadaan terbaru ada di
> [STATUS.md](STATUS.md).

## Audit arsitektur (sebelum fase 2)

**Bisa dipakai ulang apa adanya**

| Bagian | Dipakai untuk |
| --- | --- |
| `game/marble/rules.ts`, `config/*` | Aturan yang sama di browser dan server |
| `game/environment/builder.ts`, `textures.ts` | Peta game lain (satu draw call) |
| `game/characters/Kid.tsx` | Semua game berbasis karakter |
| `MarbleMesh`, `AimGuide`, `CameraRig`, `controls/*` | Kelereng online |
| `components/ui/*`, `Joystick`, `lib/audio.ts`, pengaturan grafik | Semua game |

**Perlu diubah**

- `KelerengScene.tsx` mencampur fisika, bot, input, dan tampilan. Tampilan dan input dipisah agar dipakai juga oleh mode online.
- `store/game.ts` menganggap lawan selalu bot. Perlu tahu kursi (seat) pemain online.
- Collider arena ditulis langsung di komponen React. Dipindah ke konfigurasi agar server memakai angka yang sama.
- Belum ada server, identitas pemain, atau uji ujung-ke-ujung.

## Arsitektur

```
src/            frontend Next.js (dapat di-deploy ke Vercel)
src/shared/     TypeScript murni: protokol, gerak, peta, aturan (dipakai klien dan server)
server/         workspace terpisah: Colyseus 0.18 + Rapier
```

- **Server otoritatif.** Klien hanya mengirim niat (sentilan, arah gerak). Server memvalidasi, mensimulasikan, lalu menyiarkan hasil.
- **Sinkronisasi lewat pesan bertipe** (`src/shared/protocol.ts`), bukan Colyseus Schema: state-nya kecil, dan Petak Umpet memang harus mengirim data berbeda ke tiap pemain (pencari tidak boleh menerima posisi yang tersembunyi).
- **Room** memakai kode 6 karakter. Room privat tidak ikut matchmaking publik.
- **Reconnect:** slot pemain ditahan sementara; token disimpan di `sessionStorage` agar muat ulang halaman bisa kembali ke room.
- **Identitas:** akun tamu Firebase. UID hanya diambil dari ID token yang diverifikasi server.

## Tahapan

| Tahap | Isi | Status |
| --- | --- | --- |
| 1 | Audit dan rencana | dokumen ini |
| 2 | Pilih permainan, lobi online, ruang tunggu | selesai |
| 3 | Server Colyseus | selesai |
| 4 | Kelereng online 1v1 | selesai, diuji dengan dua browser |
| 5 | Petak Umpet 2–8 pemain | selesai, diuji dengan tiga browser |
| 6 | Congklak | berikutnya |
| 7 | Engklek, Lompat Tali | berikutnya |
| 8 | Layangan | berikutnya |
| 9 | Firebase: akun tamu, profil, leaderboard | selesai, diuji dengan emulator |

Supabase diganti Firebase (Spark): Anonymous Auth, Realtime Database, dan verifikasi ID token di server game. Hasil pertandingan hanya ditulis server.

## Risiko

- Vercel tidak menjalankan server WebSocket yang terus hidup. Server game butuh host sendiri, dan halaman HTTPS hanya bisa tersambung ke `wss://`.
- State room disimpan di memori satu proses. Menambah instance butuh Redis presence/driver.
