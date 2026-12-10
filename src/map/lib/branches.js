import { readSheet } from 'read-excel-file/universal-single-thread'

// Recognised column names (case-insensitive, surrounding spaces ignored)
const ALIASES = {
  no: ['no', 'no.', 'nomor', 'id', '#'],
  name: ['branch', 'cabang', 'nama cabang', 'nama', 'name', 'kantor'],
  area: ['area', 'wilayah', 'region', 'regional'],
  lat: ['latitude', 'lat', 'lintang'],
  lon: ['longitude', 'long', 'lon', 'lng', 'bujur'],
}

const norm = (v) => String(v ?? '').trim().toLowerCase()
const num = (v) => (typeof v === 'number' ? v : parseFloat(String(v ?? '').trim().replace(/\s/g, '').replace(',', '.')))

export function rowsToBranches(rows) {
  let head = -1
  let cols = {}
  for (let i = 0; i < Math.min(rows.length, 15); i++) {
    const h = (rows[i] || []).map(norm)
    const c = {}
    for (const [k, names] of Object.entries(ALIASES)) {
      const idx = h.findIndex((x) => names.includes(x))
      if (idx >= 0) c[k] = idx
    }
    if (c.lat !== undefined && c.lon !== undefined) {
      head = i
      cols = c
      break
    }
  }
  if (head < 0) throw new Error('Kolom Latitude dan Longitude tidak ditemukan di baris judul Excel.')
  const branches = []
  const skipped = []
  rows.slice(head + 1).forEach((r, i) => {
    const row = head + i + 2
    if (!r || r.every((v) => v === null || v === '')) return
    const lat = num(r[cols.lat])
    const lon = num(r[cols.lon])
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
      skipped.push(row)
      return
    }
    branches.push({
      id: `r${row}`,
      no: cols.no !== undefined ? r[cols.no] : branches.length + 1,
      name: cols.name !== undefined ? String(r[cols.name] ?? '').trim() || `Cabang ${row}` : `Cabang ${row}`,
      area: cols.area !== undefined ? String(r[cols.area] ?? '').trim() || 'Lainnya' : 'Lainnya',
      lat,
      lon,
      row,
    })
  })
  return { branches, skipped }
}

export async function loadBranchesFromExcel(source) {
  let input = source
  if (typeof source === 'string') {
    const res = await fetch(source)
    if (!res.ok) throw new Error(`Gagal memuat ${source} (${res.status})`)
    input = await res.blob()
  }
  return rowsToBranches(await readSheet(input))
}

export function groupByArea(branches) {
  const m = new Map()
  for (const b of branches) {
    if (!m.has(b.area)) m.set(b.area, [])
    m.get(b.area).push(b)
  }
  return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0], 'id'))
}

export const titleCase = (s) =>
  String(s).toLowerCase().replace(/(^|[\s&/(-])\p{L}/gu, (m) => m.toUpperCase()).replace(/\bDiy\b/g, 'DIY')
