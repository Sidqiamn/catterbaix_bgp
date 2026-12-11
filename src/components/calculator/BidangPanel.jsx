import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useCalc } from '../../context/CalculatorContext.jsx';
import { bidangName, bidangShort } from '../../lib/calc.js';
import { cx, fs, prefersReducedMotion } from '../../lib/format.js';
import Icon from '../ui/Icon.jsx';
import BidangFields from './BidangFields.jsx';

const EASE = 'cubic-bezier(.2,.8,.2,1)';

/** Penomoran "2/3": angka bidang bergulir naik (maju) atau turun (mundur); total "meletup" saat berubah */
function Counter({ cur, total, dir }) {
  return (
    <div aria-hidden="true" className="bidang-count">
      <span className="bidang-count-cur">
        <span key={cur} className={dir < 0 ? 'count-in-down' : 'count-in-up'}>{cur}</span>
      </span>
      <i className="bidang-count-slash" />
      <span className="bidang-count-tot">
        <span key={total} className="count-pop">{total}</span>
      </span>
    </div>
  );
}

/** Panah bulat ke bidang sebelumnya / berikutnya */
function NavArrow({ d, onClick, label, className, side }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={cx('bidang-nav', d < 0 ? 'is-prev' : 'is-next', side && 'is-side', className)}
    >
      <Icon name="arrow" className={cx('bidang-nav-icon size-5', d < 0 && 'rotate-180')} />
    </button>
  );
}

/** Tombol "Tambahkan bidang" dengan efek kilau dan riak saat diklik */
function AddButton({ count, max, onAdd }) {
  const rippleRef = useRef(null);
  const full = count >= max;
  const onDown = (e) => {
    const el = rippleRef.current;
    if (!el || !el.animate || prefersReducedMotion()) return;
    const r = e.currentTarget.getBoundingClientRect();
    el.style.left = `${e.clientX - r.left}px`;
    el.style.top = `${e.clientY - r.top}px`;
    el.animate(
      [{ transform: 'translate(-50%,-50%) scale(0)', opacity: 0.45 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 0 }],
      { duration: 650, easing: 'cubic-bezier(.2,.7,.2,1)' }
    );
  };
  return (
    <button type="button" onPointerDown={onDown} onClick={onAdd} disabled={full} className="add-bidang group">
      <span ref={rippleRef} aria-hidden="true" className="add-bidang-ripple" />
      <span aria-hidden="true" className="add-bidang-orb">
        <Icon name="plus" className="size-5" />
      </span>
      <span className="grid min-w-0 text-left">
        <b className="text-[15px] leading-tight font-bold">{full ? `Maksimal ${max} bidang` : 'Tambahkan bidang'}</b>
        <small className="mt-0.5 text-[12.5px] leading-snug font-medium text-muted">
          {count > 1 ? 'Semua bidang dijumlahkan dalam satu ringkasan' : 'Dinding lain, plafon atau lantai dihitung sekaligus'}
        </small>
      </span>
      {count > 1 && (
        <span aria-hidden="true" className="ml-auto flex-none rounded-full bg-white/80 px-2.5 py-1 text-[12px] font-bold text-accent tabular-nums max-xs:hidden">
          {count}/{max}
        </span>
      )}
    </button>
  );
}

/**
 * Bagian bidang di langkah "Informasi proyek".
 * - Satu bidang: isian tampil seperti biasa + tombol "Tambahkan bidang".
 * - Beberapa bidang: bingkai dengan penomoran 1/N, panah kiri/kanan, titik bernomor untuk lompat,
 *   geser (usap) di ponsel, dan tombol hapus bidang (bisa diurungkan).
 */
export default function BidangPanel() {
  const { st, bidang, goBidang, addBidang, removeBidang, refs } = useCalc();
  const { list, active, count, max } = bidang;
  const multi = count > 1;
  const slideRef = useRef(null);
  const sweepRef = useRef(null);
  const frameRef = useRef(null);
  const railRef = useRef(null);
  const focusNext = useRef(false);
  const [announce, setAnnounce] = useState('');

  /* arah perpindahan (maju = 1, mundur = -1) dihitung dari bidang yang terakhir tampil */
  const last = useRef({ id: st.id, idx: active, dir: 1, multi });
  let dir = last.current.dir;
  if (last.current.id !== st.id) {
    const oldIdx = list.findIndex((b) => b.id === last.current.id);
    dir = oldIdx >= 0 ? (active > oldIdx ? 1 : -1) : active >= last.current.idx ? 1 : -1;
  }

  useLayoutEffect(() => {
    const prev = last.current;
    const changed = prev.id !== st.id;
    const becameMulti = multi && !prev.multi;
    last.current = { id: st.id, idx: active, dir, multi };
    if (!changed) return;
    setAnnounce(`Bidang ${active + 1} dari ${count}: ${bidangName(st)}${st.luas > 0 ? `, ${fs(st.luas)} m²` : ''}`);
    if (focusNext.current) {
      focusNext.current = false;
      requestAnimationFrame(() => refs.luas.current && refs.luas.current.focus({ preventScroll: true }));
    }
    if (prefersReducedMotion()) return;
    const slide = slideRef.current, sweep = sweepRef.current, frame = frameRef.current;
    if (slide && slide.animate) {
      slide.animate(
        [
          { opacity: 0, transform: `translateX(${dir * 56}px)`, filter: 'blur(5px)' },
          { opacity: 1, transform: 'none', filter: 'blur(0)' }
        ],
        { duration: 480, easing: EASE }
      );
    }
    // pita biru menyapu seperti rol cat, searah perpindahan
    if (sweep && sweep.animate) {
      sweep.animate(
        [
          { transform: `translateX(${dir > 0 ? '-170%' : '170%'})`, opacity: 0 },
          { opacity: 1, offset: 0.35 },
          { transform: `translateX(${dir > 0 ? '170%' : '-170%'})`, opacity: 0 }
        ],
        { duration: 720, easing: 'cubic-bezier(.45,.05,.25,1)' }
      );
    }
    if (becameMulti && frame && frame.animate) {
      frame.animate([{ opacity: 0.4, transform: 'scale(.985)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: EASE });
    }
    // titik bidang aktif tetap terlihat bila deretnya bisa digulir
    const pill = railRef.current && railRef.current.querySelector('[aria-selected="true"]');
    if (pill && pill.scrollIntoView) pill.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [st.id]);

  /* rapikan fokus bila tombol yang sedang fokus hilang (mis. panah di bidang terakhir) */
  useEffect(() => {
    if (document.activeElement !== document.body || !frameRef.current || !multi) return;
    const t = [...frameRef.current.querySelectorAll('.bidang-nav:not(:disabled)')].find((b) => b.offsetParent !== null);
    if (t) t.focus({ preventScroll: true });
  }, [active, multi]);

  const go = (i) => goBidang(i);
  const prev = () => go(active - 1);
  const next = () => go(active + 1);
  const onAdd = () => {
    const id = addBidang();
    if (id) focusNext.current = true;
  };

  /* panah keyboard di deret titik bidang */
  const onRailKey = (e) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1, Home: -99, End: 99 }[e.key];
    if (!step) return;
    e.preventDefault();
    const i = Math.max(0, Math.min(count - 1, active + step));
    go(i);
    requestAnimationFrame(() => {
      const b = railRef.current && railRef.current.querySelector(`[data-i="${i}"]`);
      if (b) b.focus();
    });
  };

  /* usap ke kiri/kanan di ponsel untuk berpindah bidang */
  const swipe = useRef(null);
  const onPointerDown = (e) => {
    if (!multi || e.pointerType !== 'touch' || e.target.closest('input[type="range"], select, [data-noswipe]')) return;
    swipe.current = { x: e.clientX, y: e.clientY };
  };
  const onPointerUp = (e) => {
    const s = swipe.current;
    swipe.current = null;
    if (!s) return;
    const dx = e.clientX - s.x, dy = e.clientY - s.y;
    if (Math.abs(dx) > 64 && Math.abs(dx) > Math.abs(dy) * 1.6) {
      if (dx < 0 && active < count - 1) next();
      else if (dx > 0 && active > 0) prev();
    }
  };

  const fields = <BidangFields key={st.id} />;

  return (
    <div className="mt-4 grid gap-3.5">
      {multi ? (
        <section ref={frameRef} aria-label="Bidang yang dicat" className="bidang-frame">
          <div className="flex items-center gap-3.5">
            <Counter cur={active + 1} total={count} dir={dir} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[11.5px] leading-none font-bold tracking-[.09em] whitespace-nowrap text-accent uppercase">Bidang {active + 1} dari {count}</p>
              <p className="mt-1.5 truncate text-[15px] leading-tight font-[650] text-ink">
                <span className="max-xs:hidden">{bidangName(st)}</span>
                <span className="xs:hidden">{bidangShort(st)}</span>
                {st.luas > 0 && <span className="font-medium text-muted"> · {fs(st.luas)} m²</span>}
              </p>
            </div>
            <button
              type="button"
              onClick={() => removeBidang(st.id)}
              aria-label={`Hapus bidang ${active + 1}`}
              className="inline-flex h-10 flex-none items-center gap-1.5 rounded-xl border border-line bg-white px-3 text-[13px] font-[650] text-muted transition-colors hover:border-err hover:text-err max-xs:w-10 max-xs:justify-center max-xs:px-0"
            >
              <Icon name="trash" className="size-[17px]" />
              <span className="max-xs:hidden">Hapus</span>
            </button>
          </div>

          {/* titik bernomor: lompat langsung ke bidang; garis biru terisi sampai bidang aktif */}
          <div className="flex items-center gap-3">
            <div
              ref={railRef}
              role="tablist"
              aria-label="Daftar bidang"
              onKeyDown={onRailKey}
              className="bidang-rail min-w-0 flex-1"
            >
              <div className="bidang-rail-inner" style={{ '--fill': count > 1 ? active / (count - 1) : 0 }}>
                <i aria-hidden="true" className="bidang-rail-track" />
              {list.map((b, i) => (
                <button
                  key={b.id}
                  id={`btab-${b.id}`}
                  type="button"
                  role="tab"
                  data-i={i}
                  data-filled={b.luas > 0}
                  aria-selected={i === active}
                  aria-controls="bidangPanel"
                  tabIndex={i === active ? 0 : -1}
                  title={`Bidang ${i + 1}: ${bidangName(b)}${b.luas > 0 ? `, ${fs(b.luas)} m²` : ', luas belum diisi'}`}
                  onClick={() => go(i)}
                  className="bidang-pill"
                >
                  {i + 1}
                </button>
              ))}
              </div>
            </div>
            {/* panah di ponsel (di layar lebar panah ada di sisi bingkai) */}
            <div className="flex flex-none gap-1.5 sm:hidden">
              <button type="button" aria-label="Bidang sebelumnya" disabled={active === 0} onClick={prev} className="bidang-nav is-prev is-mini">
                <Icon name="arrow" className="bidang-nav-icon size-[18px] rotate-180" />
              </button>
              <button type="button" aria-label="Bidang berikutnya" disabled={active === count - 1} onClick={next} className="bidang-nav is-next is-mini">
                <Icon name="arrow" className="bidang-nav-icon size-[18px]" />
              </button>
            </div>
          </div>

          <div className="relative" onPointerDown={onPointerDown} onPointerUp={onPointerUp} onPointerCancel={() => { swipe.current = null; }} style={{ touchAction: 'pan-y pinch-zoom' }}>
            <div aria-hidden="true" className="pointer-events-none absolute -inset-x-2 -inset-y-1 overflow-hidden rounded-2xl">
              <i ref={sweepRef} className="bidang-sweep" />
            </div>
            <div ref={slideRef} id="bidangPanel" role="tabpanel" aria-labelledby={`btab-${st.id}`} className="relative">
              {fields}
            </div>
            {/* panah di sisi bingkai (layar lebar), seperti korsel */}
            {active > 0 && <NavArrow key={`p${count}`} d={-1} side onClick={prev} label={`Bidang sebelumnya (${active})`} className="max-sm:hidden" />}
            {active < count - 1 && <NavArrow key={`n${count}`} d={1} side onClick={next} label={`Bidang berikutnya (${active + 2})`} className="max-sm:hidden" />}
          </div>
        </section>
      ) : (
        <div ref={slideRef}>{fields}</div>
      )}

      <AddButton count={count} max={max} onAdd={onAdd} />
      <p className="sr-only" aria-live="polite">{announce}</p>
    </div>
  );
}
