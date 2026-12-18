import { Suspense, useEffect, useRef, useState } from 'react'
import { useThree } from '@react-three/fiber'
import { store } from '../lib/store'
import { loadSurface } from './surface'
import { Sky } from './Sky'
import { Water } from './Water'
import { Terrain } from './Terrain'
import { Markers } from './Markers'
import { Director } from './Director'
import { Effects } from './Effects'

export function World({ world, quality }) {
  const root = useRef()
  const gl = useThree((s) => s.gl)
  const [surfaceReady, setSurfaceReady] = useState(false)

  // tekstur permukaan dipakai bersama oleh darat dan laut
  useEffect(() => {
    const stop = new AbortController()
    let release = null
    loadSurface(world, gl, store.get().quality, stop.signal)
      .then((free) => {
        if (stop.signal.aborted) return free()
        release = free
        setSurfaceReady(true)
      })
      .catch((e) => !stop.signal.aborted && store.set({ error: `Citra peta tidak bisa dimuat (${e.message}).` }))
    return () => {
      stop.abort()
      release?.()
    }
  }, [world, gl])

  return (
    <>
      <Director rootRef={root} />
      <Sky quality={quality} />
      {surfaceReady && (
        <Suspense fallback={null}>
          <Water />
        </Suspense>
      )}
      <Terrain world={world} rootRef={root} surfaceReady={surfaceReady} />
      <Markers />
      <Effects quality={quality} />
    </>
  )
}
