import CalculatorSection from './components/calculator/CalculatorSection.jsx';
import Icon from './components/ui/Icon.jsx';
import Logo from './components/ui/Logo.jsx';
import { CONFIG } from './config.js';
import { CalculatorProvider } from './context/CalculatorContext.jsx';
import { NativeScrollProvider } from './context/ScrollContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';

/** Halaman khusus kalkulator: tanpa beranda, keunggulan, data teknis, panduan dan FAQ */
export default function KalkulatorApp() {
  return (
    <NativeScrollProvider>
      <ToastProvider>
        <CalculatorProvider>
          <div className="flex min-h-svh flex-col bg-mist">
            <header className="bg-header sticky top-0 z-60 text-white shadow-[inset_0_-1px_0_rgba(233,185,73,.3)]">
              <div className="mx-auto flex h-16 max-w-[calc(1240px_+_2*max(5vw,16px))] items-center justify-between gap-4 px-page">
                <Logo href="#kalkulator" label="Terbaix, ke awal kalkulator" size="text-[27px]" />
                <span className="inline-flex items-center gap-2 rounded-full border border-white/18 bg-white/10 px-3.5 py-2 text-[13.5px] font-[650] text-white">
                  <Icon name="calc" className="size-[18px]" />
                  Kalkulator cat
                </span>
              </div>
            </header>
            <main className="flex-1">
              <CalculatorSection variant="page" />
            </main>
            <footer className="px-page pb-8 max-md:pb-28">
              <div className="mx-auto flex max-w-[1240px] flex-wrap justify-between gap-2 border-t border-line pt-5 text-[13px] text-muted">
                <span>© {new Date().getFullYear()} Terbaix.</span>
                <span>
                  Daya sebar teoritis {CONFIG.dayaSebar[0]}–{CONFIG.dayaSebar[1]} m²/kg per lapis. Hasil kalkulator bersifat estimasi.
                </span>
              </div>
            </footer>
          </div>
        </CalculatorProvider>
      </ToastProvider>
    </NativeScrollProvider>
  );
}
