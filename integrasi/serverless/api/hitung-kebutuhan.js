/**
 * Opsi B: fungsi server (Vercel, Node.js 18+) yang menulis data "Hitung kebutuhan" ke Google Sheets
 * memakai service account. Tanpa dependensi tambahan.
 *
 * Pasang:
 *  1. Salin folder `api/` ini ke akar proyek (sejajar package.json). Vercel otomatis menjadikannya
 *     endpoint /api/hitung-kebutuhan.
 *  2. Bagikan spreadsheet ke email service account sebagai Editor
 *     (mis. sheet-reader@database-cat-terbaix.iam.gserviceaccount.com).
 *  3. Di Vercel > Project > Settings > Environment Variables, isi:
 *       GOOGLE_SERVICE_ACCOUNT_EMAIL  client_email dari file JSON service account
 *       GOOGLE_PRIVATE_KEY            private_key dari file JSON (boleh dengan \n apa adanya)
 *       SPREADSHEET_ID                ID di URL spreadsheet: docs.google.com/spreadsheets/d/<ID>/edit
 *       SHEET_NAME                    opsional, bawaan "Hitung Kebutuhan" (tab dibuat otomatis)
 *       DB_KUNCI                      opsional, sama dengan CONFIG.database.kunci
 *       ALLOWED_ORIGIN                opsional, mis. https://terbaix.co.id (bawaan: semua asal)
 *  4. Isi CONFIG.database.url = '/api/hitung-kebutuhan' (atau URL lengkapnya), build & deploy ulang.
 *
 * Kunci privat HANYA disimpan di variabel lingkungan server, jangan di kode website.
 */
import { createSign } from 'node:crypto';

const ZONA_WAKTU = 'Asia/Jakarta';
// [kunci data dari website, judul kolom, jenis] — sama dengan Code.gs (opsi A)
export const KOLOM = [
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
const SHEETS = 'https://sheets.googleapis.com/v4/spreadsheets';

const b64url = (buf) => Buffer.from(buf).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');

let token = { value: '', exp: 0 };
/** token akses OAuth2 dari service account (JWT bearer), disimpan sampai hampir kedaluwarsa */
export async function accessToken(env, fetchImpl = fetch) {
  const now = Math.floor(Date.now() / 1000);
  if (token.value && token.exp - 60 > now) return token.value;
  const head = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = b64url(
    JSON.stringify({
      iss: env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
      scope: 'https://www.googleapis.com/auth/spreadsheets',
      aud: 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600
    })
  );
  const key = String(env.GOOGLE_PRIVATE_KEY || '').replace(/\\n/g, '\n');
  const sig = b64url(createSign('RSA-SHA256').update(`${head}.${claim}`).sign(key));
  const res = await fetchImpl('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${head}.${claim}.${sig}` })
  });
  const out = await res.json();
  if (!res.ok) throw new Error(`token: ${out.error_description || out.error || res.status}`);
  token = { value: out.access_token, exp: now + (out.expires_in || 3600) };
  return token.value;
}

export function validate(d) {
  if (!d || typeof d !== 'object') return 'Data kosong.';
  if (typeof d.id !== 'string' || !d.id || d.id.length > PANJANG_MAKS.id) return 'ID tidak valid.';
  const luas = Number(d.luas_dicat_m2);
  if (!(luas > 0 && luas <= 1e6)) return 'Luas tidak valid.';
  const lapis = Number(d.jumlah_lapis);
  if (!(lapis >= 1 && lapis <= 10)) return 'Jumlah lapis tidak valid.';
  return '';
}

/**
 * satu baris nilai (valueInputOption=USER_ENTERED): waktu dibaca Sheets sebagai tanggal-waktu, teks diberi
 * tanda petik di depan sehingga disimpan apa adanya (0812… tetap diawali 0, "=…" tidak jadi rumus)
 */
export function toRow(d, now = new Date()) {
  return KOLOM.map(([k, , jenis]) => {
    if (jenis === 'waktu') {
      // "2026-12-10 11:52:03" (WIB)
      return new Intl.DateTimeFormat('sv-SE', { timeZone: ZONA_WAKTU, dateStyle: 'short', timeStyle: 'medium' }).format(now);
    }
    const v = d[k];
    if (jenis === 'angka') return Number.isFinite(Number(v)) && v !== '' && v !== null ? Number(v) : '';
    if (v === undefined || v === null || v === '') return '';
    return `'${String(v).replace(/[\u0000-\u001f]/g, ' ').slice(0, PANJANG_MAKS[k] || 120)}`;
  });
}

async function api(path, tok, init = {}, fetchImpl = fetch) {
  const res = await fetchImpl(`${SHEETS}/${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${tok}`, 'Content-Type': 'application/json', ...(init.headers || {}) }
  });
  const out = await res.json().catch(() => ({}));
  return { res, out };
}

/** tulis satu kiriman: buat tab + judul kolom bila belum ada, lewati ID yang sudah tersimpan */
export async function appendRecord(d, env, fetchImpl = fetch) {
  const tok = await accessToken(env, fetchImpl);
  const id = env.SPREADSHEET_ID;
  const name = env.SHEET_NAME || 'Hitung Kebutuhan';
  const q = (r) => encodeURIComponent(`'${name.replace(/'/g, "''")}'!${r}`);
  const lastCol = String.fromCharCode(64 + KOLOM.length); // T

  let { res, out } = await api(`${id}/values/${q(`${lastCol}:${lastCol}`)}`, tok, {}, fetchImpl);
  if (res.status === 400) {
    // tab belum ada
    const add = await api(`${id}:batchUpdate`, tok, { method: 'POST', body: JSON.stringify({ requests: [{ addSheet: { properties: { title: name } } }] }) }, fetchImpl);
    if (!add.res.ok) throw new Error(`addSheet: ${add.out.error?.message || add.res.status}`);
    out = { values: [] };
  } else if (!res.ok) {
    throw new Error(`baca: ${out.error?.message || res.status}`);
  }
  const ids = (out.values || []).map((r) => r[0]);
  if (ids.slice(-500).includes(d.id)) return { ok: true, dobel: true };
  if (!ids.length) {
    const head = await api(`${id}/values/${q('A1')}?valueInputOption=RAW`, tok, { method: 'PUT', body: JSON.stringify({ values: [KOLOM.map((k) => k[1])] }) }, fetchImpl);
    if (!head.res.ok) throw new Error(`judul: ${head.out.error?.message || head.res.status}`);
  }
  const app = await api(
    `${id}/values/${q('A1')}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    tok,
    { method: 'POST', body: JSON.stringify({ values: [toRow(d)] }) },
    fetchImpl
  );
  if (!app.res.ok) throw new Error(`tulis: ${app.out.error?.message || app.res.status}`);
  return { ok: true };
}

/** handler Vercel (Node.js) */
export default async function handler(req, res) {
  const env = process.env;
  res.setHeader('Access-Control-Allow-Origin', env.ALLOWED_ORIGIN || '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method === 'GET') return res.status(200).json({ ok: true, pesan: 'Endpoint database Terbaix aktif. Kirim data dengan POST.' });
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Gunakan POST.' });
  try {
    const raw = typeof req.body === 'string' ? req.body : req.body ? JSON.stringify(req.body) : '';
    if (raw.length > 8000) return res.status(413).json({ ok: false, error: 'Data terlalu besar.' });
    const d = JSON.parse(raw || '{}');
    if (env.DB_KUNCI && d.kunci !== env.DB_KUNCI) return res.status(200).json({ ok: false, error: 'Kunci tidak cocok.' });
    const bad = validate(d);
    if (bad) return res.status(200).json({ ok: false, error: bad });
    const out = await appendRecord(d, env);
    return res.status(200).json(out);
  } catch (err) {
    console.error('[hitung-kebutuhan]', err);
    return res.status(200).json({ ok: false, retry: true, error: 'Gagal menyimpan, coba lagi nanti.' });
  }
}
