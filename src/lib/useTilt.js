import { useEffect } from 'react';

/**
 * Efek miring 3D yang mengikuti kursor (3D tilt / mouse-tracking hover).
 *
 * - `ref`      : elemen yang dimiringkan (transform ditulis langsung, tanpa render ulang React).
 * - `boundsRef`: elemen pembungkus TANPA transform untuk mengukur posisi kursor dan menangkap event,
 *                agar sudut miring tidak memengaruhi hitungan (kartu tidak "bergetar" di tepi).
 *
 * Variabel CSS yang ditulis di `ref`: --mx/--my (posisi kursor dalam %, untuk sorotan cahaya)
 * dan --px/--py (-1…1, untuk lapisan isi yang bergeser = kesan kedalaman).
 * Gerakan diperhalus (lerp per frame) lalu kembali datar saat kursor pergi.
 * Hanya untuk mouse; layar sentuh dan pengaturan "kurangi gerakan" dilewati.
 */
export function useTilt(ref, boundsRef, { maxX = 5, maxY = 7, lift = 1.015, perspective = 1100, ease = 0.12 } = {}) {
  useEffect(() => {
    const el = ref.current;
    const box = (boundsRef && boundsRef.current) || el;
    if (!el || !box || typeof window === 'undefined' || !window.matchMedia) return;
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
    const cur = { x: 0, y: 0, s: 1 };
    const tgt = { x: 0, y: 0, s: 1 };
    let raf = 0;
    let on = false;

    const settled = () => Math.abs(tgt.x - cur.x) < 0.002 && Math.abs(tgt.y - cur.y) < 0.002 && Math.abs(tgt.s - cur.s) < 0.0005;

    const frame = () => {
      cur.x += (tgt.x - cur.x) * ease;
      cur.y += (tgt.y - cur.y) * ease;
      cur.s += (tgt.s - cur.s) * ease;
      const done = settled();
      if (done && !on) {
        // kembali datar: lepaskan transform agar teks tajam lagi
        el.style.transform = '';
        el.style.removeProperty('--px');
        el.style.removeProperty('--py');
        el.classList.remove('is-tilting');
        raf = 0;
        return;
      }
      // sisi di bawah kursor sedikit "tertekan" menjauh, sisi seberangnya terangkat
      el.style.transform =
        `perspective(${perspective}px) rotateX(${(-cur.y * maxX).toFixed(3)}deg) rotateY(${(cur.x * maxY).toFixed(3)}deg) scale(${cur.s.toFixed(4)})`;
      el.style.setProperty('--px', cur.x.toFixed(4));
      el.style.setProperty('--py', cur.y.toFixed(4));
      raf = done ? 0 : requestAnimationFrame(frame);
    };
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };

    const move = (e) => {
      if (e.pointerType !== 'mouse' || !fine.matches || calm.matches) return;
      const r = box.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const px = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
      const py = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
      tgt.x = px * 2 - 1;
      tgt.y = py * 2 - 1;
      tgt.s = lift;
      el.style.setProperty('--mx', `${(px * 100).toFixed(2)}%`);
      el.style.setProperty('--my', `${(py * 100).toFixed(2)}%`);
      if (!on) {
        on = true;
        el.classList.add('is-tilting');
      }
      kick();
    };
    const leave = () => {
      if (!on) return;
      on = false;
      tgt.x = 0;
      tgt.y = 0;
      tgt.s = 1;
      kick();
    };

    box.addEventListener('pointermove', move);
    box.addEventListener('pointerleave', leave);
    window.addEventListener('blur', leave);
    return () => {
      cancelAnimationFrame(raf);
      box.removeEventListener('pointermove', move);
      box.removeEventListener('pointerleave', leave);
      window.removeEventListener('blur', leave);
      el.style.transform = '';
      el.classList.remove('is-tilting');
    };
  }, [ref, boundsRef, maxX, maxY, lift, perspective, ease]);
}
