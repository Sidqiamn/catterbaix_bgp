import { gsap, reducedMotion } from './motion'

/**
 * Gerak mikro semua tombol peta dalam satu tempat. GSAP hanya mengubah --sorot (0..1) dan --tekan (0..1); bentuk akhirnya
 * (warna, terangkat sedikit, mengecil saat ditekan) ditentukan di peta.css, jadi identitas visual tetap di stylesheet.
 */
export function buttonMotion(root) {
  const btn = (e) => e.target.closest?.('button')
  const to = (el, vars, ease) => gsap.to(el, { ...vars, duration: reducedMotion() ? 0 : 0.28, ease, overwrite: 'auto' })
  const on = (e) => {
    const b = btn(e)
    if (b && !b.disabled && !b.contains(e.relatedTarget)) to(b, { '--sorot': 1 }, 'power3.out')
  }
  const off = (e) => {
    const b = btn(e)
    if (b && !b.contains(e.relatedTarget)) to(b, { '--sorot': 0, '--tekan': 0 }, 'power2.out')
  }
  const press = (e) => btn(e) && to(btn(e), { '--tekan': 1 }, 'power2.out')
  const lift = (e) => btn(e) && to(btn(e), { '--tekan': 0 }, 'back.out(3)')
  const pairs = [['pointerover', on], ['pointerout', off], ['focusin', on], ['focusout', off], ['pointerdown', press], ['pointerup', lift], ['pointercancel', lift]]
  pairs.forEach(([t, f]) => root.addEventListener(t, f))
  return () => {
    pairs.forEach(([t, f]) => root.removeEventListener(t, f))
    gsap.killTweensOf(root.querySelectorAll('button'))
  }
}
