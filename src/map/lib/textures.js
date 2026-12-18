import {
  ClampToEdgeWrapping, DefaultLoadingManager, LinearFilter, LinearMipmapLinearFilter, LinearSRGBColorSpace, RedFormat, SRGBColorSpace, Texture,
} from 'three'

/**
 * Muat gambar sebagai tekstur GPU. Dekode berjalan di luar thread utama (ImageBitmap) supaya halaman tidak tersendat,
 * data satu kanal disimpan sebagai R8 (seperempat memori RGBA), dan ukuran dibatasi kemampuan perangkat.
 */
export async function loadImageTexture(url, { data = false, maxSize = 8192, anisotropy = 1, manager = DefaultLoadingManager, signal } = {}) {
  manager?.itemStart(url)
  try {
    const res = await fetch(url, { signal })
    if (!res.ok) throw new Error(`${res.status} ${url}`)
    const image = await decode(await res.blob(), maxSize)
    const t = new Texture(image)
    t.flipY = false // baris pertama gambar = sisi utara
    t.wrapS = t.wrapT = ClampToEdgeWrapping
    t.magFilter = LinearFilter
    t.minFilter = LinearMipmapLinearFilter
    t.generateMipmaps = true
    t.anisotropy = anisotropy
    t.colorSpace = data ? LinearSRGBColorSpace : SRGBColorSpace
    if (data) {
      t.format = RedFormat
      t.unpackAlignment = 1
    }
    t.needsUpdate = true
    return t
  } catch (e) {
    if (e.name !== 'AbortError') manager?.itemError(url)
    throw e
  } finally {
    manager?.itemEnd(url)
  }
}

async function decode(blob, maxSize) {
  const opt = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }
  try {
    const full = await createImageBitmap(blob, opt)
    const k = Math.max(full.width, full.height) / maxSize
    if (k <= 1) return full
    const f = 2 ** Math.ceil(Math.log2(k)) // kelipatan dua: baris pengaman antar bidang tetap utuh
    const small = await createImageBitmap(full, {
      ...opt, resizeWidth: Math.round(full.width / f), resizeHeight: Math.round(full.height / f), resizeQuality: 'high',
    })
    full.close()
    return small
  } catch {
    // peramban lama tanpa opsi ImageBitmap
    const img = new Image()
    img.src = URL.createObjectURL(blob)
    await img.decode()
    URL.revokeObjectURL(img.src)
    return img
  }
}

export function disposeTexture(t) {
  if (!t) return
  t.image?.close?.()
  t.dispose()
}
