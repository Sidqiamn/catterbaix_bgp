import { useSyncExternalStore } from 'react'
import { Vector3 } from 'three'

// Tiny global store (React state that both the DOM UI and the R3F scene read).
function createStore(initial) {
  let state = initial
  const subs = new Set()
  return {
    get: () => state,
    set: (patch) => {
      state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) }
      subs.forEach((f) => f())
    },
    sub: (f) => {
      subs.add(f)
      return () => subs.delete(f)
    },
  }
}

export const store = createStore({
  world: null, // world.json
  branches: [], // from Excel
  skipped: [],
  source: '',
  selectedId: null,
  hoveredId: null,
  // daftar cabang tertutup di awal agar seluruh peta (sampai Papua) terlihat; saat dibuka di desktop
  // kamera bergeser memberi ruang (Director)
  indexOpen: false,
  focusIsland: null, // { id, name } while zoomed onto one island group
  quality: 'high', // 'high' | 'low'
  dprCap: 3, // batas ketajaman, diturunkan otomatis bila frame tersendat (PetaApp)
  baseReady: false, // relief + citra darat siap
  seaReady: false, // laut siap
  ready: false, // semua siap dan sudah digambar sekali: pembukaan boleh dimulai
  entered: false, // animasi pembukaan sudah berjalan
  away: false, // kamera tidak lagi di tampilan awal (memunculkan tombol "Seluruh Indonesia")
  flying: false,
  userLoc: null, // { lat, lon } setelah "Cabang terdekat"
  locating: false,
})

export function useStore(selector) {
  return useSyncExternalStore(store.sub, () => selector(store.get()))
}

// Per-frame values shared without React re-renders
export const live = {
  k: 1, // dynamic vertical exaggeration multiplier (sudah termasuk reveal.relief)
  kmPerPx: 4, // km per piksel layar di titik yang dilihat
  camDistance: 5000,
  camAltitude: 4000,
  heading: 0, // arah pandang kamera, derajat searah jarum jam dari utara
  target: new Vector3(),
  reveal: { relief: 1 }, // 0..1, dianimasikan GSAP saat peta dibuka
  director: null, // camera API (flyToBranch, focusIsland, fitBranches, home, zoomBy, resetNorth)
  pins: [], // pin yang sedang tampil beserta posisi layarnya, diisi Markers tiap frame
  prefetch: null, // (x, z) muat citra rinci di sekitar titik ini, diisi Terrain
  compass: null, // elemen jarum kompas, diputar Director
  surfaces: [], // mesh relief paling rinci, dipakai mencari tinggi tanah di bawah pin
  heightsVersion: 0,
  three: null, // state React Three Fiber (renderer, scene, camera), untuk pengujian
  notify: null, // (pesan) => toast situs; diisi LocationSection
  locate: null, // () => cari cabang terdekat; diisi LocationSection
}
if (typeof window !== 'undefined') window.__live = live // read-only handle for debugging/tests
