import * as THREE from 'three';
import { OrbitControls } from './vendor/three/OrbitControls.js';

const app = document.getElementById('app');
const stats = document.getElementById('stats');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0d1117);

const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 1, 500000);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;

// ---- map point cloud -------------------------------------------------
const res = await fetch('./data/acechemical.vertices.bin');
if (!res.ok) {
  stats.textContent = 'missing data, run: python3 viewer/build_data.py';
  throw new Error('no vertex data');
}
const buf = await res.arrayBuffer();
const count = buf.byteLength / 24;
const src = new Float32Array(buf);
const pos = new Float32Array(count * 3);
const col = new Float32Array(count * 3);

const light = new THREE.Vector3(0.5, 0.8, 0.35).normalize();
let minY = Infinity, maxY = -Infinity;
const box = new THREE.Box3();
for (let i = 0; i < count; i++) {
  const x = src[i * 6], y = src[i * 6 + 1], z = src[i * 6 + 2];
  const nx = src[i * 6 + 3], ny = src[i * 6 + 4], nz = src[i * 6 + 5];
  pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
  box.expandByPoint(new THREE.Vector3(x, y, z));
  if (y < minY) minY = y;
  if (y > maxY) maxY = y;
  const d = Math.max(0, nx * light.x + ny * light.y + nz * light.z);
  const c = 0.12 + 0.88 * d;
  const h = Math.min(1, Math.max(0, (y - -2000) / 4000));
  col[i * 3] = c * (0.55 + 0.35 * h);
  col[i * 3 + 1] = c * (0.7 + 0.15 * h);
  col[i * 3 + 2] = c * (0.95 - 0.3 * h);
}

const geometry = new THREE.BufferGeometry();
geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
geometry.setAttribute('color', new THREE.BufferAttribute(col, 3));
geometry.computeBoundingSphere();

const points = new THREE.Points(geometry, new THREE.PointsMaterial({
  size: 3, sizeAttenuation: false, vertexColors: true,
}));
scene.add(points);

const center = box.getCenter(new THREE.Vector3());
const size = box.getSize(new THREE.Vector3()).length();
controls.target.copy(center);
camera.position.copy(center).add(new THREE.Vector3(0.5, 0.6, 0.5).multiplyScalar(size * 0.45));
controls.update();

stats.textContent =
  `${count.toLocaleString()} vertices · ${(buf.byteLength / 1e6).toFixed(1)} MB · ` +
  `bounds ${box.min.x.toFixed(0)}..${box.max.x.toFixed(0)} x ` +
  `${box.min.z.toFixed(0)}..${box.max.z.toFixed(0)} · y ${minY.toFixed(0)}..${maxY.toFixed(0)}`;

// ---- texture gallery ------------------------------------------------
try {
  const gallery = await (await fetch('./data/textures/gallery.json')).json();
  const holder = document.getElementById('gallery');
  for (const item of gallery) {
    const fig = document.createElement('figure');
    const img = document.createElement('img');
    img.src = './data/textures/' + item.file;
    img.alt = item.name;
    const cap = document.createElement('figcaption');
    cap.textContent = item.name;
    fig.append(img, cap);
    holder.appendChild(fig);
  }
} catch { /* gallery is optional */ }

// ---- loop ----------------------------------------------------------
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

renderer.setAnimationLoop(() => {
  controls.update();
  renderer.render(scene, camera);
});
