import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useProgress } from '@react-three/drei'
import { CONFIG } from '../config'
import { islandAt } from '../lib/islands'
import { groupByArea, titleCase } from '../lib/branches'
import { distanceText, haversineKm } from '../lib/nearest'
import { gsap, reducedMotion } from '../lib/motion'
import { live, store, useStore } from '../lib/store'

const Icon = ({ children, size = 16 }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
)
const PinIcon = () => (
  <Icon>
    <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z" />
    <circle cx="12" cy="10" r="2.4" />
  </Icon>
)

export function Masthead() {
  const branches = useStore((s) => s.branches)
  const entered = useStore((s) => s.entered)
  const areas = new Set(branches.map((b) => b.area)).size
  const count = useRef(null)
  // angka berhitung naik bersamaan dengan pin yang bermunculan
  useEffect(() => {
    const el = count.current
    if (!el || !entered || !branches.length || reducedMotion()) return
    const n = { v: 0 }
    const t = gsap.to(n, {
      v: branches.length, duration: CONFIG.intro.pinSpread + 0.5, delay: CONFIG.intro.duration * 0.42, ease: 'power1.out',
      onStart: () => (el.textContent = '0'), onUpdate: () => (el.textContent = Math.round(n.v)),
    })
    return () => {
      t.kill()
      el.textContent = branches.length
    }
  }, [entered, branches])
  return (
    <header className="mast">
      <div className="eyebrow">Jaringan cabang Terbaix</div>
      <h1>Indonesia</h1>
      <div className="rule" />
      <div className="mono">
        {branches.length ? (
          <>
            <span ref={count}>{branches.length}</span> cabang · {areas} area
          </>
        ) : (
          'memuat cabang…'
        )}
      </div>
      <div className="mast__hint">Ketuk pin atau nama cabang untuk melihat detailnya.</div>
    </header>
  )
}

/** kartu kiri bawah: cabang terpilih, atau pulau yang sedang diperbesar */
export function BranchPanel() {
  const selectedId = useStore((s) => s.selectedId)
  const branches = useStore((s) => s.branches)
  const focusIsland = useStore((s) => s.focusIsland)
  const listOpen = useStore((s) => s.indexOpen)
  const branch = branches.find((b) => b.id === selectedId)
  const want = branch ? { key: branch.id, branch } : focusIsland ? { key: `pulau-${focusIsland.id}`, island: focusIsland } : null
  const [shown, setShown] = useState(null) // isi yang terlihat; diganti setelah isi lama selesai keluar
  const box = useRef(null)
  const height = useRef(0)
  const latest = useRef(want)
  latest.current = want

  // keluar
  useEffect(() => {
    if (!shown) {
      if (want) setShown(want)
      return
    }
    if (want?.key === shown.key) return
    const el = box.current
    const calm = reducedMotion()
    height.current = want ? el.offsetHeight : 0
    const tl = gsap.timeline({ onComplete: () => setShown(latest.current) })
    if (want) tl.to(el.querySelectorAll('.panel__in > *'), { autoAlpha: 0, x: -14, duration: calm ? 0 : 0.2, stagger: calm ? 0 : 0.015, ease: 'power2.in' })
    else tl.to(el, { autoAlpha: 0, y: 18, duration: calm ? 0 : 0.3, ease: 'power2.in' })
    return () => tl.kill()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [want?.key, shown])

  // masuk: kartu naik perlahan saat pertama dibuka; saat berganti cabang hanya isinya yang bergeser dan tingginya menyesuaikan
  useLayoutEffect(() => {
    if (!shown || reducedMotion()) return
    const el = box.current
    const first = !height.current
    const from = height.current
    height.current = 0
    const tl = gsap.timeline({ defaults: { ease: 'power3.out' } })
    if (first) tl.fromTo(el, { autoAlpha: 0, y: 34, scale: 0.985 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.65 }, 0.12)
    else tl.fromTo(el, { height: from, autoAlpha: 1, y: 0 }, { height: el.offsetHeight, duration: 0.45, clearProps: 'height' }, 0)
    tl.from(el.querySelectorAll('.panel__in > *'), { autoAlpha: 0, x: first ? 0 : 20, y: first ? 16 : 0, duration: 0.5, stagger: 0.05, clearProps: 'all' }, first ? 0.22 : 0.04)
    return () => tl.kill()
  }, [shown])

  if (!shown) return null
  return (
    <section className={`panel ${shown.island ? 'panel--pulau' : ''} ${listOpen ? 'panel--under' : ''}`} ref={box} aria-live="polite" aria-label="Keterangan cabang">
      {shown.branch ? <BranchInfo key={shown.key} b={shown.branch} branches={branches} /> : <IslandInfo key={shown.key} g={shown.island} branches={branches} />}
    </section>
  )
}

function BranchInfo({ b, branches }) {
  const userLoc = useStore((s) => s.userLoc)
  const order = useMemo(() => groupByArea(branches).flatMap(([, list]) => list), [branches])
  const near = useMemo(
    () => branches.filter((o) => o.id !== b.id).map((o) => ({ o, km: haversineKm(b, o) })).sort((p, q) => p.km - q.km).slice(0, 3),
    [b, branches],
  )
  const i = order.findIndex((o) => o.id === b.id)
  const step = (n) => live.director?.flyToBranch(order[(i + n + order.length) % order.length].id)
  const island = islandAt(b.lon, b.lat)?.name
  return (
    <div className="panel__in">
      <div className="panel__head">
        <span className="eyebrow">{titleCase(b.area)}</span>
        <button className="panel__x" aria-label="Tutup keterangan cabang" onClick={() => store.set({ selectedId: null })}>
          <Icon size={14}>
            <path d="M6 6l12 12M18 6L6 18" />
          </Icon>
        </button>
      </div>
      <h2>{b.name}</h2>
      <dl className="panel__data">
        <dt>Koordinat</dt>
        <dd className="mono">
          {b.lat}, {b.lon}
        </dd>
        {island && (
          <>
            <dt>Gugus pulau</dt>
            <dd>{island}</dd>
          </>
        )}
        {userLoc && (
          <>
            <dt>Dari lokasi Anda</dt>
            <dd>{distanceText(haversineKm(userLoc, b))}</dd>
          </>
        )}
      </dl>
      <div className="panel__near">
        <span>Cabang terdekat</span>
        {near.map(({ o, km }) => (
          <button key={o.id} onClick={() => live.director?.flyToBranch(o.id)}>
            <b>{o.name}</b>
            <small>{km < 0.05 ? 'titik yang sama' : distanceText(km)}</small>
          </button>
        ))}
      </div>
      <div className="panel__nav">
        <button aria-label="Cabang sebelumnya" onClick={() => step(-1)}>
          <Icon>
            <path d="M15 5l-7 7 7 7" />
          </Icon>
        </button>
        <span className="mono">
          {i + 1} dari {order.length}
        </span>
        <button aria-label="Cabang berikutnya" onClick={() => step(1)}>
          <Icon>
            <path d="M9 5l7 7-7 7" />
          </Icon>
        </button>
      </div>
    </div>
  )
}

function IslandInfo({ g, branches }) {
  const n = branches.filter((b) => islandAt(b.lon, b.lat)?.id === g.id).length
  return (
    <div className="panel__in">
      <div className="panel__head">
        <span className="eyebrow">Pulau</span>
      </div>
      <h2>{g.name}</h2>
      <div className="mono panel__count">{n ? `${n} cabang` : 'Belum ada cabang di sini'}</div>
    </div>
  )
}

export function Controls() {
  const indexOpen = useStore((s) => s.indexOpen)
  const focusIsland = useStore((s) => s.focusIsland)
  const away = useStore((s) => s.away)
  const locating = useStore((s) => s.locating)
  const back = CONFIG.fixedCamera ? !!focusIsland : away || !!focusIsland
  const reset = useRef(null)
  const tools = useRef(null)
  const moved = useRef(false)
  const compass = useRef(null)

  // "Seluruh Indonesia" melebar masuk di antara tombol lain, jadi tetangganya bergeser halus
  useLayoutEffect(() => {
    const el = reset.current
    const t = { duration: reducedMotion() ? 0 : 0.42, ease: 'power3.out', overwrite: true }
    if (back) gsap.to(el, { ...t, autoAlpha: 1, width: 'auto', marginRight: 0 })
    else gsap.to(el, { ...t, autoAlpha: 0, width: 0, marginRight: -10 })
  }, [back])

  // daftar cabang terbuka di kanan: alat zoom menepi
  useLayoutEffect(() => {
    const el = tools.current
    if (!el || (!indexOpen && !moved.current)) return
    moved.current = true
    const list = el.parentElement.querySelector('.index')
    // ponsel: daftar menutupi peta, jadi alatnya disembunyikan; layar lebar: alatnya bergeser ke kiri daftar
    const place = (t) => {
      const wide = el.parentElement.clientWidth > 900 // sama dengan @container di peta.css
      gsap.to(el, { x: indexOpen && wide ? -(list?.offsetWidth ?? 310) - 26 : 0, autoAlpha: indexOpen && !wide ? 0 : 1, duration: reducedMotion() ? 0 : t, ease: 'power3.out', overwrite: 'auto' })
    }
    place(0.5)
    const onResize = () => indexOpen && place(0)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [indexOpen])

  useEffect(() => {
    live.compass = compass.current
    return () => {
      live.compass = null
    }
  }, [])

  return (
    <>
      <nav className="controls" aria-label="Kontrol peta">
        <button ref={reset} className="controls__reset" aria-label="Seluruh Indonesia" tabIndex={back ? 0 : -1} onClick={() => live.director?.home()}>
          <span>
            <Icon>
              <path d="M4 12a8 8 0 1 0 2.6-5.9M4 4v4.5h4.5" />
            </Icon>
            <em>Seluruh Indonesia</em>
          </span>
        </button>
        <button className="controls__near" onClick={() => live.locate?.()} disabled={locating} aria-busy={locating}>
          <span className={`controls__pin ${locating ? 'is-busy' : ''}`}>
            <PinIcon />
          </span>
          {locating ? 'Mencari lokasi…' : 'Cabang terdekat'}
        </button>
        <button onClick={() => store.set({ indexOpen: !indexOpen })} aria-expanded={indexOpen}>
          {indexOpen ? 'Tutup daftar' : 'Daftar cabang'}
        </button>
      </nav>
      {(!CONFIG.fixedCamera || CONFIG.allowRotate) && (
        <div className="tools" ref={tools} role="group" aria-label="Zoom dan arah peta">
          {!CONFIG.fixedCamera && (
            <div className="tools__zoom">
              <button aria-label="Perbesar" onClick={() => live.director?.zoomIn()}>
                <Icon size={18}>
                  <path d="M12 5v14M5 12h14" />
                </Icon>
              </button>
              <button aria-label="Perkecil" onClick={() => live.director?.zoomOut()}>
                <Icon size={18}>
                  <path d="M5 12h14" />
                </Icon>
              </button>
            </div>
          )}
          <button className="tools__north" aria-label="Hadapkan peta ke utara" title="Hadap utara" onClick={() => live.director?.resetNorth()}>
            <svg ref={compass} viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              <path d="M12 2.5l4 9.5H8z" fill="var(--amber)" />
              <path d="M12 21.5l-4-9.5h8z" fill="rgba(238,241,255,0.5)" />
            </svg>
          </button>
        </div>
      )}
    </>
  )
}

/** petunjuk singkat saat roda mouse dipakai menggulir halaman di atas peta */
export function ZoomHint() {
  const ref = useRef(null)
  const key = /mac|iphone|ipad/i.test(navigator.userAgentData?.platform ?? navigator.platform ?? '') ? '⌘' : 'Ctrl'
  useEffect(() => {
    const el = ref.current
    const stage = el.parentElement
    const tl = gsap.timeline({ paused: true }).fromTo(el, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.2 }).to(el, { autoAlpha: 0, duration: 0.4 }, '+=1.1')
    const show = () => (tl.time() > 0.2 && tl.time() < 1.3 ? tl.time(0.2) : tl.isActive() || tl.restart())
    stage.addEventListener('peta:petunjuk-zoom', show)
    return () => {
      stage.removeEventListener('peta:petunjuk-zoom', show)
      tl.kill()
    }
  }, [])
  return (
    <div className="zoomhint" ref={ref} aria-hidden="true">
      <span>
        Tahan <kbd>{key}</kbd> sambil menggulir untuk memperbesar peta
      </span>
    </div>
  )
}

/** sumber data (world.json -> credits). Lisensi garis pantai mewajibkan "© OpenStreetMap" tetap terlihat dan bertaut */
export function Credit() {
  const credits = useStore((s) => s.world?.credits)
  if (!credits) return null
  const [before, after] = credits.split('© OpenStreetMap')
  return (
    <p className="credit">
      {before}
      {after !== undefined && (
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
          © OpenStreetMap
        </a>
      )}
      {after}
    </p>
  )
}

export function Notice() {
  const error = useStore((s) => s.error)
  const skipped = useStore((s) => s.skipped)
  if (!error && !skipped?.length) return null
  return (
    <div className="notice mono" role="alert">
      {error || `Baris Excel dilewati (koordinat tidak valid): ${skipped.join(', ')}`}
    </div>
  )
}

export function Loader() {
  const { progress } = useProgress()
  const ready = useStore((s) => s.ready)
  const error = useStore((s) => s.error)
  const bar = useRef(null)
  const num = useRef(null)
  const shown = useRef({ v: 0 })
  // jumlah berkas baru diketahui bertahap; angka hanya boleh naik, dan bergerak halus
  useEffect(() => {
    const v = ready ? 100 : Math.max(shown.current.v, Math.min(96, progress))
    const t = gsap.to(shown.current, {
      v, duration: 0.6, ease: 'power1.out',
      onUpdate: () => {
        if (!bar.current) return
        bar.current.style.transform = `scaleX(${shown.current.v / 100})`
        num.current.textContent = `${Math.round(shown.current.v)}%`
      },
    })
    return () => t.kill()
  }, [progress, ready])
  return (
    <div className="loader" role="status">
      <div className="loader__title">Indonesia</div>
      {error && !ready ? (
        <>
          <div className="mono">{error}</div>
          <button onClick={() => window.location.reload()}>Coba lagi</button>
        </>
      ) : (
        <>
          <div className="loader__bar">
            <span ref={bar} />
          </div>
          <div className="mono">
            memuat peta 3D <span ref={num}>0%</span>
          </div>
        </>
      )}
    </div>
  )
}
