# Render MW

Render video HyperFrames / Remotion dari HP. Kode dan workflow ada di repo publik ini; aset dan hasil render ada di repo privat.

Dashboard: https://harvey-moeid.github.io/render-mw/

| Repo | Isi |
|---|---|
| `render-mw` (publik) | Dashboard (GitHub Pages) dan workflow render |
| `render-mw-storage` (privat) | ZIP di `uploads/`, MP4 dan `render.log` di Releases |

## Alur kerja

1. Dashboard mengunggah ZIP ke `uploads/<job-id>.zip` di repo privat.
2. Dashboard menjalankan workflow `render.yml` di repo publik.
3. Workflow mengunduh ZIP, mengekstraknya, lalu merender di dalam container Docker.
4. MP4 dan `render.log` disimpan sebagai release `render-<job-id>` di repo privat. Kalau render gagal, release tetap dibuat berisi log dan alasan singkat.

## Versi

| Komponen | Versi | Diatur di |
|---|---|---|
| HyperFrames (`hyperframes`, `@hyperframes/producer`) | 0.10.60 | `scripts/Dockerfile` |
| Node.js di sandbox | 22.19.0 | `scripts/Dockerfile` |
| Remotion | mengikuti `package.json` di ZIP Anda | ZIP Anda |
| Remotion di template dan contoh | 4.0.551 | `templates/remotion-tiktok/`, `examples/remotion/` |

## Setup (sekali saja)

1. **Token untuk workflow.** Buat [fine-grained token](https://github.com/settings/personal-access-tokens/new): Repository access hanya `render-mw-storage`, permission **Contents: Read and write**.
2. Di `render-mw` buka **Settings > Secrets and variables > Actions > New repository secret**. Nama `STORAGE_TOKEN`, isi token tadi.
3. **Pages.** Di `render-mw` buka **Settings > Pages > Source: GitHub Actions**, lalu jalankan workflow `Deploy Render Studio to GitHub Pages`.
4. **Token untuk dashboard.** Buat token kedua untuk `render-mw` dan `render-mw-storage`: **Contents: Read and write**, **Actions: Read and write**.

Jika nama repo storage bukan `<nama-repo>-storage`, buat Actions variable `STORAGE_REPO` berisi `owner/repo`. Repo storage harus privat dan punya minimal satu commit.

Token punya masa berlaku. Kalau habis, buat yang baru dan ganti di secret atau di dashboard.

## Pemakaian

1. **Settings:** isi owner, repo render, repo storage, branch, dan token dashboard, lalu **Test connection**. Token hanya disimpan di memori tab, jadi diisi ulang setelah aplikasi ditutup.
2. **Render:** pilih engine, pilih ZIP, atur kualitas (dan FPS untuk HyperFrames), lalu **Start render**. Remotion juga butuh Composition ID.
3. **History:** tombol **Download** mengambil MP4, dan **Files & log** membuka release. Browser harus sedang login GitHub karena repo-nya privat.

Di Android, buka dashboard di Chrome lalu **⋮ > Add to Home screen** untuk memasangnya sebagai aplikasi.

## Menghapus job

Tombol **Delete** di tiap job yang sudah selesai menghapus release (MP4 dan log), tag, ZIP, dan riwayat run, setelah konfirmasi. ZIP masih ada di git history repo storage.

## Kalau gagal

| Pesan / gejala | Perbaikan |
|---|---|
| `Missing secret` | Buat secret `STORAGE_TOKEN` (setup langkah 2) |
| `ZIP download failed` (HTTP 401/403/404) | Cek masa berlaku token di `STORAGE_TOKEN` dan izin **Contents** ke repo storage |
| `Publish failed` | Token perlu **Contents: Read and write**, dan repo storage punya minimal satu commit |
| `Render failed` | Buka **Files & log**, baca `render.log` |
| Deploy Pages gagal (404) | Aktifkan **Source: GitHub Actions** di Settings > Pages |

Daftar kesalahan ZIP ada di [docs/FORMAT-ZIP.md](docs/FORMAT-ZIP.md).

## Memperbarui versi renderer

1. HyperFrames: ganti kedua nomor versi di `scripts/Dockerfile`.
2. Remotion: samakan semua paket `remotion` dan `@remotion/*` di `templates/remotion-tiktok/package.json` dan `examples/remotion/package.json`, lalu versi di `scripts/render-in-container.sh`.
3. Perbarui tabel versi di README dan dokumen lain.
4. Kerjakan di branch, lalu jalankan workflow **Sandbox smoke test** pada branch itu. Gabungkan ke `main` kalau kedua engine lolos.
5. Smoke test hanya memakai contoh sederhana, jadi cek satu render asli sesudahnya.

## Privasi

- Log publik hanya berisi status dan kode error. Output render masuk ke `render.log` di release privat.
- Workflow tidak mengunggah artifact di repo publik.
- Yang tetap terlihat publik: job ID, engine, pilihan FPS/kualitas, composition ID, entry file, waktu dan durasi run.
- Jangan commit aset pribadi ke repo ini.

## Keamanan

Project dari ZIP dijalankan di dalam container Docker (`scripts/sandbox.sh`) tanpa capability, tanpa token, dan hanya bisa melihat folder project dan output. Container tetap punya akses internet (untuk `npm install`), jadi kode di ZIP bisa mengirim isi project itu sendiri ke luar. Render hanya ZIP yang Anda percaya.

## Batasan

- Upload dari browser maksimal 25 MB.
- Batas waktu: render 45 menit, seluruh job 60 menit.
- Riwayat di dashboard menampilkan 20 job terakhir.
- Image sandbox diambil dari GHCR (dibuat oleh `image.yml`). Kalau belum tersedia, image dibangun di run itu.
- Remotion 4.0.551 memakai browser bawaan image. Versi lain mengunduh browsernya sendiri tiap run.
- ZIP yang dihapus tetap ada di git history repo storage.

## Struktur repo

| Path | Isi |
|---|---|
| `src/`, `public/`, `index.html` | Dashboard (React + Vite) |
| `.github/workflows/` | `render.yml`, `deploy.yml`, `ci.yml`, `smoke.yml`, `image.yml` |
| `scripts/` | Dockerfile sandbox, skrip render, ekstraktor ZIP |
| `examples/` | Contoh kecil untuk smoke test |
| `templates/remotion-tiktok/` | Starter Remotion 9:16 |
| `docs/` | Format ZIP |

## Pengembangan lokal

```bash
npm install
npm run dev
npm run build
```
