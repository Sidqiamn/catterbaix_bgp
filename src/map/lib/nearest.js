import { live, store } from './store'

/** jarak lingkaran besar dalam km */
export function haversineKm(a, b) {
  const R = 6371
  const rad = Math.PI / 180
  const dLat = (b.lat - a.lat) * rad
  const dLon = (b.lon - a.lon) * rad
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)))
}

export function nearestBranch(branches, from) {
  let best = null
  for (const b of branches) {
    const km = haversineKm(from, b)
    if (!best || km < best.km) best = { b, km }
  }
  return best
}

/** "± 12 km", "± 850 m", "± 1.240 km" */
export function distanceText(km) {
  if (km < 1) return `± ${Math.max(50, Math.round((km * 1000) / 50) * 50)} m`
  return `± ${new Intl.NumberFormat('id-ID', { maximumFractionDigits: km < 10 ? 1 : 0 }).format(km)} km`
}

const select = (id) => {
  if (live.director) live.director.flyToBranch(id)
  else store.set({ selectedId: id })
}

/** tunggu data cabang (Excel dimuat bersama peta) */
function whenBranches(cb) {
  const now = store.get()
  if (now.branches.length || now.error) return cb(now.branches)
  const off = store.sub(() => {
    const s = store.get()
    if (s.branches.length || s.error) {
      off()
      cb(s.branches)
    }
  })
}

/**
 * Cari cabang terdekat dari lokasi perangkat lalu sorot di peta.
 * `notify(pesan)` menampilkan pesan (toast situs).
 */
export function locateNearest(notify = () => {}) {
  if (store.get().locating) return
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    notify('Perangkat ini tidak mendukung pencarian lokasi. Pilih cabang dari daftar.')
    return
  }
  store.set({ locating: true })
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const userLoc = { lat: pos.coords.latitude, lon: pos.coords.longitude }
      store.set({ userLoc })
      whenBranches((branches) => {
        store.set({ locating: false })
        const best = nearestBranch(branches, userLoc)
        if (!best) {
          notify('Data cabang belum tersedia.')
          return
        }
        // ponsel: tutup daftar agar peta dan kartu cabang terlihat
        if (window.innerWidth <= 900) store.set({ indexOpen: false })
        store.set({ focusIsland: null })
        select(best.b.id)
        notify(`Cabang terdekat: ${best.b.name} (${distanceText(best.km)}).`)
      })
    },
    (err) => {
      store.set({ locating: false })
      notify(
        err && err.code === 1
          ? 'Izin lokasi tidak diberikan. Pilih cabang dari daftar atau ketuk pin di peta.'
          : 'Lokasi Anda belum bisa ditemukan. Coba lagi sebentar lagi.',
      )
    },
    { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 },
  )
}
