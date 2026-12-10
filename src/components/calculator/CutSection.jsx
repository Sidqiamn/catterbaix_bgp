import { useEffect, useRef, useState } from 'react';
import { useCalc } from '../../context/CalculatorContext.jsx';
import { CUT_MAX, CUT_TYPES, cutArea, cutName, cutsTotal } from '../../lib/calc.js';
import { cx, f1, f2, inStr, num, prefersReducedMotion } from '../../lib/format.js';
import Icon from '../ui/Icon.jsx';

const CUT_ICON = { jendela: 'window', pintu: 'door', pintuGanda: 'doubleDoor', ventilasi: 'vent', lainnya: 'area' };
const ADD_ORDER = ['jendela', 'pintu', 'pintuGanda', 'ventilasi', 'lainnya'];

const boxCls =
  'h-11 w-full rounded-[10px] border border-line bg-field text-[15px] font-[600] text-ink tabular-nums transition-[border-color,box-shadow] duration-200 ' +
  'hover:border-[#8c9be9] focus:border-accent focus:ring-3 focus:ring-accent/22 focus:outline-none ' +
  'aria-[invalid=true]:border-err aria-[invalid=true]:ring-3 aria-[invalid=true]:ring-err/18';

/** Kolom ukuran kecil dengan keterangan di dalam kotak ("lebar", "tinggi") */
function SizeBox({ id, cap, value, invalid, onChange, aria }) {
  return (
    <span className="relative block w-[68px] max-sm:w-auto max-sm:min-w-0 max-sm:flex-1">
      <input
        id={id}
        inputMode="decimal"
        autoComplete="off"
        value={value}
        aria-label={aria}
        aria-invalid={invalid}
        onChange={(e) => onChange(e.target.value)}
        className={cx(boxCls, 'px-2 pt-3.5 pb-0.5 text-center')}
      />
      <i aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-[5px] text-center text-[10.5px] leading-none font-semibold not-italic text-muted">
        {cap}
      </i>
    </span>
  );
}

/**
 * Bagian "Hitung detail pengurangan" di popup luas: jendela, pintu, roster, dll.
 * Luas tiap baris = jumlah × lebar × tinggi, totalnya mengurangi luas bidang.
 */
export default function CutSection() {
  const { st, setCutOn, addCut, updateCut, removeCut } = useCalc();
  // teks ketikan per kolom ("<id>.w"); bila kosong, diambil dari nilai tersimpan
  const [texts, setTexts] = useState({});
  const [fresh, setFresh] = useState('');
  const rowRefs = useRef({});
  const listRef = useRef(null);
  const total = cutsTotal(st);
  const full = st.cuts.length >= CUT_MAX;

  /* baris baru: gulir ke baris itu dan beri sorotan sebentar */
  useEffect(() => {
    const el = fresh && rowRefs.current[fresh];
    if (!el) return;
    el.scrollIntoView({ block: 'nearest', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    if (el.animate && !prefersReducedMotion()) {
      el.animate([{ backgroundColor: 'rgba(233,185,73,.28)' }, { backgroundColor: 'rgba(233,185,73,0)' }], { duration: 1100, easing: 'ease-out' });
    }
  }, [fresh]);

  const textOf = (c, f) => texts[`${c.id}.${f}`] ?? (c[f] > 0 ? inStr(c[f]) : '');
  const onSize = (c, f, value) => {
    setTexts((t) => ({ ...t, [`${c.id}.${f}`]: value }));
    const v = num(value);
    updateCut(c.id, { [f]: v > 0 ? v : 0 });
  };
  const setN = (c, n) => updateCut(c.id, { n: Math.min(99, Math.max(1, n)) });
  const onN = (c, value) => {
    const digits = value.replace(/\D/g, '').slice(0, 2);
    setTexts((t) => ({ ...t, [`${c.id}.n`]: digits }));
    if (digits) setN(c, Number(digits));
  };
  const add = (k) => {
    const id = addCut(k);
    setFresh(id);
  };
  const remove = (c) => {
    const i = st.cuts.indexOf(c);
    removeCut(c.id);
    // fokus pindah ke baris sesudahnya / sebelumnya, atau ke tombol tambah
    requestAnimationFrame(() => {
      const next = st.cuts[i + 1] || st.cuts[i - 1];
      const el = next && rowRefs.current[next.id];
      const target = el ? el.querySelector('button[data-del]') : listRef.current && listRef.current.querySelector('[data-add]');
      if (target) target.focus();
    });
  };

  return (
    <section aria-labelledby="cutT" className="rounded-2xl border border-line bg-white">
      <div className="flex items-start gap-3.5 px-4 py-3.5">
        <button
          type="button"
          role="switch"
          aria-checked={st.cutOn}
          aria-labelledby="cutT"
          aria-describedby="cutD"
          onClick={() => setCutOn(!st.cutOn)}
          className={cx(
            'relative mt-0.5 h-[26px] w-[46px] flex-none rounded-full transition-colors duration-200',
            st.cutOn ? 'bg-accent' : 'bg-[#cfd5e8]'
          )}
        >
          <span
            aria-hidden="true"
            className={cx(
              'absolute top-[3px] left-[3px] size-5 rounded-full bg-white shadow-[0_1px_3px_rgba(10,20,80,.3)] transition-transform duration-200 ease-soft',
              st.cutOn && 'translate-x-5'
            )}
          />
        </button>
        <div className="min-w-0">
          <h4 id="cutT" className="flex flex-wrap items-center gap-x-2 gap-y-1 font-sans text-[15.5px] leading-[1.3] font-bold tracking-normal">
            <span className="cursor-pointer" onClick={() => setCutOn(!st.cutOn)}>Hitung detail pengurangan</span>
            <em className="inline-flex items-center gap-1 rounded-full bg-[#eaf0ff] px-2 py-[3px] text-[11.5px] leading-none font-bold text-accent not-italic">
              <Icon name="check" className="size-3" />
              Direkomendasikan
            </em>
          </h4>
          <p id="cutD" className="mt-1 text-[13.5px] leading-[1.45] text-muted">
            Masukkan bagian yang tidak dicat (misal: jendela, pintu, atau ornamen).
          </p>
        </div>
      </div>

      {st.cutOn && (
        <div ref={listRef} className="border-t border-line-soft px-4 pt-3 pb-4">
          <div aria-hidden="true" className="mb-1.5 grid grid-cols-[minmax(0,1fr)_112px_176px_76px_36px] gap-x-2.5 px-1 text-[12px] font-semibold text-muted max-sm:hidden">
            <span>Jenis</span>
            <span className="text-center">Jumlah</span>
            <span className="text-center">Ukuran per item</span>
            <span className="text-right">Total luas</span>
            <span />
          </div>

          {st.cuts.length === 0 && (
            <p className="rounded-xl border border-dashed border-line bg-field px-3 py-3.5 text-center text-[13.5px] text-muted">
              Belum ada bagian yang dikurangi. Tambahkan jendela, pintu atau bagian lain di bawah.
            </p>
          )}

          <ul className="grid gap-2">
            {st.cuts.map((c) => {
              const nm = cutName(c);
              const a = cutArea(c);
              const tw = textOf(c, 'w'), th = textOf(c, 'h');
              const badW = tw.trim() !== '' && !(num(tw) > 0);
              const badH = th.trim() !== '' && !(num(th) > 0);
              const nText = texts[`${c.id}.n`] ?? String(c.n);
              return (
                <li
                  key={c.id}
                  ref={(el) => { rowRefs.current[c.id] = el; }}
                  className={
                    'grid items-center gap-x-2.5 gap-y-2 rounded-xl px-1 py-1 ' +
                    "grid-cols-[auto_minmax(0,1fr)_auto_36px] [grid-template-areas:'type_type_total_del'_'qty_size_size_size'] " +
                    "sm:grid-cols-[minmax(0,1fr)_112px_176px_76px_36px] sm:[grid-template-areas:'type_qty_size_total_del'] " +
                    'max-sm:border max-sm:border-line-soft max-sm:bg-[#fafbfe] max-sm:px-2.5 max-sm:py-2.5'
                  }
                >
                  <div className="flex min-w-0 items-center gap-2.5 [grid-area:type]">
                    <span className="grid size-9 flex-none place-items-center rounded-[10px] bg-[#eef1fb] text-accent">
                      <Icon name={CUT_ICON[c.k]} className="size-[19px]" />
                    </span>
                    {c.k === 'lainnya' ? (
                      <input
                        value={c.name}
                        maxLength={40}
                        placeholder="Nama bagian"
                        aria-label="Nama bagian lain yang tidak dicat"
                        onChange={(e) => updateCut(c.id, { name: e.target.value })}
                        className={cx(boxCls, 'min-w-0 px-2.5 text-left')}
                      />
                    ) : (
                      <b className="truncate text-[15px] font-[650]">{nm}</b>
                    )}
                  </div>

                  <div className="flex h-11 items-center rounded-[10px] border border-line bg-field [grid-area:qty] max-sm:w-[112px]">
                    <button
                      type="button"
                      aria-label={`Kurangi jumlah ${nm.toLowerCase()}`}
                      disabled={c.n <= 1}
                      onClick={() => { setTexts((t) => ({ ...t, [`${c.id}.n`]: undefined })); setN(c, c.n - 1); }}
                      className="grid h-full w-9 place-items-center rounded-l-[10px] text-muted hover:text-accent disabled:opacity-35"
                    >
                      <Icon name="minus" className="size-4" />
                    </button>
                    <input
                      inputMode="numeric"
                      autoComplete="off"
                      value={nText}
                      aria-label={`Jumlah ${nm.toLowerCase()}`}
                      onChange={(e) => onN(c, e.target.value)}
                      onBlur={() => setTexts((t) => ({ ...t, [`${c.id}.n`]: undefined }))}
                      className="h-full w-full min-w-0 border-0 bg-transparent text-center text-[15px] font-bold text-ink tabular-nums focus:outline-none"
                    />
                    <button
                      type="button"
                      aria-label={`Tambah jumlah ${nm.toLowerCase()}`}
                      disabled={c.n >= 99}
                      onClick={() => { setTexts((t) => ({ ...t, [`${c.id}.n`]: undefined })); setN(c, c.n + 1); }}
                      className="grid h-full w-9 place-items-center rounded-r-[10px] text-muted hover:text-accent disabled:opacity-35"
                    >
                      <Icon name="plus" className="size-4" />
                    </button>
                  </div>

                  <div className="flex min-w-0 items-center gap-1.5 [grid-area:size]">
                    <SizeBox id={`cw-${c.id}`} cap="lebar" value={tw} invalid={badW} aria={`Lebar ${nm.toLowerCase()} dalam meter`} onChange={(v) => onSize(c, 'w', v)} />
                    <span aria-hidden="true" className="text-[14px] font-semibold text-muted">×</span>
                    <SizeBox id={`ch-${c.id}`} cap="tinggi" value={th} invalid={badH} aria={`Tinggi ${nm.toLowerCase()} dalam meter`} onChange={(v) => onSize(c, 'h', v)} />
                    <span aria-hidden="true" className="text-[13.5px] text-muted">m</span>
                  </div>

                  <b className="text-right text-[14.5px] font-bold whitespace-nowrap tabular-nums [grid-area:total]">
                    {a > 0 ? `${f2(a)} m²` : '–'}
                  </b>

                  <button
                    type="button"
                    data-del=""
                    aria-label={`Hapus ${nm.toLowerCase()}`}
                    onClick={() => remove(c)}
                    className="grid size-9 place-items-center rounded-[10px] text-muted transition-colors hover:bg-[#fdecec] hover:text-err [grid-area:del]"
                  >
                    <Icon name="trash" className="size-[18px]" />
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-dashed border-line pt-3">
            <span className="mr-0.5 text-[13px] font-semibold text-muted">Tambah bagian:</span>
            {ADD_ORDER.map((k, i) => (
              <button
                key={k}
                type="button"
                data-add={i === 0 ? '' : undefined}
                disabled={full}
                onClick={() => add(k)}
                className={
                  'inline-flex h-9 items-center gap-1.5 rounded-full border border-[#c9d2f3] bg-[#f4f6ff] pr-3 pl-2.5 text-[13.5px] font-[650] text-accent ' +
                  'transition-colors duration-200 hover:border-accent hover:bg-[#eaeeff] disabled:opacity-45'
                }
              >
                <Icon name="plus" className="size-[15px]" />
                {CUT_TYPES[k].t}
              </button>
            ))}
          </div>
          {full && <p className="mt-2 text-[12.5px] text-muted">Maksimal {CUT_MAX} baris pengurangan.</p>}

          <div className="mt-3 flex items-center justify-between rounded-xl bg-field px-3.5 py-2.5 text-[14px]">
            <span className="font-semibold text-muted">Total pengurangan</span>
            <b className="font-bold tabular-nums">{total > 0 ? `${f1(total)} m²` : '–'}</b>
          </div>
        </div>
      )}
    </section>
  );
}
