/* =====================================================================
   RUMUS KEBUTUHAN CAT (sama dengan lembar Excel Terbaix)
   Teoritis per lapis = luas ÷ daya sebar
   Praktis per lapis  = teoritis + (loss factor × teoritis)
   Total              = praktis × jumlah lapis
   Kemasan dihitung dari angka tertinggi (daya sebar 11 m²/kg) dan
   selalu dibulatkan ke atas dalam pail 25 kg.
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

/**
 * Bagian yang tidak dicat (pengurangan luas) beserta ukuran umum sebagai isian awal (meter).
 * `pos` menentukan letak gambar di dinding: bawah (pintu), tengah (jendela), atas (roster/ventilasi).
 */
export const CUT_TYPES = {
  // ukuran bawaan (m): pintu 2,1 × 0,9, pintu ganda 2,1 × 1,8, jendela 0,8 × 1,2, roster 0,2 × 0,2 (tinggi × lebar)
  jendela: { t: 'Jendela', w: 1.2, h: 0.8, pos: 'mid' },
  pintu: { t: 'Pintu', w: 0.9, h: 2.1, pos: 'floor' },
  pintuGanda: { t: 'Pintu ganda', w: 1.8, h: 2.1, pos: 'floor' },
  ventilasi: { t: 'Roster', w: 0.2, h: 0.2, pos: 'top' },
  lainnya: { t: 'Lainnya', w: 1, h: 1, pos: 'mid' }
};
export const CUT_MAX = 20;

let cutSeq = 0;
export const newCut = (k, n = 1) => ({
  id: `c${Date.now().toString(36)}${(cutSeq++).toString(36)}`,
  k,
  n,
  w: CUT_TYPES[k].w,
  h: CUT_TYPES[k].h,
  name: ''
});
/** isi awal saat "Hitung detail pengurangan" pertama kali dinyalakan */
export const defaultCuts = () => [newCut('jendela'), newCut('pintu')];

/* =====================================================================
   BEBERAPA BIDANG
   Satu proyek bisa berisi beberapa bidang (mis. dinding + plafon). Nama proyek, nomor HP
   dan format simpan dipakai bersama; luas & kondisi permukaan diisi per bidang.
   Isian lengkap: { nama, hp, format, active, list: [bidang, ...] }
   ===================================================================== */
export const BIDANG_MAX = 10;
/** isian yang dipakai bersama oleh semua bidang */
export const SHARED_KEYS = ['nama', 'hp', 'format'];

/** Isian awal satu bidang */
export const DEF_B = {
  luas: 0, src: '', kotor: 0, potong: 0,
  bidang: 'vertikal', metode: 'roll', lapis: 2, encer: 0,
  shape: '', shapes: { rect: { p: 0, l: 0 }, circle: { d: 0 }, square: { s: 0 } },
  cutOn: false, cuts: []
};

let bSeq = 0;
const newBidangId = () => `b${Date.now().toString(36)}${(bSeq++).toString(36)}`;

/** Isian awal formulir (satu bidang) */
export const DEF = { nama: '', hp: '', format: 'pdf', active: 0, list: [{ id: 'b0', ...DEF_B }] };
export const freshState = (format = DEF.format) => ({ ...clone(DEF), format, list: [{ ...clone(DEF_B), id: newBidangId() }] });

/**
 * Bidang baru: metode, lapis dan pengenceran disalin dari bidang `from`; jenis bidang memakai jenis
 * yang belum dipakai (dinding -> plafon -> horizontal) agar langsung cocok untuk kasus umum.
 */
export function newBidang(from, list = []) {
  const used = new Set(list.map((b) => b.bidang));
  const next = Object.keys(CONFIG.loss.bidang).find((k) => !used.has(k)) || (from ? from.bidang : DEF_B.bidang);
  return {
    ...clone(DEF_B),
    id: newBidangId(),
    bidang: next,
    ...(from ? { metode: from.metode, lapis: from.lapis, encer: from.encer } : {})
  };
}

const posNum = (v) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : 0);

/** Satu bidang dari data tersimpan, buang nilai yang tidak sah */
export function mergeBidang(src, i = 0) {
  const out = clone(DEF_B);
  out.id = src && typeof src.id === 'string' && src.id ? src.id.slice(0, 24) : `b${i}`;
  if (!src || typeof src !== 'object') return out;
  for (const k of Object.keys(DEF_B)) {
    if (!(k in src)) continue;
    if (k === 'shapes') {
      for (const sk of Object.keys(DEF_B.shapes)) {
        for (const f of Object.keys(DEF_B.shapes[sk])) {
          const v = Number(src.shapes && src.shapes[sk] && src.shapes[sk][f]);
          if (Number.isFinite(v) && v > 0) out.shapes[sk][f] = v;
        }
      }
    } else if (k === 'cuts') {
      out.cuts = (Array.isArray(src.cuts) ? src.cuts : [])
        .filter((c) => c && typeof c === 'object' && CUT_TYPES[c.k])
        .slice(0, CUT_MAX)
        .map((c, j) => ({
          id: typeof c.id === 'string' && c.id ? c.id.slice(0, 24) : `c${j}`,
          k: c.k,
          n: clamp(Math.round(Number(c.n)) || 1, 1, 99),
          w: posNum(c.w),
          h: posNum(c.h),
          name: String(c.name || '').slice(0, 40)
        }));
    } else if (typeof DEF_B[k] === typeof src[k]) out[k] = src[k];
  }
  if (!CONFIG.loss.bidang[out.bidang]) out.bidang = DEF_B.bidang;
  if (!CONFIG.loss.metode[out.metode]) out.metode = DEF_B.metode;
  if (!AREA[out.shape]) out.shape = '';
  out.lapis = clamp(Math.round(out.lapis) || 2, 1, CONFIG.lapisMaks);
  out.encer = clamp(Math.round(out.encer) || 0, 0, CONFIG.pengenceranMaks);
  if (!(Number.isFinite(out.luas) && out.luas >= 0)) out.luas = DEF_B.luas;
  out.src = String(out.src || '').slice(0, 160);
  out.kotor = posNum(out.kotor);
  out.potong = posNum(out.potong);
  if (!(out.kotor > out.potong)) out.kotor = out.potong = 0;
  return out;
}

/**
 * Isian lengkap dari data tersimpan (draf atau riwayat). Data lama (satu bidang, tanpa `list`)
 * otomatis menjadi proyek dengan satu bidang.
 */
export function loadState(src) {
  const out = clone(DEF);
  if (!src || typeof src !== 'object') return out;
  const raw = Array.isArray(src.list) && src.list.length ? src.list.slice(0, BIDANG_MAX) : [src];
  const seen = new Set();
  out.list = raw.map((b, i) => {
    const m = mergeBidang(b, i);
    if (seen.has(m.id)) m.id = `${m.id}x${i}`;
    seen.add(m.id);
    return m;
  });
  out.nama = String(src.nama || '').slice(0, 60);
  out.hp = String(src.hp || '').slice(0, 20);
  out.format = ['pdf', 'png', 'txt'].includes(src.format) ? src.format : DEF.format;
  out.active = clamp(Math.round(Number(src.active)) || 0, 0, out.list.length - 1);
  return out;
}

/** Isian bidang aktif + isian bersama: yang dibaca formulir dan popup luas */
export const viewOf = (S) => ({ ...S.list[S.active], nama: S.nama, hp: S.hp, format: S.format });

/** Terapkan perubahan dari formulir: isian bersama ke akar, sisanya ke bidang aktif */
export function applyPatch(S, p) {
  const root = {}, own = {};
  for (const [k, v] of Object.entries(p || {})) {
    if (k === 'id') continue;
    (SHARED_KEYS.includes(k) ? root : own)[k] = v;
  }
  if (!Object.keys(own).length) return Object.keys(root).length ? { ...S, ...root } : S;
  return { ...S, ...root, list: S.list.map((b, i) => (i === S.active ? { ...b, ...own } : b)) };
}

/** Nama jenis bidang: "Dinding (vertikal)" / pendek: "Dinding" */
export const bidangName = (b) => CONFIG.loss.bidang[b.bidang][0];
export const bidangShort = (b) => bidangName(b).replace(/\s*\(.*\)$/, '');
/** warna penanda tiap bidang (kartu ringkasan & laporan PDF/PNG) */
export const BIDANG_COLORS = ['#4f6bff', '#e0a82e', '#0ea5e9', '#8b5cf6', '#14b8a6', '#f97316', '#ec4899', '#6366f1', '#22c55e', '#64748b'];

/** Luas bentuk yang sedang dipilih di popup, atau null bila ukurannya belum lengkap */
export function areaOf(st, k = st.shape) {
  const s = AREA[k];
  if (!s) return null;
  const v = st.shapes[k];
  return s.f.every(([f]) => v[f] > 0) ? s.a(v) : null;
}

/* ---------- pengurangan luas (jendela, pintu, dll.) ---------- */
export const cutName = (c) => (c.k === 'lainnya' && c.name.trim() ? c.name.trim() : CUT_TYPES[c.k].t);
/** luas satu baris pengurangan (jumlah × lebar × tinggi), 0 bila ukurannya belum lengkap */
export const cutArea = (c) => (c.n >= 1 && c.w > 0 && c.h > 0 ? c.n * c.w * c.h : 0);
export const cutsTotal = (st) => (st.cutOn ? st.cuts.reduce((a, c) => a + cutArea(c), 0) : 0);

/** "2 jendela, 1 pintu" (bagian dengan nama sama dijumlahkan) */
export function cutWords(cuts, max = 4) {
  const m = new Map();
  for (const c of cuts) {
    if (!cutArea(c)) continue;
    const key = cutName(c).toLowerCase();
    m.set(key, (m.get(key) || 0) + c.n);
  }
  const parts = [...m].map(([k, n]) => `${n} ${k}`);
  return parts.length > max ? `${parts.slice(0, max).join(', ')}, +${parts.length - max} bagian lain` : parts.join(', ');
}

/** Ringkasan popup: luas bidang, total pengurangan dan luas bersih yang dicat */
export function areaInfo(st) {
  const gross = areaOf(st);
  const cut = cutsTotal(st);
  const net = gross == null ? null : gross - cut;
  return { gross, cut, net, over: gross != null && cut > 0 && net <= 0, ok: gross != null && net > 0 };
}

/** Kemasan: selalu pail 25 kg, dibulatkan ke atas */
export function packOf(need) {
  const [pail] = CONFIG.kemasan;
  const n25 = need > 0 ? Math.ceil(need / pail - 1e-9) : 0;
  return { n25, kg: n25 * pail, sisa: n25 * pail - need };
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
  const pk = packOf(totHi);
  return { area, d, lf, lfM, lfB, dsLo, dsHi, theoLo, theoHi, pracLo, pracHi, totLo, totHi, n25: pk.n25, kg: pk.kg, sisa: pk.sisa };
}

/**
 * Hitung semua bidang. Kebutuhan dijumlahkan, lalu kemasan dibulatkan ke atas SEKALI dari total
 * (bukan per bidang), jadi pail yang dibeli tidak berlebih. `items` = hasil per bidang.
 * Untuk satu bidang, angkanya sama persis dengan compute().
 */
export function computeAll(S) {
  const items = S.list.map(compute);
  const sum = (k) => items.reduce((a, r) => a + r[k], 0);
  const totHi = sum('totHi');
  const pk = packOf(totHi);
  return { area: sum('area'), totLo: sum('totLo'), totHi, n25: pk.n25, kg: pk.kg, sisa: pk.sisa, items, multi: items.length > 1 };
}

/* ---------- teks ---------- */
const [PAIL] = CONFIG.namaKemasan;
const [KG_PAIL] = CONFIG.kemasan;

/** "2 pail 25 kg" */
export const packWords = (r) => (r.n25 ? `${r.n25} ${PAIL} ${KG_PAIL} kg` : '–');

/** loss factor satu bidang: "25% (roll + dinding)" */
export const lossText = (b, r) =>
  `${Math.round(r.lf * 100)}% (${CONFIG.loss.metode[b.metode][0].toLowerCase()} + ${b.bidang === 'vertikal' ? 'dinding' : b.bidang})`;

/** isian yang memengaruhi hasil hitung (nama & nomor HP tidak), untuk semua bidang */
export const calcKey = (S) => JSON.stringify(S.list.map((b) => [b.luas, b.bidang, b.metode, b.lapis, b.encer]));

/** "12 m² − 4 m² = 8 m²" bila luas bidang berasal dari popup dengan pengurangan */
export const hasCut = (b) => b.kotor > 0 && b.potong > 0;

/** "Roll, 2 lapis, pengenceran 0%" */
const condText = (b) => `${CONFIG.loss.metode[b.metode][0]}, ${b.lapis} lapis, pengenceran ${b.encer}%`;

/**
 * Langkah "Lihat cara menghitung". Setiap langkah berupa daftar potongan:
 * string biasa, atau { b: '...' } untuk teks tebal.
 */
export function howSteps(R, S) {
  if (S.list.length > 1) {
    const L = S.list.map((b, i) => {
      const r = R.items[i];
      return [
        `Bidang ${i + 1} · ${bidangName(b)}: ${fs(r.area)} m² ÷ ${fs(r.dsHi)}…${fs(r.dsLo)} m²/kg + ${Math.round(r.lf * 100)}% loss × ${b.lapis} lapis = `,
        { b: `${f1(r.totLo)} – ${f1(r.totHi)} kg` }
      ];
    });
    L.push([`Total ${S.list.length} bidang (${fs(R.area)} m²) = `, { b: `${f1(R.totLo)} – ${f1(R.totHi)} kg` }]);
    L.push([`Kemasan dihitung dari total tertinggi (${f1(R.totHi)} kg) dan dibulatkan ke atas: `, { b: `${packWords(R)} = ${f0(R.kg)} kg` }]);
    return L;
  }
  const s = S.list[0], r = R.items[0];
  const L = [
    hasCut(s)
      ? [`Luas dicat = luas bidang ${fs(s.kotor)} m² − bagian tidak dicat ${fs(s.potong)} m² = `, { b: `${fs(r.area)} m²` }]
      : ['Luas dicat = ', { b: `${fs(r.area)} m²` }]
  ];
  if (r.d > 0) L.push([`Daya sebar dengan pengenceran ${s.encer}% = ${f1(r.dsLo)} – ${f1(r.dsHi)} m²/kg per lapis`]);
  L.push([`Teoritis per lapis = ${fs(r.area)} ÷ ${fs(r.dsHi)}…${fs(r.dsLo)} = `, { b: `${f1(r.theoLo)} – ${f1(r.theoHi)} kg` }]);
  L.push([`Praktis per lapis = teoritis + ${Math.round(r.lf * 100)}% loss factor = `, { b: `${f1(r.pracLo)} – ${f1(r.pracHi)} kg` }]);
  L.push([`${s.lapis} lapis = `, { b: `${f1(r.totLo)} – ${f1(r.totHi)} kg` }]);
  L.push([`Kemasan dihitung dari angka tertinggi (${f1(r.totHi)} kg) dan dibulatkan ke atas: `, { b: `${packWords(R)} = ${f0(R.kg)} kg` }]);
  return L;
}

/** Ringkasan teks untuk disalin atau dikirim lewat WhatsApp */
export function textSummary(R, S) {
  const name = S.nama.trim(), hp = S.hp.trim();
  const L = ['Ringkasan Kebutuhan Cat Interior – Terbaix Hyper White'];
  if (name) L.push(`Proyek: ${name}`);
  if (hp) L.push(`No. HP: ${hp}`);
  L.push(`Tanggal: ${dateStr(Date.now())}`);
  if (S.list.length > 1) {
    L.push(`Total luas dicat: ${fs(R.area)} m² (${S.list.length} bidang)`);
    S.list.forEach((b, i) => {
      const r = R.items[i];
      L.push('');
      L.push(`Bidang ${i + 1} – ${bidangName(b)}: ${fs(r.area)} m²${b.src ? ` (${b.src})` : ''}`);
      if (hasCut(b)) L.push(`  Luas bidang ${fs(b.kotor)} m², dikurangi bagian tidak dicat ${fs(b.potong)} m²`);
      L.push(`  ${condText(b)}`);
      L.push(`  Kebutuhan: ${f1(r.totLo)} – ${f1(r.totHi)} kg`);
    });
    L.push('');
  } else {
    const s = S.list[0];
    L.push(`Luas dicat: ${fs(R.area)} m²${s.src ? ` (${s.src})` : ''}`);
    if (hasCut(s)) L.push(`Luas bidang ${fs(s.kotor)} m², dikurangi bagian tidak dicat ${fs(s.potong)} m²`);
    L.push(`${bidangName(s)}, ${CONFIG.loss.metode[s.metode][0].toLowerCase()}, ${s.lapis} lapis, pengenceran ${s.encer}%`);
  }
  L.push(`Kebutuhan cat${S.list.length > 1 ? ' (total)' : ''}: ${f1(R.totLo)} – ${f1(R.totHi)} kg`);
  L.push(`Kemasan: ${packWords(R)} (${f0(R.kg)} kg, sisa ± ${f1(Math.max(0, R.sisa))} kg)`);
  L.push(`Daya sebar teoritis ${CONFIG.dayaSebar[0]}–${CONFIG.dayaSebar[1]} m²/kg per lapis. Hasil bersifat estimasi.`);
  return L.join('\n');
}

export const waLink = (R, S) =>
  `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(textSummary(R, S))}`;

/** Pesan pesanan untuk WhatsApp toko (tombol setelah "Hitung kebutuhan") */
export function orderText(R, S) {
  const L = ['Halo Terbaix, saya ingin memesan cat Terbaix Hyper White.', `Kebutuhan: ${packWords(R)} (${f0(R.kg)} kg)`];
  if (S.list.length > 1) {
    L.push(`Luas dicat: ${fs(R.area)} m² (${S.list.length} bidang)`);
    S.list.forEach((b, i) => L.push(`- Bidang ${i + 1} ${bidangShort(b)}: ${fs(R.items[i].area)} m², ${b.lapis} lapis`));
  } else L.push(`Luas dicat: ${fs(R.area)} m², ${S.list[0].lapis} lapis`);
  if (S.nama.trim()) L.push(`Proyek: ${S.nama.trim()}`);
  if (S.hp.trim()) L.push(`No. HP: ${S.hp.trim()}`);
  return L.join('\n');
}

/** Tautan WhatsApp toko: nomor -> wa.me (dengan pesan bila ada), tautan lengkap dipakai apa adanya, kosong -> null */
export function waTo(value, text = '') {
  const v = String(value || '').trim();
  if (!v) return null;
  if (/^https?:\/\//i.test(v)) return v;
  const digits = v.replace(/\D/g, '').replace(/^0/, '62');
  if (!digits) return null;
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
}

/** Tautan WhatsApp toko berisi pesan pesanan dari hasil hitung (tanpa hasil: tanpa pesan) */
export const storeWaLink = (value, R, S) => waTo(value, R ? orderText(R, S) : '');

/* ---------- nomor HP ---------- */
/** Kosong boleh (opsional). Bila diisi: angka, spasi, +, -, titik atau kurung, 9–15 digit. */
export function phoneError(v) {
  const s = String(v || '').trim();
  if (!s) return '';
  if (!/^[+\d][\d\s().-]*$/.test(s)) return 'Gunakan angka saja, misalnya 0812 3456 7890.';
  const digits = s.replace(/\D/g, '').length;
  if (digits < 9) return 'Nomor HP terlalu pendek.';
  if (digits > 15) return 'Nomor HP terlalu panjang.';
  return '';
}
