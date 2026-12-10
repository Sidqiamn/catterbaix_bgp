// Viewer settings. Geographic values come from public/world/world.json (written by the Blender pipeline);
// everything here is presentation: camera, haze, markers, effects.
// Di website Terbaix semua aset peta ada di public/peta/ (world, textures, data).
const ROOT = `${import.meta.env.BASE_URL}peta/`

export const CONFIG = {
  root: ROOT,
  worldUrl: `${ROOT}world/`,
  excelUrl: `${ROOT}data/cabang_lokasi_koordinat.xlsx`,

  // fixed map: no zoom / rotate / pan and no drone flights (true). Set false for the free drone camera.
  fixedCamera: true,
  // with fixedCamera: allow turning the map by dragging (no zoom, no pan)
  allowRotate: true,
  // di dalam halaman: roda mouse & usapan vertikal tetap menggulir halaman (lihat peta.css, touch-action: pan-y);
  // usapan horizontal memutar peta.
  // render quality: 'low' (no SSAO / depth of field, 1x pixel ratio) or 'high'
  quality: 'low',

  camera: {
    fov: 32,
    overviewPolarDeg: 38, // 38° from vertical = oblique aerial view of the whole archipelago
    overviewWidthKm: 5700, // Indonesia is ~5,100 km wide (+ ruang label pin di tepi: Medan .. Jayapura)
    overviewCenterLon: 119.7, // tengah sebaran cabang (Medan 98,7° .. Jayapura 140,7° BT)
    minDistanceKm: 1.4,
    maxDistanceKm: 9000,
    focusDistanceKm: 16, // drone stand-off from a branch
    focusPolarDeg: 73, // low oblique "golden hour" drone angle
  },

  // Relief: Blender bakes the terrain at 1.75x. The viewer adds extra exaggeration when zoomed out
  // (otherwise mountains vanish at country scale) and returns to 1.0 (= 1.75x real) close up.
  dynamicExaggeration: { enabled: true, max: 2.6, nearKm: 60, farKm: 2500 },

  haze: { color: '#cdb9a0', nearFactor: 7, baseKm: 60 },

  tiles: { loadWithinKm: 420, maxLoaded: 5, maxActive: 4, treeLod0Km: 2.5, treeLod1Km: 5 },

  markers: {
    color: '#d99a3e', // pin body (amber)
    colorTop: '#f3cf86', // highlight towards the top of the head
    colorRim: '#4a2f12', // thin outline
    colorDot: '#fff8ea', // ivory centre
    heightFactor: 0.055, // pillar height = camera distance x factor (constant screen size)
    widthPx: 2.2,
    clusterPx: 0, // 0 = every branch keeps its own pillar (no "+n cabang di sekitar" groups)
    labelsOnHover: true, // labels appear only for the hovered / selected branch
  },

  effects: { ssao: true, bloom: true, dof: true },
}

/** a file named in world.json: relative names live next to it, absolute URLs (e.g. a CDN) are used as they are */
export const worldFile = (p) => (/^([a-z]+:)?\/\//i.test(p) || p.startsWith('/') ? p : CONFIG.worldUrl + p)
