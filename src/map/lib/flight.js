/**
 * Lintasan kamera yang zoom dan geser sekaligus (van Wijk & Nuij, "Smooth and efficient zooming and panning", 2003).
 * Untuk jarak jauh kamera naik dulu, melintas, lalu turun; untuk jarak dekat cukup bergeser. Laju yang terlihat tetap,
 * jadi GSAP tinggal memberi easing pada t.
 *
 * a, b: [x, z, w]; x/z titik yang dilihat (km), w lebar bidang pandang (km)
 * hasil: { length, at(t) } dengan at(0) = a dan at(1) = b
 */
export function zoomPath([x0, z0, w0], [x1, z1, w1], rho = 1.4) {
  const dx = x1 - x0
  const dz = z1 - z0
  const d = Math.hypot(dx, dz)
  const r2 = rho * rho
  if (d < Math.max(w0, w1) * 1e-3) {
    const S = Math.log(w1 / w0) / rho
    return { length: Math.abs(S), at: (t) => ({ x: x0 + dx * t, z: z0 + dz * t, w: w0 * Math.exp(rho * S * t) }) }
  }
  const b0 = (w1 * w1 - w0 * w0 + r2 * r2 * d * d) / (2 * w0 * r2 * d)
  const b1 = (w1 * w1 - w0 * w0 - r2 * r2 * d * d) / (2 * w1 * r2 * d)
  const s0 = Math.log(Math.sqrt(b0 * b0 + 1) - b0)
  const s1 = Math.log(Math.sqrt(b1 * b1 + 1) - b1)
  const S = (s1 - s0) / rho
  const c0 = Math.cosh(s0)
  const h0 = Math.sinh(s0)
  return {
    length: S,
    at: (t) => {
      const s = rho * S * t + s0
      const u = (w0 / (r2 * d)) * (c0 * Math.tanh(s) - h0)
      return { x: x0 + dx * u, z: z0 + dz * u, w: (w0 * c0) / Math.cosh(s) }
    },
  }
}

/** selisih sudut terpendek (radian), supaya kamera berputar lewat arah yang dekat */
export const shortestAngle = (from, to) => {
  const d = (to - from) % (2 * Math.PI)
  return d > Math.PI ? d - 2 * Math.PI : d < -Math.PI ? d + 2 * Math.PI : d
}
