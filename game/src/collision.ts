import { Vector3 } from 'three';

/**
 * Solid occupancy grid voxelized from the map point cloud, used for
 * capsule collision. Voxel size is in map units (centimetres).
 */
export class VoxelGrid {
  readonly cell: number;
  private readonly occupied = new Set<number>();

  constructor(points: Float32Array, cell = 50) {
    this.cell = cell;
    const count = points.length / 3;
    for (let i = 0; i < count; i++) {
      const key = this.keyFor(points[i * 3], points[i * 3 + 1], points[i * 3 + 2]);
      this.occupied.add(key);
    }
  }

  private index(v: number): number {
    return Math.floor(v / this.cell);
  }

  private key(ix: number, iy: number, iz: number): number {
    return ((ix + 512) << 20) | ((iy + 512) << 10) | (iz + 512);
  }

  private keyFor(x: number, y: number, z: number): number {
    return this.key(this.index(x), this.index(y), this.index(z));
  }

  /** True when the voxel with these indices is occupied. */
  has(ix: number, iy: number, iz: number): boolean {
    return this.occupied.has(this.key(ix, iy, iz));
  }

  /**
   * Calls fn(minX, minY, minZ, maxX, maxY, maxZ) for every occupied voxel
   * whose box overlaps the cube around p with the given radius.
   */
  forEachNear(
    p: Vector3,
    radius: number,
    fn: (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => void,
  ): void {
    const c = this.cell;
    const ix0 = this.index(p.x - radius), ix1 = this.index(p.x + radius);
    const iy0 = this.index(p.y - radius), iy1 = this.index(p.y + radius);
    const iz0 = this.index(p.z - radius), iz1 = this.index(p.z + radius);
    for (let ix = ix0; ix <= ix1; ix++) {
      for (let iy = iy0; iy <= iy1; iy++) {
        for (let iz = iz0; iz <= iz1; iz++) {
          if (!this.occupied.has(this.key(ix, iy, iz))) continue;
          fn(ix * c, iy * c, iz * c, (ix + 1) * c, (iy + 1) * c, (iz + 1) * c);
        }
      }
    }
  }
}
