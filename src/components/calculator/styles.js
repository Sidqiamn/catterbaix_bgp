/* Kelas Tailwind yang dipakai berulang di formulir kalkulator */

export const card =
  'rounded-[20px] border border-line bg-white p-[clamp(18px,2.4vw,28px)] ' +
  'shadow-[0_1px_2px_rgba(15,20,66,.05),0_14px_30px_-24px_rgba(15,20,66,.3)]';

export const field = 'grid content-start gap-[7px]';
export const label = 'flex justify-between gap-2 text-sm font-[650]';
export const hint = 'text-[13px] text-muted';

/** kotak input, select dan kotak isian statis (tanpa font-weight agar bisa ditambahkan sendiri) */
export const controlBox =
  'h-12 w-full appearance-none rounded-xl border border-line bg-field px-3.5 text-base leading-none text-ink ' +
  'transition-[border-color,box-shadow] duration-200 hover:border-[#8c9be9] ' +
  'focus:border-accent focus:ring-3 focus:ring-accent/22 focus:outline-none ' +
  'aria-[invalid=true]:border-err aria-[invalid=true]:ring-3 aria-[invalid=true]:ring-err/18';

export const control = `${controlBox} font-[550]`;

/** satuan di dalam kotak input (m², m) */
export const unitTag = 'pointer-events-none absolute top-1/2 right-[13px] -translate-y-1/2 text-[14.5px] not-italic text-muted';
