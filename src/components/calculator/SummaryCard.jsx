import { useEffect, useLayoutEffect, useRef } from 'react';
import emberSm from '../../assets/img/ember-sm.webp';
import { CONFIG } from '../../config.js';
import { useCalc } from '../../context/CalculatorContext.jsx';
import { howSteps, lossText, packWords } from '../../lib/calc.js';
import { cx, f0, f1, fs, prefersReducedMotion } from '../../lib/format.js';
import Button from '../ui/Button.jsx';
import Icon from '../ui/Icon.jsx';

/** Angka luas yang "menghitung" ke nilai baru */
function useCountTo(ref, to) {
  const shown = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const from = shown.current == null ? to : shown.current;
    if (prefersReducedMotion() || Math.abs(to - from) < 0.05) {
      shown.current = to;
      el.textContent = fs(to);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - t0) / 520);
      const e = 1 - (1 - k) ** 3;
      shown.current = from + (to - from) * e;
      el.textContent = fs(k < 1 ? shown.current : to);
      if (k < 1) raf = requestAnimationFrame(step);
      else shown.current = to;
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [ref, to]);
}

function PackGroup({ n, big, caption }) {
  return (
    <div className="grid justify-items-center gap-1.5">
      <div className="flex h-[104px] items-end">
        {Array.from({ length: Math.min(n, 3) }, (_, i) => (
          <img
            key={i}
            src={emberSm}
            alt=""
            width="233"
            height="300"
            className={cx(
              'w-auto drop-shadow-[0_10px_10px_rgba(0,0,0,.35)]',
              big ? 'h-[104px]' : 'h-[66px]',
              i > 0 && (big ? '-ml-[46px]' : '-ml-7')
            )}
          />
        ))}
      </div>
      <div className="flex items-baseline gap-1.5 text-[13.5px] text-frost/75">
        <b className="font-display text-lg leading-none font-bold text-white">{n} ×</b>
        {caption}
      </div>
    </div>
  );
}

const Row = ({ k, v }) => (
  <div className="flex justify-between gap-3 border-b border-white/10 py-2.5 text-[14.5px]">
    <dt className="text-frost/72">{k}</dt>
    <dd className="m-0 font-bold whitespace-nowrap tabular-nums">{v}</dd>
  </div>
);

export default function SummaryCard() {
  const { st, r, pickPack, simpan, refs } = useCalc();
  const areaRef = useRef(null);
  const pkRef = useRef(null);
  const optRefs = useRef({});
  const has = r.area > 0;
  const many = has && r.opts.length > 1;
  const [PAIL, GALON] = CONFIG.namaKemasan;
  const [KG_PAIL, KG_GALON] = CONFIG.kemasan;

  useCountTo(areaRef, r.area);

  /* gambar ember berganti dengan gerakan halus */
  const pkSig = has ? `${r.n25}-${r.n5}` : 'empty';
  const firstPk = useRef(true);
  useEffect(() => {
    if (firstPk.current) { firstPk.current = false; return; }
    const el = pkRef.current;
    if (el && el.animate && !prefersReducedMotion()) {
      el.animate([{ opacity: 0.35, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], {
        duration: 420,
        easing: 'cubic-bezier(.2,.7,.2,1)'
      });
    }
  }, [pkSig]);

  const choose = (key) => {
    pickPack(key);
    const b = optRefs.current[key];
    if (b) b.focus();
  };
  const onOptKey = (e) => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const i = r.opts.findIndex((o) => o === r.sel);
    const next = r.opts[(i + step + r.opts.length) % r.opts.length];
    if (next) choose(next.key);
  };

  return (
    <aside id="sum" ref={refs.sum} aria-labelledby="sumTitle" className="sticky top-[92px] max-md:static max-md:order-first">
      <div
        ref={refs.sumCard}
        className={
          'bg-summary relative overflow-hidden rounded-3xl px-6 pt-[26px] pb-[22px] text-white shadow-[0_30px_60px_-30px_rgba(10,14,70,.7)] ' +
          'after:pointer-events-none after:absolute after:-top-10 after:-right-[60px] after:size-[220px] after:rounded-full after:border-[1.5px] after:border-gold/25'
        }
      >
        <div className="flex items-center justify-between gap-3">
          <h3 id="sumTitle" className="text-lg font-semibold">Ringkasan kebutuhan</h3>
          <span className="inline-flex items-center gap-[7px] text-[12.5px] font-[650] text-frost/75">
            <i className="size-2 rounded-full bg-[#56e39f] shadow-[0_0_0_4px_rgba(86,227,159,.18)]" />
            Langsung
          </span>
        </div>

        <div
          aria-live="polite"
          className="mt-4 flex items-baseline gap-2 font-display text-[clamp(48px,4.8vw,64px)] leading-none font-extrabold tracking-[-.03em] tabular-nums"
        >
          <span ref={areaRef} />
          <small className="font-display text-[22px] leading-none font-bold tracking-normal text-frost/80">m²</small>
        </div>
        <p className="mt-1.5 text-sm text-frost/70">Total luas dicat</p>

        <div
          ref={pkRef}
          className="mt-[18px] flex min-h-[150px] items-end justify-center gap-7 rounded-[18px] border border-white/8 bg-linear-to-b from-white/3 to-white/8 px-2.5 pt-4 pb-3"
        >
          {has ? (
            <>
              {r.n25 > 0 && <PackGroup n={r.n25} big caption={`${PAIL} ${KG_PAIL} kg`} />}
              {r.n5 > 0 && <PackGroup n={r.n5} caption={`${GALON} ${KG_GALON} kg`} />}
            </>
          ) : (
            <p className="self-center text-sm text-frost/60">Isi luas permukaan untuk mulai menghitung</p>
          )}
        </div>
        <p aria-live="polite" className="mt-3.5 text-center text-base leading-[1.4] font-semibold">
          {has ? `Butuh ${packWords(r)}` : 'Belum ada kebutuhan cat'}
        </p>

        {many && (
          <>
            <p id="optsH" className="mt-[18px] text-sm leading-[1.2] font-semibold text-frost/85">Pilihan kemasan</p>
            <div role="radiogroup" aria-labelledby="optsH" onKeyDown={onOptKey} className="mt-2.5 grid gap-2">
              {r.opts.map((o) => (
                <button
                  key={o.key}
                  ref={(n) => { optRefs.current[o.key] = n; }}
                  type="button"
                  role="radio"
                  aria-checked={o === r.sel}
                  onClick={() => choose(o.key)}
                  className={
                    'group grid min-h-14 w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-[14px] border border-white/16 bg-white/5 px-3.5 py-2.5 ' +
                    'text-left text-white transition-colors duration-200 hover:border-white/34 ' +
                    'aria-checked:border-gold aria-checked:bg-gold/12'
                  }
                >
                  <span
                    aria-hidden="true"
                    className={
                      'grid size-[18px] place-items-center rounded-full border-2 border-white/50 group-aria-checked:border-gold ' +
                      'after:size-2 after:rounded-full after:bg-gold after:opacity-0 group-aria-checked:after:opacity-100'
                    }
                  />
                  <span>
                    <b className="block text-[15px] leading-[1.3] font-[650]">{packWords(o)}</b>
                    <small className="mt-0.5 block text-[12.5px] text-frost/70">
                      Total {f0(o.kg)} kg · sisa ± {f1(Math.max(0, o.sisa))} kg
                    </small>
                  </span>
                  {o.key === 'best' && (
                    <em className="rounded-full bg-gold/18 px-[9px] py-1 text-[11.5px] font-bold whitespace-nowrap text-gold-2 not-italic">
                      Rekomendasi
                    </em>
                  )}
                </button>
              ))}
            </div>
          </>
        )}

        <h4 className="mt-5 font-sans text-[15px] leading-[1.2] font-semibold text-frost/85">Rincian perhitungan</h4>
        <dl className="mt-2">
          <Row k="Kebutuhan cat" v={has ? `${f1(r.totLo)} – ${f1(r.totHi)} kg` : '–'} />
          <Row k="Total kemasan" v={has ? `${f0(r.kg)} kg` : '–'} />
          <Row k="Perkiraan sisa" v={has ? `± ${f1(Math.max(0, r.sisa))} kg` : '–'} />
          <Row k="Loss factor" v={lossText(st, r)} />
        </dl>

        <details className="group mt-3 text-[13.5px] text-frost/80">
          <summary className="flex list-none items-center gap-1.5 py-2 font-[650] text-gold-2 [&::-webkit-details-marker]:hidden">
            Lihat cara menghitung
            <Icon name="chev" className="size-4 transition-transform duration-250 group-open:rotate-180" />
          </summary>
          <ol className="mt-1.5 mb-1 grid list-decimal gap-1.5 pl-5 leading-normal">
            {has ? (
              howSteps(r, st).map((parts, i) => (
                <li key={i}>
                  {parts.map((p, j) => (typeof p === 'string' ? p : <b key={j}>{p.b}</b>))}
                </li>
              ))
            ) : (
              <li>Isi luas permukaan terlebih dulu.</li>
            )}
          </ol>
        </details>

        <Button variant="white" onClick={simpan} className="mt-4 w-full">
          <Icon name="download" />
          Simpan hasil
        </Button>
        <p className="mt-3 text-[12.5px] leading-normal text-frost/60">
          Hasil perhitungan bersifat estimasi. Kebutuhan nyata bisa berbeda tergantung kondisi dan daya serap permukaan.
        </p>
      </div>
    </aside>
  );
}
