/*
 * Panggung 3D: pose ember per posisi scroll (S, diisi timeline GSAP), input pengguna
 * (seret/panah dengan inersia), tombol buka tutup, dan posisi elemen UI di atas canvas.
 * Semua berjalan di luar render React agar animasi tetap 60 fps.
 */
import { MQ_MOBILE } from '../config.js';
import { clamp } from '../lib/format.js';

const damp = (a, b, l, dt) => a + (b - a) * (1 - Math.exp(-l * dt));
const TAU = Math.PI * 2;
const wrapPi = (a) => a - TAU * Math.round(a / TAU);

/**
 * @param {object} el  elemen DOM: wrap, stage, heroSpot, pin, storySpot, hit, ctrl, glow, glowW, poster
 * @param {object} o   { reduce, onLidShown(open), canToggleLid() }
 */
export function createStageController(el, { reduce = false, onLidShown, canToggleLid } = {}) {
  const { wrap, stage, heroSpot, pin, storySpot, hit, ctrl, glow, glowW } = el;

  // S: pose dari scroll; V: pose yang digambar; P: titik pose (dihitung dari tata letak)
  const S = { cx: 0.72, cy: 0.55, size: 0.6, yaw: -0.32, elev: 0.17, lid: 0, glow: 0.55, hero: 1 };
  const V = { cx: 0.72, cy: 0.55, size: 0.6, yaw: -0.32, elev: 0.17, lid: 0, glow: 0.55, bob: 0 };
  const P = { hero: { cx: 0.72, cy: 0.55, size: 0.6 }, story: { cx: 0.3, cy: 0.52, size: 0.7 }, open: { cx: 0.3, cy: 0.55, size: 0.62 } };

  let gl = null;
  let glShown = false;

  function measure() {
    const W = stage.clientWidth || window.innerWidth;
    const H = stage.clientHeight || window.innerHeight;
    const fit = (x, y, w, h) => {
      const bh = Math.min(h, w / 0.84) * 0.95;
      return { cx: (x + w / 2) / W, cy: (y + h / 2) / H, size: bh / H };
    };
    const wr = wrap.getBoundingClientRect(), hs = heroSpot.getBoundingClientRect();
    P.hero = fit(hs.left - wr.left, hs.top - wr.top, hs.width, hs.height);
    const pr = pin.getBoundingClientRect(), ss = storySpot.getBoundingClientRect();
    P.story = fit(ss.left - pr.left, ss.top - pr.top, ss.width, ss.height);
    const narrow = window.matchMedia(MQ_MOBILE).matches;
    P.open = { cx: P.story.cx, cy: P.story.cy + (narrow ? 0.035 : 0.05), size: P.story.size * (narrow ? 0.78 : 0.68) };
  }

  /* ---------- input pengguna ---------- */
  const U = { yaw: 0, elev: 0, vy: 0, ve: 0, drag: false, last: -1e9 };
  const L = { cur: 0, ov: null, shown: null };
  let pid = null, px = 0, py = 0, pt = 0;

  const onDown = (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    pid = e.pointerId;
    try { hit.setPointerCapture(pid); } catch { /* abaikan */ }
    U.drag = true;
    U.vy = U.ve = 0;
    px = e.clientX;
    py = e.clientY;
    pt = U.last = performance.now();
    hit.dataset.grab = 'true';
  };
  const onMove = (e) => {
    if (!U.drag || e.pointerId !== pid) return;
    const now = performance.now(), dx = e.clientX - px, dy = e.clientY - py, dts = Math.max(8, now - pt) / 1000;
    px = e.clientX;
    py = e.clientY;
    pt = U.last = now;
    const k = 0.0095;
    U.yaw += dx * k;
    U.vy = U.vy * 0.5 + ((dx * k) / dts) * 0.5;
    if (e.pointerType !== 'touch') {
      U.elev = clamp(U.elev + dy * 0.0045, -0.3, 0.8);
      U.ve = U.ve * 0.5 + ((dy * 0.0045) / dts) * 0.5;
    }
  };
  const onUp = (e) => {
    if (!U.drag || (e && e.pointerId !== pid)) return;
    U.drag = false;
    pid = null;
    delete hit.dataset.grab;
    const now = performance.now();
    U.last = now;
    if (now - pt > 90) U.vy = U.ve = 0;
    U.vy = clamp(U.vy, -9, 9);
    U.ve = clamp(U.ve, -3, 3);
  };
  const toggleLid = () => {
    const open = (L.ov == null ? S.lid : L.ov) > 0.5;
    L.ov = open ? 0 : 1;
    U.last = performance.now();
  };
  const onKey = (e) => {
    const m = { ArrowLeft: [-3.2, 0], ArrowRight: [3.2, 0], ArrowUp: [0, -0.12], ArrowDown: [0, 0.12] }[e.key];
    if (m) {
      e.preventDefault();
      U.vy += m[0];
      U.elev = clamp(U.elev + m[1], -0.3, 0.8);
      U.last = performance.now();
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (!canToggleLid || canToggleLid()) toggleLid();
    }
  };
  hit.addEventListener('pointerdown', onDown);
  hit.addEventListener('pointermove', onMove);
  hit.addEventListener('pointerup', onUp);
  hit.addEventListener('pointercancel', onUp);
  hit.addEventListener('lostpointercapture', onUp);
  hit.addEventListener('keydown', onKey);

  /* ---------- ukuran & visibilitas panggung ---------- */
  let W0 = 0, H0 = 0, ctrlW = 0, stageOn = true, tPrev = performance.now(), swayAmp = 1;
  const ro = new ResizeObserver(() => {
    W0 = stage.clientWidth;
    H0 = stage.clientHeight;
    ctrlW = ctrl.offsetWidth;
  });
  ro.observe(stage);
  ro.observe(ctrl);
  const io = new IntersectionObserver(([en]) => { stageOn = en.isIntersecting; }, { rootMargin: '80px 0px' });
  io.observe(wrap);

  /* ---------- satu frame ---------- */
  function tick() {
    const now = performance.now();
    const dt = clamp((now - tPrev) / 1000, 0.001, 0.05);
    tPrev = now;
    if (!stageOn || document.hidden) return;
    const t = now / 1000;
    if (!U.drag) {
      U.yaw += U.vy * dt;
      U.elev = clamp(U.elev + U.ve * dt, -0.3, 0.8);
      const fr = Math.exp(-3.2 * dt);
      U.vy *= fr;
      U.ve *= fr;
      const heroRest = S.hero > 0.97, idle = now - U.last;
      if (idle > (heroRest ? 4200 : 900)) {
        const l = heroRest ? 1.2 : 2.4;
        U.yaw = damp(U.yaw, 0, l, dt);
        U.elev = damp(U.elev, 0, l, dt);
      }
    }
    U.yaw = wrapPi(U.yaw);
    swayAmp = damp(swayAmp, U.drag || now - U.last < 3500 || reduce ? 0 : 1, 1.6, dt);
    if (L.ov != null && Math.abs(S.lid - L.ov) < 0.004) L.ov = null;
    const lt = L.ov == null ? S.lid : L.ov;
    L.cur = damp(L.cur, lt, L.ov == null ? 10 : 3.6, dt);
    const extra = Math.max(0, L.cur - S.lid);
    V.yaw = S.yaw + U.yaw + swayAmp * S.hero * 0.17 * Math.sin(t * 0.45);
    V.elev = clamp(S.elev + U.elev + 0.34 * extra, -0.3, 1.1);
    V.lid = L.cur;
    V.cx = S.cx;
    V.cy = S.cy + 0.035 * extra;
    V.size = S.size * (1 - 0.27 * extra);
    V.bob = reduce ? 0 : 0.0045 * Math.sin(t * 1.3);
    V.glow = clamp(S.glow + 0.45 * extra, 0, 1.2);
    if (gl) gl.render(V);
    placeUI();
    const open = lt > 0.5;
    if (open !== L.shown) {
      L.shown = open;
      if (onLidShown) onLidShown(open);
    }
  }

  /* area seret, tombol, cahaya dan poster mengikuti posisi ember di layar */
  function placeUI() {
    const W = W0 || stage.clientWidth, H = H0 || stage.clientHeight;
    const cx = V.cx * W, cy = V.cy * H, h = V.size * H;
    let b = gl && gl.bbox;
    if (!b) {
      const bh = h * (1 + 0.3 * Math.sin(Math.max(0, V.elev))), bw = h * 0.84;
      b = { x0: cx - bw / 2, x1: cx + bw / 2, y0: cy - bh / 2, y1: cy + bh / 2 };
    }
    hit.style.transform = `translate3d(${b.x0.toFixed(1)}px,${b.y0.toFixed(1)}px,0)`;
    hit.style.width = (b.x1 - b.x0).toFixed(1) + 'px';
    hit.style.height = (b.y1 - b.y0).toFixed(1) + 'px';
    const y = Math.min(b.y1 + 16, H - 64);
    ctrl.style.transform = `translate3d(${(cx - ctrlW / 2).toFixed(1)}px,${y.toFixed(1)}px,0)`;
    const gs = (h * 2.3) / 100;
    glow.style.transform = `translate3d(${(cx - 50 * gs).toFixed(1)}px,${(cy - 50 * gs).toFixed(1)}px,0) scale(${gs.toFixed(3)})`;
    glow.style.opacity = clamp(V.glow, 0, 1).toFixed(3);
    const ws = (h * 1.7) / 100;
    glowW.style.transform = `translate3d(${(cx - 50 * ws).toFixed(1)}px,${(cy - 0.12 * h - 50 * ws).toFixed(1)}px,0) scale(${ws.toFixed(3)})`;
    glowW.style.opacity = clamp((V.glow - 0.55) / 0.5, 0, 1).toFixed(3);
    const poster = el.poster;
    if (!glShown && poster) {
      const ps = h / 0.78 / 100, pw = (900 / 1100) * 100;
      poster.style.transform = `translate3d(${(cx - (pw * ps) / 2).toFixed(1)}px,${(cy - 50 * ps).toFixed(1)}px,0) scale(${ps.toFixed(4)})`;
    }
  }

  function destroy() {
    hit.removeEventListener('pointerdown', onDown);
    hit.removeEventListener('pointermove', onMove);
    hit.removeEventListener('pointerup', onUp);
    hit.removeEventListener('pointercancel', onUp);
    hit.removeEventListener('lostpointercapture', onUp);
    hit.removeEventListener('keydown', onKey);
    ro.disconnect();
    io.disconnect();
  }

  return {
    S, V, P,
    measure,
    tick,
    toggleLid,
    setGl(g) { gl = g; },
    markGlShown() { glShown = true; },
    destroy
  };
}
