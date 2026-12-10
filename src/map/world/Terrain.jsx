import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { InstancedMesh, LOD, Vector3, DataTexture, RGBAFormat, RepeatWrapping, LinearFilter, LinearMipmapLinearFilter } from 'three'
import { CONFIG, worldFile } from '../config'
import { loadGLTF } from '../lib/loaders'
import { boundsToWorldRect } from '../lib/geo'
import { live, store } from '../lib/store'

const MAX_RECTS = 8
// Shared uniforms: base terrain is dithered away inside loaded detail tiles (screen-door cross-fade,
// no transparency sorting); detail tiles dither in while they fade up.
export const clipUniforms = {
  uTileRects: { value: Array.from({ length: MAX_RECTS }, () => [0, 0, 0, 0]).flat() },
  uTileFade: { value: new Array(MAX_RECTS).fill(0) },
  uTileCount: { value: 0 },
}

// data extent of the base layer in world units [xmin, zmin, xmax, zmax]; land fades into the open ocean
// over the last ~1.5 degrees so the rectangular cut of the data never shows as a hard edge
const edgeUniforms = { uDataRect: { value: [0, 0, 0, 0] }, uEdgeKm: { value: 230 } }

// sunlit slopes under a low sun are up to ~4x brighter than flat ground: a soft, hue-preserving
// shoulder keeps them warm and coloured instead of blowing out to white (mid-tones unchanged)
const KNEE = `
{
  float lum = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
  diffuseColor.rgb *= (1.0 + 0.12 / 0.55) / (1.0 + lum / 0.55);
  diffuseColor.rgb *= vec3(0.96, 1.0, 1.05);   // white balance: golden, not salmon
}`

function patchBaseMaterial(mat) {
  if (mat.userData.patched) return
  mat.userData.patched = true
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, clipUniforms, edgeUniforms)
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;')
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vWP;
uniform float uTileRects[${MAX_RECTS * 4}];
uniform float uTileFade[${MAX_RECTS}];
uniform int uTileCount;
uniform vec4 uDataRect;
uniform float uEdgeKm;
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }`,
      )
      .replace(
        '#include <fog_fragment>',
        `#include <fog_fragment>
{
  // near the data edge the land dissolves (screen-door) so the open ocean underneath shows through
  float de = min(min(vWP.x - uDataRect.x, uDataRect.z - vWP.x), min(vWP.z - uDataRect.y, uDataRect.w - vWP.z));
  if (hash12(gl_FragCoord.xy + 17.0) > smoothstep(0.0, uEdgeKm, de)) discard;
}`,
      )
      .replace('#include <map_fragment>', '#include <map_fragment>' + KNEE)
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
for (int i = 0; i < ${MAX_RECTS}; i++) {
  if (i >= uTileCount) break;
  float x0 = uTileRects[i*4], z0 = uTileRects[i*4+1], x1 = uTileRects[i*4+2], z1 = uTileRects[i*4+3];
  if (vWP.x > x0 && vWP.x < x1 && vWP.z > z0 && vWP.z < z1) {
    if (hash12(gl_FragCoord.xy) < uTileFade[i]) discard;
  }
}`,
      )
  }
  mat.needsUpdate = true
}

// tileable detail noise (two independent channels), generated once: adds 10-50 m grain to the baked
// tile texture when the drone camera is close, fading out with distance (classic terrain detail map)
let detailTex = null
function getDetailTexture() {
  if (detailTex) return detailTex
  const N = 256
  let seed = 7
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296)
  const layer = (cells) => {
    const g = Float32Array.from({ length: cells * cells }, rnd)
    const out = new Float32Array(N * N)
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const fx = (x / N) * cells, fy = (y / N) * cells
        const x0 = Math.floor(fx), y0 = Math.floor(fy)
        let tx = fx - x0, ty = fy - y0
        tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty)
        const at = (i, j) => g[((j + cells) % cells) * cells + ((i + cells) % cells)]
        const a = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * tx
        const b = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * tx
        out[y * N + x] = a + (b - a) * ty
      }
    }
    return out
  }
  const r = [layer(8), layer(16), layer(32)]
  const g = [layer(8), layer(16), layer(32)]
  const data = new Uint8Array(N * N * 4)
  for (let i = 0; i < N * N; i++) {
    data[i * 4] = Math.round((r[0][i] * 0.5 + r[1][i] * 0.3 + r[2][i] * 0.2) * 255)
    data[i * 4 + 1] = Math.round((g[0][i] * 0.5 + g[1][i] * 0.3 + g[2][i] * 0.2) * 255)
    data[i * 4 + 3] = 255
  }
  detailTex = new DataTexture(data, N, N, RGBAFormat)
  detailTex.wrapS = detailTex.wrapT = RepeatWrapping
  detailTex.magFilter = LinearFilter
  detailTex.minFilter = LinearMipmapLinearFilter
  detailTex.generateMipmaps = true
  detailTex.needsUpdate = true
  return detailTex
}

function patchTileMaterial(mat, fadeRef) {
  mat.userData.fade = fadeRef
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uFade = fadeRef
    sh.uniforms.uDetail = { value: getDetailTexture() }
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPt;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWPt = (modelMatrix * vec4(transformed, 1.0)).xyz;')
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uFade;
uniform sampler2D uDetail;
varying vec3 vWPt;
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }`,
      )
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (hash12(gl_FragCoord.xy) >= uFade) discard;')
      .replace(
        '#include <map_fragment>',
        '#include <map_fragment>' +
          KNEE +
          `
{
  float amp = 0.24 * (1.0 - smoothstep(3.0, 16.0, distance(cameraPosition, vWPt)));
  if (amp > 0.001) {
    float n1 = texture2D(uDetail, vWPt.xz / 0.42).r;
    float n2 = texture2D(uDetail, vWPt.xz / 0.11 + 0.37).g;
    diffuseColor.rgb *= 1.0 + ((n1 - 0.5) * 1.3 + (n2 - 0.5) * 0.7) * amp;
  }
}`,
      )
  }
  mat.needsUpdate = true
}

function centerOf(mesh) {
  mesh.geometry.computeBoundingSphere()
  return mesh.geometry.boundingSphere.center.clone()
}

/** groups `<prefix>_L0/1/2` meshes into THREE.LOD objects placed at the chunk centre */
function buildLODs(scene, regex, distances) {
  const groups = new Map()
  scene.updateMatrixWorld(true)
  scene.traverse((o) => {
    if (!o.isMesh) return
    const m = o.name.match(regex)
    if (!m) return
    if (!groups.has(m[1])) groups.set(m[1], [])
    groups.get(m[1]).push([Number(m[2]), o])
  })
  const lods = []
  const lod0 = []
  for (const [key, arr] of groups) {
    arr.sort((a, b) => a[0] - b[0])
    const lod = new LOD()
    lod.name = key
    const c = centerOf(arr[0][1])
    lod.position.copy(c)
    arr.forEach(([level, mesh], i) => {
      mesh.removeFromParent()
      mesh.position.sub(c)
      mesh.frustumCulled = true
      lod.addLevel(mesh, distances[Math.min(i, distances.length - 1)] ?? 0)
    })
    lod.userData.lod0 = arr[0][1]
    lods.push(lod)
    lod0.push(arr[Math.min(1, arr.length - 1)][1]) // LOD1 is accurate enough for marker heights at country scale
  }
  return { lods, rayMeshes: lod0 }
}

export function Terrain({ world, rootRef }) {
  const { gl, camera } = useThree()
  const [base, setBase] = useState(null)
  const [veg, setVeg] = useState(null)
  const tiles = useRef(new Map()) // id -> { status, group, fade:{value}, rect, trees:[], lastWanted }
  const tilesGroup = useRef()
  const tick = useRef(0)
  const v = useMemo(() => new Vector3(), [])

  // ---------------------------------------------------------------- base + vegetation library
  useEffect(() => {
    let alive = true
    store.set({ progressLabel: 'relief nusantara' })
    loadGLTF(gl, worldFile(world.base.glb), (p) => store.set({ progress: p })).then((g) => {
      if (!alive) return
      const chunkKm = world.base.chunk_deg * 111.32
      edgeUniforms.uDataRect.value = boundsToWorldRect(world.base.bbox)
      const { lods, rayMeshes } = buildLODs(g.scene, /^(Base_c\d+_\d+)_L(\d)$/, [0, chunkKm * 1.6, chunkKm * 4.2])
      lods.forEach((l) => l.levels.forEach((lv) => {
        patchBaseMaterial(lv.object.material)
        lv.object.material.color.setScalar(world.texture_scale ?? 1) // bakes are stored / headroom
        lv.object.material.fog = true
      }))
      live.surfaces.base = rayMeshes
      live.heightsVersion++
      setBase(lods)
      store.set({ baseReady: true })
    })
    loadGLTF(gl, worldFile(world.vegetation)).then((g) => {
      const lib = {}
      g.scene.traverse((o) => {
        if (o.isMesh) {
          o.material.fog = true
          lib[o.name] = o
        }
      })
      if (alive) setVeg(lib)
    })
    return () => {
      alive = false
    }
  }, [gl, world])

  // ---------------------------------------------------------------- tile streaming
  async function loadTile(t) {
    const rec = { status: 'loading', group: null, fade: { value: 0 }, rect: boundsToWorldRect(t.bounds), trees: [], lastWanted: performance.now() }
    tiles.current.set(t.id, rec)
    try {
      const g = await loadGLTF(gl, worldFile(t.glb))
      const div = world.tile_lod_divisors || [1, 2, 4]
      const { lods, rayMeshes } = buildLODs(g.scene, /^(Tile_.+)_L(\d)$/, [0, 70, 140])
      const group = g.scene
      lods.forEach((l) => {
        l.levels.forEach((lv) => {
          patchTileMaterial(lv.object.material, rec.fade)
          lv.object.material.color.setScalar(world.texture_scale ?? 1)
          lv.object.material.fog = true
        })
        group.add(l)
      })
      // trees: GLTFLoader turns EXT_mesh_gpu_instancing nodes into InstancedMesh (LOD0);
      // a far version (LOD1 geometry from vegetation.glb) shares the same instance matrices
      group.traverse((o) => {
        if (!o.isInstancedMesh) return
        const variant = o.userData?.treeVariant || o.name.replace(/^Trees_/, '').replace(/_\d\d$/, '')
        o.material.fog = true
        o.computeBoundingSphere()
        const far = veg?.[`${variant}_LOD1`]
        let lod1 = null
        if (far) {
          lod1 = new InstancedMesh(far.geometry, far.material, o.count)
          lod1.instanceMatrix = o.instanceMatrix
          lod1.matrixAutoUpdate = false
          lod1.matrix.copy(o.matrix)
          lod1.computeBoundingSphere()
          o.parent.add(lod1)
          lod1.visible = false
        }
        rec.trees.push({ near: o, far: lod1, center: o.boundingSphere.center.clone().applyMatrix4(o.matrixWorld) })
      })
      rec.group = group
      rec.rayMesh = rayMeshes[0] ? lods[0].userData.lod0 : null
      rec.status = 'ready'
      tilesGroup.current?.add(group)
      if (rec.rayMesh) live.surfaces.tiles.set(t.id, rec.rayMesh)
      live.heightsVersion++
    } catch (e) {
      console.warn('tile gagal dimuat', t.id, e)
      rec.status = 'error'
    }
  }

  function unloadTile(id) {
    const rec = tiles.current.get(id)
    if (!rec) return
    rec.group?.removeFromParent()
    rec.group?.traverse((o) => {
      if (o.isMesh) {
        o.geometry?.dispose()
        const mats = Array.isArray(o.material) ? o.material : [o.material]
        mats.forEach((m) => {
          m.map?.dispose()
          m.dispose()
        })
      }
    })
    tiles.current.delete(id)
    live.surfaces.tiles.delete(id)
    live.heightsVersion++
  }

  useFrame((state, dt) => {
    const now = performance.now()
    const cfg = CONFIG.tiles
    // ------------- decide wanted tiles (4x per second)
    if ((tick.current += dt) > 0.25 && world.tiles?.length) {
      tick.current = 0
      const t = live.target
      const wanted = []
      const focusTiles = store.get().focusTiles || []
      if (live.camDistance < cfg.loadWithinKm) {
        for (const tile of world.tiles) {
          const r = boundsToWorldRect(tile.bounds)
          const cx = (r[0] + r[2]) / 2
          const cz = (r[1] + r[3]) / 2
          const d = Math.hypot(cx - t.x, cz - t.z)
          if (d < Math.max(70, live.camDistance * 1.4)) wanted.push([d, tile])
        }
      }
      for (const id of focusTiles) {
        const tile = world.tiles.find((x) => x.id === id)
        if (tile && !wanted.some((w) => w[1].id === id)) wanted.push([-1, tile])
      }
      wanted.sort((a, b) => a[0] - b[0])
      const want = wanted.slice(0, cfg.maxActive).map((w) => w[1])
      const loading = [...tiles.current.values()].filter((r) => r.status === 'loading').length
      for (const tile of want) {
        const rec = tiles.current.get(tile.id)
        if (rec) rec.lastWanted = now
        else if (loading < 2) loadTile(tile)
      }
      // evict least recently wanted tiles beyond the cache size
      const all = [...tiles.current.entries()].filter(([, r]) => r.status !== 'loading')
      if (all.length > cfg.maxLoaded) {
        all.sort((a, b) => a[1].lastWanted - b[1].lastWanted)
        for (const [id] of all.slice(0, all.length - cfg.maxLoaded)) unloadTile(id)
      }
    }
    // ------------- fades + clip rectangles for the base terrain
    let n = 0
    const rects = clipUniforms.uTileRects.value
    const fades = clipUniforms.uTileFade.value
    live.activeTiles = []
    for (const [id, rec] of tiles.current) {
      if (rec.status !== 'ready') continue
      const wantedNow = now - rec.lastWanted < 1500
      rec.fade.value = Math.min(1, Math.max(0, rec.fade.value + (wantedNow ? dt : -dt) * 1.6))
      rec.group.visible = rec.fade.value > 0.001
      if (n < MAX_RECTS && rec.fade.value > 0) {
        rects.splice(n * 4, 4, rec.rect[0], rec.rect[1], rec.rect[2], rec.rect[3])
        fades[n] = rec.fade.value
        n++
      }
      live.activeTiles.push({ id, rect: rec.rect, fade: rec.fade.value })
      // ------------- tree LOD per sub-chunk
      const k = live.k
      for (const tr of rec.trees) {
        v.copy(tr.center)
        v.y *= k
        const d = v.distanceTo(state.camera.position)
        const nearOn = d < cfg.treeLod0Km
        tr.near.visible = nearOn
        if (tr.far) tr.far.visible = !nearOn && d < cfg.treeLod1Km
      }
    }
    clipUniforms.uTileCount.value = n
  })

  return (
    <group ref={rootRef}>
      {base && base.map((l) => <primitive key={l.name} object={l} />)}
      <group ref={tilesGroup} />
    </group>
  )
}
