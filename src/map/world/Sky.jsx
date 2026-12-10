import { useEffect, useMemo } from 'react'
import { useThree } from '@react-three/fiber'
import {
  Color,
  DataTexture,
  EquirectangularReflectionMapping,
  FloatType,
  FogExp2,
  LinearFilter,
  LinearSRGBColorSpace,
  RGBAFormat,
  Vector3,
} from 'three'
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js'
import { CONFIG, worldFile } from '../config'
import { store } from '../lib/store'

/** unit vector towards the sun in three.js axes (x east, y up, z south); azimuth clockwise from north */
export function sunDirection(azDeg, elDeg) {
  const az = (azDeg * Math.PI) / 180
  const el = (elDeg * Math.PI) / 180
  return new Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el))
}

// the sky the camera sees: same gradient + sun glow as the Blender world shader (03_build_blender.py)
const SKY = { horizon: '#e9cfa8', haze: '#d8c3a6', zenith: '#6f8aa6', glow: '#ffb46a', strength: 0.77 }

const lin = (hex) => new Color(hex) // three converts hex (sRGB) to linear working space
const smooth = (a, b, x) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1)
  return t * t * (3 - 2 * t)
}

/** equirectangular float texture of the camera sky (cheap: 512 x 256, computed once) */
function makeSkyTexture(sunDir) {
  const W = 512
  const H = 256
  const data = new Float32Array(W * H * 4)
  const cH = lin(SKY.horizon)
  const cM = lin(SKY.haze)
  const cZ = lin(SKY.zenith)
  const cG = lin(SKY.glow)
  const c = new Color()
  for (let y = 0; y < H; y++) {
    // three.js equirect: v = 0 at the bottom (-y), 1 at the top (+y)
    const lat = ((y + 0.5) / H - 0.5) * Math.PI
    const dy = Math.sin(lat)
    const r = Math.cos(lat)
    const t = smooth(-0.02, 0.55, dy)
    for (let x = 0; x < W; x++) {
      const lon = ((x + 0.5) / W) * 2 * Math.PI
      // direction for this texel (matches three's equirect lookup: atan(dir.z, dir.x))
      const dx = Math.cos(lon - Math.PI) * r
      const dz = Math.sin(lon - Math.PI) * r
      if (t < 0.18) c.copy(cH).lerp(cM, t / 0.18)
      else c.copy(cM).lerp(cZ, (t - 0.18) / 0.82)
      const d = Math.max(0, dx * sunDir.x + dy * sunDir.y + dz * sunDir.z)
      const g = Math.min(1, Math.pow(d, 24))
      const i = (y * W + x) * 4
      data[i] = (c.r + cG.r * g) * SKY.strength
      data[i + 1] = (c.g + cG.g * g) * SKY.strength
      data[i + 2] = (c.b + cG.b * g) * SKY.strength
      data[i + 3] = 1
    }
  }
  const tex = new DataTexture(data, W, H, RGBAFormat, FloatType)
  tex.mapping = EquirectangularReflectionMapping
  tex.colorSpace = LinearSRGBColorSpace
  tex.magFilter = tex.minFilter = LinearFilter
  tex.needsUpdate = true
  return tex
}

/** the HDRI as a float DataTexture: Radiance .hdr, or RGBE bytes in JSON (for hosts that cannot serve .hdr) */
async function loadEnvironment(url) {
  if (!/\.json($|\?)/i.test(url)) {
    return new Promise((resolve, reject) => new HDRLoader().setDataType(FloatType).load(url, resolve, undefined, reject))
  }
  const j = await (await fetch(url)).json()
  const bin = atob(j.data)
  const n = j.width * j.height
  const f = new Float32Array(n * 4)
  for (let i = 0; i < n; i++) {
    const e = bin.charCodeAt(i * 4 + 3)
    const k = e ? Math.pow(2, e - 136) : 0 // (mantissa + 0.5) / 256 * 2^(e - 128)
    f[i * 4] = (bin.charCodeAt(i * 4) + 0.5) * k
    f[i * 4 + 1] = (bin.charCodeAt(i * 4 + 1) + 0.5) * k
    f[i * 4 + 2] = (bin.charCodeAt(i * 4 + 2) + 0.5) * k
    f[i * 4 + 3] = 1
  }
  const tex = new DataTexture(f, j.width, j.height, RGBAFormat, FloatType)
  tex.flipY = true // rows are stored top-down, like the .hdr loader's output
  tex.colorSpace = LinearSRGBColorSpace
  tex.magFilter = tex.minFilter = LinearFilter
  return tex
}

/**
 * Golden-hour light, calibrated to the bake: terrain textures hold albedo x light x exposure, so the
 * real-time lights (trees, water, pillars) use the same sun strength and HDRI strength times that
 * exposure. The HDRI lights the scene (its ground half replaced by a neutral tone, as in Blender);
 * the camera sees a clean gradient sky so no HDRI trees or buildings appear on the horizon.
 */
export function Sky({ world }) {
  const { scene } = useThree()
  const sun = world.sun
  const exposure = world.exposure ?? 1
  const hdriStrength = world.hdri?.strength ?? 0.35
  const dir = useMemo(() => sunDirection(sun.azimuth_deg, sun.elevation_deg), [sun])

  useEffect(() => {
    let disposed = false
    // the camera's sky; the HDRI's rotation does not matter here: the glow is placed at the sun direction
    const sky = makeSkyTexture(dir)
    store.set({ skyTexture: sky }) // the water reflects this same sky (consistent horizon colour)
    scene.background = sky
    scene.backgroundIntensity = 1
    scene.backgroundBlurriness = 0
    const fogCol = lin(SKY.horizon).lerp(lin(SKY.haze), 0.5).multiplyScalar(SKY.strength * 0.92)
    if (!scene.fog) scene.fog = new FogExp2(fogCol, 0.0002)
    else scene.fog.color.copy(fogCol)

    loadEnvironment(worldFile(world.hdri.file)).then((tex) => {
      if (disposed) return
      const d = tex.image.data
      const cap = world.hdri.sun_clamp ?? 24
      const { width: W, height: H } = tex.image
      const ch = d.length / (W * H)
      const gr = lin('#3a3a33').toArray()
      for (let y = 0; y < H; y++) {
        // rows run top (zenith) -> bottom (nadir); below the horizon -> dim neutral ground
        const dy = Math.cos(((y + 0.5) / H) * Math.PI)
        const g = smooth(0.03, -0.05, dy)
        for (let x = 0; x < W; x++) {
          const i = (y * W + x) * ch
          for (let k = 0; k < 3; k++) {
            const v = Math.min(d[i + k], cap)
            d[i + k] = v + (gr[k] - v) * g
          }
        }
      }
      tex.mapping = EquirectangularReflectionMapping
      tex.needsUpdate = true
      // Blender's Mapping node rotates the lookup vector; three.js rotates the environment -> opposite sign
      const rot = -(world.hdri.rotation_z ?? 0)
      scene.environment = tex
      scene.environmentRotation.set(0, rot, 0)
      scene.environmentIntensity = hdriStrength * exposure
      store.set({ skyReady: true })
    }).catch(() => store.set({ skyReady: true })) // no HDRI: real-time lights still work
    return () => {
      disposed = true
      sky.dispose()
    }
  }, [world, scene, dir, exposure, hdriStrength])

  const [r, g, b] = sun.color
  return (
    <directionalLight
      position={dir.clone().multiplyScalar(10000)}
      intensity={sun.strength * exposure}
      color={new Color(r, g, b)}
    />
  )
}
