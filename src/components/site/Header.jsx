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
  ['lokasi', 'Lokasi'],
  ['faq', 'FAQ']
];

export default function Header() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState('');
  const burgerRef = useRef(null);

  /* bayangan muncul setelah halaman digulir */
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
        'bg-header fixed inset-x-0 top-0 z-60 text-white transition-shadow duration-350 ease-out',
        solid
          ? 'shadow-[inset_0_-1px_0_rgba(233,185,73,.3),0_14px_30px_-18px_rgba(5,7,31,.6)]'
          : 'shadow-[inset_0_-1px_0_rgba(233,185,73,.3)]'
      )}
    >
      <div className="mx-auto flex h-[72px] max-w-[calc(1240px_+_2*max(5vw,16px))] items-center gap-[18px] px-page">
        {/* data-intro-logo: tempat logo intro mendarat (src/preloader) */}
        <Logo href="#beranda" size="text-[30px] max-xs:text-[27px]" data-intro-logo="" />
        <nav aria-label="Navigasi utama" className="ml-auto hidden gap-0.5 xl:flex">
          {NAV_LINKS.map(([id, t]) => (
            <a
              key={id}
              href={`#${id}`}
              aria-current={active === id ? 'true' : undefined}
              className="rounded-full px-3.5 py-2.5 text-[15px] font-semibold text-white/78 no-underline transition-colors duration-200 hover:bg-white/10 hover:text-white aria-[current]:bg-white/14 aria-[current]:text-white"
            >
              {t}
            </a>
          ))}
        </nav>
        <Button href="#kalkulator" variant="gold" size="nav" className="max-xl:ml-auto max-xs:hidden">
          Mulai hitung
        </Button>
        <button
          ref={burgerRef}
          type="button"
          aria-expanded={open}
          aria-controls="mnav"
          aria-label={open ? 'Tutup menu' : 'Buka menu'}
          onClick={() => setOpen((o) => !o)}
          className="inline-flex size-11 items-center justify-center rounded-xl border border-white/25 bg-white/5 text-white transition-colors duration-200 hover:bg-white/12 xl:hidden max-xs:ml-auto"
        >
          <Icon name={open ? 'x' : 'menu'} />
        </button>
      </div>
      <nav
        id="mnav"
        aria-label="Menu"
        hidden={!open}
        className="mx-3 mb-3 grid gap-0.5 rounded-[18px] border border-[#e3e7f2] bg-white p-2 text-navy shadow-[0_18px_40px_-22px_rgba(10,14,60,.4)] [&[hidden]]:hidden"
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
