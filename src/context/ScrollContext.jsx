import { createContext, useContext, useEffect, useMemo } from 'react';
import { prefersReducedMotion } from '../lib/format.js';

/*
 * Navigasi gulir bersama: goTo(elemen), lock()/unlock() saat popup terbuka.
 * NativeScrollProvider memakai scroll bawaan browser (halaman kalkulator).
 * SmoothScrollProvider (components/site/SmoothScroll.jsx) memakai Lenis + GSAP (situs lengkap).
 */
export const ScrollCtx = createContext(null);
export const useScroll = () => useContext(ScrollCtx);

export function lockPage() {
  document.documentElement.style.overflow = 'hidden';
}
export function unlockPage() {
  document.documentElement.style.overflow = '';
}

/** Klik tautan "#id" -> gulir halus ke elemen tujuan */
export function useAnchorClicks(goTo) {
  useEffect(() => {
    const onClick = (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target.closest && e.target.closest('a[href^="#"]');
      if (!a) return;
      const id = decodeURIComponent(a.getAttribute('href').slice(1));
      const target = id && document.getElementById(id);
      if (!target) return;
      e.preventDefault();
      goTo(target);
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, [goTo]);

  useEffect(() => {
    if (location.hash.length < 2) return;
    const target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (!target) return;
    const t = setTimeout(() => goTo(target), 120);
    return () => clearTimeout(t);
    // hanya saat halaman pertama dibuka
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

export function NativeScrollProvider({ children }) {
  const api = useMemo(
    () => ({
      goTo(target) {
        if (target) target.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
      },
      lock: lockPage,
      unlock: unlockPage
    }),
    []
  );
  useAnchorClicks(api.goTo);
  return <ScrollCtx.Provider value={api}>{children}</ScrollCtx.Provider>;
}
