import { forwardRef } from 'react'
import { Bloom, DepthOfField, EffectComposer, N8AO, SMAA, ToneMapping } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { CONFIG } from '../config'

/**
 * Post-processing: subtle SSAO (N8AO, half resolution), very thin bloom (only HDR light pillars and
 * sun glints exceed the threshold), depth of field driven by the camera director, ACES Filmic tone
 * mapping (renderer itself runs with tone mapping off -> <Canvas flat>), output sRGB.
 */
export const Effects = forwardRef(function Effects({ quality }, dofRef) {
  const high = quality === 'high'
  return (
    <EffectComposer multisampling={0} enableNormalPass={false}>
      {high && CONFIG.effects.ssao ? (
        <N8AO halfRes quality="performance" aoRadius={0.06} distanceFalloff={0.6} intensity={1.4} screenSpaceRadius={false} color="#1b1410" />
      ) : (
        <></>
      )}
      {CONFIG.effects.bloom ? <Bloom mipmapBlur luminanceThreshold={1.25} luminanceSmoothing={0.25} intensity={0.3} radius={0.62} /> : <></>}
      {high && CONFIG.effects.dof ? <DepthOfField ref={dofRef} worldFocusDistance={10} worldFocusRange={6} bokehScale={0} resolutionScale={0.5} /> : <></>}
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <SMAA />
    </EffectComposer>
  )
})
