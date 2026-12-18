import { useEffect, useRef } from 'react'
import { Canvas } from '@react-three/fiber'
import { CONFIG, worldFile } from './config'
import { loadIslands } from './lib/islands'
import { setProjection } from './lib/geo'
import { loadExcel } from './lib/actions'
import { live, store, useStore } from './lib/store'
import { freezeScene, gsap, isBusy, pageMoving, reducedMotion, touch, watchScroll } from './lib/motion'
import { playIntro } from './lib/intro'
import { buttonMotion } from './lib/buttons'
import { World } from './world/World'
import { pageScrolls } from './world/Director'
import { Masthead, BranchPanel, Controls, Loader, Notice, ZoomHint, Credit } from './ui/Overlay'
import { AtlasIndex } from './ui/AtlasIndex'
import './peta.css'

// kualitas dari CONFIG.quality (?quality=high|low di alamat tetap bisa memaksa, untuk pengujian)
const forced = new URLSearchParams(window.location.search).get('quality')
const wanted = forced === 'high' || forced === 'low' ? forced : CONFIG.quality
/** ponsel, tablet, dan komputer kecil mulai dari mutu rendah; laptop/PC dari mutu tinggi lalu diturunkan bila berat */
const guess = () => (window.matchMedia('(pointer: coarse)').matches || (navigator.hardwareConcurrency ?? 8) <= 4 ? 'low' : 'high')
store.set({ quality: wanted === 'auto' ? guess() : wanted, qualityForced: wanted !== 'auto' })

/**
 * Kamera tetap (CONFIG.fixedCamera): roda mouse tidak dipakai, jadi pendengar roda dibuat pasif supaya guliran halaman di atas
 * peta tidak tersendat.
 */
function rodaPasif(elemen) {
  for (let el = elemen; el && !el.classList.contains('stage'); el = el.parentElement) {
    const asli = el.addEventListener
    el.addEventListener = function (jenis, fn, opsi) {
      return asli.call(this, jenis, fn, jenis === 'wheel' ? { ...opsi, passive: true } : opsi)
    }
  }
}

/** Three.js butuh WebGL 2; tanpa itu tampilkan pesan, bukan layar pemuat yang tidak pernah selesai */
function webglReady() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2')
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    return !!gl
  } catch {
    return false
  }
}

/** intro logo situs (src/preloader) masih menutupi layar, mis. saat dibuka lewat index.html#lokasi */
const siteIntro = () => document.documentElement.classList.contains('tb-loading')

let started = false
function loadWorld() {
  if (started) return
  if (!webglReady()) return store.set({ error: 'Peta 3D tidak bisa ditampilkan karena WebGL 2 tidak aktif di peramban ini.' })
  started = true
  fetch(`${CONFIG.worldUrl}world.json`, { cache: 'no-cache' }) // selalu cocok dengan kode yang sedang terpasang
    .then((r) => {
      if (!r.ok) throw new Error(r.status)
      return r.json()
    })
    .then((w) => {
      setProjection(w.projection)
      store.set({ world: w })
      loadIslands(w).then((g) => g && store.set({ islandsReady: true })).catch(() => {})
      // world.json boleh menunjuk file Excel lain (mis. di CDN); bawaan: public/peta/data/
      loadExcel(w.excel ? worldFile(w.excel) : CONFIG.excelUrl, 'cabang_lokasi_koordinat.xlsx')
    })
    .catch((e) => {
      started = false
      store.set({ error: `Peta tidak bisa dimuat (${e.message}).` })
    })
}

/**
 * Peta 3D cabang, ditanam di halaman. Mengisi wadahnya (position: relative + tinggi dari luar).
 * `active` = terlihat di layar; saat tidak terlihat render dihentikan agar halaman tetap ringan.
 */
export default function PetaApp({ active = true, onReady }) {
  const root = useRef(null)
  const three = useRef(null)
  const on = useRef(active)
  on.current = active
  const world = useStore((s) => s.world)
  const quality = useStore((s) => s.quality)
  const dprCap = useStore((s) => s.dprCap)
  const loaded = useStore((s) => s.baseReady && s.seaReady && (s.branches.length > 0 || !!s.error))
  const ready = useStore((s) => s.ready)

  useEffect(loadWorld, [])

  // ---------------------------------------------------------------- satu jam untuk GSAP, kamera, dan render
  useEffect(() => {
    let last = 0
    let slow = 0
    let seen = 0
    const tick = (time, deltaMs) => {
      const st = three.current
      if (!st) return
      // selama halaman digulir gambarnya dibekukan, supaya guliran tetap mulus di laptop tanpa kartu grafis khusus
      const stop = !on.current || pageMoving()
      freezeScene(stop)
      if (stop) return
      const s = store.get()
      if (!s.baseReady || !s.seaReady) return // belum ada yang bisa digambar
      if (s.ready && !s.entered && inView.current && !siteIntro()) intro.current = playIntro(root.current)
      const busy = isBusy()
      const idle = reducedMotion() ? 2 : CONFIG.idleFps[s.quality]
      if (!busy && time - last < 1 / idle - 0.004) return
      last = time
      st.advance(time)
      // mutu otomatis: hanya menilai frame yang beruntun; turunkan ketajaman dulu, baru efeknya
      if (!busy || !s.entered || s.qualityForced || deltaMs > 400) return
      seen++
      if (deltaMs > 30) slow++
      if (seen < 45) return
      if (slow > seen * 0.6) {
        const dpr = st.get().viewport.dpr
        if (dpr > 1.01) store.set({ dprCap: Math.max(1, dpr - 0.35) })
        else if (s.quality === 'high') store.set({ quality: 'low' })
        touch(1.5)
      }
      seen = slow = 0
    }
    const unwatch = watchScroll()
    gsap.ticker.add(tick)
    return () => {
      gsap.ticker.remove(tick)
      unwatch()
    }
  }, [])

  // ---------------------------------------------------------------- siap -> gambar sekali -> pembukaan
  useEffect(() => {
    if (!loaded || ready) return
    let alive = true
    const st = three.current?.get()
    const go = () => alive && store.set({ ready: true })
    // susun shader lebih dulu supaya frame pertama pembukaan tidak tersendat
    touch(1)
    ;(st?.gl.compileAsync ? st.gl.compileAsync(st.scene, st.camera) : Promise.resolve()).then(go, go)
    return () => {
      alive = false
    }
  }, [loaded, ready])

  // peta mulai tampil: halaman boleh memudarkan gambar latarnya
  const entered = useStore((s) => s.entered)
  useEffect(() => {
    if (entered) onReady?.()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entered])

  // peta di tengah halaman: pembukaan menunggu sampai cukup terlihat dan guliran berhenti (dimulai di tick), jadi tidak terlewat
  const inView = useRef(false)
  const intro = useRef(null)
  useEffect(() => {
    if (!('IntersectionObserver' in window)) {
      inView.current = true
      return
    }
    const io = new IntersectionObserver(([e]) => (inView.current = e.intersectionRatio >= 0.35 || e.intersectionRect.height > window.innerHeight * 0.55), {
      threshold: [0, 0.1, 0.2, 0.35, 0.5, 0.7],
    })
    io.observe(root.current)
    return () => io.disconnect()
  }, [])

  // dilepas dari halaman (pindah rute): hentikan animasi dan kembali ke keadaan awal untuk kunjungan berikutnya
  useEffect(
    () => () => {
      intro.current?.kill()
      live.reveal.relief = 1
      three.current = live.three = null
      store.set({ baseReady: false, seaReady: false, ready: false, entered: false, away: false, flying: false, selectedId: null, hoveredId: null, focusIsland: null })
    },
    [],
  )

  useEffect(() => buttonMotion(root.current), [])

  // satu layar penuh: usapan satu jari bebas ke segala arah; di dalam halaman: usapan vertikal tetap menggulir (peta.css)
  useEffect(() => {
    const set = () => root.current?.classList.toggle('peta--penuh', !CONFIG.fixedCamera && !pageScrolls())
    set()
    window.addEventListener('resize', set)
    return () => window.removeEventListener('resize', set)
  }, [ready])

  return (
    <div className="peta" ref={root} data-siap={ready || undefined}>
      <div className="stage">
        {world && (
          <Canvas
            className="kanvas"
            flat
            frameloop="never"
            dpr={[1, Math.min(dprCap, CONFIG.maxDpr[quality])]}
            gl={{ antialias: false, powerPreference: 'high-performance', stencil: false }}
            onCreated={(state) => {
              three.current = live.three = state
              const c = state.gl.domElement
              c.tabIndex = 0
              c.setAttribute('role', 'application')
              c.setAttribute('aria-label', 'Peta 3D cabang Terbaix di Indonesia. Tombol panah untuk menggeser, plus dan minus untuk zoom.')
              if (CONFIG.fixedCamera) rodaPasif(c)
              state.gl.debug.checkShaderErrors = import.meta.env.DEV // di situs jadi: jangan menahan halaman untuk memeriksa shader
            }}
            camera={{ fov: CONFIG.camera.fov, near: 1, far: 30000, position: [0, 4000, 3000] }}
          >
            <World world={world} quality={quality} />
          </Canvas>
        )}
        <div className="vignette" />
        <Masthead />
        <BranchPanel />
        <Controls />
        <Credit />
        <ZoomHint />
        <Notice />
        <AtlasIndex />
        <Loader />
      </div>
    </div>
  )
}
