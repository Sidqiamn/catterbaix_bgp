import { useId, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import ember from '../../assets/img/ember.webp';
import modelWeb from '../../assets/models/terbaix_bucket_web.glb?url';
import modelStd from '../../assets/models/terbaix_bucket_std.glb?url';
import { CONFIG } from '../../config.js';
import { useScroll } from '../../context/ScrollContext.jsx';
import { clamp, cx, f1, prefersReducedMotion } from '../../lib/format.js';
import { createStageController } from '../../three/stageController.js';
import Button from '../ui/Button.jsx';
import Icon from '../ui/Icon.jsx';
import { afterIntro, holdIntro, introCovering, introProgress, introRunning } from '../../lib/intro.js';

/*
 * Model 3D & intro (preloader):
 * - Selama intro, file model hanya DIUNDUH (jaringan saja) dan progresnya tampil di garis intro.
 *   Intro menunggu unduhan ini, paling lama 9 detik.
 * - Penyiapan 3D di GPU (shader, peta lingkungan, tekstur) berat dan bisa membekukan semua animasi
 *   di halaman sesaat, termasuk intro. Karena itu baru dikerjakan setelah intro selesai; sementara itu
 *   poster ember tampil, lalu berganti halus ke model 3D.
 */
let modelFile = null;
let modelProgress = () => {};
function loadModelFile(onProgress) {
  if (onProgress) modelProgress = onProgress;
  if (!modelFile) modelFile = prefetch(modelWeb, (p) => modelProgress(p)).catch(() => modelWeb);
  return modelFile;
}
async function prefetch(url, onProgress) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const total = Number(res.headers.get('content-length')) || 0;
  if (!res.body || !total) {
    const blob = await res.blob();
    onProgress(1);
    return URL.createObjectURL(blob);
  }
  const reader = res.body.getReader();
  const chunks = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    got += value.length;
    onProgress(Math.min(1, got / total));
  }
  onProgress(1);
  return URL.createObjectURL(new Blob(chunks, { type: 'model/gltf-binary' }));
}
const releaseIntro = holdIntro(9000);
if (introRunning()) loadModelFile((p) => introProgress('model', p, 3)).then(releaseIntro);
else releaseIntro();

gsap.registerPlugin(ScrollTrigger, useGSAP);

const D2R = Math.PI / 180;
/* rentang waktu timeline untuk tiap panel keunggulan (dipakai juga oleh navigasi bawah) */
const SEG = [[0.6, 1.2], [1.48, 1.95], [2.23, 2.7], [3.08, 3.6]];
const SNAV = ['Daya tutup', 'Permukaan', 'Pengeringan', 'Hitung'];

const [DS_MIN, DS_MAX] = CONFIG.dayaSebar;
const PAIL_M2 = `${f1((DS_MIN * CONFIG.kemasan[0]) / 2)}–${f1((DS_MAX * CONFIG.kemasan[0]) / 2)}`;

function Swoosh() {
  const id = useId().replace(/:/g, '');
  return (
    <svg
      viewBox="0 0 1440 220"
      preserveAspectRatio="none"
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 bottom-0 h-[clamp(110px,15vw,230px)] w-full"
    >
      <defs>
        <linearGradient id={`sw${id}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#8fc2ff" stopOpacity="0" />
          <stop offset=".45" stopColor="#8fc2ff" stopOpacity=".55" />
          <stop offset="1" stopColor="#d9ecff" stopOpacity=".9" />
        </linearGradient>
        <linearGradient id={`gd${id}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#e9b949" stopOpacity="0" />
          <stop offset=".6" stopColor="#e9b949" stopOpacity=".75" />
          <stop offset="1" stopColor="#fbe39a" />
        </linearGradient>
      </defs>
      <path d="M0,214 C380,196 860,140 1440,22 L1440,92 C900,176 420,214 0,220 Z" fill={`url(#sw${id})`} opacity=".42" />
      <path d="M-20,206 C420,186 900,126 1460,6" fill="none" stroke="rgba(19,24,92,.22)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      <path d="M-20,218 C460,198 940,146 1460,40" fill="none" stroke={`url(#gd${id})`} strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/* judul, teks dan tombol hero muncul bergantian */
const rise = (d) => ({ style: { animationDelay: `${d * 90 + 120}ms` } });

const panelCls =
  'pointer-events-auto [grid-area:1/1] max-md:rounded-[22px] max-md:border max-md:border-[#e3e7f2] max-md:bg-white max-md:p-5 ' +
  'max-md:shadow-[0_18px_40px_-24px_rgba(19,24,92,.16)]';
const panelH = 'text-[clamp(30px,3.3vw,46px)] leading-[1.08] font-bold max-md:text-[clamp(24px,6.6vw,30px)]';
const panelP = 'mt-4 text-[17px] leading-[1.65] text-hero-muted max-md:mt-2.5 max-md:text-[15.5px] max-md:leading-[1.55]';
const chipList = 'mt-[22px] flex flex-wrap gap-2 max-md:mt-3.5 max-md:gap-1.5';
const chip = 'rounded-full border border-[#e1e5f0] bg-[#f3f5fa] px-3.5 py-2 text-sm max-md:px-[11px] max-md:py-1.5 max-md:text-[13px]';

/**
 * Beranda + Keunggulan dalam satu panggung scroll:
 * ember 3D berpindah dari hero ke kiri, berputar ke tiap panel, lalu membuka tutupnya.
 */
export default function ProductStory() {
  const { lenis } = useScroll();
  const wrapRef = useRef(null);
  const stageRef = useRef(null);
  const glowRef = useRef(null);
  const glowWRef = useRef(null);
  const posterRef = useRef(null);
  const canvasHostRef = useRef(null);
  const hitRef = useRef(null);
  const ctrlRef = useRef(null);
  const heroSpotRef = useRef(null);
  const pinRef = useRef(null);
  const storySpotRef = useRef(null);
  const snavRef = useRef(null);
  const ctlRef = useRef(null);
  const tlRef = useRef(null);
  const glRef = useRef('loading');

  const [gl, setGl] = useState('loading'); // 'loading' | 'ready' | 'fail'
  const [pct, setPct] = useState(0);
  const [lidOpen, setLidOpen] = useState(false);
  const [posterGone, setPosterGone] = useState(false);
  const [hint] = useState(() => (window.matchMedia('(hover: none)').matches ? 'Geser untuk memutar' : 'Seret untuk memutar'));

  const setGlState = (s) => {
    glRef.current = s;
    setGl(s);
  };

  useGSAP(
    () => {
      const reduce = prefersReducedMotion();
      const ctl = createStageController(
        {
          wrap: wrapRef.current,
          stage: stageRef.current,
          heroSpot: heroSpotRef.current,
          pin: pinRef.current,
          storySpot: storySpotRef.current,
          hit: hitRef.current,
          ctrl: ctrlRef.current,
          glow: glowRef.current,
          glowW: glowWRef.current,
          poster: posterRef.current
        },
        { reduce, onLidShown: setLidOpen, canToggleLid: () => glRef.current === 'ready' }
      );
      ctlRef.current = ctl;
      const { S, P } = ctl;

      /* ---------- timeline scroll ---------- */
      ScrollTrigger.config({ ignoreMobileResize: true });
      ctl.measure();
      ScrollTrigger.addEventListener('refreshInit', ctl.measure);
      const io = 'power2.inOut', inn = 'power2.out', out = 'power2.in';
      gsap.set('[data-panel]', { autoAlpha: 0, y: 34 });
      const snav = snavRef.current;
      const snavBtns = Array.from(snav.querySelectorAll('button'));

      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: { trigger: wrapRef.current, start: 'top top', end: 'bottom bottom', scrub: reduce ? true : 0.7, invalidateOnRefresh: true },
        onUpdate: () => {
          const tt = tl.time();
          snav.dataset.off = String(tt < 0.62);
          let act = -1;
          SEG.forEach(([a, b], i) => {
            snavBtns[i].style.setProperty('--f', clamp((tt - a) / (b - a), 0, 1).toFixed(3));
            if (tt >= a - 0.05) act = i;
          });
          snavBtns.forEach((b, i) => { b.dataset.on = String(i === act); });
        }
      });
      tl.fromTo(S, { cx: () => P.hero.cx, cy: () => P.hero.cy, size: () => P.hero.size }, { cx: () => P.story.cx, cy: () => P.story.cy, size: () => P.story.size, ease: io, duration: 0.9 }, 0)
        .fromTo(S, { yaw: -0.32, elev: 0.17, hero: 1, glow: 0.55 }, { yaw: 0, elev: 0.1, hero: 0, glow: 0.38, ease: io, duration: 0.9 }, 0)
        .to('[data-panel="0"]', { autoAlpha: 1, y: 0, duration: 0.28, ease: inn }, 0.62)
        .to('[data-panel="0"]', { autoAlpha: 0, y: -34, duration: 0.18, ease: out }, 1.2)
        .to(S, { yaw: -112 * D2R, ease: io, duration: 0.46 }, 1.2)
        .to('[data-panel="1"]', { autoAlpha: 1, y: 0, duration: 0.2, ease: inn }, 1.48)
        .to('[data-panel="1"]', { autoAlpha: 0, y: -34, duration: 0.18, ease: out }, 1.95)
        .to(S, { yaw: -230 * D2R, elev: 0.13, ease: io, duration: 0.46 }, 1.95)
        .to('[data-panel="2"]', { autoAlpha: 1, y: 0, duration: 0.2, ease: inn }, 2.23)
        .to('[data-panel="2"]', { autoAlpha: 0, y: -34, duration: 0.18, ease: out }, 2.7)
        .to(S, { yaw: -360 * D2R, ease: io, duration: 0.62 }, 2.7)
        .to(S, { elev: 0.62, cx: () => P.open.cx, cy: () => P.open.cy, size: () => P.open.size, ease: io, duration: 0.56 }, 2.78)
        .to(S, { lid: 1, glow: 1, ease: 'power1.inOut', duration: 0.46 }, 2.86)
        .to('[data-panel="3"]', { autoAlpha: 1, y: 0, duration: 0.22, ease: inn }, 3.1)
        .fromTo('[data-bigword]', { xPercent: 4 }, { xPercent: -24, duration: 3.6 }, 0)
        .set({}, {}, 3.6);
      tlRef.current = tl;
      // selama intro menutupi layar, model 3D tidak perlu digambar ulang (GPU untuk animasi intro)
      const tick = (...a) => { if (!introCovering()) ctl.tick(...a); };
      gsap.ticker.add(tick);

      const refresh = () => ScrollTrigger.refresh();
      if (document.readyState !== 'complete') window.addEventListener('load', refresh, { once: true });
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(refresh);

      /* ---------- model 3D (dimuat terpisah agar halaman tampil lebih dulu) ---------- */
      let scene = null, dead = false, posterTimer = 0, failTimer = 0;
      // dengan intro: unduh selama intro, siapkan di GPU setelah intro (lihat catatan di atas)
      const withIntro = introRunning();
      const modelUrl = withIntro
        ? loadModelFile((p) => {
            setPct(Math.round(clamp(p, 0, 1) * 100));
            introProgress('model', p, 3);
          }).then((url) => afterIntro(450).then(() => url))
        : Promise.resolve(modelWeb);
      modelUrl
        .then((web) => {
          if (dead) return null;
          failTimer = setTimeout(() => { if (glRef.current !== 'ready') setGlState('fail'); }, 25000);
          return import('../../three/bucketScene.js').then((mod) => ({ mod, web }));
        })
        .then((got) => {
          if (dead || !got) return;
          const { createBucketScene } = got.mod;
          scene = createBucketScene({
            container: canvasHostRef.current,
            models: { web: got.web, std: modelStd },
            getView: () => ctl.V,
            onProgress: (p) => {
              setPct(Math.round(clamp(p, 0, 1) * 100));
              introProgress('model', p, 3);
            },
            onReady: () => {
              setGlState('ready');
              releaseIntro();
              posterTimer = setTimeout(() => { ctl.markGlShown(); setPosterGone(true); }, 900);
            },
            onFail: () => {
              setGlState('fail');
              releaseIntro();
            }
          });
          ctl.setGl(scene);
        })
        .catch((err) => {
          console.error(err);
          setGlState('fail');
          releaseIntro();
        });

      return () => {
        dead = true;
        clearTimeout(failTimer);
        clearTimeout(posterTimer);
        window.removeEventListener('load', refresh);
        ScrollTrigger.removeEventListener('refreshInit', ctl.measure);
        gsap.ticker.remove(tick);
        ctl.destroy();
        if (scene) scene.dispose();
        ctlRef.current = null;
        tlRef.current = null;
      };
    },
    { scope: wrapRef }
  );

  const goToSeg = (i) => {
    const tl = tlRef.current;
    const stt = tl && tl.scrollTrigger;
    if (!stt) return;
    const tt = (SEG[i][0] + SEG[i][1]) / 2 + 0.06;
    const y = stt.start + (stt.end - stt.start) * (tt / tl.duration());
    if (lenis) lenis.scrollTo(y, { duration: 1.4 });
    else window.scrollTo({ top: y, behavior: 'smooth' });
  };

  const ready = gl === 'ready';
  const failed = gl === 'fail';

  return (
    <div ref={wrapRef} data-gl={gl} className="relative bg-white">
      {/* lapisan 3D: cahaya, poster sementara, canvas */}
      <div ref={stageRef} data-intro-stage="" aria-hidden="true" className="pointer-events-none sticky top-0 z-1 -mb-[100lvh] h-lvh overflow-hidden">
        <div ref={glowRef} className="bg-glow absolute top-0 left-0 size-[100px] origin-top-left rounded-full will-change-transform" />
        <div ref={glowWRef} className="bg-glow-warm absolute top-0 left-0 size-[100px] origin-top-left rounded-full opacity-0 will-change-transform" />
        {!posterGone && (
          <img
            ref={posterRef}
            src={ember}
            alt=""
            width="900"
            height="1100"
            decoding="async"
            fetchPriority="high"
            className={cx(
              'absolute top-0 left-0 h-[100px] w-auto max-w-none origin-top-left transition-opacity duration-700 will-change-transform',
              ready && 'opacity-0'
            )}
          />
        )}
        <div ref={canvasHostRef} className={cx('absolute inset-0 transition-opacity duration-700', ready ? 'opacity-100' : 'opacity-0')} />
      </div>

      {/* lapisan kontrol: area seret, tombol buka tutup, status memuat */}
      <div className="pointer-events-none sticky top-0 z-3 -mb-[100lvh] h-lvh overflow-hidden">
        <div
          ref={hitRef}
          tabIndex={0}
          role="group"
          aria-roledescription="model 3D"
          aria-label="Ember cat Terbaix. Seret atau tekan panah kiri dan kanan untuk memutar."
          className={cx(
            'pointer-events-auto absolute top-0 left-0 size-2.5 cursor-grab touch-pan-y rounded-[28px] [-webkit-tap-highlight-color:transparent]',
            'focus-visible:outline-2 focus-visible:outline-offset-[6px] focus-visible:outline-[#3a55e0] focus-visible:outline-dashed data-[grab=true]:cursor-grabbing',
            failed && 'hidden'
          )}
        />
        <div ref={ctrlRef} className={cx('pointer-events-none absolute top-0 left-0 flex items-center gap-3 whitespace-nowrap', failed && 'hidden')}>
          <button
            type="button"
            aria-pressed={lidOpen}
            disabled={!ready}
            onClick={() => ctlRef.current && ctlRef.current.toggleLid()}
            className={
              'group pointer-events-auto inline-flex min-h-11 items-center gap-[9px] rounded-full border border-ctl-line bg-white/94 pr-[18px] pl-3.5 ' +
              'text-[14.5px] leading-none font-[650] text-navy shadow-[0_10px_22px_-16px_rgba(10,14,60,.5)] backdrop-blur-[8px] ' +
              'transition-[background-color,border-color,opacity] duration-200 hover:border-[#b9c2de] hover:bg-white ' +
              'aria-pressed:border-gold disabled:opacity-0'
            }
          >
            <Icon name="lid" className="size-5 group-aria-pressed:text-gold" />
            <span>{lidOpen ? 'Tutup kembali' : 'Buka tutup'}</span>
          </button>
          <span className={cx('inline-flex items-center gap-[7px] text-[13.5px] text-[#5d6589] transition-opacity duration-400', !ready && 'opacity-0')}>
            <Icon name="rotate" className="size-[17px]" />
            {hint}
          </span>
        </div>
        <div
          role="status"
          className={cx(
            'absolute bottom-7 left-1/2 -translate-x-1/2 rounded-full border border-ctl-line bg-white/94 px-4 py-2.5 text-[13.5px] text-navy transition-opacity duration-400',
            (gl !== 'loading' || pct >= 100) && 'opacity-0'
          )}
        >
          Memuat model 3D <b>{pct}%</b>
        </div>
      </div>

      {/* ---------- BERANDA ---------- */}
      <section
        id="beranda"
        aria-labelledby="heroTitle"
        className="bg-hero relative grid min-h-[max(620px,100svh)] items-center overflow-hidden px-page pt-[100px] pb-[72px] text-navy max-lg:items-start max-lg:pt-[104px] max-lg:pb-10"
      >
        <div aria-hidden="true" className="bg-rays pointer-events-none absolute -top-[30%] -right-[10%] h-[150%] w-3/4" />
        <Swoosh />
        <div className="pointer-events-none relative z-2 mx-auto grid w-full max-w-[1240px] grid-cols-[minmax(0,1.04fr)_minmax(0,1fr)] items-center gap-[clamp(24px,4vw,64px)] max-lg:grid-cols-1 max-lg:gap-3.5">
          <div className="pointer-events-auto">
            <h1
              id="heroTitle"
              {...rise(0)}
              className="animate-rise max-w-[8.8em] text-[clamp(42px,5.6vw,78px)] leading-[1.02] font-extrabold tracking-[-.03em] max-sm:text-[clamp(36px,10.4vw,46px)]"
            >
              Kalkulator kebutuhan cat
            </h1>
            <p {...rise(1)} className="animate-rise mt-[22px] max-w-[33em] text-[clamp(17px,1.35vw,19px)] leading-[1.6] text-hero-muted max-sm:mt-3.5 max-sm:text-base">
              Hitung kebutuhan cat Terbaix Hyper White dengan mudah dan akurat. Dapatkan rekomendasi jumlah kemasan yang tepat sesuai luas dan kondisi permukaan.
            </p>
            <div {...rise(2)} className="animate-rise mt-[30px] flex flex-wrap gap-3 max-sm:mt-5">
              <Button href="#kalkulator" variant="main" className="max-sm:flex-auto">
                <Icon name="calc" />
                Mulai hitung
              </Button>
              <Button href="#keunggulan" variant="outline" className="max-sm:flex-auto">
                Lihat keunggulan
                <Icon name="down" />
              </Button>
            </div>
            <ul {...rise(3)} className="animate-rise mt-10 flex flex-wrap gap-y-3.5 max-lg:hidden">
              {[
                [`${DS_MIN}–${DS_MAX} m²/kg`, 'daya sebar per lapis'],
                ['2 lapis', 'dijamin menutup'],
                ['± 30 menit', 'kering sentuh']
              ].map(([b, s]) => (
                <li key={b} className="grid gap-0.5 border-l border-[#e2e6f1] px-[26px] first:border-l-0 first:pl-0">
                  <b className="font-display text-[22px] leading-[1.2] font-bold whitespace-nowrap">{b}</b>
                  <span className="text-[13.5px] text-hero-soft">{s}</span>
                </li>
              ))}
            </ul>
          </div>
          <div ref={heroSpotRef} className="relative h-[min(70svh,640px)] max-lg:h-[clamp(250px,42svh,400px)]" />
        </div>
      </section>

      {/* ---------- KEUNGGULAN ---------- */}
      <section id="keunggulan" aria-label="Keunggulan Terbaix" className="bg-story relative h-[360lvh] text-navy">
        <div aria-hidden="true" className="sticky top-0 h-lvh overflow-hidden">
          <span
            data-bigword=""
            className="text-outline absolute top-1/2 left-0 -translate-y-1/2 font-display text-[clamp(110px,19vw,300px)] leading-none font-extrabold tracking-[-.03em] whitespace-nowrap will-change-transform"
          >
            HYPER WHITE
          </span>
        </div>
        <div ref={pinRef} className="pointer-events-none sticky top-0 z-2 -mt-[100lvh] h-lvh overflow-hidden">
          <div
            ref={storySpotRef}
            className="absolute top-[12%] bottom-[10%] left-[3%] w-[48%] max-md:top-[13%] max-md:bottom-auto max-md:left-[10%] max-md:h-[37%] max-md:w-[80%]"
          />
          <div className="absolute inset-y-0 left-[54%] grid w-[min(480px,40vw)] items-center max-md:top-auto max-md:right-3 max-md:bottom-[max(14px,env(safe-area-inset-bottom))] max-md:left-3 max-md:w-auto max-md:items-end">
            <article data-panel="0" className={panelCls}>
              <h2 className={panelH}>Daya tutup maksimal, cukup dua lapis</h2>
              <p className={panelP}>
                Emulsi vinyl acrylic dengan pigmen titanium dioxide memberi daya tutup HYPER. Dua lapis dijamin pasti menutup permukaan.
              </p>
              <ul className={chipList}>
                {['Hasil halus dan rata', 'Kilap semi doff', 'Aplikasi mudah dan cepat'].map((c) => <li key={c} className={chip}>{c}</li>)}
              </ul>
            </article>
            <article data-panel="1" className={panelCls}>
              <h2 className={panelH}>Dibuat khusus untuk interior</h2>
              <p className={panelP}>Melapisi dinding dan tembok bagian dalam dari berbagai material.</p>
              <ul className={chipList}>
                {['Plesteran semen', 'Beton', 'Batu bata', 'Kayu', 'Gypsum', 'Asbes', 'Hardboard', 'Softboard'].map((c) => <li key={c} className={chip}>{c}</li>)}
              </ul>
            </article>
            <article data-panel="2" className={panelCls}>
              <h2 className={panelH}>Cepat kering, cepat selesai</h2>
              <dl className="mt-6 grid grid-cols-3 gap-3.5 max-md:mt-3.5 max-md:gap-2">
                {[['±30', 'menit', 'kering sentuh'], ['2–4', 'jam', 'kering sempurna'], ['2', 'jam', 'interval pengecatan']].map(([t, u, d]) => (
                  <div key={d} className="rounded-2xl border border-[#e6e9f2] bg-[#f6f7fb] px-3.5 py-4 max-md:px-2.5 max-md:py-3">
                    <dt className="font-display text-[clamp(22px,2.2vw,30px)] leading-[1.1] font-bold whitespace-nowrap text-navy">
                      {t}{'\u2009'}
                      <span className="text-[.55em] font-semibold">{u}</span>
                    </dt>
                    <dd className="mt-1.5 text-[13.5px] text-hero-soft">{d}</dd>
                  </div>
                ))}
              </dl>
              <p className={panelP}>Encerkan maksimal {CONFIG.pengenceranMaks}% dengan air bersih.</p>
            </article>
            <article data-panel="3" className={panelCls}>
              <h2 className={panelH}>Buka, aduk, lalu hitung kebutuhannya</h2>
              <p className={panelP}>
                Satu {CONFIG.namaKemasan[0]} {CONFIG.kemasan[0]} kg cukup untuk sekitar {PAIL_M2} m² dua lapis secara teoritis. Hitung angka pastinya untuk proyek Anda.
              </p>
              <Button href="#kalkulator" variant="main" className="mt-7 max-md:mt-[18px] max-md:w-full">
                Hitung kebutuhan cat
                <Icon name="arrow" />
              </Button>
            </article>
          </div>
          <ol
            ref={snavRef}
            data-off="true"
            aria-label="Bagian keunggulan"
            className={
              'pointer-events-auto absolute bottom-[34px] left-[54%] flex gap-[18px] transition-opacity duration-400 ' +
              'data-[off=true]:pointer-events-none data-[off=true]:opacity-0 ' +
              'max-md:top-[82px] max-md:right-4 max-md:bottom-auto max-md:left-4 max-md:gap-2.5'
            }
          >
            {SNAV.map((label, i) => (
              <li key={label} className="max-md:flex-1">
                <button
                  type="button"
                  onClick={() => goToSeg(i)}
                  className={
                    'grid min-h-11 gap-[9px] border-0 bg-transparent py-1.5 text-left text-[13px] leading-[1.2] font-semibold text-[#8a91b2] ' +
                    'transition-colors duration-300 data-[on=true]:text-navy max-md:w-full max-md:text-xs'
                  }
                >
                  <span aria-hidden="true" className="block h-[3px] w-[76px] overflow-hidden rounded-[3px] bg-[#e4e8f2] max-md:w-full">
                    <span className="block h-full w-[calc(var(--f,0)*100%)] bg-gold" />
                  </span>
                  {label}
                </button>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </div>
  );
}
