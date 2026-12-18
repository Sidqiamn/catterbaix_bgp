import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import {
  DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, NormalBlending, Plane, PlaneGeometry, Raycaster, ShaderMaterial, Vector2, Vector3,
} from 'three'
import { CONFIG } from '../config'
import { lonLatToWorld, worldToLonLat } from '../lib/geo'
import { titleCase } from '../lib/branches'
import { islandAt } from '../lib/islands'
import { haversineKm } from '../lib/nearest'
import { live, store, useStore } from '../lib/store'
import { displayColor } from '../lib/tone'
import { gsap, reducedMotion, scene as track, stopScene, touch } from '../lib/motion'
import { surfaceHeight } from './Terrain'

const MAX = 512

/*
 * Aturan yang tidak boleh dilanggar: iPos = titik koordinat Excel di permukaan relief. Tidak ada animasi yang menulis ke iPos.
 * Semua efek (muncul, membesar, denyut) bekerja lewat iFx dan berpusat di ujung pin, jadi ujungnya selalu tepat di koordinat.
 */

// Map pin: a screen-space billboard of constant pixel size, its tip anchored on the branch location.
// Shape drawn with a signed distance (round head + tapered body), amber with an ivory centre and a thin rim.
const PIN_W = 30 // px (head diameter + margin)
const PIN_H = 40 // px, tip to top (+ margin)
const pinVS = /* glsl */ `
attribute vec3 iPos; attribute vec4 iFx; // iFx: muncul 0..1, sorot 0..1, pilih 0..1, skala
uniform vec2 uRes;
varying vec2 vP; varying vec4 vFx;
void main() {
  vec4 c = projectionMatrix * viewMatrix * vec4(iPos, 1.0);
  vP = vec2(position.x * ${PIN_W}.0, (position.y + 0.5) * ${PIN_H}.0 - 2.0); // ruang pin, px, ujung di (0,0)
  c.xy += vP * iFx.w / uRes * 2.0 * c.w;
  gl_Position = c;
  vFx = iFx;
}`
const pinFS = /* glsl */ `
uniform vec3 uColor, uTop, uRim, uDot;
varying vec2 vP; varying vec4 vFx;
void main() {
  const float R = 10.5;                    // head radius, px
  const float HC = 24.0;                   // head centre height above the tip, px
  vec2 p = vec2(abs(vP.x), vP.y);
  float dc = length(p - vec2(0.0, HC)) - R;
  float sn = R / HC, cs = sqrt(1.0 - sn * sn);
  float yt = (HC * HC - R * R) / HC;       // height where the body meets the head tangentially
  float d = p.y < yt ? max(p.x * cs - p.y * sn, -p.y) : dc;
  float aa = max(fwidth(vP.y), 0.35);      // tepi setebal satu piksel di semua kerapatan layar
  float body = 1.0 - smoothstep(-aa, aa * 0.6, d);
  if (body * vFx.x <= 0.002) discard;
  float t = clamp(vP.y / (HC + R), 0.0, 1.0);
  vec3 col = mix(uColor, uTop, t * t);                     // lighter towards the top of the head
  col *= 1.0 - 0.16 * smoothstep(0.0, R, vP.x) * (1.0 - 0.5 * t); // sisi kanan sedikit lebih gelap: terasa bervolume
  col = mix(col, uRim, smoothstep(-1.7, -0.4, d) * 0.8);   // thin dark rim
  float dd = length(vP - vec2(0.0, HC));
  col = mix(col, uDot, 1.0 - smoothstep(3.7 - aa, 3.7 + aa, dd)); // ivory centre
  col *= 1.0 + 0.10 * vFx.y + 0.08 * vFx.z;
  gl_FragColor = vec4(col, body * vFx.x);
}`

// Tanda di tanah, tepat di koordinat: bayangan lembut, cincin saat disorot, riak pelan saat dipilih
const groundVS = /* glsl */ `
attribute vec3 iPos; attribute vec4 iFx;
uniform float uKmPx; uniform vec3 uFocus; // km per px pada jarak kamera ke titik pusat pandang
varying vec2 vUv; varying vec4 vFx;
void main() {
  vec4 v = viewMatrix * vec4(iPos, 1.0);
  float r = 30.0 * uKmPx * (-v.z) / uFocus.x;              // jari-jari 30 px, rebah di permukaan
  vUv = position.xy * 2.0; vFx = iFx;
  gl_Position = projectionMatrix * viewMatrix * vec4(iPos + vec3(position.x * 2.0 * r, 0.0, -position.y * 2.0 * r), 1.0);
}`
const groundFS = /* glsl */ `
uniform vec3 uColor; uniform float uPulse;
varying vec2 vUv; varying vec4 vFx;
float ring(float d, float r, float w) { return smoothstep(w, 0.0, abs(d - r)); }
void main() {
  float d = length(vUv);
  if (d > 1.0) discard;
  float shade = exp(-d * d * 60.0) * 0.5 + exp(-d * d * 11.0) * 0.16 * (1.0 + vFx.z);
  float hover = max(vFx.y, vFx.z);
  float still = ring(d, 0.30, 0.05) * hover * 0.9;
  float wave = ring(d, mix(0.30, 0.95, uPulse), 0.05 + 0.05 * uPulse) * (1.0 - uPulse) * vFx.z;
  float lit = max(still, wave);
  float a = max(shade * (1.0 - lit), lit) * vFx.x;
  if (a < 0.004) discard;
  gl_FragColor = vec4(mix(vec3(0.004, 0.012, 0.022), uColor, lit / max(a, 1e-3) * vFx.x), a);
}`

function makeInstanced(vs, fs, uniforms) {
  const g = new InstancedBufferGeometry().copy(new PlaneGeometry(1, 1))
  g.instanceCount = 0
  const attrs = {
    iPos: new InstancedBufferAttribute(new Float32Array(MAX * 3), 3),
    iFx: new InstancedBufferAttribute(new Float32Array(MAX * 4), 4),
  }
  for (const [k, a] of Object.entries(attrs)) g.setAttribute(k, a.setUsage(DynamicDrawUsage))
  // selalu digambar di atas relief: pin di balik gunung tetap terlihat dan bisa diklik
  const m = new ShaderMaterial({ vertexShader: vs, fragmentShader: fs, transparent: true, depthWrite: false, depthTest: false, blending: NormalBlending, uniforms })
  return { geometry: g, material: m, attrs }
}

/** cabang dengan koordinat sama persis (mis. Pekanbaru & Tribuana Pekanbaru) menempati satu titik */
const spot = (b) => `${b.lat},${b.lon}`

/**
 * Branch markers: elegant map pins (+ ground mark) and documentary labels (DOM overlay).
 * GSAP menggerakkan keadaan tiap pin (fx); posisi hanya berasal dari koordinat dan tinggi relief.
 */
export function Markers() {
  const { gl, camera, size } = useThree()
  const branches = useStore((s) => s.branches)
  const selectedId = useStore((s) => s.selectedId)
  const hoveredId = useStore((s) => s.hoveredId)
  const entered = useStore((s) => s.entered)
  const pin = useMemo(() => {
    const c = CONFIG.markers
    return makeInstanced(pinVS, pinFS, {
      uColor: { value: displayColor(c.color) },
      uTop: { value: displayColor(c.colorTop) },
      uRim: { value: displayColor(c.colorRim) },
      uDot: { value: displayColor(c.colorDot) },
      uRes: { value: new Vector2(1, 1) },
    })
  }, [])
  const ground = useMemo(
    () =>
      makeInstanced(groundVS, groundFS, {
        uColor: { value: displayColor(CONFIG.markers.colorGround) },
        uPulse: { value: 0 },
        uKmPx: { value: 1 },
        uFocus: { value: new Vector3(1, 0, 0) },
      }),
    [],
  )
  const stacks = useMemo(() => {
    const m = new Map() // titik -> id semua cabang di titik itu
    for (const b of branches) m.set(spot(b), [...(m.get(spot(b)) ?? []), b.id])
    return m
  }, [branches])
  const fx = useRef(new Map()) // id -> { show, hover, sel } : satu-satunya yang disentuh GSAP
  const heights = useRef(new Map()) // id -> surface y (unscaled, km)
  const heightsVer = useRef(-1)
  const layer = useRef(null)
  const labelEls = useRef(new Map())
  const clusters = useRef([])
  const overlayBoxes = useRef(null)
  const overlayTick = useRef(0)
  const tmp = useMemo(() => new Vector3(), [])

  useEffect(
    () => () => {
      for (const m of [pin, ground]) {
        m.geometry.dispose()
        m.material.dispose()
      }
    },
    [pin, ground],
  )

  // ---------------------------------------------------------------- pointer: hover, klik, label
  useEffect(() => {
    const canvas = gl.domElement
    const el = document.createElement('div')
    el.className = 'labels'
    canvas.parentElement.appendChild(el)
    layer.current = el
    const at = (e) => {
      const r = canvas.getBoundingClientRect()
      return [((e.clientX - r.left) / r.width) * canvas.clientWidth, ((e.clientY - r.top) / r.height) * canvas.clientHeight]
    }
    const pick = (e) => {
      const [x, y] = at(e)
      const slack = e.pointerType === 'touch' ? 8 : 0
      let best = null
      let bd = Infinity
      for (const c of clusters.current) {
        const inPin = Math.abs(x - c.sx) < 13 + slack && y < c.sy + 3 + slack && y > c.sy - 36 - slack
        const inLabel = c.label && x > c.label[0] && x < c.label[2] && y > c.label[1] && y < c.label[3]
        if (inPin || inLabel) {
          const d = Math.hypot(x - c.sx, y - (c.sy - 24)) - c.sy * 0.001 // nearest head; front pin wins ties
          if (d <= bd) { // sama dekat: yang digambar paling depan, yaitu yang sedang disorot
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
      if (store.get().focusIsland || !live.director?.isWide()) return null // sudah dekat: klik di daratan tidak mengubah zoom
      const [x, y] = at(e)
      ndc.set((x / canvas.clientWidth) * 2 - 1, -(y / canvas.clientHeight) * 2 + 1)
      rc.setFromCamera(ndc, camera)
      if (!rc.ray.intersectPlane(sea, hitP)) return null
      const { lon, lat } = worldToLonLat(hitP.x, hitP.z)
      return islandAt(lon, lat)
    }
    let down = null
    const onDown = (e) => (down = [e.clientX, e.clientY])
    const onMove = (e) => {
      if (e.buttons) return
      const c = pick(e)
      const id = c ? c.ids[0] : null
      if (store.get().hoveredId !== id) store.set({ hoveredId: id })
      canvas.style.cursor = c ? 'pointer' : islandUnder(e) ? 'zoom-in' : ''
    }
    const onLeave = () => store.get().hoveredId && store.set({ hoveredId: null })
    const onClick = (e) => {
      // a drag (panning the map) ends with a click event: ignore it
      if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return
      const c = pick(e)
      if (!c) {
        const isl = islandUnder(e)
        if (store.get().selectedId) store.set({ selectedId: null }) // click on empty map clears the selection
        if (isl) live.director?.focusIsland(isl)
        return
      }
      if (c.ids.length > 1) return live.director?.fitBranches(c.ids)
      // beberapa cabang di satu titik: klik berikutnya memilih cabang berikutnya
      const cur = store.get().selectedId
      const i = c.stack.indexOf(cur)
      live.director?.flyToBranch(i >= 0 && c.stack.length > 1 ? c.stack[(i + 1) % c.stack.length] : c.ids[0])
    }
    canvas.addEventListener('pointerdown', onDown)
    canvas.addEventListener('pointermove', onMove)
    canvas.addEventListener('pointerleave', onLeave)
    canvas.addEventListener('click', onClick)
    return () => {
      canvas.removeEventListener('pointerdown', onDown)
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerleave', onLeave)
      canvas.removeEventListener('click', onClick)
      gsap.killTweensOf([...labelEls.current.values()])
      el.remove()
    }
  }, [gl, camera])

  // ---------------------------------------------------------------- data baru: keadaan pin + label DOM
  useEffect(() => {
    heightsVer.current = -1 // new data -> sample heights again
    fx.current = new Map(branches.map((b) => [b.id, { show: 0, hover: 0, sel: 0 }]))
    const el = layer.current
    if (!el) return
    el.innerHTML = ''
    labelEls.current.clear()
    for (const b of branches) {
      const d = document.createElement('div')
      d.className = 'label'
      d.innerHTML = `<span class="label__name"></span><span class="label__meta"></span>`
      d.querySelector('.label__name').textContent = b.name
      const here = stacks.get(spot(b)).length
      d.querySelector('.label__meta').textContent = titleCase(b.area)
      if (here > 1) d.insertAdjacentHTML('beforeend', `<span class="label__meta">${here} cabang di titik ini</span>`)
      el.appendChild(d)
      labelEls.current.set(b.id, { el: d, on: false, w: d.offsetWidth })
    }
  }, [branches, stacks])

  // ---------------------------------------------------------------- pin muncul berurutan, menyebar dari kantor pusat
  useEffect(() => {
    if (!entered || !branches.length) return
    const states = branches.map((b) => fx.current.get(b.id))
    if (reducedMotion()) {
      states.forEach((s) => (s.show = 1))
      touch()
      return
    }
    const hub = branches.find((b) => b.area === CONFIG.intro.hubArea) ?? branches[0]
    const far = Math.max(1, ...branches.map((b) => haversineKm(hub, b)))
    const first = live.reveal.relief < 1 // ikut pembukaan peta; data yang diganti belakangan langsung muncul
    const tl = track(gsap.timeline({ delay: first ? CONFIG.intro.duration * 0.42 : 0 }))
    branches.forEach((b, i) =>
      tl.to(states[i], { show: 1, duration: 0.75, ease: 'back.out(1.7)' }, (haversineKm(hub, b) / far) ** 0.7 * CONFIG.intro.pinSpread),
    )
    return () => stopScene(tl)
  }, [entered, branches])

  // ---------------------------------------------------------------- sorot & pilih
  const last = useRef({ hover: null, sel: null })
  useEffect(() => {
    const go = (id, key, value) => {
      const s = fx.current.get(id)
      if (!s) return
      if (reducedMotion()) {
        s[key] = value
        return touch()
      }
      track(gsap.to(s, { [key]: value, duration: value ? 0.42 : 0.3, ease: value ? 'back.out(2.2)' : 'power2.out', overwrite: 'auto' }))
    }
    const p = last.current
    if (p.hover !== hoveredId) {
      go(p.hover, 'hover', 0)
      go(hoveredId, 'hover', 1)
      p.hover = hoveredId
    }
    if (p.sel !== selectedId) {
      go(p.sel, 'sel', 0)
      go(selectedId, 'sel', 1)
      p.sel = selectedId
    }
  }, [hoveredId, selectedId, branches])

  // riak di titik terpilih: hanya hidup selama ada cabang yang dipilih
  useEffect(() => {
    if (!selectedId || reducedMotion()) return
    const u = ground.material.uniforms.uPulse
    const t = gsap.fromTo(u, { value: 0 }, { value: 1, duration: 2.4, ease: 'sine.out', repeat: -1 })
    return () => {
      t.kill()
      u.value = 0
    }
  }, [selectedId, ground])

  const showLabel = (rec, on) => {
    if (rec.on === on) return
    rec.on = on
    gsap.to(rec.el, { autoAlpha: on ? 1 : 0, duration: reducedMotion() ? 0 : on ? 0.28 : 0.18, ease: 'power2.out', overwrite: 'auto' })
  }

  useFrame(() => {
    const W = size.width
    const H = size.height
    pin.material.uniforms.uRes.value.set(W, H)
    ground.material.uniforms.uKmPx.value = live.kmPerPx
    ground.material.uniforms.uFocus.value.x = live.camDistance
    if (!branches.length) return
    if (heightsVer.current !== live.heightsVersion && live.surfaces.length) {
      heightsVer.current = live.heightsVersion
      for (const b of branches) {
        const p = lonLatToWorld(b.lon, b.lat, 0, tmp)
        heights.current.set(b.id, surfaceHeight(p.x, p.z))
      }
      live.markerHeights = heights.current
    }
    // ------------- project all branches
    const pts = []
    for (const b of branches) {
      const p = lonLatToWorld(b.lon, b.lat, (heights.current.get(b.id) ?? 0) * live.k)
      tmp.copy(p).project(camera)
      const vis = tmp.z < 1 && tmp.z > -1 && Math.abs(tmp.x) < 1.15 && Math.abs(tmp.y) < 1.15
      if (vis) pts.push({ b, p, fx: fx.current.get(b.id), sx: (tmp.x * 0.5 + 0.5) * W, sy: (-tmp.y * 0.5 + 0.5) * H })
    }
    // ------------- cluster in screen space (selected marker never merges); clusterPx = 0: tiap cabang punya pin sendiri
    const R = CONFIG.markers.clusterPx
    const used = new Set()
    const cl = []
    const order = pts.sort((a, b) => (b.b.id === selectedId) - (a.b.id === selectedId) || a.sy - b.sy)
    for (const q of order) {
      if (used.has(q.b.id)) continue
      used.add(q.b.id)
      const mem = [q]
      if (R > 0 && q.b.id !== selectedId) {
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
    // back-to-front (pins higher on screen are further away); hovered / selected pins on top
    const key = ([m]) => m.sy + (m.fx.sel > 0.01 ? 1e5 : 0) + (m.fx.hover > 0.01 ? 5e4 : 0)
    cl.sort((a, b) => key(a) - key(b) || b[0].b.row - a[0].b.row)
    const a = pin.attrs
    const g = ground.attrs
    const out = []
    cl.forEach((mem, i) => {
      const { b, p, fx: f, sx, sy } = mem[0]
      const show = Math.max(0, f.show)
      const scale = show * (1 + 0.14 * f.hover + 0.24 * f.sel) * (mem.length > 1 ? 1.1 : 1)
      a.iPos.setXYZ(i, p.x, p.y, p.z)
      a.iFx.setXYZW(i, Math.min(1, show * 1.6), f.hover, f.sel, scale)
      g.iPos.setXYZ(i, p.x, p.y, p.z)
      g.iFx.setXYZW(i, Math.min(1, show), f.hover, f.sel, 1)
      out.push({ ids: mem.map((m) => m.b.id), stack: stacks.get(spot(b)), sx, sy, tx: sx + 16 * scale, ty: sy - 24 * scale + 20, lead: b, st: b.id === selectedId ? 1 : b.id === hoveredId ? 0.55 : 0, n: mem.length })
    })
    for (const at of [a.iPos, a.iFx, g.iPos, g.iFx]) at.needsUpdate = true
    pin.geometry.instanceCount = ground.geometry.instanceCount = cl.length
    clusters.current = out
    live.pins = out
    // ------------- labels: greedy placement by priority, hide overlaps
    // screen areas taken by the overlay (open atlas index, branch panel, masthead) count as already placed
    if (!overlayBoxes.current || (overlayTick.current = (overlayTick.current + 1) % 20) === 0) {
      overlayBoxes.current = []
      // peta tertanam di halaman: cari panel di dalam wadah peta sendiri, koordinat relatif ke kanvas
      const root = gl.domElement.closest('.peta') || document
      const cr = gl.domElement.getBoundingClientRect()
      for (const el of root.querySelectorAll('.index:not(.index--closed), .panel, .tools, .mast > *')) {
        const r = el.getBoundingClientRect()
        if (r.width > 0 && getComputedStyle(el).opacity > 0.2) overlayBoxes.current.push([r.left - cr.left - 8, r.top - cr.top - 8, r.right - cr.left + 8, r.bottom - cr.top + 8])
      }
    }
    const hits = (b, p) => !(b[2] < p[0] || b[0] > p[2] || b[3] < p[1] || b[1] > p[3])
    const nOverlay = overlayBoxes.current.length
    const placed = [...overlayBoxes.current]
    const showAll = live.camDistance < 900
    const prio = (c) => c.st * 10 + Math.min(c.n, 6) + (showAll ? 1 : 0)
    const visible = new Map()
    for (const c of [...out].sort((x, y) => prio(y) - prio(x))) {
      if (CONFIG.markers.labelsOnHover && c.st === 0) continue
      const w = (labelEls.current.get(c.lead.id)?.w || 120) * (c.st === 1 ? 1.2 : 1) + 8
      const right = [c.tx - 4, c.ty - 46, c.tx + w, c.ty + 2]
      const left = [2 * c.sx - c.tx - w, c.ty - 46, 2 * c.sx - c.tx + 4, c.ty + 2]
      // sisi kanan dulu; pindah ke kiri bila di kanan ada pin lain, panel, atau tepi layar
      const cost = (box) =>
        out.filter((o) => o !== c && o.sx > box[0] - 8 && o.sx < box[2] + 8 && o.sy > box[1] && o.sy - 34 < box[3]).length +
        (box[0] < 4 || box[2] > W - 4 || placed.slice(0, nOverlay).some((p) => hits(box, p)) ? 10 : 0)
      const a0 = cost(right)
      const box = a0 > 0 && cost(left) < a0 ? left : right
      if (c.st < 1 && placed.some((p) => hits(box, p))) continue
      if (!showAll && c.n < 2 && c.st === 0 && placed.length > 7) continue
      placed.push(box)
      c.label = box
      visible.set(c.lead.id, c)
    }
    for (const [id, rec] of labelEls.current) {
      const c = visible.get(id)
      if (c) {
        const flip = c.label[0] < c.sx - 20
        rec.el.style.transform = flip
          ? `translate3d(${(2 * c.sx - c.tx).toFixed(1)}px, ${c.ty.toFixed(1)}px, 0) translateX(-100%)`
          : `translate3d(${c.tx.toFixed(1)}px, ${c.ty.toFixed(1)}px, 0)`
        rec.el.classList.toggle('label--kiri', flip)
        rec.el.classList.toggle('label--sel', c.st >= 1)
        rec.el.classList.toggle('label--hover', c.st > 0 && c.st < 1)
      }
      showLabel(rec, !!c)
    }
  })

  return (
    <>
      <mesh geometry={ground.geometry} material={ground.material} frustumCulled={false} renderOrder={19} />
      <mesh geometry={pin.geometry} material={pin.material} frustumCulled={false} renderOrder={20} />
    </>
  )
}
