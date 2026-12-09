import * as THREE from 'three';
import { buildArena } from './arena';
import { SurvivorPlayer } from './player';
import { ThirdPersonCamera } from './camera';
import { Input } from '../input';

const hud = document.getElementById('hud')!;
const lock = document.getElementById('lock')!;
const err = document.getElementById('err')!;

addEventListener('error', (e) => (err.textContent = String(e.message)));

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b0e13);
scene.fog = new THREE.FogExp2(0x0b0e13, 0.00006);

const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 5, 200000);

scene.add(new THREE.HemisphereLight(0xcfe0ff, 0x3a2f24, 1.6));
const sun = new THREE.DirectionalLight(0xffe2b8, 1.6);
sun.position.set(3000, 6000, 2000);
scene.add(sun);

const arena = buildArena();
scene.add(arena.group);

const player = new SurvivorPlayer(arena);
scene.add(player.group);

const cam = new ThirdPersonCamera();
const input = new Input(renderer.domElement);

lock.addEventListener('click', () => renderer.domElement.requestPointerLock());
document.addEventListener('pointerlockchange', () => {
  lock.classList.toggle('hidden', document.pointerLockElement === renderer.domElement);
});

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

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
    const state = input.consume();
    player.update(STEP, state, arena, cam.yaw);
    cam.update(camera, player.position, state);
    acc -= STEP;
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
    `<b>Gotham City Survivor</b> <span class="dim">S1 · arena</span>\n` +
    `<span class="dim">${fps.toFixed(0)} fps · pos ${p.x.toFixed(0)} ${p.z.toFixed(0)}</span>\n` +
    `<span class="dim">WASD move · mouse orbit · click to lock mouse</span>`;
}

renderer.setAnimationLoop(frame);
cam.update(camera, player.position, input.consume());
renderer.render(scene, camera);
