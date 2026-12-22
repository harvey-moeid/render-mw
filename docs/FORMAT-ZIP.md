# Panduan Format ZIP untuk Render MW

## 1. Aturan umum

| Item | Aturan | Dicek oleh |
|---|---|---|
| Ekstensi | `.zip` | dashboard |
| Ukuran upload | maks. 25 MB | dashboard |
| Jumlah entri | maks. 10.000 | workflow |
| Ukuran setelah ekstrak | maks. 2 GiB total, 1 GiB per file | workflow |
| Ditolak | path absolut, drive letter, `..` | dashboard dan workflow |
| Ditolak | symlink, entri berpassword | workflow |
| Batas waktu | render 45 menit | workflow |

Pengaturan render: kualitas draft/standard/high, output MP4. Pilihan FPS (24/25/30/50/60) hanya berlaku untuk HyperFrames.

## 2. HyperFrames

### Struktur

```
project.zip
├── index.html
├── compositions/      (opsional, sub-komposisi)
└── assets/            (gambar, video, audio, font, JS)
```

- `index.html` wajib ada di root ZIP atau tepat satu folder di bawahnya.
- Folder berawalan titik, `node_modules`, dan `__MACOSX` dilewati saat mencari entry.
- `package.json` tidak dipakai. Workflow tidak meng-install dependency project.
- Gunakan path relatif (`assets/logo.png`), bukan path komputer lokal.
- Renderer: `@hyperframes/producer@0.10.60`, Node 22.19.0.
- Font sistem di sandbox: Liberation, Noto, dan Noto Color Emoji (tanpa huruf Mandarin, Jepang, dan Korea). Font lain sertakan di `assets/`.

### Contoh index.html

```html
<!doctype html>
<html>
<head><meta charset="utf-8"></head>
<body style="margin:0">
  <div id="root" data-composition-id="main" data-start="0" data-duration="5"
       data-width="1080" data-height="1920"
       style="position:relative;width:1080px;height:1920px;background:#111">
    <h1 id="judul" class="clip" data-start="0" data-duration="5" data-track-index="0"
        style="position:absolute;top:800px;left:80px;right:80px;margin:0;
               color:#fff;font:700 120px/1.2 'Noto Sans',sans-serif;text-align:center">Halo</h1>
  </div>
  <script src="https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js"></script>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.from('#judul', { opacity: 0, duration: 1 }, 0);
    tl.to({}, { duration: 4 }, 1); // panjang timeline = 5 detik
    window.__timelines = window.__timelines || {};
    window.__timelines['main'] = tl;
  </script>
</body>
</html>
```

### Konvensi komposisi

Rujukan: https://hyperframes.heygen.com/reference/html-schema (dokumentasi terbaru, bisa berbeda dari versi 0.10.60).

- Root wajib punya `data-composition-id`, `data-width`, `data-height`.
- Key `window.__timelines` harus sama dengan `data-composition-id`.
- Timeline dibuat `paused: true` dan tidak boleh loop tanpa batas.
- Elemen visual berwaktu memakai `class="clip"`; elemen video tidak.
- Samakan panjang timeline dengan `data-duration`. Contoh di atas sudah dirender dengan 0.10.60. Menurut dokumentasi terbaru, `data-duration` di root boleh dihilangkan dan durasi diambil dari timeline.
- Sub-komposisi di `compositions/` dimuat lewat `data-composition-src`, dan root-nya dibungkus `<template>`. `index.html` utama tidak dibungkus.

## 3. Remotion

### Struktur

```
project.zip
├── package.json
├── package-lock.json  (opsional)
├── tsconfig.json
├── src/
│   ├── index.ts       (registerRoot)
│   ├── Root.tsx       (daftar Composition)
│   └── Video.tsx
└── public/
```

- Root project = folder `package.json` yang paling dangkal (maks. kedalaman 5).
- `remotion` wajib ada di dependencies. Samakan versi semua paket `@remotion/*`.
- `package-lock.json` ada: `npm ci`. Tidak ada: `npm install`.
- `@remotion/cli` ditambahkan otomatis jika belum ada.
- Entry default `src/index.ts`, relatif terhadap root project.
- Composition ID wajib diisi dan harus sama persis.
- FPS dan durasi mengikuti composition. Pilihan FPS di dashboard diabaikan.
- CRF: draft 28, standard 18, high 14.

## 4. Cara membuat ZIP

Jalankan dari dalam folder project:

```bash
zip -r ../project.zip . -x 'node_modules/*' '.git/*' '.env*' 'out/*' '*.DS_Store'
```

## 5. Troubleshooting

| Masalah | Perbaikan |
|---|---|
| `index.html` tidak ditemukan | Taruh di root atau satu folder di bawahnya |
| `package.json` tidak ditemukan | Sertakan di ZIP Remotion |
| `remotion` tidak terdaftar | Tambahkan ke dependencies |
| Entry file not found | Periksa kolom Entry file |
| Composition ID kosong | Isi di dashboard |
| Font berbeda dari di komputer | Sertakan file font di ZIP |
| Sebab lain | Buka **Files & log**, baca `render.log` |

## 6. Keamanan

- ZIP di-commit ke `uploads/` di repo storage **privat**. ZIP yang lama tetap ada di git history repo itu.
- Jangan sertakan `.env`, token, atau data internal.
- Kode di ZIP (kedua engine) dijalankan di container terisolasi tanpa token, tetapi punya akses internet. Render hanya ZIP yang dipercaya.
- Hasil render disimpan sebagai GitHub Release di repo privat sampai Anda hapus (tombol **Delete** di dashboard).
