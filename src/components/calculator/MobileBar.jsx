import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useCalc } from '../../context/CalculatorContext.jsx';
import { packWords } from '../../lib/calc.js';
import { cx, f1, fs } from '../../lib/format.js';
import Button from '../ui/Button.jsx';

/** Bar ringkas di bawah layar ponsel saat formulir terlihat tetapi ringkasan tidak */
export default function MobileBar() {
  const { r, stale, hitung, computing, refs } = useCalc();
  const [vis, setVis] = useState(false);

  useEffect(() => {
    const form = refs.form.current, sum = refs.sum.current;
    if (!form || !sum) return;
    let formIn = false, sumIn = false;
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (en.target === form) formIn = en.isIntersecting;
          else sumIn = en.isIntersecting;
        });
        setVis(formIn && !sumIn);
      },
      { threshold: 0.02 }
    );
    io.observe(form);
    io.observe(sum);
    return () => io.disconnect();
  }, [refs.form, refs.sum]);

  const has = Boolean(r) && r.area > 0;
  // muncul setelah ada hasil hitung
  const show = vis && has;
  return createPortal(
    <div
      className={cx(
        'fixed right-3 bottom-[max(12px,env(safe-area-inset-bottom))] left-3 z-70 flex items-center justify-between gap-3 rounded-[18px]',
        'bg-night py-2.5 pr-2.5 pl-[18px] text-white shadow-[0_16px_40px_-12px_rgba(5,7,31,.6)]',
        'transition-transform duration-450 ease-soft md:hidden',
        show ? 'translate-y-0' : 'translate-y-[140%]'
      )}
    >
      <div>
        <b className={cx('block font-display text-lg leading-[1.2] font-bold', stale && 'opacity-60')}>{has ? `${fs(r.area)} m² · ${f1(r.totHi)} kg` : '–'}</b>
        <span className="block text-[13px] text-frost/75">{stale ? 'Isian berubah, hitung ulang' : has ? packWords(r) : ''}</span>
      </div>
      {stale ? (
        <Button variant="gold" size="sm" onClick={hitung} disabled={computing} tabIndex={show ? 0 : -1}>
          {computing ? 'Menghitung…' : 'Hitung ulang'}
        </Button>
      ) : (
        <Button href="#sum" variant="gold" size="sm" tabIndex={show ? 0 : -1}>
          Lihat rincian
        </Button>
      )}
    </div>,
    document.body
  );
}
