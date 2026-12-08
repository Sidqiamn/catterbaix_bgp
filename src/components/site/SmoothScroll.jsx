import { useEffect, useMemo, useState } from 'react';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ScrollCtx, lockPage, unlockPage, useAnchorClicks } from '../../context/ScrollContext.jsx';
import { prefersReducedMotion } from '../../lib/format.js';

gsap.registerPlugin(ScrollTrigger);

/** Scroll halus Lenis yang disinkronkan dengan GSAP ScrollTrigger (situs lengkap) */
export default function SmoothScrollProvider({ children }) {
  const [lenis, setLenis] = useState(null);

  useEffect(() => {
    if (prefersReducedMotion()) return;
    const l = new Lenis({ lerp: 0.1, smoothWheel: true, wheelMultiplier: 0.95, autoRaf: false });
    l.on('scroll', ScrollTrigger.update);
    const raf = (time) => l.raf(time * 1000);
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);
    setLenis(l);
    return () => {
      gsap.ticker.remove(raf);
      gsap.ticker.lagSmoothing(500, 33);
      l.destroy();
      setLenis(null);
    };
  }, []);

  const api = useMemo(
    () => ({
      lenis,
      goTo(target) {
        if (!target) return;
        if (lenis) lenis.scrollTo(target, { offset: target.id === 'kalkulator' ? -40 : -84, duration: 1.4 });
        else target.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
      },
      lock() {
        lockPage();
        if (lenis) lenis.stop();
      },
      unlock() {
        unlockPage();
        if (lenis) lenis.start();
      }
    }),
    [lenis]
  );

  useAnchorClicks(api.goTo);
  return <ScrollCtx.Provider value={api}>{children}</ScrollCtx.Provider>;
}
