/**
 * Penghubung situs ke intro/preloader (src/preloader/preloader.js).
 * Intro menunggu font + semua aset halaman; bagian situs yang butuh waktu lebih (mis. model 3D beranda)
 * bisa menahan intro dan melaporkan progresnya. Di halaman tanpa intro, semua fungsi ini tidak melakukan apa-apa.
 */
const pre = () => (typeof window !== 'undefined' ? window.TerbaikPreloader : undefined);

/** intro sedang tampil? */
export const introRunning = () => typeof document !== 'undefined' && document.documentElement.classList.contains('tb-loading');

/** intro masih menutupi seluruh layar (situs belum mulai tampil) */
export const introCovering = () => {
  if (typeof document === 'undefined') return false;
  const c = document.documentElement.classList;
  return c.contains('tb-loading') && !c.contains('tb-ready');
};

/**
 * Tahan intro sampai fungsi yang dikembalikan dipanggil, paling lama `maxMs`.
 * Panggil sedini mungkin (saat modul dimuat), sebelum aset halaman selesai dimuat.
 */
export function holdIntro(maxMs = 8000) {
  const p = pre();
  if (!p || !introRunning()) return () => {};
  let release = () => {};
  p.waitFor(new Promise((r) => { release = r; }), maxMs);
  return () => release();
}

/** progres sebuah sumber (0..1) untuk garis progres intro; bobot = porsi relatif terhadap font/aset halaman */
export function introProgress(key, value, weight) {
  const p = pre();
  if (p && p.progress && introRunning()) p.progress(key, value, weight);
}

/** selesai setelah intro benar-benar selesai (+ jeda `delayMs`); langsung bila tidak ada intro */
export function afterIntro(delayMs = 0) {
  return new Promise((resolve) => {
    const go = () => setTimeout(resolve, delayMs);
    if (!introRunning()) { go(); return; }
    window.addEventListener('terbaik:loaded', go, { once: true });
  });
}
