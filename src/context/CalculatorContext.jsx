import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { CONFIG, MQ_MOBILE } from '../config.js';
import { AREA, DEF, areaOf, compute, merge, textSummary } from '../lib/calc.js';
import { canDownloadFiles, copyText, saveFile } from '../lib/files.js';
import { clone, fs, prefersReducedMotion, slug } from '../lib/format.js';
import { DRAFT_KEY, HISTORY_KEY, readHistory, store } from '../lib/storage.js';
import { useScroll } from './ScrollContext.jsx';
import { useToast } from './ToastContext.jsx';

const CalcCtx = createContext(null);
export const useCalc = () => useContext(CalcCtx);

/**
 * Semua isian kalkulator, hasil hitung, riwayat dan aksi (simpan, reset, popup luas).
 * Dipakai bersama oleh formulir, kartu ringkasan, popup dan bar ponsel.
 */
export function CalculatorProvider({ children }) {
  const toast = useToast();
  const { goTo } = useScroll();

  const [st, setSt] = useState(() => merge(DEF, store.get(DRAFT_KEY) || {}));
  const [history, setHistory] = useState(readHistory);
  const [canFiles, setCanFiles] = useState(true);
  const [areaOpen, setAreaOpen] = useState(false);
  // naik setiap kali formulir diisi ulang dari luar (reset, muat riwayat, popup luas)
  const [syncRev, setSyncRev] = useState(0);
  const [flashRev, setFlashRev] = useState(0);

  const r = useMemo(() => compute(st), [st]);

  const stRef = useRef(st);
  useLayoutEffect(() => {
    stRef.current = st;
  }, [st]);
  const busy = useRef(false);
  const formRef = useRef(null);
  const sumRef = useRef(null);
  const sumCardRef = useRef(null);
  const luasRef = useRef(null);

  /* draf tersimpan otomatis */
  useEffect(() => {
    const t = setTimeout(() => store.set(DRAFT_KEY, st), 350);
    return () => clearTimeout(t);
  }, [st]);

  /* di pratinjau Claude tanpa izin unduhan, hanya format teks yang tersedia */
  useEffect(() => {
    let live = true;
    canDownloadFiles().then((ok) => {
      if (live && !ok) {
        setCanFiles(false);
        setSt((s) => ({ ...s, format: 'txt' }));
      }
    });
    return () => { live = false; };
  }, []);

  const patch = useCallback((p) => setSt((s) => ({ ...s, ...(typeof p === 'function' ? p(s) : p) })), []);
  const resync = useCallback(() => setSyncRev((n) => n + 1), []);

  const setLuas = useCallback((v) => patch({ luas: v, src: '' }), [patch]);
  const pickPack = useCallback((key) => patch({ pick: key }), [patch]);

  const setShape = useCallback((k) => patch({ shape: k }), [patch]);
  const setShapeValue = useCallback(
    (k, f, v) => patch((s) => ({ shapes: { ...s.shapes, [k]: { ...s.shapes[k], [f]: v > 0 ? v : 0 } } })),
    [patch]
  );

  const openArea = useCallback(() => setAreaOpen(true), []);
  const closeArea = useCallback(() => setAreaOpen(false), []);
  const applyArea = useCallback(() => {
    const s = stRef.current;
    const a = areaOf(s);
    if (a == null) return;
    const luas = Math.round(a * 100) / 100;
    patch({ luas, src: AREA[s.shape].d(s.shapes[s.shape]) });
    resync();
    setAreaOpen(false);
    setTimeout(() => setFlashRev((n) => n + 1), 220);
    toast(`Luas permukaan diisi ${fs(luas)} m².`);
  }, [patch, resync, toast]);

  const reset = useCallback(() => {
    const prev = clone(stRef.current);
    setSt({ ...clone(DEF), nama: prev.nama, format: canFiles ? DEF.format : 'txt' });
    resync();
    toast('Formulir dikembalikan ke awal.', 'Urungkan', () => {
      setSt(prev);
      resync();
    });
  }, [canFiles, resync, toast]);

  /* tombol "Hitung kebutuhan": ringkasan berdenyut, di ponsel digulir ke ringkasan */
  const hitung = useCallback(() => {
    const card = sumCardRef.current;
    if (card && card.animate && !prefersReducedMotion()) {
      card.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.04)', offset: 0.3 }, { transform: 'scale(1)' }], {
        duration: 500,
        easing: 'cubic-bezier(.2,.8,.2,1)'
      });
    }
    if (window.matchMedia(MQ_MOBILE).matches) goTo(sumRef.current);
  }, [goTo]);

  /* ---------- riwayat ---------- */
  const addHistory = useCallback((name, res, s) => {
    const list = store.get(HISTORY_KEY) || [];
    list.unshift({
      id: Date.now().toString(36),
      name: name || 'Proyek tanpa nama',
      at: Date.now(),
      st: clone(s),
      sum: { area: res.area, n25: res.n25, n5: res.n5, kg: res.kg }
    });
    store.set(HISTORY_KEY, list.slice(0, CONFIG.maksRiwayat));
    setHistory(readHistory());
  }, []);

  const loadHistory = useCallback(
    (id) => {
      const h = (store.get(HISTORY_KEY) || []).find((x) => x && x.id === id);
      if (!h) return;
      setSt(merge(DEF, { ...h.st, format: canFiles ? h.st.format : 'txt' }));
      resync();
      toast(`Proyek "${h.name}" dimuat.`);
    },
    [canFiles, resync, toast]
  );

  const deleteHistory = useCallback(
    (id) => {
      const list = store.get(HISTORY_KEY) || [];
      const i = list.findIndex((h) => h && h.id === id);
      if (i < 0) return;
      const [gone] = list.splice(i, 1);
      store.set(HISTORY_KEY, list);
      setHistory(readHistory());
      toast('Riwayat dihapus.', 'Urungkan', () => {
        const l = store.get(HISTORY_KEY) || [];
        l.splice(i, 0, gone);
        store.set(HISTORY_KEY, l);
        setHistory(readHistory());
      });
    },
    [toast]
  );

  /* ---------- simpan hasil (PDF, PNG atau teks) ---------- */
  const simpan = useCallback(async () => {
    const s = stRef.current;
    const res = compute(s);
    if (!(res.area > 0)) {
      toast('Isi luas permukaan terlebih dulu.');
      if (luasRef.current) luasRef.current.focus();
      return;
    }
    const name = s.nama.trim();
    if (s.format === 'txt') {
      const ok = await copyText(textSummary(res, s, name));
      addHistory(name, res, s);
      toast(ok ? 'Ringkasan disalin. Tersimpan juga di riwayat.' : 'Gagal menyalin. Hasil tetap tersimpan di riwayat.');
      return;
    }
    if (busy.current) return;
    busy.current = true;
    try {
      const { drawReport, reportBlob } = await import('../lib/report.js');
      const canvas = await drawReport(res, s, name);
      const blob = await reportBlob(canvas, s.format);
      addHistory(name, res, s);
      const ok = await saveFile(`${slug(name)}-terbaix.${s.format}`, blob);
      if (ok === true) toast(`${s.format.toUpperCase()} siap. Tersimpan juga di riwayat.`);
      else if (ok === false) toast('Penyimpanan dibatalkan. Hasil tetap ada di riwayat.');
      else {
        setCanFiles(false);
        patch({ format: 'txt' });
        toast('Unduhan tidak tersedia di tampilan ini. Ringkasan bisa disalin sebagai teks.');
      }
    } catch (e) {
      console.error(e);
      toast('File belum bisa dibuat. Coba format Teks (salin).');
    } finally {
      busy.current = false;
    }
  }, [addHistory, patch, toast]);

  const value = {
    st, r, history, canFiles, areaOpen, syncRev, flashRev,
    refs: { form: formRef, sum: sumRef, sumCard: sumCardRef, luas: luasRef },
    patch, setLuas, pickPack, setShape, setShapeValue,
    openArea, closeArea, applyArea, reset, hitung, simpan, loadHistory, deleteHistory
  };
  return <CalcCtx.Provider value={value}>{children}</CalcCtx.Provider>;
}
