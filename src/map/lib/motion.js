import { gsap } from 'gsap'

/**
 * Satu pintu untuk GSAP di modul peta.
 *
 * gsap.ticker adalah satu-satunya jam: PetaApp menggambar adegan Three.js dari detak yang sama, jadi dalam tiap frame
 * urutannya selalu animasi GSAP -> OrbitControls -> render. Tidak ada dua loop yang saling mendahului.
 */
export { gsap }

const mq = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null
/** pengguna meminta gerakan dikurangi: perpindahan kamera dan UI menjadi langsung */
export const reducedMotion = () => !!mq?.matches

// ---------------------------------------------------------------- halaman tempat peta ditanam sedang digulir?
let scrollUntil = 0
const onScroll = () => (scrollUntil = performance.now() + 140)
/** pantau guliran halaman; mengembalikan fungsi untuk berhenti memantau */
export function watchScroll() {
  window.addEventListener('scroll', onScroll, { passive: true })
  return () => window.removeEventListener('scroll', onScroll)
}
export const pageMoving = () => performance.now() < scrollUntil

// ---------------------------------------------------------------- kapan layar perlu digambar terus
let busyUntil = 0
/** ada yang bergerak: gambar tiap frame selama `sec` detik ke depan (selebihnya cukup laju santai untuk riak air) */
export const touch = (sec = 0.35) => {
  busyUntil = Math.max(busyUntil, gsap.ticker.time + sec)
}
export const isBusy = () => gsap.ticker.time < busyUntil

// ---------------------------------------------------------------- animasi adegan 3D (bisa dijeda bersama)
const running = new Set()
let frozen = false

/**
 * Daftarkan animasi yang menggerakkan adegan 3D. Saat gambar dibekukan (halaman sedang digulir, peta di luar layar)
 * animasinya ikut berhenti lalu diteruskan, sehingga kamera tidak meloncat ketika gambar berjalan lagi.
 */
export function scene(anim) {
  running.add(anim)
  if (frozen) anim.pause()
  return anim
}

export function freezeScene(on) {
  if (on === frozen) return
  frozen = on
  for (const a of running) {
    if (!a.parent && a.totalProgress() >= 1) running.delete(a)
    else if (on) a.pause()
    else a.resume()
  }
}

/** hentikan dan lupakan satu animasi adegan */
export function stopScene(anim) {
  if (!anim) return
  anim.kill()
  running.delete(anim)
}

/** dipanggil tiap frame: animasi yang selesai dilepas, yang masih jalan membuat layar terus digambar */
export function sweepScene() {
  for (const a of running) {
    if (a.totalProgress() >= 1 || (!a.parent && !a.paused())) running.delete(a)
    else if (!a.paused()) touch(0.12)
  }
}
