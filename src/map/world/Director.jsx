import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { MathUtils, MOUSE, Plane, Raycaster, Spherical, TOUCH, Vector2, Vector3 } from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { CONFIG } from '../config'
import { lonLatToWorld } from '../lib/geo'
import { haversineKm } from '../lib/nearest'
import { shortestAngle, zoomPath } from '../lib/flight'
import { gsap, reducedMotion, scene as track, stopScene, sweepScene, touch } from '../lib/motion'
import { live, store } from '../lib/store'
import { surface } from './surface'

const { clamp, degToRad: rad, lerp } = MathUtils
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}
// ukuran CSS ikut skala tampilan situs (font dasar <html>, mis. 80% di desktop)
const uiScale = () => parseFloat(getComputedStyle(document.documentElement).fontSize) / 16 || 1
/** halaman tempat peta ditanam bisa digulir? maka roda mouse milik halaman, zoom memakai Ctrl/⌘ + roda */
export const pageScrolls = () => {
  const d = document.scrollingElement || document.documentElement
  return d.scrollHeight > d.clientHeight + 8
}

/**
 * Kamera. OrbitControls menangani geser, putar, dan cubit; GSAP menangani semua perpindahan otomatis (pembukaan, terbang ke
 * cabang atau pulau, zoom roda dan tombol). Keduanya tidak pernah menulis posisi pada saat yang sama: selama terbang kontrol
 * dimatikan, dan sentuhan pengguna langsung menghentikan penerbangan lalu mengambil alih dari posisi kamera saat itu.
 *
 * Pose = { x, z: titik yang dilihat (km), dist, polar, az }.
 */
export function Director({ rootRef }) {
  const { camera, gl, size } = useThree()
  const controls = useMemo(() => new OrbitControls(camera), [camera])
  const flight = useRef(null)
  const wheel = useRef({ tween: null, goal: 0 })
  const home = useRef(null)
  const panned = useRef(false)
  const last = useRef({ p: new Vector3(), q: new Vector3(), heading: null })
  const v = useMemo(() => ({ s: new Spherical(), o: new Vector3(), a: new Vector3(), rc: new Raycaster(), n: new Vector2(), sea: new Plane(new Vector3(0, 1, 0), 0) }), [])

  // batas tata letak, sama dengan @container di peta.css.
  // lebar: daftar dan kartu di tepi peta. ponsel tegak: kartu cabang selebar peta di bawah. selain itu: kartu kecil di kiri bawah
  const isWideLayout = () => size.width > 900
  const isSheet = () => size.width <= 600 && size.height > 480
  // lebar yang dipakai panel daftar cabang, diukur langsung dari layar
  const listSpace = () => {
    const el = gl.domElement.closest('.stage')?.querySelector('.index')
    return el ? size.width - el.offsetLeft + 38 : 380
  }
  const listWidth = () => (store.get().indexOpen && isWideLayout() ? listSpace() : 0)

  // ---------------------------------------------------------------- pose
  const halfFov = () => {
    const t = Math.tan(rad(camera.fov) / 2)
    return { v: t, h: t * (size.width / Math.max(1, size.height)) } // tan setengah sudut pandang
  }
  const readPose = () => {
    const t = controls.target
    v.s.setFromVector3(v.o.copy(camera.position).sub(t))
    return { x: t.x, z: t.z, dist: v.s.radius, polar: v.s.phi, az: v.s.theta }
  }
  const applyPose = (p) => {
    controls.target.set(p.x, 0, p.z)
    camera.position.setFromSphericalCoords(p.dist, p.polar, p.az).add(controls.target)
    camera.lookAt(controls.target)
    camera.updateMatrixWorld()
  }
  /** geser pose sejauh px layar: x > 0 = isi peta bergeser ke kiri, y > 0 = isi peta bergeser ke atas */
  const shiftPose = (p, px, py) => {
    const f = size.height / 2 / halfFov().v // jarak fokus dalam piksel
    const km = p.dist / f
    const c = Math.cos(p.az)
    const s = Math.sin(p.az)
    const fy = (py * p.dist) / Math.max(0.35 * f, f * Math.cos(p.polar) - py * Math.sin(p.polar)) // termasuk perspektif
    return { ...p, x: p.x + c * px * km + s * fy, z: p.z - s * px * km + c * fy }
  }

  const homePose = () => {
    const cfg = CONFIG.camera
    const { v: tv, h: th } = halfFov()
    const portrait = size.width < 600 && size.width / size.height < 0.8
    // portrait phones: Sumatra sampai Maluku memenuhi lebar layar; Papua tinggal digeser, daripada semuanya mengecil
    const widthKm = portrait ? cfg.overviewWidthKm * 0.7 : cfg.overviewWidthKm
    // desktop with the branch list open (right): fit the archipelago into the free part, so no pin
    // (e.g. Jayapura in the far east) hides under the list
    const panel = listWidth()
    const polar = rad(cfg.overviewPolarDeg)
    const free = (size.width - panel) / size.width
    const dist = Math.max(widthKm / 2 / (th * free), portrait ? 0 : (2150 * Math.cos(polar)) / 2 / tv) * 1.04
    const c = lonLatToWorld(portrait ? 115.4 : cfg.overviewCenterLon, cfg.overviewCenterLat)
    const p = { x: c.x, z: c.z, dist, polar, az: 0 }
    return shiftPose(p, panel / 2, 0)
  }

  // ---------------------------------------------------------------- penerbangan (GSAP)
  const stopFlight = () => {
    if (!flight.current) return false
    stopScene(flight.current)
    flight.current = null
    return true
  }
  const release = () => {
    controls.enabled = true
    store.set({ flying: false })
  }
  function flyTo(to, { duration, ease } = {}) {
    const cfg = CONFIG.flight
    stopScene(wheel.current.tween)
    wheel.current.tween = null
    const moving = stopFlight()
    const from = readPose()
    // buang sisa kelembaman kontrol supaya tidak ikut mendorong kamera setelah tiba
    controls.enableDamping = false
    controls.update()
    controls.enableDamping = true
    applyPose(from)
    if (reducedMotion()) {
      applyPose(to)
      touch()
      return release()
    }
    const f = 2 * halfFov().h
    const path = zoomPath([from.x, from.z, from.dist * f], [to.x, to.z, to.dist * f], cfg.rho)
    const dAz = shortestAngle(from.az, to.az)
    const turn = Math.abs(dAz) + Math.abs(to.polar - from.polar)
    const s = { t: 0 }
    controls.enabled = false
    store.set({ flying: true })
    flight.current = track(
      gsap.to(s, {
        t: 1,
        duration: duration ?? clamp(cfg.minSec + path.length * cfg.secPerUnit + turn * 0.4, cfg.minSec, cfg.maxSec),
        ease: ease ?? (moving ? 'power2.out' : cfg.ease), // dibelokkan di tengah jalan: lanjut melaju, tidak berhenti dulu
        onUpdate: () => {
          const q = path.at(s.t)
          const a = smooth(0.08, 1, s.t) // miring dan putar menyusul, seperti drone yang merapikan sudut menjelang tiba
          applyPose({ x: q.x, z: q.z, dist: q.w / f, polar: lerp(from.polar, to.polar, a), az: from.az + dAz * a })
        },
        onComplete: () => {
          flight.current = null
          applyPose(to)
          release()
        },
      }),
    )
  }

  // ---------------------------------------------------------------- zoom halus (roda, tombol) dengan titik jangkar
  function zoomBy(factor, clientX, clientY) {
    if (CONFIG.fixedCamera) return
    if (stopFlight()) release()
    const cfg = CONFIG.camera
    const w = wheel.current
    const start = readPose().dist
    const base = w.tween?.isActive() ? w.goal : start
    w.goal = clamp(base * factor, cfg.minDistanceKm, controls.maxDistance)
    // titik laut di bawah kursor tetap diam di layar selama zoom
    const r = gl.domElement.getBoundingClientRect()
    v.n.set(clientX === undefined ? 0 : ((clientX - r.left) / r.width) * 2 - 1, clientY === undefined ? 0 : 1 - ((clientY - r.top) / r.height) * 2)
    camera.updateMatrixWorld()
    v.rc.setFromCamera(v.n, camera)
    const anchor = clientX === undefined ? controls.target.clone() : v.rc.ray.intersectPlane(v.sea, new Vector3()) ?? controls.target.clone()
    stopScene(w.tween)
    const s = { l: Math.log(start) }
    let prev = start
    store.set({ focusIsland: null })
    w.tween = track(
      gsap.to(s, {
        l: Math.log(w.goal),
        duration: reducedMotion() ? 0.001 : 0.75,
        ease: 'power3.out',
        onUpdate: () => {
          const d = Math.exp(s.l)
          const k = d / prev
          prev = d
          controls.target.sub(anchor).multiplyScalar(k).add(anchor)
          camera.position.sub(anchor).multiplyScalar(k).add(anchor)
        },
      }),
    )
  }

  // ---------------------------------------------------------------- API
  const branchById = (id) => store.get().branches.find((b) => b.id === id)

  /** pose untuk satu cabang: cukup dekat supaya tidak bertumpuk dengan tetangganya, dan tidak tertutup panel */
  const branchPose = (b) => {
    const cfg = CONFIG.camera
    const p = lonLatToWorld(b.lon, b.lat)
    const near = Math.min(...store.get().branches.filter((o) => o.lat !== b.lat || o.lon !== b.lon).map((o) => haversineKm(o, b)))
    const dist = clamp(((near / 46) * size.height) / (2 * halfFov().v), cfg.focusDistanceMinKm, cfg.focusDistanceKm)
    const pose = { x: p.x, z: p.z, dist, polar: rad(cfg.focusPolarDeg), az: rad(cfg.focusAzimuthDeg) }
    if (isWideLayout()) return shiftPose(pose, listWidth() / 2, 0)
    if (!isSheet()) return shiftPose(pose, -162, 0) // di sebelah kanan kartu
    // ponsel tegak: di tengah ruang antara judul (84 px) dan kartu cabang di atas tombol
    const card = size.height > 560 ? 300 : 206
    const y = Math.max(134, (84 + size.height - 86 - card) / 2 + 20)
    return shiftPose(pose, 0, size.height / 2 - y)
  }

  /**
   * Kamera tetap (CONFIG.fixedCamera): geser datar tanpa zoom secukupnya agar pin terpilih tidak di luar layar atau tertutup
   * kartu dan daftar cabang. Saat pilihan dihapus, kembali ke tampilan awal.
   */
  const keepInView = (b) => {
    const W = size.width
    const H = size.height
    const p = lonLatToWorld(b.lon, b.lat).project(camera)
    const sx = ((p.x + 1) / 2) * W
    const sy = ((1 - p.y) / 2) * H
    const sheet = isSheet()
    const u = uiScale()
    const card = (isWideLayout() ? 412 : 324) * u // sisi kanan kartu cabang
    const under = !sheet && sx < card + 30 && sy > H - 350 * u
    const minX = under ? card + 70 : W * 0.1
    const maxX = W - listWidth() - W * 0.16 // kanan: ruang untuk label nama
    const dy = sheet && sy > H * 0.42 ? sy - H * 0.32 : 0
    if (sx >= minX && sx <= maxX && !dy && sy > 0 && sy < H) return
    // ponsel: bawa pin ke tengah (label nama butuh ruang di kanan); desktop: geser seperlunya
    const want = sheet ? W * 0.42 : clamp(sx, minX, maxX)
    panned.current = true
    flyTo(shiftPose(readPose(), sx - want, dy), { duration: 1.3 })
  }

  const goHome = (opts) => {
    panned.current = false
    home.current = homePose()
    controls.maxDistance = home.current.dist * CONFIG.camera.zoomOutFactor
    store.set({ away: false })
    flyTo(home.current, opts)
  }

  const api = useMemo(
    () => ({
      home: () => {
        store.set({ selectedId: null, focusIsland: null })
        goHome()
      },
      /** frame one island group (e.g. Kalimantan) so it fills the free part of the screen */
      focusIsland: (g) => {
        const [w, s, e, n] = g.frame
        const polar = rad(CONFIG.fixedCamera ? 34 : 38)
        const t = halfFov()
        // keep clear of the open branch list (right) and of the masthead / caption
        const panel = listWidth()
        const usableW = Math.max(240, size.width - panel - 120)
        const usableH = Math.max(240, size.height - 230)
        const widthKm = (e - w) * 111.32
        const heightKm = (n - s) * 111.32 * Math.cos(polar)
        const dist = Math.max(widthKm / 2 / (t.h * (usableW / size.width)), heightKm / 2 / (t.v * (usableH / size.height))) * 1.05
        const c = lonLatToWorld((w + e) / 2, (s + n) / 2)
        panned.current = false
        store.set({ selectedId: null, focusIsland: { id: g.id, name: g.name } })
        live.prefetch?.(c.x, c.z)
        flyTo(shiftPose({ x: c.x, z: c.z, dist, polar, az: 0 }, panel / 2, 0))
      },
      flyToBranch: (id) => {
        const b = branchById(id)
        if (!b) return
        if (!isWideLayout() && store.get().indexOpen) store.set({ indexOpen: false }) // layar kecil: daftar menutupi peta
        store.set({ selectedId: id })
        if (CONFIG.fixedCamera) return keepInView(b) // peta tetap: hanya sorot, kecuali pinnya tidak terlihat
        store.set({ focusIsland: null })
        const p = lonLatToWorld(b.lon, b.lat)
        live.prefetch?.(p.x, p.z)
        flyTo(branchPose(b))
      },
      fitBranches: (ids) => {
        if (CONFIG.fixedCamera) return
        const pts = ids.map(branchById).filter(Boolean).map((b) => lonLatToWorld(b.lon, b.lat))
        if (!pts.length) return
        const xs = pts.map((p) => p.x)
        const zs = pts.map((p) => p.z)
        const ext = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs))
        const mid = (a) => (Math.min(...a) + Math.max(...a)) / 2
        flyTo({ x: mid(xs), z: mid(zs), dist: Math.max(CONFIG.camera.focusDistanceKm, ext * 2.6), polar: rad(45), az: 0 })
      },
      zoomIn: () => zoomBy(1 / CONFIG.controls.zoomStep),
      zoomOut: () => zoomBy(CONFIG.controls.zoomStep),
      /** kembali menghadap utara; bila sudah, tegakkan kembali ke kemiringan awal */
      resetNorth: () => {
        const p = readPose()
        const turned = Math.abs(shortestAngle(0, p.az)) > 0.01
        flyTo({ ...p, az: 0, polar: turned ? p.polar : rad(CONFIG.camera.overviewPolarDeg) }, { duration: 1 })
      },
      /** geser memakai tombol panah, dalam piksel layar */
      nudge: (px, py) => {
        if (!CONFIG.fixedCamera) flyTo(shiftPose(readPose(), px, py), { duration: 0.45, ease: 'power2.out' })
      },
      /** masih melihat (hampir) seluruh negeri: klik di daratan berarti memperbesar pulau itu */
      isWide: () => live.camDistance > (home.current?.dist ?? 5000) * 0.55,
      /** pembukaan: kamera turun dari ketinggian ke tampilan awal */
      intro: () => {
        const c = CONFIG.intro
        home.current = homePose()
        if (!reducedMotion()) {
          applyPose({ ...home.current, dist: home.current.dist * c.distanceFactor, polar: rad(c.polarDeg), az: rad(c.azimuthDeg) })
        }
        // cabang sudah dipilih sebelum peta siap (mis. lewat "Cari cabang terdekat"): langsung turun ke cabang itu
        const b = !CONFIG.fixedCamera && branchById(store.get().selectedId)
        if (b) flyTo(branchPose(b))
        else flyTo(home.current, { duration: c.duration, ease: 'power3.inOut' })
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [size.width, size.height, controls],
  )

  useEffect(() => {
    live.director = api
    return () => {
      if (live.director === api) live.director = null
    }
  }, [api])

  // ---------------------------------------------------------------- OrbitControls + masukan pengguna
  useEffect(() => {
    const el = gl.domElement
    const stage = el.closest('.stage') ?? el.parentElement
    const cfg = CONFIG.controls
    const locked = CONFIG.fixedCamera
    controls.connect(el)
    Object.assign(controls, {
      enableDamping: true,
      dampingFactor: cfg.damping,
      screenSpacePanning: false, // geser sepanjang permukaan bumi
      enablePan: !locked,
      enableRotate: !locked || CONFIG.allowRotate,
      enableZoom: false, // roda ditangani di bawah (halus, dengan jangkar kursor); dinyalakan hanya untuk cubit dua jari
      panSpeed: cfg.panSpeed,
      rotateSpeed: cfg.rotateSpeed,
      minDistance: CONFIG.camera.minDistanceKm,
      minPolarAngle: rad(locked ? 12 : CONFIG.camera.minPolarDeg),
      maxPolarAngle: rad(locked ? 62 : CONFIG.camera.maxPolarDeg),
      mouseButtons: locked
        ? { LEFT: MOUSE.ROTATE, MIDDLE: null, RIGHT: null }
        : { LEFT: MOUSE.PAN, MIDDLE: MOUSE.ROTATE, RIGHT: MOUSE.ROTATE },
      touches: locked ? { ONE: TOUCH.ROTATE, TWO: null } : { ONE: TOUCH.PAN, TWO: TOUCH.DOLLY_PAN },
    })
    const grab = (e) => {
      controls.enableZoom = !locked && e.pointerType === 'touch'
      if (e.target !== el) return
      if (stopFlight()) release()
      stopScene(wheel.current.tween)
      touch(0.6)
    }
    const begin = () => {
      stage.classList.add('is-grabbing')
      if (!locked && store.get().focusIsland) store.set({ focusIsland: null })
    }
    const end = () => stage.classList.remove('is-grabbing')
    const change = () => touch(0.5)
    const onWheel = (e) => {
      controls.enableZoom = false
      if (locked || !el.parentElement.contains(e.target)) return
      const ctrl = e.ctrlKey || e.metaKey // cubit di trackpad juga tiba sebagai ctrl + roda
      const mode = cfg.wheel
      if (!ctrl && (mode === 'ctrl' || (mode === 'auto' && pageScrolls()))) {
        stage.dispatchEvent(new CustomEvent('peta:petunjuk-zoom')) // biarkan halaman menggulir, tampilkan petunjuk
        return
      }
      e.preventDefault()
      e.stopPropagation()
      const px = e.deltaY * (e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? 120 : 1)
      const pinch = e.ctrlKey && Math.abs(px) < 40 && e.deltaMode === 0
      zoomBy(Math.exp(clamp(px, -260, 260) * (pinch ? 0.012 : 0.0022)), e.clientX, e.clientY)
    }
    const onKey = (e) => {
      if (locked || e.ctrlKey || e.metaKey || e.altKey || e.target !== el) return
      const step = 120
      const act = {
        '+': api.zoomIn, '=': api.zoomIn, '-': api.zoomOut, _: api.zoomOut, 0: api.home, Home: api.home,
        ArrowLeft: () => api.nudge(-step, 0), ArrowRight: () => api.nudge(step, 0), ArrowUp: () => api.nudge(0, -step), ArrowDown: () => api.nudge(0, step),
      }[e.key]
      if (!act) return
      e.preventDefault()
      act()
    }
    el.addEventListener('pointerdown', grab, { capture: true })
    el.addEventListener('keydown', onKey)
    stage.addEventListener('wheel', onWheel, { passive: false, capture: true })
    controls.addEventListener('start', begin)
    controls.addEventListener('end', end)
    controls.addEventListener('change', change)
    return () => {
      el.removeEventListener('pointerdown', grab, { capture: true })
      el.removeEventListener('keydown', onKey)
      stage.removeEventListener('wheel', onWheel, { capture: true })
      controls.removeEventListener('start', begin)
      controls.removeEventListener('end', end)
      controls.removeEventListener('change', change)
      controls.disconnect()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [controls, gl, api])

  useEffect(
    () => () => {
      stopFlight()
      stopScene(wheel.current.tween)
      controls.dispose()
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [controls],
  )

  // ukuran wadah berubah: selama masih di tampilan awal, bingkai ulang seluruh Indonesia
  useEffect(() => {
    home.current = homePose()
    controls.maxDistance = home.current.dist * CONFIG.camera.zoomOutFactor
    const s = store.get()
    if (!s.entered || (!s.away && !s.selectedId && !s.focusIsland)) {
      if (stopFlight()) release()
      applyPose(home.current)
    }
    touch(0.5)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size.width, size.height])

  // desktop: opening / closing the branch list glides the view to make room (or take it back);
  // kamera tetap yang sempat digeser ke cabang kembali ke tampilan awal saat pilihan dihapus
  useEffect(() => {
    let prev = store.get().indexOpen
    let prevSel = store.get().selectedId
    return store.sub(() => {
      const s = store.get()
      if (s.selectedId !== prevSel) {
        prevSel = s.selectedId
        if (!s.selectedId && panned.current && !s.focusIsland && !flight.current) goHome({ duration: 1.5 })
      }
      if (s.indexOpen === prev) return
      prev = s.indexOpen
      if (!isWideLayout() || !s.entered) return
      if (s.selectedId && !CONFIG.fixedCamera) flyTo(branchPose(branchById(s.selectedId)), { duration: 1.1 })
      else if (s.focusIsland) api.focusIsland(s.world.islands.groups.find((g) => g.id === s.focusIsland.id))
      else if (s.away) flyTo(shiftPose(readPose(), ((s.indexOpen ? 1 : -1) * listSpace()) / 2, 0), { duration: 1.1 })
      else goHome({ duration: 1.3 })
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size.width, size.height, controls])

  // ---------------------------------------------------------------- tiap frame, sebelum modul lain
  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    const cfg = CONFIG.camera
    sweepScene()
    const t = controls.target
    if (!flight.current) {
      controls.update(dt)
      if (!CONFIG.fixedCamera) {
        // jangan sampai peta tergeser keluar layar; makin jauh kamera, makin sempit ruang gesernya
        const h = home.current ?? homePose()
        const f = smooth(0.35, 1, camera.position.distanceTo(t) / h.dist)
        const [w, s, e, n] = cfg.panBounds
        const a = lonLatToWorld(w, n, 0, v.a)
        const x0 = lerp(a.x, h.x - 700, f)
        const z0 = lerp(a.z, h.z - 450, f)
        const b = lonLatToWorld(e, s, 0, v.a)
        const x1 = lerp(b.x, h.x + 700, f)
        const z1 = lerp(b.z, h.z + 450, f)
        v.o.set(clamp(t.x, x0, x1) - t.x, -t.y, clamp(t.z, z0, z1) - t.z)
        if (v.o.lengthSq() > 1e-9) {
          t.add(v.o)
          camera.position.add(v.o)
        }
      }
    }
    // ------------- shared view parameters
    const p = readPose()
    live.target.copy(t)
    live.camDistance = p.dist
    live.camAltitude = camera.position.y
    live.kmPerPx = (2 * p.dist * halfFov().v) / size.height
    surface.uKmPx.value = live.kmPerPx
    // near plane as far out as possible: keeps 24-bit depth precise from orbit down to drone height
    camera.near = clamp(Math.min(p.dist * 0.1, camera.position.y * 0.35), 0.03, 2500)
    camera.far = clamp(p.dist * 30 + 1500, 3000, 200000)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    // dynamic relief exaggeration: besar dari jauh, mendekati aslinya dari dekat; tumbuh dari nol saat peta dibuka
    const de = CONFIG.dynamicExaggeration
    const k = de.enabled ? lerp(de.min, de.max, smooth(Math.log(de.nearKm), Math.log(de.farKm), Math.log(p.dist))) : 1
    live.k = Math.max(0.001, k * live.reveal.relief)
    if (rootRef.current) rootRef.current.scale.y = live.k
    surface.uSlope.value = (store.get().world?.vertical_exaggeration ?? 1.75) * live.k * CONFIG.light.reliefShading
    // kompas
    const heading = Math.round(MathUtils.radToDeg(p.az) * 10) / 10
    if (heading !== last.current.heading) {
      last.current.heading = heading
      live.heading = -heading
      live.compass?.style.setProperty('transform', `rotate(${heading}deg)`)
    }
    // bergerak? gambar tiap frame; diam? PetaApp melambat sendiri
    if (last.current.p.distanceToSquared(camera.position) > 1e-6 * p.dist || last.current.q.distanceToSquared(t) > 1e-6 * p.dist) {
      last.current.p.copy(camera.position)
      last.current.q.copy(t)
      touch(0.25)
    }
    // tombol "Seluruh Indonesia"
    if (!flight.current && store.get().entered && home.current) {
      const h = home.current
      const away =
        Math.abs(p.dist / h.dist - 1) > 0.06 || Math.hypot(p.x - h.x, p.z - h.z) > h.dist * 0.05 ||
        Math.abs(shortestAngle(0, p.az)) > 0.06 || Math.abs(p.polar - h.polar) > 0.08
      if (away !== store.get().away) store.set({ away })
    }
  }, -2)

  return null
}
