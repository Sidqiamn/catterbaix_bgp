import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { DRACOLoader, DRACO_GLTF_CONFIG } from 'three/examples/jsm/loaders/DRACOLoader.js'
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'

let gltf = null

/**
 * one shared GLTFLoader with Draco + KTX2 (Basis) + meshopt.
 * Decoder Draco/Basis bawaan three.js ikut dibundel Vite (assets/), jadi tidak perlu folder decoders terpisah.
 */
export function getGLTFLoader(gl) {
  if (!gltf) {
    const draco = new DRACOLoader().setDecoderPath(DRACO_GLTF_CONFIG)
    const ktx2 = new KTX2Loader().detectSupport(gl)
    gltf = new GLTFLoader().setDRACOLoader(draco).setKTX2Loader(ktx2).setMeshoptDecoder(MeshoptDecoder)
  }
  return gltf
}

export function loadGLTF(gl, url, onProgress) {
  return new Promise((resolve, reject) =>
    getGLTFLoader(gl).load(url, resolve, (e) => onProgress?.(e.total ? e.loaded / e.total : 0), reject),
  )
}
