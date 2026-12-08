/* =====================================================================
   RUMUS KEBUTUHAN CAT (sama dengan lembar Excel Terbaix)
   Teoritis per lapis = luas ÷ daya sebar
   Praktis per lapis  = teoritis + (loss factor × teoritis)
   Total              = praktis × jumlah lapis
   Kemasan dihitung dari angka tertinggi (daya sebar 11 m²/kg).
   ===================================================================== */
import { CONFIG } from '../config.js';
import { clamp, clone, dateStr, f0, f1, fs } from './format.js';

/** Bentuk bidang pada popup "hitung luas" */
export const AREA = {
  rect: {
    t: 'Persegi panjang',
    f: [['p', 'Panjang'], ['l', 'Lebar']],
    a: (v) => v.p * v.l,
    d: (v) => `persegi panjang ${fs(v.p)} × ${fs(v.l)} m`,
    eq: (v) => `${fs(v.p)} × ${fs(v.l)}`
  },
  circle: {
    t: 'Lingkaran',
    f: [['d', 'Diameter']],
    a: (v) => Math.PI * (v.d / 2) ** 2,
    d: (v) => `lingkaran Ø ${fs(v.d)} m`,
    eq: (v) => `π × (${fs(v.d)} ÷ 2)²`
  },
  square: {
    t: 'Persegi',
    f: [['s', 'Panjang sisi']],
    a: (v) => v.s * v.s,
    d: (v) => `persegi ${fs(v.s)} × ${fs(v.s)} m`,
    eq: (v) => `${fs(v.s)} × ${fs(v.s)}`
  }
};

/** Isian awal formulir */
export const DEF = {
  luas: 120, src: '', bidang: 'vertikal', metode: 'roll', lapis: 2, encer: 0, nama: '', format: 'pdf',
  pick: 'best', shape: '', shapes: { rect: { p: 0, l: 0 }, circle: { d: 0 }, square: { s: 0 } }
};

/** Gabungkan data tersimpan dengan isian awal, buang nilai yang tidak sah */
export function merge(base, src) {
  const out = clone(base);
  if (!src || typeof src !== 'object') return out;
  for (const k of Object.keys(base)) {
    if (!(k in src)) continue;
    if (k === 'shapes') {
      for (const sk of Object.keys(base.shapes)) {
        for (const f of Object.keys(base.shapes[sk])) {
          const v = Number(src.shapes && src.shapes[sk] && src.shapes[sk][f]);
          if (Number.isFinite(v) && v > 0) out.shapes[sk][f] = v;
        }
      }
    } else if (typeof base[k] === typeof src[k]) out[k] = src[k];
  }
  if (!CONFIG.loss.bidang[out.bidang]) out.bidang = DEF.bidang;
  if (!CONFIG.loss.metode[out.metode]) out.metode = DEF.metode;
  if (!AREA[out.shape]) out.shape = '';
  if (!['best', 'pail', 'galon'].includes(out.pick)) out.pick = 'best';
  if (!['pdf', 'png', 'txt'].includes(out.format)) out.format = DEF.format;
  out.lapis = clamp(Math.round(out.lapis) || 2, 1, 3);
  out.encer = clamp(Math.round(out.encer) || 0, 0, CONFIG.pengenceranMaks);
  if (!(Number.isFinite(out.luas) && out.luas >= 0)) out.luas = DEF.luas;
  out.src = String(out.src || '').slice(0, 80);
  out.nama = String(out.nama || '').slice(0, 60);
  return out;
}

/** Luas bentuk yang sedang dipilih di popup, atau null bila ukurannya belum lengkap */
export function areaOf(st, k = st.shape) {
  const s = AREA[k];
  if (!s) return null;
  const v = st.shapes[k];
  return s.f.every(([f]) => v[f] > 0) ? s.a(v) : null;
}

/** Kombinasi kemasan dengan sisa cat paling sedikit, lalu jumlah ember paling sedikit */
export function bestPacks(need) {
  const [big, small] = CONFIG.kemasan;
  if (!(need > 0)) return { n25: 0, n5: 0, kg: 0 };
  let best = null;
  for (let a = 0; a <= Math.ceil(need / big); a++) {
    const b = Math.max(0, Math.ceil((need - a * big) / small - 1e-9));
    const kg = a * big + b * small, n = a + b;
    if (!best || kg < best.kg - 1e-9 || (Math.abs(kg - best.kg) < 1e-9 && n < best.n)) best = { n25: a, n5: b, kg, n };
  }
  return { n25: best.n25, n5: best.n5, kg: best.kg };
}

/**
 * Pilihan kemasan: rekomendasi (sisa paling sedikit), lalu hanya pail atau hanya galon
 * bila sisanya masih wajar (maks. 30% kebutuhan atau 5 kg) dan tidak lebih dari 20 kemasan.
 */
export function packOptions(need) {
  if (!(need > 0)) return [];
  const [big, small] = CONFIG.kemasan;
  const mk = (key, n25, n5) => ({ key, n25, n5, kg: n25 * big + n5 * small, sisa: n25 * big + n5 * small - need });
  const b = bestPacks(need);
  const list = [mk('best', b.n25, b.n5)];
  const pail = mk('pail', Math.ceil(need / big - 1e-9), 0);
  const galon = mk('galon', 0, Math.ceil(need / small - 1e-9));
  const limit = Math.max(5, need * 0.3);
  for (const o of [pail, galon]) {
    const dup = list.some((x) => x.n25 === o.n25 && x.n5 === o.n5);
    if (!dup && o.sisa <= limit + 1e-9 && o.n25 + o.n5 <= 20) list.push(o);
  }
  return list;
}

/** Hitung seluruh kebutuhan dari isian formulir */
export function compute(s) {
  const area = Number.isFinite(s.luas) && s.luas > 0 ? s.luas : 0;
  const d = s.encer / 100;
  const lfM = CONFIG.loss.metode[s.metode][1], lfB = CONFIG.loss.bidang[s.bidang][1];
  const lf = (lfM + lfB) / 100;
  const [dsMin, dsMax] = CONFIG.dayaSebar;
  const dsLo = dsMin * (1 + d), dsHi = dsMax * (1 + d);
  const theoLo = area / dsHi, theoHi = area / dsLo;               // kg per lapis
  const pracLo = theoLo * (1 + lf), pracHi = theoHi * (1 + lf);   // kg per lapis
  const totLo = pracLo * s.lapis, totHi = pracHi * s.lapis;
  const opts = packOptions(totHi);
  const sel = opts.find((o) => o.key === s.pick) || opts[0] || { key: 'best', n25: 0, n5: 0, kg: 0, sisa: 0 };
  return { area, d, lf, lfM, lfB, dsLo, dsHi, theoLo, theoHi, pracLo, pracHi, totLo, totHi, opts, sel, n25: sel.n25, n5: sel.n5, kg: sel.kg, sisa: sel.sisa };
}

/* ---------- teks ---------- */
const [PAIL, GALON] = CONFIG.namaKemasan;
const [KG_PAIL, KG_GALON] = CONFIG.kemasan;

/** "1 pail 25 kg + 3 galon 5 kg" */
export const packWords = (r) =>
  [r.n25 ? `${r.n25} ${PAIL} ${KG_PAIL} kg` : '', r.n5 ? `${r.n5} ${GALON} ${KG_GALON} kg` : ''].filter(Boolean).join(' + ') || '–';

export const altText = (r) => r.opts.filter((o) => o !== r.sel).map((o) => `${packWords(o)} (${f0(o.kg)} kg)`).join(' atau ');

export const lossText = (st, r) =>
  `${Math.round(r.lf * 100)}% (${CONFIG.loss.metode[st.metode][0].toLowerCase()} + ${st.bidang === 'vertikal' ? 'dinding' : st.bidang})`;

/**
 * Langkah "Lihat cara menghitung". Setiap langkah berupa daftar potongan:
 * string biasa, atau { b: '...' } untuk teks tebal.
 */
export function howSteps(r, s) {
  const L = [['Luas dicat = ', { b: `${fs(r.area)} m²` }]];
  if (r.d > 0) L.push([`Daya sebar dengan pengenceran ${s.encer}% = ${f1(r.dsLo)} – ${f1(r.dsHi)} m²/kg per lapis`]);
  L.push([`Teoritis per lapis = ${fs(r.area)} ÷ ${fs(r.dsHi)}…${fs(r.dsLo)} = `, { b: `${f1(r.theoLo)} – ${f1(r.theoHi)} kg` }]);
  L.push([`Praktis per lapis = teoritis + ${Math.round(r.lf * 100)}% loss factor = `, { b: `${f1(r.pracLo)} – ${f1(r.pracHi)} kg` }]);
  L.push([`${s.lapis} lapis = `, { b: `${f1(r.totLo)} – ${f1(r.totHi)} kg` }]);
  L.push([`Kemasan dihitung dari angka tertinggi (${f1(r.totHi)} kg). Rekomendasi dengan sisa cat paling sedikit: `, { b: `${packWords(r.opts[0])} = ${f0(r.opts[0].kg)} kg` }]);
  if (r.opts.length > 1) {
    const alt = ['Pilihan lain: '];
    r.opts.slice(1).forEach((o, i) => { if (i) alt.push(' atau '); alt.push({ b: `${packWords(o)} = ${f0(o.kg)} kg` }); });
    L.push(alt);
  }
  return L;
}

/** Ringkasan teks untuk disalin atau dikirim lewat WhatsApp */
export function textSummary(r, st, name) {
  const L = ['Ringkasan kebutuhan cat Terbaix Hyper White'];
  if (name) L.push(`Proyek: ${name}`);
  L.push(`Tanggal: ${dateStr(Date.now())}`);
  L.push(`Luas dicat: ${fs(r.area)} m²${st.src ? ` (${st.src})` : ''}`);
  L.push(`${CONFIG.loss.bidang[st.bidang][0]}, ${CONFIG.loss.metode[st.metode][0].toLowerCase()}, ${st.lapis} lapis, pengenceran ${st.encer}%`);
  L.push(`Kebutuhan cat: ${f1(r.totLo)} – ${f1(r.totHi)} kg`);
  L.push(`Kemasan dipilih: ${packWords(r)} (${f0(r.kg)} kg, sisa ± ${f1(Math.max(0, r.sisa))} kg)`);
  if (r.opts.length > 1) L.push(`Pilihan lain: ${altText(r)}`);
  L.push(`Daya sebar teoritis ${CONFIG.dayaSebar[0]}–${CONFIG.dayaSebar[1]} m²/kg per lapis. Hasil bersifat estimasi.`);
  return L.join('\n');
}

export const waLink = (r, st) =>
  `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(textSummary(r, st, st.nama.trim()))}`;
