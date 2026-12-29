import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.161.0/build/three.module.js';
import { OrbitControls } from 'https://cdn.jsdelivr.net/npm/three@0.161.0/examples/jsm/controls/OrbitControls.js';

const tg = window.Telegram?.WebApp;
tg?.ready();
tg?.expand();
tg?.setHeaderColor?.('#030207');
tg?.setBackgroundColor?.('#030207');

const mount = document.getElementById('roseMount');
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(36, innerWidth / innerHeight, 0.1, 100);
camera.position.set(0, 0.12, 8.2);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.setClearColor(0x000000, 0);
mount.appendChild(renderer.domElement);

const roseRoot = new THREE.Group();
scene.add(roseRoot);
roseRoot.position.y = -0.02;

// Soft, distant stardust.
const dustCount = 680;
const dustPositions = new Float32Array(dustCount * 3);
for (let i = 0; i < dustCount; i++) {
  const a = Math.random() * Math.PI * 2;
  const r = 2.4 + Math.random() * 4.8;
  dustPositions[i * 3] = Math.cos(a) * r;
  dustPositions[i * 3 + 1] = (Math.random() - 0.5) * 7.2;
  dustPositions[i * 3 + 2] = -2.0 - Math.random() * 2.8;
}
const dustGeo = new THREE.BufferGeometry();
dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
  color: 0xff8bc8, size: 0.018, transparent: true, opacity: 0.34, depthWrite: false
}));
scene.add(dust);

// Tiny tiles carry the personal phrase, so the flower is made of words.
const phrase = 'Я ТЕБЯ ЛЮБЛЮ♥';
const glyphTextures = [0, 1, 2, 3].map((variant) => {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 256, 128);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 31px Arial, sans-serif';
  ctx.shadowBlur = 12;
  ctx.shadowColor = variant % 2 ? '#ff4da6' : '#fff0f8';
  ctx.fillStyle = variant % 2 ? '#ff9acb' : '#fff0f8';
  ctx.fillText(phrase, 128, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  return texture;
});

const palette = [0xff168c, 0xff3d9d, 0xff72b8, 0xffa4d0, 0xffd5e9, 0xfff0f8, 0xb90a68];
const buckets = glyphTextures.map(() => ({ positions: [], starts: [], colors: [], sizes: [] }));

function addParticle(x, y, z, color, size, glyphIndex) {
  const b = buckets[glyphIndex];
  b.positions.push(x, y, z);
  const a = Math.random() * Math.PI * 2;
  const r = 2.6 + Math.random() * 2.0;
  b.starts.push(Math.cos(a) * r, (Math.random() - 0.5) * 4.8, -0.8 + (Math.random() - 0.5) * 2.4);
  const c = new THREE.Color(color);
  b.colors.push(c.r, c.g, c.b);
  b.sizes.push(size);
}

// A petal is a curved fan lying mostly in the XY plane, facing the viewer (+Z).
function petalPoint(u, v, ring, index, count, cfg) {
  const angle = (index / count) * Math.PI * 2 + cfg.offset;
  const spread = cfg.spread * (0.72 + 0.28 * Math.sin(Math.PI * v));
  const theta = angle + (u - 0.5) * spread;
  const inner = cfg.inner + 0.08 * Math.sin(index * 2.1);
  const outer = cfg.outer * (1.0 - 0.12 * Math.pow(Math.abs(u - 0.5) * 2, 2));
  const radius = inner + (outer - inner) * v;
  const x = Math.cos(theta) * radius;
  const y = Math.sin(theta) * radius;
  // A deeper bowl: the middle of each petal rises toward the viewer,
  // while the outer edges curl back. This gives the flower real parallax
  // when the user turns it instead of looking like a flat disc.
  const across = Math.abs(u - 0.5) * 2;
  const cup = 0.48 * Math.sin(Math.PI * v) + 0.28 * (1.0 - across * across);
  const curledLip = 0.34 * Math.pow(v, 2.2) + 0.16 * Math.pow(across, 2.0);
  const sideFold = 0.15 * Math.sin(u * Math.PI * 2 + index * 0.7) * Math.sin(Math.PI * v);
  const z = cfg.depth + cup - curledLip + sideFold;
  return [x, y, z];
}

// Concentric, overlapping petal rings create a full frontal rose head.
const rings = [
  // Inner folded petals, then progressively larger overlapping outer petals.
  { count: 7,  rows: 25, cols: 26, inner: 0.02, outer: 0.62, spread: 1.30, depth: 0.72, offset: 0.08 },
  { count: 9,  rows: 27, cols: 28, inner: 0.18, outer: 1.08, spread: 1.10, depth: 0.36, offset: 0.36 },
  { count: 11, rows: 28, cols: 29, inner: 0.42, outer: 1.52, spread: 0.92, depth: -0.08, offset: 0.08 },
  { count: 13, rows: 27, cols: 29, inner: 0.70, outer: 1.86, spread: 0.76, depth: -0.54, offset: 0.34 },
  // Rear petals sit farther back, creating a thick, sculpted flower head.
  { count: 10, rows: 22, cols: 25, inner: 0.28, outer: 1.48, spread: 1.02, depth: -1.02, offset: 0.20 }
];

for (let ring = 0; ring < rings.length; ring++) {
  const cfg = rings[ring];
  for (let p = 0; p < cfg.count; p++) {
    for (let iy = 0; iy < cfg.rows; iy++) {
      for (let ix = 0; ix < cfg.cols; ix++) {
        const u = (ix + (Math.random() - 0.5) * 0.5) / (cfg.cols - 1);
        const v = (iy + (Math.random() - 0.5) * 0.5) / (cfg.rows - 1);
        if (u < 0 || u > 1 || v < 0 || v > 1) continue;
        const [x, y, z] = petalPoint(u, v, ring, p, cfg.count, cfg);
        const edge = Math.abs(u - 0.5) * 2;
        const pick = Math.random();
        let color;
        if (edge > 0.78 && pick < 0.62) color = 0xffe6f3;
        else if (pick < 0.28) color = palette[0];
        else if (pick < 0.58) color = palette[1 + Math.floor(Math.random() * 2)];
        else if (pick < 0.88) color = palette[3 + Math.floor(Math.random() * 3)];
        else color = palette[6];
        const size = (0.098 + Math.random() * 0.060) * (1.0 - edge * 0.14);
        addParticle(x, y, z, color, size, Math.floor(Math.random() * glyphTextures.length));
      }
    }
  }
}

// Dense spiral heart, visible from the front.
for (let i = 0; i < 1250; i++) {
  const t = (i / 1250) * Math.PI * 9;
  const r = 0.025 + 0.018 * t;
  const x = Math.cos(t) * r;
  const y = Math.sin(t) * r;
  const z = 0.58 + 0.025 * Math.sin(t * 2);
  addParticle(x, y, z, i % 6 === 0 ? 0xffe4f2 : 0xff4ca8, 0.105 + Math.random() * 0.045, i % glyphTextures.length);
}

const materials = [];
for (let gi = 0; gi < buckets.length; gi++) {
  const b = buckets[gi];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(b.positions, 3));
  geometry.setAttribute('aStart', new THREE.Float32BufferAttribute(b.starts, 3));
  geometry.setAttribute('aColor', new THREE.Float32BufferAttribute(b.colors, 3));
  geometry.setAttribute('aSize', new THREE.Float32BufferAttribute(b.sizes, 1));
  const material = new THREE.ShaderMaterial({
    uniforms: { uProgress: { value: 0 }, uTime: { value: 0 }, uGlyph: { value: glyphTextures[gi] } },
    vertexShader: `
      attribute vec3 aStart; attribute vec3 aColor; attribute float aSize;
      uniform float uProgress; uniform float uTime;
      varying vec3 vColor; varying float vAlpha;
      void main() {
        float p = smoothstep(0.0, 1.0, uProgress);
        vec3 pos = mix(aStart, position, p);
        pos.x += sin(uTime * 1.15 + position.y * 2.4) * 0.012 * p;
        pos.y += cos(uTime * 1.05 + position.x * 2.0) * 0.012 * p;
        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(aSize * (590.0 / -mv.z), 2.0, 29.0);
        vColor = aColor;
        vAlpha = smoothstep(0.0, 0.10, uProgress);
      }`,
    fragmentShader: `
      uniform sampler2D uGlyph; varying vec3 vColor; varying float vAlpha;
      void main() {
        vec4 tex = texture2D(uGlyph, gl_PointCoord);
        if (tex.a < 0.10) discard;
        float glow = 0.90 + 0.10 * sin(gl_FragCoord.x * 0.035 + gl_FragCoord.y * 0.025);
        gl_FragColor = vec4(vColor * glow, tex.a * vAlpha);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
  });
  materials.push(material);
  roseRoot.add(new THREE.Points(geometry, material));
}

// A restrained halo behind the flower.
const halo = new THREE.Mesh(
  new THREE.SphereGeometry(1.62, 40, 40),
  new THREE.MeshBasicMaterial({ color: 0xd20a78, transparent: true, opacity: 0.055, side: THREE.BackSide })
);
halo.scale.set(1.0, 1.0, 0.45);
roseRoot.add(halo);

// Real 3D orbit controls: drag with mouse or one finger to inspect the flower.
// Pinch on touch screens and the mouse wheel zoom in/out.
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, -0.02, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.075;
controls.enableRotate = true;
controls.rotateSpeed = 0.72;
controls.enableZoom = true;
controls.zoomSpeed = 0.72;
controls.minDistance = 4.8;
controls.maxDistance = 12.5;
controls.minPolarAngle = 0.18;
controls.maxPolarAngle = Math.PI - 0.18;
controls.autoRotate = true;
controls.autoRotateSpeed = 0.55;
controls.screenSpacePanning = false;
renderer.domElement.style.touchAction = 'none';
renderer.domElement.style.cursor = 'grab';
renderer.domElement.addEventListener('pointerdown', () => {
  controls.autoRotate = false;
  renderer.domElement.style.cursor = 'grabbing';
});
const releasePointer = () => {
  renderer.domElement.style.cursor = 'grab';
  // Resume a gentle turn after the viewer has finished inspecting the rose.
  window.clearTimeout(restartSpinTimer);
  restartSpinTimer = window.setTimeout(() => { controls.autoRotate = true; }, 2200);
};
let restartSpinTimer = 0;
renderer.domElement.addEventListener('pointerup', releasePointer);
renderer.domElement.addEventListener('pointercancel', releasePointer);
renderer.domElement.addEventListener('wheel', () => {
  controls.autoRotate = false;
  window.clearTimeout(restartSpinTimer);
  restartSpinTimer = window.setTimeout(() => { controls.autoRotate = true; }, 2200);
}, { passive: true });

const startTime = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const t = (now - startTime) / 1000;
  const progress = Math.min(1, t / 4.2);
  materials.forEach((m) => {
    m.uniforms.uProgress.value = progress;
    m.uniforms.uTime.value = t;
  });

  // Let OrbitControls update the camera orbit and damped drag movement.
  controls.update();
  roseRoot.rotation.z = Math.sin(t * 0.16) * 0.008;
  const baseScale = 0.98 + Math.min(t / 4.2, 1) * 0.06 + Math.sin(t * 1.05) * 0.007;
  roseRoot.scale.setScalar(baseScale);
  dust.rotation.z = t * 0.008;
  renderer.render(scene, camera);
}
requestAnimationFrame(animate);

function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
}
addEventListener('resize', resize);
