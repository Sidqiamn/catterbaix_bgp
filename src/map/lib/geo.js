import { Vector3 } from 'three'

// Projection (see world.json -> projection, docs/Coordinate_Projection.md):
//   equirectangular, origin 118.0°E 2.5°S, 1 unit = 1 km (111.32 km per degree)
//   three.js: x = (lon - 118) * 111.32, z = -(lat + 2.5) * 111.32, y = elevation_km * exaggeration
let P = { lon0: 118.0, lat0: -2.5, km_per_degree: 111.32 }

export function setProjection(p) {
  if (p) P = { ...P, ...p }
}

export function lonLatToWorld(lon, lat, y = 0, target = new Vector3()) {
  return target.set((lon - P.lon0) * P.km_per_degree, y, -(lat - P.lat0) * P.km_per_degree)
}

export function worldToLonLat(x, z) {
  return { lon: x / P.km_per_degree + P.lon0, lat: -z / P.km_per_degree + P.lat0 }
}

export function boundsToWorldRect([west, south, east, north]) {
  // returns [xmin, zmin, xmax, zmax] in three.js coordinates
  const a = lonLatToWorld(west, north)
  const b = lonLatToWorld(east, south)
  return [a.x, a.z, b.x, b.z]
}

function dms(v, pos, neg, degDigits) {
  const h = v >= 0 ? pos : neg
  const a = Math.abs(v)
  let d = Math.floor(a)
  let m = Math.floor((a - d) * 60)
  let s = Math.round(((a - d) * 60 - m) * 60)
  if (s === 60) { s = 0; m += 1 }
  if (m === 60) { m = 0; d += 1 }
  return `${String(d).padStart(degDigits, '0')}°${String(m).padStart(2, '0')}′${String(s).padStart(2, '0')}″ ${h}`
}

export const formatLat = (lat) => dms(lat, 'U', 'S', 2) // Utara / Selatan
export const formatLon = (lon) => dms(lon, 'T', 'B', 3) // Timur / Barat
export const formatLatLon = (lat, lon) => `${formatLat(lat)}  ${formatLon(lon)}`

export function formatKm(km) {
  if (km >= 100) return `${Math.round(km).toLocaleString('id-ID')} km`
  if (km >= 10) return `${km.toFixed(1).replace('.', ',')} km`
  return `${(km * 1000).toFixed(0)} m`
}
