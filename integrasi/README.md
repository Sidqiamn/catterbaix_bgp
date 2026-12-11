# Database spreadsheet "Hitung kebutuhan"

Setiap kali pengunjung menekan **Hitung kebutuhan**, website mengirim satu baris ke Google Sheets: waktu, nama proyek,
nomor HP, luas (dan asal luasnya), jenis bidang, metode, lapis, pengenceran, kebutuhan cat, jumlah pail, sisa,
perangkat, halaman dan ID kiriman.

Website ini statis (HTML + JavaScript). Semua yang ada di kode website bisa dibaca siapa saja, jadi **kunci
service account (private key) tidak boleh dimasukkan ke `src/`**. Data dikirim lewat perantara yang menyimpan
izinnya sendiri. Pilih salah satu:

| | Opsi A: Google Apps Script (disarankan) | Opsi B: fungsi server + service account |
|---|---|---|
| Hosting website | apa saja (hosting biasa, cPanel, Netlify, Vercel, GitHub Pages) | Vercel (folder `api/`) |
| Butuh service account | tidak | ya |
| Kunci rahasia | tidak ada | di Environment Variables Vercel |
| Waktu pasang | ± 5 menit | ± 15 menit |

## Opsi A: Google Apps Script

1. Buka spreadsheet database Anda, lalu **Ekstensi > Apps Script**.
2. Hapus isi `Code.gs`, tempel seluruh isi `google-apps-script/Code.gs`, lalu simpan.
3. Pilih fungsi `cobaTambahBaris`, klik **Jalankan**, lalu izinkan akses. Tab **Hitung Kebutuhan** dibuat otomatis
   dengan satu baris contoh (boleh dihapus).
4. **Terapkan > Deployment baru**, jenis **Aplikasi web**:
   - Jalankan sebagai: **Saya**
   - Yang memiliki akses: **Siapa saja**
5. Salin URL aplikasi web (berakhiran `/exec`) ke `src/config.js`:
   ```js
   database: { url: 'https://script.google.com/macros/s/XXXX/exec', kunci: '', sumber: 'Website Terbaix' }
   ```
6. `npm run build` lalu unggah ulang website.

Cek: buka URL `/exec` di browser. Jika muncul `"Endpoint database Terbaix aktif"`, aplikasi web sudah berjalan.
Setelah mengubah `Code.gs`, terapkan versi baru: **Terapkan > Kelola deployment > Edit > Versi baru**.

### Jika data tidak masuk

- Di Apps Script, jalankan fungsi `cekSpreadsheet` lalu lihat **Execution log**. Hasilnya menunjukkan nama
  spreadsheet yang dipakai, daftar tab, jumlah sel, dan apakah skrip bisa menulis.
- Lihat **Executions** (ikon daftar dengan ▶ di sidebar kiri). Setiap klik Hitung kebutuhan muncul sebagai `doPost`;
  klik barisnya untuk melihat pesan error. Pesan error menyebut langkah yang gagal.
- Jika skrip dibuat langsung di script.google.com (tidak dari spreadsheet), isi `ID_SPREADSHEET` di `Code.gs`.
- Setelah mengubah `Code.gs`: **Deploy > Manage deployments > Edit > Version: New version > Deploy**.
- Kiriman yang gagal disimpan di perangkat pengunjung dan dikirim ulang saat halaman dibuka lagi.

## Opsi B: Vercel + service account

1. Salin folder `serverless/api/` ke akar proyek (sejajar `package.json`).
2. Bagikan spreadsheet ke email service account sebagai **Editor**
   (`sheet-reader@database-cat-terbaix.iam.gserviceaccount.com`).
3. Di Vercel, buka **Settings > Environment Variables**:
   - `GOOGLE_SERVICE_ACCOUNT_EMAIL`: `client_email` dari file JSON
   - `GOOGLE_PRIVATE_KEY`: `private_key` dari file JSON (termasuk `-----BEGIN PRIVATE KEY-----`)
   - `SPREADSHEET_ID`: bagian `<ID>` di `docs.google.com/spreadsheets/d/<ID>/edit`
   - `SHEET_NAME` (opsional, bawaan `Hitung Kebutuhan`), `DB_KUNCI` (opsional), `ALLOWED_ORIGIN` (opsional)
4. Isi `database.url: '/api/hitung-kebutuhan'` di `src/config.js`, lalu deploy ulang.

## Cara kerja di website (`src/lib/database.js`)

- Data dikirim di belakang layar, jadi kalkulator tidak menjadi lambat.
- Menekan Hitung lagi dengan isian yang sama persis tidak menambah baris baru.
- Jika gagal (internet putus, server sibuk), data disimpan di perangkat pengunjung lalu dikirim ulang saat
  halaman dibuka lagi. Setiap kiriman punya ID, jadi kiriman ulang tidak membuat baris dobel.
- Teks disimpan apa adanya: nomor `0812…` tetap diawali 0, dan isian berawalan `=` tidak menjadi rumus.
- Selama `database.url` terisi, di bawah kolom Nama proyek/Nomor HP tampil pemberitahuan bahwa data dikirim ke
  Terbaix. Pemberitahuan ini dibutuhkan karena nomor HP termasuk data pribadi.
- `kunci` (opsional) harus sama dengan `KUNCI` di `Code.gs` atau `DB_KUNCI` di Vercel. Kunci ini hanya penyaring
  sederhana karena tetap terlihat di kode website. Perlindungan utamanya adalah validasi data dan batas kiriman per
  menit di perantara.
