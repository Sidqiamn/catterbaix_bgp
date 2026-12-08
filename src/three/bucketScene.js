/*
 * Adegan 3D ember Terbaix (three.js).
 * Dibuat sekali oleh ProductStory, lalu digambar ulang setiap frame lewat render(V)
 * dengan pose dari stageController (posisi layar, ukuran, putaran, tutup terbuka).
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const FOV = 30;
const FOV_T = Math.tan(THREE.MathUtils.degToRad(FOV) / 2);
const DIST = 1.6;
const BUCKET_H = 0.43;

/* cahaya studio: panel bercahaya yang dipanggang menjadi environment map */
function studio() {
  const s = new THREE.Scene();
  s.background = new THREE.Color('#0b0d2a');
  const tgt = new THREE.Vector3(0, 0.2, 0);
  const mat = (hex, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), side: THREE.DoubleSide, toneMapped: false });
  const panel = (w, h, hex, k, pos, rotX) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat(hex, k));
    m.position.set(pos[0], pos[1], pos[2]);
    if (rotX === undefined) m.lookAt(tgt);
    else m.rotation.x = rotX;
    s.add(m);
  };
  panel(3, 2.5, '#fff6ea', 5, [-2.5, 1.5, 2.5]);
  panel(2.5, 2, '#e8f0ff', 2.6, [3, 1, 1.5]);
  panel(4, 4, '#ffffff', 3, [0, 4, 0], Math.PI / 2);
  panel(4, 1.5, '#ffffff', 2.6, [0.5, 1.2, -3]);
  panel(2.5, 1.5, '#ffffff', 2.2, [-3, 0.8, -2]);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.5, 1, 64), mat('#ffd98a', 1.6));
  ring.scale.setScalar(1.5);
  ring.position.set(-3, 0.6, -1);
  ring.lookAt(tgt);
  s.add(ring);
  panel(6, 6, '#c9d2ff', 0.9, [0, -2, 0], -Math.PI / 2);
  return s;
}

/* bayangan kontak lembut di bawah ember */
function blobTex() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.4, 'rgba(255,255,255,.9)');
  gr.addColorStop(0.5, 'rgba(255,255,255,.5)');
  gr.addColorStop(0.72, 'rgba(255,255,255,.14)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const c01 = (v) => Math.min(1, Math.max(0, v));
const easeInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const easeOut = (x) => 1 - Math.pow(1 - x, 3);

function wasmSupported() {
  try {
    new WebAssembly.Module(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0]));
    return true;
  } catch {
    return false;
  }
}

/**
 * @param {object} o
 * @param {HTMLElement} o.container  elemen tempat canvas ditambahkan
 * @param {{web: string, std: string}} o.models  web = Meshopt (butuh WebAssembly), std = cadangan
 * @param {() => object} o.getView   pose saat ini (untuk gambar pertama)
 * @param {(p: number) => void} [o.onProgress]
 * @param {() => void} [o.onReady]
 * @param {(why: string) => void} [o.onFail]
 */
export function createBucketScene({ container, models, getView, onProgress, onReady, onFail }) {
  let disposed = false;
  const fail = (why, err) => {
    if (err) console.error(err);
    if (!disposed && onFail) onFail(why);
  };

  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
  container.appendChild(canvas);

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (err) {
    canvas.remove();
    fail('webgl', err);
    return { render() {}, bbox: null, dispose() {} };
  }

  const mobile = window.matchMedia('(max-width: 760px), (pointer: coarse)').matches;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.75 : 2));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.18;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const onLost = (e) => {
    e.preventDefault();
    fail('lost');
  };
  canvas.addEventListener('webglcontextlost', onLost);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = studio();
  const env = pmrem.fromScene(envScene, 0, 0.1, 50).texture;
  scene.environment = env;
  pmrem.dispose();
  envScene.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) o.material.dispose();
  });

  const sun = new THREE.DirectionalLight(0xffffff, 1.1);
  sun.position.set(-1.2, 2, 1.4);
  sun.castShadow = true;
  const SM = mobile ? 1024 : 2048;
  sun.shadow.mapSize.set(SM, SM);
  Object.assign(sun.shadow.camera, { left: -0.42, right: 0.42, top: 0.42, bottom: -0.42, near: 0.5, far: 6 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.002;
  sun.target.position.set(0, 0.2, 0);
  scene.add(sun, sun.target);

  const rig = new THREE.Group();
  const floatG = new THREE.Group();
  const spin = new THREE.Group();
  scene.add(rig);
  rig.add(floatG);
  floatG.add(spin);

  const contactMat = new THREE.MeshBasicMaterial({ map: blobTex(), color: 0x1a1f4d, transparent: true, opacity: 0.42, depthWrite: false, toneMapped: false });
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.66), contactMat);
  contact.rotation.x = -Math.PI / 2;
  contact.position.y = 0.0008;
  contact.renderOrder = 1;
  rig.add(contact);

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 30);

  /* tutup: lepas dari bibir ember, terangkat, miring ke belakang dan sedikit berputar */
  let lid = null;
  let lidLast = -1;
  const lidRest = new THREE.Matrix4();
  const LID_PIVOT = new THREE.Vector3(0, 0.367, 0);
  const _a = new THREE.Matrix4(), _b = new THREE.Matrix4(), _c = new THREE.Matrix4(), _m = new THREE.Matrix4();
  function setLid(t) {
    if (!lid || Math.abs(t - lidLast) < 1e-5) return;
    lidLast = t;
    const k = easeInOut(c01((t - 0.1) / 0.9));
    const up = 0.012 * easeOut(c01(t / 0.25)) + 0.17 * k;
    const tilt = -0.46 * easeInOut(c01((t - 0.18) / 0.82));
    _a.makeTranslation(-LID_PIVOT.x, -LID_PIVOT.y, -LID_PIVOT.z);
    _b.makeRotationX(tilt);
    _c.makeRotationY(0.28 * k);
    _m.makeTranslation(LID_PIVOT.x, LID_PIVOT.y + up, LID_PIVOT.z - 0.05 * k).multiply(_c).multiply(_b).multiply(_a).multiply(lidRest);
    _m.decompose(lid.position, lid.quaternion, lid.scale);
  }

  let cw = 0, ch = 0, ready = false;
  const target = new THREE.Vector3();
  const pv = new THREE.Vector3();
  const BOX = [];
  for (const x of [-0.168, 0.168]) for (const z of [-0.168, 0.168]) for (const y of [0, 1]) BOX.push([x, y, z]);

  const api = { bbox: null, render, dispose };

  /** Gambar satu frame. V = { cx, cy, size, yaw, elev, lid, bob } (cx, cy, size relatif terhadap layar) */
  function render(V) {
    if (!ready || disposed) return;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    if (w !== cw || Math.abs(h - ch) > 1) {
      cw = w;
      ch = h;
      renderer.setSize(w, h, false);
    }
    spin.rotation.y = V.yaw;
    floatG.position.y = V.bob;
    setLid(V.lid);
    const s = 1 + V.bob * 9;
    contact.scale.set(s, s, 1);
    contactMat.opacity = 0.42 - V.bob * 9;
    target.set(0, 0.2 + 0.08 * V.lid, 0);
    camera.position.set(0, target.y + DIST * Math.sin(V.elev), DIST * Math.cos(V.elev));
    camera.lookAt(target);
    camera.aspect = cw / ch;
    camera.zoom = (V.size * 2 * DIST * FOV_T) / BUCKET_H;
    camera.setViewOffset(cw, ch, -(V.cx - 0.5) * cw, -(V.cy - 0.5) * ch, cw, ch);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const [x, yy, z] of BOX) {
      pv.set(x, yy ? 0.395 : 0, z).project(camera);
      const sx = (pv.x + 1) * 0.5 * cw, sy = (1 - pv.y) * 0.5 * ch;
      if (sx < x0) x0 = sx;
      if (sx > x1) x1 = sx;
      if (sy < y0) y0 = sy;
      if (sy > y1) y1 = sy;
    }
    api.bbox = { x0, x1, y0, y1 };
  }

  const wasmOK = wasmSupported();
  const loader = new GLTFLoader();
  if (wasmOK) loader.setMeshoptDecoder(MeshoptDecoder);

  const onLoad = async (gltf) => {
    if (disposed) return;
    try {
      const root = gltf.scene;
      const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      root.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = true;
        o.receiveShadow = true;
        const m = o.material;
        for (const k of ['map', 'metalnessMap', 'roughnessMap']) {
          if (m[k]) {
            m[k].anisotropy = aniso;
            renderer.initTexture(m[k]);
          }
        }
        if (m.name === 'Paint_White') {
          m.color.set('#ffffff');
          m.roughness = 0.22;
          m.emissive = new THREE.Color('#ffffff');
          m.emissiveIntensity = 0.06;
        }
      });
      lid = root.getObjectByName('Lid');
      if (lid) {
        lid.updateMatrix();
        lidRest.copy(lid.matrix);
      }
      spin.add(root);
      ready = true;
      render(getView());
      if (renderer.compileAsync) await renderer.compileAsync(scene, camera);
      if (disposed) return;
      render(getView());
      render(getView());
      requestAnimationFrame(() => { if (!disposed && onReady) onReady(); });
    } catch (err) {
      fail('setup', err);
    }
  };

  const urls = wasmOK ? [models.web, models.std] : [models.std];
  const tryLoad = (i) =>
    loader.load(
      urls[i],
      onLoad,
      (e) => { if (!disposed && onProgress) onProgress(e.total ? e.loaded / e.total : e.loaded / 914280); },
      (err) => {
        if (disposed) return;
        if (i + 1 < urls.length) {
          console.warn(`Model 3D tidak bisa dimuat dari ${urls[i]}, mencoba file cadangan.`);
          tryLoad(i + 1);
        } else fail('load', err);
      }
    );
  tryLoad(0);

  function dispose() {
    if (disposed) return;
    disposed = true;
    canvas.removeEventListener('webglcontextlost', onLost);
    scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        for (const m of [].concat(o.material)) {
          for (const v of Object.values(m)) if (v && v.isTexture) v.dispose();
          m.dispose();
        }
      }
    });
    env.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
  }

  return api;
}
