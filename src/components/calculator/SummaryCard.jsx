import { useEffect, useLayoutEffect, useRef } from 'react';
import emberSm from '../../assets/img/ember-sm.webp';
import { CONFIG } from '../../config.js';
import { useCalc } from '../../context/CalculatorContext.jsx';
import { hasCut, howSteps, lossText, packWords } from '../../lib/calc.js';
import { cx, f0, f1, fs, prefersReducedMotion } from '../../lib/format.js';
import Icon from '../ui/Icon.jsx';

/** Angka luas yang "menghitung" ke nilai baru; setiap hitungan baru (rev) mulai dari 0. null = "–" */
function useCountTo(ref, to, rev) {
  const shown = useRef(null);
  const lastRev = useRef(rev);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (to == null) {
      shown.current = null;
      el.textContent = '–';
      return;
    }
    const fresh = lastRev.current !== rev;
    lastRev.current = rev;
    const from = fresh ? 0 : shown.current == null ? to : shown.current;
    if (prefersReducedMotion() || Math.abs(to - from) < 0.05) {
      shown.current = to;
      el.textContent = fs(to);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - t0) / (fresh ? 900 : 520));
      const e = 1 - (1 - k) ** 3;
      shown.current = from + (to - from) * e;
      el.textContent = fs(k < 1 ? shown.current : to);
      if (k < 1) raf = requestAnimationFrame(step);
      else shown.current = to;
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [ref, to, rev]);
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

/* status hasil di pojok kartu */
const STATUS = {
  none: ['bg-white/35 shadow-[0_0_0_4px_rgba(255,255,255,.08)]', 'Belum dihitung'],
  fresh: ['bg-[#56e39f] shadow-[0_0_0_4px_rgba(86,227,159,.18)]', 'Hasil terbaru'],
  stale: ['bg-gold shadow-[0_0_0_4px_rgba(233,185,73,.22)] animate-pulse', 'Perlu dihitung ulang']
};

export default function SummaryCard() {
  const { calc, r, stale, calcRev, hitung, computing, refs } = useCalc();
  const areaRef = useRef(null);
  const pkRef = useRef(null);
  const has = Boolean(r) && r.area > 0;
  const st = calc ? calc.st : null; // isian saat terakhir dihitung
  const [PAIL] = CONFIG.namaKemasan;
  const [KG_PAIL] = CONFIG.kemasan;
  const [dot, statusText] = STATUS[!calc ? 'none' : stale ? 'stale' : 'fresh'];

  useCountTo(areaRef, has ? r.area : null, calcRev);

  /* gambar ember berganti dengan gerakan halus */
  const pkSig = has ? `${r.n25}-${calcRev}` : 'empty';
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
            <i className={cx('size-2 rounded-full', dot)} />
            {statusText}
          </span>
        </div>

        {stale && (
          <div className="mt-3.5 flex items-center justify-between gap-3 rounded-2xl border border-gold/35 bg-gold/12 py-2 pr-2 pl-3.5 text-[13px] leading-[1.35] text-gold-2">
            <span>Isian berubah sejak dihitung.</span>
            <button
              type="button"
              onClick={hitung}
              disabled={computing}
              className="inline-flex min-h-9 flex-none items-center gap-1.5 rounded-xl bg-gold px-3 text-[13px] font-bold text-ink transition-colors hover:bg-gold-2 disabled:opacity-60"
            >
              <Icon name="calc" className="size-4" />
              {computing ? 'Menghitung…' : 'Hitung ulang'}
            </button>
          </div>
        )}

        <div className={cx('transition-opacity duration-300', stale && 'opacity-55')}>

        <div
          aria-live="polite"
          className="mt-4 flex items-baseline gap-2 font-display text-[clamp(48px,4.8vw,64px)] leading-none font-extrabold tracking-[-.03em] tabular-nums"
        >
          <span ref={areaRef} />
          <small className="font-display text-[22px] leading-none font-bold tracking-normal text-frost/80">m²</small>
        </div>
        <p className="mt-1.5 text-sm text-frost/70">Total luas dicat</p>
        {has && st && hasCut(st) && (
          <p className="mt-2 inline-flex flex-wrap items-center gap-x-1.5 rounded-full border border-white/12 bg-white/6 px-3 py-1 text-[12.5px] text-frost/80 tabular-nums">
            <Icon name="window" className="size-[15px] text-gold-2" />
            Luas bidang {fs(st.kotor)} m² − {fs(st.potong)} m² tidak dicat
          </p>
        )}

        <div
          ref={pkRef}
          className="mt-[18px] flex min-h-[150px] items-end justify-center gap-7 rounded-[18px] border border-white/8 bg-linear-to-b from-white/3 to-white/8 px-2.5 pt-4 pb-3"
        >
          {has ? (
            <PackGroup n={r.n25} big caption={`${PAIL} ${KG_PAIL} kg`} />
          ) : (
            <p className="flex max-w-[17em] flex-col items-center gap-2 self-center text-center text-sm leading-[1.45] text-frost/65">
              <Icon name="calc" className="size-7 text-gold-2/80" />
              Isi data proyek, lalu klik <b className="text-white">Hitung kebutuhan</b>.
            </p>
          )}
        </div>
        <p aria-live="polite" className="mt-3.5 text-center text-base leading-[1.4] font-semibold">
          {has ? `Butuh ${packWords(r)}` : 'Belum dihitung'}
        </p>

        <h4 className="mt-5 font-sans text-[15px] leading-[1.2] font-semibold text-frost/85">Rincian perhitungan</h4>
        <dl className="mt-2">
          <Row k="Kebutuhan cat" v={has ? `${f1(r.totLo)} – ${f1(r.totHi)} kg` : '–'} />
          <Row k="Total kemasan" v={has ? `${f0(r.kg)} kg` : '–'} />
          <Row k="Perkiraan sisa" v={has ? `± ${f1(Math.max(0, r.sisa))} kg` : '–'} />
          <Row k="Loss factor" v={has ? lossText(st, r) : '–'} />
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
              <li>Klik "Hitung kebutuhan" untuk melihat langkah perhitungannya.</li>
            )}
          </ol>
        </details>

        </div>

        <p className="mt-4 text-[12.5px] leading-normal text-frost/60">
          Hasil perhitungan bersifat estimasi. Kebutuhan nyata bisa berbeda tergantung kondisi dan daya serap permukaan.
        </p>
      </div>
    </aside>
  );
}
