import { existsSync, readFileSync, renameSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, normalizePath } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import pxtorem from 'postcss-pxtorem';

const root = dirname(fileURLToPath(import.meta.url));

/*
 * Intro / preloader (src/preloader/): disisipkan langsung ke HTML di tempat komentar <!-- tb-intro -->,
 * bukan sebagai modul, agar mulai tampil & bergerak sebelum bundle JavaScript situs selesai diunduh.
 * Hanya index.html yang memakainya; tambahkan <!-- tb-intro --> di halaman lain bila perlu.
 */
function introPlugin() {
  const dir = resolve(root, 'src/preloader');
  const dirN = normalizePath(dir);
  const read = (f) => readFileSync(join(dir, f), 'utf8').trim();
  return {
    name: 'terbaix-intro',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        if (!html.includes('<!-- tb-intro -->')) return html;
        return html
          .replace('</head>', () => `  <style>\n${read('preloader.css')}\n</style>\n    <script>\n${read('head.js')}\n</script>\n  </head>`)
          .replace('<!-- tb-intro -->', () => `<div id="tb-preloader" aria-hidden="true"><canvas></canvas></div>\n    <script>\n${read('preloader.js')}\n</script>`);
      }
    },
    // perubahan file intro -> muat ulang halaman (bukan HMR)
    handleHotUpdate({ file, server }) {
      if (normalizePath(file).startsWith(dirN)) {
        server.ws.send({ type: 'full-reload' });
        return [];
      }
    }
  };
}

/*
 * Dua halaman dalam satu proyek:
 *   index.html       situs lengkap (beranda 3D, keunggulan, kalkulator, data teknis, panduan, FAQ)
 *   kalkulator.html  khusus kalkulator
 *
 * `npm run build`            -> dist/ berisi kedua halaman (+ public/peta/ untuk peta 3D cabang)
 * `npm run build:kalkulator` -> dist-kalkulator/index.html, hanya kalkulator (siap di-upload sendiri;
 *                               aset peta 3D tidak ikut karena halaman ini tidak memuat peta)
 */
export default defineConfig(({ mode }) => {
  const onlyCalc = mode === 'kalkulator';
  const input = onlyCalc
    ? { kalkulator: resolve(root, 'kalkulator.html') }
    : { main: resolve(root, 'index.html'), kalkulator: resolve(root, 'kalkulator.html') };

  return {
    base: './',
    /*
     * Semua ukuran px di CSS (termasuk kelas Tailwind seperti text-[15px]) diubah ke rem saat build,
     * sehingga seluruh tampilan ikut skala font dasar <html> (lihat --skala di styles/index.css).
     * px di JavaScript (kanvas PDF/PNG, peta 3D) tidak terpengaruh. Garis 1px dan media query tetap px.
     */
    css: {
      postcss: {
        plugins: [pxtorem({ rootValue: 16, propList: ['*'], minPixelValue: 2, mediaQuery: false })]
      }
    },
    plugins: [
      introPlugin(),
      react(),
      tailwindcss(),
      onlyCalc && {
        name: 'kalkulator-jadi-index',
        apply: 'build',
        writeBundle(opts) {
          const from = join(opts.dir, 'kalkulator.html');
          if (existsSync(from)) renameSync(from, join(opts.dir, 'index.html'));
          rmSync(join(opts.dir, 'peta'), { recursive: true, force: true });
        }
      }
    ].filter(Boolean),
    build: {
      outDir: onlyCalc ? 'dist-kalkulator' : 'dist',
      chunkSizeWarningLimit: 900,
      rolldownOptions: { input }
    }
  };
});
