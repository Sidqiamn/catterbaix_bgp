import { useEffect, useMemo, useRef, useState } from 'react'
import { groupByArea, titleCase } from '../lib/branches'
import { live, store, useStore } from '../lib/store'

/** Atlas-style gazetteer: branch names grouped by area. */
export function AtlasIndex() {
  const open = useStore((s) => s.indexOpen)
  const branches = useStore((s) => s.branches)
  const selectedId = useStore((s) => s.selectedId)
  const hoveredId = useStore((s) => s.hoveredId)
  const [q, setQ] = useState('')
  const bodyRef = useRef(null)
  // cabang dipilih dari pin / "Cabang terdekat": gulir daftar (bukan halaman) ke nama cabang itu
  useEffect(() => {
    const body = bodyRef.current
    const el = body && selectedId ? body.querySelector(`[data-id="${selectedId}"]`) : null
    if (!el) return
    const top = el.getBoundingClientRect().top - body.getBoundingClientRect().top + body.scrollTop
    if (top < body.scrollTop + 24 || top > body.scrollTop + body.clientHeight - 48) {
      body.scrollTo({ top: Math.max(0, top - body.clientHeight / 3), behavior: 'smooth' })
    }
  }, [selectedId, open])
  const groups = useMemo(() => groupByArea(branches), [branches])
  const needle = q.trim().toLowerCase()

  return (
    <aside className={`index ${open ? '' : 'index--closed'}`} aria-label="Nama cabang">
      <div className="index__head">
        <span className="eyebrow">Daftar cabang</span>
        <input className="index__search mono" placeholder="cari cabang…" aria-label="Cari cabang" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="index__body" ref={bodyRef} data-lenis-prevent>
        {groups.map(([area, list]) => {
          const items = list.filter((b) => !needle || b.name.toLowerCase().includes(needle) || area.toLowerCase().includes(needle))
          if (!items.length) return null
          return (
            <section key={area}>
              <h3 className="eyebrow">
                <span>{titleCase(area)}</span>
                <span className="mono">{items.length}</span>
              </h3>
              {items.map((b) => (
                <button
                  key={b.id}
                  data-id={b.id}
                  aria-current={selectedId === b.id ? 'true' : undefined}
                  className={`idx ${selectedId === b.id ? 'idx--sel' : ''} ${hoveredId === b.id ? 'idx--hover' : ''}`}
                  onMouseEnter={() => store.set({ hoveredId: b.id })}
                  onMouseLeave={() => store.set({ hoveredId: null })}
                  onClick={() => {
                    live.director?.flyToBranch(b.id)
                    if (window.innerWidth <= 900) store.set({ indexOpen: false }) // phones: reveal the map + caption
                  }}
                >
                  <span className="idx__name">{b.name}</span>
                </button>
              ))}
            </section>
          )
        })}
        {needle && !groups.some(([area, list]) => list.some((b) => b.name.toLowerCase().includes(needle) || area.toLowerCase().includes(needle))) && (
          <p className="index__empty">Tidak ada cabang yang cocok dengan “{q.trim()}”.</p>
        )}
      </div>
    </aside>
  )
}
