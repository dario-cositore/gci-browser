import { BoxGeometry, CapsuleGeometry, Group, Mesh, MeshLambertMaterial, Vector3 } from 'three';
import type { Arena } from './arena';
import type { InputState } from '../input';

const RADIUS = 40;
const SPEED = 520;
const BODY_HEIGHT = 130;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** S1 survivor player: camera-relative movement with circle vs box collision. */
export class SurvivorPlayer {
  readonly position = new Vector3();
  readonly group = new Group();
  facing = 0;

  constructor(arena: Arena) {
    this.position.copy(arena.spawn);
    const body = new Mesh(
      new CapsuleGeometry(RADIUS, BODY_HEIGHT - RADIUS * 2, 4, 12),
      new MeshLambertMaterial({ color: 0xc44b32 }),
    );
    body.position.y = BODY_HEIGHT / 2;
    this.group.add(body);
    const mask = new Mesh(
      new BoxGeometry(46, 14, 6),
      new MeshLambertMaterial({ color: 0x14161a }),
    );
    mask.position.set(0, BODY_HEIGHT - 24, -RADIUS - 1);
    this.group.add(mask);
    this.sync();
  }

  update(dt: number, input: InputState, arena: Arena, cameraYaw: number): void {
    const fwd = new Vector3(-Math.sin(cameraYaw), 0, -Math.cos(cameraYaw));
    const right = new Vector3(Math.cos(cameraYaw), 0, -Math.sin(cameraYaw));
    const wish = new Vector3()
      .addScaledVector(fwd, (input.forward ? 1 : 0) - (input.back ? 1 : 0))
      .addScaledVector(right, (input.right ? 1 : 0) - (input.left ? 1 : 0));
    if (wish.lengthSq() > 0) {
      wish.normalize();
      this.facing = Math.atan2(wish.x, wish.z);
      this.position.addScaledVector(wish, SPEED * dt);
      this.collide(arena);
    }
    this.sync();
  }

  private collide(arena: Arena): void {
    for (const box of arena.colliders) {
      const cx = clamp(this.position.x, box.min.x, box.max.x);
      const cz = clamp(this.position.z, box.min.z, box.max.z);
      const dx = this.position.x - cx;
      const dz = this.position.z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 >= RADIUS * RADIUS) continue;
      if (d2 > 1e-9) {
        const d = Math.sqrt(d2);
        const push = (RADIUS - d) / d;
        this.position.x += dx * push;
        this.position.z += dz * push;
      } else {
        this.position.z = box.max.z + RADIUS;
      }
    }
    const pad = RADIUS + 10;
    this.position.x = clamp(this.position.x, arena.boundMin + pad, arena.boundMax - pad);
    this.position.z = clamp(this.position.z, arena.boundMin + pad, arena.boundMax - pad);
  }

  private sync(): void {
    this.group.position.copy(this.position);
    this.group.rotation.y = this.facing;
  }
}
