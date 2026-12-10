import { renameSync, existsSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const root = dirname(fileURLToPath(import.meta.url));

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
    plugins: [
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
