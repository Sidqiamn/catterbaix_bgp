/* Laporan A4 (PNG / PDF) yang digambar di canvas */
import emberUrl from '../assets/img/ember.webp';
import { CONFIG } from '../config.js';
import { LOGO_X, RED_STOPS } from '../components/ui/logoPaths.js';
import { altText, packWords } from './calc.js';
import { dateStr, f0, f1, fs } from './format.js';

const loadImg = (src) =>
  new Promise((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = rej;
    i.src = src;
  });

function drawLogo(g, x, y, size) {
  g.save();
  g.fillStyle = '#fff';
  g.font = `700 ${size}px Poppins, sans-serif`;
  g.fillText('Terbai', x, y);
  const w = g.measureText('Terbai').width;
  g.translate(x + w + size * 0.02, y);
  g.scale(size / 100, size / 100);
  const grad = g.createLinearGradient(18, -20, 78, -105);
  RED_STOPS.forEach(([o, c]) => grad.addColorStop(o, c));
  g.fillStyle = '#fff';
  g.fill(new Path2D(LOGO_X.bar1));
  g.fill(new Path2D(LOGO_X.bar2));
  g.fillStyle = grad;
  g.fill(new Path2D(LOGO_X.brush));
  g.globalAlpha = 0.7;
  g.fillStyle = '#ff6a5c';
  g.fill(new Path2D(LOGO_X.shine));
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

export async function drawReport(r, st, name) {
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
  hg.addColorStop(1, '#090c3a');
  g.fillStyle = hg;
  g.fillRect(0, 0, W, 560);
  g.lineWidth = 5; g.strokeStyle = 'rgba(233,185,73,.85)';
  g.beginPath(); g.moveTo(0, 520); g.bezierCurveTo(420, 500, 840, 400, W, 230); g.stroke();
  g.lineWidth = 3; g.strokeStyle = 'rgba(207,229,255,.55)';
  g.beginPath(); g.moveTo(0, 540); g.bezierCurveTo(440, 520, 860, 430, W, 270); g.stroke();

  drawLogo(g, 80, 150, 66);
  g.fillStyle = '#fff';
  g.font = '800 56px Poppins, sans-serif';
  g.fillText('Ringkasan kebutuhan cat', 80, 270);
  g.font = '500 27px "Plus Jakarta Sans", sans-serif';
  g.fillStyle = 'rgba(232,238,255,.8)';
  g.fillText(`${name || 'Proyek cat'} · ${dateStr(Date.now())}`, 80, 322);
  g.fillText('Terbaix Hyper White · Specialist Cat Putih', 80, 364);
  if (img) g.drawImage(img, W - 400, 36, 360, 440);

  const kpi = (x, label, val) => {
    g.fillStyle = '#5a628a'; g.font = '600 24px "Plus Jakarta Sans", sans-serif'; g.fillText(label, x, 650);
    g.fillStyle = '#0f1442'; g.font = '700 46px Poppins, sans-serif'; g.fillText(val, x, 712);
  };
  kpi(80, 'Luas dicat', `${fs(r.area)} m²`);
  kpi(470, 'Kebutuhan cat', `${f1(r.totLo)}–${f1(r.totHi)} kg`);
  kpi(860, 'Total kemasan', `${f0(r.kg)} kg`);

  const hasAlt = r.opts.length > 1;
  rrect(g, 80, 770, W - 160, hasAlt ? 190 : 150, 26);
  g.fillStyle = '#eef2fb'; g.fill();
  g.fillStyle = '#5a628a'; g.font = '600 24px "Plus Jakarta Sans", sans-serif'; g.fillText('Kemasan dipilih', 120, 824);
  g.fillStyle = '#0f1442'; g.font = '700 38px Poppins, sans-serif'; g.fillText(`${packWords(r)} = ${f0(r.kg)} kg`, 120, 876);
  if (hasAlt) {
    g.fillStyle = '#5a628a'; g.font = '500 23px "Plus Jakarta Sans", sans-serif';
    g.fillText(`Pilihan lain: ${altText(r)}`, 120, 924);
  }

  const rows = [
    ['Luas permukaan', `${fs(r.area)} m²`],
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
  let y = hasAlt ? 1022 : 1000;
  rows.forEach(([k, v]) => {
    g.fillStyle = '#5a628a'; g.font = '500 26px "Plus Jakarta Sans", sans-serif'; g.textAlign = 'left'; g.fillText(k, 80, y);
    g.fillStyle = '#0f1442'; g.font = '700 26px "Plus Jakarta Sans", sans-serif'; g.textAlign = 'right'; g.fillText(v, W - 80, y);
    g.fillStyle = '#e3e8f5'; g.fillRect(80, y + 22, W - 160, 2);
    y += 62;
  });
  g.textAlign = 'left';
  g.fillStyle = '#5a628a';
  g.font = '500 22px "Plus Jakarta Sans", sans-serif';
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
