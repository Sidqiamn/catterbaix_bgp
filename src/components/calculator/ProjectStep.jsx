import { useState } from 'react';
import { useCalc } from '../../context/CalculatorContext.jsx';
import { phoneError } from '../../lib/calc.js';
import { databaseOn } from '../../lib/database.js';
import Icon from '../ui/Icon.jsx';
import ActionFan from './ActionFan.jsx';
import BidangPanel from './BidangPanel.jsx';
import Step from './Step.jsx';
import { control, field, label } from './styles.js';

export default function ProjectStep() {
  const { st, patch, syncRev, refs } = useCalc();
  // pesan salah nomor HP baru muncul setelah kolom ditinggalkan (atau saat menyimpan)
  const [hpTouched, setHpTouched] = useState(false);
  const [lastSync, setLastSync] = useState(syncRev);
  if (lastSync !== syncRev) {
    // formulir diisi ulang dari luar (reset, riwayat): sembunyikan lagi pesan nomor HP
    setLastSync(syncRev);
    setHpTouched(false);
  }
  const hpErr = phoneError(st.hp);
  const showHpErr = Boolean(hpErr) && hpTouched;

  return (
    <Step n={1} titleId="s1t" title="Informasi proyek" desc="Isi nama proyek dan nomor HP, lalu luas dan kondisi bidang yang akan dicat.">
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
          <label htmlFor="hp" className={label}>
            Nomor HP <span className="font-medium text-muted">opsional</span>
          </label>
          <input
            ref={refs.hp}
            id="hp"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            maxLength={20}
            placeholder="Contoh: 0812 3456 7890"
            value={st.hp}
            aria-invalid={showHpErr}
            aria-describedby={showHpErr ? 'hpErr' : undefined}
            onChange={(e) => patch({ hp: e.target.value.replace(/[^\d\s+().-]/g, '') })}
            onBlur={() => setHpTouched(true)}
            className={control}
          />
          {showHpErr && <span id="hpErr" className="text-[13px] font-[550] text-err">{hpErr}</span>}
        </div>

        {databaseOn() && (
          <p className="col-span-full -mt-1 flex items-start gap-2 text-[13px] leading-[1.45] text-muted">
            <Icon name="lock" className="mt-[1px] size-[15px] flex-none text-accent" />
            <span>Nama proyek, nomor HP, dan hasil hitung dikirim ke tim Terbaix saat Anda menekan Hitung kebutuhan, agar kami dapat membantu pesanan Anda.</span>
          </p>
        )}

        <hr aria-hidden="true" className="col-span-full my-0.5 border-0 border-t border-dashed border-line" />
      </div>

      <BidangPanel />

      <ActionFan />
    </Step>
  );
}
