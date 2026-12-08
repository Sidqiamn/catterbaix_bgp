import { useCalc } from '../../context/CalculatorContext.jsx';
import AreaDialog from './AreaDialog.jsx';
import MobileBar from './MobileBar.jsx';
import ProjectStep from './ProjectStep.jsx';
import SaveStep from './SaveStep.jsx';
import SummaryCard from './SummaryCard.jsx';

/**
 * Kalkulator lengkap: langkah formulir di kiri, ringkasan lengket di kanan.
 * variant="site"  -> bagian di situs lengkap (judul h2, gelombang di atas)
 * variant="page"  -> halaman khusus kalkulator (judul h1)
 * Harus berada di dalam ToastProvider, ScrollProvider dan CalculatorProvider.
 */
export default function CalculatorSection({ variant = 'site' }) {
  const { refs } = useCalc();
  const page = variant === 'page';

  return (
    <section
      id="kalkulator"
      aria-labelledby="calcTitle"
      className={
        'relative z-4 bg-mist px-page ' +
        (page ? 'pt-[clamp(28px,4vw,56px)] pb-[clamp(56px,7vw,96px)]' : 'pt-[clamp(40px,5vw,72px)] pb-[clamp(56px,7vw,96px)]')
      }
    >
      {!page && (
        <svg
          viewBox="0 0 1440 90"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 -top-[89px] h-[90px] w-full fill-mist"
        >
          <path d="M0,90 L0,64 C300,10 760,-8 1440,52 L1440,90 Z" />
        </svg>
      )}
      <div className="mx-auto max-w-[1240px]">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
          {page ? (
            <div>
              <p className="mb-2.5 text-[13.5px] font-[650] tracking-[.02em] text-accent">Terbaix Hyper White · Specialist Cat Putih</p>
              <h1 id="calcTitle" className="text-[clamp(32px,4.2vw,52px)] leading-[1.05] font-extrabold tracking-[-.03em] text-navy">
                Kalkulator kebutuhan cat
              </h1>
            </div>
          ) : (
            <h2 id="calcTitle" className="text-[clamp(30px,3.4vw,44px)] font-bold">Hitung kebutuhan cat Anda</h2>
          )}
          <p className="max-w-[34em] text-muted">
            {page
              ? 'Isi luas dan kondisi bidang. Ringkasan kebutuhan dan pilihan kemasan pail atau galon langsung diperbarui setiap kali Anda mengubah angka.'
              : 'Isi data proyek. Ringkasan kebutuhan langsung diperbarui dengan rumus daya sebar Terbaix setiap kali Anda mengubah angka.'}
          </p>
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)_minmax(330px,400px)] items-start gap-7 max-[62.5rem]:grid-cols-[minmax(0,1fr)_330px] max-[62.5rem]:gap-5 max-md:grid-cols-1">
          <form ref={refs.form} noValidate autoComplete="off" onSubmit={(e) => e.preventDefault()} className="m-0 grid gap-[18px]">
            <ProjectStep />
            <SaveStep />
          </form>
          <SummaryCard />
        </div>
      </div>
      <AreaDialog />
      <MobileBar />
    </section>
  );
}
