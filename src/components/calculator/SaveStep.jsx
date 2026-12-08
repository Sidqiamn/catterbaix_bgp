import { useCalc } from '../../context/CalculatorContext.jsx';
import { packWords, waLink } from '../../lib/calc.js';
import { cx, dateStr, fs } from '../../lib/format.js';
import Button from '../ui/Button.jsx';
import Icon from '../ui/Icon.jsx';
import Step from './Step.jsx';
import { control, field, label } from './styles.js';

const FORMATS = [
  ['pdf', 'PDF'],
  ['png', 'Gambar (PNG)'],
  ['txt', 'Teks (salin)']
];

export default function SaveStep() {
  const { st, r, patch, simpan, history, loadHistory, deleteHistory, canFiles } = useCalc();
  const formats = canFiles ? FORMATS : FORMATS.filter(([v]) => v === 'txt');

  return (
    <Step n={2} titleId="s2t" title="Simpan hasil" desc="Simpan perhitungan untuk dibawa ke toko atau dikirim ke tukang.">
      <div className="grid grid-cols-2 gap-x-[18px] gap-y-4 max-sm:grid-cols-1">
        <div className={field}>
          <label htmlFor="nama" className={label}>Nama proyek</label>
          <input
            id="nama"
            maxLength={60}
            autoComplete="off"
            placeholder="Contoh: Rumah Pak Budi"
            value={st.nama}
            onChange={(e) => patch({ nama: e.target.value })}
            className={control}
          />
        </div>
        <div className={field}>
          <label htmlFor="format" className={label}>Simpan sebagai</label>
          <div className="relative">
            <select id="format" value={st.format} onChange={(e) => patch({ format: e.target.value })} className={cx(control, 'pr-10')}>
              {formats.map(([v, t]) => (
                <option key={v} value={v}>{t}</option>
              ))}
            </select>
            <Icon name="chev" className="pointer-events-none absolute top-1/2 right-3 size-[18px] -translate-y-1/2 text-[#7a83ad]" />
          </div>
        </div>
      </div>

      <div className="mt-[22px] flex flex-wrap gap-2.5">
        <Button variant="blue" onClick={simpan} className="max-sm:flex-auto">
          <Icon name="download" />
          Simpan hasil
        </Button>
        <Button variant="line" href={waLink(r, st)} target="_blank" rel="noopener" className="max-sm:flex-auto">
          <Icon name="chat" />
          Bagikan ke WhatsApp
        </Button>
      </div>

      {history.length > 0 && (
        <div className="mt-[22px] border-t border-line pt-[18px]">
          <h4 className="mb-2.5 text-[15px] font-semibold">Riwayat di perangkat ini</h4>
          <ul className="grid gap-2">
            {history.map((h) => (
              <li
                key={h.id}
                className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 rounded-[14px] border border-line bg-field py-2.5 pr-2.5 pl-3.5"
              >
                <div>
                  <b className="block truncate text-[15px]">{h.name}</b>
                  <span className="text-[13px] text-muted">
                    {dateStr(h.at)} · {fs(Number(h.sum.area) || 0)} m² · {packWords(h.sum)}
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
