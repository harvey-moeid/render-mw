# Render MW

Render video HyperFrames / Remotion dari HP. Kode dan workflow ada di repo publik ini; aset dan hasil render ada di repo privat.

| Repo | Isi |
|---|---|
| `render-mw` (publik) | Dashboard (GitHub Pages) dan workflow render |
| `render-mw-storage` (privat) | ZIP di `uploads/`, MP4 dan `render.log` di Releases |

## Setup (sekali saja)

1. **Token untuk workflow.** Buat [fine-grained token](https://github.com/settings/personal-access-tokens/new): Repository access hanya `render-mw-storage`, permission **Contents: Read and write**.
2. Di `render-mw` buka **Settings > Secrets and variables > Actions > New repository secret**. Nama `STORAGE_TOKEN`, isi token tadi.
3. **Pages.** Di `render-mw` buka **Settings > Pages > Source: GitHub Actions**, lalu jalankan workflow `Deploy Render Studio to GitHub Pages`.
4. **Token untuk dashboard.** Buat token kedua untuk `render-mw` dan `render-mw-storage`: **Contents: Read and write**, **Actions: Read and write**. Masukkan di Settings dashboard (hanya disimpan di memori tab).

Jika nama repo storage bukan `<nama-repo>-storage`, buat Actions variable `STORAGE_REPO` berisi `owner/repo`.

## Menghapus job

Tombol **Delete** di tiap job yang sudah selesai menghapus release (MP4 dan log), tag, ZIP, dan riwayat run. ZIP masih ada di git history repo storage.

## Privasi

- Log publik hanya berisi status. Output render masuk ke `render.log` di release privat.
- Workflow tidak mengunggah artifact di repo publik.
- Yang tetap terlihat publik: job ID, engine, pilihan FPS/kualitas, composition ID, entry file, waktu dan durasi run.
- Jangan commit aset pribadi ke repo ini.

## Keamanan

Project dari ZIP dijalankan di dalam container Docker (`scripts/sandbox.sh`) tanpa capability, tanpa token, dan hanya bisa melihat folder project dan output. Container tetap punya akses internet (untuk `npm install`), jadi kode di ZIP bisa mengirim isi project itu sendiri ke luar. Render hanya ZIP yang Anda percaya.

## Batasan

- Upload dari browser maksimal 25 MB.
- ZIP yang dihapus tetap ada di git history repo storage.
- Image sandbox dibangun ulang tiap run (tambahan beberapa menit).

Format ZIP: lihat [docs/FORMAT-ZIP.md](docs/FORMAT-ZIP.md). Workflow `Sandbox smoke test` menguji sandbox dengan contoh di `examples/` tanpa token.
