import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import {
  Color, DataTexture, EquirectangularReflectionMapping, FloatType, FogExp2, LinearFilter, LinearSRGBColorSpace, Object3D, PCFShadowMap, RGBAFormat,
  Vector3,
} from 'three'
import { CONFIG } from '../config'
import { live } from '../lib/store'
import { displayColor } from '../lib/tone'

/** unit vector towards the sun in three.js axes (x east, y up, z south); azimuth clockwise from north */
export function sunDirection(azDeg, elDeg) {
  const az = (azDeg * Math.PI) / 180
  const el = (elDeg * Math.PI) / 180
  return new Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el))
}

// langit siang cerah: dipantulkan laut dan menerangi sisi yang membelakangi matahari
const SKY = { horizon: '#d6e7f3', haze: '#a6cbe8', zenith: '#3d7fc1', glow: '#fff0d2', below: '#12395c' }

const smooth = (a, b, x) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1)
  return t * t * (3 - 2 * t)
}

/** equirectangular float sky (cheap: 256 x 128, computed once) + cahaya yang diterima tanah datar darinya */
function makeSky(sunDir) {
  const W = 256
  const H = 128
  const data = new Float32Array(W * H * 4)
  const [cH, cM, cZ, cG, cB] = [SKY.horizon, SKY.haze, SKY.zenith, SKY.glow, SKY.below].map((h) => new Color(h))
  const c = new Color()
  const flat = [0, 0, 0]
  for (let y = 0; y < H; y++) {
    // three.js equirect: v = 0 at the bottom (-y), 1 at the top (+y)
    const lat = ((y + 0.5) / H - 0.5) * Math.PI
    const dy = Math.sin(lat)
    const r = Math.cos(lat)
    const t = smooth(-0.02, 0.7, dy)
    const solid = dy > 0 ? dy * r * (Math.PI / H) * ((2 * Math.PI) / W) : 0 // cos(theta) d(omega)
    for (let x = 0; x < W; x++) {
      const lon = ((x + 0.5) / W) * 2 * Math.PI
      const d = Math.max(0, Math.cos(lon - Math.PI) * r * sunDir.x + dy * sunDir.y + Math.sin(lon - Math.PI) * r * sunDir.z)
      if (dy < 0) c.copy(cH).lerp(cB, smooth(0, 0.12, -dy))
      else if (t < 0.25) c.copy(cH).lerp(cM, t / 0.25)
      else c.copy(cM).lerp(cZ, (t - 0.25) / 0.75)
      const g = dy > 0 ? Math.min(1, d ** 12) * 0.9 : 0
      const i = (y * W + x) * 4
      data[i] = c.r + cG.r * g
      data[i + 1] = c.g + cG.g * g
      data[i + 2] = c.b + cG.b * g
      data[i + 3] = 1
      for (let k = 0; k < 3; k++) flat[k] += data[i + k] * solid
    }
  }
  const tex = new DataTexture(data, W, H, RGBAFormat, FloatType)
  tex.mapping = EquirectangularReflectionMapping
  tex.colorSpace = LinearSRGBColorSpace
  tex.magFilter = tex.minFilter = LinearFilter
  tex.needsUpdate = true
  return { tex, flat }
}

/**
 * Cahaya siang dari barat laut. Disetel supaya tanah datar menerima cahaya tepat 1 (putih netral): warna citra satelit dan palet
 * laut tampil apa adanya, sedangkan lereng menjadi lebih terang atau gelap. Langit menyumbang (1 - sunShare), matahari sisanya,
 * termasuk imbangan warnanya (langit kebiruan -> matahari kekuningan).
 */
export function Sky({ quality }) {
  const { scene, gl } = useThree()
  const light = useRef()
  const cfg = CONFIG.light
  const shadows = cfg.shadows && quality === 'high'

  const { sky, dir, env, sun } = useMemo(() => {
    const dir = sunDirection(cfg.azimuthDeg, cfg.elevationDeg)
    const { tex, flat } = makeSky(dir)
    const lum = flat[0] * 0.2126 + flat[1] * 0.7152 + flat[2] * 0.0722
    const env = ((1 - cfg.sunShare) * Math.PI) / lum
    const sun = flat.map((v) => Math.max(0, Math.PI - v * env) / dir.y)
    return { sky: tex, dir, env, sun }
  }, [cfg])
  const target = useMemo(() => new Object3D(), [])
  const axes = useMemo(() => {
    // sumbu layar cahaya, untuk mengunci peta bayangan ke kisi teksel (bayangan tidak bergetar saat kamera bergeser)
    const right = new Vector3(0, 1, 0).cross(dir).normalize()
    return { right, up: new Vector3().crossVectors(dir, right), c: new Vector3() }
  }, [dir])

  useEffect(() => {
    const haze = displayColor(CONFIG.haze.color)
    scene.background = haze // ujung kabut menyatu dengan latar, jadi tepi dunia tidak pernah terlihat
    scene.environment = sky
    scene.environmentIntensity = env
    scene.fog = new FogExp2(haze, 0.0002)
    return () => {
      scene.background = scene.environment = scene.fog = null
      sky.dispose()
    }
  }, [scene, sky, env])

  useEffect(() => {
    gl.shadowMap.enabled = shadows
    gl.shadowMap.type = PCFShadowMap
    gl.shadowMap.autoUpdate = false // hanya digambar ulang saat kamera atau relief berubah
    gl.shadowMap.needsUpdate = shadows
  }, [gl, shadows])

  const last = useRef('')
  useFrame(() => {
    // kabut tipis kebiruan: selalu sebanding dengan jarak pandang, jadi pusat peta tetap jernih di semua zoom
    if (scene.fog) scene.fog.density = CONFIG.haze.amount / live.camDistance
    const l = light.current
    if (!l || !shadows) return
    const d = live.camDistance
    // dari ketinggian seluruh negeri bayangan gunung lebih kecil dari satu piksel: pudarkan
    l.shadow.intensity = 0.62 * (1 - smooth(1500, 3000, d))
    const half = Math.min(1900, Math.max(150, d * 0.95))
    const texel = (2 * half) / l.shadow.mapSize.x
    const { right, up, c } = axes
    c.copy(live.target)
    const u = Math.round(c.dot(right) / texel) * texel - c.dot(right)
    const v = Math.round(c.dot(up) / texel) * texel - c.dot(up)
    c.addScaledVector(right, u).addScaledVector(up, v)
    const key = `${c.x.toFixed(2)}|${c.z.toFixed(2)}|${half.toFixed(1)}|${live.k.toFixed(3)}|${live.heightsVersion}`
    if (key === last.current) return
    last.current = key
    target.position.copy(c)
    target.updateMatrixWorld()
    l.position.copy(c).addScaledVector(dir, half * 2)
    const s = l.shadow.camera
    s.left = s.bottom = -half
    s.right = s.top = half
    s.near = half * 0.2
    s.far = half * 4
    s.updateProjectionMatrix()
    if (l.shadow.intensity > 0.01) gl.shadowMap.needsUpdate = true
  }, -1)

  return (
    <>
      <primitive object={target} />
      <directionalLight
        ref={light}
        key={shadows ? 'bayangan' : 'polos'}
        target={target}
        position={dir.clone().multiplyScalar(1000)}
        intensity={1}
        color={new Color(...sun)}
        castShadow={shadows}
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0009}
        shadow-radius={2.2}
      />
    </>
  )
}
