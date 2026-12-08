import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

const ToastCtx = createContext(() => {});
/** toast(pesan, labelTombol?, aksi?) -> notifikasi kecil di bawah layar, dengan tombol "Urungkan" bila ada aksi */
export const useToast = () => useContext(ToastCtx);

const EASE = 'cubic-bezier(.2,.8,.2,1)';

export function ToastProvider({ children }) {
  const [t, setT] = useState({ msg: '', act: '', show: false, hasAct: false });
  const fnRef = useRef(null);
  const timer = useRef(0);

  const toast = useCallback((msg, act, fn) => {
    fnRef.current = fn || null;
    setT({ msg, act: act || 'Urungkan', show: true, hasAct: !!fn });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setT((s) => ({ ...s, show: false })), fn ? 6000 : 3800);
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);

  const onAct = () => {
    const fn = fnRef.current;
    fnRef.current = null;
    setT((s) => ({ ...s, show: false }));
    if (fn) fn();
  };

  return (
    <ToastCtx.Provider value={toast}>
      {children}
      <div
        role="status"
        aria-live="polite"
        style={{
          transition: t.show ? `translate .4s ${EASE}, visibility 0s` : `translate .4s ${EASE}, visibility 0s linear .4s`
        }}
        className={
          'fixed bottom-6 left-1/2 z-80 flex max-w-[calc(100vw-24px)] -translate-x-1/2 items-center gap-3.5 rounded-[14px] ' +
          'bg-ink py-3 pr-3 pl-[18px] text-[14.5px] text-white shadow-[0_16px_40px_-12px_rgba(5,7,31,.6)] max-md:bottom-24 ' +
          (t.show ? 'visible translate-y-0' : 'invisible translate-y-[calc(100%+60px)]')
        }
      >
        <span>{t.msg}</span>
        {t.hasAct && (
          <button
            type="button"
            onClick={onAct}
            className="min-h-10 rounded-[10px] border-0 bg-white/12 px-3.5 text-sm leading-none font-bold text-gold-2"
          >
            {t.act}
          </button>
        )}
      </div>
    </ToastCtx.Provider>
  );
}
