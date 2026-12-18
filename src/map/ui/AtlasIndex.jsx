import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { groupByArea, titleCase } from '../lib/branches'
import { gsap, reducedMotion } from '../lib/motion'
import { live, store, useStore } from '../lib/store'

/** Atlas-style gazetteer: branch names grouped by area. */
export function AtlasIndex() {
  const open = useStore((s) => s.indexOpen)
  const branches = useStore((s) => s.branches)
  const selectedId = useStore((s) => s.selectedId)
  const hoveredId = useStore((s) => s.hoveredId)
  const [q, setQ] = useState('')
  const box = useRef(null)
  const bodyRef = useRef(null)

  // buka / tutup: panel bergeser masuk, kelompok area menyusul berurutan. autoAlpha juga mengeluarkannya dari urutan Tab saat tertutup
  const was = useRef(null)
  useLayoutEffect(() => {
    const el = box.current
    const first = was.current === null
    was.current = open
    if (first || reducedMotion()) {
      gsap.set(el, { autoAlpha: open ? 1 : 0, x: 0 })
      return
    }
    const tl = gsap.timeline({ defaults: { overwrite: 'auto' } })
    if (open) {
      tl.fromTo(el, { autoAlpha: 0, x: 28 }, { autoAlpha: 1, x: 0, duration: 0.5, ease: 'power3.out' })
      tl.from([...el.querySelectorAll('section')].slice(0, 8), { autoAlpha: 0, y: 18, duration: 0.45, stagger: 0.045, ease: 'power3.out', clearProps: 'all' }, 0.12)
    } else tl.to(el, { autoAlpha: 0, x: 28, duration: 0.28, ease: 'power2.in' })
    return () => tl.progress(1).kill()
  }, [open])

  // cabang dipilih dari pin / "Cabang terdekat": gulir daftar (bukan halaman) ke nama cabang itu
  useEffect(() => {
    const body = bodyRef.current
    const el = body && open && selectedId ? body.querySelector(`[data-id="${selectedId}"]`) : null
    if (!el) return
    const top = el.getBoundingClientRect().top - body.getBoundingClientRect().top + body.scrollTop
    if (top < body.scrollTop + 24 || top > body.scrollTop + body.clientHeight - 48) {
      gsap.to(body, { scrollTop: Math.max(0, top - body.clientHeight / 3), duration: reducedMotion() ? 0 : 0.7, ease: 'power3.inOut', overwrite: true })
    }
  }, [selectedId, open])
  const groups = useMemo(() => groupByArea(branches), [branches])
  const needle = q.trim().toLowerCase()

  return (
    <aside ref={box} className={`index ${open ? '' : 'index--closed'}`} aria-label="Nama cabang">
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
                  onClick={() => live.director?.flyToBranch(b.id)} // phones: the director also closes this list to reveal the map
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
