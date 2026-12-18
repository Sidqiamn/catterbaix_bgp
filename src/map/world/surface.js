import {
  Color, DataTexture, FrontSide, LinearFilter, LinearMipmapLinearFilter, MeshPhysicalMaterial, MeshStandardMaterial, RedFormat, RepeatWrapping,
  RGBAFormat, Vector2, Vector4,
} from 'three'
import { CONFIG, worldFile } from '../config'
import { boundsToWorldRect } from '../lib/geo'
import { loadImageTexture, disposeTexture } from '../lib/textures'
import { TO_SCENE } from '../lib/tone'

/**
 * Permukaan bumi: satu set tekstur dan rumus yang dipakai bersama oleh darat (Terrain) dan laut (Water), supaya garis pantai,
 * warna, dan cahayanya selalu cocok di kedua sisi. Semua diambil dari posisi dunia (km), bukan dari UV mesh.
 *
 *   darat.webp   warna darat dari citra satelit (NASA Blue Marble)
 *   pantai.webp  jarak ke garis pantai, + di darat / - di laut: pantai tetap tajam di semua tingkat zoom
 *   relief.webp  lereng timur-barat, lereng utara-selatan, dan ambient occlusion (elevasi NASA/GEBCO)
 *   laut.webp    kedalaman, jarak dari pantai, dan bayangan relief dasar laut (NOAA ETOPO 2022)
 *   sekitar*.webp  hal yang sama untuk wilayah di luar kotak data, lebih kasar
 *
 * relief/laut/sekitar_laut berisi tiga bidang abu-abu yang ditumpuk (rows = [baris, baris pengaman]).
 */
const blank = new DataTexture(new Uint8Array([120, 140, 90, 255]), 1, 1, RGBAFormat)
blank.needsUpdate = true

/** butiran halus berulang (dibuat sekali): memberi tekstur pada citra 500 m/piksel saat kamera sangat dekat */
function makeGrain(n = 256) {
  let seed = 7
  const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296
  const a = Float32Array.from({ length: n * n }, rnd)
  const d = new Uint8Array(n * n)
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const at = (i, j) => a[((y + j + n) % n) * n + ((x + i + n) % n)]
      const v = at(0, 0) * 0.4 + (at(1, 0) + at(-1, 0) + at(0, 1) + at(0, -1)) * 0.1 + (at(1, 1) + at(-1, -1) + at(1, -1) + at(-1, 1)) * 0.05
      d[y * n + x] = Math.max(0, Math.min(255, (0.5 + (v - 0.5) * 2.2) * 255))
    }
  }
  const t = new DataTexture(d, n, n, RedFormat)
  t.wrapS = t.wrapT = RepeatWrapping
  t.magFilter = LinearFilter
  t.minFilter = LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.needsUpdate = true
  return t
}

const rowsToFrac = ([rows, guard]) => new Vector2(guard / (rows + 2 * guard), rows / (rows + 2 * guard))

export const surface = {
  uDarat: { value: blank },
  uPantai: { value: blank },
  uRelief: { value: blank },
  uLaut: { value: blank },
  uSekDarat: { value: blank },
  uSekLaut: { value: blank },
  uBox: { value: new Vector4(0, 0, 1, 1) }, // x barat, z utara, x timur, z selatan (km)
  uSekBox: { value: new Vector4(0, 0, 1, 1) },
  uRows: { value: new Vector4() }, // relief.xy, laut.zw
  uSekRows: { value: new Vector2() },
  uSlope: { value: 1 }, // pengali lereng = exaggeration yang sedang dipakai (Director)
  uKmPx: { value: 4 }, // km per piksel layar di titik yang dilihat (Director)
  uTime: { value: 0 },
}

/** muat semua tekstur dasar; mengembalikan fungsi untuk melepas memorinya */
export async function loadSurface(world, gl, quality, signal) {
  const { base, around } = world
  // perangkat kecil memakai versi setengah ukuran: hemat memori, unduhannya sama
  const maxSize = Math.min(gl.capabilities.maxTextureSize, quality === 'low' ? 4096 : 8192)
  const anisotropy = Math.min(quality === 'low' ? 4 : 8, gl.capabilities.getMaxAnisotropy())
  const img = (f, o) => loadImageTexture(worldFile(f), { maxSize, anisotropy, signal, ...o })
  const [darat, pantai, relief, laut, sekDarat, sekLaut] = await Promise.all([
    img(base.darat),
    img(base.pantai, { data: true }),
    img(base.relief, { data: true }),
    img(base.laut, { data: true }),
    img(around.darat),
    img(around.laut, { data: true }),
  ])
  surface.uDarat.value = darat
  surface.uPantai.value = pantai
  surface.uRelief.value = relief
  surface.uLaut.value = laut
  surface.uSekDarat.value = sekDarat
  surface.uSekLaut.value = sekLaut
  surface.uBox.value.set(...boundsToWorldRect(base.bbox))
  surface.uSekBox.value.set(...boundsToWorldRect(around.bbox))
  const a = rowsToFrac(base.relief_rows)
  const b = rowsToFrac(base.laut_rows)
  surface.uRows.value.set(a.x, a.y, b.x, b.y)
  surface.uSekRows.value.copy(rowsToFrac(around.rows))
  return () => {
    for (const u of [surface.uDarat, surface.uPantai, surface.uRelief, surface.uLaut, surface.uSekDarat, surface.uSekLaut]) {
      disposeTexture(u.value)
      u.value = blank
    }
  }
}

const COMMON = /* glsl */ `
varying vec3 vWP;
uniform sampler2D uDarat, uPantai, uRelief;
uniform vec4 uBox, uRows;
uniform float uSlope, uKmPx, uTime;
${TO_SCENE}
vec2 boxUv(vec4 box, vec2 p) { return (p - box.xy) / (box.zw - box.xy); }
// bidang ke-i (0..2) dari gambar yang ditumpuk tiga
float plane(sampler2D t, vec2 uv, float i, vec2 g) { return texture2D(t, vec2(uv.x, (i + g.x + clamp(uv.y, 0.0, 1.0) * g.y) / 3.0)).r; }
// versi dengan turunan eksplisit, supaya boleh dibaca di dalam percabangan (bagian yang tidak perlu dilewati GPU)
float planeG(sampler2D t, vec2 uv, vec2 dx, vec2 dy, float i, vec2 g) {
  vec2 k = vec2(1.0, g.y / 3.0);
  return textureGrad(t, vec2(uv.x, (i + g.x + clamp(uv.y, 0.0, 1.0) * g.y) / 3.0), dx * k, dy * k).r;
}
float coastKm(vec2 uv) { return (texture2D(uPantai, uv).r * 255.0 - 128.0) * (6.0 / 127.0); }
vec2 slopeAt(vec2 uv) {
  vec2 s = vec2(plane(uRelief, uv, 0.0, uRows.xy), plane(uRelief, uv, 1.0, uRows.xy)) * 2.0 - 1.0;
  return sign(s) * s * s * 0.45;
}
vec3 slopeNormal(vec2 s) { return normalize(vec3(-s.x * uSlope, 1.0, -s.y * uSlope)); }
`

const VERT = (sh, lift) => {
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
    .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
    .replace('#include <begin_vertex>', `vec3 transformed = vec3(position);\ntransformed.y += ${lift};`)
    .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;')
}
// normal dari tekstur lereng, bukan dari segitiga: relief tetap rinci walau mesh-nya memakai LOD kasar
const NORMAL = /* glsl */ `
float faceDirection = 1.0;
vec3 normal = normalize((viewMatrix * vec4(wNormal, 0.0)).xyz);
vec3 nonPerturbedNormal = normal;`
const AO = /* glsl */ `#include <aomap_fragment>
reflectedLight.indirectDiffuse *= ao;
reflectedLight.directDiffuse *= mix(1.0, ao, 0.4);`

let grain = null
/** material PBR darat untuk satu petak relief; `hi` = uniform citra resolusi tinggi petak itu */
export function createLandMaterial(hi) {
  const m = new MeshStandardMaterial({ roughness: 0.94, metalness: 0, transparent: true, side: FrontSide })
  m.shadowSide = FrontSide
  grain ??= makeGrain()
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, surface, hi, { uGrain: { value: grain } })
    VERT(sh, '0.012') // sedikit di atas muka laut supaya dataran rendah tidak berebut kedalaman dengan laut
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${COMMON}
uniform sampler2D uHi, uGrain; uniform vec4 uHiBox; uniform float uHiFade;
// Catmull-Rom 5 sampel: citra yang diperbesar tetap tajam, tanpa pola kotak bilinear
vec3 sharp(sampler2D t, vec2 uv) {
  vec2 size = vec2(textureSize(t, 0)), p = uv * size, c = floor(p - 0.5) + 0.5, f = p - c;
  vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f)), w1 = 1.0 + f * f * (-2.5 + 1.5 * f), w3 = f * f * (-0.5 + 0.5 * f), w2 = 1.0 - w0 - w1 - w3;
  vec2 w12 = w1 + w2, p12 = (c + w2 / w12) / size, p0 = (c - 1.0) / size, p3 = (c + 2.0) / size;
  vec4 r = vec4(texture2D(t, vec2(p12.x, p0.y)).rgb, 1.0) * w12.x * w0.y + vec4(texture2D(t, vec2(p0.x, p12.y)).rgb, 1.0) * w0.x * w12.y
         + vec4(texture2D(t, p12).rgb, 1.0) * w12.x * w12.y + vec4(texture2D(t, vec2(p3.x, p12.y)).rgb, 1.0) * w3.x * w12.y
         + vec4(texture2D(t, vec2(p12.x, p3.y)).rgb, 1.0) * w12.x * w3.y;
  return max(r.rgb / r.a, 0.0);
}`)
      .replace('#include <map_fragment>', /* glsl */ `
vec2 uv = boxUv(uBox, vWP.xz);
float sd = coastKm(uv), aa = max(fwidth(sd) * 0.75, 0.02);
diffuseColor.a = smoothstep(-aa, aa, sd);
if (diffuseColor.a < 0.004) discard;
vec3 alb = texture2D(uDarat, uv).rgb;
if (uHiFade > 0.0) {
  vec3 hi = sharp(uHi, boxUv(uHiBox, vWP.xz));
  alb = mix(alb, hi, uHiFade);
}
float close = 1.0 - smoothstep(0.15, 0.4, uKmPx);
if (close > 0.0) {
  float gr = texture2D(uGrain, vWP.xz / 41.0).r * 0.6 + texture2D(uGrain, vWP.xz / 13.0 + 0.37).r * 0.4 - 0.5;
  alb *= 1.0 + gr * 0.3 * close;
}
diffuseColor.rgb = toScene(alb);
float ao = plane(uRelief, uv, 2.0, uRows.xy);
vec3 wNormal = slopeNormal(slopeAt(uv));`)
      .replace('#include <normal_fragment_begin>', NORMAL)
      .replace('#include <normal_fragment_maps>', '')
      .replace('#include <aomap_fragment>', AO)
  }
  m.customProgramCacheKey = () => 'peta-darat-1'
  return m
}

/**
 * Laut (material fisik, indeks bias air 1,33): warna badan air dari kedalaman nyata, relief dasar laut, kilau toska tipis di
 * pantai, riak halus, pantulan langit dan matahari. Bidang yang sama juga menggambar daratan datar di luar kotak relief.
 */
export function createSeaMaterial(rippleTexture) {
  const o = CONFIG.ocean
  const own = {
    uLaut: surface.uLaut,
    uSekDarat: surface.uSekDarat,
    uSekLaut: surface.uSekLaut,
    uSekBox: surface.uSekBox,
    uSekRows: surface.uSekRows,
    uRipple: { value: rippleTexture },
    uStopC: { value: o.stops.map(([hex]) => new Color(hex)) },
    uStopX: { value: o.stops.map(([, m]) => Math.log(1 + m)) },
    uShore: { value: new Color(o.shore.color) },
    uShoreP: { value: new Vector2(o.shore.widthKm, o.shore.strength) },
    uFloor: { value: o.floorRelief },
    uRippleAmp: { value: o.ripple },
    uSeaRough: { value: o.roughness },
  }
  const n = o.stops.length
  const m = new MeshPhysicalMaterial({ roughness: o.roughness, metalness: 0, ior: 1.333, specularIntensity: o.reflection })
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, surface, own)
    VERT(sh, '0.0')
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${COMMON}
uniform sampler2D uLaut, uSekDarat, uSekLaut, uRipple;
uniform vec4 uSekBox; uniform vec2 uSekRows, uShoreP;
uniform vec3 uStopC[${n}], uShore; uniform float uStopX[${n}], uFloor, uRippleAmp, uSeaRough;
vec3 depthColor(float x) {
  vec3 c = uStopC[0];
  for (int i = 0; i < ${n - 1}; i++) {
    float t = clamp((x - uStopX[i]) / (uStopX[i + 1] - uStopX[i]), 0.0, 1.0);
    c = mix(c, uStopC[i + 1], mix(t, t * t * (3.0 - 2.0 * t), 0.4));
  }
  return c;
}
// riak: dua skala yang saling memudar mengikuti zoom, jadi polanya tidak "berenang" saat kamera bergerak
vec2 ripple(vec2 p) {
  float l = log2(max(uKmPx, 0.02) * 150.0), f = fract(l), s = exp2(-floor(l));
  vec2 d = vec2(uTime * 0.011, uTime * 0.007);
  vec2 a = texture2D(uRipple, p * s + d).xy + texture2D(uRipple, p * s * 1.83 - d.yx).xy;
  vec2 b = texture2D(uRipple, p * s * 0.5 + d).xy + texture2D(uRipple, p * s * 0.915 - d.yx).xy;
  return (mix(a, b, f) - 1.0) * 8.0;
}`)
      .replace('#include <map_fragment>', /* glsl */ `
vec2 uv = boxUv(uBox, vWP.xz), uf = boxUv(uSekBox, vWP.xz);
vec2 e = min(uv, 1.0 - uv), ef = min(uf, 1.0 - uf);
float inBox = smoothstep(0.0, 0.03, min(e.x * 2.15, e.y));       // peralihan halus ke wilayah sekitar
float inFar = smoothstep(0.0, 0.06, min(ef.x * 1.5, ef.y));
const float LN = 9.30574;                                          // ln(1 + 11000 m)
vec2 dx = dFdx(uv), dy = dFdy(uv), fx = dFdx(uf), fy = dFdy(uf);
float x = 8.6, sd = -30.0, fl = 0.0, off = 400.0, ao = 1.0;        // laut lepas
vec2 slope = vec2(0.0);
vec3 alb = vec3(0.0);
if (inBox < 1.0 && inFar > 0.0) {
  x = mix(x, planeG(uSekLaut, uf, fx, fy, 0.0, uSekRows) * LN, inFar);
  sd = mix(sd, (planeG(uSekLaut, uf, fx, fy, 1.0, uSekRows) * 255.0 - 128.0) * (30.0 / 127.0), inFar);
  fl = (planeG(uSekLaut, uf, fx, fy, 2.0, uSekRows) * 255.0 - 128.0) / 120.0 * inFar;
  alb = textureGrad(uSekDarat, uf, fx, fy).rgb;
  off = max(-sd, 0.0);
  off = mix(off, 400.0, smoothstep(18.0, 29.0, off)); // data jarak berhenti di 30 km: anggap laut lepas
}
if (inBox > 0.0) {
  float g = planeG(uLaut, uv, dx, dy, 1.0, uRows.zw);
  sd = mix(sd, (textureGrad(uPantai, uv, dx, dy).r * 255.0 - 128.0) * (6.0 / 127.0), inBox);
  x = mix(x, planeG(uLaut, uv, dx, dy, 0.0, uRows.zw) * LN, inBox);
  fl = mix(fl, (planeG(uLaut, uv, dx, dy, 2.0, uRows.zw) * 255.0 - 128.0) / 120.0, inBox);
  g = g * g * 60.0;
  off = mix(off, mix(g, 400.0, smoothstep(36.0, 58.0, g)), inBox);
  if (sd > -1.0) { // daratan datar di bawah relief dan pulau kecil tanpa relief
    alb = mix(alb, textureGrad(uDarat, uv, dx, dy).rgb, inBox);
    slope = inBox * vec2(planeG(uRelief, uv, dx, dy, 0.0, uRows.xy), planeG(uRelief, uv, dx, dy, 1.0, uRows.xy)) * 2.0 - inBox;
    slope = sign(slope) * slope * slope * 0.45;
    ao = mix(1.0, planeG(uRelief, uv, dx, dy, 2.0, uRows.xy), inBox);
  }
}
float aa = max(fwidth(sd) * 0.75, 0.02), land = smoothstep(-aa, aa, sd);
// warna badan air: gradasi kedalaman, lalu relief dasar laut (makin dalam makin terbaca), lalu tepian toska
vec3 sea = depthColor(x);
float reach = max(uShoreP.x, uKmPx * 1.6);
float rim = exp(-off / reach) * uShoreP.y * mix(1.0, 0.45, smoothstep(5.0, 7.6, x));
sea = mix(sea, uShore, rim);
sea *= exp(fl * uFloor * mix(0.45, 1.0, smoothstep(3.9, 7.6, x)));
// garis buih tipis, hanya terbaca saat dekat
float foam = (1.0 - smoothstep(0.0, 0.55, off)) * (1.0 - smoothstep(0.25, 0.9, uKmPx)) * 0.35;
sea = mix(sea, vec3(0.62, 0.78, 0.78), foam);
vec3 body = toScene(sea), ground = toScene(alb);
// sebagian besar warna laut adalah cahaya yang dihamburkan dari dalam air; sisanya ikut terang-gelap matahari dan bayangan
diffuseColor.rgb = mix(body * 0.38, ground, land);
vec3 glow = body * 0.62 * (1.0 - land);
vec2 rp = ripple(vWP.xz) * uRippleAmp;
vec3 wNormal = normalize(mix(vec3(rp.x, 1.0, rp.y), slopeNormal(slope), land));
ao = mix(1.0, ao, land);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(uSeaRough, 0.95, land);')
      .replace('#include <normal_fragment_begin>', NORMAL)
      .replace('#include <normal_fragment_maps>', '')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += glow;')
      // pantulan langit dan matahari di air: tipis dan kebiruan, supaya laut dalam tidak pernah tampak abu-abu
      .replace('#include <aomap_fragment>', `${AO}
vec3 sheen = mix(vec3(0.34, 0.68, 1.0), vec3(1.0), land);
reflectedLight.directSpecular *= sheen * mix(0.12, 1.0, land);
reflectedLight.indirectSpecular *= sheen;`)
  }
  m.customProgramCacheKey = () => 'peta-laut-1'
  return m
}
