/* Angka dan teks dalam format Indonesia (koma desimal, titik ribuan) */

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const clone = (o) => JSON.parse(JSON.stringify(o));
export const cx = (...a) => a.filter(Boolean).join(' ');

const NFC = {};
const nf = (d) => NFC[d] || (NFC[d] = new Intl.NumberFormat('id-ID', { minimumFractionDigits: d, maximumFractionDigits: d }));
export const f1 = (v) => nf(1).format(v);
export const f0 = (v) => nf(0).format(v);
export const f2 = (v) => nf(2).format(v);
/** angka bulat tanpa desimal, selain itu satu desimal */
export const fs = (v) => (Math.abs(v - Math.round(v)) < 0.05 ? f0(v) : f1(v));

/** rentang "a – b", atau satu angka saja bila keduanya sama */
export const rg = (lo, hi, fmt = f1) => (fmt(lo) === fmt(hi) ? fmt(lo) : `${fmt(lo)} – ${fmt(hi)}`);

/** Baca angka ketikan pengguna: "12,5", "1.250", "12.5" */
export function num(s) {
  s = String(s == null ? '' : s).trim().replace(/\s/g, '');
  if (!s) return NaN;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const v = Number(s);
  return Number.isFinite(v) ? v : NaN;
}

/** Angka untuk ditampilkan kembali di kolom input */
export const inStr = (v) => (Number.isFinite(v) ? String(Math.round(v * 1000) / 1000).replace('.', ',') : '');

export const dateStr = (t) => new Date(t).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });

export const slug = (s) =>
  (s || 'proyek-cat').toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').slice(0, 40) || 'proyek-cat';

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
