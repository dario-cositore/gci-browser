import { Vector3 } from 'three';
import type { VoxelGrid } from './collision';
import type { InputState } from './input';

// Map units are centimetres.
const GRAVITY = 980;
const WALK = 420;
const SPRINT = 760;
const JUMP = 430;
const FLY = 900;
const TERMINAL = 1500;

export const RADIUS = 38;
export const HEIGHT = 180;
export const EYE = 165;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export class Player {
  readonly position = new Vector3(); // feet
  readonly velocity = new Vector3();
  yaw = 0;
  pitch = 0;
  grounded = false;
  fly = false;

  eyePosition(out = new Vector3()): Vector3 {
    return out.set(this.position.x, this.position.y + EYE, this.position.z);
  }

  update(dt: number, input: InputState, grid: VoxelGrid): void {
    this.yaw -= input.mouseDX * 0.0022;
    this.pitch = clamp(this.pitch - input.mouseDY * 0.0022, -1.5, 1.5);

    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    const wish = new Vector3(
      -sin * ((input.forward ? 1 : 0) - (input.back ? 1 : 0)) + cos * ((input.right ? 1 : 0) - (input.left ? 1 : 0)),
      0,
      -cos * ((input.forward ? 1 : 0) - (input.back ? 1 : 0)) - sin * ((input.right ? 1 : 0) - (input.left ? 1 : 0)),
    );
    if (wish.lengthSq() > 0) wish.normalize();

    if (this.fly) {
      const speed = input.sprint ? FLY * 2.5 : FLY;
      this.velocity.copy(wish).multiplyScalar(speed);
      this.velocity.y = ((input.jump ? 1 : 0) - (input.crouch ? 1 : 0)) * speed;
    } else {
      const speed = input.sprint ? SPRINT : WALK;
      const control = this.grounded ? 1 : 0.25;
      const k = Math.min(1, control * 12 * dt);
      this.velocity.x += (wish.x * speed - this.velocity.x) * k;
      this.velocity.z += (wish.z * speed - this.velocity.z) * k;
      this.velocity.y = Math.max(-TERMINAL, this.velocity.y - GRAVITY * dt);
      if (this.grounded && input.jump) {
        this.velocity.y = JUMP;
        this.grounded = false;
      }
    }

    // substep so a fast fall cannot pass through a thin surface
    const travel = this.velocity.length() * dt;
    const steps = clamp(Math.ceil(travel / 8), 1, 16);
    const sub = dt / steps;
    for (let i = 0; i < steps; i++) {
      this.position.addScaledVector(this.velocity, sub);
      if (!this.fly) this.resolve(grid);
    }
  }

  private resolve(grid: VoxelGrid): void {
    this.grounded = false;
    const spheres = [RADIUS, HEIGHT / 3, (HEIGHT * 2) / 3, HEIGHT - RADIUS];
    const center = new Vector3();
    for (let iter = 0; iter < 4; iter++) {
      let pushed = false;
      for (const y of spheres) {
        center.set(this.position.x, this.position.y + y, this.position.z);
        grid.forEachNear(center, RADIUS, (x0, y0, z0, x1, y1, z1) => {
          const cx = clamp(center.x, x0, x1);
          const cy = clamp(center.y, y0, y1);
          const cz = clamp(center.z, z0, z1);
          const dx = center.x - cx, dy = center.y - cy, dz = center.z - cz;
          const d2 = dx * dx + dy * dy + dz * dz;
          if (d2 >= RADIUS * RADIUS) return;
          if (d2 < 1e-9) {
            // centre inside the voxel: leave by the smallest penetration
            const pens = [
              center.x - x0, x1 - center.x,
              center.y - y0, y1 - center.y,
              center.z - z0, z1 - center.z,
            ];
            let mi = 0;
            for (let i = 1; i < 6; i++) if (pens[i] < pens[mi]) mi = i;
            const sign = mi % 2 === 0 ? -1 : 1;
            const axis = mi >> 1;
            const amount = pens[mi] + RADIUS;
            if (axis === 0) center.x += sign * amount;
            else if (axis === 1) center.y += sign * amount;
            else center.z += sign * amount;
            this.position.copy(center).setY(center.y - y);
            if (axis === 1 && sign > 0) this.grounded = true;
            pushed = true;
            return;
          }
          const d = Math.sqrt(d2);
          const push = (RADIUS - d) / d;
          center.x += dx * push;
          center.y += dy * push;
          center.z += dz * push;
          this.position.copy(center).setY(center.y - y);
          if (dy > 0.4 * d) this.grounded = true;
          pushed = true;
        });
      }
      if (!pushed) break;
    }

    // ground probe: an occupied voxel top just below the feet
    if (!this.grounded) {
      const feet = this.position;
      grid.forEachNear(new Vector3(feet.x, feet.y - 6, feet.z), RADIUS, (x0, _y0, z0, x1, y1, z1) => {
        if (x1 > feet.x - RADIUS && x0 < feet.x + RADIUS &&
            z1 > feet.z - RADIUS && z0 < feet.z + RADIUS &&
            y1 >= feet.y - 14 && y1 <= feet.y + 4) {
          this.grounded = true;
        }
      });
    }
    if (this.grounded && this.velocity.y < 0) this.velocity.y = 0;
  }
}
