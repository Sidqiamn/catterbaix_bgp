/*!
 * Intro / preloader Terbaix
 * Berdasarkan terbaik-preloader.html (desain asli: huruf putih + sapuan kuas merah, sorot cahaya,
 * pita mengalir), disesuaikan untuk situs ini:
 *
 *  - Tampil minimal CFG.minShow detik (3 dtk), sambil memuat konten: font, semua aset halaman, dan
 *    model 3D beranda (situs memanggil TerbaikPreloader.waitFor / .progress, lihat src/lib/intro.js).
 *  - Animasi digambar di Web Worker (OffscreenCanvas) bila browser mendukung, jadi tetap mulus walau
 *    halaman sedang sibuk memuat React, three.js dan model 3D. Bila tidak didukung: thread utama.
 *  - Garis progres tipis + tagline di bawah logo; penuh tepat saat intro selesai. Latar navy sewarna header.
 *  - Keluar dengan "handoff": tirai navy naik dan menyusut menjadi bar header, sementara logo besar
 *    terbang dan mendarat tepat di logo header ([data-intro-logo]). Bila logo header tidak ditemukan:
 *    zoom + fade (desain asli). "Kurangi gerakan": fade sederhana.
 *  - Disisipkan langsung ke HTML oleh plugin Vite (vite.config.js) agar mulai tampil sebelum bundle
 *    JavaScript situs selesai diunduh. Tanpa gambar/video: semua vektor di canvas.
 *
 * Event: "terbaik:reveal" (situs mulai tampil, html.tb-ready) dan "terbaik:loaded" (intro selesai).
 * Uji: ?introdebug (catat waktu frame di Console), ?introworker=0 (paksa thread utama).
 */
(function () {
  'use strict';
  var root = document.getElementById('tb-preloader');
  if (!root || window.TerbaikPreloader) return;

  // ---------- pengaturan ----------
  var CFG = {
    minShow: 3.0,                       // detik: intro tampil minimal selama ini
    maxWait: 12,                        // detik: batas tunggu bila ada konten lambat/gagal dimuat
    tagline: 'SPECIALIST CAT PUTIH',    // teks kecil di bawah garis progres ('' = tanpa teks)
    target: '[data-intro-logo]'         // logo header tempat logo intro mendarat
  };

  /* =====================================================================
     RENDERER: semua gambar & alur waktu intro.
     Dijalankan di Web Worker (dikirim sebagai teks) atau di thread utama. Jangan memakai variabel,
     `window` atau `document` dari luar fungsi ini; semua lewat `host`:
       host.emit(pesan), host.canvas(w, h), host.raf(fn), host.caf(id), host.now()
     ===================================================================== */
  function TBRenderer(host) {
    'use strict';
    var LOGO = {"glyphs":{"e":"M42.748 41.291Q39.636 41.291 37.27 39.921Q34.904 38.551 33.597 36.103Q32.29 33.654 32.29 30.459Q32.29 27.388 33.576 25.023Q34.863 22.657 37.166 21.308Q39.469 19.959 42.416 19.959Q45.404 19.959 47.687 21.246Q49.969 22.532 51.235 24.836Q52.501 27.139 52.501 30.21Q52.501 30.666 52.438 31.227Q52.376 31.787 52.293 32.41H38.017Q38.183 33.737 38.868 34.671Q39.553 35.605 40.569 36.124Q41.586 36.642 42.873 36.642Q44.408 36.642 45.632 35.999Q46.856 35.356 47.396 34.319L52.127 35.73Q50.882 38.386 48.413 39.838Q45.944 41.291 42.748 41.291ZM46.691 28.55Q46.649 27.388 46.068 26.454Q45.487 25.52 44.532 25.002Q43.578 24.483 42.416 24.483Q41.379 24.483 40.466 25.023Q39.553 25.562 38.909 26.454Q38.266 27.346 38.059 28.55Z","r":"M55.82 20.25H60.634L61.008 22.906Q61.879 21.827 62.979 21.142Q64.079 20.457 65.406 20.188Q66.734 19.918 68.187 20.25V25.23Q67.067 24.857 65.842 25.023Q64.618 25.188 63.56 25.894Q62.502 26.599 61.817 27.907Q61.132 29.214 61.132 31.206V41H55.82Z","b":"M74.932 22.532Q75.762 21.661 77.007 20.956Q78.75 19.959 81.157 19.959Q83.896 19.959 85.95 21.267Q88.005 22.574 89.187 24.981Q90.37 27.388 90.37 30.625Q90.37 33.862 89.187 36.248Q88.005 38.635 85.93 39.963Q83.855 41.291 81.157 41.291Q78.999 41.291 77.339 40.44Q75.679 39.589 74.766 38.427L74.434 41H69.62V12.489H74.932ZM84.643 30.625Q84.643 28.011 83.294 26.413Q81.946 24.815 79.788 24.815Q78.46 24.815 77.36 25.5Q76.26 26.184 75.596 27.471Q74.932 28.758 74.932 30.625Q74.932 32.492 75.596 33.779Q76.26 35.066 77.36 35.75Q78.46 36.435 79.788 36.435Q81.946 36.435 83.294 34.837Q84.643 33.239 84.643 30.625Z","a":"M104.447 41 104.032 38.468Q102.995 39.755 101.687 40.502Q100.38 41.249 98.18 41.249Q96.106 41.249 94.549 40.523Q92.993 39.797 92.121 38.489Q91.25 37.182 91.25 35.398Q91.25 32.783 93.138 31.061Q95.026 29.338 98.844 28.882L104.032 28.301V26.849Q104.032 25.977 103.243 25.23Q102.455 24.483 100.754 24.483Q99.26 24.483 98.16 25.209Q97.06 25.935 96.686 27.388L92.121 25.728Q92.951 22.947 95.275 21.453Q97.6 19.959 101.002 19.959Q105.153 19.959 107.248 22.014Q109.344 24.068 109.344 27.429V41ZM104.032 31.995 99.55 32.575Q98.18 32.742 97.475 33.385Q96.77 34.028 96.77 34.941Q96.77 35.812 97.475 36.414Q98.18 37.016 99.467 37.016Q100.919 37.016 101.936 36.477Q102.953 35.937 103.493 34.9Q104.032 33.862 104.032 32.326Z","T":"M10 12.25H66.16V18.75H28V41H20.48V18.75H10Z","i":"M113.39 20.25H119.05V41H113.39ZM112.72 13.95A3.58 3.58 0 1 0 119.88 13.95A3.58 3.58 0 1 0 112.72 13.95Z","x":"M121.95 20.25H128.7L143.6 41H136.5Z"},"L":[[121.925,45.225],[121.801,44.026],[121.851,42.899],[121.991,41.734],[122.188,40.587],[122.48,39.48],[122.838,38.4],[123.228,37.333],[123.686,36.295],[124.215,35.286],[124.793,34.297],[125.426,33.331],[126.127,32.393],[126.895,31.484],[127.714,30.602],[128.567,29.749],[129.447,28.927],[130.348,28.14],[131.261,27.38],[132.188,26.653],[133.139,25.984],[134.109,25.361],[135.089,24.762],[136.068,24.16],[137.05,23.565],[138.043,22.997],[139.014,22.377],[139.951,21.676],[140.882,20.974],[141.802,20.258],[142.689,19.468],[143.521,18.604],[144.277,17.691],[144.973,16.752],[145.668,15.82],[146.396,14.942],[147.166,14.158],[147.987,13.474],[148.833,12.81],[149.679,12.166],[150.475,11.675]],"R":[[121.925,45.225],[122.682,44.467],[123.204,43.578],[123.717,42.595],[124.279,41.626],[124.883,40.674],[125.537,39.743],[126.261,38.842],[127.06,37.985],[127.921,37.187],[128.806,36.424],[129.709,35.702],[130.667,35.113],[131.677,34.65],[132.703,34.225],[133.738,33.822],[134.776,33.426],[135.837,33.084],[136.925,32.81],[138.0,32.503],[139.047,32.13],[140.079,31.718],[141.102,31.287],[142.109,30.828],[143.065,30.258],[143.977,29.582],[144.884,28.878],[145.794,28.174],[146.697,27.451],[147.575,26.68],[148.409,25.857],[149.18,24.989],[149.909,24.092],[150.626,23.187],[151.335,22.279],[152.003,21.354],[152.564,20.386],[152.975,19.385],[153.183,18.392],[153.239,17.428],[153.325,16.575]]};

    // ---------- timing ----------
    var INTRO = 2.0;          // reveal duration (s)
    var PERIOD = 3.6;         // seamless loop cycle (s)
    var EXIT_ZOOM = 1.05;     // keluar: zoom + fade (desain asli)
    var EXIT_FADE = 0.6;      // keluar: "kurangi gerakan"
    var H_READY = 0.3;        // handoff: situs mulai tampil
    var H_LAND = 1.22;        // handoff: logo & tirai mendarat -> logo header tampil, intro memudar
    var H_END = 1.6;          // handoff: intro dilepas

    // ---------- palet (navy header situs) ----------
    var BG = '#070c3c';

    // ---------- helpers ----------
    function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
    function sat(v) { return clamp(v, 0, 1); }
    function lerp(a, b, t) { return a + (b - a) * t; }
    function smooth(e0, e1, x) { var t = sat((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); }
    function easeOutCubic(t) { t = sat(t); return 1 - Math.pow(1 - t, 3); }
    function easeOutExpo(t) { t = sat(t); return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t); }
    function easeInOutCubic(t) { t = sat(t); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
    function easeInOutSine(t) { t = sat(t); return -(Math.cos(Math.PI * t) - 1) / 2; }
    function easeInCubic(t) { t = sat(t); return t * t * t; }
    function easeInQuad(t) { t = sat(t); return t * t; }
    // pulse: 0 outside [a,b], fast attack, soft decay
    function pulse(x, a, peak, b) {
      if (x <= a || x >= b) return 0;
      if (x < peak) { var u = (x - a) / (peak - a); return u * u * (3 - 2 * u); }
      var v = 1 - (x - peak) / (b - peak); return v * v * v;
    }
    var TAU = Math.PI * 2;
    function fract(x) { return x - Math.floor(x); }

    // ---------- static logo geometry (logo units, from the original artwork) ----------
    var GLYPH_ORDER = ['T', 'e', 'r', 'b', 'a', 'i', 'x'];
    var GLYPH_X = { T: 10, e: 32.3, r: 55.8, b: 69.6, a: 91.3, i: 112.8, x: 121.9 };
    var GLYPH_PATH = {};
    GLYPH_ORDER.forEach(function (k) { GLYPH_PATH[k] = new Path2D(LOGO.glyphs[k]); });
    var LOGO_CX = 82.15, LOGO_CY = 28.0, LOGO_W = 144.3;  // visual centre & width
    var BL = LOGO.L, BR = LOGO.R, NB = BL.length;
    // brush spine (mid line), half-width vectors and arc-length parameter
    var MID = [], HALF = [], SPAR = [];
    (function () {
      var acc = 0;
      for (var i = 0; i < NB; i++) {
        MID.push([(BL[i][0] + BR[i][0]) / 2, (BL[i][1] + BR[i][1]) / 2]);
        HALF.push([(BL[i][0] - BR[i][0]) / 2, (BL[i][1] - BR[i][1]) / 2]);
        if (i) acc += Math.hypot(MID[i][0] - MID[i - 1][0], MID[i][1] - MID[i - 1][1]);
        SPAR.push(acc);
      }
      for (var j = 0; j < NB; j++) SPAR[j] /= acc;
    })();
    var PIVOT = [134.5, 30.5];              // where the ribbon crosses the white stroke
    // bristle (dry brush) head: 6 fingers between the two end corners
    // fine bristle tips (logo units, + = beyond the end line) and the shallow notches between them
    var FING_EXT = [0.05, 0.42, 0.18, 0.60, 0.30, 0.08, 0.52, 0.22, 0.46, 0.12, 0.34, 0.0];
    var FING_DEP = [0.30, 0.42, 0.26, 0.55, 0.34, 0.48, 0.28, 0.50, 0.32, 0.40, 0.24];
    var FING_PH = [0.3, 1.7, 2.9, 4.1, 5.0, 0.9, 2.2, 3.6, 5.6, 1.2, 4.6, 2.7];
    // dry-brush streaks running into the head: [u across width, start s, max width]
    var GAPS = [[0.62, 0.80, 0.16], [0.30, 0.74, 0.20], [0.02, 0.83, 0.14], [-0.28, 0.77, 0.18], [-0.55, 0.86, 0.13], [0.80, 0.88, 0.10]];

    // kotak huruf putih (satuan logo) untuk mendaratkan logo di header
    var WB = [10, 10.4, 143.6, 41.3], WB_CX = (WB[0] + WB[2]) / 2, WB_CY = (WB[1] + WB[3]) / 2, WB_W = WB[2] - WB[0];
    // kotak tiap huruf (satuan logo) untuk sprite huruf + bayangan
    var GLYPH_BB = { T: [10, 12.2, 66.2, 41], e: [32.2, 19.9, 52.5, 41.3], r: [55.8, 20, 68.2, 41], b: [69.6, 12.5, 90.4, 41.3],
                     a: [91.2, 19.9, 109.4, 41.3], i: [112.7, 10.3, 119.9, 41], x: [121.9, 20.2, 143.6, 41] };

    var opt = { minShow: 3, maxWait: 12, tagline: '', reduce: false, debug: false };
    var REDUCE = false;

    // ---------- canvas ----------
    var canvas = null, ctx = null;
    var W = 0, H = 0, DPR = 1, K = 1, OX = 0, OY = 0;
    var bgCanvas = host.canvas(1, 1);
    var textMask = host.canvas(1, 1);        // plain white letters (for sheen)
    var textCache = host.canvas(1, 1);       // letters + shadow, pixel-aligned (loop fast path)
    var TC_X = 0, TC_Y = 0;
    var sheenCanvas = host.canvas(1, 1);
    var ribCanvas = host.canvas(1, 1);
    var SPR = {};                            // sprite per huruf (huruf + bayangan) untuk animasi muncul
    var TXT_BOX = [4, 4, 154, 46];   // x, y, w, h in logo units (text layer region)
    var RIB_BOX = [108, 2, 54, 50];  // ribbon layer region

    function layoutFor(w, h) {
      W = w; H = h;
      var lw = Math.min(W * (W < H ? 0.70 : 0.38), 860);
      K = lw / LOGO_W;                     // css px per logo unit
      OX = W / 2 - LOGO_CX * K;
      OY = H / 2 - LOGO_CY * K - Math.min(H * 0.03, 24);   // sedikit di atas tengah: ruang untuk garis progres
    }

    function resize(w, h, dpr) {
      DPR = Math.min(dpr || 1, 2);
      layoutFor(w, h);
      canvas.width = Math.max(1, Math.round(W * DPR)); canvas.height = Math.max(1, Math.round(H * DPR));
      buildBackground();
      buildText();
      var s = K * DPR;
      ribCanvas.width = Math.ceil(RIB_BOX[2] * s); ribCanvas.height = Math.ceil(RIB_BOX[3] * s);
    }

    // deterministic grain
    function grainTile() {
      var c = host.canvas(192, 192);
      var g = c.getContext('2d'), id = g.createImageData(192, 192), d = id.data, seed = 1337;
      for (var i = 0; i < d.length; i += 4) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        var r1 = (seed >>> 16) & 255;
        seed = (seed * 1664525 + 1013904223) >>> 0;
        var r2 = (seed >>> 16) & 255;
        var v = 128 + Math.round(((r1 + r2) / 510 - 0.5) * 34);   // triangular noise around mid-grey
        d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
      }
      g.putImageData(id, 0, 0); return c;
    }
    var GRAIN = null;

    function buildBackground() {
      bgCanvas.width = canvas.width; bgCanvas.height = canvas.height;
      var g = bgCanvas.getContext('2d');
      g.setTransform(DPR, 0, 0, DPR, 0, 0);
      g.fillStyle = BG; g.fillRect(0, 0, W, H);
      var cx = W / 2, cy = OY + LOGO_CY * K, R = Math.hypot(W, H) / 2;
      // cahaya kunci biru royal dari atas logo
      var r1 = g.createRadialGradient(cx, cy - H * 0.08, 0, cx, cy - H * 0.08, R * 0.8);
      r1.addColorStop(0, 'rgba(84,112,255,0.24)');
      r1.addColorStop(0.45, 'rgba(60,88,240,0.08)');
      r1.addColorStop(1, 'rgba(60,88,240,0)');
      g.fillStyle = r1; g.fillRect(0, 0, W, H);
      // kilau royal di pojok kanan atas (seperti header)
      var r4 = g.createRadialGradient(W * 0.86, 0, 0, W * 0.86, 0, R * 0.7);
      r4.addColorStop(0, 'rgba(58,92,255,0.16)');
      r4.addColorStop(1, 'rgba(58,92,255,0)');
      g.fillStyle = r4; g.fillRect(0, 0, W, H);
      // vignette
      var r2 = g.createRadialGradient(cx, cy, R * 0.35, cx, cy, R * 1.05);
      r2.addColorStop(0, 'rgba(0,0,0,0)');
      r2.addColorStop(1, 'rgba(2,3,22,0.7)');
      g.fillStyle = r2; g.fillRect(0, 0, W, H);
      // faint floor reflection band under the logo (depth cue)
      var fy = OY + 47 * K;
      var r3 = g.createRadialGradient(cx, fy, 0, cx, fy, LOGO_W * K * 0.62);
      r3.addColorStop(0, 'rgba(170,190,255,0.05)');
      r3.addColorStop(1, 'rgba(170,190,255,0)');
      g.save(); g.translate(cx, fy); g.scale(1, 0.16); g.translate(-cx, -fy);
      g.fillStyle = r3; g.fillRect(0, fy - R, W, 2 * R); g.restore();
      if (!GRAIN) { GRAIN = grainTile(); }
      // one-time dither of the background (+-2 levels, triangular) so the deep vignette never bands
      try {
        var id = g.getImageData(0, 0, bgCanvas.width, bgCanvas.height), d = id.data, seed = 7;
        for (var i = 0; i < d.length; i += 4) {
          seed = (seed * 1664525 + 1013904223) >>> 0;
          var n = ((seed >>> 24) + ((seed >>> 16) & 255)) / 255 - 1;   // -1..1 triangular
          var v = n * 2.2;
          d[i] += v; d[i + 1] += v; d[i + 2] += v;
        }
        g.putImageData(id, 0, 0);
      } catch (e) {}
      // butiran film dipanggang sekali ke latar (dulu digambar ulang tiap frame di seluruh layar)
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalCompositeOperation = 'soft-light';
      g.fillStyle = g.createPattern(GRAIN, 'repeat');
      g.fillRect(0, 0, bgCanvas.width, bgCanvas.height);
      g.globalCompositeOperation = 'source-over';
    }

    /** latar header situs (bg-header di styles/index.css) untuk kotak w×h, dalam px css */
    function headerFill(g, w, h, area) {
      var a = 100 * Math.PI / 180, dx = Math.sin(a), dy = -Math.cos(a);
      var half = (Math.abs(w * dx) + Math.abs(h * dy)) / 2, cx = w / 2, cy = h / 2;
      var lg = g.createLinearGradient(cx - dx * half, cy - dy * half, cx + dx * half, cy + dy * half);
      lg.addColorStop(0, '#061043'); lg.addColorStop(0.55, '#0c1660'); lg.addColorStop(1, '#14207f');
      g.fillStyle = lg; g.fillRect(0, 0, w, area);
      g.save(); g.translate(0.86 * w, 0); g.scale(0.7 * w, 1.6 * h);
      var rg = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      rg.addColorStop(0, 'rgba(58,92,255,0.3)'); rg.addColorStop(0.7, 'rgba(58,92,255,0)');
      g.fillStyle = rg; g.fillRect(-2, -2, 4, area / (1.6 * h) + 2);
      g.restore();
    }

    function whiteFill(g) {
      // near-white key-light gradient: pure white top -> barely cooler bottom
      var lg = g.createLinearGradient(0, 12, 0, 41);
      lg.addColorStop(0, '#ffffff');
      lg.addColorStop(0.55, '#ffffff');
      lg.addColorStop(1, '#ebebef');
      return lg;
    }

    function drawGlyphs(g, perGlyph) {
      // g is in logo units
      for (var i = 0; i < GLYPH_ORDER.length; i++) {
        var k = GLYPH_ORDER[i];
        var st = perGlyph ? perGlyph(k, i) : null;
        if (st && st.a <= 0) continue;
        g.save();
        if (st) { g.globalAlpha *= st.a; g.translate(0, st.dy); }
        g.fill(GLYPH_PATH[k]);
        g.restore();
      }
    }

    function buildText() {
      var s = K * DPR;
      [textMask, sheenCanvas].forEach(function (c) {
        c.width = Math.ceil(TXT_BOX[2] * s); c.height = Math.ceil(TXT_BOX[3] * s);
      });
      // pixel-aligned cache of the finished letters incl. soft shadow
      var pad = Math.ceil(70 * DPR);
      TC_X = Math.floor(OX * DPR + TXT_BOX[0] * s) - pad;
      TC_Y = Math.floor(OY * DPR + TXT_BOX[1] * s) - pad;
      textCache.width = Math.ceil(TXT_BOX[2] * s) + pad * 2;
      textCache.height = Math.ceil(TXT_BOX[3] * s) + pad * 2;
      var tc = textCache.getContext('2d');
      tc.setTransform(s, 0, 0, s, OX * DPR - TC_X, OY * DPR - TC_Y);
      tc.shadowColor = 'rgba(0,0,0,0.55)'; tc.shadowBlur = 26 * DPR; tc.shadowOffsetY = 10 * DPR;
      tc.fillStyle = whiteFill(tc); drawGlyphs(tc);
      var m = textMask.getContext('2d');
      m.setTransform(s, 0, 0, s, -TXT_BOX[0] * s, -TXT_BOX[1] * s);
      m.fillStyle = '#fff'; drawGlyphs(m);
      // sprite tiap huruf (huruf + bayangan lembut), sejajar piksel dengan cache di atas:
      // animasi muncul cukup menyalin gambar, tanpa menghitung blur bayangan setiap frame
      var sp = Math.ceil(34 * DPR);
      GLYPH_ORDER.forEach(function (k) {
        var bb = GLYPH_BB[k];
        var x0 = Math.floor(OX * DPR + bb[0] * s) - sp, y0 = Math.floor(OY * DPR + bb[1] * s) - sp;
        var c = SPR[k] ? SPR[k].c : host.canvas(1, 1);
        c.width = Math.ceil((bb[2] - bb[0]) * s) + sp * 2;
        c.height = Math.ceil((bb[3] - bb[1]) * s) + sp * 2 + Math.ceil(12 * DPR);
        var g = c.getContext('2d');
        g.setTransform(s, 0, 0, s, OX * DPR - x0, OY * DPR - y0);
        g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = 26 * DPR; g.shadowOffsetY = 10 * DPR;
        g.fillStyle = whiteFill(g); g.fill(GLYPH_PATH[k]);
        SPR[k] = { c: c, x: x0, y: y0 };
      });
    }

    // ---------- ribbon (red X brush) ----------
    function ribbonGeometry(tau, amp, extra) {
      // returns deformed left/right edges in logo units
      var rot = amp * (2.2 * Math.PI / 180) * Math.sin(TAU * tau + 0.6) + (extra.rot || 0);
      var scl = 1 + amp * 0.014 * Math.sin(TAU * tau + 2.2) + (extra.scl || 0);
      var cr = Math.cos(rot) * scl, sr = Math.sin(rot) * scl;
      var L = [], R = [], M = [];
      for (var i = 0; i < NB; i++) {
        var s = SPAR[i];
        var p0 = MID[i], p1 = MID[Math.min(i + 1, NB - 1)], pm = MID[Math.max(i - 1, 0)];
        var tx = p1[0] - pm[0], ty = p1[1] - pm[1], tl = Math.hypot(tx, ty) || 1;
        var nx = -ty / tl, ny = tx / tl;
        var env = 0.18 + 0.82 * smooth(0, 1, s);
        // travelling wave tail -> head (flowing ribbon)
        var d = amp * env * (0.85 * Math.sin(TAU * (tau - 0.85 * s)) + 0.28 * Math.sin(TAU * (2 * tau - 1.3 * s) + 1.1));
        // twist: width breathes in a travelling wave
        var wv = 1 + amp * env * 0.09 * Math.sin(TAU * (tau - 1.15 * s) + 1.9);
        var mx = p0[0] + nx * d, my = p0[1] + ny * d;
        var hx = HALF[i][0] * wv, hy = HALF[i][1] * wv;
        var pts = [[mx + hx, my + hy], [mx - hx, my - hy], [mx, my]];
        for (var j = 0; j < 3; j++) {
          var ox = pts[j][0] - PIVOT[0], oy = pts[j][1] - PIVOT[1];
          pts[j] = [PIVOT[0] + ox * cr - oy * sr, PIVOT[1] + ox * sr + oy * cr];
        }
        L.push(pts[0]); R.push(pts[1]); M.push(pts[2]);
      }
      return { L: L, R: R, M: M };
    }

    function sampleAt(arr, s) {
      // linear sample of an edge array at arc parameter s (0..1)
      if (s <= 0) return arr[0].slice();
      if (s >= 1) return arr[NB - 1].slice();
      var i = 1; while (i < NB - 1 && SPAR[i] < s) i++;
      var t = (s - SPAR[i - 1]) / (SPAR[i] - SPAR[i - 1]);
      return [lerp(arr[i - 1][0], arr[i][0], t), lerp(arr[i - 1][1], arr[i][1], t)];
    }

    // build ribbon outline path up to cut (0..1.08), tapered leading edge while drawing
    function ribbonPath(geo, cut, tau, amp) {
      var path = new Path2D();
      var full = cut >= 1.0;
      var sEnd = Math.min(cut, 1);
      var taper = function (s) {
        if (full) return 1;
        var f = smooth(cut, cut - 0.10, s);   // 0 at the front, 1 behind it
        return 0.08 + 0.92 * f;
      };
      var left = [], right = [];
      var steps = [];
      for (var i = 0; i < NB && SPAR[i] < sEnd; i++) steps.push(SPAR[i]);
      steps.push(sEnd);
      steps.forEach(function (s) {
        var m = sampleAt(geo.M, s), l = sampleAt(geo.L, s), r = sampleAt(geo.R, s), k = taper(s);
        left.push([m[0] + (l[0] - m[0]) * k, m[1] + (l[1] - m[1]) * k]);
        right.push([m[0] + (r[0] - m[0]) * k, m[1] + (r[1] - m[1]) * k]);
      });
      path.moveTo(right[0][0], right[0][1]);
      // smooth left edge
      smoothTo(path, left, true);
      if (full) {
        // bristle head from left corner to right corner
        var A = geo.L[NB - 1], B = geo.R[NB - 1];
        var mA = geo.M[NB - 1], mB = geo.M[NB - 3];
        var tx = mA[0] - mB[0], ty = mA[1] - mB[1], tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
        var grow = sat((cut - 1.0) / 0.08);
        var F = FING_EXT.length;
        for (var j = 0; j < F; j++) {
          var u = (j + 0.5) / F;
          var e = (FING_EXT[j] + amp * 0.12 * Math.sin(TAU * 2 * tau + FING_PH[j])) * grow;
          var qx = lerp(A[0], B[0], u), qy = lerp(A[1], B[1], u);
          path.lineTo(qx + tx * e, qy + ty * e);
          if (j < F - 1) {
            var u2 = (j + 1) / F, dep = FING_DEP[j] * (0.35 + 0.65 * grow);
            var vx = lerp(A[0], B[0], u2) - tx * dep, vy = lerp(A[1], B[1], u2) - ty * dep;
            path.lineTo(vx, vy);
          }
        }
        path.lineTo(B[0], B[1]);
      } else {
        var rt = right[right.length - 1];
        path.lineTo(rt[0], rt[1]);
      }
      smoothTo(path, right.slice().reverse(), false);
      path.closePath();
      return path;
    }

    function smoothTo(path, pts, first) {
      // quadratic smoothing through midpoints; first point gets a lineTo
      path.lineTo(pts[0][0], pts[0][1]);
      for (var i = 1; i < pts.length - 1; i++) {
        var mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
        path.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
      }
      var last = pts[pts.length - 1]; path.lineTo(last[0], last[1]);
    }

    function edgePath(arr, s0, s1, offs, geo) {
      var p = new Path2D(), started = false;
      for (var s = s0; s <= s1 + 1e-6; s += 0.02) {
        var m = sampleAt(geo.M, s), e = sampleAt(arr, s);
        var x = m[0] + (e[0] - m[0]) * offs, y = m[1] + (e[1] - m[1]) * offs;
        if (!started) { p.moveTo(x, y); started = true; } else p.lineTo(x, y);
      }
      return p;
    }

    function renderRibbon(st) {
      // st: {tau, amp, cut, spec (center s or null), specA, glint, extra}
      var g = ribCanvas.getContext('2d');
      var s = K * DPR;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, ribCanvas.width, ribCanvas.height);
      if (st.cut <= 0) return null;
      g.setTransform(s, 0, 0, s, -RIB_BOX[0] * s, -RIB_BOX[1] * s);
      var geo = ribbonGeometry(st.tau, st.amp, st.extra || {});
      var path = ribbonPath(geo, st.cut, st.tau, st.amp);
      var tail = geo.M[0], head = geo.M[NB - 1];

      // 1) body colour: deep crimson tail -> vivid red -> warm head (as in the logo)
      var lg = g.createLinearGradient(tail[0], tail[1], head[0], head[1]);
      lg.addColorStop(0.00, '#cf111b');
      lg.addColorStop(0.40, '#ec1a21');
      lg.addColorStop(0.80, '#f6252a');
      lg.addColorStop(1.00, '#ff3a33');
      g.fillStyle = lg; g.fill(path);

      g.save();
      g.globalCompositeOperation = 'source-atop';
      // 2) satin shading: darker underside, light along the upper edge (3D ribbon)
      var lit = 0.75 + 0.25 * Math.sin(TAU * st.tau + 0.6);   // follows the rotation
      var sEnd = Math.min(st.cut, 1);
      g.lineJoin = 'round'; g.lineCap = 'round';
      var under = edgePath(geo.R, 0.0, sEnd, 1.0, geo);
      [[2.6, 0.07], [1.6, 0.09], [0.8, 0.10]].forEach(function (p) {
        g.strokeStyle = 'rgba(70,0,10,' + p[1] + ')'; g.lineWidth = p[0]; g.stroke(under);
      });
      var rim = edgePath(geo.L, 0.06, sEnd, 0.86, geo);
      [[1.4, 0.06], [0.7, 0.10], [0.3, 0.16]].forEach(function (p) {
        g.strokeStyle = 'rgba(255,190,175,' + (p[1] * lit).toFixed(3) + ')'; g.lineWidth = p[0]; g.stroke(rim);
      });
      // 3) moving specular reflection across the ribbon
      if (st.specA > 0.001) {
        var c = st.spec, w = 0.13;
        var a0 = sampleAt(geo.M, c - w), a1 = sampleAt(geo.M, c + w);
        if (c - w < 0) { var t0 = sampleAt(geo.M, 0), t1 = sampleAt(geo.M, 0.05); a0 = [t0[0] - (t1[0] - t0[0]) * (w - c) / 0.05, t0[1] - (t1[1] - t0[1]) * (w - c) / 0.05]; }
        if (c + w > 1) { var h0 = sampleAt(geo.M, 0.95), h1 = sampleAt(geo.M, 1); a1 = [h1[0] + (h1[0] - h0[0]) * (c + w - 1) / 0.05, h1[1] + (h1[1] - h0[1]) * (c + w - 1) / 0.05]; }
        var sg = g.createLinearGradient(a0[0], a0[1], a1[0], a1[1]);
        var A = st.specA;
        sg.addColorStop(0.0, 'rgba(255,220,210,0)');
        sg.addColorStop(0.38, 'rgba(255,200,190,' + (0.18 * A).toFixed(3) + ')');
        sg.addColorStop(0.5, 'rgba(255,236,228,' + (0.62 * A).toFixed(3) + ')');
        sg.addColorStop(0.62, 'rgba(255,200,190,' + (0.18 * A).toFixed(3) + ')');
        sg.addColorStop(1.0, 'rgba(255,220,210,0)');
        g.fillStyle = sg; g.fill(path);
      }
      // 4) dry-brush streaks near the head (bristle gaps of the original stroke)
      if (st.cut > 0.8) {
        g.globalCompositeOperation = 'destination-out';
        for (var k = 0; k < GAPS.length; k++) {
          var gp = GAPS[k], s0 = gp[1], s1 = Math.min(st.cut, 1.0);
          if (s1 <= s0 + 0.01) continue;
          var steps = 14, prev = null;
          for (var q = 0; q <= steps; q++) {
            var ss = lerp(s0, s1, q / steps);
            var m = sampleAt(geo.M, ss), l = sampleAt(geo.L, ss);
            var pt = [m[0] + (l[0] - m[0]) * gp[0], m[1] + (l[1] - m[1]) * gp[0]];
            if (prev) {
              var wq = gp[2] * Math.pow(q / steps, 1.6);
              g.lineWidth = Math.max(wq, 0.001); g.strokeStyle = 'rgba(0,0,0,0.85)';
              g.beginPath(); g.moveTo(prev[0], prev[1]); g.lineTo(pt[0], pt[1]); g.stroke();
            }
            prev = pt;
          }
        }
      }
      g.restore();
      return { geo: geo, path: path };
    }

    // ---------- frame composition ----------
    // streak sweep (intro): head x in css px
    var STREAK_T0 = 0.06, STREAK_T1 = 0.86;
    function streakX(t) {
      var u = easeInOutSine((t - STREAK_T0) / (STREAK_T1 - STREAK_T0));
      return lerp(-0.12 * W, 1.12 * W, u);
    }
    /** kecepatan kepala sorot (px css per detik), untuk motion blur */
    function streakV(t) {
      var u = sat((t - STREAK_T0) / (STREAK_T1 - STREAK_T0));
      return 1.24 * W * (Math.PI / 2) * Math.sin(Math.PI * u) / (STREAK_T1 - STREAK_T0);
    }
    var REVEAL_T = {};
    function glyphRevealTime(k) {
      if (REVEAL_T[k] != null) return REVEAL_T[k];
      // time when the streak head passes the glyph's left edge
      var gx = OX + GLYPH_X[k] * K, lo = STREAK_T0, hi = STREAK_T1;
      for (var i = 0; i < 24; i++) { var mid = (lo + hi) / 2; if (streakX(mid) < gx) lo = mid; else hi = mid; }
      return (REVEAL_T[k] = lo);
    }

    function state(t, exitAt) {
      var S = {};
      var te = exitAt != null ? t - exitAt : -1;
      S.intro = !REDUCE && t < INTRO;
      var lt = t - INTRO;                 // loop time (negative during intro)
      S.tau = fract(lt / PERIOD);
      // saat keluar, pita kembali lurus (bentuk logo asli) agar mendarat rapi di header
      S.amp = REDUCE ? 0 : smooth(INTRO - 0.75, INTRO, t) * (te >= 0 ? 1 - easeInOutCubic(te / 0.55) : 1);
      // ribbon draw-on
      S.cut = REDUCE || t >= INTRO ? 1.08 : 1.08 * easeInOutCubic((t - 0.72) / 0.74);
      // specular band
      var specIntro = (t - 1.30) / 0.50;
      var specLoop = (S.tau - 0.36) / 0.34;
      S.spec = 0; S.specA = 0;
      if (REDUCE) { /* diam */ }
      else if (t < INTRO) {
        if (specIntro > 0 && specIntro < 1) { S.spec = lerp(-0.2, 1.2, easeInOutSine(specIntro)); S.specA = Math.sin(Math.PI * specIntro); }
      } else if (specLoop > 0 && specLoop < 1) {
        S.spec = lerp(-0.2, 1.2, easeInOutSine(specLoop)); S.specA = 0.85 * Math.sin(Math.PI * specLoop);
      }
      if (te >= 0) S.specA *= 1 - sat(te / 0.4);
      // head glint ("brief red highlight")
      S.glint = REDUCE ? 0 : t < INTRO ? pulse(t, 1.50, 1.64, 1.98) : 0.8 * pulse(S.tau, 0.60, 0.68, 0.86);
      if (te >= 0) S.glint *= 1 - sat(te / 0.3);
      // text sheen (loop only, berhenti saat keluar)
      var sh = (S.tau - 0.06) / 0.40;
      S.sheen = !REDUCE && t >= INTRO && te < 0 && sh > 0 && sh < 1 ? sh : -1;
      S.ambient = REDUCE ? 0.1 : sat(0.10 + 0.035 * Math.sin(TAU * S.tau - 1.2)) * S.amp + 0.10 * S.glint + (t < INTRO ? 0.12 * smooth(0.8, 1.5, t) * (1 - S.amp) : 0);
      S.exitGlint = te >= 0 && !REDUCE ? pulse(te, 0, 0.12, 0.55) : 0;
      return S;
    }

    /** teks dengan jarak huruf (letterSpacing canvas belum didukung semua browser) */
    function spacedText(g, text, cx, y, spacing) {
      var widths = [], total = 0;
      for (var i = 0; i < text.length; i++) { var w = g.measureText(text[i]).width; widths.push(w); total += w + (i ? spacing : 0); }
      var x = cx - total / 2;
      for (var j = 0; j < text.length; j++) { g.fillText(text[j], x, y); x += widths[j] + spacing; }
    }

    /** garis progres tipis + tagline di bawah logo (posisi tetap, tidak ikut terbang) */
    function drawProgress(c, t, te) {
      var a = (REDUCE ? 1 : smooth(1.45, 2.15, t)) * (te >= 0 ? 1 - smooth(0, 0.28, te) : 1);
      if (a <= 0.002) return;
      c.setTransform(DPR, 0, 0, DPR, 0, 0);
      var bw = Math.max(140, Math.min(64 * K, 300)), x0 = W / 2 - bw / 2;
      var y = OY + 56 * K;
      var p = sat(shown);
      c.globalAlpha = a;
      c.fillStyle = 'rgba(205,215,255,0.14)';
      c.fillRect(x0, y - 0.5, bw, 1);
      if (p > 0) {
        var lg = c.createLinearGradient(x0, 0, x0 + bw * p, 0);
        lg.addColorStop(0, 'rgba(255,255,255,0.15)');
        lg.addColorStop(0.7, 'rgba(255,255,255,0.75)');
        lg.addColorStop(1, '#ffffff');
        c.fillStyle = lg; c.fillRect(x0, y - 0.75, bw * p, 1.5);
        // kepala bercahaya merah (warna sapuan kuas)
        var hx = x0 + bw * p;
        var hg = c.createRadialGradient(hx, y, 0, hx, y, 9);
        hg.addColorStop(0, 'rgba(255,225,215,0.95)');
        hg.addColorStop(0.3, 'rgba(255,60,60,0.45)');
        hg.addColorStop(1, 'rgba(255,40,40,0)');
        c.globalCompositeOperation = 'lighter';
        c.fillStyle = hg; c.fillRect(hx - 9, y - 9, 18, 18);
        c.globalCompositeOperation = 'source-over';
      }
      if (opt.tagline) {
        var fs = Math.round(Math.max(10, Math.min(K * 2.7, 12.5)));
        c.font = '600 ' + fs + 'px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
        c.textBaseline = 'top';
        c.fillStyle = 'rgba(214,224,255,0.62)';
        spacedText(c, opt.tagline, W / 2, y + 14, fs * 0.34);
        c.textBaseline = 'alphabetic';
      }
      c.globalAlpha = 1;
    }

    /** tirai: area di atas tepi lengkung (cembung ke bawah, makin datar saat mendarat) */
    function curtainPath(c, base, bulge) {
      c.beginPath();
      c.moveTo(0, 0); c.lineTo(W, 0); c.lineTo(W, base);
      c.quadraticCurveTo(W / 2, base + 2 * bulge, 0, base);
      c.closePath();
    }

    var TGT = null;   // tujuan handoff: { k, ax, ay, hb }
    var MODE = 'zoom';
    var shown = 0;    // garis progres yang terlihat (0..1)

    function drawFrame(t, exitAt) {
      var S = state(t, exitAt);
      var te = exitAt != null ? t - exitAt : -1;
      var c = ctx;

      // ---- posisi logo (px css per satuan logo) & keadaan keluar ----
      var k = K, ox = OX, oy = OY, bgA = 1, logoA = 1, fly = 0, cur = -1, hgA = 0;
      if (te >= 0) {
        if (MODE === 'fade') {
          var ef = sat(te / EXIT_FADE);
          bgA = logoA = 1 - easeInOutSine(ef);
        } else if (MODE === 'zoom') {
          var ez = sat(te / EXIT_ZOOM), zoom = 1 + 0.32 * easeInCubic(ez);
          k = K * zoom; ox = W / 2 + (OX - W / 2) * zoom; oy = H / 2 + (OY - H / 2) * zoom;
          bgA = 1 - easeInOutCubic((ez - 0.38) / 0.62);
          logoA = 1 - easeInQuad((ez - 0.12) / 0.72);
        } else {
          // handoff: naik lebih dulu lalu ke kiri -> lintasan melengkung; skala mengecil secara eksponensial
          var py = easeInOutCubic(te / 1.0), px = easeInOutCubic((te - 0.1) / 1.0);
          fly = py;
          k = K * Math.pow(TGT.k / K, py);
          var ax = lerp(OX + WB_CX * K, TGT.ax, px), ay = lerp(OY + WB_CY * K, TGT.ay, py);
          ox = ax - WB_CX * k; oy = ay - WB_CY * k;
          cur = easeInOutCubic((te - 0.1) / 1.08);
          hgA = smooth(0.35, 0.95, cur);
        }
      }
      var z = k / K;   // skala relatif terhadap tata letak awal (untuk bayangan & lapisan cache)
      function toScreen() { c.setTransform(k * DPR, 0, 0, k * DPR, ox * DPR, oy * DPR); }

      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalCompositeOperation = 'source-over';
      c.globalAlpha = 1;
      c.clearRect(0, 0, canvas.width, canvas.height);

      // ---- latar (+ tirai saat handoff) ----
      var base = 0, bulge = 0;
      if (cur >= 0) {
        base = lerp(H + 2, TGT.hb, cur);
        bulge = 0.13 * Math.min(H, W) * (1 - cur);
        c.save();
        c.setTransform(DPR, 0, 0, DPR, 0, 0);
        curtainPath(c, base, bulge);
        c.clip();
        c.setTransform(1, 0, 0, 1, 0, 0);
      }
      c.globalAlpha = bgA;
      c.drawImage(bgCanvas, 0, 0);   // latar + butiran film (sudah dipanggang)
      if (hgA > 0) {
        c.setTransform(DPR, 0, 0, DPR, 0, 0);
        c.globalAlpha = hgA;
        headerFill(c, W, TGT.hb, Math.max(base + 2 * bulge, TGT.hb) + 2);
      }
      c.globalAlpha = 1;
      if (cur >= 0) {
        c.restore();
        // tepi tirai: garis emas bercahaya, menjadi garis tipis emas di bawah header
        c.setTransform(DPR, 0, 0, DPR, 0, 0);
        c.beginPath(); c.moveTo(W, base); c.quadraticCurveTo(W / 2, base + 2 * bulge, 0, base);
        c.lineWidth = lerp(1.6, 1, cur);
        c.strokeStyle = 'rgba(233,185,73,' + lerp(0.85, 0.3, smooth(0.6, 1, cur)).toFixed(3) + ')';
        c.shadowColor = 'rgba(233,185,73,0.7)'; c.shadowBlur = 14 * (1 - cur);
        c.stroke();
        c.shadowBlur = 0; c.shadowColor = 'transparent';
      }

      // ambient red bloom behind the X
      var amb = S.ambient * (1 - fly);
      if (amb > 0.002 && logoA > 0) {
        toScreen();
        var bx = 138, by = 29, rr = 46;
        var rg = c.createRadialGradient(bx, by, 0, bx, by, rr);
        rg.addColorStop(0, 'rgba(235,28,38,' + (0.55 * amb * logoA).toFixed(3) + ')');
        rg.addColorStop(0.35, 'rgba(200,20,30,' + (0.22 * amb * logoA).toFixed(3) + ')');
        rg.addColorStop(1, 'rgba(200,20,30,0)');
        c.fillStyle = rg; c.fillRect(bx - rr, by - rr, rr * 2, rr * 2);
      }

      // ---- white typography ----
      var shA = 0.55 * (1 - fly);   // bayangan huruf hilang saat mendarat (logo header tanpa bayangan)
      if (logoA > 0) {
        var tx = TXT_BOX[0], ty = TXT_BOX[1];
        if (S.intro && t < glyphRevealTime('x') + 0.7) {
          // per-glyph reveal driven by the light streak: salin sprite huruf+bayangan yang sudah jadi
          // (dulu bayangan blur dihitung ulang tiap frame, berat tepat saat sorot merah lewat)
          c.setTransform(1, 0, 0, 1, 0, 0);
          for (var gi = 0; gi < GLYPH_ORDER.length; gi++) {
            var gk = GLYPH_ORDER[gi], rt = glyphRevealTime(gk), sp = SPR[gk];
            var ga = easeOutCubic((t - rt) / 0.55);
            if (ga <= 0 || !sp) continue;
            c.globalAlpha = ga;
            c.drawImage(sp.c, sp.x, sp.y + (1 - easeOutExpo((t - rt) / 0.7)) * 4.0 * K * DPR);
          }
          c.globalAlpha = 1;
        } else {
          if (te < 0) {
            // fast path: pixel-aligned cached letters (identical to the vector render)
            c.setTransform(1, 0, 0, 1, 0, 0);
            c.drawImage(textCache, TC_X, TC_Y);
          } else {
            // keluar: huruf vektor, selalu tajam
            toScreen();
            c.save();
            c.globalAlpha = logoA;
            if (shA > 0.01) { c.shadowColor = 'rgba(0,0,0,' + shA.toFixed(3) + ')'; c.shadowBlur = 26 * DPR * z; c.shadowOffsetY = 10 * DPR * z; }
            c.fillStyle = fly > 0.5 ? '#ffffff' : whiteFill(c);
            drawGlyphs(c);
            c.restore();
          }
          // sheen: soft light travelling across the letters
          if (S.sheen >= 0) {
            var dxs = (ox + tx * k) * DPR, dys = (oy + ty * k) * DPR, s0 = K * DPR;
            var sg = sheenCanvas.getContext('2d');
            sg.setTransform(1, 0, 0, 1, 0, 0);
            sg.globalCompositeOperation = 'source-over';
            sg.clearRect(0, 0, sheenCanvas.width, sheenCanvas.height);
            sg.drawImage(textMask, 0, 0);
            sg.globalCompositeOperation = 'source-in';
            sg.setTransform(s0, 0, 0, s0, -tx * s0, -ty * s0);
            var cxl = lerp(-10, 175, easeInOutSine(S.sheen)), env = Math.sin(Math.PI * S.sheen);
            var band = sg.createLinearGradient(cxl - 16, 0, cxl + 16, -9);
            band.addColorStop(0, 'rgba(255,255,255,0)');
            band.addColorStop(0.5, 'rgba(255,255,255,' + (0.9 * env).toFixed(3) + ')');
            band.addColorStop(1, 'rgba(255,255,255,0)');
            sg.fillStyle = band; sg.fillRect(tx, ty, TXT_BOX[2], TXT_BOX[3]);
            c.save();
            c.setTransform(1, 0, 0, 1, 0, 0);
            c.globalCompositeOperation = 'lighter';
            c.globalAlpha = 0.55 * logoA;
            c.shadowColor = 'rgba(255,255,255,0.9)'; c.shadowBlur = 18 * DPR * z;
            c.drawImage(sheenCanvas, dxs, dys, sheenCanvas.width * z, sheenCanvas.height * z);
            c.restore();
          }
        }
      }

      // ---- red ribbon X ----
      var rib = renderRibbon({ tau: S.tau, amp: S.amp, cut: S.cut, spec: S.spec, specA: S.specA,
                               extra: { scl: MODE === 'zoom' && te >= 0 ? 0.06 * easeInCubic(sat(te / EXIT_ZOOM)) : 0 } });
      if (rib && logoA > 0) {
        c.save();
        c.setTransform(1, 0, 0, 1, 0, 0);
        var rx = (ox + RIB_BOX[0] * k) * DPR, ry = (oy + RIB_BOX[1] * k) * DPR;
        var rw = ribCanvas.width * z, rh = ribCanvas.height * z;
        // contact shadow: ribbon floats slightly above the white stroke
        var csA = 0.42 * logoA * (1 - fly);
        if (csA > 0.005) {
          c.globalAlpha = csA;
          c.shadowColor = 'rgba(0,0,0,1)'; c.shadowBlur = 9 * DPR * z;
          c.shadowOffsetX = 2.5 * DPR * z + 40000; c.shadowOffsetY = 7 * DPR * z;
          c.drawImage(ribCanvas, rx - 40000, ry, rw, rh);
        }
        // ribbon + red glow
        c.globalAlpha = logoA;
        c.shadowOffsetX = 0; c.shadowOffsetY = 0;
        var glowA = (0.30 + 0.35 * S.glint + 0.25 * S.specA * S.amp + 0.3 * S.exitGlint) * (1 - fly);
        if (glowA > 0.01) {
          c.shadowColor = 'rgba(255,32,40,' + Math.min(glowA, 0.9).toFixed(3) + ')';
          c.shadowBlur = (16 + 22 * S.glint) * DPR * z;
        } else c.shadowColor = 'transparent';
        c.drawImage(ribCanvas, rx, ry, rw, rh);
        c.restore();

        // drawing tip light during the reveal
        if (S.intro && S.cut > 0 && S.cut < 1.08) {
          toScreen();
          var tp = sampleAt(rib.geo.M, Math.min(S.cut, 1));
          var tipA = Math.sin(Math.PI * sat(S.cut / 1.08));
          c.globalCompositeOperation = 'lighter';
          var tg = c.createRadialGradient(tp[0], tp[1], 0, tp[0], tp[1], 9);
          tg.addColorStop(0, 'rgba(255,190,170,' + (0.85 * tipA).toFixed(3) + ')');
          tg.addColorStop(0.25, 'rgba(255,60,50,' + (0.45 * tipA).toFixed(3) + ')');
          tg.addColorStop(1, 'rgba(255,30,40,0)');
          c.fillStyle = tg; c.fillRect(tp[0] - 9, tp[1] - 9, 18, 18);
          c.globalCompositeOperation = 'source-over';
        }
        // head glint flare (anamorphic)
        var gl = Math.max(S.glint, S.exitGlint) * logoA * (1 - fly);
        if (gl > 0.003) {
          toScreen();
          var hp = rib.geo.M[NB - 4];
          c.globalCompositeOperation = 'lighter';
          var fg = c.createRadialGradient(hp[0], hp[1], 0, hp[0], hp[1], 7);
          fg.addColorStop(0, 'rgba(255,235,225,' + (0.8 * gl).toFixed(3) + ')');
          fg.addColorStop(0.3, 'rgba(255,80,70,' + (0.35 * gl).toFixed(3) + ')');
          fg.addColorStop(1, 'rgba(255,40,40,0)');
          c.fillStyle = fg; c.fillRect(hp[0] - 7, hp[1] - 7, 14, 14);
          c.save(); c.translate(hp[0], hp[1]); c.scale(1, 0.045);
          var ag = c.createRadialGradient(0, 0, 0, 0, 0, 44);
          ag.addColorStop(0, 'rgba(255,120,110,' + (0.55 * gl).toFixed(3) + ')');
          ag.addColorStop(0.4, 'rgba(255,40,50,' + (0.18 * gl).toFixed(3) + ')');
          ag.addColorStop(1, 'rgba(255,30,40,0)');
          c.fillStyle = ag; c.fillRect(-44, -44, 88, 88);
          c.restore();
          c.globalCompositeOperation = 'source-over';
        }
      }

      // ---- intro light streak ----
      if (!REDUCE && t > STREAK_T0 && t < STREAK_T1 + 0.25) {
        c.setTransform(DPR, 0, 0, DPR, 0, 0);
        var hx = streakX(t), yy = OY + 27.5 * K;
        var fade = smooth(STREAK_T0, STREAK_T0 + 0.12, t) * (1 - smooth(STREAK_T1 - 0.12, STREAK_T1 + 0.2, t));
        var tail = W * 0.42;
        c.globalCompositeOperation = 'lighter';
        c.save();
        c.translate(hx, yy); c.rotate(-0.035);
        var lg2 = c.createLinearGradient(-tail, 0, 0, 0);
        lg2.addColorStop(0, 'rgba(255,30,40,0)');
        lg2.addColorStop(0.75, 'rgba(255,40,48,' + (0.35 * fade).toFixed(3) + ')');
        lg2.addColorStop(1, 'rgba(255,120,110,' + (0.95 * fade).toFixed(3) + ')');
        c.fillStyle = lg2; c.fillRect(-tail, -1.1, tail, 2.2);
        // soft halo around the beam
        c.scale(1, 0.06);
        var hg = c.createRadialGradient(-tail * 0.12, 0, 0, -tail * 0.12, 0, tail * 0.55);
        hg.addColorStop(0, 'rgba(255,40,50,' + (0.30 * fade).toFixed(3) + ')');
        hg.addColorStop(1, 'rgba(255,40,50,0)');
        c.fillStyle = hg; c.fillRect(-tail * 0.7, -tail * 0.6, tail * 1.2, tail * 1.2);
        c.restore();
        // hot head + motion blur: cahaya kepala direntangkan ke belakang sejauh jarak tempuh satu frame,
        // jadi kepala yang bergerak cepat terlihat sebagai garis lembut, bukan titik yang melompat
        var blurL = Math.min(streakV(t) / 60 * 1.15, 90), sxh = 1 + blurL / 80;
        c.save();
        c.translate(hx - blurL / 2, yy); c.scale(sxh, 1);
        var hh = c.createRadialGradient(0, 0, 0, 0, 0, 40);
        hh.addColorStop(0, 'rgba(255,225,215,' + (0.9 * fade).toFixed(3) + ')');
        hh.addColorStop(0.18, 'rgba(255,70,60,' + (0.5 * fade).toFixed(3) + ')');
        hh.addColorStop(1, 'rgba(255,30,40,0)');
        c.fillStyle = hh; c.fillRect(-40, -40, 80, 80);
        c.restore();
        c.globalCompositeOperation = 'source-over';
      }

      // ---- garis progres + tagline ----
      drawProgress(c, t, te);
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalAlpha = 1;
      return S;
    }

    // ---------- alur waktu ----------
    var ready = false, exitAt = null, t0 = -1, lastT = 0, raf = 0, running = false, marks = {}, stats = [];

    function mark(name) { if (marks[name]) return false; marks[name] = true; return true; }

    function beginExit(t) {
      exitAt = t;
      MODE = REDUCE ? 'fade' : TGT ? 'handoff' : 'zoom';
      host.emit({ type: 'exit', mode: MODE, stats: opt.debug ? stats : null });
    }

    function frame(ts) {
      raf = 0;
      if (!running) return;
      try {
        // waktu dari stempel vsync rAF (bukan saat callback dipanggil): gerak lebih rata
        var nowMs = typeof ts === 'number' && ts > 0 ? ts : host.now();
        if (t0 < 0) { t0 = nowMs; host.emit({ type: 'started' }); }
        var t = (nowMs - t0) / 1000;
        var dt = Math.min(0.1, Math.max(0, t - lastT));
        if (opt.debug && t > 0) stats.push(Math.round((t - lastT) * 10000) / 10 + (t - lastT > 0.03 ? '@' + Math.round(t * 1000) : ''));
        lastT = t;
        // progres yang terlihat: mengikuti konten, tetapi penuh paling cepat saat waktu minimum habis
        var timeFrac = sat(t / Math.max(0.5, opt.minShow - 0.35));
        var target = t > opt.maxWait ? 1 : Math.min(ready ? 1 : real, timeFrac);
        shown += (target - shown) * (1 - Math.exp(-dt * 6));
        if (target >= 1 && shown > 0.985) shown = Math.min(1, shown + dt * 0.5);

        if (exitAt === null && t >= INTRO && t >= opt.minShow && ((ready && shown >= 0.995) || t > opt.maxWait)) beginExit(t);
        var te = exitAt === null ? -1 : t - exitAt;
        if (MODE === 'handoff' && te >= 0) {
          if (te >= H_READY && mark('reveal')) host.emit({ type: 'reveal' });
          if (te >= H_LAND && mark('land')) host.emit({ type: 'land', fade: H_END - H_LAND });
        }
        drawFrame(t, exitAt);
        var end = MODE === 'handoff' ? H_END : MODE === 'fade' ? EXIT_FADE : EXIT_ZOOM;
        if (exitAt !== null && te >= end) { running = false; host.emit({ type: 'end', stats: opt.debug ? stats : null }); return; }
      } catch (err) {
        running = false;
        host.emit({ type: 'error', msg: String((err && err.message) || err) });
        return;
      }
      raf = host.raf(frame);
    }

    var real = 0;
    function handle(m) {
      if (!m) return;
      if (m.type === 'init') {
        canvas = m.canvas; ctx = canvas.getContext('2d');
        for (var k in m.opt) opt[k] = m.opt[k];
        REDUCE = !!opt.reduce;
        resize(m.w, m.h, m.dpr);
        REVEAL_T = {};
        drawFrame(0, null);
      } else if (m.type === 'start') {
        t0 = -1; lastT = 0; exitAt = null; MODE = 'zoom'; marks = {}; shown = 0; stats = []; running = true;
        if (!raf) raf = host.raf(frame);
      } else if (m.type === 'resize') {
        if (exitAt === null && canvas) { resize(m.w, m.h, m.dpr); REVEAL_T = {}; }
      } else if (m.type === 'state') {
        ready = !!m.ready; real = sat(Number(m.real) || 0);
        if (m.tgt !== undefined) TGT = m.tgt;
      } else if (m.type === 'stop') {
        running = false; if (raf) host.caf(raf); raf = 0;
        // lepas memori
        [bgCanvas, textCache, textMask, sheenCanvas, ribCanvas].forEach(function (c) { c.width = c.height = 1; });
      } else if (m.type === 'film') {
        // rekam pratinjau: gambar satu frame pada waktu tertentu (tanpa alur waktu otomatis)
        MODE = m.mode; TGT = m.tgt || null; shown = m.shown;
        drawFrame(m.t, m.exitAt);
      }
    }
    return { handle: handle };
  }

  /* =====================================================================
     PENGENDALI (thread utama): muat konten, progres, kelas <html>, event, scroll, handoff
     ===================================================================== */
  var de = document.documentElement;
  var app = null;
  var REDUCE = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var DEBUG = /[?&]introdebug\b/.test(location.search);
  var FILM = /[?&]introfilm\b/.test(location.search);
  var NO_WORKER = /[?&]introworker=0\b/.test(location.search);
  var cv = root.querySelector('canvas');
  var worker = null, R = null, live = false, marks = {}, timer = 0, startedAt = 0, ticks = 0;

  var WORKER_SRC =
    '"use strict";var R=(' + TBRenderer.toString() + ')({' +
    'emit:function(m){postMessage(m);},' +
    'canvas:function(w,h){return new OffscreenCanvas(Math.max(1,w|0),Math.max(1,h|0));},' +
    'raf:function(f){return requestAnimationFrame(f);},' +
    'caf:function(i){cancelAnimationFrame(i);},' +
    'now:function(){return performance.now();}});' +
    'onmessage=function(e){var m=e.data;if(m&&m.type==="probe"){var ok=false;try{var c=new OffscreenCanvas(8,8).getContext("2d");' +
    'c.fill(new Path2D("M0 0L8 0L8 8Z"));c.filter;ok=typeof requestAnimationFrame==="function"&&!!c.createRadialGradient;}catch(x){}' +
    'postMessage({type:"caps",ok:ok});return;}try{R.handle(m);}catch(err){postMessage({type:"error",msg:String(err&&err.message||err)});}};';

  var hostMain = {
    emit: function (m) { onMsg(m); },
    canvas: function (w, h) { var c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); return c; },
    raf: function (f) { return window.requestAnimationFrame(f); },
    caf: function (i) { window.cancelAnimationFrame(i); },
    now: function () { return performance.now(); }
  };

  function send(m, transfer) {
    if (worker) worker.postMessage(m, transfer || []);
    else if (R) R.handle(m);
  }
  function size() {
    var r = root.getBoundingClientRect();
    return { w: Math.round(r.width) || window.innerWidth, h: Math.round(r.height) || window.innerHeight, dpr: Math.min(window.devicePixelRatio || 1, 2) };
  }
  function opts() { return { minShow: CFG.minShow, maxWait: CFG.maxWait, tagline: CFG.tagline, reduce: REDUCE, debug: DEBUG }; }

  /** kanvas baru bila kendali kanvas lama sudah dipindah ke worker */
  function freshCanvas() {
    if (!cv.__tbTransferred) return;
    var nc = document.createElement('canvas');
    root.replaceChild(nc, cv);
    cv = nc;
  }

  function useMainThread() {
    if (worker) { try { worker.terminate(); } catch (e) {} worker = null; }
    freshCanvas();
    R = TBRenderer(hostMain);
    var s = size();
    R.handle({ type: 'init', canvas: cv, w: s.w, h: s.h, dpr: s.dpr, opt: opts() });
  }

  /** siapkan renderer: worker bila didukung (diuji dulu), selain itu thread utama */
  function boot(done) {
    freshCanvas();
    var can = !FILM && !NO_WORKER && typeof Worker === 'function' && typeof OffscreenCanvas === 'function' &&
      typeof cv.transferControlToOffscreen === 'function' && window.Blob && window.URL && URL.createObjectURL;
    if (!can) { useMainThread(); done(); return; }
    var settled = false, url = null;
    var fallback = function () {
      if (settled) { if (live) onMsg({ type: 'error', msg: 'worker' }); return; }
      settled = true; clearTimeout(guard);
      useMainThread(); done();
    };
    try {
      url = URL.createObjectURL(new Blob([WORKER_SRC], { type: 'text/javascript' }));
      worker = new Worker(url);
    } catch (e) { worker = null; useMainThread(); done(); return; }
    var guard = setTimeout(fallback, 800);
    worker.onerror = function (e) { if (e && e.preventDefault) e.preventDefault(); fallback(); };
    worker.onmessage = function (e) {
      var m = e.data;
      if (m && m.type === 'caps') {
        if (settled) return;
        settled = true; clearTimeout(guard);
        try { URL.revokeObjectURL(url); } catch (er) {}
        if (!m.ok) { useMainThread(); done(); return; }
        try {
          var oc = cv.transferControlToOffscreen();
          cv.__tbTransferred = true;
          var s = size();
          worker.postMessage({ type: 'init', canvas: oc, w: s.w, h: s.h, dpr: s.dpr, opt: opts() }, [oc]);
        } catch (er) { useMainThread(); }
        done();
        return;
      }
      onMsg(m);
    };
    worker.postMessage({ type: 'probe' });
  }

  // ---------- muat konten & progres ----------
  var api = {};
  window.TerbaikPreloader = api;
  var pending = 0, baseReady = false, forced = false, wid = 0;
  var PROG = { v: { fonts: 0, load: 0 }, w: { fonts: 1, load: 2 } };
  function isReady() { return forced || (baseReady && pending === 0); }
  function realProgress() {
    if (isReady()) return 1;
    var s = 0, w = 0;
    for (var key in PROG.v) { s += PROG.v[key] * PROG.w[key]; w += PROG.w[key]; }
    return w ? s / w : 1;
  }
  /** tahan intro sampai `p` selesai (data, model 3D, gambar penting); maxMs = batas tunggu opsional */
  api.waitFor = function (p, maxMs) {
    var key = 'w' + (wid++);
    pending++;
    PROG.v[key] = 0; PROG.w[key] = 1;
    var done = false;
    var settle = function () { if (done) return; done = true; pending--; PROG.v[key] = 1; push(true); };
    Promise.resolve(p).catch(function () {}).then(settle);
    if (maxMs) setTimeout(settle, maxMs);
    return api;
  };
  /** laporkan progres sebuah sumber (0..1), mis. model 3D: api.progress('model', 0.4, 3) */
  api.progress = function (key, p, weight) {
    if (!(key in PROG.w)) PROG.w[key] = weight || 2;
    PROG.v[key] = Math.min(1, Math.max(0, Number(p) || 0));
    return api;
  };
  api.done = function () { forced = true; push(true); return api; };

  var loaded = new Promise(function (res) {
    if (document.readyState === 'complete') res(); else window.addEventListener('load', res, { once: true });
  });
  var fonts = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  loaded.then(function () { PROG.v.load = 1; push(true); });
  fonts.then(function () { PROG.v.fonts = 1; push(true); });
  Promise.all([loaded, fonts]).then(function () { baseReady = true; push(true); });

  /** posisi logo header (px relatif overlay) untuk pendaratan; null bila belum ada/tak terlihat */
  function findTarget() {
    try {
      var el = document.querySelector(CFG.target);
      var path = el && el.querySelector('path');
      if (!path || !path.getBBox) return null;
      var bb = path.getBBox(), m = path.getScreenCTM();
      if (!m || !bb.width) return null;
      var r0 = root.getBoundingClientRect();
      var x0 = m.a * bb.x + m.c * bb.y + m.e - r0.left, y0 = m.b * bb.x + m.d * bb.y + m.f - r0.top;
      var x1 = m.a * (bb.x + bb.width) + m.c * (bb.y + bb.height) + m.e - r0.left;
      var y1 = m.b * (bb.x + bb.width) + m.d * (bb.y + bb.height) + m.f - r0.top;
      if (x1 - x0 < 8 || y1 < 0 || y0 > r0.height) return null;
      var hdr = el.closest('header');
      var hb = hdr ? hdr.getBoundingClientRect().bottom - r0.top : y1 + 14;
      var WB_W = 133.6;   // lebar huruf putih logo intro (satuan logo), sama dengan WB di renderer
      return { k: (x1 - x0) / WB_W, ax: (x0 + x1) / 2, ay: (y0 + y1) / 2, hb: Math.max(hb, y1 + 4) };
    } catch (e) { return null; }
  }

  // kirim status muat ke renderer (hanya bila berubah); posisi logo header diukur saat konten hampir siap
  var lastSent = '';
  function push(force) {
    if (!live) return;
    ticks++;
    var rd = isReady(), rp = Math.round(realProgress() * 1000) / 1000;
    var msg = { type: 'state', ready: rd, real: rp };
    var el = (performance.now() - startedAt) / 1000;
    if ((rd || el > CFG.maxWait - 1.5) && (force || ticks % 3 === 0)) msg.tgt = REDUCE ? null : findTarget();
    var key = JSON.stringify(msg);
    if (key === lastSent) return;
    lastSent = key;
    send(msg);
  }

  // ---------- kelas <html>, scroll, event ----------
  var SCROLL_KEYS = { ' ': 1, PageDown: 1, PageUp: 1, ArrowDown: 1, ArrowUp: 1, Home: 1, End: 1 };
  var LOCK_OPT = { capture: true, passive: false };
  function block(e) {
    if (e.type === 'keydown' && !SCROLL_KEYS[e.key]) return;
    e.preventDefault(); e.stopPropagation();
  }
  function lockScroll(on) {
    ['wheel', 'touchmove', 'keydown'].forEach(function (n) {
      if (on) window.addEventListener(n, block, LOCK_OPT); else window.removeEventListener(n, block, LOCK_OPT);
    });
  }
  function once(name, fn) { if (!marks[name]) { marks[name] = true; fn(); } }
  function reveal() {
    once('reveal', function () {
      de.classList.add('tb-ready');
      window.dispatchEvent(new CustomEvent('terbaik:reveal'));
    });
  }

  function onMsg(m) {
    if (!m || !live) return;
    if (m.type === 'exit') {
      // mulai sekarang latar digambar canvas saja (tirai/fade), situs di belakangnya terlihat
      root.style.background = 'transparent';
      if (m.mode !== 'handoff') { reveal(); de.classList.add('tb-handoff'); }
      if (m.stats && window.console) console.log('[intro] jarak antar-frame sampai keluar (ms):', m.stats.join(' '));
    } else if (m.type === 'reveal') {
      reveal();
    } else if (m.type === 'land') {
      de.classList.add('tb-handoff');
      root.style.transition = 'opacity ' + Math.round((m.fade || 0.38) * 1000) + 'ms ease';
      root.style.opacity = '0';
    } else if (m.type === 'end') {
      if (m.stats && window.console) console.log('[intro] jarak antar-frame total (ms):', m.stats.join(' '));
      finish();
    } else if (m.type === 'error') {
      if (window.console) console.warn('[intro] dilewati:', m.msg);
      finish();
    }
  }

  function finish() {
    if (!live) return;
    live = false;
    clearInterval(timer);
    send({ type: 'stop' });
    if (worker) { try { worker.terminate(); } catch (e) {} worker = null; }
    R = null;
    reveal();
    de.classList.add('tb-handoff');
    root.classList.add('tb-hidden');
    root.style.transition = ''; root.style.opacity = ''; root.style.background = '';
    de.classList.remove('tb-loading');
    lockScroll(false);
    app = app || document.getElementById('root');
    if (app) { app.inert = false; app.removeAttribute('aria-busy'); }
    window.dispatchEvent(new CustomEvent('terbaik:loaded'));
  }

  function start() {
    root.classList.remove('tb-hidden');
    root.style.transition = ''; root.style.opacity = ''; root.style.background = '';
    de.classList.add('tb-loading'); de.classList.remove('tb-ready', 'tb-handoff');
    app = app || document.getElementById('root');
    if (app) { app.inert = true; app.setAttribute('aria-busy', 'true'); }
    lockScroll(true);
    marks = {}; live = true; startedAt = performance.now(); lastSent = '';
    push(true);
    send({ type: 'start' });
    clearInterval(timer);
    timer = setInterval(push, 100);
  }

  window.addEventListener('resize', function () {
    if (!live) return;
    var s = size();
    send({ type: 'resize', w: s.w, h: s.h, dpr: s.dpr });
  });

  /** mulai saat tab terlihat (tab yang dibuka di latar belakang tidak melewatkan intro) */
  function go() {
    if (document.visibilityState !== 'hidden') { start(); return; }
    var onVis = function () {
      if (document.visibilityState !== 'visible') return;
      document.removeEventListener('visibilitychange', onVis);
      start();
    };
    document.addEventListener('visibilitychange', onVis);
  }

  if (FILM) {
    // rekam pratinjau frame demi frame: window.__introFilm(t, exitAt)
    live = true; lockScroll(true);
    app = document.getElementById('root');
    useMainThread();
    var filmTgt;
    window.__introFilm = function (t, exitAt) {
      if (exitAt != null && filmTgt === undefined) filmTgt = findTarget();
      var mode = exitAt == null ? 'zoom' : REDUCE ? 'fade' : filmTgt ? 'handoff' : 'zoom';
      var te = exitAt == null ? -1 : t - exitAt;
      if (te >= 0) root.style.background = 'transparent';
      if (te >= (mode === 'handoff' ? 0.3 : 0)) de.classList.add('tb-ready');
      if (te >= (mode === 'handoff' ? 1.22 : 0)) de.classList.add('tb-handoff');
      root.style.opacity = mode === 'handoff' && te >= 1.22 ? String(Math.max(0, 1 - (te - 1.22) / 0.38)) : '';
      var sh = Math.min(1, Math.max(0, t / 2.65));
      R.handle({ type: 'film', t: t, exitAt: exitAt, mode: mode, tgt: filmTgt, shown: sh * sh * (3 - 2 * sh) });
      return { te: te, mode: mode };
    };
    return;
  }

  boot(go);

  /** putar ulang intro (uji tampilan), mis. TerbaikPreloader.replay(4) */
  api.replay = function (holdSeconds) {
    if (live) return api;
    forced = false; pending = 0; baseReady = true;
    api.waitFor(new Promise(function (r) { setTimeout(r, (holdSeconds || 0) * 1000); }));
    boot(go);
    return api;
  };
})();
