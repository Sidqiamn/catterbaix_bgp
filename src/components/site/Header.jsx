import { useEffect, useRef, useState } from 'react';
import { cx } from '../../lib/format.js';
import Button from '../ui/Button.jsx';
import Icon from '../ui/Icon.jsx';
import Logo from '../ui/Logo.jsx';

export const NAV_LINKS = [
  ['beranda', 'Beranda'],
  ['keunggulan', 'Keunggulan'],
  ['kalkulator', 'Kalkulator'],
  ['data-teknis', 'Data teknis'],
  ['panduan', 'Panduan'],
  ['faq', 'FAQ']
];

export default function Header() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState('');
  const burgerRef = useRef(null);

  /* latar putih muncul setelah halaman digulir */
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);

  /* tandai menu sesuai bagian yang sedang dilihat */
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => entries.forEach((en) => { if (en.isIntersecting) setActive(en.target.id); }),
      { rootMargin: '-45% 0px -50% 0px' }
    );
    NAV_LINKS.forEach(([id]) => {
      const n = document.getElementById(id);
      if (n) io.observe(n);
    });
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        if (burgerRef.current) burgerRef.current.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  const solid = scrolled || open;

  return (
    <header
      className={cx(
        'fixed inset-x-0 top-0 z-60 text-navy transition-[background-color,box-shadow] duration-350 ease-out',
        solid && 'bg-white/90 shadow-[0_1px_0_#e8ebf4,0_12px_30px_-24px_rgba(10,14,60,.4)] backdrop-blur-[14px] backdrop-saturate-[1.3]'
      )}
    >
      <div className="mx-auto flex h-[72px] max-w-[calc(1240px_+_2*max(5vw,16px))] items-center gap-[18px] px-page">
        <Logo href="#beranda" size="text-[30px] max-xs:text-[27px]" />
        <nav aria-label="Navigasi utama" className="ml-auto hidden gap-0.5 xl:flex">
          {NAV_LINKS.map(([id, t]) => (
            <a
              key={id}
              href={`#${id}`}
              aria-current={active === id ? 'true' : undefined}
              className="rounded-full px-3.5 py-2.5 text-[15px] font-semibold text-[#3f4774] no-underline transition-colors duration-200 hover:bg-[#eef1fa] hover:text-navy aria-[current]:bg-[#eef1fa] aria-[current]:text-navy"
            >
              {t}
            </a>
          ))}
        </nav>
        <Button href="#kalkulator" variant="main" size="nav" className="max-xl:ml-auto max-xs:hidden">
          Mulai hitung
        </Button>
        <button
          ref={burgerRef}
          type="button"
          aria-expanded={open}
          aria-controls="mnav"
          aria-label={open ? 'Tutup menu' : 'Buka menu'}
          onClick={() => setOpen((o) => !o)}
          className="inline-flex size-11 items-center justify-center rounded-xl border border-ctl-line bg-transparent text-navy xl:hidden max-xs:ml-auto"
        >
          <Icon name={open ? 'x' : 'menu'} />
        </button>
      </div>
      <nav
        id="mnav"
        aria-label="Menu"
        hidden={!open}
        className="mx-3 mb-3 grid gap-0.5 rounded-[18px] border border-[#e3e7f2] bg-white p-2 shadow-[0_18px_40px_-22px_rgba(10,14,60,.4)] [&[hidden]]:hidden"
      >
        {NAV_LINKS.map(([id, t]) => (
          <a key={id} href={`#${id}`} onClick={() => setOpen(false)} className="rounded-xl px-4 py-3.5 font-semibold no-underline hover:bg-[#eef1fa]">
            {t}
          </a>
        ))}
      </nav>
    </header>
  );
}
