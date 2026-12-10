import { Component, Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import pinIcon from '../../assets/icons/lokasi.webp';
import poster from '../../assets/peta-poster.webp';
import { CONFIG } from '../../config.js';
import { useToast } from '../../context/ToastContext.jsx';
import { cx } from '../../lib/format.js';
import { locateNearest } from '../../map/lib/nearest.js';
import { live, useStore } from '../../map/lib/store.js';
import Button from '../ui/Button.jsx';
import Icon from '../ui/Icon.jsx';

/* peta 3D (three.js + react-three-fiber) dimuat terpisah, hanya saat pengunjung mendekati bagian ini */
const PetaApp = lazy(() => import('../../map/PetaApp.jsx'));

function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch {
    return false;
  }
}

class MapBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(err) {
    console.warn('Peta 3D tidak dapat ditampilkan:', err);
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

const HINTS = [
  ['pin', 'Ketuk pin', 'Nama dan area setiap cabang.'],
  ['near', 'Cabang terdekat', 'Dicari dari lokasi perangkat Anda.'],
  ['chat', 'Tanya stok', 'Hubungi toko lewat WhatsApp.']
];

const HintIcon = ({ name }) => (
  <svg viewBox="0 0 24 24" className="size-[22px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {name === 'pin' && (
      <>
        <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z" />
        <circle cx="12" cy="10" r="2.4" />
      </>
    )}
    {name === 'near' && (
      <>
        <circle cx="12" cy="12" r="7" />
        <circle cx="12" cy="12" r="2.4" />
        <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
      </>
    )}
    {name === 'chat' && <path d="M20.5 11.6a8.4 8.4 0 0 1-12.3 7.4L3.5 20.5l1.6-4.5a8.4 8.4 0 1 1 15.4-4.4z" />}
  </svg>
);

/**
 * "Find Us": peta 3D cabang Terbaix di bawah Panduan aplikasi.
 * Poster tampil lebih dulu; peta dimuat ±1 layar sebelum terlihat, dan berhenti merender saat tidak terlihat.
 * Tombol "Find Us!" di kalkulator memicu event `tbx:findus` -> peta langsung dimuat dan kartunya disorot.
 */
export default function LocationSection() {
  const toast = useToast();
  const cardRef = useRef(null);
  const [webgl] = useState(hasWebGL);
  const [load, setLoad] = useState(false);
  const [active, setActive] = useState(false);
  const [ready, setReady] = useState(false);
  const [ping, setPing] = useState(0);
  const locating = useStore((s) => s.locating);
  const count = useStore((s) => s.branches.length);

  /* muat saat mendekat, render hanya saat terlihat */
  useEffect(() => {
    const el = cardRef.current;
    if (!el || !('IntersectionObserver' in window)) {
      setLoad(true);
      setActive(true);
      return;
    }
    const near = new IntersectionObserver(([e]) => e.isIntersecting && setLoad(true), { rootMargin: '900px 0px' });
    const seen = new IntersectionObserver(([e]) => setActive(e.isIntersecting), { rootMargin: '80px 0px' });
    near.observe(el);
    seen.observe(el);
    return () => {
      near.disconnect();
      seen.disconnect();
    };
  }, []);

  /* jembatan untuk tombol di dalam peta */
  useEffect(() => {
    live.notify = (m) => toast(m);
    live.locate = () => locateNearest((m) => toast(m));
    return () => {
      live.notify = null;
      live.locate = null;
    };
  }, [toast]);

  /* "Find Us!" dari kalkulator */
  useEffect(() => {
    const on = () => {
      setLoad(true);
      setPing((p) => p + 1);
    };
    window.addEventListener('tbx:findus', on);
    return () => window.removeEventListener('tbx:findus', on);
  }, []);

  const nearest = () => {
    if (!webgl) {
      toast('Peta 3D tidak didukung di perangkat ini.');
      return;
    }
    setLoad(true);
    locateNearest((m) => toast(m));
  };

  const onReady = useCallback(() => setReady(true), []);
  const mapsUrl = String(CONFIG.tautan.maps || '').trim();

  const fallback = (
    <div className="absolute inset-0 grid place-items-center bg-deeper/55 p-6 text-center text-white backdrop-blur-[2px]">
      <div className="max-w-[26em]">
        <p className="font-display text-xl font-bold">Peta 3D tidak dapat ditampilkan</p>
        <p className="mt-2 text-[15px] text-frost/80">Browser atau perangkat ini belum mendukung WebGL. Coba buka dengan Chrome, Edge, Safari atau Firefox terbaru.</p>
        {mapsUrl && (
          <Button href={mapsUrl} target="_blank" rel="noopener" variant="gold" size="sm" className="mt-5">
            Buka di Google Maps
            <Icon name="arrow" />
          </Button>
        )}
      </div>
    </div>
  );

  return (
    <section id="lokasi" aria-labelledby="lokasiTitle" className="relative z-4 overflow-hidden bg-white px-page py-[clamp(56px,7vw,96px)]">
      <div aria-hidden="true" className="bg-glow pointer-events-none absolute -top-40 -left-40 size-[560px]" />
      <div className="relative mx-auto max-w-[1240px]">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
          <div className="max-w-[640px]">
            <span key={`eb${ping}`} className="inline-flex items-center gap-2.5 rounded-full bg-[linear-gradient(180deg,#eceef3,#dfe2e9)] py-1 pr-4 pl-1 text-[14px] font-[650] text-ink">
              <span className="relative grid size-8 place-items-center overflow-hidden rounded-[10px] bg-white shadow-[0_1px_4px_rgba(15,20,66,.12)]">
                <i aria-hidden="true" className="pin-ring absolute bottom-[4px] left-1/2 h-[6px] w-[20px] -translate-x-1/2 rounded-[50%] border-[1.5px] border-brand-red/55" />
                <img src={pinIcon} alt="" width="160" height="160" className={cx('relative size-6', ping > 0 && 'pin-drop')} />
              </span>
              Find Us!
            </span>
            <h2 id="lokasiTitle" className="mt-4 text-[clamp(28px,3vw,40px)] font-bold">
              Temukan cabang Terbaix
            </h2>
            <p className="mt-3 text-muted">
              Jelajahi peta 3D jaringan cabang di seluruh Indonesia. Pilih cabang untuk melihat detailnya, atau biarkan kami mencarikan yang paling dekat
              dengan Anda.
            </p>
          </div>
          <Button variant="main" onClick={nearest} disabled={locating} aria-busy={locating} className="flex-none">
            <HintIcon name="pin" />
            {locating ? 'Mencari lokasi…' : 'Cari cabang terdekat'}
          </Button>
        </div>

        <div className="relative">
          {ping > 0 && <span key={ping} aria-hidden="true" className="findus-ring pointer-events-none absolute inset-0 rounded-[28px]" />}
          <div
            ref={cardRef}
            id="peta-3d"
            data-scroll-offset="0"
            className="relative isolate h-[clamp(540px,76vh,780px)] overflow-hidden rounded-[28px] bg-deeper shadow-[0_40px_80px_-44px_rgba(14,19,86,.6)] ring-1 ring-navy/10 max-sm:h-[clamp(520px,78vh,660px)] max-sm:rounded-[22px]"
          >
            <img
              src={poster}
              alt=""
              width="1240"
              height="760"
              loading="lazy"
              className={cx('absolute inset-0 size-full scale-[1.04] object-cover transition-[opacity,scale] duration-[1400ms] ease-soft', ready ? 'scale-100 opacity-0' : 'opacity-100')}
            />
            {!webgl ? (
              fallback
            ) : load ? (
              <MapBoundary fallback={fallback}>
                <Suspense
                  fallback={
                    <div className="absolute inset-0 grid place-content-center justify-items-center gap-3.5 bg-deeper/60 text-white" role="status">
                      <span className="font-display text-[clamp(30px,4vw,40px)] font-extrabold tracking-[-.02em]">Indonesia</span>
                      <span className="h-[3px] w-[220px] overflow-hidden rounded-full bg-white/20">
                        <span className="block h-full w-1/4 animate-[peta-indet_1.2s_ease-in-out_infinite] rounded-full bg-gold" />
                      </span>
                      <span className="text-[12.5px] text-frost/70">menyiapkan peta 3D…</span>
                    </div>
                  }
                >
                  <PetaApp active={active} onReady={onReady} />
                </Suspense>
              </MapBoundary>
            ) : (
              <div className="absolute inset-0 grid place-items-center bg-deeper/35">
                <Button variant="gold" onClick={() => setLoad(true)}>
                  Tampilkan peta 3D
                </Button>
              </div>
            )}
          </div>
        </div>

        <ul className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {HINTS.map(([icon, title, text]) => (
            <li key={icon} className="flex items-center gap-3.5 rounded-2xl border border-line-soft bg-mist/70 px-4 py-3.5">
              <span className="grid size-11 flex-none place-items-center rounded-xl bg-navy text-gold-2">
                <HintIcon name={icon} />
              </span>
              <span>
                <span className="block font-semibold">{title}</span>
                <span className="block text-[14px] text-muted">{text}</span>
              </span>
            </li>
          ))}
        </ul>
        {count > 0 && <p className="sr-only" aria-live="polite">{`${count} cabang dimuat di peta.`}</p>}
      </div>
    </section>
  );
}
