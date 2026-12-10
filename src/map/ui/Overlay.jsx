import { useEffect, useRef } from 'react'
import { useProgress } from '@react-three/drei'
import { CONFIG as SITE } from '../../config.js'
import { waTo } from '../../lib/calc.js'
import { islandAt } from '../lib/islands'
import { titleCase } from '../lib/branches'
import { distanceText, haversineKm } from '../lib/nearest'
import { live, store, useStore } from '../lib/store'

export function Masthead() {
  const branches = useStore((s) => s.branches)
  const areas = new Set(branches.map((b) => b.area)).size
  return (
    <header className="mast">
      <div className="eyebrow">Jaringan cabang Terbaix</div>
      <h1>Indonesia</h1>
      <div className="rule" />
      <div className="mono">
        {branches.length ? `${branches.length} cabang · ${areas} area` : 'memuat cabang…'}
      </div>
      <div className="mast__hint">Ketuk pin atau nama cabang untuk melihat detailnya.</div>
    </header>
  )
}

const PinIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z" />
    <circle cx="12" cy="10" r="2.4" />
  </svg>
)
const ChatIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20.5 11.6a8.4 8.4 0 0 1-12.3 7.4L3.5 20.5l1.6-4.5a8.4 8.4 0 1 1 15.4-4.4z" />
  </svg>
)

const askText = (b) =>
  `Halo Terbaix, saya ingin menanyakan ketersediaan cat Terbaix Hyper White di cabang ${b.name} (${titleCase(b.area)}).`

/** lower third: cabang terpilih, dengan jarak dari pengguna dan tombol tanya stok */
export function Caption() {
  const selectedId = useStore((s) => s.selectedId)
  const branches = useStore((s) => s.branches)
  const indexOpen = useStore((s) => s.indexOpen)
  const focusIsland = useStore((s) => s.focusIsland)
  const userLoc = useStore((s) => s.userLoc)
  const sel = branches.find((b) => b.id === selectedId)
  const islandCount = focusIsland ? branches.filter((b) => islandAt(b.lon, b.lat)?.id === focusIsland.id).length : 0
  const wa = sel ? waTo(SITE.tautan?.whatsapp || SITE.whatsapp, askText(sel)) : null
  return (
    <footer className={`caption ${sel || focusIsland ? 'caption--sel' : ''} ${indexOpen ? 'caption--under' : ''}`} aria-live="polite">
      {!sel && focusIsland ? (
        <>
          <div className="eyebrow">Pulau</div>
          <h2>{focusIsland.name}</h2>
          <div className="rule" />
          <div className="mono">{islandCount} cabang</div>
        </>
      ) : sel ? (
        <div className="caption__card" key={sel.id}>
          <div className="eyebrow">{titleCase(sel.area)}</div>
          <h2>{sel.name}</h2>
          <div className="rule" />
          <div className="mono caption__meta">
            <PinIcon />
            {userLoc ? `${distanceText(haversineKm(userLoc, sel))} dari lokasi Anda` : `${sel.lat.toFixed(4)}, ${sel.lon.toFixed(4)}`}
          </div>
          <div className="caption__acts">
            <a
              className="caption__ask"
              href={wa || '#'}
              target={wa ? '_blank' : undefined}
              rel="noopener noreferrer"
              onClick={(e) => {
                if (wa) return
                e.preventDefault()
                live.notify?.('Nomor WhatsApp toko belum tersedia.')
              }}
            >
              <ChatIcon />
              Tanya stok
            </a>
          </div>
        </div>
      ) : null}
    </footer>
  )
}

export function Controls() {
  const indexOpen = useStore((s) => s.indexOpen)
  const focusIsland = useStore((s) => s.focusIsland)
  const locating = useStore((s) => s.locating)
  return (
    <nav className="controls" aria-label="Kontrol peta">
      {focusIsland && (
        <button className="controls__reset" onClick={() => live.director?.home()}>
          ↺ Seluruh Indonesia
        </button>
      )}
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
  )
}

export function Notice() {
  const error = useStore((s) => s.error)
  const skipped = useStore((s) => s.skipped)
  if (!error && !skipped?.length) return null
  return (
    <div className="notice mono">
      {error || `Baris Excel dilewati (koordinat tidak valid): ${skipped.join(', ')}`}
    </div>
  )
}

export function Loader({ onDone }) {
  const { progress, active } = useProgress()
  const world = useStore((s) => s.world)
  const done = world && !active && progress >= 100
  const ref = useRef()
  useEffect(() => {
    if (!done) return
    onDone?.()
    if (ref.current) {
      const t = setTimeout(() => ref.current && (ref.current.style.display = 'none'), 1200)
      return () => clearTimeout(t)
    }
  }, [done, onDone])
  return (
    <div ref={ref} className={`loader ${done ? 'loader--done' : ''}`} role="status">
      <div className="loader__title">Indonesia</div>
      <div className="loader__bar">
        <span style={{ width: `${Math.round(progress)}%` }} />
      </div>
      <div className="mono">memuat peta 3D — {Math.round(progress)}%</div>
    </div>
  )
}
