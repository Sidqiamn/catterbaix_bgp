import { useId } from 'react';
import { cx } from '../../lib/format.js';
import { LOGO_RED, LOGO_RED_GRAD, LOGO_VIEWBOX, LOGO_WHITE, RED_STOPS } from './logoPaths.js';

/**
 * Logo "Terbaix" sesuai label produk: huruf putih (mengikuti warna teks) dan sapuan kuas merah.
 * `size` dan `tone` berupa kelas Tailwind (ukuran huruf dan warna), dipisah dari className
 * agar tidak bentrok dengan nilai bawaan. Tinggi logo mengikuti font-size.
 */
export default function Logo({ href = '#', label = 'Terbaix, ke beranda', size = 'text-[30px]', tone = 'text-white', className = '', ...rest }) {
  const id = useId().replace(/:/g, '');
  return (
    <a href={href} aria-label={label} className={cx('inline-flex flex-none items-center leading-none no-underline', size, tone, className)} {...rest}>
      <svg viewBox={LOGO_VIEWBOX} aria-hidden="true" focusable="false" className="block h-[1.03em] w-auto overflow-visible">
        <defs>
          <linearGradient id={`tbxRed${id}`} gradientUnits="userSpaceOnUse" {...LOGO_RED_GRAD}>
            {RED_STOPS.map(([o, c]) => <stop key={o} offset={o} stopColor={c} />)}
          </linearGradient>
        </defs>
        <path fill="currentColor" d={LOGO_WHITE} />
        <path fill={`url(#tbxRed${id})`} d={LOGO_RED} />
      </svg>
    </a>
  );
}
