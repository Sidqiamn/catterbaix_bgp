/* Laporan A4 (PNG / PDF) yang digambar di canvas */
import emberUrl from '../assets/img/ember.webp';
import { CONFIG } from '../config.js';
import { LOGO_BASELINE, LOGO_RED, LOGO_RED_GRAD, LOGO_W, LOGO_WHITE, RED_STOPS } from '../components/ui/logoPaths.js';
import { hasCut, packWords } from './calc.js';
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

export async function drawReport(r, st) {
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
  g.font = '800 56px Poppins, sans-serif';
  g.fillText('Ringkasan kebutuhan cat', 80, 270);
  g.fillStyle = 'rgba(232,238,255,.8)';
  const name = st.nama.trim(), hp = st.hp.trim();
  const who = [name || 'Proyek cat', hp && `HP ${hp}`, dateStr(Date.now())].filter(Boolean).join(' · ');
  fitText(g, who, 80, 322, 740, 500, 27, SANS);
  g.font = `500 27px ${SANS}`;
  g.fillText('Terbaix Hyper White · Specialist Cat Putih', 80, 364);
  if (img) g.drawImage(img, W - 400, 36, 360, 440);

  const kpi = (x, label, val) => {
    g.fillStyle = '#5a628a'; g.font = `600 24px ${SANS}`; g.fillText(label, x, 650);
    g.fillStyle = '#0f1442'; g.font = '700 46px Poppins, sans-serif'; g.fillText(val, x, 712);
  };
  kpi(80, 'Luas dicat', `${fs(r.area)} m²`);
  kpi(470, 'Kebutuhan cat', `${f1(r.totLo)}–${f1(r.totHi)} kg`);
  kpi(860, 'Total kemasan', `${f0(r.kg)} kg`);

  rrect(g, 80, 770, W - 160, 168, 26);
  g.fillStyle = '#eef2fb'; g.fill();
  g.fillStyle = '#5a628a'; g.font = `600 24px ${SANS}`; g.fillText('Kebutuhan kemasan', 120, 824);
  g.fillStyle = '#0f1442'; g.font = '700 38px Poppins, sans-serif'; g.fillText(`${packWords(r)} = ${f0(r.kg)} kg`, 120, 876);
  g.fillStyle = '#5a628a'; g.font = `500 23px ${SANS}`;
  g.fillText(`Dibulatkan ke atas dari kebutuhan tertinggi ${f1(r.totHi)} kg, sisa ± ${f1(Math.max(0, r.sisa))} kg.`, 120, 916);

  const rows = [
    ...(hasCut(st)
      ? [['Luas bidang', `${fs(st.kotor)} m²`], ['Bagian tidak dicat', `− ${fs(st.potong)} m²`], ['Luas dicat', `${fs(r.area)} m²`]]
      : [['Luas permukaan', `${fs(r.area)} m²`]]),
    ['Dihitung dari', st.src || 'diisi langsung'],
    ['Jenis bidang', `${CONFIG.loss.bidang[st.bidang][0]} (${r.lfB}%)`],
    ['Metode aplikasi', `${CONFIG.loss.metode[st.metode][0]} (${r.lfM}%)`],
    ['Jumlah lapis', `${st.lapis} lapis`],
    ['Pengenceran air', `${st.encer}%`],
    ['Daya sebar', `${f1(r.dsLo)} – ${f1(r.dsHi)} m²/kg per lapis`],
    ['Kebutuhan teoritis per lapis', `${f1(r.theoLo)} – ${f1(r.theoHi)} kg`],
    ['Kebutuhan praktis per lapis', `${f1(r.pracLo)} – ${f1(r.pracHi)} kg`],
    ['Perkiraan sisa cat', `± ${f1(Math.max(0, r.sisa))} kg`]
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
  g.textAlign = 'left';
  g.fillStyle = '#5a628a';
  g.font = `500 22px ${SANS}`;
  [
    `Daya sebar teoritis ${CONFIG.dayaSebar[0]}–${CONFIG.dayaSebar[1]} m²/kg per lapis (ketebalan kering 25 micron). Kemasan dihitung dari angka tertinggi.`,
    'Hasil perhitungan bersifat estimasi dan dapat berbeda tergantung kondisi permukaan.'
  ].forEach((t, i) => g.fillText(t, 80, H - 96 + i * 36));
  return c;
}

/** Canvas laporan -> Blob PNG atau PDF (jsPDF dimuat hanya saat dibutuhkan) */
export async function reportBlob(canvas, ext) {
  if (ext === 'png') return new Promise((res) => canvas.toBlob(res, 'image/png'));
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  doc.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 210, 297);
  return doc.output('blob');
}
