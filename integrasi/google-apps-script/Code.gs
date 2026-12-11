/**
 * Terbaix: terima data "Hitung kebutuhan" dari website dan simpan sebagai baris baru di spreadsheet ini.
 *
 * Cara pasang (sekali saja, lihat juga integrasi/README.md):
 *  1. Buka spreadsheet database Anda > Ekstensi > Apps Script.
 *  2. Hapus isi Code.gs bawaan, tempel seluruh file ini, simpan.
 *  3. Pilih fungsi cobaTambahBaris > Jalankan > izinkan akses (sekali). Satu baris contoh akan muncul di
 *     tab "Hitung Kebutuhan"; boleh dihapus.
 *  4. Terapkan > Deployment baru > jenis: Aplikasi web.
 *       Jalankan sebagai : Saya
 *       Yang memiliki akses : Siapa saja
 *  5. Salin URL aplikasi web (berakhiran /exec) ke CONFIG.database.url di src/config.js, lalu build ulang website.
 *
 * Setelah mengubah file ini, terapkan lagi: Terapkan > Kelola deployment > Edit > Versi: Versi baru.
 * Tidak memerlukan service account: skrip berjalan atas nama pemilik spreadsheet.
 */

const NAMA_SHEET = 'Hitung Kebutuhan';
// Kosong = spreadsheet tempat skrip ini dipasang (Ekstensi > Apps Script).
// Isi ID spreadsheet (bagian di antara /d/ dan /edit pada alamatnya) bila skrip dibuat terpisah.
const ID_SPREADSHEET = '';
const ZONA_WAKTU = 'Asia/Jakarta';
// Opsional: isi teks acak yang sama di sini dan di CONFIG.database.kunci (penyaring kiriman iseng sederhana)
const KUNCI = '';
// Batas kiriman per menit dari semua pengunjung (perlindungan dari spam)
const BATAS_PER_MENIT = 120;

// [kunci data dari website, judul kolom, jenis]  — urutan = urutan kolom di spreadsheet
const KOLOM = [
  ['waktu', 'Waktu', 'waktu'],
  ['nama_proyek', 'Nama proyek', 'teks'],
  ['nomor_hp', 'Nomor HP', 'teks'],
  ['luas_dicat_m2', 'Luas dicat (m²)', 'angka'],
  ['asal_luas', 'Asal luas', 'teks'],
  ['luas_bidang_m2', 'Luas bidang (m²)', 'angka'],
  ['pengurangan_m2', 'Pengurangan (m²)', 'angka'],
  ['jenis_bidang', 'Jenis bidang', 'teks'],
  ['metode_aplikasi', 'Metode aplikasi', 'teks'],
  ['jumlah_lapis', 'Jumlah lapis', 'angka'],
  ['pengenceran_persen', 'Pengenceran (%)', 'angka'],
  ['kebutuhan_min_kg', 'Kebutuhan min (kg)', 'angka'],
  ['kebutuhan_maks_kg', 'Kebutuhan maks (kg)', 'angka'],
  ['jumlah_pail', 'Jumlah pail 25 kg', 'angka'],
  ['total_kemasan_kg', 'Total kemasan (kg)', 'angka'],
  ['sisa_kg', 'Sisa (kg)', 'angka'],
  ['perangkat', 'Perangkat', 'teks'],
  ['halaman', 'Halaman', 'teks'],
  ['sumber', 'Sumber', 'teks'],
  ['id', 'ID kiriman', 'teks']
];
const PANJANG_MAKS = { nama_proyek: 80, nomor_hp: 24, asal_luas: 200, halaman: 200, id: 64 };

function doPost(e) {
  let lock = null;
  try {
    let data;
    try {
      data = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    } catch (_) {
      return balas_({ ok: false, error: 'Format data tidak dikenali.' });
    }
    if (KUNCI && data.kunci !== KUNCI) return balas_({ ok: false, error: 'Kunci tidak cocok.' });
    const salah = periksa_(data);
    if (salah) return balas_({ ok: false, error: salah });
    if (terlaluBanyak_()) return balas_({ ok: false, retry: true, error: 'Terlalu banyak kiriman, coba lagi sebentar.' });

    const cache = CacheService.getScriptCache();
    const idKey = 'id:' + data.id;
    if (cache.get(idKey)) return balas_({ ok: true, dobel: true });

    lock = LockService.getScriptLock();
    lock.waitLock(20000);
    const sh = langkah_('membuka tab "' + NAMA_SHEET + '"', sheet_);
    const id = String(data.id);
    if (langkah_('memeriksa ID ganda', function () { return sudahAda_(sh, id); })) {
      cache.put(idKey, '1', 21600);
      return balas_({ ok: true, dobel: true });
    }
    tulis_(sh, KOLOM.map(function (k) { return nilai_(k, data); }), id);
    const baris = sh.getLastRow();
    hias_(function () { sh.getRange(baris, 1).setNumberFormat('dd/mm/yyyy hh:mm:ss'); });
    cache.put(idKey, '1', 21600);
    return balas_({ ok: true, baris: baris });
  } catch (err) {
    // kesalahan sementara (mis. antrean penuh): website akan mencoba lagi nanti
    return balas_({ ok: false, retry: true, error: String((err && err.message) || err) });
  } finally {
    if (lock) {
      try { lock.releaseLock(); } catch (_) { /* abaikan */ }
    }
  }
}

/** buka URL /exec di browser untuk memastikan aplikasi web aktif */
function doGet() {
  return balas_({ ok: true, pesan: 'Endpoint database Terbaix aktif. Kirim data dengan POST.' });
}

/** jalankan dari editor untuk memberi izin dan mencoba menulis satu baris contoh */
function cobaTambahBaris() {
  const contoh = {
    id: 'contoh-' + new Date().getTime(),
    nama_proyek: 'Contoh dari editor', nomor_hp: '0812 0000 0000',
    luas_dicat_m2: 120, asal_luas: 'Diisi langsung', luas_bidang_m2: 120, pengurangan_m2: 0,
    jenis_bidang: 'Dinding (vertikal)', metode_aplikasi: 'Roll', jumlah_lapis: 2, pengenceran_persen: 0,
    kebutuhan_min_kg: 23.2, kebutuhan_maks_kg: 27.3, jumlah_pail: 2, total_kemasan_kg: 50, sisa_kg: 22.7,
    perangkat: 'Komputer', halaman: 'editor Apps Script', sumber: 'Uji coba'
  };
  Logger.log('Spreadsheet: ' + buka_().getName());
  const hasil = doPost({ postData: { contents: JSON.stringify(contoh) } }).getContent();
  Logger.log(hasil);
  return hasil;
}

/** pemeriksaan bila data tidak masuk: jalankan dari editor lalu lihat Execution log */
function cekSpreadsheet() {
  const catat = function (t) { Logger.log(t); };
  try {
    const ss = buka_();
    catat('Spreadsheet  : ' + ss.getName());
    catat('Alamat       : ' + ss.getUrl());
    const tabs = ss.getSheets();
    catat('Tab          : ' + tabs.map(function (t) { return t.getName(); }).join(', '));
    const sel = tabs.reduce(function (n, t) { return n + t.getMaxRows() * t.getMaxColumns(); }, 0);
    catat('Jumlah sel   : ' + sel + ' dari batas 10.000.000');
    const sh = ss.getSheetByName(NAMA_SHEET);
    catat('Tab tujuan   : ' + (sh ? 'ada, baris terakhir ' + sh.getLastRow() : 'belum ada (dibuat saat data pertama masuk)'));
    const uji = langkah_('menulis sel uji', function () {
      const t = ss.insertSheet('_uji_terbaix_' + new Date().getTime());
      t.getRange(1, 1).setValue('uji');
      const v = t.getRange(1, 1).getValue();
      ss.deleteSheet(t);
      return v;
    });
    catat('Tulis & hapus: ' + (uji === 'uji' ? 'berhasil' : 'hasil tidak sesuai'));
  } catch (err) {
    catat('GAGAL: ' + ((err && err.message) || err));
  }
}

/* ---------- bantuan ---------- */

function balas_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function periksa_(d) {
  if (!d || typeof d !== 'object') return 'Data kosong.';
  if (typeof d.id !== 'string' || !d.id || d.id.length > PANJANG_MAKS.id) return 'ID tidak valid.';
  const luas = Number(d.luas_dicat_m2);
  if (!(luas > 0 && luas <= 1000000)) return 'Luas tidak valid.';
  const lapis = Number(d.jumlah_lapis);
  if (!(lapis >= 1 && lapis <= 10)) return 'Jumlah lapis tidak valid.';
  return '';
}

function terlaluBanyak_() {
  const cache = CacheService.getScriptCache();
  const key = 'menit:' + Math.floor(new Date().getTime() / 60000);
  const n = Number(cache.get(key) || 0) + 1;
  cache.put(key, String(n), 120);
  return n > BATAS_PER_MENIT;
}

function nilai_(kolom, d) {
  const kunci = kolom[0], jenis = kolom[2];
  // jam dinding WIB; Sheets membacanya sebagai tanggal-waktu (bisa diurutkan & difilter)
  if (jenis === 'waktu') return Utilities.formatDate(new Date(), ZONA_WAKTU, 'yyyy-MM-dd HH:mm:ss');
  const v = d[kunci];
  if (jenis === 'angka') {
    const n = Number(v);
    return isFinite(n) ? n : '';
  }
  if (v === undefined || v === null || v === '') return '';
  const teks = String(v).replace(/[\u0000-\u001f]/g, ' ').slice(0, PANJANG_MAKS[kunci] || 120);
  // tanda petik di depan: disimpan sebagai teks apa adanya (0812… tetap diawali 0, "=…" tidak jadi rumus)
  return "'" + teks;
}

function buka_() {
  const ss = ID_SPREADSHEET ? SpreadsheetApp.openById(ID_SPREADSHEET) : SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error('Skrip tidak terhubung ke spreadsheet. Buka Apps Script dari spreadsheet (Ekstensi > Apps Script) atau isi ID_SPREADSHEET.');
  }
  return ss;
}

function sheet_() {
  const ss = buka_();
  let sh = ss.getSheetByName(NAMA_SHEET);
  if (!sh) sh = ss.insertSheet(NAMA_SHEET);
  if (sh.getLastRow() === 0) {
    sh.appendRow(KOLOM.map(function (k) { return k[1]; }));
    // tampilan saja: bila gagal, data tetap tersimpan
    hias_(function () {
      sh.getRange(1, 1, 1, KOLOM.length).setFontWeight('bold').setBackground('#13185c').setFontColor('#ffffff');
    });
    hias_(function () { sh.setFrozenRows(1); });
    hias_(function () { sh.setColumnWidths(1, KOLOM.length, 140); });
  }
  return sh;
}

/**
 * Jalankan satu langkah; bila layanan Spreadsheet gagal sesaat, ulangi (maks. 3 kali).
 * Pesan error menyebut langkah yang gagal.
 */
function langkah_(nama, fn) {
  let terakhir = null;
  for (let i = 0; i < 3; i++) {
    try {
      return fn();
    } catch (err) {
      terakhir = err;
      Utilities.sleep(500 * (i + 1));
    }
  }
  throw new Error('Gagal ' + nama + ': ' + ((terakhir && terakhir.message) || terakhir));
}

/** tulis satu baris; sebelum mengulang, pastikan baris belum sempat tertulis (tidak dobel) */
function tulis_(sh, nilai, id) {
  let terakhir = null;
  for (let i = 0; i < 3; i++) {
    try {
      sh.appendRow(nilai);
      return;
    } catch (err) {
      terakhir = err;
      Utilities.sleep(500 * (i + 1));
      try {
        if (sudahAda_(sh, id)) return;
      } catch (_) { /* coba tulis lagi */ }
    }
  }
  throw new Error('Gagal menulis baris: ' + ((terakhir && terakhir.message) || terakhir));
}

/** langkah tampilan (warna, lebar kolom, format waktu): gagal tidak menghentikan penyimpanan */
function hias_(fn) {
  try {
    fn();
  } catch (err) {
    console.warn('Format dilewati: ' + ((err && err.message) || err));
  }
}

/** cek ID di 500 baris terakhir (kiriman ulang dari website setelah gangguan jaringan) */
function sudahAda_(sh, id) {
  const akhir = sh.getLastRow();
  if (akhir < 2) return false;
  const kol = KOLOM.length;
  const dari = Math.max(2, akhir - 499);
  const ids = sh.getRange(dari, kol, akhir - dari + 1, 1).getValues();
  for (let i = ids.length - 1; i >= 0; i--) {
    if (String(ids[i][0]).replace(/^'/, '') === id) return true;
  }
  return false;
}
