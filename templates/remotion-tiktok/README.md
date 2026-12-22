# Template Remotion TikTok (9:16) untuk Render Studio

Starter project Remotion 1080×1920 @ 30 fps yang siap di-ZIP dan dirender lewat
Render Studio (`harvey-moeid/render`). Dipakai bersama **MASTER PROMPT v2.0**: AI hanya
mengisi data, scene, dan karakter; kerangka teknis sudah tetap.

## Versi terkunci

| Paket | Versi |
|---|---|
| `remotion`, `@remotion/cli`, `@remotion/fonts`, `@remotion/layout-utils` | `4.0.545` |
| `react`, `react-dom` | `19.0.0` |
| `typescript` / `@types/react` | `5.7.3` / `19.0.0` |

Semua versi **pasti** (tanpa `^`/`~`) dan semua paket `@remotion/*` bernomor sama.

`package-lock.json` ikut disertakan di ZIP starter (`remotion-tiktok-starter.zip`), jadi workflow memakai `npm ci` (reproducible); salinan di repo ini tidak menyimpan lockfile, jadi buat dengan `npm install` bila memulai dari folder ini. **Jika kamu
menambah atau mengubah dependency, hapus `package-lock.json` dari ZIP** (workflow lalu memakai
`npm install`); lockfile yang tidak sinkron dengan `package.json` membuat `npm ci` gagal.

Kenapa bukan `4.0.450` (versi uji di run #1)? Di registry, `@remotion/cli@4.0.450` bergantung
pada paket `4.0.449`, dan `@remotion/fonts@4.0.450` membawa `remotion@4.0.449` sendiri.
Hasilnya `npx remotion versions` melaporkan *version mismatch* dan memuat `@remotion/fonts`
melempar "Multiple versions of Remotion detected". Run #1 aman karena hanya memakai
`remotion` + `@remotion/cli`. Di `4.0.545` semua paket konsisten.

## Cara pakai

1. Ubah **hanya** file berikut:
   - `src/data/config.ts` — Composition ID, durasi audio, nama file audio, font, palet.
   - `src/data/transcript.ts` — kata + timestamp (detik) dari SRT/VTT.
   - `src/data/storyboard.ts` — daftar scene (`id`, `endSec`, `Component`).
   - `src/scenes/S01.tsx`, `S02.tsx`, … — satu file per scene.
   - `src/components/Character.tsx` — ganti placeholder dengan SVG karakter (JSX).
   - `public/audio`, `public/fonts`, `public/img` — aset (nama persis, huruf besar/kecil cocok).
2. Jangan ubah `Root.tsx`, `Video.tsx`, `lib/*`, `Subtitles.tsx` kecuali ada alasan teknis.
3. Validasi lokal (opsional): `npm install`, `npx remotion versions`, `npx tsc --noEmit`,
   `npx remotion compositions src/index.ts`.
4. ZIP dari dalam folder project:
   ```bash
   zip -r ../nama-project.zip . -x 'node_modules/*' '.git/*' '.env*' 'out/*' '*.DS_Store'
   ```
5. Di dashboard: engine **Remotion**, **Composition ID** = `COMPOSITION_ID` di `config.ts`,
   **Entry file** `src/index.ts`.

## Isi

| File | Fungsi |
|---|---|
| `src/index.ts` | `registerRoot` |
| `src/Root.tsx` | `<Composition>` dari `config.ts`; memuat font |
| `src/Video.tsx` | Audio (opsional), scene dalam `<Sequence>`, `<Subtitles>` |
| `src/data/config.ts` | Semua konstanta proyek, area aman TikTok |
| `src/data/storyboard.ts` | Daftar scene → slot frame berurutan tanpa celah |
| `src/lib/time.ts` | `f(detik)` → frame |
| `src/lib/captions.ts` | `groupWords()` — kelompok caption dari data kata |
| `src/lib/lipsync.ts` | `mouthOpen(frameGlobal)` — buka-tutup mulut (bukan fonem) |
| `src/lib/fonts.ts` | Muat font dari `public/fonts/` lewat `staticFile` |
| `src/components/Subtitles.tsx` | Caption di area aman, `fitText`, fade per grup |
| `src/components/Character.tsx` | Placeholder karakter (ID SVG unik via `useId`) |

## Keputusan desain

- **Deterministik:** semua gerak fungsi murni dari nomor frame. Tanpa `Math.random`,
  `Date.now`, timer, CSS transition/animation, atau `fetch` saat render.
- **Frame global vs lokal:** di dalam `<Sequence>` `useCurrentFrame()` lokal. Scene menerima
  `startFrame`; frame global = lokal + `startFrame` (dipakai lip-sync). `Subtitles` dan
  `Audio` di luar Sequence, jadi sudah global.
- **Slot scene:** scene hanya menyebut `endSec`; awalnya = akhir scene sebelumnya, dan scene
  terakhir dipaksa menutup `DURATION_IN_FRAMES`. Tidak mungkin ada celah.
- **Audio opsional:** `AUDIO_FILE = null` membuat template bisa dirender tanpa file audio
  (berguna untuk uji cepat dengan kualitas *draft*).
- **Font:** satu cara saja, `@remotion/fonts` + `staticFile`. Maksimal dua font.
- **Caption:** lebar penuh + `textAlign: center` (bukan `left:50%` + `translateX`), tepi bawah
  di `SAFE.bottom` (y 1248).

## Status verifikasi

Diuji di sandbox: `npm install`, `npx remotion versions` (bersih), `npx tsc --noEmit` (lolos),
`npx remotion bundle` (lolos), dan unit-test logika `groupWords`.
**Belum diuji:** render MP4 sungguhan (unduhan browser Remotion diblokir di sandbox).
Lakukan render pertama kualitas *draft* lewat Render Studio, lalu cek MP4 dengan `ffprobe`
(durasi dan stream audio).
