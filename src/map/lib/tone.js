import { Color } from 'three'

/**
 * Tone mapping akhir memakai "Khronos PBR Neutral" (lihat Effects.jsx), yang mengurangi sedikit bagian gelap setiap warna.
 * Di sini pengurangan itu dibalik lebih dulu, sehingga kode hex di config adalah warna yang benar-benar tampil di layar.
 */
const START = 0.76 // di atas ini tone mapping mulai memampatkan sorot terang

export function displayColor(hex) {
  const c = new Color(hex)
  const peak = Math.min(0.9, Math.max(c.r, c.g, c.b))
  if (peak > START) c.multiplyScalar((2 * START - 1 + (1 - START) ** 2 / (1 - peak)) / Math.max(c.r, c.g, c.b))
  const m = Math.min(c.r, c.g, c.b)
  const lift = m < 0.04 ? 0.4 * Math.sqrt(m) - m : 0.04
  c.r += lift
  c.g += lift
  c.b += lift
  return c
}

/** versi GLSL untuk warna yang datang dari tekstur */
export const TO_SCENE = /* glsl */ `
vec3 toScene(vec3 c) {
  float m = max(min(c.r, min(c.g, c.b)), 0.0);
  return c + (m < 0.04 ? 0.4 * sqrt(m) - m : 0.04);
}`
