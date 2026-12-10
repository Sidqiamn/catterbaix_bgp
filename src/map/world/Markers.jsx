import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import {
  NormalBlending, Box3, Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry,
  Plane, PlaneGeometry, Raycaster, ShaderMaterial, Vector2, Vector3,
} from 'three'
import { CONFIG } from '../config'
import { lonLatToWorld, worldToLonLat } from '../lib/geo'
import { titleCase } from '../lib/branches'
import { islandAt } from '../lib/islands'
import { live, store, useStore } from '../lib/store'

const MAX = 512

// Map pin: a screen-space billboard of constant pixel size, its tip anchored on the branch location.
// Shape drawn with a signed distance (round head + tapered body), amber with an ivory centre and a thin rim.
const PIN_W = 26 // px (head diameter + margin)
const PIN_H = 36 // px, tip to top
const pinVS = /* glsl */ `
attribute vec3 iPos; attribute float iHeight; attribute float iWidth; attribute float iState;
uniform vec2 uRes;
varying vec2 vP; varying float vState;
void main() {
  vec4 c = projectionMatrix * viewMatrix * vec4(iPos, 1.0);
  float s = iWidth;                                   // pixel scale (hover / selected grow)
  vec2 px = vec2(position.x * ${PIN_W}.0, (position.y + 0.5) * ${PIN_H}.0) * s;
  c.xy += px / uRes * 2.0 * c.w;
  c.z = (c.z / c.w - 0.002) * c.w;                    // nudge towards the camera
  gl_Position = c;
  vP = vec2(position.x * ${PIN_W}.0, (position.y + 0.5) * ${PIN_H}.0); // pin space, px, tip at (0,0)
  vState = iState;
}`
const pinFS = /* glsl */ `
uniform vec3 uColor; uniform vec3 uTop; uniform vec3 uRim; uniform vec3 uDot;
varying vec2 vP; varying float vState;
void main() {
  const float R = 10.5;                    // head radius, px
  const float HC = 24.0;                   // head centre height above the tip, px
  vec2 p = vec2(abs(vP.x), vP.y);
  float dc = length(p - vec2(0.0, HC)) - R;
  float sn = R / HC, cs = sqrt(1.0 - sn * sn);
  float yt = (HC * HC - R * R) / HC;       // height where the body meets the head tangentially
  float d = p.y < yt ? max(p.x * cs - p.y * sn, -p.y) : dc;
  float aa = 0.9;
  float body = 1.0 - smoothstep(-aa, aa, d);
  if (body <= 0.001) discard;
  float t = clamp(vP.y / (HC + R), 0.0, 1.0);
  vec3 col = mix(uColor, uTop, t * t);                     // lighter towards the top of the head
  col = mix(col, uRim, smoothstep(-2.2, -0.6, d) * 0.85);  // thin dark rim
  float dd = length(vP - vec2(0.0, HC));
  float hole = 1.0 - smoothstep(3.6 - aa, 3.6 + aa, dd);   // ivory centre
  col = mix(col, uDot, hole);
  col *= 1.0 + 0.18 * vState;
  gl_FragColor = vec4(col, body);
}`
// Soft contact shadow under each pin; the selected one gets a slow amber ripple
const glowVS = /* glsl */ `
attribute vec3 iPos; attribute float iHeight; attribute float iState;
varying vec2 vUv; varying float vState;
void main() {
  float r = iHeight * (0.03 + 0.05 * iState);
  vec3 p = iPos + vec3(position.x * r, 0.002 * iHeight, -position.y * r);
  vUv = position.xy * 2.0; vState = iState;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`
const glowFS = /* glsl */ `
uniform vec3 uColor; uniform float uTime; varying vec2 vUv; varying float vState;
void main() {
  float d = length(vUv);
  float sh = exp(-d * d * 14.0) * 0.55;
  float f = fract(uTime * 0.45);
  float ring = vState > 0.5 ? smoothstep(0.05, 0.0, abs(d - f * 0.95)) * (1.0 - f) : 0.0;
  vec3 col = mix(vec3(0.0), uColor, ring > sh ? 1.0 : 0.0);
  float a = max(sh * (1.0 - ring), ring * 0.9);
  if (a < 0.002) discard;
  gl_FragColor = vec4(col, a);
}`

function makeInstanced(geo, vs, fs, color, extra = {}) {
  const g = new InstancedBufferGeometry().copy(geo)
  g.instanceCount = 0
  const attrs = {
    iPos: new InstancedBufferAttribute(new Float32Array(MAX * 3), 3),
    iHeight: new InstancedBufferAttribute(new Float32Array(MAX), 1),
    iWidth: new InstancedBufferAttribute(new Float32Array(MAX), 1),
    iState: new InstancedBufferAttribute(new Float32Array(MAX), 1),
  }
  for (const [k, a] of Object.entries(attrs)) {
    a.setUsage(DynamicDrawUsage)
    g.setAttribute(k, a)
  }
  const m = new ShaderMaterial({
    vertexShader: vs, fragmentShader: fs, transparent: true, depthWrite: false, blending: NormalBlending,
    toneMapped: false, uniforms: { uColor: { value: new Color(color) }, uTime: { value: 0 }, ...extra },
  })
  return { geometry: g, material: m, attrs }
}

/**
 * Branch markers: elegant map pins (+ contact shadow) and documentary labels (DOM overlay, serif name + mono coordinates).
 * Nearby markers are merged in screen space; labels are de-cluttered (higher priority wins).
 */
export function Markers() {
  const { gl, camera, size } = useThree()
  const branches = useStore((s) => s.branches)
  const selectedId = useStore((s) => s.selectedId)
  const hoveredId = useStore((s) => s.hoveredId)
  const pillar = useMemo(
    () =>
      makeInstanced(new PlaneGeometry(1, 1), pinVS, pinFS, CONFIG.markers.color, {
        uTop: { value: new Color(CONFIG.markers.colorTop) },
        uRim: { value: new Color(CONFIG.markers.colorRim) },
        uDot: { value: new Color(CONFIG.markers.colorDot) },
        uRes: { value: [1, 1] },
      }),
    [],
  )
  const glow = useMemo(() => makeInstanced(new PlaneGeometry(1, 1), glowVS, glowFS, CONFIG.markers.color), [])
  const heights = useRef(new Map()) // id -> surface y (unscaled, km)
  const heightsVer = useRef(-1)
  const layer = useRef(null)
  const labelEls = useRef(new Map())
  const clusters = useRef([])
  const overlayBoxes = useRef(null)
  const overlayTick = useRef(0)
  const tmp = useMemo(() => new Vector3(), [])
  const ray = useMemo(() => new Raycaster(), [])

  // ---------------------------------------------------------------- DOM label layer
  useEffect(() => {
    const parent = gl.domElement.parentElement
    const el = document.createElement('div')
    el.className = 'labels'
    parent.appendChild(el)
    layer.current = el
    const pick = (e) => {
      const rect = gl.domElement.getBoundingClientRect()
      const x = e.clientX - rect.left
      const y = e.clientY - rect.top
      let best = null
      let bd = Infinity
      for (const c of clusters.current) {
        const inPillar = Math.abs(x - c.sx) < 13 && y < c.sy + 3 && y > c.sy - PIN_H - 3
        const inLabel = c.labelled && x > c.tx - 6 && x < c.tx + 165 && y > c.ty - 46 && y < c.ty + 4
        if (inPillar || inLabel) {
          const d = Math.hypot(x - c.sx, y - (c.sy - 24)) - c.sy * 0.001 // nearest head; front pin wins ties
          if (d < bd) {
            bd = d
            best = c
          }
        }
      }
      return best
    }
    // island under the pointer: intersect the view ray with sea level, look the lon/lat up
    const ndc = new Vector2()
    const rc = new Raycaster()
    const sea = new Plane(new Vector3(0, 1, 0), 0)
    const hitP = new Vector3()
    const islandUnder = (e) => {
      const rect = gl.domElement.getBoundingClientRect()
      ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1)
      rc.setFromCamera(ndc, camera)
      if (!rc.ray.intersectPlane(sea, hitP)) return null
      const { lon, lat } = worldToLonLat(hitP.x, hitP.z)
      return islandAt(lon, lat)
    }
    let down = null
    const onDown = (e) => (down = [e.clientX, e.clientY])
    const onMove = (e) => {
      const c = pick(e)
      const id = c ? c.ids[0] : null
      if (store.get().hoveredId !== id) store.set({ hoveredId: id, hoveredCluster: c ? c.ids : null })
      const isl = !c && !e.buttons && !store.get().focusIsland ? islandUnder(e) : null
      gl.domElement.style.cursor = c ? 'pointer' : isl ? 'zoom-in' : ''
    }
    const onClick = (e) => {
      // a drag (rotating the map) ends with a click event: ignore it
      if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return
      const c = pick(e)
      if (!c) {
        if (CONFIG.fixedCamera) store.set({ selectedId: null }) // click on empty map clears the selection
        const isl = store.get().focusIsland ? null : islandUnder(e)
        if (isl) live.director?.focusIsland(isl)
        return
      }
      if (c.ids.length > 1) live.director?.fitBranches(c.ids)
      else live.director?.flyToBranch(c.ids[0])
    }
    gl.domElement.addEventListener('pointerdown', onDown)
    gl.domElement.addEventListener('pointermove', onMove)
    gl.domElement.addEventListener('click', onClick)
    return () => {
      gl.domElement.removeEventListener('pointerdown', onDown)
      gl.domElement.removeEventListener('pointermove', onMove)
      gl.domElement.removeEventListener('click', onClick)
      el.remove()
    }
  }, [gl])

  // label DOM nodes per branch (content only changes when data changes)
  useEffect(() => {
    heightsVer.current = -1 // new data -> ray-cast heights again
    const el = layer.current
    if (!el) return
    el.innerHTML = ''
    labelEls.current.clear()
    for (const b of branches) {
      const d = document.createElement('div')
      d.className = 'label'
      d.innerHTML = `<span class="label__rule"></span><span class="label__name"></span><span class="label__meta"></span>`
      d.querySelector('.label__name').textContent = b.name
      d.querySelector('.label__meta').textContent = titleCase(b.area) // which region; no coordinates on the map
      d.style.opacity = '0'
      el.appendChild(d)
      labelEls.current.set(b.id, d)
    }
  }, [branches])

  const recomputeHeights = () => {
    const base = live.surfaces.base
    const k = live.k || 1
    for (const b of branches) {
      const p = lonLatToWorld(b.lon, b.lat, 50, tmp)
      ray.set(p, new Vector3(0, -1, 0))
      ray.far = 100
      let meshes = base
      for (const [, m] of live.surfaces.tiles) {
        if (!m.userData.worldBox) m.userData.worldBox = new Box3().setFromObject(m)
        const bb = m.userData.worldBox
        if (p.x >= bb.min.x && p.x <= bb.max.x && p.z >= bb.min.z && p.z <= bb.max.z) meshes = [m]
      }
      const hit = ray.intersectObjects(meshes, false)[0]
      heights.current.set(b.id, hit ? Math.max(0, hit.point.y / k) : 0)
    }
    live.markerHeights = heights.current
  }

  useFrame((state, dt) => {
    pillar.material.uniforms.uTime.value += dt
    pillar.material.uniforms.uRes.value = [size.width, size.height]
    glow.material.uniforms.uTime.value += dt
    if (!branches.length) return
    if (heightsVer.current !== live.heightsVersion && live.surfaces.base.length) {
      heightsVer.current = live.heightsVersion
      recomputeHeights()
    }
    const k = live.k
    const W = size.width
    const H = size.height
    // ------------- project all branches
    const pts = []
    for (const b of branches) {
      const y = (heights.current.get(b.id) ?? 0) * k
      const p = lonLatToWorld(b.lon, b.lat, y)
      tmp.copy(p).project(camera)
      const vis = tmp.z < 1 && tmp.z > -1 && Math.abs(tmp.x) < 1.15 && Math.abs(tmp.y) < 1.15
      pts.push({ b, p, sx: (tmp.x * 0.5 + 0.5) * W, sy: (-tmp.y * 0.5 + 0.5) * H, vis, dist: p.distanceTo(camera.position) })
    }
    // ------------- cluster in screen space (selected marker never merges)
    const R = CONFIG.markers.clusterPx
    const used = new Set()
    const cl = []
    const order = pts.filter((q) => q.vis).sort((a, b) => (b.b.id === selectedId) - (a.b.id === selectedId) || a.sy - b.sy)
    for (const q of order) {
      if (used.has(q.b.id)) continue
      used.add(q.b.id)
      const mem = [q]
      if (q.b.id !== selectedId) {
        for (const o of order) {
          if (used.has(o.b.id) || o.b.id === selectedId) continue
          if ((o.sx - q.sx) ** 2 + (o.sy - q.sy) ** 2 < R * R) {
            mem.push(o)
            used.add(o.b.id)
          }
        }
      }
      cl.push(mem)
    }
    // ------------- pillars
    const a = pillar.attrs
    const g = glow.attrs
    const out = []
    let i = 0
    // back-to-front (pins higher on screen are further away); hovered / selected pins on top
    const drawKey = (mem) => mem[0].sy + (mem.some((m) => m.b.id === selectedId) ? 1e5 : mem.some((m) => m.b.id === hoveredId) ? 5e4 : 0)
    cl.sort((m1, m2) => drawKey(m1) - drawKey(m2))
    for (const mem of cl) {
      const lead = mem[0]
      const ids = mem.map((m) => m.b.id)
      const st = ids.includes(selectedId) ? 1 : ids.includes(hoveredId) ? 0.55 : 0
      const h = lead.dist * CONFIG.markers.heightFactor * (1 + 0.25 * st)
      const scale = (1 + 0.22 * st) * (mem.length > 1 ? 1.1 : 1)
      a.iPos.setXYZ(i, lead.p.x, lead.p.y, lead.p.z)
      a.iHeight.setX(i, h)
      a.iWidth.setX(i, scale)
      a.iState.setX(i, st)
      g.iPos.setXYZ(i, lead.p.x, lead.p.y, lead.p.z)
      g.iHeight.setX(i, h)
      g.iState.setX(i, st)
      out.push({ ids, sx: lead.sx, sy: lead.sy, tx: lead.sx + 16 * scale, ty: lead.sy - 24 * scale + 20, lead, st, n: mem.length })
      i++
    }
    for (const at of [...Object.values(a), ...Object.values(g)]) at.needsUpdate = true
    pillar.geometry.instanceCount = i
    glow.geometry.instanceCount = i
    clusters.current = out
    // ------------- labels: greedy placement by priority, hide overlaps
    // screen areas taken by the overlay (open atlas index, caption, masthead) count as already placed
    if (!overlayBoxes.current || (overlayTick.current = (overlayTick.current + 1) % 20) === 0) {
      overlayBoxes.current = []
      // peta tertanam di halaman: cari panel di dalam wadah peta sendiri, koordinat relatif ke kanvas
      const root = gl.domElement.closest('.peta') || document
      const cr = gl.domElement.getBoundingClientRect()
      for (const sel of ['.index:not(.index--closed)', '.caption--sel', '.mast', '.peta-panel']) {
        const el = root.querySelector(sel)
        if (!el) continue
        const r = el.getBoundingClientRect()
        if (r.width > 0) overlayBoxes.current.push([r.left - cr.left - 8, r.top - cr.top - 8, r.right - cr.left + 8, r.bottom - cr.top + 8])
      }
    }
    const nOverlay = overlayBoxes.current.length
    const placed = [...overlayBoxes.current]
    const showAll = live.camDistance < 900
    const prio = (c) => c.st * 10 + Math.min(c.n, 6) + (showAll ? 1 : 0)
    const sorted = [...out].sort((x, y) => prio(y) - prio(x))
    const visible = new Map()
    for (const c of sorted) {
      const wLab = 150
      const hLab = 40
      const box = [c.tx - 4, c.ty - hLab - 6, c.tx + wLab, c.ty + 2]
      const clash = placed.some((p) => !(box[2] < p[0] || box[0] > p[2] || box[3] < p[1] || box[1] > p[3]))
      if (CONFIG.markers.labelsOnHover && c.st === 0) continue
      if (clash && (c.st < 1 || placed.slice(0, nOverlay).some((p) => !(box[2] < p[0] || box[0] > p[2] || box[3] < p[1] || box[1] > p[3])))) continue
      if (!showAll && c.n < 2 && c.st === 0 && placed.length > 7) continue
      placed.push(box)
      c.labelled = true
      visible.set(c.lead.b.id, c)
    }
    for (const [id, el] of labelEls.current) {
      const c = visible.get(id)
      if (!c) {
        if (el.style.opacity !== '0') el.style.opacity = '0'
        continue
      }
      el.style.transform = `translate3d(${c.tx.toFixed(1)}px, ${c.ty.toFixed(1)}px, 0)`
      el.style.opacity = '1'
      el.classList.toggle('label--sel', c.st >= 1)
      el.classList.toggle('label--hover', c.st > 0 && c.st < 1)
      const name = el.querySelector('.label__name')
      const meta = el.querySelector('.label__meta')
      const nm = c.n > 1 ? `${c.lead.b.name}` : c.lead.b.name
      if (name.textContent !== nm) name.textContent = nm
      const mt = c.n > 1 ? `+${c.n - 1} cabang di sekitar` : titleCase(c.lead.b.area)
      if (meta.textContent !== mt) meta.textContent = mt
    }
  })

  return (
    <>
      <mesh geometry={pillar.geometry} material={pillar.material} frustumCulled={false} renderOrder={20} />
      <mesh geometry={glow.geometry} material={glow.material} frustumCulled={false} renderOrder={19} />
    </>
  )
}
