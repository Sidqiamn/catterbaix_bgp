import { Bloom, EffectComposer, N8AO, SMAA, ToneMapping } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { CONFIG } from '../config'

// Pin dan tepi pantai memakai transparansi; tanpa ini N8AO menggambar adegan dua kali lagi untuk memisahkannya
const singlePass = (pass) => {
  if (pass?.configuration) pass.configuration.transparencyAware = false
}

/**
 * Post-processing: ambient occlusion layar (hanya mutu tinggi; radiusnya dalam piksel supaya cocok di semua zoom), bloom tipis untuk
 * kilau matahari di air, lalu tone mapping "neutral" yang menjaga warna palet tetap sama dengan kode hex-nya (lib/tone.js).
 * Keluaran sRGB; renderer sendiri berjalan tanpa tone mapping (<Canvas flat>).
 */
export function Effects({ quality }) {
  const high = quality === 'high'
  return (
    <EffectComposer multisampling={0} enableNormalPass={false}>
      {high && CONFIG.effects.ssao ? (
        <N8AO ref={singlePass} halfRes quality="performance" screenSpaceRadius aoRadius={26} distanceFalloff={0.35} intensity={1.6} color="#0a1c14" />
      ) : (
        <></>
      )}
      {high && CONFIG.effects.bloom ? <Bloom mipmapBlur luminanceThreshold={1.05} luminanceSmoothing={0.3} intensity={0.22} radius={0.6} /> : <></>}
      <ToneMapping mode={ToneMappingMode.NEUTRAL} />
      <SMAA />
    </EffectComposer>
  )
}
