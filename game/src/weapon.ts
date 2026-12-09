import { raycastVoxels, raySphere, type RayHit } from './raycast';
import type { VoxelGrid } from './collision';

export interface WeaponConfig {
  name: string;
  damage: number;
  fireInterval: number; // seconds
  magSize: number;
  reloadTime: number;
  range: number;
  spread: number; // radians
}

export interface FireResult {
  hitWall: RayHit | null;
  hitTarget: { id: number; distance: number } | null;
  end: { x: number; y: number; z: number };
}

export interface Target {
  id: number;
  center: { x: number; y: number; z: number };
  radius: number;
  alive: boolean;
}

export class Weapon {
  readonly cfg: WeaponConfig;
  ammo: number;
  private nextFire = 0;
  private reloadEnd = 0;

  constructor(cfg: WeaponConfig) {
    this.cfg = cfg;
    this.ammo = cfg.magSize;
  }

  isReloading(now: number): boolean {
    return now < this.reloadEnd;
  }

  canFire(now: number): boolean {
    return now >= this.nextFire && !this.isReloading(now) && this.ammo > 0;
  }

  startReload(now: number): void {
    if (this.isReloading(now) || this.ammo === this.cfg.magSize) return;
    this.reloadEnd = now + this.cfg.reloadTime;
    this.nextFire = Math.max(this.nextFire, this.reloadEnd);
  }

  /** Completes a reload once its time has passed. */
  tick(now: number): void {
    if (this.ammo < this.cfg.magSize && now >= this.reloadEnd && this.nextFire <= now + this.cfg.fireInterval) {
      this.ammo = this.cfg.magSize;
    }
  }

  /**
   * Fires one ray. Returns where it ended and what it hit. The caller
   * advances the cooldown with markFired().
   */
  fire(
    now: number,
    grid: VoxelGrid,
    origin: { x: number; y: number; z: number },
    dir: { x: number; y: number; z: number },
    targets: Target[],
  ): FireResult | null {
    if (!this.canFire(now)) return null;

    const wall = raycastVoxels(
      (ix, iy, iz) => grid.has(ix, iy, iz),
      origin.x, origin.y, origin.z,
      dir.x, dir.y, dir.z,
      grid.cell,
      this.cfg.range,
    );

    let hitTarget: FireResult['hitTarget'] = null;
    let best = wall ? wall.t : this.cfg.range;
    for (const t of targets) {
      if (!t.alive) continue;
      const d = raySphere(
        origin.x, origin.y, origin.z,
        dir.x, dir.y, dir.z,
        t.center.x, t.center.y, t.center.z, t.radius,
      );
      if (d !== null && d < best) {
        best = d;
        hitTarget = { id: t.id, distance: d };
      }
    }

    return {
      hitWall: hitTarget ? null : wall,
      hitTarget,
      end: {
        x: origin.x + dir.x * best,
        y: origin.y + dir.y * best,
        z: origin.z + dir.z * best,
      },
    };
  }

  markFired(now: number): void {
    this.nextFire = now + this.cfg.fireInterval;
    this.ammo--;
  }
}
