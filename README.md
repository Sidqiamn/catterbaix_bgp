# Kalkulator Cat Terbaix · React + Tailwind CSS

Proyek ini berisi dua halaman:

| Halaman | File | Isi |
| --- | --- | --- |
| Situs lengkap | `index.html` | Beranda dengan ember 3D yang berputar dan membuka tutup saat di-scroll, keunggulan, kalkulator, data teknis, panduan, peta 3D lokasi cabang, FAQ |
| Khusus kalkulator | `kalkulator.html` | Hanya kalkulator: informasi proyek (nama, nomor HP), popup hitung luas dengan pengurangan jendela/pintu, ringkasan kebutuhan dalam pail 25 kg, simpan hasil |

Dibangun dengan React 19, Tailwind CSS 4, Vite 8, three.js (model 3D), react-three-fiber (peta 3D cabang), GSAP ScrollTrigger dan Lenis (animasi scroll), serta jsPDF (simpan PDF).

## Menjalankan

Butuh Node.js 20.19+ atau 22.12+.

```bash
npm install
npm run dev
```

Lalu buka:

- `http://localhost:5173/` untuk situs lengkap
- `http://localhost:5173/kalkulator.html` untuk halaman khusus kalkulator

## Build untuk hosting

```bash
npm run build              # dist/ berisi index.html, kalkulator.html dan peta/ (aset peta 3D)
npm run build:kalkulator   # dist-kalkulator/index.html, hanya kalkulator (tanpa three.js, model 3D dan peta)
npm run preview            # cek hasil build di http://localhost:4173/
```

Upload isi folder `dist/` (atau `dist-kalkulator/`) ke hosting statis apa saja: cPanel `public_html`, Netlify, Vercel, Cloudflare Pages, dan sebagainya. Alamat file di hasil build relatif (`base: './'`), jadi tetap jalan bila diletakkan di subfolder.

## Mengubah data produk

Semua angka ada di **`src/config.js`**:

- `dayaSebar`: daya sebar teoritis m²/kg per lapis (11–13)
- `pengenceranMaks`: pengenceran maksimal (%)
- `kemasan` dan `namaKemasan`: berat dan sebutan kemasan (hanya pail 25 kg)
- `lapisMaks`: pilihan jumlah lapis (1 atau 2)
- `loss`: loss factor per metode aplikasi dan jenis bidang
- `whatsapp`: nomor WhatsApp bisnis untuk tombol "Bagikan ke WhatsApp" (kosong = pengunjung memilih kontak sendiri)
- `tautan`: tujuan tombol yang muncul setelah "Hitung kebutuhan" diklik (lihat di bawah)

Ringkasan, PDF/PNG, teks salinan, data teknis dan FAQ ikut berubah otomatis.

## Tombol Tokopedia, Shopee, WhatsApp dan Find Us

Kebutuhan cat baru dihitung saat **Hitung kebutuhan** diklik (mengubah isian tidak langsung mengubah hasil; kartu ringkasan menandai "Perlu dihitung ulang"). Setelah dihitung, garis tergambar dari tombol ke ikon Tokopedia, Shopee dan WhatsApp, lalu tombol **Find Us!** muncul. Isi tautannya di `tautan` pada `src/config.js`:

```js
tautan: {
  tokopedia: 'https://www.tokopedia.com/toko-anda',
  shopee: 'https://shopee.co.id/toko-anda',
  whatsapp: '6281234567890', // nomor -> wa.me berisi pesan pesanan (kebutuhan, luas, proyek, no. HP); boleh juga URL lengkap
  maps: ''                   // hanya untuk build khusus kalkulator (tidak memuat peta), mis. tautan Google Maps
}
```

Tautan yang masih kosong tetap tampil dan memberi pesan "belum tersedia". **Find Us!** menggulir ke peta 3D di halaman yang sama; dari `kalkulator.html` membuka `index.html#lokasi`; di build khusus kalkulator memakai `tautan.maps`.

## Intro (preloader) situs lengkap

Sebelum beranda tampil, `index.html` menampilkan intro logo Terbaix (dari `terbaik-preloader.html`): sorot cahaya merah
menampilkan huruf, sapuan kuas merah tergambar, lalu berulang dengan pita mengalir sampai konten siap.

- **Minimal 3 detik** (`minShow` di `src/preloader/preloader.js`), dan menunggu font, semua aset halaman, serta unduhan
  file model 3D beranda (paling lama 9 detik). Batas tunggu total `maxWait` 12 detik.
- **Mulus walau halaman sibuk:** animasi digambar di Web Worker (OffscreenCanvas), terpisah dari thread yang memuat React,
  GSAP dan three.js. Browser tanpa dukungan otomatis memakai thread utama. Penyiapan model 3D di GPU (shader, tekstur)
  dikerjakan sesudah intro, karena itu bisa membekukan semua animasi sesaat; selama itu poster ember tampil lalu berganti
  halus ke model 3D. Cek kelancaran: buka `index.html?introdebug`, Console menampilkan jarak antar-frame (16,7 ms = 60 fps).
- Garis progres tipis + tagline "SPECIALIST CAT PUTIH" di bawah logo, penuh tepat saat intro selesai.
- **Masuk ke situs:** tirai navy naik dan menyusut menjadi bar header, sementara logo besar terbang dan mendarat tepat
  di logo header. Bersamaan, judul beranda dan ember 3D muncul. Bila "kurangi gerakan" aktif: cukup memudar.
- Selama intro halaman tidak bisa digulir/difokus; tautan dengan `#bagian` (mis. `index.html#lokasi` dari Find Us)
  langsung berada di bagian itu saat intro selesai. Tab yang dibuka di latar belakang memulai intro saat tab dilihat.
- Semua vektor di canvas (tanpa video/gambar), disisipkan langsung ke HTML oleh plugin di `vite.config.js` agar tampil
  sebelum bundle JavaScript selesai diunduh. `kalkulator.html` tanpa intro; tambahkan baris `<!-- tb-intro -->` di
  `<body>` halaman lain bila ingin memakainya.
- Uji ulang tanpa memuat ulang halaman: buka Console lalu ketik `TerbaikPreloader.replay()`.
- File: `src/preloader/` (preloader.js, preloader.css, head.js), `src/lib/intro.js` (penghubung ke model 3D beranda).

## Beberapa bidang dalam satu proyek

Di bawah isian luas ada tombol **Tambahkan bidang** (maks. 10, atur `BIDANG_MAX` di `src/lib/calc.js`). Nama proyek
dan nomor HP dipakai bersama; luas, jenis bidang, metode, lapis dan pengenceran diisi per bidang. Popup "Tidak tahu
luasnya?" dan pengurangan jendela/pintu bekerja pada bidang yang sedang dibuka.

- Setelah bidang ditambahkan, formulir langsung pindah ke bidang baru dan muncul penomoran **1/2, 2/2, …**.
  Panah kiri/kanan di sisi bingkai (di ponsel: di samping titik bernomor) untuk berpindah; titik bernomor untuk lompat
  langsung (titik hijau = luas sudah diisi); di ponsel bisa juga diusap ke kiri/kanan.
- Bidang baru menyalin metode, lapis dan pengenceran dari bidang yang sedang dibuka, dan memakai jenis bidang yang belum
  dipakai (dinding → plafon → horizontal).
- **Hapus** menghapus bidang yang dibuka (bisa diurungkan). Bila tinggal satu bidang, tampilan kembali seperti biasa.
- **Hitung kebutuhan** memeriksa semua bidang; bidang yang luasnya kosong langsung dibuka.
- Kebutuhan semua bidang dijumlahkan, lalu kemasan dibulatkan ke atas **sekali** dari total (bukan per bidang), jadi
  jumlah pail tidak berlebih. Kartu ringkasan, PDF/PNG, teks salinan dan pesan WhatsApp menampilkan rincian per bidang.
- Database spreadsheet tetap satu baris per hitungan dengan kolom yang sama (Apps Script tidak perlu diterapkan ulang):
  luas & kebutuhan = total, "Asal luas" = rincian per bidang, jenis/metode = daftar, lapis & pengenceran = nilai tertinggi.
- Draf dan riwayat lama (satu bidang) tetap terbaca.

## Efek kartu Ringkasan kebutuhan

- **3D tilt**: kartu miring halus mengikuti kursor, dengan sorotan cahaya dan isi yang sedikit bergeser (kesan kedalaman).
  Hanya untuk mouse; di layar sentuh dan bila "kurangi gerakan" aktif, kartu diam. Kodenya `src/lib/useTilt.js`
  (sudut maksimum: `maxX`, `maxY`).
- **Border beranimasi**: cahaya biru-putih (dan emas di seberangnya) berjalan mengelilingi tepi kartu saat kartu
  di-hover/difokus, dan lebih cepat selama beberapa detik setelah Hitung kebutuhan. Warna & kecepatan: bagian
  "KARTU RINGKASAN" di `src/styles/index.css` (`.sum-ring`, `.sum-glow`).

## Skala tampilan (80% di desktop)

Di layar selebar 1024 px ke atas, seluruh tampilan diperkecil menjadi 80% (seperti zoom browser 80%). Ponsel dan
tablet tetap 100%. Angkanya diatur di `src/styles/index.css` (`html { font-size: 80%; }`). Semua ukuran px di CSS,
termasuk kelas Tailwind seperti `text-[15px]`, diubah otomatis menjadi rem saat build (`postcss-pxtorem` di
`vite.config.js`), jadi seluruh halaman ikut skala itu. Ukuran px di JavaScript (kanvas PDF/PNG, peta 3D) tidak
terpengaruh.

## Database spreadsheet

Setiap klik **Hitung kebutuhan** bisa dikirim sebagai satu baris ke Google Sheets (nama proyek, nomor HP, luas,
kebutuhan cat, jumlah pail, dan lainnya). Aktifkan dengan mengisi `database.url` di `src/config.js`. Selama masih
kosong, tidak ada data yang dikirim. Panduan pemasangan (Google Apps Script, atau Vercel + service account) ada di
`integrasi/README.md`. Jangan menaruh private key service account di folder `src/`.

## Peta 3D lokasi cabang

Bagian `#lokasi` (di bawah Panduan aplikasi) menampilkan peta 3D Indonesia dari paket Blender. Kodenya di `src/map/`, asetnya di `public/peta/`:

```
public/peta/
  world/     world.json, base.glb, tile_*.glb, vegetation.glb, sky.hdr, water_*.png, islands.png
  textures/  water_normal.png
  data/      cabang_lokasi_koordinat.xlsx   daftar cabang: kolom Branch/Cabang, Area, Latitude, Longitude
```

- **Mengubah daftar cabang:** timpa `public/peta/data/cabang_lokasi_koordinat.xlsx` (nama kolom yang dikenali ada di `src/map/lib/branches.js`). Baris dengan koordinat tidak valid dilewati dan diberi tahu di peta.
- **Mengganti model peta:** timpa isi `public/peta/world/` dengan hasil pipeline Blender yang baru (nama file mengikuti `world.json`).
- **Pengaturan tampilan** (kamera tetap/bebas, kualitas, warna pin, efek): `src/map/config.js`.
- Peta dimuat terpisah saat pengunjung mendekati bagian ini (sekitar 5 MB: lapis dasar, langit, air; tile detail 3–6 MB hanya bila diperbesar) dan berhenti merender saat tidak terlihat. Sebelum siap, gambar `src/assets/peta-poster.webp` tampil sebagai latar.
- Pengunjung bisa memilih cabang dari daftar atau pin (nama, area dan jarak dari lokasinya), dan **Cari cabang terdekat** dari lokasi perangkat (butuh izin lokasi dan HTTPS).
- Roda mouse dan usapan vertikal di atas peta tetap menggulir halaman; seret (atau usap horizontal) untuk memutar peta, ketuk pulau untuk memperbesarnya.

## Rumus

Rumusnya ada di `src/lib/calc.js` (sama dengan lembar Excel):

1. Teoritis per lapis = luas ÷ daya sebar (11–13 m²/kg, naik sesuai pengenceran)
2. Praktis per lapis = teoritis + (loss factor × teoritis); loss factor = metode + jenis bidang
3. Total = praktis × jumlah lapis
4. Kemasan dihitung dari angka tertinggi lalu dibulatkan ke atas dalam pail 25 kg.

Luas bisa dihitung lewat popup "Tidak tahu luasnya?": pilih bentuk bidang, isi ukurannya, lalu (opsional) nyalakan "Hitung detail pengurangan" untuk mengurangi jendela, pintu, pintu ganda, roster atau bagian lain. Luas dicat = luas bidang − Σ (jumlah × lebar × tinggi). Ukuran awal (tinggi × lebar): pintu 2,1 × 0,9 m, pintu ganda 2,1 × 1,8 m, jendela 0,8 × 1,2 m, roster 0,2 × 0,2 m; ubah di `CUT_TYPES` (`src/lib/calc.js`).

## Struktur

```
integrasi/                   perantara database spreadsheet: Google Apps Script (Code.gs) atau fungsi Vercel + service account
src/
  config.js                  data produk
  styles/index.css           Tailwind: warna merek, font, breakpoint, animasi (@theme)
  lib/
    calc.js                  rumus, beberapa bidang (loadState, computeAll), kemasan, pengurangan luas, teks ringkasan
    useTilt.js               efek miring 3D kartu ringkasan
    database.js              kirim hasil "Hitung kebutuhan" ke spreadsheet (antrean ulang, tanpa baris dobel)
    format.js                format angka Indonesia
    report.js                laporan A4 untuk PNG/PDF
    files.js, storage.js     unduh file, salin teks, draf & riwayat (localStorage)
  context/
    CalculatorContext.jsx    isian, hasil hitung, riwayat, simpan
    ToastContext.jsx         notifikasi kecil + "Urungkan"
    ScrollContext.jsx        gulir ke bagian, kunci scroll saat popup
  components/
    calculator/              formulir, beberapa bidang (BidangPanel, BidangFields), popup hitung luas, kartu ringkasan,
                             bar ponsel, tombol hitung + ikon toko (ActionFan)
    site/                    header, panggung 3D + keunggulan, data teknis, panduan, lokasi cabang (peta 3D), FAQ, footer
    ui/                      tombol, ikon, logo (logoPaths.js: logo Terbaix dalam bentuk vektor)
  preloader/                 intro logo sebelum situs tampil (disisipkan ke index.html oleh vite.config.js)
  map/                       peta 3D cabang (react-three-fiber): PetaApp.jsx, world/ (medan, air, langit, pin, kamera),
                             ui/ (judul, daftar cabang, kartu cabang), lib/ (Excel, proyeksi, cabang terdekat), peta.css
  three/
    bucketScene.js           adegan three.js ember
    stageController.js       pose ember per scroll, seret untuk memutar, tombol buka tutup
  assets/                    font, gambar ember, model 3D (.glb)
  App.jsx                    situs lengkap
  KalkulatorApp.jsx          halaman khusus kalkulator
```

### Warna dan font

Warna merek (navy, emas, dll.), font Poppins dan Plus Jakarta Sans, serta titik henti layar ada di blok `@theme` di `src/styles/index.css`. Kelas seperti `bg-navy`, `text-gold`, `font-display` atau `md:` berasal dari sana.

### Model 3D

`src/assets/models/terbaix_bucket_web.glb` (terkompresi Meshopt, ±0,9 MB) dipakai lebih dulu; `terbaix_bucket_std.glb` (±2,3 MB) menjadi cadangan bila browser tidak mendukung WebAssembly. Untuk mengganti model, timpa kedua file dengan nama yang sama. Tutup ember harus bernama `Lid` agar animasi buka tutup bekerja.

## Memakai kalkulator di proyek React lain

Salin folder `src/components/calculator`, `src/components/ui`, `src/context`, `src/lib`, `src/assets/img`, `src/assets/fonts`, serta `src/config.js` dan `src/styles/index.css` (proyek tujuan perlu Tailwind CSS 4). Lalu:

```jsx
import CalculatorSection from './components/calculator/CalculatorSection.jsx';
import { CalculatorProvider } from './context/CalculatorContext.jsx';
import { NativeScrollProvider } from './context/ScrollContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';

export default function HalamanKalkulator() {
  return (
    <NativeScrollProvider>
      <ToastProvider>
        <CalculatorProvider>
          <CalculatorSection variant="page" />
        </CalculatorProvider>
      </ToastProvider>
    </NativeScrollProvider>
  );
}
```

## Catatan

- Draf isian dan riwayat disimpan di perangkat pengunjung (localStorage), tidak dikirim ke server.
- Kode yang memeriksa `window.claude` di `src/lib/files.js` hanya dipakai saat halaman dibuka sebagai pratinjau di Claude. Di hosting sendiri bagian itu dilewati dan file diunduh seperti biasa.
- Hasil kalkulator bersifat estimasi.
- Paket peta yang diberikan masih berisi data relief pengganti (demo) sesuai catatan README paket peta; untuk relief asli, jalankan ulang pipeline Blender dengan data DEM lalu timpa `public/peta/world/`.
- Peta membutuhkan WebGL. Bila tidak tersedia, bagian lokasi menampilkan pesan dan (bila diisi) tombol `tautan.maps`.
