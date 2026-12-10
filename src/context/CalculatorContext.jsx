import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { CONFIG } from '../config.js';
import { AREA, CUT_MAX, DEF, areaInfo, calcKey, compute, cutWords, defaultCuts, merge, newCut, phoneError, textSummary } from '../lib/calc.js';
import { flushQueue, submitCalc } from '../lib/database.js';
import { canDownloadFiles, copyText, saveFile } from '../lib/files.js';
import { clone, fs, prefersReducedMotion, slug } from '../lib/format.js';
import { DRAFT_KEY, HISTORY_KEY, readHistory, store } from '../lib/storage.js';
import { useToast } from './ToastContext.jsx';

const CalcCtx = createContext(null);
export const useCalc = () => useContext(CalcCtx);

/**
 * Semua isian kalkulator, hasil hitung, riwayat dan aksi (simpan, reset, popup luas).
 * Dipakai bersama oleh formulir, kartu ringkasan, popup dan bar ponsel.
 */
export function CalculatorProvider({ children }) {
  const toast = useToast();

  const [st, setSt] = useState(() => merge(DEF, store.get(DRAFT_KEY) || {}));
  const [history, setHistory] = useState(readHistory);
  const [canFiles, setCanFiles] = useState(true);
  const [areaOpen, setAreaOpen] = useState(false);
  // naik setiap kali formulir diisi ulang dari luar (reset, muat riwayat, popup luas)
  const [syncRev, setSyncRev] = useState(0);
  const [flashRev, setFlashRev] = useState(0);

  /*
   * Hasil hanya dihitung saat tombol "Hitung kebutuhan" diklik: calc = { st (salinan isian), r (hasil), at }.
   * Bila isian yang memengaruhi hasil berubah sesudahnya, hasil ditandai "perlu dihitung ulang" (stale).
   */
  const [calc, setCalc] = useState(null);
  const [calcRev, setCalcRev] = useState(0);
  const [computing, setComputing] = useState(false);
  const [needLuas, setNeedLuas] = useState(false);
  const r = calc ? calc.r : null;
  const stale = useMemo(() => Boolean(calc) && calcKey(calc.st) !== calcKey(st), [calc, st]);

  const stRef = useRef(st);
  const calcRef = useRef(calc);
  useLayoutEffect(() => {
    stRef.current = st;
    calcRef.current = calc;
  }, [st, calc]);
  const busy = useRef(false);
  const formRef = useRef(null);
  const sumRef = useRef(null);
  const sumCardRef = useRef(null);
  const luasRef = useRef(null);
  const hpRef = useRef(null);
  const hitungRef = useRef(null);

  /* draf tersimpan otomatis */
  useEffect(() => {
    const t = setTimeout(() => store.set(DRAFT_KEY, st), 350);
    return () => clearTimeout(t);
  }, [st]);

  /* kiriman ke spreadsheet yang tertunda (mis. sempat offline) dicoba lagi saat halaman dibuka */
  useEffect(() => {
    const t = setTimeout(flushQueue, 2500);
    return () => clearTimeout(t);
  }, []);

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

  const setLuas = useCallback((v) => {
    if (v > 0) setNeedLuas(false);
    patch({ luas: v, src: '', kotor: 0, potong: 0 });
  }, [patch]);

  const setShape = useCallback((k) => patch({ shape: k }), [patch]);
  const setShapeValue = useCallback(
    (k, f, v) => patch((s) => ({ shapes: { ...s.shapes, [k]: { ...s.shapes[k], [f]: v > 0 ? v : 0 } } })),
    [patch]
  );

  /* pengurangan luas (jendela, pintu, dll.) di popup */
  const setCutOn = useCallback((on) => patch((s) => ({ cutOn: on, cuts: on && s.cuts.length === 0 ? defaultCuts() : s.cuts })), [patch]);
  const addCut = useCallback((k) => {
    const c = newCut(k);
    patch((s) => (s.cuts.length >= CUT_MAX ? {} : { cutOn: true, cuts: [...s.cuts, c] }));
    return c.id;
  }, [patch]);
  const updateCut = useCallback((id, p) => patch((s) => ({ cuts: s.cuts.map((c) => (c.id === id ? { ...c, ...p } : c)) })), [patch]);
  const removeCut = useCallback((id) => patch((s) => ({ cuts: s.cuts.filter((c) => c.id !== id) })), [patch]);

  const openArea = useCallback(() => setAreaOpen(true), []);
  const closeArea = useCallback(() => setAreaOpen(false), []);
  const applyArea = useCallback(() => {
    const s = stRef.current;
    const info = areaInfo(s);
    if (!info.ok) return;
    const round = (v) => Math.round(v * 100) / 100;
    const luas = round(info.net);
    const base = AREA[s.shape].d(s.shapes[s.shape]);
    const cut = info.cut > 0;
    setNeedLuas(false);
    patch({
      luas,
      src: cut ? `${base}, dikurangi ${cutWords(s.cuts)}` : base,
      kotor: cut ? round(info.gross) : 0,
      potong: cut ? round(info.cut) : 0
    });
    resync();
    setAreaOpen(false);
    setTimeout(() => setFlashRev((n) => n + 1), 220);
    toast(cut ? `Luas permukaan diisi ${fs(luas)} m² (${fs(info.gross)} m² dikurangi ${fs(info.cut)} m²).` : `Luas permukaan diisi ${fs(luas)} m².`);
  }, [patch, resync, toast]);

  /* reset: semua isian dikosongkan (termasuk nama, nomor HP, luas dan isian popup); hasil hitung dihapus */
  const reset = useCallback(() => {
    const prev = clone(stRef.current);
    const prevCalc = calcRef.current;
    setSt({ ...clone(DEF), format: canFiles ? DEF.format : 'txt' });
    setCalc(null);
    setNeedLuas(false);
    resync();
    toast('Semua isian dikosongkan.', 'Urungkan', () => {
      setSt(prev);
      setCalc(prevCalc);
      resync();
    });
  }, [canFiles, resync, toast]);

  /* tombol "Hitung kebutuhan": periksa isian, hitung, lalu ringkasan berdenyut */
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const hitung = useCallback(() => {
    const s = stRef.current;
    if (!(s.luas > 0)) {
      setNeedLuas(true);
      toast('Isi luas permukaan dulu, atau hitung lewat "Tidak tahu luasnya?".');
      if (luasRef.current) luasRef.current.focus();
      return;
    }
    const hpErr = phoneError(s.hp);
    if (hpErr) {
      toast(`Periksa nomor HP. ${hpErr}`);
      if (hpRef.current) hpRef.current.focus();
      return;
    }
    const commit = () => {
      const snap = clone(stRef.current);
      const res = compute(snap);
      setCalc({ st: snap, r: res, at: Date.now() });
      submitCalc(snap, res); // ke database spreadsheet (bila CONFIG.database.url diisi)
      setCalcRev((n) => n + 1);
      setComputing(false);
      const card = sumCardRef.current;
      if (card && card.animate && !prefersReducedMotion()) {
        card.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.035)', offset: 0.3 }, { transform: 'scale(1)' }], {
          duration: 520,
          easing: 'cubic-bezier(.2,.8,.2,1)'
        });
      }
    };
    clearTimeout(timer.current);
    if (prefersReducedMotion()) return commit();
    // jeda singkat "Menghitung..." agar perubahan hasil terasa
    setComputing(true);
    timer.current = setTimeout(commit, 480);
  }, [toast]);

  /* ---------- riwayat ---------- */
  const addHistory = useCallback((name, res, s) => {
    const list = store.get(HISTORY_KEY) || [];
    list.unshift({
      id: Date.now().toString(36),
      name: name || 'Proyek tanpa nama',
      at: Date.now(),
      st: clone(s),
      sum: { area: res.area, n25: res.n25, kg: res.kg }
    });
    store.set(HISTORY_KEY, list.slice(0, CONFIG.maksRiwayat));
    setHistory(readHistory());
  }, []);

  const loadHistory = useCallback(
    (id) => {
      const h = (store.get(HISTORY_KEY) || []).find((x) => x && x.id === id);
      if (!h) return;
      const loaded = merge(DEF, { ...h.st, format: canFiles ? h.st.format : 'txt' });
      setSt(loaded);
      // riwayat adalah hasil yang pernah dihitung: langsung tampilkan hasilnya
      if (loaded.luas > 0) {
        setCalc({ st: clone(loaded), r: compute(loaded), at: h.at });
        setCalcRev((n) => n + 1);
      } else setCalc(null);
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
  /** hasil siap disimpan/dibagikan? bila belum, beri tahu cara memperbaruinya */
  const ensureResult = useCallback(() => {
    const c = calcRef.current;
    if (!c) {
      toast('Klik "Hitung kebutuhan" terlebih dulu.', 'Hitung sekarang', () => hitung());
      return false;
    }
    if (calcKey(c.st) !== calcKey(stRef.current)) {
      toast('Isian berubah. Hitung ulang agar hasilnya sesuai.', 'Hitung ulang', () => hitung());
      return false;
    }
    return true;
  }, [hitung, toast]);

  /** isian untuk disimpan: angka dari hasil terakhir, nama & nomor HP terbaru */
  const resultState = () => ({ ...calcRef.current.st, nama: stRef.current.nama, hp: stRef.current.hp, format: stRef.current.format });

  const simpan = useCallback(async () => {
    if (!ensureResult()) return;
    const s = resultState();
    const res = calcRef.current.r;
    const hpErr = phoneError(s.hp);
    if (hpErr) {
      toast(`Periksa nomor HP. ${hpErr}`);
      if (hpRef.current) hpRef.current.focus();
      return;
    }
    const name = s.nama.trim();
    if (s.format === 'txt') {
      const ok = await copyText(textSummary(res, s));
      addHistory(name, res, s);
      toast(ok ? 'Ringkasan disalin. Tersimpan juga di riwayat.' : 'Gagal menyalin. Hasil tetap tersimpan di riwayat.');
      return;
    }
    if (busy.current) return;
    busy.current = true;
    try {
      const { drawReport, reportBlob } = await import('../lib/report.js');
      const canvas = await drawReport(res, s);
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addHistory, ensureResult, patch, toast]);

  const value = {
    st, r, calc, stale, calcRev, computing, needLuas, history, canFiles, areaOpen, syncRev, flashRev,
    refs: { form: formRef, sum: sumRef, sumCard: sumCardRef, luas: luasRef, hp: hpRef, hitung: hitungRef },
    patch, setLuas, setShape, setShapeValue, setCutOn, addCut, updateCut, removeCut,
    openArea, closeArea, applyArea, reset, hitung, ensureResult, simpan, loadHistory, deleteHistory
  };
  return <CalcCtx.Provider value={value}>{children}</CalcCtx.Provider>;
}
