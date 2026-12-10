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
  ready: false,
  progress: 0,
  progressLabel: '',
  userLoc: null, // { lat, lon } setelah "Cabang terdekat"
  locating: false,
})

export function useStore(selector) {
  return useSyncExternalStore(store.sub, () => selector(store.get()))
}

// Per-frame values shared without React re-renders
export const live = {
  k: 1, // dynamic vertical exaggeration multiplier
  camDistance: 5000,
  camAltitude: 4000,
  target: new Vector3(),
  director: null, // camera API (flyToBranch, fitBranches, home)
  surfaces: { base: [], tiles: new Map() }, // meshes used for ray-casting marker heights
  heightsVersion: 0,
  activeTiles: [], // [{ id, rect:[xmin,zmin,xmax,zmax], fade }]
  notify: null, // (pesan) => toast situs; diisi LocationSection
  locate: null, // () => cari cabang terdekat; diisi LocationSection
}
if (typeof window !== 'undefined') window.__live = live // read-only handle for debugging/tests
