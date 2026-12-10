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

const hemi = new THREE.HemisphereLight(0xdfe8ff, 0x33291f, 1.6);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 1.8);
sun.position.set(0.6, 1, 0.4);
scene.add(sun);
const fill = new THREE.DirectionalLight(0x8899aa, 0.7);
fill.position.set(-0.7, -0.4, -0.6);
scene.add(fill);

const box = new THREE.Box3();
const light = new THREE.Vector3(0.5, 0.8, 0.35).normalize();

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

let minY = Infinity, maxY = -Infinity;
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

const pointGeometry = new THREE.BufferGeometry();
pointGeometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
pointGeometry.setAttribute('color', new THREE.BufferAttribute(col, 3));
pointGeometry.computeBoundingSphere();

const points = new THREE.Points(pointGeometry, new THREE.PointsMaterial({
  size: 3, sizeAttenuation: false, vertexColors: true,
}));
scene.add(points);

// ---- map triangles ---------------------------------------------------
// Built by viewer/build_mesh.py: index preserving vertex block plus u32
// global indices, grouped per material.
let mesh = null;
let materialColors = true;
const palette = [];

function materialColor(id) {
  // deterministic spread over the hue circle, stable across runs
  const hue = (id * 0.618033988749895) % 1;
  const color = new THREE.Color();
  color.setHSL(hue, 0.55, 0.55);
  return color;
}

try {
  const info = await (await fetch('./data/acechemical.mesh.json')).json();
  const vres = await fetch('./data/acechemical.mesh-vertices.bin');
  const tres = await fetch('./data/acechemical.triangles.bin');
  if (!vres.ok || !tres.ok) throw new Error('mesh files missing');

  const raw = await vres.arrayBuffer();
  const stride = info.vertexStride / 4;
  const n = info.vertexCount;
  const view = new Float32Array(raw);
  const vpos = new Float32Array(n * 3);
  const vnor = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const o = i * stride;
    const x = view[o], y = view[o + 1], z = view[o + 2];
    // sentinel records are never referenced by a kept triangle, but they
    // would poison the bounding sphere, so park them at the origin
    const ok = Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z) &&
      Math.abs(x) < 1e6 && Math.abs(y) < 1e6 && Math.abs(z) < 1e6;
    vpos[i * 3] = ok ? x : 0;
    vpos[i * 3 + 1] = ok ? y : 0;
    vpos[i * 3 + 2] = ok ? z : 0;
    vnor[i * 3] = ok ? view[o + 3] : 0;
    vnor[i * 3 + 4] = ok ? view[o + 4] : 0;
    vnor[i * 3 + 5] = ok ? view[o + 5] : 1;
  }

  const index = new Uint32Array(await tres.arrayBuffer());
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(vpos, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(vnor, 3));
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  // the point cloud bounds are the real map bounds; computeBoundingSphere
  // would include the parked sentinels at the origin
  geometry.boundingSphere = box.getBoundingSphere(new THREE.Sphere());

  const materials = info.materials.map((m, slot) => {
    palette.push(materialColor(m.id));
    geometry.addGroup(m.first * 3, m.triangles * 3, slot);
    return new THREE.MeshStandardMaterial({
      color: palette[slot], roughness: 0.9, metalness: 0.0,
      side: THREE.DoubleSide,
    });
  });
  mesh = new THREE.Mesh(geometry, materials);
  mesh.visible = false;
  scene.add(mesh);

  stats.dataset.mesh = `${info.triangleCount.toLocaleString()} triangles · ` +
    `${info.materials.length} materials · ${info.vertexCount.toLocaleString()} vertices`;
} catch (e) {
  console.warn('mesh data not available', e);
}

// fit the camera on the point cloud bounds, they cover the whole map.
// the offset is longer than the bounding sphere radius so the camera
// starts outside the geometry, not inside a wall
const center = box.getCenter(new THREE.Vector3());
const size = box.getSize(new THREE.Vector3()).length();
controls.target.copy(center);
camera.position.copy(center).add(new THREE.Vector3(0.55, 0.65, 0.55).normalize().multiplyScalar(size * 0.9));
camera.far = size * 4;
camera.updateProjectionMatrix();
controls.update();

const hud = document.getElementById('hud');
if (mesh) {
  const toggle = document.createElement('button');
  toggle.id = 'toggle';
  toggle.textContent = 'show triangles';
  hud.style.pointerEvents = 'auto';
  hud.appendChild(toggle);
  toggle.addEventListener('click', () => {
    mesh.visible = !mesh.visible;
    points.visible = !mesh.visible;
    toggle.textContent = mesh.visible ? 'show point cloud' : 'show triangles';
    renderStats();
  });

  const colorToggle = document.createElement('button');
  colorToggle.textContent = 'single material';
  hud.appendChild(colorToggle);
  colorToggle.addEventListener('click', () => {
    materialColors = !materialColors;
    mesh.material.forEach((m, i) => {
      m.color.set(materialColors ? palette[i] : 0x9aa4b2);
    });
    colorToggle.textContent = materialColors ? 'single material' : 'material colors';
  });
}

function renderStats() {
  const mode = mesh && mesh.visible ? stats.dataset.mesh : `${count.toLocaleString()} vertices`;
  stats.textContent = `${mode} · ${(buf.byteLength / 1e6).toFixed(1)} MB · ` +
    `bounds ${box.min.x.toFixed(0)}..${box.max.x.toFixed(0)} x ` +
    `${box.min.z.toFixed(0)}..${box.max.z.toFixed(0)} · y ${minY.toFixed(0)}..${maxY.toFixed(0)}`;
}
renderStats();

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

// ---- first person walk ----------------------------------------------
// F or a click on the canvas enters walk mode, WASD moves, Space/C go up
// and down, Shift runs, arrow keys turn when the mouse is not captured,
// Escape or F goes back to the orbit camera. No collision, this is a fly
// through the real geometry.
const walk = { on: false, keys: new Set(), yaw: 0, pitch: 0 };
const walkSpeed = 2200;   // map units per second, the map is in centimetres
const runSpeed = 9000;
const turnSpeed = 1.6;

function setWalk(on) {
  walk.on = on;
  controls.enabled = !on;
  document.body.classList.toggle('walking', on);
  if (on) {
    const e = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ');
    walk.yaw = e.y;
    walk.pitch = e.x;
  } else if (document.pointerLockElement) {
    document.exitPointerLock();
  }
}

renderer.domElement.addEventListener('click', () => {
  if (!walk.on) setWalk(true);
  renderer.domElement.requestPointerLock?.();
});
document.addEventListener('mousemove', (e) => {
  if (!walk.on || document.pointerLockElement !== renderer.domElement) return;
  walk.yaw -= e.movementX * 0.002;
  walk.pitch = Math.max(-Math.PI / 2,
    Math.min(Math.PI / 2, walk.pitch - e.movementY * 0.002));
});
addEventListener('keydown', (e) => {
  walk.keys.add(e.code);
  if (e.code === 'KeyF') setWalk(!walk.on);
  if (e.code === 'Escape') setWalk(false);
});
addEventListener('keyup', (e) => walk.keys.delete(e.code));

const clock = new THREE.Clock();
function walkStep() {
  const dt = Math.min(clock.getDelta(), 0.1);
  if (!walk.on) return;
  const k = walk.keys;
  const turn = (k.has('ArrowLeft') ? 1 : 0) - (k.has('ArrowRight') ? 1 : 0);
  const tilt = (k.has('ArrowUp') ? 1 : 0) - (k.has('ArrowDown') ? 1 : 0);
  walk.yaw += turn * turnSpeed * dt;
  walk.pitch = Math.max(-Math.PI / 2,
    Math.min(Math.PI / 2, walk.pitch + tilt * turnSpeed * dt));
  camera.rotation.set(walk.pitch, walk.yaw, 0, 'YXZ');

  const speed = (k.has('ShiftLeft') || k.has('ShiftRight')) ? runSpeed : walkSpeed;
  const fwd = (k.has('KeyW') ? 1 : 0) - (k.has('KeyS') ? 1 : 0);
  const side = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0);
  const up = (k.has('Space') ? 1 : 0) - (k.has('KeyC') ? 1 : 0);
  if (!fwd && !side && !up) return;
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  const right = new THREE.Vector3().crossVectors(dir, camera.up).normalize();
  const move = dir.multiplyScalar(fwd).addScaledVector(right, side);
  move.y += up;
  if (move.lengthSq() > 0) move.normalize().multiplyScalar(speed * dt);
  camera.position.add(move);
}

const hint = document.createElement('div');
hint.id = 'walkhint';
hint.textContent = 'F or click walks · WASD move · Space/C up and down · Shift run · arrows turn · Esc orbit';
hud.appendChild(hint);

// ---- loop ----------------------------------------------------------
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

renderer.setAnimationLoop(() => {
  walkStep();
  if (!walk.on) controls.update();
  renderer.render(scene, camera);
});

// handy from the console and for automated screenshots
window.viewer = { scene, camera, controls, renderer, mesh, points };
