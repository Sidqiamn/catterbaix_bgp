// Pengaturan tampilan peta. Nilai geografis (proyeksi, kotak data, nama file) ada di public/peta/world/world.json;
// di sini hanya soal penyajian: kamera, kontrol, laut, cahaya, pin, efek, gerak.
// Di website Terbaix semua aset peta ada di public/peta/ (world, textures, data).
const ROOT = `${import.meta.env.BASE_URL}peta/`

export const CONFIG = {
  root: ROOT,
  worldUrl: `${ROOT}world/`,
  excelUrl: `${ROOT}data/cabang_lokasi_koordinat.xlsx`,

  // false = peta bebas: geser, zoom, putar (OrbitControls) dan kamera terbang ke cabang (GSAP).
  // true  = perilaku lama: kamera tetap, cabang hanya disorot; allowRotate mengizinkan putar dengan menggeser.
  fixedCamera: false,
  allowRotate: true,

  // 'auto' memilih sendiri lalu menurunkan mutu bila laptopnya berat; 'low' / 'high' memaksa.
  // low = tanpa bayangan, AO, dan bloom. ?quality=high|low di alamat tetap bisa memaksa (untuk pengujian).
  quality: 'auto',
  maxDpr: { high: 2, low: 1.5 }, // ketajaman layar retina; turun otomatis bila frame tersendat
  idleFps: { high: 30, low: 15 }, // saat tidak ada yang bergerak hanya riak air yang digambar, jadi cukup pelan

  controls: {
    // 'auto'   : halaman bisa digulir -> Ctrl/⌘ + roda untuk zoom (roda biasa tetap menggulir halaman);
    //            peta satu layar penuh -> roda langsung zoom.
    // 'direct' : roda selalu zoom.   'ctrl' : selalu perlu Ctrl/⌘.
    wheel: 'auto',
    damping: 0.12, // kelembaman geser & putar
    panSpeed: 1,
    rotateSpeed: 0.55,
    zoomStep: 1.7, // tombol + / -
  },

  camera: {
    fov: 32,
    overviewPolarDeg: 33, // 0 = tegak lurus; miring supaya gunung terlihat timbul
    overviewWidthKm: 5700, // Indonesia ± 5.100 km (+ ruang di tepi: Medan .. Jayapura)
    overviewCenterLon: 119.7, // tengah sebaran cabang (Medan 98,7° .. Jayapura 140,7° BT)
    overviewCenterLat: -2.2,
    minDistanceKm: 190, // citranya 500 m/piksel; lebih dekat dari ini hanya membuatnya kabur
    zoomOutFactor: 1.25, // sejauh apa boleh zoom keluar dibanding tampilan awal
    minPolarDeg: 4,
    maxPolarDeg: 64, // di bawah garis cakrawala, jadi tepi dunia tidak pernah terlihat
    focusDistanceKm: 430, // jarak kamera ke cabang terpilih
    focusDistanceMinKm: 230, // dipakai bila ada cabang lain yang sangat dekat (Jakarta, Batam)
    focusPolarDeg: 50,
    focusAzimuthDeg: -10,
    // batas geser titik tengah peta: [barat, selatan, timur, utara]
    panBounds: [93, -12, 143, 8],
  },

  // Penerbangan kamera. Lintasannya menghitung zoom dan geser sekaligus, jadi lajunya terasa tetap (lib/flight.js).
  flight: { minSec: 1.1, maxSec: 3.4, secPerUnit: 0.62, rho: 1.35, ease: 'sine.inOut' },

  // Pembukaan peta: kamera turun, relief terangkat, pin muncul berurutan dari kantor pusat.
  intro: { duration: 2.9, distanceFactor: 1.42, polarDeg: 10, azimuthDeg: -7, pinSpread: 1.5, hubArea: 'PUSAT' },

  // Relief dibuat 1,75x (world.json). Dari jauh ditambah lagi supaya gunung tetap terbaca, dari dekat mendekati aslinya.
  dynamicExaggeration: { enabled: true, max: 2.5, min: 1.25, nearKm: 180, farKm: 3200 },

  // Laut: warna mengikuti kedalaman nyata (meter). Kode hex = warna yang benar-benar tampil di layar.
  ocean: {
    stops: [
      ['#42C6C4', 2], //    Shallow Turquoise: tepian dan terumbu
      ['#168FB0', 18], //   Coastal Blue
      ['#145B8C', 78], //   Ocean Blue: paparan Sunda & Arafura
      ['#0B2D50', 2300], // Dark Blue: lereng benua
      ['#061B38', 8000], // Deep Ocean: palung
    ],
    shore: { color: '#42C6C4', widthKm: 6, strength: 0.42 }, // kilau toska tipis di sepanjang pantai
    floorRelief: 0.5, // relief dasar laut (palung, gunung bawah laut); 0 = polos
    ripple: 0.05, // riak permukaan, halus saja
    reflection: 0.55, // pantulan langit
    roughness: 0.34,
  },

  // Cahaya siang dari barat laut (seperti peta relief), disetel supaya tanah datar tampil persis seperti citranya.
  light: { azimuthDeg: 315, elevationDeg: 44, sunShare: 0.74, reliefShading: 1.15, shadows: true },

  haze: { color: '#86b4d8', amount: 0.17 },

  // Citra resolusi tinggi dimuat per petak 4° x 4° hanya di sekitar yang sedang dilihat
  detail: { withinKm: 2100, maxLoaded: 18, maxParallel: 3, fadeSec: 0.7 },

  markers: {
    color: '#e0a03a', // badan pin (emas)
    colorTop: '#f8dc87', // sorot ke arah kepala pin
    colorRim: '#3c2609', // garis tepi tipis
    colorDot: '#fff8ea', // titik gading
    colorGround: '#f8dc87', // cincin di titik koordinat
    clusterPx: 0, // 0 = tiap cabang punya pin sendiri
    labelsOnHover: true, // label hanya untuk cabang yang disorot / dipilih
  },

  effects: { ssao: true, bloom: true },
}

/** a file named in world.json: relative names live next to it, absolute URLs (e.g. a CDN) are used as they are */
export const worldFile = (p) => (/^([a-z]+:)?\/\//i.test(p) || p.startsWith('/') ? p : CONFIG.worldUrl + p)
