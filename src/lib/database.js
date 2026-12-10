/**
 * Kirim isian + hasil "Hitung kebutuhan" ke database spreadsheet (Google Sheets).
 *
 * Website ini statis, jadi kunci rahasia (service account) TIDAK boleh ada di sini: semua kode di browser
 * bisa dibaca pengunjung. Data dikirim ke perantara yang menyimpan kunci itu sendiri:
 *  - Google Apps Script Web App (integrasi/google-apps-script/Code.gs), atau
 *  - fungsi server Anda (integrasi/serverless/, memakai service account dari variabel lingkungan).
 * Alamatnya diisi di CONFIG.database.url. Kosong = tidak ada data yang dikirim.
 *
 * - Tidak memperlambat kalkulator: dikirim di belakang layar.
 * - Gagal (offline, server sibuk): disimpan di antrean perangkat dan dicoba lagi nanti.
 * - Setiap kiriman punya `id`; perantara mengabaikan id yang sudah tersimpan, jadi tidak ada baris dobel.
 */
import { CONFIG } from '../config.js';
import { hasCut } from './calc.js';
import { store } from './storage.js';

const QUEUE_KEY = 'tbx-db-antrian';
const QUEUE_MAX = 30;
const r1 = (v) => Math.round(v * 10) / 10;
const r2 = (v) => Math.round(v * 100) / 100;

export const databaseOn = () => Boolean(String(CONFIG.database?.url || '').trim());

const newId = () =>
  (globalThis.crypto && crypto.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`);

/** satu baris spreadsheet; urutan & nama kolom sama dengan KOLOM di integrasi/ */
export function buildRecord(st, r) {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  return {
    id: newId(),
    waktu_klien: new Date().toISOString(),
    nama_proyek: st.nama.trim(),
    nomor_hp: st.hp.trim(),
    luas_dicat_m2: r2(r.area),
    asal_luas: st.src || 'Diisi langsung',
    luas_bidang_m2: r2(hasCut(st) ? st.kotor : r.area),
    pengurangan_m2: r2(hasCut(st) ? st.potong : 0),
    jenis_bidang: CONFIG.loss.bidang[st.bidang][0],
    metode_aplikasi: CONFIG.loss.metode[st.metode][0],
    jumlah_lapis: st.lapis,
    pengenceran_persen: st.encer,
    kebutuhan_min_kg: r1(r.totLo),
    kebutuhan_maks_kg: r1(r.totHi),
    jumlah_pail: r.n25,
    total_kemasan_kg: r.kg,
    sisa_kg: r1(Math.max(0, r.sisa)),
    halaman: typeof location !== 'undefined' ? location.origin + location.pathname : '',
    perangkat: /Mobi|Android|iPhone|iPad/i.test(ua) ? 'Ponsel/tablet' : 'Komputer',
    sumber: CONFIG.database.sumber || 'Website Terbaix'
  };
}

/** kiriman sama persis (tanpa id & waktu) tidak dikirim dua kali dalam satu kunjungan */
let lastSig = '';
const sigOf = (rec) => {
  const { id, waktu_klien, ...rest } = rec;
  return JSON.stringify(rest);
};

async function post(rec) {
  const url = String(CONFIG.database.url).trim();
  const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const t = ctl && setTimeout(() => ctl.abort(), 15000);
  try {
    // text/plain = "simple request": tanpa preflight CORS (cocok untuk Google Apps Script)
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(CONFIG.database.kunci ? { ...rec, kunci: CONFIG.database.kunci } : rec),
      keepalive: true,
      redirect: 'follow',
      signal: ctl ? ctl.signal : undefined
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const out = await res.json().catch(() => ({ ok: true }));
    if (out && out.ok === false) {
      if (out.retry) throw new Error(out.error || 'server sibuk'); // sementara: masuk antrean
      // ditolak karena isinya (mis. kunci salah): jangan diulang terus
      console.warn('[Terbaix] Spreadsheet menolak data:', out.error);
      return 'rejected';
    }
    return 'ok';
  } finally {
    if (t) clearTimeout(t);
  }
}

const readQueue = () => {
  const q = store.get(QUEUE_KEY);
  return Array.isArray(q) ? q : [];
};

let flushing = false;
/** kirim ulang antrean (saat halaman dibuka / setelah kiriman berhasil) */
export async function flushQueue() {
  if (!databaseOn() || flushing) return;
  const q = readQueue();
  if (!q.length) return;
  flushing = true;
  const left = [];
  try {
    for (let i = 0; i < q.length; i++) {
      try {
        await post(q[i]);
      } catch {
        left.push(...q.slice(i)); // masih gagal: berhenti, coba lagi lain kali
        break;
      }
    }
  } finally {
    store.set(QUEUE_KEY, left);
    flushing = false;
  }
}

/** dipanggil setiap "Hitung kebutuhan" berhasil */
export function submitCalc(st, r) {
  if (!databaseOn() || !r || !(r.area > 0)) return;
  const rec = buildRecord(st, r);
  const sig = sigOf(rec);
  if (sig === lastSig) return;
  lastSig = sig;
  post(rec)
    .then((s) => s === 'ok' && flushQueue())
    .catch((err) => {
      console.warn('[Terbaix] Data hitung belum terkirim, dicoba lagi nanti:', err && err.message);
      store.set(QUEUE_KEY, [...readQueue(), rec].slice(-QUEUE_MAX));
    });
}
