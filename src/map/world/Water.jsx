import { useEffect, useMemo } from 'react'
import { useFrame, useLoader } from '@react-three/fiber'
import { LinearFilter, RepeatWrapping, TextureLoader, Vector2, Vector4 } from 'three'
import { CONFIG, worldFile } from '../config'
import { boundsToWorldRect } from '../lib/geo'
import { live, useStore } from '../lib/store'

const MAXT = 4

/**
 * Ocean: one large plane at sea level (y = 0). Colour comes from real depth (GEBCO, baked into
 * water_base.png; finer coastal masks per detail tile): turquoise shallows -> deep navy, a thin
 * animated foam line along the coast, two scrolling normal maps, and physically based
 * reflections of the golden-hour HDRI + sun glint from the directional light.
 */
export function Water({ world }) {
  const skyTexture = useStore((st) => st.skyTexture)
  const [baseTex, normalTex] = useLoader(TextureLoader, [
    worldFile(world.base.water),
    `${CONFIG.root}textures/water_normal.png`,
  ])
  const tileTex = useLoader(TextureLoader, (world.tiles || []).map((t) => worldFile(t.water)))
  const tileIndex = useMemo(() => new Map((world.tiles || []).map((t, i) => [t.id, i])), [world])

  const uniforms = useMemo(() => {
    const r = boundsToWorldRect(world.base.bbox)
    normalTex.wrapS = normalTex.wrapT = RepeatWrapping
    for (const t of [baseTex, ...tileTex]) {
      t.minFilter = LinearFilter
      t.generateMipmaps = false
      t.flipY = true
    }
    return {
      uWater: { value: baseTex },
      uRect: { value: new Vector4(...r) },
      uNormal: { value: normalTex },
      uTime: { value: 0 },
      uScale: { value: new Vector2(0.9, 0.11) },
      uTileTex: { value: new Array(MAXT).fill(baseTex) },
      uTileRect: { value: new Array(MAXT).fill(0).map(() => new Vector4(0, 0, 0, 0)) },
      uTileCount: { value: 0 },
    }
  }, [world, baseTex, normalTex, tileTex])

  const onBeforeCompile = useMemo(
    () => (sh) => {
      Object.assign(sh.uniforms, uniforms)
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
        .replace('#include <worldpos_vertex>', 'vec4 worldPosition = modelMatrix * vec4(transformed, 1.0);\nvWP = worldPosition.xyz;')
      sh.fragmentShader = sh.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
varying vec3 vWP;
uniform sampler2D uWater; uniform vec4 uRect; uniform sampler2D uNormal; uniform float uTime; uniform vec2 uScale;
uniform sampler2D uTileTex[${MAXT}]; uniform vec4 uTileRect[${MAXT}]; uniform int uTileCount;
vec3 waterSample(vec2 p){
  vec2 uv = vec2((p.x - uRect.x) / (uRect.z - uRect.x), 1.0 - (p.y - uRect.y) / (uRect.w - uRect.y));
  vec3 w = texture2D(uWater, clamp(uv, 0.002, 0.998)).rgb;
  // outside the data extent: open deep ocean, blended over the last 3% of the texture
  vec2 e = min(uv, 1.0 - uv);
  float inside = smoothstep(0.0, 0.07, min(e.x * 2.15, e.y));   // ~2 degrees: same band as the land fade
  w = mix(vec3(0.95, 1.0, 0.0), w, inside);
  float coastMax = 60.0;
  ${Array.from({ length: MAXT }, (_, i) => `
  if (${i} < uTileCount) {
    vec4 r = uTileRect[${i}];
    if (p.x > r.x && p.x < r.z && p.y > r.y && p.y < r.w) {
      vec2 tuv = vec2((p.x - r.x) / (r.z - r.x), 1.0 - (p.y - r.y) / (r.w - r.y));
      w = texture2D(uTileTex[${i}], tuv).rgb; coastMax = 3.0;
    }
  }`).join('')}
  float depth = exp(w.r * log(8001.0)) - 1.0;           // metres
  float coastKm = w.g * w.g * coastMax;                  // km to the shore
  return vec3(depth, coastKm, w.b);
}`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
vec3 wsm = waterSample(vWP.xz);
float dep = wsm.x;
// body colour by depth (linear values, same scale as the baked land: mid-tones ~0.11)
vec3 c = vec3(0.06, 0.25, 0.22);                                      // reef flats / sand banks 0-2 m
c = mix(c, vec3(0.016, 0.105, 0.11), smoothstep(0.8, 4.0, dep));      // shallow lagoon
c = mix(c, vec3(0.0086, 0.045, 0.07), smoothstep(4.0, 22.0, dep));    // shelf sea (Java Sea, Sunda shelf)
c = mix(c, vec3(0.0048, 0.025, 0.061), smoothstep(80.0, 400.0, dep)); // continental slope
c = mix(c, vec3(0.003, 0.011, 0.033), smoothstep(600.0, 2500.0, dep));// open ocean
// sediment plumes near muddy coasts
vec2 q = vWP.xz * 3.0;
float plume = texture2D(uNormal, vWP.xz * 0.004 + vec2(0.31, 0.17)).g;
float turb = (1.0 - smoothstep(0.5, 8.0, wsm.y)) * (1.0 - smoothstep(10.0, 40.0, dep)) * smoothstep(0.35, 0.75, plume);
c = mix(c, vec3(0.07, 0.102, 0.065), turb * 0.65);
// foam: thin line hugging the coast, broken up by moving noise
// (soft and faint: the coast distance comes from a texture, a hard thin line would show its texels)
float fz = 0.35 * (1.0 - smoothstep(0.0, 0.09, wsm.y)) * (1.0 - smoothstep(1.5, 5.0, dep));
float nz = texture2D(uNormal, q * 0.37 + vec2(uTime * 0.013, 0.0)).g * texture2D(uNormal, q * 0.21 - vec2(0.0, uTime * 0.011)).r;
float foam = fz * smoothstep(0.18, 0.42, nz + 0.25 * fz);
vec3 waterCol = mix(c, vec3(0.5, 0.5, 0.48), clamp(foam, 0.0, 0.6));
// the body colour comes from light scattered inside the water (emissive term, matched to the bake);
// sun glint and sky reflection come from the real-time lights and the environment map
diffuseColor.rgb = waterCol * mix(0.12, 0.6, foam);`,
        )
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += waterCol * mix(0.9, 0.4, foam);')
        .replace(
          '#include <normal_fragment_maps>',
          `{
  float camD = length(cameraPosition.xz - vWP.xz) + cameraPosition.y;
  float s1 = uScale.x / clamp(camD * 0.02, 0.05, 400.0);
  vec2 uvA = vWP.xz * s1 + vec2(uTime * 0.008, uTime * 0.005);
  vec2 uvB = vWP.xz * s1 * 2.7 - vec2(uTime * 0.006, -uTime * 0.009);
  vec3 nA = texture2D(uNormal, uvA).xyz * 2.0 - 1.0;
  vec3 nB = texture2D(uNormal, uvB).xyz * 2.0 - 1.0;
  vec3 n = normalize(vec3((nA.xy + nB.xy) * 0.32, 1.0));
  // plane lies in xz with +z up in tangent space -> world normal (x, y, z) = (n.x, n.z, -n.y)
  vec3 nw = normalize(vec3(n.x, n.z, -n.y));
  normal = normalize((viewMatrix * vec4(nw, 0.0)).xyz);
}`,
        )
    },
    [uniforms],
  )

  useFrame((state, dt) => {
    uniforms.uTime.value += dt
    let n = 0
    for (const t of live.activeTiles) {
      const i = tileIndex.get(t.id)
      if (i === undefined || n >= MAXT || t.fade < 0.5) continue
      uniforms.uTileTex.value[n] = tileTex[i]
      uniforms.uTileRect.value[n].set(...t.rect)
      n++
    }
    uniforms.uTileCount.value = n
  })

  useEffect(() => () => {}, [])

  return (
    <mesh rotation-x={-Math.PI / 2} position-y={0} renderOrder={-1}>
      <planeGeometry args={[60000, 60000, 1, 1]} />
      <meshStandardMaterial
        color="#0b3550"
        roughness={0.12}
        metalness={0}
        envMap={skyTexture}
        envMapIntensity={skyTexture ? 0.85 : 0.35}
        onBeforeCompile={onBeforeCompile}
        customProgramCacheKey={() => 'water-v3'}
      />
    </mesh>
  )
}
