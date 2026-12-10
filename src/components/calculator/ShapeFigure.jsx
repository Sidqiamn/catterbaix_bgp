import { CUT_TYPES } from '../../lib/calc.js';
import { clamp, fs } from '../../lib/format.js';

/* Gambar bentuk bidang di popup, dengan ukuran yang sedang diisi */
const ACCENT = '#2b44dc';
const FILL = 'rgba(43,68,220,.13)';
const MUTED = '#575f88';
const textStyle = {
  fill: '#0f1442',
  font: '650 16px "Plus Jakarta Sans", system-ui, sans-serif',
  paintOrder: 'stroke',
  stroke: '#f5f7fd',
  strokeWidth: 4,
  strokeLinejoin: 'round'
};
const n = (z) => Number(z.toFixed(1));
const MAX_DRAWN = 14;

/**
 * Bagian yang tidak dicat digambar sebagai lubang di bidang: pintu menempel di lantai,
 * jendela setinggi ambang 0,9 m, roster di dekat atas. Lebar disusun merata dari kiri ke kanan;
 * bila terlalu banyak, lebarnya diperkecil agar tetap muat (gambar hanya ilustrasi).
 */
function Openings({ x, y, w, h, P, L, cuts }) {
  const items = [];
  for (const c of cuts) {
    if (!(c.n >= 1 && c.w > 0 && c.h > 0)) continue;
    for (let i = 0; i < c.n && items.length < MAX_DRAWN; i++) items.push(c);
  }
  if (!items.length || !(P > 0 && L > 0)) return null;
  const sx = w / P, sy = h / L;
  const sum = items.reduce((a, c) => a + c.w, 0);
  const minGap = P * 0.035;
  const k = Math.min(1, (P - minGap * (items.length + 1)) / sum);
  const gap = (P - sum * k) / (items.length + 1);
  let at = gap;
  return (
    <g>
      {items.map((c, i) => {
        const iw = c.w * k;
        const ih = Math.min(c.h, L * 0.92);
        const pos = CUT_TYPES[c.k].pos;
        const bottom = pos === 'floor' ? 0 : pos === 'top' ? Math.max(0, L - ih - L * 0.06) : clamp(0.9, 0, Math.max(0, L - ih - L * 0.06));
        const rx = x + at * sx, ry = y + (L - bottom - ih) * sy, rw = Math.max(3, iw * sx), rh = Math.max(3, ih * sy);
        at += iw + gap;
        const door = pos === 'floor';
        return (
          <g key={i}>
            <rect x={n(rx)} y={n(ry)} width={n(rw)} height={n(rh)} rx="1.5" fill="#fff" stroke={ACCENT} strokeWidth="1.6" strokeDasharray={c.k === 'lainnya' ? '4 3' : undefined} />
            {c.k === 'jendela' && rw > 10 && rh > 10 && (
              <path d={`M${n(rx + rw / 2)} ${n(ry)}v${n(rh)}M${n(rx)} ${n(ry + rh / 2)}h${n(rw)}`} stroke={ACCENT} strokeWidth="1.1" opacity=".55" />
            )}
            {c.k === 'ventilasi' && rw > 7 && rh > 7 && (
              /* roster: bata berongga dengan pola lingkaran */
              <circle cx={n(rx + rw / 2)} cy={n(ry + rh / 2)} r={n(Math.min(rw, rh) * 0.28)} fill="none" stroke={ACCENT} strokeWidth="1" opacity=".6" />
            )}
            {c.k === 'pintuGanda' && rw > 8 && <path d={`M${n(rx + rw / 2)} ${n(ry)}v${n(rh)}`} stroke={ACCENT} strokeWidth="1.1" opacity=".55" />}
            {door && rw > 6 && rh > 12 && (
              <circle cx={n(c.k === 'pintuGanda' ? rx + rw / 2 + Math.min(4, rw * 0.1) : rx + rw * 0.8)} cy={n(ry + rh * 0.55)} r="1.7" fill={ACCENT} />
            )}
          </g>
        );
      })}
    </g>
  );
}

export default function ShapeFigure({ shape, v, cuts = [] }) {
  if (shape === 'circle') {
    const cx = 160, cy = 88, r = 64;
    return (
      <>
        <circle cx={cx} cy={cy} r={r} fill={FILL} stroke={ACCENT} strokeWidth="2.5" />
        <line x1={cx - r} y1={cy} x2={cx + r} y2={cy} stroke={ACCENT} strokeWidth="2" strokeDasharray="5 4" />
        <circle cx={cx} cy={cy} r="3.5" fill={ACCENT} />
        <text x={cx} y={cy - 12} textAnchor="middle" style={textStyle}>
          {v.d > 0 ? `Ø ${fs(v.d)} m` : 'Diameter'}
        </text>
      </>
    );
  }
  const sq = shape === 'square';
  const P = sq ? v.s : v.p;
  const L = sq ? v.s : v.l;
  const ratio = clamp(P > 0 && L > 0 ? P / L : sq ? 1 : 1.8, 0.45, 3.2);
  let w = 196, h = w / ratio;
  if (h > 112) { h = 112; w = h * ratio; }
  const x = Math.round((320 - w - 64) / 2);
  const y = Math.round((180 - h - 40) / 2) + 2;
  const lp = P > 0 ? `${fs(P)} m` : sq ? 'Sisi' : 'Panjang';
  const ll = L > 0 ? `${fs(L)} m` : sq ? 'Sisi' : 'Lebar';
  return (
    <>
      <rect x={x} y={y} width={n(w)} height={n(h)} rx="4" fill={FILL} stroke={ACCENT} strokeWidth="2.5" />
      <Openings x={x} y={y} w={w} h={h} P={P} L={L} cuts={cuts} />
      <path d={`M${x} ${n(y + h + 14)}h${n(w)}M${x} ${n(y + h + 8)}v12M${n(x + w)} ${n(y + h + 8)}v12`} fill="none" stroke={MUTED} strokeWidth="1.3" />
      <text x={n(x + w / 2)} y={n(y + h + 34)} textAnchor="middle" style={textStyle}>{lp}</text>
      <path d={`M${n(x + w + 14)} ${y}v${n(h)}M${n(x + w + 8)} ${y}h12M${n(x + w + 8)} ${n(y + h)}h12`} fill="none" stroke={MUTED} strokeWidth="1.3" />
      <text x={n(x + w + 24)} y={n(y + h / 2 + 5)} style={textStyle}>{ll}</text>
    </>
  );
}
