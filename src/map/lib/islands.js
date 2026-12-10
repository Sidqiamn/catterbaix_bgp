import { worldFile } from '../config'

/**
 * Island groups (Sumatera, Jawa, Kalimantan, ...) for click-to-zoom.
 * world.json -> islands: { raster, step_deg, bbox, groups: [{ id, name, frame: [w, s, e, n] }] }
 * The raster (PNG, one byte per cell) holds the group id of every land cell, 0 = sea / not Indonesian.
 */
let grid = null

export async function loadIslands(world) {
  const isl = world?.islands
  if (!isl) return null
  const img = new Image()
  img.src = worldFile(isl.raster)
  await img.decode()
  const c = document.createElement('canvas')
  c.width = img.width
  c.height = img.height
  const ctx = c.getContext('2d', { willReadFrequently: true })
  ctx.drawImage(img, 0, 0)
  const px = ctx.getImageData(0, 0, c.width, c.height).data
  const ids = new Uint8Array(c.width * c.height)
  for (let i = 0; i < ids.length; i++) ids[i] = px[i * 4]
  grid = { ...isl, W: c.width, H: c.height, ids }
  return grid
}

/** group under a lon/lat; a click just off the coast (within ~radius cells) still counts */
export function islandAt(lon, lat, radius = 3) {
  if (!grid) return null
  const [w, , , n] = grid.bbox
  const cx = Math.floor((lon - w) / grid.step_deg)
  const cy = Math.floor((n - lat) / grid.step_deg)
  let best = 0
  let bd = Infinity
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      const x = cx + dx
      const y = cy + dy
      if (x < 0 || y < 0 || x >= grid.W || y >= grid.H) continue
      const id = grid.ids[y * grid.W + x]
      const d = dx * dx + dy * dy
      if (id && d < bd) {
        bd = d
        best = id
      }
    }
  }
  return best ? grid.groups.find((g) => g.id === best) ?? null : null
}
