import { useEffect, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { DataTexture, Frustum, LOD, Matrix4, RGBAFormat, Sphere, Vector3, Vector4 } from 'three'
import { CONFIG, worldFile } from '../config'
import { loadGLTF } from '../lib/loaders'
import { loadImageTexture, disposeTexture } from '../lib/textures'
import { lonLatToWorld } from '../lib/geo'
import { live, store } from '../lib/store'
import { gsap, reducedMotion, scene as track, stopScene, touch } from '../lib/motion'
import { createLandMaterial } from './surface'

const empty = new DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1, RGBAFormat)
empty.needsUpdate = true

function centerOf(mesh) {
  mesh.geometry.computeBoundingSphere()
  return mesh.geometry.boundingSphere.center.clone()
}

/** groups `Base_cXX_YY_L0/1/2` meshes into THREE.LOD objects placed at the chunk centre, one PBR material per chunk */
function buildChunks(root, distances) {
  const groups = new Map()
  root.updateMatrixWorld(true)
  root.traverse((o) => {
    const m = o.isMesh && o.name.match(/^Base_c(\d+_\d+)_L(\d)$/)
    if (!m) return
    if (!groups.has(m[1])) groups.set(m[1], [])
    groups.get(m[1]).push([Number(m[2]), o])
  })
  return [...groups].map(([id, arr]) => {
    arr.sort((a, b) => a[0] - b[0])
    const lod = new LOD()
    lod.name = `Petak_${id}`
    const c = centerOf(arr[0][1])
    const radius = arr[0][1].geometry.boundingSphere.radius
    lod.position.copy(c)
    const hi = { uHi: { value: empty }, uHiBox: { value: new Vector4(0, 0, 1, 1) }, uHiFade: { value: 0 } }
    const material = createLandMaterial(hi)
    arr.forEach(([, mesh], i) => {
      mesh.removeFromParent()
      mesh.position.sub(c)
      mesh.material.dispose()
      mesh.material = material
      mesh.castShadow = mesh.receiveShadow = true
      mesh.userData.treatAsOpaque = true
      mesh.renderOrder = 1 // setelah laut, supaya tepi pantai yang halus membaur dengan air di bawahnya
      lod.addLevel(mesh, distances[Math.min(i, distances.length - 1)])
    })
    return { id, lod, material, hi, rayMesh: arr[0][1], center: c, sphere: new Sphere(c.clone(), radius), status: 'idle', texture: null, fade: null, wanted: 0 }
  })
}

/** batas satu petak citra rinci dalam km, termasuk piksel pinggir (gutter) supaya sambungan antar petak tidak terlihat */
function detailBox(id, d, south) {
  const [ix, iy] = id.split('_').map(Number)
  const g = (d.gutter / d.px) * d.deg
  const w = d.origin[0] + ix * d.deg
  const n = d.origin[1] - iy * d.deg
  const a = lonLatToWorld(w - g, n + g)
  const b = lonLatToWorld(w + d.deg + g, Math.max(south, n - d.deg) - g)
  return [a.x, a.z, b.x, b.z]
}

/**
 * Daratan: relief nyata (elevasi NASA/GEBCO) dalam petak 4° x 4° dengan tiga tingkat LOD, dibungkus citra satelit.
 * Citra dasar mencakup seluruh kotak peta; citra yang lebih rinci dialirkan per petak hanya di sekitar yang dilihat,
 * memudar masuk, dan dilepas lagi dari memori bila sudah lama tidak dipakai.
 */
export function Terrain({ world, rootRef, surfaceReady }) {
  const { gl, camera } = useThree()
  const [chunks, setChunks] = useState(null)
  const list = useRef([])
  const busy = useRef(0)
  const tick = useRef(1)
  const view = useRef({ frustum: new Frustum(), m: new Matrix4(), s: new Sphere() })

  useEffect(() => {
    let alive = true
    loadGLTF(gl, worldFile(world.base.glb))
      .then((g) => {
        const km = world.base.chunk_deg * world.projection.km_per_degree
        const made = buildChunks(g.scene, [0, km * 1.6, km * 4.2])
        if (!alive) return made.forEach(freeChunk)
        for (const c of made) {
          if (!world.detail?.tiles.includes(c.id)) c.status = 'none'
          else c.hi.uHiBox.value.set(...detailBox(c.id, world.detail, world.base.bbox[1]))
        }
        list.current = made
        live.surfaces = made.map((c) => c.rayMesh)
        live.heightsVersion++
        setChunks(made)
      })
      .catch((e) => alive && store.set({ error: `Relief peta tidak bisa dimuat (${e.message}).` }))
    return () => {
      alive = false
      list.current.forEach(freeChunk)
      list.current = []
      live.surfaces = []
    }
  }, [gl, world])

  useEffect(() => {
    if (chunks && surfaceReady) store.set({ baseReady: true })
  }, [chunks, surfaceReady])

  function load(c) {
    c.status = 'loading'
    busy.current++
    loadImageTexture(worldFile(`${world.detail.dir}${c.id}.webp`), {
      anisotropy: Math.min(8, gl.capabilities.getMaxAnisotropy()),
      manager: null, // tidak ikut penghitung pemuat awal
    })
      .then((t) => {
        if (!list.current.includes(c)) return disposeTexture(t)
        c.texture = t
        c.status = 'ready'
        c.hi.uHi.value = t
        touch(CONFIG.detail.fadeSec + 0.2)
        if (reducedMotion()) c.hi.uHiFade.value = 1
        else c.fade = track(gsap.to(c.hi.uHiFade, { value: 1, duration: CONFIG.detail.fadeSec, ease: 'sine.inOut' }))
      })
      .catch(() => (c.status = 'none')) // citra dasar tetap dipakai
      .finally(() => busy.current--)
  }

  // dipanggil Director begitu kamera berangkat: petak tujuan sudah siap saat kamera tiba
  useEffect(() => {
    live.prefetch = (x, z) => {
      const now = performance.now()
      for (const c of list.current) {
        if (Math.hypot(c.center.x - x, c.center.z - z) > 420) continue
        c.wanted = now
        if (c.status === 'idle' && busy.current < CONFIG.detail.maxParallel + 2) load(c)
      }
    }
    return () => {
      live.prefetch = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, world])

  useFrame((_, dt) => {
    if (!store.get().entered || (tick.current += dt) < 0.2) return
    tick.current = 0
    const cfg = CONFIG.detail
    const now = performance.now()
    // citra rinci baru berguna bila satu piksel layar lebih kecil dari satu piksel citra dasar
    const near = Math.min(cfg.withinKm * 1.5, Math.max(cfg.withinKm * 0.6, (1.4 * gl.getPixelRatio() * live.camDistance) / live.kmPerPx))
    if (live.camDistance < near) {
      const { frustum, m, s } = view.current
      frustum.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
      const want = []
      for (const c of list.current) {
        if (c.status === 'none') continue
        s.copy(c.sphere)
        s.center.y = 0
        if (!frustum.intersectsSphere(s)) continue
        want.push([Math.hypot(c.center.x - live.target.x, c.center.z - live.target.z), c])
      }
      want.sort((a, b) => a[0] - b[0])
      for (const [, c] of want.slice(0, cfg.maxLoaded)) {
        c.wanted = now
        if (c.status === 'idle' && busy.current < cfg.maxParallel) load(c)
      }
    }
    // lepas yang paling lama tidak dilihat
    const ready = list.current.filter((c) => c.status === 'ready')
    if (ready.length > cfg.maxLoaded) {
      ready.sort((a, b) => a.wanted - b.wanted)
      ready.slice(0, ready.length - cfg.maxLoaded).forEach(dropDetail)
    }
  })

  return <group ref={rootRef}>{surfaceReady && chunks?.map((c) => <primitive key={c.id} object={c.lod} />)}</group>
}

function dropDetail(c) {
  stopScene(c.fade)
  c.fade = null
  c.hi.uHiFade.value = 0
  c.hi.uHi.value = empty
  disposeTexture(c.texture)
  c.texture = null
  c.status = 'idle'
}

function freeChunk(c) {
  if (c.texture) dropDetail(c)
  c.lod.levels.forEach((l) => l.object.geometry.dispose())
  c.material.dispose()
}

/** tinggi permukaan (km, sudah termasuk vertical_exaggeration) tepat di bawah titik x/z, dari mesh relief paling rinci */
const va = new Vector3()
const vb = new Vector3()
const vc = new Vector3()
export function surfaceHeight(x, z) {
  for (const mesh of live.surfaces) {
    const g = mesh.geometry
    if (!g.boundingBox) g.computeBoundingBox()
    const b = g.boundingBox
    if (x < b.min.x || x > b.max.x || z < b.min.z || z > b.max.z) continue
    const p = g.attributes.position
    const idx = g.index
    for (let i = 0; i < idx.count; i += 3) {
      va.fromBufferAttribute(p, idx.getX(i))
      vb.fromBufferAttribute(p, idx.getX(i + 1))
      vc.fromBufferAttribute(p, idx.getX(i + 2))
      const d = (vb.z - vc.z) * (va.x - vc.x) + (vc.x - vb.x) * (va.z - vc.z)
      const u = ((vb.z - vc.z) * (x - vc.x) + (vc.x - vb.x) * (z - vc.z)) / d
      const v = ((vc.z - va.z) * (x - vc.x) + (va.x - vc.x) * (z - vc.z)) / d
      if (u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6) return Math.max(0, u * va.y + v * vb.y + (1 - u - v) * vc.y)
    }
  }
  return 0
}
