import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { CameraControls, CameraControlsImpl } from '@react-three/drei'
import { Box3, MathUtils, Vector3 } from 'three'
import { CONFIG } from '../config'

// lebar panel daftar cabang ikut skala tampilan situs (font dasar <html>: 80% di desktop)
const uiScale = () => parseFloat(getComputedStyle(document.documentElement).fontSize) / 16 || 1
import { boundsToWorldRect, lonLatToWorld } from '../lib/geo'
import { live, store } from '../lib/store'

const { ACTION } = CameraControlsImpl
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2) // easeInOutCubic
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/**
 * Camera direction: user orbit/zoom (camera-controls) + "drone" flights to a branch:
 * climb -> glide -> descend along a smooth arc, ease-in-out, ending in a low oblique golden-hour
 * angle followed by a slow orbit. Also drives per-frame view-dependent settings:
 * near/far planes, haze density, dynamic relief exaggeration and depth-of-field focus.
 */
export function Director({ rootRef, dofRef }) {
  const controls = useRef()
  const { camera, size, scene } = useThree()
  const flight = useRef(null)
  const orbit = useRef({ active: false, speed: 0 })
  const dof = useRef({ amount: 0, focus: 10 })
  const v = useMemo(() => ({ a: new Vector3(), b: new Vector3(), c: new Vector3(), t: new Vector3() }), [])

  const homePose = (withList = store.get().indexOpen) => {
    const cfg = CONFIG.camera
    const vf = MathUtils.degToRad(camera.fov)
    const aspect = size.width / Math.max(1, size.height)
    const hf = 2 * Math.atan(Math.tan(vf / 2) * aspect)
    // portrait phones: frame the middle of the archipelago (Sumatra..Sulawesi) instead of shrinking it all
    const widthKm = size.width / size.height < 0.8 ? cfg.overviewWidthKm * 0.6 : cfg.overviewWidthKm
    // desktop with the branch list open (right): fit the archipelago into the free part, so no pin
    // (e.g. Jayapura in the far east) hides under the list
    const panel = withList && size.width > 900 ? 380 * uiScale() : 0
    const hfU = 2 * Math.atan(Math.tan(hf / 2) * ((size.width - panel) / size.width))
    const d = Math.max(widthKm / 2 / Math.tan(hfU / 2), (2300 * Math.cos(MathUtils.degToRad(cfg.overviewPolarDeg))) / 2 / Math.tan(vf / 2) * (size.width / size.height < 0.8 ? 0 : 1)) * 1.05
    // landscape: center on the branch spread; portrait keeps the original middle framing
    const portrait = size.width / size.height < 0.8
    const target = new Vector3(portrait ? 0 : lonLatToWorld(cfg.overviewCenterLon ?? 118, -2.5, 0).x, 0, 90)
    if (panel) target.x += (panel / 2 / size.width) * 2 * d * Math.tan(hf / 2)
    const pos = new Vector3().setFromSphericalCoords(d, MathUtils.degToRad(cfg.overviewPolarDeg), 0).add(target)
    return { pos, target }
  }

  const branchById = (id) => store.get().branches.find((b) => b.id === id)
  const branchPoint = (b) => {
    const p = lonLatToWorld(b.lon, b.lat, 0)
    // terrain height under the branch (Markers keeps them; fall back to 0)
    return p
  }

  /** fly along an arc to look at `target` from distance/polar/azimuth */
  function flyTo(target, distance, polarDeg, azimuth, opts = {}) {
    const c = controls.current
    if (!c) return
    const from = camera.position.clone()
    const fromT = new Vector3()
    c.getTarget(fromT)
    const to = new Vector3().setFromSphericalCoords(distance, MathUtils.degToRad(polarDeg), azimuth).add(target)
    const span = from.distanceTo(to)
    const dur = opts.duration ?? Math.min(7.5, 2.4 + 1.25 * Math.log10(1 + span / 15))
    // apex of the arc: higher for long journeys (feels like a drone climbing before the transit)
    const lift = opts.lift === false ? 0 : Math.min(span * 0.42, 2600) * (span > 30 ? 1 : 0.4)
    const mid = from.clone().lerp(to, 0.5)
    mid.y = Math.max(mid.y, Math.max(from.y, to.y) + lift)
    flight.current = { t: 0, dur, from, mid, to, fromT, toT: target.clone(), noOrbit: !!opts.noOrbit }
    orbit.current.active = false
    c.enabled = false
    store.set({ flying: true })
  }

  /**
   * Kamera tetap: geser datar (tanpa zoom) secukupnya agar pin cabang terpilih tidak di luar layar
   * atau tertutup daftar cabang. Saat pilihan dihapus, kembali ke tampilan awal.
   */
  const panned = useRef(false)
  function keepInView(b) {
    const c = controls.current
    if (!c) return
    const W = size.width, H = size.height
    const panel = store.get().indexOpen && W > 900 ? 380 * uiScale() : 0
    const minX = W * 0.1, maxX = W - panel - W * 0.16 // kanan: ruang untuk label nama
    const p = lonLatToWorld(b.lon, b.lat, 0).project(camera)
    const sx = ((p.x + 1) / 2) * W
    const sy = ((1 - p.y) / 2) * H
    if (sx >= minX && sx <= maxX && sy > 0 && sy < H) return
    // ponsel: bawa pin ke tengah (label nama butuh ruang di kanan); desktop: geser seperlunya
    const want = W <= 900 ? W * 0.42 : Math.min(maxX, Math.max(minX, sx))
    const t = new Vector3()
    c.getTarget(t)
    const dist = camera.position.distanceTo(t)
    const hf = 2 * Math.atan(Math.tan(MathUtils.degToRad(camera.fov) / 2) * (W / Math.max(1, H)))
    const km = ((sx - want) / W) * 2 * dist * Math.tan(hf / 2)
    const right = new Vector3().setFromMatrixColumn(camera.matrixWorld, 0)
    right.y = 0
    right.normalize()
    t.addScaledVector(right, km)
    panned.current = true
    flyTo(t, dist, MathUtils.radToDeg(c.polarAngle), c.azimuthAngle, { duration: 1.3, lift: false, noOrbit: true })
  }

  const api = useMemo(
    () => ({
      home: () => {
        panned.current = false
        const { pos, target } = homePose()
        flyTo(target, pos.distanceTo(target), CONFIG.camera.overviewPolarDeg, 0, { duration: 2.6, lift: false })
        store.set({ selectedId: null, focusTiles: [], focusIsland: null })
      },
      /** frame one island group (e.g. Kalimantan) so it fills the free part of the screen */
      focusIsland: (g) => {
        const [w, s, e, n] = g.frame
        const polar = 34
        const vf = MathUtils.degToRad(camera.fov)
        const aspect = size.width / Math.max(1, size.height)
        const hf = 2 * Math.atan(Math.tan(vf / 2) * aspect)
        // keep clear of the open branch list (right) and of the masthead / caption
        const panel = store.get().indexOpen && size.width > 900 ? 400 * uiScale() : 0
        const usableW = Math.max(240, size.width - panel - 120)
        const usableH = Math.max(240, size.height - 230)
        const hfU = 2 * Math.atan(Math.tan(hf / 2) * (usableW / size.width))
        const vfU = 2 * Math.atan(Math.tan(vf / 2) * (usableH / size.height))
        const widthKm = (e - w) * 111.32
        const heightKm = (n - s) * 111.32 * Math.cos(MathUtils.degToRad(polar))
        const d = Math.max(widthKm / 2 / Math.tan(hfU / 2), heightKm / 2 / Math.tan(vfU / 2)) * 1.05
        const target = lonLatToWorld((w + e) / 2, (s + n) / 2, 0)
        // shift the view so the island sits in the middle of the free area, not under the list
        const visibleW = 2 * d * Math.tan(hf / 2)
        target.x += ((panel / 2) / size.width) * visibleW
        panned.current = false
        flyTo(target, d, polar, 0, { duration: 2.4, lift: false })
        store.set({ selectedId: null, focusIsland: { id: g.id, name: g.name } })
      },
      flyToBranch: (id) => {
        const b = branchById(id)
        if (!b) return
        if (CONFIG.fixedCamera) {
          store.set({ selectedId: id }) // fixed map: highlight only, the camera stays put ...
          keepInView(b) // ... unless the pin is off screen / under the list (e.g. Jayapura on a phone)
          return
        }
        const world = store.get().world
        const tile = world?.tiles?.find((t) => b.lon >= t.bounds[0] && b.lon < t.bounds[2] && b.lat >= t.bounds[1] && b.lat < t.bounds[3])
        store.set({ selectedId: id, focusTiles: tile ? [tile.id] : [] })
        const p = branchPoint(b)
        p.y = (live.markerHeights?.get(id) ?? 0.1) // unscaled; exaggeration is ~1 close up
        // default: camera south-south-east of the branch looking north, low sun from the WSW rakes across
        let az = MathUtils.degToRad(-18 + ((b.row * 37) % 30) - 15)
        if (tile) {
          // keep the drone (and the foreground) over the detail tile, prefer side light
          const [x0, z0, x1, z1] = boundsToWorldRect(tile.bounds)
          const R = CONFIG.camera.focusDistanceKm * Math.sin(MathUtils.degToRad(CONFIG.camera.focusPolarDeg))
          const s = world.sun
          const sa = MathUtils.degToRad(s.azimuth_deg)
          const sun = [Math.sin(sa), -Math.cos(sa)] // towards the sun, xz
          let best = -Infinity
          for (let k = 0; k < 24; k++) {
            const a = az + (k * Math.PI) / 12
            const cx = p.x + R * Math.sin(a)
            const cz = p.z + R * Math.cos(a)
            const edge = Math.min(cx - x0, x1 - cx, cz - z0, z1 - cz)
            const view = [-Math.sin(a), -Math.cos(a)]
            const side = Math.abs(view[0] * sun[0] + view[1] * sun[1])
            const score = Math.min(edge, 12) - 5 * side - 0.15 * Math.min(k, 24 - k)
            if (score > best) {
              best = score
              az = a
            }
          }
          flyTo(p, CONFIG.camera.focusDistanceKm, CONFIG.camera.focusPolarDeg, az)
        } else {
          // no detail tile here (only the coarse base layer): stand further back so it is not magnified
          flyTo(p, CONFIG.camera.focusDistanceKm * 3, CONFIG.camera.focusPolarDeg - 13, az)
        }
      },
      fitBranches: (ids) => {
        if (CONFIG.fixedCamera) return
        const pts = ids.map(branchById).filter(Boolean).map(branchPoint)
        if (!pts.length) return
        const box = new Box3().setFromPoints(pts)
        const c = box.getCenter(new Vector3())
        const ext = Math.max(box.max.x - box.min.x, box.max.z - box.min.z)
        flyTo(c, Math.max(12, ext * 2.6 + 10), 52, controls.current?.azimuthAngle ?? 0)
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [size.width, size.height],
  )

  useEffect(() => {
    live.director = api
  }, [api])

  // desktop: opening / closing the branch list glides the overview to make room (or take it back);
  // kamera tetap yang sempat digeser ke cabang kembali ke tampilan awal saat pilihan dihapus
  useEffect(() => {
    let prev = store.get().indexOpen
    let prevSel = store.get().selectedId
    const back = (withList) => {
      const { pos, target } = homePose(withList)
      panned.current = false
      flyTo(target, pos.distanceTo(target), CONFIG.camera.overviewPolarDeg, 0, { duration: 1.5, lift: false, noOrbit: true })
    }
    return store.sub(() => {
      const s = store.get()
      if (s.selectedId !== prevSel) {
        prevSel = s.selectedId
        if (!s.selectedId && panned.current && !s.focusIsland && !flight.current) back(s.indexOpen)
      }
      if (s.indexOpen === prev) return
      prev = s.indexOpen
      if (size.width <= 900 || s.focusIsland || flight.current) return
      back(s.indexOpen) // tampilan dengan daftar terbuka memuat semua cabang, jadi pin terpilih tetap terlihat
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size.width, size.height])

  useEffect(() => {
    const c = controls.current
    const { pos, target } = homePose()
    c.setLookAt(pos.x, pos.y, pos.z, target.x, target.y, target.z, false)
    c.setBoundary(new Box3(new Vector3(-3600, -5, -1900), new Vector3(3600, 50, 1900)))
    const stop = () => {
      orbit.current.active = false
    }
    c.addEventListener('controlstart', stop)
    return () => c.removeEventListener('controlstart', stop)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useFrame((state, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    const c = controls.current
    if (!c) return
    // ------------- flight
    const f = flight.current
    if (f) {
      f.t = Math.min(1, f.t + Math.min(dtRaw, 1.0) / f.dur) // wall-clock pace, even at low fps
      const e = ease(f.t)
      // quadratic Bezier from -> mid -> to
      const a = v.a.copy(f.from).lerp(f.mid, e)
      const b = v.b.copy(f.mid).lerp(f.to, e)
      const pos = a.lerp(b, e)
      const tgt = v.t.copy(f.fromT).lerp(f.toT, smooth(0.0, 0.85, f.t))
      // drive camera-controls' own state so its update() does not fight the flight, and pose the
      // camera directly so this frame already renders the new position (controls apply it next frame)
      c.setLookAt(pos.x, pos.y, pos.z, tgt.x, tgt.y, tgt.z, false)
      camera.position.copy(pos)
      camera.lookAt(tgt)
      if (f.t >= 1) {
        flight.current = null
        c.setLookAt(f.to.x, f.to.y, f.to.z, f.toT.x, f.toT.y, f.toT.z, false)
        c.enabled = true
        orbit.current.active = !f.noOrbit && !!store.get().selectedId
        store.set({ flying: false })
      }
    } else if (orbit.current.active) {
      c.azimuthAngle += dt * MathUtils.degToRad(1.1)
    }
    // ------------- shared view parameters
    const target = live.target
    if (f) target.copy(v.t)
    else c.getTarget(target)
    const dist = camera.position.distanceTo(target)
    live.camDistance = dist
    live.camAltitude = camera.position.y
    // near plane as far out as possible: keeps 24-bit depth precise from orbit down to drone height
    camera.near = MathUtils.clamp(Math.min(dist * 0.1, camera.position.y * 0.35), 0.03, 2500)
    camera.far = MathUtils.clamp(dist * 30 + 1500, 3000, 200000)
    camera.updateProjectionMatrix()
    // haze thickens near the ground (atmospheric perspective), almost absent from orbit
    if (scene.fog) {
      const vis = Math.max(1, camera.position.y) * CONFIG.haze.nearFactor + CONFIG.haze.baseKm
      scene.fog.density = 1.6 / vis
    }
    // dynamic relief exaggeration (1 close up -> max at country scale)
    const de = CONFIG.dynamicExaggeration
    const k = de.enabled ? 1 + (de.max - 1) * smooth(Math.log(de.nearKm), Math.log(de.farKm), Math.log(dist)) : 1
    live.k = k
    if (rootRef.current) rootRef.current.scale.y = k
    // depth of field: only while a branch is in focus
    const want = store.get().selectedId && !f ? 1 : 0
    dof.current.amount += (want - dof.current.amount) * Math.min(1, dt * 1.8)
    const eff = dofRef?.current
    if (eff) {
      const coc = eff.cocMaterial || eff.circleOfConfusionMaterial
      if (coc) {
        coc.worldFocusDistance = dist
        coc.worldFocusRange = Math.max(1.5, dist * 0.9)
      }
      eff.bokehScale = 1.2 * dof.current.amount
    }
  })

  return (
    <CameraControls
      ref={controls}
      makeDefault
      minDistance={CONFIG.camera.minDistanceKm}
      maxDistance={CONFIG.camera.maxDistanceKm}
      minPolarAngle={CONFIG.fixedCamera ? MathUtils.degToRad(12) : 0.05}
      maxPolarAngle={MathUtils.degToRad(CONFIG.fixedCamera ? 62 : 80)}
      smoothTime={0.45}
      draggingSmoothTime={0.14}
      dollyToCursor
      dollySpeed={0.5}
      truckSpeed={1.6}
      mouseButtons={
        CONFIG.fixedCamera
          ? { left: CONFIG.allowRotate ? ACTION.ROTATE : ACTION.NONE, middle: ACTION.NONE, right: ACTION.NONE, wheel: ACTION.NONE }
          : { left: ACTION.ROTATE, middle: ACTION.DOLLY, right: ACTION.TRUCK, wheel: ACTION.DOLLY }
      }
      touches={
        CONFIG.fixedCamera
          ? { one: CONFIG.allowRotate ? ACTION.TOUCH_ROTATE : ACTION.NONE, two: ACTION.NONE, three: ACTION.NONE }
          : { one: ACTION.TOUCH_ROTATE, two: ACTION.TOUCH_DOLLY_TRUCK, three: ACTION.TOUCH_TRUCK }
      }
    />
  )
}
