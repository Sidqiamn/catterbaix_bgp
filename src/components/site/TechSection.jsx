import { CONFIG } from '../../config.js';
import { f1 } from '../../lib/format.js';
import Button from '../ui/Button.jsx';
import Icon from '../ui/Icon.jsx';

const tcard =
  'rounded-3xl border border-line bg-white p-[clamp(22px,3vw,36px)] shadow-[0_1px_2px_rgba(15,20,66,.04),0_20px_44px_-34px_rgba(15,20,66,.3)]';

const SPEC = [
  ['Jenis', 'Emulsi copolymer vinyl acrylic'],
  ['Warna', 'Lihat kartu warna'],
  ['Kilap', 'Semi doff'],
  ['Berat jenis', '1,5 – 1,55 kg/liter (tergantung warna)'],
  ['Kepadatan isi', '60 – 65%'],
  ['Daya sebar teoritis', `${CONFIG.dayaSebar[0]} – ${CONFIG.dayaSebar[1]} m²/kg untuk ketebalan lapisan kering 25 micron`],
  ['Kecepatan pengeringan', 'Kering permukaan ½ jam, selang waktu pengecatan minimal 2 jam, hasil terbaik 1 malam'],
  ['Pengenceran', `Maksimal ${CONFIG.pengenceranMaks}%`]
];

/* daya sebar per kemasan untuk 2 lapis = daya sebar × berat kemasan ÷ 2 */
const cover = (kg, encer) => {
  const k = 1 + encer / 100;
  return `${f1((CONFIG.dayaSebar[0] * k * kg) / 2)} – ${f1((CONFIG.dayaSebar[1] * k * kg) / 2)} m²`;
};
const PACKS = CONFIG.kemasan.map((kg, i) => [`${CONFIG.namaKemasan[i][0].toUpperCase()}${CONFIG.namaKemasan[i].slice(1)} ${kg} kg`, kg]);

const LOSS_BIDANG_LABEL = { horizontal: 'Horizontal', vertikal: 'Vertikal', plafon: 'Plafon' };

export default function TechSection() {
  const lossMetode = Object.values(CONFIG.loss.metode);
  const lossBidang = ['horizontal', 'vertikal', 'plafon'].map((k) => [LOSS_BIDANG_LABEL[k], CONFIG.loss.bidang[k][1]]);

  return (
    <section id="data-teknis" aria-labelledby="techTitle" className="relative z-4 bg-white px-page py-[clamp(56px,7vw,96px)]">
      <div className="mx-auto grid max-w-[1240px] gap-[18px]">
        <div className={`${tcard} grid grid-cols-[minmax(0,.9fr)_minmax(0,1.1fr)] items-start gap-[clamp(24px,4vw,56px)] max-[56.25rem]:grid-cols-1`}>
          <div>
            <h2 id="techTitle" className="text-[clamp(28px,3vw,40px)] font-bold">Data teknis Specialist Cat Putih</h2>
            <p className="mt-3.5 max-w-[32em] text-muted">
              Cat Putih Terbaix adalah cat emulsi berbahan dasar vinyl acrylic emulsion dengan daya tutup HYPER tingkat tinggi. Sangat bagus untuk dinding dan tembok
              interior, gypsum, asbes, hardboard, softboard dan lainnya.
            </p>
            <Button href="#panduan" variant="line" className="mt-6">
              Lihat panduan aplikasi
              <Icon name="arrow" />
            </Button>
          </div>
          <table className="w-full border-collapse text-[15px]">
            <caption className="sr-only">Data teknis Terbaix Hyper White</caption>
            <tbody>
              {SPEC.map(([k, v]) => (
                <tr key={k} className="border-b border-line last:border-b-0">
                  <th scope="row" className="w-2/5 py-3 pr-4 text-left align-top font-semibold text-muted">{k}</th>
                  <td className="py-3 text-left align-top">{v}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="grid grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] gap-[18px] max-[56.25rem]:grid-cols-1">
          <div className={tcard}>
            <h3 className="text-[19px] font-semibold">Daya sebar per kemasan</h3>
            <p className="mt-1.5 text-[13.5px] text-muted">Teoritis untuk 2 lapis, ketebalan kering 25 micron.</p>
            <div className="overflow-x-auto">
              <table className="mt-4 w-full border-collapse text-[15px] tabular-nums max-[26.25rem]:text-[13.5px]">
                <thead>
                  <tr className="border-b border-line">
                    {['Kemasan', 'Tanpa pengenceran', `Pengenceran ${CONFIG.pengenceranMaks}%`].map((h, i) => (
                      <th
                        key={h}
                        scope="col"
                        className={`px-2.5 py-3 text-[13px] font-[650] whitespace-nowrap text-muted max-[26.25rem]:px-1.5 max-[26.25rem]:py-2.5 ${i ? 'text-right' : 'pl-0 text-left'}`}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {PACKS.map(([name, kg]) => (
                    <tr key={name} className="border-b border-line">
                      <td className="py-3 pr-2.5 pl-0 text-left whitespace-nowrap max-[26.25rem]:py-2.5"><b className="font-bold">{name}</b></td>
                      <td className="px-2.5 py-3 text-right whitespace-nowrap max-[26.25rem]:px-1.5 max-[26.25rem]:py-2.5">{cover(kg, 0)}</td>
                      <td className="px-2.5 py-3 text-right whitespace-nowrap max-[26.25rem]:px-1.5 max-[26.25rem]:py-2.5">{cover(kg, CONFIG.pengenceranMaks)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-4 grid gap-2 rounded-[14px] bg-chip px-4 py-3.5 text-sm">
              <code className="font-sans text-sm leading-normal font-semibold text-ink">Daya sebar kemasan = daya sebar × berat kemasan ÷ jumlah lapis</code>
              <code className="font-sans text-sm leading-normal font-semibold text-ink">Kebutuhan teoritis = luas ÷ daya sebar (per lapis)</code>
              <code className="font-sans text-sm leading-normal font-semibold text-ink">Kebutuhan praktis = teoritis + (loss factor × teoritis)</code>
            </div>
          </div>

          <div className={tcard}>
            <h3 className="text-[19px] font-semibold">Loss factor</h3>
            <p className="mt-1.5 text-[13.5px] text-muted">Cat yang terbuang saat aplikasi. Kalkulator menjumlahkan faktor metode dan bidang.</p>
            <div className="mt-4 grid grid-cols-2 gap-[18px] max-[26.25rem]:grid-cols-1">
              {[
                ['Metode aplikasi', lossMetode],
                ['Jenis bidang', lossBidang]
              ].map(([title, rows]) => (
                <div key={title}>
                  <h4 className="mb-2 font-sans text-sm leading-[1.2] font-[650] text-muted">{title}</h4>
                  <ul>
                    {rows.map(([t, v]) => (
                      <li key={t} className="flex justify-between border-b border-line py-[9px] text-[15px]">
                        {t}
                        <b className="tabular-nums">{v}%</b>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
