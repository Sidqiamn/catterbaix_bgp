import { useLayoutEffect, useRef, useState } from 'react';
import shopeeIcon from '../../assets/icons/shopee.webp';
import tokopediaIcon from '../../assets/icons/tokopedia.webp';
import waIcon from '../../assets/icons/whatsapp.webp';
import pinIcon from '../../assets/icons/lokasi.webp';
import { CONFIG } from '../../config.js';
import { useCalc } from '../../context/CalculatorContext.jsx';
import { useScroll } from '../../context/ScrollContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { storeWaLink } from '../../lib/calc.js';
import { cx, prefersReducedMotion } from '../../lib/format.js';
import Button from '../ui/Button.jsx';
import Icon from '../ui/Icon.jsx';

const LINKS = [
  ['tokopedia', 'Tokopedia', tokopediaIcon],
  ['shopee', 'Shopee', shopeeIcon],
  ['whatsapp', 'WhatsApp', waIcon]
];

/* urutan animasi (ms) */
const T = { line: 90, pop: 380, popStep: 110, find: 760 };

/**
 * Tombol "Hitung kebutuhan" + "Reset". Setelah dihitung, garis tergambar dari tombol ke ikon
 * Tokopedia, Shopee dan WhatsApp, lalu tombol "Find Us!" meluncur masuk.
 * Lebar >= 36rem: ikon bertumpuk di kanan tombol (seperti mockup); lebih sempit: kipas ke bawah.
 */
export default function ActionFan() {
  const { calc, st, calcRev, computing, stale, hitung, reset, refs } = useCalc();
  const { goTo } = useScroll();
  const toast = useToast();
  const open = Boolean(calc);
  const wrapRef = useRef(null);
  const btnBoxRef = useRef(null);
  const colRef = useRef(null);
  const slotRefs = useRef([]);
  const last = useRef({ h: 0, top: 0 });
  const [geo, setGeo] = useState(null);
  const [hover, setHover] = useState(-1);
  const calm = prefersReducedMotion();

  /* ukur posisi tombol & ikon -> jalur garis penghubung */
  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    // tinggi & posisi kolom tombol berubah saat kipas terbuka: animasikan dari posisi lama (FLIP)
    const h = wrap.offsetHeight, top = colRef.current ? colRef.current.offsetTop : 0;
    if (!calm && last.current.h && last.current.h !== h && wrap.animate) {
      wrap.animate([{ height: `${last.current.h}px` }, { height: `${h}px` }], { duration: 480, easing: 'cubic-bezier(.2,.8,.2,1)' });
      if (colRef.current && last.current.top !== top) {
        colRef.current.animate([{ transform: `translateY(${last.current.top - top}px)` }, { transform: 'none' }], {
          duration: 480,
          easing: 'cubic-bezier(.2,.8,.2,1)'
        });
      }
    }
    last.current = { h, top };
    if (!open) {
      setGeo(null);
      return;
    }
    const measure = () => {
      const wr = wrap.getBoundingClientRect();
      const br = btnBoxRef.current.getBoundingClientRect();
      const slots = slotRefs.current.filter(Boolean).map((el) => el.getBoundingClientRect());
      if (slots.length < LINKS.length) return;
      const side = slots[0].left >= br.right - 1;
      const paths = slots.map((ir) => {
        if (side) {
          const ax = br.right - wr.left + 4, ay = br.top + br.height / 2 - wr.top;
          const tx = ir.left - wr.left - 7, ty = ir.top + ir.height / 2 - wr.top;
          const dx = (tx - ax) * 0.55;
          return `M${ax.toFixed(1)} ${ay.toFixed(1)}C${(ax + dx).toFixed(1)} ${ay.toFixed(1)} ${(tx - dx).toFixed(1)} ${ty.toFixed(1)} ${tx.toFixed(1)} ${ty.toFixed(1)}`;
        }
        const ax = br.left + br.width / 2 - wr.left, ay = br.bottom - wr.top + 4;
        const tx = ir.left + ir.width / 2 - wr.left, ty = ir.top - wr.top - 7;
        const dy = (ty - ay) * 0.55;
        return `M${ax.toFixed(1)} ${ay.toFixed(1)}C${ax.toFixed(1)} ${(ay + dy).toFixed(1)} ${tx.toFixed(1)} ${(ty - dy).toFixed(1)} ${tx.toFixed(1)} ${ty.toFixed(1)}`;
      });
      setGeo({ w: wr.width, h: wr.height, paths });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(wrap);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, calcRev]);

  const hrefOf = (k) => {
    if (k === 'whatsapp') return storeWaLink(CONFIG.tautan.whatsapp || CONFIG.whatsapp, calc && calc.r, { ...(calc ? calc.st : st), nama: st.nama, hp: st.hp });
    return String(CONFIG.tautan[k] || '').trim() || null;
  };

  const onLink = (e, k, name) => {
    if (!hrefOf(k)) {
      e.preventDefault();
      toast(`Tautan ${name} belum tersedia.`);
    }
  };

  /* Find Us: ke peta cabang di halaman ini, atau ke halaman lengkap / Google Maps */
  const peta = document.getElementById('lokasi');
  const findHref = peta ? '#lokasi' : import.meta.env.MODE !== 'kalkulator' ? './index.html#lokasi' : String(CONFIG.tautan.maps || '').trim() || null;
  const onFind = (e) => {
    const target = document.getElementById('peta-3d') || document.getElementById('lokasi');
    if (target) {
      e.preventDefault();
      goTo(target); // langsung ke kartu peta agar peta terlihat penuh di bawah header
      window.dispatchEvent(new CustomEvent('tbx:findus'));
      return;
    }
    if (!findHref) {
      e.preventDefault();
      toast('Lokasi toko belum tersedia.');
    }
  };

  const label = computing ? 'Menghitung…' : stale ? 'Hitung ulang' : 'Hitung kebutuhan';

  return (
    <div className="@container mt-[22px]">
      <div
        ref={wrapRef}
        className={cx(
          'relative flex flex-col',
          open && '@xl:flex-row @xl:items-center @xl:py-1'
        )}
      >
        {/* tombol */}
        <div ref={colRef} className={cx('flex gap-2.5', open ? '@xl:w-[220px] @xl:flex-none @xl:flex-col' : 'flex-wrap')}>
          <span ref={btnBoxRef} className={cx('relative flex max-xs:flex-auto', open && 'flex-auto @xl:flex-none')}>
            {stale && !computing && (
              <i aria-hidden="true" className="stale-ring pointer-events-none absolute -inset-[3px] rounded-[17px] border-2 border-gold" />
            )}
            <Button
              ref={refs.hitung}
              variant="blue"
              onClick={hitung}
              aria-busy={computing}
              className={cx('relative w-full', open && '@xl:w-[220px]')}
            >
              {computing ? (
                <i aria-hidden="true" className="size-[18px] animate-spin rounded-full border-2 border-white/35 border-t-white" />
              ) : (
                <Icon name="calc" />
              )}
              {label}
            </Button>
          </span>
          <Button variant="line" onClick={reset} className={cx('max-xs:flex-auto', open && '@xl:w-full')}>
            <Icon name="reset" />
            Reset
          </Button>
        </div>

        {open && (
          <>
            {/* garis penghubung */}
            {geo && (
              <svg
                key={`l${calcRev}`}
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 overflow-visible"
                width={geo.w}
                height={geo.h}
                viewBox={`0 0 ${geo.w} ${geo.h}`}
              >
                {geo.paths.map((d, i) => (
                  <path
                    key={i}
                    d={d}
                    pathLength="1"
                    fill="none"
                    strokeLinecap="round"
                    className={cx('fan-line transition-[stroke,stroke-width] duration-200', hover === i ? 'stroke-accent [stroke-width:2.4]' : 'stroke-navy/45 [stroke-width:1.5]')}
                    style={{ '--d': `${i * T.line}ms` }}
                  />
                ))}
                {!calm &&
                  geo.paths.map((d, i) => (
                    <circle key={`s${i}`} r="3.2" fill="#e9b949" opacity="0">
                      <animateMotion dur="1.4s" begin={`${1.5 + i * 0.35}s;s${calcRev}x${i}.end+2.2s`} id={`s${calcRev}x${i}`} path={d} fill="freeze" />
                      <animate attributeName="opacity" dur="1.4s" begin={`${1.5 + i * 0.35}s;s${calcRev}x${i}.end+2.2s`} values="0;1;1;0" keyTimes="0;.15;.8;1" />
                    </circle>
                  ))}
              </svg>
            )}

            <div key={`c${calcRev}`} className="contents">
              {/* ikon toko */}
              <ul className="mt-[62px] flex justify-center gap-[clamp(16px,6vw,30px)] @xl:mt-0 @xl:ml-[clamp(44px,9cqi,92px)] @xl:flex-col @xl:gap-3.5">
                {LINKS.map(([k, name, src], i) => {
                  const href = hrefOf(k);
                  return (
                    <li key={k} ref={(el) => { slotRefs.current[i] = el; }} className="relative size-[64px] @xl:size-[66px]">
                      <span className="fan-pop block size-full" style={{ '--d': `${T.pop + i * T.popStep}ms` }}>
                        <span className="fan-float block size-full" style={{ '--f': `${i * -1.1}s` }}>
                        <a
                          href={href || '#'}
                          target={href ? '_blank' : undefined}
                          rel={href ? 'noopener' : undefined}
                          aria-label={k === 'whatsapp' ? 'Pesan lewat WhatsApp' : `Kunjungi Terbaix di ${name}`}
                          onClick={(e) => onLink(e, k, name)}
                          onMouseEnter={() => setHover(i)}
                          onMouseLeave={() => setHover(-1)}
                          onFocus={() => setHover(i)}
                          onBlur={() => setHover(-1)}
                          className={
                            'group relative grid size-full place-items-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#f4f5f8,#dcdfe6)] ' +
                            'shadow-[inset_0_-3px_6px_rgba(15,20,66,.08),0_8px_18px_-10px_rgba(15,20,66,.45)] outline-offset-4 ' +
                            'transition-[transform,box-shadow] duration-250 ease-soft hover:scale-110 hover:shadow-[0_14px_26px_-10px_rgba(15,20,66,.5)] focus-visible:scale-110'
                          }
                        >
                          <img src={src} alt="" width="192" height="192" className="size-[46px] drop-shadow-[0_3px_3px_rgba(0,0,0,.18)] @xl:size-[48px]" />
                          <span
                            aria-hidden="true"
                            className={
                              'pointer-events-none absolute -top-8 left-1/2 -translate-x-1/2 translate-y-1 rounded-lg bg-ink px-2.5 py-1 text-[12px] font-bold whitespace-nowrap text-white opacity-0 ' +
                              'transition-[opacity,translate] duration-200 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100'
                            }
                          >
                            {name}
                          </span>
                        </a>
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ul>

              {/* Find Us */}
              <div className="fan-slide mt-6 grid justify-items-center gap-2 @xl:mt-0 @xl:ml-[clamp(18px,5cqi,44px)] @xl:justify-items-start" style={{ '--d': `${T.find}ms` }}>
                <p className="max-w-[16em] text-center text-[13px] leading-[1.4] text-muted @xl:text-left">
                  Pesan lewat toko online kami, atau kunjungi cabang terdekat.
                </p>
                <a
                  href={findHref || '#'}
                  target={findHref && /^https?:/i.test(findHref) ? '_blank' : undefined}
                  rel={findHref && /^https?:/i.test(findHref) ? 'noopener' : undefined}
                  onClick={onFind}
                  className={
                    'group inline-flex h-[64px] items-center gap-4 rounded-full bg-[linear-gradient(180deg,#eceef3,#dfe2e9)] py-1.5 pr-1.5 pl-6 ' +
                    'text-[19px] font-[650] text-ink no-underline shadow-[0_10px_22px_-14px_rgba(15,20,66,.5)] transition-[transform,box-shadow] duration-250 ease-soft ' +
                    'hover:-translate-y-0.5 hover:shadow-[0_16px_28px_-14px_rgba(15,20,66,.55)]'
                  }
                >
                  Find Us!
                  <span className="relative grid size-[52px] place-items-center overflow-hidden rounded-[14px] bg-white shadow-[0_2px_6px_rgba(15,20,66,.12)]">
                    <i aria-hidden="true" className="pin-ring absolute bottom-[7px] left-1/2 h-[9px] w-[30px] -translate-x-1/2 rounded-[50%] border-2 border-brand-red/55" />
                    <img
                      src={pinIcon}
                      alt=""
                      width="160"
                      height="160"
                      className="pin-drop relative size-[40px] transition-transform duration-300 ease-soft group-hover:-translate-y-1"
                      style={{ '--d': `${T.find + 160}ms` }}
                    />
                  </span>
                </a>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
