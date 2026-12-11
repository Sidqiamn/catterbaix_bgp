import { useMemo } from 'react';
import { useCalc } from '../../context/CalculatorContext.jsx';
import { computeAll, loadState, packWords, waLink } from '../../lib/calc.js';
import { cx, dateStr, fs } from '../../lib/format.js';
import Button from '../ui/Button.jsx';
import Icon from '../ui/Icon.jsx';
import Step from './Step.jsx';
import { label } from './styles.js';

/* [nilai, pilihan, teks tombol] */
const FORMATS = [
  ['pdf', 'PDF', 'Simpan PDF'],
  ['png', 'Gambar (PNG)', 'Simpan gambar'],
  ['txt', 'Teks (salin)', 'Salin teks']
];

export default function SaveStep() {
  const { st, calc, stale, patch, simpan, ensureResult, history, loadHistory, deleteHistory, canFiles } = useCalc();
  const shareHref = calc && !stale ? waLink(calc.r, { ...calc.st, nama: st.nama, hp: st.hp }) : '#';
  const formats = canFiles ? FORMATS : FORMATS.filter(([v]) => v === 'txt');
  const cur = formats.find(([v]) => v === st.format) || formats[0];

  /* riwayat lama dihitung ulang dengan aturan sekarang (selalu pail 25 kg) */
  const rows = useMemo(
    () =>
      history.map((h) => {
        const s = loadState(h.st || {});
        const R = computeAll(s);
        return { ...h, area: Number(h.sum.area) || R.area || 0, packs: packWords(R), nb: s.list.length };
      }),
    [history]
  );

  const onFmtKey = (e) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const i = formats.findIndex(([v]) => v === cur[0]);
    const [v] = formats[(i + step + formats.length) % formats.length];
    patch({ format: v });
    const b = e.currentTarget.querySelector(`[data-v="${v}"]`);
    if (b) b.focus();
  };

  return (
    <Step n={2} titleId="s2t" title="Simpan hasil" desc="Simpan perhitungan untuk dibawa ke toko atau dikirim ke tukang.">
      <div className="grid gap-[7px]">
        <span id="fmtL" className={label}>Simpan sebagai</span>
        <div
          role="radiogroup"
          aria-labelledby="fmtL"
          onKeyDown={onFmtKey}
          className={cx('grid h-12 gap-1 rounded-xl border border-line bg-field p-1', formats.length === 3 ? 'grid-cols-3' : 'grid-cols-1')}
        >
          {formats.map(([v, t]) => (
            <button
              key={v}
              type="button"
              role="radio"
              data-v={v}
              aria-checked={cur[0] === v}
              tabIndex={cur[0] === v ? 0 : -1}
              onClick={() => patch({ format: v })}
              className={
                'rounded-[9px] border-0 bg-transparent px-1 text-[14.5px] leading-[1.15] font-[650] text-muted transition-colors duration-200 ' +
                'aria-checked:bg-white aria-checked:text-ink aria-checked:shadow-[0_1px_3px_rgba(10,20,80,.16)] max-xs:text-[13px]'
              }
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-[22px] flex flex-wrap gap-2.5">
        <Button variant="blue" onClick={simpan} className="max-sm:flex-auto">
          <Icon name={cur[0] === 'txt' ? 'copy' : 'download'} />
          {cur[2]}
        </Button>
        <Button
          variant="line"
          href={shareHref}
          target="_blank"
          rel="noopener"
          onClick={(e) => { if (!ensureResult()) e.preventDefault(); }}
          className="max-sm:flex-auto"
        >
          <Icon name="chat" />
          Bagikan ke WhatsApp
        </Button>
      </div>

      {rows.length > 0 && (
        <div className="mt-[22px] border-t border-line pt-[18px]">
          <h4 className="mb-2.5 text-[15px] font-semibold">Riwayat di perangkat ini</h4>
          <ul className="grid gap-2">
            {rows.map((h) => (
              <li
                key={h.id}
                className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 rounded-[14px] border border-line bg-field py-2.5 pr-2.5 pl-3.5"
              >
                <div>
                  <b className="block truncate text-[15px]">{h.name}</b>
                  <span className="text-[13px] text-muted">
                    {dateStr(h.at)} · {fs(h.area)} m²{h.nb > 1 ? ` (${h.nb} bidang)` : ''} · {h.packs}
                  </span>
                </div>
                <Button variant="line" size="sm" onClick={() => loadHistory(h.id)}>
                  Muat
                </Button>
                <button
                  type="button"
                  aria-label={`Hapus ${h.name}`}
                  onClick={() => deleteHistory(h.id)}
                  className="grid size-11 place-items-center rounded-xl border border-line bg-white text-muted hover:border-err hover:text-err"
                >
                  <Icon name="trash" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Step>
  );
}
