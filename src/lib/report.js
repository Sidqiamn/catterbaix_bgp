/* Laporan A4 (PNG / PDF) yang digambar di canvas */
import emberUrl from '../assets/img/ember.webp';
import { CONFIG } from '../config.js';
import { LOGO_BASELINE, LOGO_RED, LOGO_RED_GRAD, LOGO_W, LOGO_WHITE, RED_STOPS } from '../components/ui/logoPaths.js';
import { BIDANG_COLORS, bidangName, hasCut, packWords } from './calc.js';
import { dateStr, f0, f1, fs } from './format.js';

const loadImg = (src) =>
  new Promise((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = rej;
    i.src = src;
  });

/** Logo Terbaix: x = tepi kiri, y = garis dasar huruf, w = lebar logo (px) */
function drawLogo(g, x, y, w) {
  const k = w / LOGO_W;
  g.save();
  g.translate(x, y - LOGO_BASELINE * k);
  g.scale(k, k);
  g.fillStyle = '#fff';
  g.fill(new Path2D(LOGO_WHITE));
  const grad = g.createLinearGradient(LOGO_RED_GRAD.x1, LOGO_RED_GRAD.y1, LOGO_RED_GRAD.x2, LOGO_RED_GRAD.y2);
  RED_STOPS.forEach(([o, c]) => grad.addColorStop(o, c));
  g.fillStyle = grad;
  g.fill(new Path2D(LOGO_RED));
  g.restore();
}

function rrect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

/** Tulis teks; perkecil huruf (sampai minSize) lalu potong dengan "…" bila tetap tidak muat */
function fitText(g, text, x, y, maxW, weight, size, family, minSize = 18) {
  let px = size;
  g.font = `${weight} ${px}px ${family}`;
  while (g.measureText(text).width > maxW && px > minSize) {
    px -= 1;
    g.font = `${weight} ${px}px ${family}`;
  }
  let t = text;
  if (g.measureText(t).width > maxW) {
    while (t.length > 1 && g.measureText(`${t}…`).width > maxW) t = t.slice(0, -1);
    t = `${t.trimEnd()}…`;
  }
  g.fillText(t, x, y);
}

const SANS = '"Plus Jakarta Sans", sans-serif';

/** R = computeAll(S), S = isian lengkap (bisa beberapa bidang) */
export async function drawReport(R, S) {
  const st = S, r = R;
  try {
    await Promise.all(['800 56px Poppins', '700 40px Poppins', '600 26px "Plus Jakarta Sans"'].map((f) => document.fonts.load(f)));
  } catch { /* font opsional */ }
  const img = await loadImg(emberUrl).catch(() => null);
  const W = 1240, H = 1754;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, W, H);

  const hg = g.createLinearGradient(0, 0, W, 560);
  hg.addColorStop(0, '#1a2178');
  hg.addColorStop(1, '#061043');
  g.fillStyle = hg;
  g.fillRect(0, 0, W, 560);
  g.lineWidth = 5; g.strokeStyle = 'rgba(233,185,73,.85)';
  g.beginPath(); g.moveTo(0, 520); g.bezierCurveTo(420, 500, 840, 400, W, 230); g.stroke();
  g.lineWidth = 3; g.strokeStyle = 'rgba(207,229,255,.55)';
  g.beginPath(); g.moveTo(0, 540); g.bezierCurveTo(440, 520, 860, 430, W, 270); g.stroke();

  drawLogo(g, 80, 150, 272);
  g.fillStyle = '#fff';
  // judul dua baris agar tidak menabrak gambar ember di kanan
  fitText(g, 'Ringkasan Kebutuhan', 80, 258, 740, 800, 56, 'Poppins, sans-serif');
  fitText(g, 'Cat Interior', 80, 324, 740, 800, 56, 'Poppins, sans-serif');
  g.fillStyle = 'rgba(232,238,255,.8)';
  const name = st.nama.trim(), hp = st.hp.trim();
  const who = [name || 'Proyek cat', hp && `HP ${hp}`, dateStr(Date.now())].filter(Boolean).join(' · ');
  fitText(g, who, 80, 382, 740, 500, 27, SANS);
  g.font = `500 27px ${SANS}`;
  g.fillText('Terbaix Hyper White · Specialist Cat Putih', 80, 424);
  if (img) g.drawImage(img, W - 400, 36, 360, 440);

  const kpi = (x, label, val) => {
    g.fillStyle = '#5a628a'; g.font = `600 24px ${SANS}`; g.fillText(label, x, 650);
    g.fillStyle = '#0f1442'; g.font = '700 46px Poppins, sans-serif'; g.fillText(val, x, 712);
  };
  kpi(80, S.list.length > 1 ? `Luas dicat (${S.list.length} bidang)` : 'Luas dicat', `${fs(r.area)} m²`);
  kpi(470, 'Kebutuhan cat', `${f1(r.totLo)}–${f1(r.totHi)} kg`);
  kpi(860, 'Total kemasan', `${f0(r.kg)} kg`);

  rrect(g, 80, 770, W - 160, 168, 26);
  g.fillStyle = '#eef2fb'; g.fill();
  g.fillStyle = '#5a628a'; g.font = `600 24px ${SANS}`; g.fillText('Kebutuhan kemasan', 120, 824);
  g.fillStyle = '#0f1442'; g.font = '700 38px Poppins, sans-serif'; g.fillText(`${packWords(r)} = ${f0(r.kg)} kg`, 120, 876);
  g.fillStyle = '#5a628a'; g.font = `500 23px ${SANS}`;
  g.fillText(`Dibulatkan ke atas dari kebutuhan tertinggi ${f1(r.totHi)} kg, sisa ± ${f1(Math.max(0, r.sisa))} kg.`, 120, 916);

  if (S.list.length > 1) drawBidangTable(g, R, S, W, H);
  else {
    const b = S.list[0], ri = R.items[0];
    const rows = [
      ...(hasCut(b)
        ? [['Luas bidang', `${fs(b.kotor)} m²`], ['Bagian tidak dicat', `− ${fs(b.potong)} m²`], ['Luas dicat', `${fs(ri.area)} m²`]]
        : [['Luas permukaan', `${fs(ri.area)} m²`]]),
      ['Dihitung dari', b.src || 'diisi langsung'],
      ['Jenis bidang', `${bidangName(b)} (${ri.lfB}%)`],
      ['Metode aplikasi', `${CONFIG.loss.metode[b.metode][0]} (${ri.lfM}%)`],
      ['Jumlah lapis', `${b.lapis} lapis`],
      ['Pengenceran air', `${b.encer}%`],
      ['Daya sebar', `${f1(ri.dsLo)} – ${f1(ri.dsHi)} m²/kg per lapis`],
      ['Kebutuhan teoritis per lapis', `${f1(ri.theoLo)} – ${f1(ri.theoHi)} kg`],
      ['Kebutuhan praktis per lapis', `${f1(ri.pracLo)} – ${f1(ri.pracHi)} kg`],
      ['Perkiraan sisa cat', `± ${f1(Math.max(0, R.sisa))} kg`]
    ];
    const top = 1004, bottom = H - 160;
    const step = Math.min(62, Math.floor((bottom - top) / (rows.length - 1)));
    let y = top;
    rows.forEach(([k, v]) => {
      g.fillStyle = '#5a628a'; g.font = `500 26px ${SANS}`; g.textAlign = 'left'; g.fillText(k, 80, y);
      const kw = g.measureText(k).width;
      g.fillStyle = '#0f1442'; g.textAlign = 'right';
      fitText(g, v, W - 80, y, W - 160 - kw - 48, 700, 26, SANS);
      g.fillStyle = '#e3e8f5'; g.fillRect(80, y + 22, W - 160, 2);
      y += step;
    });
  }
  g.textAlign = 'left';
  g.fillStyle = '#5a628a';
  g.font = `500 22px ${SANS}`;
  [
    `Daya sebar teoritis ${CONFIG.dayaSebar[0]}–${CONFIG.dayaSebar[1]} m²/kg per lapis (ketebalan kering 25 micron). Kemasan dihitung dari angka tertinggi.`,
    'Hasil perhitungan bersifat estimasi dan dapat berbeda tergantung kondisi permukaan.'
  ].forEach((t, i) => g.fillText(t, 80, H - 96 + i * 36));
  return c;
}

/** Tabel "Rincian per bidang" (beberapa bidang): satu baris per bidang, dua baris teks bila muat */
function drawBidangTable(g, R, S, W, H) {
  const n = S.list.length;
  g.textAlign = 'left';
  g.fillStyle = '#0f1442'; g.font = '700 30px Poppins, sans-serif';
  g.fillText(`Rincian per bidang (${n})`, 80, 1004);
  const top = 1060, bottom = H - 176;
  const two = n <= 6;
  const step = Math.min(two ? 88 : 60, Math.floor((bottom - top) / n));
  let y = top;
  S.list.forEach((b, i) => {
    const ri = R.items[i];
    const right = `${fs(ri.area)} m²  ·  ${f1(ri.totLo)} – ${f1(ri.totHi)} kg`;
    // penanda nomor bidang
    g.fillStyle = BIDANG_COLORS[i % BIDANG_COLORS.length];
    g.beginPath(); g.arc(98, y - 9, 18, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff'; g.font = '700 20px Poppins, sans-serif'; g.textAlign = 'center';
    g.fillText(String(i + 1), 98, y - 2);
    g.textAlign = 'right'; g.fillStyle = '#0f1442'; g.font = `700 26px ${SANS}`;
    g.fillText(right, W - 80, y);
    const rw = g.measureText(right).width;
    g.textAlign = 'left';
    fitText(g, bidangName(b), 132, y, W - 160 - 52 - rw - 40, 700, 26, SANS);
    if (two) {
      const meta = [
        `${CONFIG.loss.metode[b.metode][0]}, ${b.lapis} lapis, pengenceran ${b.encer}%, loss ${Math.round(ri.lf * 100)}%`,
        hasCut(b) ? `${fs(b.kotor)} m² − ${fs(b.potong)} m² tidak dicat` : b.src ? `dari ${b.src}` : ''
      ].filter(Boolean).join(' · ');
      g.fillStyle = '#5a628a';
      fitText(g, meta, 132, y + 34, W - 212, 500, 21, SANS, 16);
    }
    g.fillStyle = '#e3e8f5'; g.fillRect(80, y + (two ? 54 : 22), W - 160, 2);
    y += step;
  });
  g.fillStyle = '#0f1442'; g.font = `700 26px ${SANS}`;
  g.fillText('Total semua bidang', 80, y + 6);
  g.textAlign = 'right';
  g.fillText(`${fs(R.area)} m²  ·  ${f1(R.totLo)} – ${f1(R.totHi)} kg`, W - 80, y + 6);
  g.textAlign = 'left';
}

/** Canvas laporan -> Blob PNG atau PDF (jsPDF dimuat hanya saat dibutuhkan) */
export async function reportBlob(canvas, ext) {
  if (ext === 'png') return new Promise((res) => canvas.toBlob(res, 'image/png'));
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  doc.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 210, 297);
  return doc.output('blob');
}
