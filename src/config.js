/* =====================================================================
   PENGATURAN PRODUK
   Ubah angka di sini bila data produk berubah. Semua perhitungan,
   ringkasan, PDF/PNG dan pesan WhatsApp mengikuti nilai ini.
   ===================================================================== */
export const CONFIG = {
  dayaSebar: [11, 13],               // m²/kg per lapis (ketebalan kering 25 micron)
  pengenceranMaks: 5,                // %
  kemasan: [25, 5],                  // kg per kemasan: [pail, galon]
  namaKemasan: ['pail', 'galon'],    // sebutan kemasan 25 kg dan 5 kg
  loss: {
    // [label, loss factor %]
    metode: { kuas: ['Kuas', 5], roll: ['Roll', 10], spray: ['Air spray', 15], airless: ['Airless', 20] },
    bidang: { vertikal: ['Dinding (vertikal)', 15], plafon: ['Plafon', 25], horizontal: ['Bidang horizontal', 5] }
  },
  whatsapp: '',                      // nomor WhatsApp bisnis, mis. '6281234567890' (kosong = pengunjung memilih kontak sendiri)
  maksRiwayat: 12                    // jumlah riwayat yang disimpan di perangkat pengunjung
};

/* Titik henti tata letak ponsel, sama dengan --breakpoint-md di styles/index.css */
export const MQ_MOBILE = '(width < 53.75rem)';
