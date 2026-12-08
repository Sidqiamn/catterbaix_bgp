import { forwardRef } from 'react';
import { cx } from '../../lib/format.js';

/* Kelas dasar sengaja tanpa ukuran dan warna border agar tidak bentrok dengan varian */
const BASE =
  'inline-flex items-center justify-center gap-2.5 rounded-full border ' +
  'leading-none font-[650] no-underline whitespace-nowrap cursor-pointer select-none ' +
  'transition-[translate,background-color,box-shadow,border-color] duration-200 active:translate-y-px ' +
  'disabled:pointer-events-none disabled:opacity-45';

export const VARIANTS = {
  main:
    'border-transparent bg-linear-to-b/srgb from-navy-2 to-navy text-white shadow-[0_10px_24px_-12px_rgba(19,24,92,.42)] hover:shadow-[0_14px_30px_-12px_rgba(19,24,92,.42)]',
  gold:
    'border-transparent bg-linear-to-b/srgb from-[#fbe39a] to-[#e8b444] text-[#171a4c] shadow-[0_8px_22px_-10px_rgba(233,185,73,.8),inset_0_1px_0_rgba(255,255,255,.6)] hover:shadow-[0_12px_28px_-10px_rgba(233,185,73,.95),inset_0_1px_0_rgba(255,255,255,.6)]',
  outline: 'border-[#cdd3e6] bg-transparent text-navy hover:bg-[#f1f3fa]',
  blue: 'border-transparent bg-royal text-white hover:bg-royal-2',
  line: 'border-line bg-white text-ink hover:border-accent',
  white: 'border-transparent bg-white text-[#141a5e] hover:bg-[#eef2ff]'
};

export const SIZES = {
  md: 'min-h-12 px-[22px] text-[15.5px]',
  sm: 'min-h-11 px-4 text-[14.5px]',
  nav: 'min-h-11 px-[18px] text-[14.5px]'
};

export const buttonClass = (variant = 'main', size = 'md', className = '') => cx(BASE, VARIANTS[variant], SIZES[size], className);

/** Tombol atau tautan bergaya tombol. `href` membuatnya menjadi <a>. */
const Button = forwardRef(function Button({ variant = 'main', size = 'md', className = '', href, type = 'button', ...rest }, ref) {
  const cls = buttonClass(variant, size, className);
  if (href !== undefined) return <a ref={ref} href={href} className={cls} {...rest} />;
  return <button ref={ref} type={type} className={cls} {...rest} />;
});

export default Button;
