import { card } from './styles.js';

/** Satu langkah bernomor dengan garis penghubung ke langkah berikutnya */
export default function Step({ n, titleId, title, desc, children }) {
  return (
    <section
      aria-labelledby={titleId}
      className={
        'relative grid grid-cols-[44px_minmax(0,1fr)] gap-4 ' +
        'before:absolute before:top-[52px] before:-bottom-[22px] before:left-[21px] before:w-0.5 before:bg-line last:before:hidden ' +
        'max-sm:grid-cols-1 max-sm:before:hidden'
      }
    >
      <div
        aria-hidden="true"
        className={
          'grid size-11 place-items-center rounded-full bg-navy font-display text-[17px] leading-none font-bold text-white ring-5 ring-mist ' +
          'max-sm:absolute max-sm:top-[18px] max-sm:right-[18px] max-sm:size-[34px] max-sm:text-[15px] max-sm:ring-0'
        }
      >
        {n}
      </div>
      <div className={card}>
        <div className="mb-[18px] flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 max-sm:pr-11">
          <h3 id={titleId} className="text-xl font-semibold">{title}</h3>
          <p className="w-full text-[14.5px] text-muted">{desc}</p>
        </div>
        {children}
      </div>
    </section>
  );
}
