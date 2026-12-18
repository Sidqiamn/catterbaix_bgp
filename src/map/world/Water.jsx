import { useEffect, useMemo } from 'react'
import { useFrame, useLoader } from '@react-three/fiber'
import { RepeatWrapping, TextureLoader } from 'three'
import { CONFIG } from '../config'
import { store } from '../lib/store'
import { reducedMotion } from '../lib/motion'
import { createSeaMaterial, surface } from './surface'

/** Laut: satu bidang besar di muka laut (y = 0). Warna, relief dasar laut, dan pantainya dihitung di createSeaMaterial. */
export function Water() {
  const ripple = useLoader(TextureLoader, `${CONFIG.root}textures/water_normal.png`)
  const material = useMemo(() => {
    ripple.wrapS = ripple.wrapT = RepeatWrapping
    ripple.anisotropy = 4
    ripple.needsUpdate = true
    return createSeaMaterial(ripple)
  }, [ripple])

  useEffect(() => {
    store.set({ seaReady: true })
    return () => material.dispose()
  }, [material])

  useFrame((_, dt) => {
    if (!reducedMotion()) surface.uTime.value += Math.min(dt, 0.1)
  })

  return (
    <mesh rotation-x={-Math.PI / 2} receiveShadow renderOrder={-1} material={material} userData={{ treatAsOpaque: true }}>
      <planeGeometry args={[60000, 60000]} />
    </mesh>
  )
}
