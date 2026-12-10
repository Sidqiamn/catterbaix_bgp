import { useId } from 'react';
import { CONFIG } from '../../config.js';
import { f1 } from '../../lib/format.js';
import Button from '../ui/Button.jsx';
import Icon from '../ui/Icon.jsx';
import Logo from '../ui/Logo.jsx';

/* ---------------- Panduan aplikasi ---------------- */
const GUIDE = [
  ['wall', 'Siapkan permukaan', 'Pastikan dinding bersih, kering dan bebas debu, minyak atau cat lama yang mengelupas.'],
  ['drop', 'Aduk dan encerkan', `Aduk cat hingga rata. Bila perlu, encerkan dengan air bersih maksimal ${CONFIG.pengenceranMaks}%.`],
  [
    'layers',
    'Aplikasikan cat primer',
    'Aplikasikan cat primer secara merata menggunakan kuas, roll, atau spray. Biarkan hingga kering sebelum melanjutkan ke lapisan cat berikutnya.'
  ],
  ['roller', 'Lapis pertama', 'Aplikasikan dengan kuas, roll atau spray. Kering sentuh permukaan dalam ½ jam.'],
  ['clock', 'Lapis kedua', 'Lanjutkan minimal 2 jam kemudian. Hasil terbaik didapat setelah 1 malam.']
];

/* 5 kartu: satu baris di layar lebar, 3 + 2 di tablet, 2 + 2 + 1 di layar kecil, satu kolom di ponsel */
const guideSpan = (i, n) =>
  i < 3 ? 'md:col-span-2 xl:col-span-1' : i === n - 1 && n % 2 ? 'sm:col-span-2 md:col-span-3 xl:col-span-1' : 'md:col-span-3 xl:col-span-1';

export function GuideSection() {
  return (
    <section id="panduan" aria-labelledby="guideTitle" className="bg-guide relative z-4 px-page py-[clamp(56px,7vw,96px)] text-white">
      <div className="mx-auto max-w-[1240px]">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
          <h2 id="guideTitle" className="text-[clamp(28px,3vw,40px)] font-bold">Panduan aplikasi</h2>
          <p className="max-w-[30em] text-[#e8eeff]/74">Lima langkah agar daya tutup dan daya sebar sesuai perhitungan.</p>
        </div>
        <ol className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-6 xl:grid-cols-5">
          {GUIDE.map(([icon, title, text], i) => (
            <li key={title} className={`relative rounded-[20px] border border-white/11 bg-white/6 px-[22px] py-6 xl:px-5 ${guideSpan(i, GUIDE.length)}`}>
              <span aria-hidden="true" className="absolute top-6 right-[22px] font-display text-[15px] leading-none font-bold tracking-[.04em] text-gold-2/75 xl:right-5">
                {String(i + 1).padStart(2, '0')}
              </span>
              <span className="mb-[18px] grid size-[52px] place-items-center rounded-2xl bg-gold/14 text-gold-2">
                <Icon name={icon} className="size-[26px]" />
              </span>
              <h3 className="text-lg font-semibold">{title}</h3>
              <p className="mt-2 text-[15px] text-[#e8eeff]/74">{text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ---------------- FAQ ---------------- */
const [DS_MIN, DS_MAX] = CONFIG.dayaSebar;
const PAIL = `${CONFIG.namaKemasan[0]} ${CONFIG.kemasan[0]} kg`;
const k = 1 + CONFIG.pengenceranMaks / 100;
const PAIL_ENCER = `${f1((DS_MIN * k * CONFIG.kemasan[0]) / 2)}–${f1((DS_MAX * k * CONFIG.kemasan[0]) / 2)}`;

const FAQ = [
  ['Berapa lapis yang dibutuhkan?', 'Dua lapis. Daya tutup Terbaix dijamin menutup permukaan maksimal dalam 2 lapis, jadi kalkulator memakai 2 lapis sebagai pilihan awal.'],
  ['Bolehkah Terbaix diencerkan?', `Boleh, maksimal ${CONFIG.pengenceranMaks}% dengan air bersih. Pengenceran menambah daya sebar: satu ${PAIL} dengan pengenceran ${CONFIG.pengenceranMaks}% menutup ${PAIL_ENCER} m² untuk 2 lapis.`],
  ['Apakah bisa untuk eksterior?', 'Terbaix dikhususkan untuk interior: plesteran semen, beton, batu bata, kayu, gypsum, asbes, hardboard dan softboard.'],
  [
    'Mengapa hasilnya berupa rentang?',
    `Daya sebar teoritis ${DS_MIN}–${DS_MAX} m²/kg per lapis bergantung pada kondisi permukaan. Rekomendasi kemasan dihitung dari angka ${DS_MIN} m²/kg agar cat tidak kurang di tengah pekerjaan, lalu dibulatkan ke atas dalam ${PAIL}.`
  ],
  [
    'Bagaimana jika dinding ada jendela atau pintunya?',
    'Klik "Tidak tahu luasnya?" di kalkulator, isi ukuran bidang, lalu nyalakan "Hitung detail pengurangan". Tambahkan jendela, pintu, roster atau bagian lain yang tidak dicat (ukuran standar sudah terisi, tinggal disesuaikan), dan luasnya otomatis dikurangkan.'
  ],
  ['Apa itu loss factor?', 'Bagian cat yang terbuang saat aplikasi, misalnya tertinggal di alat, tercecer atau menjadi overspray. Nilainya dijumlahkan dari metode aplikasi (5–20%) dan jenis bidang (5–25%).']
];

export function FaqSection() {
  return (
    <section id="faq" aria-labelledby="faqTitle" className="relative z-4 bg-mist px-page py-[clamp(56px,7vw,96px)]">
      <div className="mx-auto grid max-w-[1240px] grid-cols-[minmax(0,.8fr)_minmax(0,1.2fr)] items-start gap-[clamp(24px,5vw,72px)] max-md:grid-cols-1">
        <div>
          <h2 id="faqTitle" className="text-[clamp(28px,3vw,40px)] font-bold">Pertanyaan yang sering diajukan</h2>
          <p className="mt-3.5 text-muted">Belum menemukan jawaban? Pelajari panduan aplikasi dan data teknis Terbaix.</p>
          <Button href="#panduan" variant="line" className="mt-[22px]">
            Lihat panduan
            <Icon name="arrow" />
          </Button>
        </div>
        <div className="grid gap-2.5">
          {FAQ.map(([q, a]) => (
            <details key={q} className="group overflow-hidden rounded-2xl border border-line bg-white">
              <summary className="flex min-h-14 list-none items-center justify-between gap-4 px-5 py-[18px] font-[650] [&::-webkit-details-marker]:hidden">
                {q}
                <Icon name="chev" className="size-5 text-accent transition-transform duration-250 group-open:rotate-180" />
              </summary>
              <p className="px-5 pb-[18px] text-muted">{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------------- Ajakan + footer ---------------- */
export function CtaBand() {
  const id = useId().replace(/:/g, '');
  return (
    <section aria-labelledby="ctaTitle" className="bg-cta relative z-4 overflow-hidden px-page py-[clamp(48px,6vw,80px)] text-white">
      <svg
        viewBox="0 0 600 400"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none absolute -right-[5%] -bottom-[30%] h-[140%] w-3/5 opacity-70"
      >
        <defs>
          <linearGradient id={`gd${id}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#e9b949" stopOpacity="0" />
            <stop offset=".6" stopColor="#e9b949" stopOpacity=".75" />
            <stop offset="1" stopColor="#fbe39a" />
          </linearGradient>
        </defs>
        <path d="M0,380 C200,360 420,260 600,40" fill="none" stroke={`url(#gd${id})`} strokeWidth="2" />
        <path d="M0,400 C220,372 440,280 600,80" fill="none" stroke="#cfe5ff" strokeOpacity=".5" strokeWidth="1.5" />
      </svg>
      <div className="relative mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-6">
        <div>
          <h2 id="ctaTitle" className="max-w-[18ch] text-[clamp(28px,3.2vw,42px)] font-bold">Siap membuat dinding putih bersih?</h2>
          <p className="mt-2.5 max-w-[34em] text-[#e8eeff]/75">
            Hitung kebutuhan cat dalam satu menit, lalu bawa ringkasannya ke toko bangunan langganan Anda.
          </p>
        </div>
        <Button href="#kalkulator" variant="gold">
          <Icon name="calc" />
          Mulai hitung
        </Button>
      </div>
    </section>
  );
}

const footLink = 'inline-flex min-h-9 items-center text-[14.5px] no-underline hover:text-white';

export function Footer() {
  return (
    <footer className="relative z-4 bg-deeper px-page pt-14 pb-7 text-[#e1e8ff]/75">
      <div className="mx-auto grid max-w-[1240px] grid-cols-[minmax(0,1.6fr)_repeat(2,minmax(0,1fr))] gap-8 max-[56.25rem]:grid-cols-2 max-xs:grid-cols-1">
        <div className="max-[56.25rem]:col-span-full">
          <Logo href="#beranda" tone="text-white" />
          <p className="mt-3.5 max-w-[26em] text-[14.5px]">Specialist cat putih untuk interior. Daya tutup HYPER, cukup dua lapis.</p>
        </div>
        <div>
          <h3 className="mb-3.5 font-sans text-[14.5px] leading-[1.2] font-[650] text-white">Produk</h3>
          <ul className="grid gap-1">
            <li><a href="#keunggulan" className={footLink}>Keunggulan</a></li>
            <li><a href="#data-teknis" className={footLink}>Data teknis</a></li>
            <li><a href="#kalkulator" className={footLink}>Kalkulator cat</a></li>
          </ul>
        </div>
        <div>
          <h3 className="mb-3.5 font-sans text-[14.5px] leading-[1.2] font-[650] text-white">Bantuan</h3>
          <ul className="grid gap-1">
            <li><a href="#panduan" className={footLink}>Panduan aplikasi</a></li>
            <li><a href="#lokasi" className={footLink}>Lokasi cabang</a></li>
            <li><a href="#faq" className={footLink}>FAQ</a></li>
          </ul>
        </div>
      </div>
      <div className="mx-auto mt-10 flex max-w-[1240px] flex-wrap justify-between gap-2 border-t border-white/8 pt-5 text-[13px] text-[#e1e8ff]/55">
        <span>© {new Date().getFullYear()} Terbaix.</span>
        <span>Hasil kalkulator bersifat estimasi.</span>
      </div>
    </footer>
  );
}
