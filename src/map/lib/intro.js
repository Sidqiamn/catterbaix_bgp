import { CONFIG } from '../config'
import { gsap, reducedMotion, scene as track } from './motion'
import { live, store } from './store'

/**
 * Pembukaan peta: satu timeline untuk semuanya. Layar pemuat memudar, kamera turun (Director), relief terangkat dari permukaan,
 * pin menyebar dari kantor pusat (Markers), lalu judul dan tombol masuk bergantian.
 */
export function playIntro(root) {
  const calm = reducedMotion()
  const $ = gsap.utils.selector(root)
  const tl = gsap.timeline({ defaults: { ease: 'power3.out' } })
  root.dataset.masuk = '' // peta.css menyembunyikan judul dan tombol sampai di sini
  live.reveal.relief = calm ? 1 : 0
  store.set({ entered: true }) // Markers mulai memunculkan pin, Terrain mulai mengalirkan citra rinci
  live.director?.intro()
  tl.to($('.loader'), { autoAlpha: 0, duration: calm ? 0.2 : 0.7, ease: 'power1.inOut' }, 0)
  if (calm) return track(tl)

  const d = CONFIG.intro.duration
  tl.fromTo($('.kanvas'), { opacity: 0, scale: 1.05 }, { opacity: 1, scale: 1, duration: d * 0.6, clearProps: 'transform,opacity' }, 0)
    .to(live.reveal, { relief: 1, duration: d * 0.8, ease: 'power2.inOut' }, d * 0.16)
    .from($('.mast > *'), { autoAlpha: 0, y: 22, duration: 0.9, stagger: 0.08, clearProps: 'all' }, d * 0.28)
    .from($('.mast .rule'), { scaleX: 0, transformOrigin: '0 50%', duration: 1.1, ease: 'power2.inOut' }, d * 0.3)
    .from($('.controls > *, .tools > *'), { autoAlpha: 0, y: 18, duration: 0.7, stagger: 0.07, clearProps: 'all' }, d * 0.52)
    .from($('.credit'), { autoAlpha: 0, duration: 0.8, clearProps: 'all' }, d * 0.8)
  return track(tl)
}
