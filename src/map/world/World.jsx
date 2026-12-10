import { Suspense, useRef } from 'react'
import { Sky } from './Sky'
import { Water } from './Water'
import { Terrain } from './Terrain'
import { Markers } from './Markers'
import { Director } from './Director'
import { Effects } from './Effects'

export function World({ world, quality }) {
  const root = useRef()
  const dofRef = useRef()
  return (
    <>
      <Sky world={world} />
      <Suspense fallback={null}>
        <Water world={world} />
      </Suspense>
      <Terrain world={world} rootRef={root} />
      <Markers />
      <Director rootRef={root} dofRef={dofRef} />
      <Effects ref={dofRef} quality={quality} />
    </>
  )
}
