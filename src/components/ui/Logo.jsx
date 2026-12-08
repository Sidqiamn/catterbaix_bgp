import { useId } from 'react';
import { cx } from '../../lib/format.js';
import { LOGO_X, LOGO_X_VIEWBOX, RED_STOPS } from './logoPaths.js';

/** Huruf "x" logo dengan sapuan kuas merah. Ukurannya mengikuti font-size induk. */
export function LogoX({ className = '' }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg
      viewBox={LOGO_X_VIEWBOX}
      aria-hidden="true"
      focusable="false"
      className={cx('ml-[.02em] inline-block h-[1.07em] w-[.81em] overflow-visible align-[-.01em]', className)}
    >
      <defs>
        <linearGradient id={`red${id}`} x1="0" y1="1" x2="1" y2="0">
          {RED_STOPS.map(([o, c]) => <stop key={o} offset={o} stopColor={c} />)}
        </linearGradient>
      </defs>
      <path fill="currentColor" d={LOGO_X.bar1} />
      <path fill="currentColor" d={LOGO_X.bar2} />
      <path fill={`url(#red${id})`} d={LOGO_X.brush} />
      <path fill="#ff6a5c" opacity=".7" d={LOGO_X.shine} />
    </svg>
  );
}

/**
 * Logo teks "Terbaix". `size` dan `tone` berupa kelas Tailwind (ukuran huruf dan warna),
 * dipisah dari className agar tidak bentrok dengan nilai bawaan.
 */
export default function Logo({ href = '#', label = 'Terbaix, ke beranda', size = 'text-[30px]', tone = 'text-navy', className = '' }) {
  return (
    <a
      href={href}
      aria-label={label}
      className={cx('inline-block font-display leading-none font-bold tracking-[-.012em] whitespace-nowrap no-underline', size, tone, className)}
    >
      Terbai<LogoX />
    </a>
  );
}
