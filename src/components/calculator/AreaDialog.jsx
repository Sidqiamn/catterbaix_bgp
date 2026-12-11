import { useCallback, useEffect, useRef, useState } from 'react';
import { useCalc } from '../../context/CalculatorContext.jsx';
import { useScroll } from '../../context/ScrollContext.jsx';
import { AREA, areaInfo, cutWords } from '../../lib/calc.js';
import { cx, f1, inStr, num, prefersReducedMotion } from '../../lib/format.js';
import Button from '../ui/Button.jsx';
import Icon from '../ui/Icon.jsx';
import CutSection from './CutSection.jsx';
import ShapeFigure from './ShapeFigure.jsx';
import { control, field, label, unitTag } from './styles.js';

const SHAPES = Object.keys(AREA);
const SHAPE_ICON = {
  rect: <rect x="5" y="14" width="42" height="24" rx="2.5" />,
  circle: <circle cx="26" cy="26" r="19" />,
  square: <rect x="9" y="9" width="34" height="34" rx="2.5" />
};
const EXAMPLE = { p: 4, l: 3, d: 2, s: 4 };

/** Popup "Hitung luas permukaan": pilih bentuk, isi ukuran, lalu "Pakai luas" */
export default function AreaDialog() {
  const { st, bidang, areaOpen, closeArea, applyArea, setShape, setShapeValue } = useCalc();
  const { lock, unlock } = useScroll();
  const dlgRef = useRef(null);
  const bodyRef = useRef(null);
  const pickRef = useRef(null);
  const fieldsRef = useRef(null);
  const returnRef = useRef(null);
  const closingRef = useRef(false);
  const downOnBackdrop = useRef(false);
  const closeTimer = useRef(0);
  const [closing, setClosing] = useState(false);
  const [openCount, setOpenCount] = useState(0);
  // teks ketikan per kolom ("rect.p"); bila kosong, diambil dari nilai tersimpan
  const [texts, setTexts] = useState({});

  const shape = st.shape;
  const info = areaInfo(st);
  const area = info.gross;
  const vals = shape ? st.shapes[shape] : null;
  const cutting = info.cut > 0 && area != null;

  const focusFirst = useCallback(() => {
    const el = shape ? fieldsRef.current && fieldsRef.current.querySelector('input') : pickRef.current && pickRef.current.querySelector('button');
    if (el) el.focus();
  }, [shape]);

  /* buka / tutup mengikuti state areaOpen */
  useEffect(() => {
    const d = dlgRef.current;
    if (!d) return;
    if (areaOpen) {
      if (d.open) return;
      returnRef.current = document.activeElement;
      closingRef.current = false;
      setClosing(false);
      setTexts({});
      setOpenCount((c) => c + 1);
      if (typeof d.showModal === 'function') d.showModal();
      else d.setAttribute('open', '');
      lock();
      focusFirst();
    } else if (d.open && !closingRef.current) {
      closingRef.current = true;
      setClosing(true);
      closeTimer.current = setTimeout(() => {
        closingRef.current = false;
        setClosing(false);
        if (typeof d.close === 'function') d.close();
        else { d.removeAttribute('open'); d.dispatchEvent(new Event('close')); }
      }, prefersReducedMotion() ? 0 : 180);
    }
    // focusFirst sengaja tidak menjadi dependensi: fokus hanya diatur saat popup dibuka
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [areaOpen, lock]);

  useEffect(() => () => clearTimeout(closeTimer.current), []);

  /* event bawaan <dialog>: Esc dan saat benar-benar tertutup */
  useEffect(() => {
    const d = dlgRef.current;
    const onCancel = (e) => { e.preventDefault(); closeArea(); };
    const onClose = () => {
      closingRef.current = false;
      setClosing(false);
      unlock();
      closeArea();
      const el = returnRef.current;
      if (el && el.focus) el.focus({ preventScroll: true });
    };
    d.addEventListener('cancel', onCancel);
    d.addEventListener('close', onClose);
    return () => {
      d.removeEventListener('cancel', onCancel);
      d.removeEventListener('close', onClose);
    };
  }, [closeArea, unlock]);

  /* isian bentuk muncul dengan gerakan halus */
  useEffect(() => {
    const el = bodyRef.current;
    if (!areaOpen || !shape || !el || !el.animate || prefersReducedMotion()) return;
    el.animate([{ opacity: 0, transform: 'translateY(18px) scale(.98)' }, { opacity: 1, transform: 'none' }], {
      duration: 300,
      easing: 'cubic-bezier(.2,.8,.2,1)'
    });
  }, [shape, openCount, areaOpen]);

  const choose = (k, focusInput) => {
    setShape(k);
    if (focusInput) requestAnimationFrame(() => { const i = fieldsRef.current && fieldsRef.current.querySelector('input'); if (i) i.focus(); });
  };
  const onPickKey = (e) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const i = Math.max(0, SHAPES.indexOf(shape));
    const k = SHAPES[(i + step + SHAPES.length) % SHAPES.length];
    setShape(k);
    const b = pickRef.current && pickRef.current.querySelector(`[data-shape="${k}"]`);
    if (b) b.focus();
  };

  const textOf = (f) => texts[`${shape}.${f}`] ?? (vals[f] > 0 ? inStr(vals[f]) : '');
  const onField = (f, value) => {
    setTexts((t) => ({ ...t, [`${shape}.${f}`]: value }));
    const v = num(value);
    setShapeValue(shape, f, v > 0 ? v : 0);
  };

  const eq = !shape ? 'Pilih bentuk dan isi ukurannya' : area == null ? 'Isi ukuran untuk melihat luasnya' : `${AREA[shape].eq(vals)} = ${f1(area)} m²`;
  const share = cutting && !info.over ? Math.max(0, Math.min(100, (info.net / area) * 100)) : 100;

  return (
    <dialog
      ref={dlgRef}
      aria-labelledby="dlgTitle"
      aria-describedby="dlgDesc"
      data-lenis-prevent=""
      onPointerDown={(e) => { downOnBackdrop.current = e.target === dlgRef.current; }}
      onClick={(e) => { if (e.target === dlgRef.current && downOnBackdrop.current) closeArea(); }}
      className={cx(
        'm-auto max-h-[calc(100dvh_-_32px)] w-[min(720px,calc(100vw_-_32px))] max-w-[calc(100vw_-_32px)] overflow-auto overscroll-contain',
        'rounded-3xl border-0 bg-white p-0 text-ink shadow-[0_40px_80px_-24px_rgba(5,7,31,.6)]',
        'backdrop:bg-[rgba(5,7,31,.58)] backdrop:backdrop-blur-[3px]',
        'max-sm:mx-0 max-sm:mt-auto max-sm:mb-0 max-sm:max-h-[92dvh] max-sm:w-full max-sm:max-w-full max-sm:rounded-b-none',
        closing
          ? 'animate-dlg-out backdrop:animate-fade-out max-sm:animate-sheet-out'
          : 'open:animate-dlg-in open:backdrop:animate-fade-in max-sm:open:animate-sheet-in'
      )}
    >
      <form
        noValidate
        onSubmit={(e) => { e.preventDefault(); applyArea(); }}
        className="m-0 grid gap-[18px] p-6 max-sm:px-4 max-sm:pt-5 max-sm:pb-[calc(16px_+_env(safe-area-inset-bottom))]"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 id="dlgTitle" className="text-[22px] font-bold max-sm:text-xl">
              Hitung luas permukaan
              {bidang.count > 1 && (
                <span className="ml-2 inline-block translate-y-[-2px] rounded-full bg-[#eceefc] px-2.5 py-1 align-middle font-sans text-[13px] font-bold text-accent">
                  Bidang {bidang.active + 1}
                </span>
              )}
            </h3>
            <p id="dlgDesc" className="mt-1 text-[14.5px] text-muted">
              Pilih bentuk bidang, isi ukurannya dalam meter, lalu kurangi jendela, pintu atau bagian lain yang tidak dicat.
            </p>
          </div>
          <button
            type="button"
            aria-label="Tutup"
            onClick={closeArea}
            className="grid size-11 flex-none place-items-center rounded-xl border border-line bg-white text-muted hover:border-accent hover:text-ink"
          >
            <Icon name="x" />
          </button>
        </div>

        <div ref={pickRef} role="radiogroup" aria-label="Bentuk bidang" onKeyDown={onPickKey} className="grid grid-cols-3 gap-2.5">
          {SHAPES.map((k) => (
            <button
              key={k}
              type="button"
              role="radio"
              data-shape={k}
              aria-checked={shape === k}
              onClick={() => choose(k, true)}
              className={
                'grid min-h-11 justify-items-center gap-2 rounded-2xl border-[1.5px] border-line bg-field px-2 pt-4 pb-3.5 text-center text-[14.5px] leading-[1.2] font-[650] text-ink ' +
                'transition-[border-color,background-color,box-shadow] duration-200 hover:border-[#7b8ce6] ' +
                'aria-checked:border-accent aria-checked:bg-[#eceefc] aria-checked:ring-3 aria-checked:ring-accent/16 ' +
                'max-sm:px-1 max-sm:py-3 max-sm:text-[13.5px]'
              }
            >
              <svg viewBox="0 0 52 52" aria-hidden="true" fill="rgba(43,68,220,.14)" stroke="#2b44dc" strokeWidth="2.2" strokeLinejoin="round" className="size-[52px] max-sm:size-10">
                {SHAPE_ICON[k]}
              </svg>
              {AREA[k].t}
            </button>
          ))}
        </div>

        {!shape ? (
          <p className="rounded-2xl border border-dashed border-line bg-field p-[18px] text-center text-[14.5px] text-muted">
            Pilih salah satu bentuk di atas untuk mulai mengisi ukuran.
          </p>
        ) : (
          <div ref={bodyRef} className="grid grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] items-center gap-[18px] max-sm:grid-cols-1 max-sm:gap-3.5">
            <svg viewBox="0 0 320 180" aria-hidden="true" className="block aspect-[320/180] h-auto w-full rounded-2xl border border-line bg-field">
              <ShapeFigure shape={shape} v={vals} cuts={st.cutOn ? st.cuts : []} />
            </svg>
            <div ref={fieldsRef} className="grid gap-3">
              {AREA[shape].f.map(([f, lab]) => {
                const t = textOf(f);
                const bad = t.trim() !== '' && !(num(t) > 0);
                return (
                  <div key={`${shape}.${f}`} className={field}>
                    <label htmlFor={`ar-${f}`} className={label}>{lab}</label>
                    <span className="relative block">
                      <input
                        id={`ar-${f}`}
                        inputMode="decimal"
                        autoComplete="off"
                        placeholder={`contoh ${EXAMPLE[f]}`}
                        value={t}
                        aria-invalid={bad}
                        onChange={(e) => onField(f, e.target.value)}
                        className={cx(control, 'pr-10')}
                      />
                      <i className={unitTag}>m</i>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {shape && <CutSection key={openCount} />}

        <div aria-live="polite" className="rounded-2xl bg-[linear-gradient(170deg,#18207a,#0e1356)] px-[18px] py-3.5 text-white">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <span className="block text-[13.5px] font-[650] text-frost/80">{cutting ? 'Luas dicat' : 'Luas permukaan'}</span>
              {cutting ? (
                <>
                  <small className="mt-[3px] block text-[13px] text-frost/70 tabular-nums">Luas bidang {eq}</small>
                  <small className="mt-0.5 block text-[13px] text-frost/70 tabular-nums">
                    Dikurangi {cutWords(st.cuts) || 'bagian tidak dicat'} = −{f1(info.cut)} m²
                  </small>
                </>
              ) : (
                <small className="mt-[3px] block text-[13px] text-frost/70">{eq}</small>
              )}
            </div>
            <b className="flex-none font-display text-[28px] leading-none font-extrabold tracking-[-.02em] whitespace-nowrap max-xs:text-[25px]">
              {area == null ? '–' : info.over ? '0 m²' : `${f1(cutting ? info.net : area)} m²`}
            </b>
          </div>
          {cutting && !info.over && (
            <div className="mt-3">
              <div className="h-1.5 overflow-hidden rounded-full bg-[repeating-linear-gradient(135deg,rgba(255,255,255,.18)_0_4px,rgba(255,255,255,.06)_4px_8px)]">
                <div className="h-full rounded-full bg-gold" style={{ width: `${share}%` }} />
              </div>
              <span className="mt-1.5 block text-[12px] text-frost/65">
                {Math.round(share)}% dari luas bidang dicat, {Math.round(100 - share)}% tidak dicat
              </span>
            </div>
          )}
          {info.over && (
            <p role="alert" className="mt-2.5 rounded-lg bg-[#ff5a5a]/16 px-2.5 py-2 text-[13px] leading-[1.4] font-semibold text-[#ffd2d2]">
              Pengurangan ({f1(info.cut)} m²) sama atau lebih besar dari luas bidang ({f1(area)} m²). Periksa ukurannya.
            </p>
          )}
        </div>

        <div className="flex flex-wrap justify-end gap-2.5">
          <Button variant="line" onClick={closeArea} className="max-sm:flex-1">Batal</Button>
          <Button variant="blue" type="submit" disabled={!info.ok} className="max-sm:flex-1">
            <Icon name="check" />
            Pakai luas
          </Button>
        </div>
      </form>
    </dialog>
  );
}
