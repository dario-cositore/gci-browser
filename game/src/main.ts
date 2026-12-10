import * as THREE from 'three';
import { loadWorld, type World } from './world';
import { Player } from './player';
import { Input } from './input';
import { Bot } from './bot';
import { Weapon, type Target } from './weapon';

const hud = document.getElementById('hud')!;
const lock = document.getElementById('lock')!;
const crosshair = document.getElementById('crosshair')!;
const err = document.getElementById('err')!;
const hitmarker = document.getElementById('hitmarker')!;

addEventListener('error', (e) => (err.textContent = String(e.message)));

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0d1117);
scene.fog = new THREE.FogExp2(0x0d1117, 0.00005);

const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 5, 200000);
scene.add(camera);
scene.add(new THREE.HemisphereLight(0xbfd4ff, 0x40342c, 1.4));

const world: World = await loadWorld(
  '/data/acechemical.vertices.bin',
  '/data/acechemical.mesh-vertices.bin',
  '/data/acechemical.triangles.bin',
);
scene.add(world.points);
scene.add(world.mesh);

// Spawn above the highest surface near the map centre on the xz plane.
function findSpawn(w: World): THREE.Vector3 {
  const c = w.bounds.getCenter(new THREE.Vector3());
  let top = -Infinity;
  for (let i = 0; i < w.count; i++) {
    const x = w.positions[i * 3], z = w.positions[i * 3 + 2];
    if ((x - c.x) ** 2 + (z - c.z) ** 2 < 400 * 400) {
      top = Math.max(top, w.positions[i * 3 + 1]);
    }
  }
  if (!Number.isFinite(top)) top = w.bounds.max.y;
  return new THREE.Vector3(c.x, top + 220, c.z);
}

/** Finds a standable air position near a reference point. */
function findStandPos(w: World, near: THREE.Vector3, radius: number): THREE.Vector3 | null {
  const cell = w.grid.cell;
  for (let i = 0; i < 300; i++) {
    const x = near.x + (Math.random() * 2 - 1) * radius;
    const z = near.z + (Math.random() * 2 - 1) * radius;
    const ix = Math.floor(x / cell);
    const iz = Math.floor(z / cell);
    for (let iy = Math.floor((near.y + 500) / cell); iy > Math.floor((near.y - 3000) / cell); iy--) {
      if (w.grid.has(ix, iy, iz)) {
        if (!w.grid.has(ix, iy + 1, iz) && !w.grid.has(ix, iy + 2, iz)) {
          return new THREE.Vector3(x, (iy + 1) * cell + 5, z);
        }
        break;
      }
    }
  }
  return null;
}

const player = new Player();
const spawn = findSpawn(world);
player.position.copy(spawn);
{
  const c = world.bounds.getCenter(new THREE.Vector3());
  player.yaw = Math.atan2(-(c.x - player.position.x), -(c.z - player.position.z));
}

// bots
const botGroup = new THREE.Group();
scene.add(botGroup);
const bots: Bot[] = [];
for (let i = 0; i < 6; i++) {
  const pos = findStandPos(world, spawn, 1600);
  if (pos) bots.push(new Bot(i, world.grid, pos, botGroup));
}

// weapon
const weapon = new Weapon({
  name: 'GCI rifle',
  damage: 25,
  fireInterval: 0.12,
  magSize: 30,
  reloadTime: 1.6,
  range: 8000,
  spread: 0.008,
});

// viewmodel
const gun = new THREE.Group();
const gunBody = new THREE.Mesh(
  new THREE.BoxGeometry(6, 7, 34),
  new THREE.MeshLambertMaterial({ color: 0x2b2f36 }),
);
gunBody.position.set(0, 0, -18);
gun.add(gunBody);
const gunTip = new THREE.Mesh(
  new THREE.CylinderGeometry(1.2, 1.2, 10, 8),
  new THREE.MeshLambertMaterial({ color: 0x14161a }),
);
gunTip.rotation.x = Math.PI / 2;
gunTip.position.set(0, 1, -38);
gun.add(gunTip);
gun.position.set(16, -14, -28);
camera.add(gun);

const muzzle = new THREE.PointLight(0xffc46b, 0, 400);
muzzle.position.set(0, 1, -44);
gun.add(muzzle);

// tracers
interface Tracer { line: THREE.Line; until: number }
const tracers: Tracer[] = [];
const tracerMat = new THREE.LineBasicMaterial({ color: 0xffd27a, transparent: true });

function addTracer(from: THREE.Vector3, to: THREE.Vector3, now: number): void {
  const geo = new THREE.BufferGeometry().setFromPoints([from, to]);
  const line = new THREE.Line(geo, tracerMat.clone());
  scene.add(line);
  tracers.push({ line, until: now + 60 });
}

const input = new Input(renderer.domElement);
let kills = 0;
let hitFlashUntil = 0;
const targets: Target[] = bots;

lock.addEventListener('click', () => {
  renderer.domElement.requestPointerLock();
});
document.addEventListener('pointerlockchange', () => {
  const locked = document.pointerLockElement === renderer.domElement;
  lock.classList.toggle('hidden', locked);
  crosshair.classList.toggle('hidden', !locked);
});

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

const forward = new THREE.Vector3();
const right = new THREE.Vector3();

function tryShoot(nowMs: number): void {
  const now = nowMs / 1000;
  if (!weapon.canFire(now)) {
    if (weapon.ammo === 0) weapon.startReload(now);
    return;
  }
  camera.getWorldDirection(forward);
  right.set(forward.z, 0, -forward.x).normalize();
  const dir = forward.clone()
    .addScaledVector(right, (Math.random() - 0.5) * weapon.cfg.spread)
    .addScaledVector(new THREE.Vector3(0, 1, 0), (Math.random() - 0.5) * weapon.cfg.spread)
    .normalize();

  const origin = camera.position;
  const result = weapon.fire(now, world.grid, origin, dir, targets);
  if (!result) return;
  weapon.markFired(now);

  muzzle.intensity = 12;
  addTracer(origin.clone(), new THREE.Vector3(result.end.x, result.end.y, result.end.z), nowMs);

  if (result.hitTarget) {
    const bot = bots.find((b) => b.id === result.hitTarget!.id);
    if (bot && bot.damage(weapon.cfg.damage, nowMs)) kills++;
    hitFlashUntil = nowMs + 120;
  }
  if (weapon.ammo === 0) weapon.startReload(now);
}

const STEP = 1 / 60;
let acc = 0;
let last = performance.now();
let frames = 0;
let fpsClock = last;
let fps = 0;

function frame(now: number): void {
  now = typeof now === 'number' ? now : performance.now();
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  acc += dt;

  while (acc >= STEP) {
    if (input.consumePress('KeyF')) player.fly = !player.fly;
    if (input.consumePress('KeyM')) {
      world.mesh.visible = !world.mesh.visible;
      world.points.visible = !world.mesh.visible;
    }
    if (input.consumePress('KeyR')) weapon.startReload(now / 1000);
    const state = input.consume();
    if (state.firing) tryShoot(now);
    player.update(STEP, state, world.grid);
    if (player.position.y < world.bounds.min.y - 500) {
      player.position.copy(spawn);
      player.velocity.set(0, 0, 0);
    }
    for (const bot of bots) bot.update(STEP, world.grid, player.position, now);
    weapon.tick(now / 1000);
    acc -= STEP;
  }

  camera.position.copy(player.eyePosition());
  camera.rotation.set(player.pitch, player.yaw, 0, 'YXZ');
  muzzle.intensity = Math.max(0, muzzle.intensity - dt * 600);
  hitmarker.style.opacity = now < hitFlashUntil ? '1' : '0';

  for (let i = tracers.length - 1; i >= 0; i--) {
    if (now > tracers[i].until) {
      scene.remove(tracers[i].line);
      tracers[i].line.geometry.dispose();
      (tracers[i].line.material as THREE.Material).dispose();
      tracers.splice(i, 1);
    }
  }

  renderer.render(scene, camera);

  frames++;
  if (now - fpsClock >= 500) {
    fps = (frames * 1000) / (now - fpsClock);
    frames = 0;
    fpsClock = now;
  }
  const p = player.position;
  hud.innerHTML =
    `<b>GCI browser</b> <span class="dim">M2 · Ace Chemical</span>\n` +
    `<span class="dim">${fps.toFixed(0)} fps · ${world.triangles.toLocaleString()} triangles · ` +
    `${player.fly ? 'FLY' : player.grounded ? 'walk' : 'air'}</span>\n` +
    `pos ${p.x.toFixed(0)} ${p.y.toFixed(0)} ${p.z.toFixed(0)} · kills ${kills}\n` +
    `ammo ${weapon.ammo}/${weapon.cfg.magSize}${weapon.isReloading(now / 1000) ? ' reloading' : ''}\n` +
    `<span class="dim">WASD move · Space jump · Shift sprint · F fly · M mesh · R reload · click to shoot</span>`;
}

renderer.setAnimationLoop(frame);

camera.position.copy(player.eyePosition());
camera.rotation.set(0, 0, 0, 'YXZ');
renderer.render(scene, camera);
