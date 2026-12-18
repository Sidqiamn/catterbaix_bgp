# Peta 3D cabang

Dipakai oleh `src/components/site/LocationSection.jsx`. Aset ada di `public/peta/`. Catatan ini menggantikan bagian "Peta 3D lokasi cabang" di README utama.

## Daftar cabang

Ubah `public/peta/data/cabang_lokasi_koordinat.xlsx`, lalu muat ulang halaman. Pin, daftar, dan jumlah cabang mengikuti isinya.

## Pengaturan (`config.js`)

- `fixedCamera`: `false` = peta bisa digeser, di-zoom, diputar, dan terbang ke cabang. `true` = kamera tetap seperti versi lama.
- `controls.wheel`: `'auto'` = di halaman yang bisa digulir, zoom memakai Ctrl + roda mouse supaya gulir halaman tidak terganggu.
- `quality`: `'auto'` menurunkan mutu sendiri di perangkat yang berat; `'high'` atau `'low'` memaksa.
- `ocean.stops`: lima warna laut beserta kedalamannya dalam meter.
- `intro` dan `flight`: lama animasi pembukaan dan penerbangan kamera.

## Aset (`public/peta/world/`)

| Berkas | Isi |
|---|---|
| `world.json` | proyeksi, batas data, nama berkas, gugus pulau |
| `relief.glb` | relief daratan, 76 petak dengan tiga tingkat detail (dibuat di Blender) |
| `darat.webp`, `darat/` | citra satelit seluruh wilayah, dan versi rinci per petak yang dimuat saat mendekat |
| `pantai.webp`, `laut.webp`, `relief.webp` | jarak ke pantai, kedalaman laut, lereng dan bayangan relief |
| `sekitar.webp`, `sekitar_laut.webp` | wilayah di luar Indonesia |
| `islands.png` | pembagian gugus pulau untuk klik pulau |

Folder `untuk_blender/` tidak dipakai oleh peta di situs.

## Sumber data

Citra NASA Blue Marble (500 m per piksel), elevasi GEBCO, kedalaman laut NOAA ETOPO 2022, garis pantai © OpenStreetMap (ODbL), wilayah sekitar Natural Earth. Tulisan "© OpenStreetMap" wajib tetap terlihat di peta.
