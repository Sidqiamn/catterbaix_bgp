import { useEffect, useState } from 'react';
import { CONFIG } from '../../config.js';
import { useCalc } from '../../context/CalculatorContext.jsx';
import { clamp, cx, inStr, num } from '../../lib/format.js';
import Button from '../ui/Button.jsx';
import Icon from '../ui/Icon.jsx';
import Step from './Step.jsx';
import { control, controlBox, field, hint, label, unitTag } from './styles.js';

function Select({ id, value, onChange, options }) {
  return (
    <div className="relative">
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={cx(control, 'pr-10')}>
        {options.map(([v, t]) => (
          <option key={v} value={v}>{t}</option>
        ))}
      </select>
      <Icon name="chev" className="pointer-events-none absolute top-1/2 right-3 size-[18px] -translate-y-1/2 text-[#7a83ad]" />
    </div>
  );
}

const optionsOf = (group) => Object.entries(group).map(([k, [t]]) => [k, t]);

export default function ProjectStep() {
  const { st, patch, setLuas, openArea, hitung, reset, syncRev, flashRev, refs } = useCalc();
  const [text, setText] = useState(() => inStr(st.luas));
  const [invalid, setInvalid] = useState(false);

  /* isi ulang kolom luas bila nilainya diubah dari luar (reset, riwayat, popup) */
  useEffect(() => {
    setText(inStr(st.luas));
    setInvalid(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [syncRev]);

  /* sorot kolom luas setelah diisi dari popup */
  useEffect(() => {
    const el = refs.luas.current;
    if (!flashRev || !el) return;
    el.classList.remove('animate-flash');
    void el.offsetWidth;
    el.classList.add('animate-flash');
    const done = () => el.classList.remove('animate-flash');
    el.addEventListener('animationend', done, { once: true });
    return () => el.removeEventListener('animationend', done);
  }, [flashRev, refs.luas]);

  const onLuas = (value) => {
    const v = num(value);
    const empty = value.trim() === '';
    const bad = !empty && !(v >= 0);
    setText(value);
    setInvalid(bad);
    setLuas(bad || empty ? 0 : v);
  };

  const setLapis = (v) => patch({ lapis: clamp(v, 1, 3) });
  const onLapisKey = (e) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const v = clamp(st.lapis + step, 1, 3);
    setLapis(v);
    const b = e.currentTarget.querySelector(`[data-v="${v}"]`);
    if (b) b.focus();
  };

  const maxEncer = CONFIG.pengenceranMaks;

  return (
    <Step n={1} titleId="s1t" title="Informasi proyek" desc="Masukkan luas dan kondisi bidang yang akan dicat.">
      <div className="grid grid-cols-2 gap-x-[18px] gap-y-4 max-sm:grid-cols-1">
        <div className={field}>
          <label htmlFor="luas" className={label}>Luas permukaan</label>
          <span className="relative block">
            <input
              ref={refs.luas}
              id="luas"
              inputMode="decimal"
              autoComplete="off"
              value={text}
              aria-invalid={invalid}
              aria-describedby={st.src ? 'luasSrc' : undefined}
              onChange={(e) => onLuas(e.target.value)}
              className={cx(control, 'pr-10')}
            />
            <i className={unitTag}>m²</i>
          </span>
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={openArea}
            className={
              'flex min-h-[46px] w-full items-center gap-2.5 rounded-xl border border-dashed border-[#8494e8] bg-[#f2f4fd] px-3.5 py-[9px] ' +
              'text-left text-sm leading-[1.35] font-[550] text-muted transition-colors duration-200 ' +
              'hover:border-solid hover:border-accent hover:bg-[#eaecfc]'
            }
          >
            <Icon name="ruler" className="size-[22px] text-accent" />
            <span>
              Tidak tahu luasnya? <b className="font-bold text-accent">Klik di sini untuk menghitung luas</b>
            </span>
            <Icon name="arrow" className="ml-auto size-[18px] text-accent" />
          </button>
          {st.src && <span id="luasSrc" className={hint}>Dihitung dari {st.src}</span>}
        </div>

        <div className={field}>
          <label htmlFor="bidang" className={label}>Jenis bidang</label>
          <Select id="bidang" value={st.bidang} onChange={(v) => patch({ bidang: v })} options={optionsOf(CONFIG.loss.bidang)} />
          <span className={hint}>Loss factor {CONFIG.loss.bidang[st.bidang][1]}%</span>
        </div>

        <div className={field}>
          <label htmlFor="metode" className={label}>Metode aplikasi</label>
          <Select id="metode" value={st.metode} onChange={(v) => patch({ metode: v })} options={optionsOf(CONFIG.loss.metode)} />
          <span className={hint}>Loss factor {CONFIG.loss.metode[st.metode][1]}%</span>
        </div>

        <div className={field}>
          <span id="lapisL" className={label}>Jumlah lapis</span>
          <div
            role="radiogroup"
            aria-labelledby="lapisL"
            onKeyDown={onLapisKey}
            className="grid h-12 grid-cols-3 gap-1 rounded-xl border border-line bg-field p-1"
          >
            {[1, 2, 3].map((v) => (
              <button
                key={v}
                type="button"
                role="radio"
                data-v={v}
                aria-checked={st.lapis === v}
                onClick={() => setLapis(v)}
                className={
                  'rounded-[9px] border-0 bg-transparent text-[15px] leading-none font-[650] text-muted transition-colors duration-200 ' +
                  'aria-checked:bg-white aria-checked:text-ink aria-checked:shadow-[0_1px_3px_rgba(10,20,80,.16)]'
                }
              >
                {v}
              </button>
            ))}
          </div>
          <span className={hint}>2 lapis dijamin menutup permukaan</span>
        </div>

        <div className={field}>
          <label htmlFor="encer" className={label}>
            Pengenceran air <output htmlFor="encer" className="font-bold text-accent">{st.encer}%</output>
          </label>
          <input
            type="range"
            id="encer"
            min="0"
            max={maxEncer}
            step="1"
            value={st.encer}
            onChange={(e) => patch({ encer: Number(e.target.value) })}
            style={{ '--p': `${(st.encer / maxEncer) * 100}%` }}
            className="range-tbx"
          />
          <div aria-hidden="true" className="-mt-2 flex justify-between px-1 text-[12.5px] text-muted">
            <span>0%</span>
            <span>maks. {maxEncer}%</span>
          </div>
        </div>

        <div className={field}>
          <span className={label}>Warna</span>
          <div className={cx(controlBox, 'flex items-center gap-2.5 font-[650]')}>
            <i aria-hidden="true" className="size-6 rounded-full border border-[#cfd6ea] bg-white shadow-[inset_0_-2px_4px_rgba(0,0,0,.06)]" />
            Hyper White
            <small className="ml-auto text-[13.5px] font-medium text-muted">putih</small>
          </div>
        </div>
      </div>

      <div className="mt-[22px] flex flex-wrap gap-2.5">
        <Button variant="blue" onClick={hitung} className="max-sm:flex-auto">
          <Icon name="calc" />
          Hitung kebutuhan
        </Button>
        <Button variant="line" onClick={reset} className="max-sm:flex-auto">
          Reset
        </Button>
      </div>
    </Step>
  );
}
