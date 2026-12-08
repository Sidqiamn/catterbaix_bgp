# Kalkulator Cat Terbaix · React + Tailwind CSS

Proyek ini berisi dua halaman:

| Halaman | File | Isi |
| --- | --- | --- |
| Situs lengkap | `index.html` | Beranda dengan ember 3D yang berputar dan membuka tutup saat di-scroll, keunggulan, kalkulator, data teknis, panduan, FAQ |
| Khusus kalkulator | `kalkulator.html` | Hanya kalkulator: informasi proyek, popup hitung luas, ringkasan kebutuhan dengan pilihan pail/galon, simpan hasil |

Dibangun dengan React 19, Tailwind CSS 4, Vite 8, three.js (model 3D), GSAP ScrollTrigger dan Lenis (animasi scroll), serta jsPDF (simpan PDF).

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
npm run build              # dist/ berisi index.html dan kalkulator.html
npm run build:kalkulator   # dist-kalkulator/index.html, hanya kalkulator (tanpa three.js dan model 3D)
npm run preview            # cek hasil build di http://localhost:4173/
```

Upload isi folder `dist/` (atau `dist-kalkulator/`) ke hosting statis apa saja: cPanel `public_html`, Netlify, Vercel, Cloudflare Pages, dan sebagainya. Alamat file di hasil build relatif (`base: './'`), jadi tetap jalan bila diletakkan di subfolder.

## Mengubah data produk

Semua angka ada di **`src/config.js`**:

- `dayaSebar`: daya sebar teoritis m²/kg per lapis (11–13)
- `pengenceranMaks`: pengenceran maksimal (%)
- `kemasan` dan `namaKemasan`: berat dan sebutan kemasan (pail 25 kg, galon 5 kg)
- `loss`: loss factor per metode aplikasi dan jenis bidang
- `whatsapp`: nomor WhatsApp bisnis untuk tombol "Bagikan ke WhatsApp" (kosong = pengunjung memilih kontak sendiri)

Ringkasan, PDF/PNG, teks salinan, data teknis dan FAQ ikut berubah otomatis.

## Rumus

Rumusnya ada di `src/lib/calc.js` (sama dengan lembar Excel):

1. Teoritis per lapis = luas ÷ daya sebar (11–13 m²/kg, naik sesuai pengenceran)
2. Praktis per lapis = teoritis + (loss factor × teoritis); loss factor = metode + jenis bidang
3. Total = praktis × jumlah lapis
4. Kemasan dihitung dari angka tertinggi. Rekomendasi = kombinasi dengan sisa cat paling sedikit. Pilihan lain (hanya pail atau hanya galon, misalnya 5 galon sebagai ganti 1 pail) ditampilkan bila sisanya masih wajar: paling banyak 30% kebutuhan atau 5 kg, dan tidak lebih dari 20 kemasan.

## Struktur

```
src/
  config.js                  data produk
  styles/index.css           Tailwind: warna merek, font, breakpoint, animasi (@theme)
  lib/
    calc.js                  rumus, pilihan kemasan, teks ringkasan
    format.js                format angka Indonesia
    report.js                laporan A4 untuk PNG/PDF
    files.js, storage.js     unduh file, salin teks, draf & riwayat (localStorage)
  context/
    CalculatorContext.jsx    isian, hasil hitung, riwayat, simpan
    ToastContext.jsx         notifikasi kecil + "Urungkan"
    ScrollContext.jsx        gulir ke bagian, kunci scroll saat popup
  components/
    calculator/              formulir, popup hitung luas, kartu ringkasan, bar ponsel
    site/                    header, panggung 3D + keunggulan, data teknis, panduan, FAQ, footer
    ui/                      tombol, ikon, logo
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
