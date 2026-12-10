import { useEffect } from 'react'
import { Canvas } from '@react-three/fiber'
import { CONFIG, worldFile } from './config'
import { loadIslands } from './lib/islands'
import { setProjection } from './lib/geo'
import { loadExcel } from './lib/actions'
import { store, useStore } from './lib/store'
import { World } from './world/World'
import { Masthead, Caption, Controls, Loader, Notice } from './ui/Overlay'
import { AtlasIndex } from './ui/AtlasIndex'
import './peta.css'

// kualitas dari CONFIG.quality (?quality=high|low di alamat tetap bisa memaksa, untuk pengujian)
const forced = new URLSearchParams(window.location.search).get('quality')
store.set({ quality: forced === 'high' || forced === 'low' ? forced : CONFIG.quality, qualityForced: true })

let started = false
function loadWorld() {
  if (started) return
  started = true
  fetch(`${CONFIG.worldUrl}world.json`)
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
    .catch((e) => store.set({ error: `Peta tidak bisa dimuat (${e.message}).` }))
}

/**
 * Peta 3D cabang (Blender -> glTF), ditanam di halaman.
 * Mengisi wadahnya (position: relative + tinggi dari luar). `active` = terlihat di layar;
 * saat tidak terlihat render dihentikan agar halaman tetap ringan.
 */
export default function PetaApp({ active = true, onReady }) {
  const world = useStore((s) => s.world)
  const quality = useStore((s) => s.quality)

  useEffect(loadWorld, [])

  return (
    <div className="peta">
      <div className="stage">
        {world && (
          <Canvas
            flat
            frameloop={active ? 'always' : 'never'}
            dpr={quality === 'high' ? [1, 1.5] : 1}
            gl={{ antialias: false, powerPreference: 'high-performance', stencil: false }}
            camera={{ fov: CONFIG.camera.fov, near: 1, far: 30000, position: [0, 4000, 3000] }}
            aria-label="Peta 3D cabang Terbaix di Indonesia"
          >
            <World world={world} quality={quality} />
          </Canvas>
        )}
        <div className="vignette" />
        <Masthead />
        <Caption />
        <Controls />
        <Notice />
        <AtlasIndex />
        <Loader onDone={onReady} />
      </div>
    </div>
  )
}
