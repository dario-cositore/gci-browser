/**
 * Voxel grid ray traversal (Amanatides and Woo), dependency-free so it
 * can be unit-tested without the renderer.
 */
export interface RayHit {
  t: number;
  ix: number;
  iy: number;
  iz: number;
}

/**
 * Casts a ray from (ox, oy, oz) along the unit direction (dx, dy, dz)
 * against a voxel grid of the given cell size. Returns the first solid
 * voxel crossed, or null. The starting voxel is not tested, so a shooter
 * standing inside a wall edge cannot hit itself.
 */
export function raycastVoxels(
  solid: (ix: number, iy: number, iz: number) => boolean,
  ox: number, oy: number, oz: number,
  dx: number, dy: number, dz: number,
  cell: number,
  maxDist = 1e9,
): RayHit | null {
  let ix = Math.floor(ox / cell);
  let iy = Math.floor(oy / cell);
  let iz = Math.floor(oz / cell);

  const stepX = dx > 0 ? 1 : dx < 0 ? -1 : 0;
  const stepY = dy > 0 ? 1 : dy < 0 ? -1 : 0;
  const stepZ = dz > 0 ? 1 : dz < 0 ? -1 : 0;

  const tDeltaX = dx !== 0 ? Math.abs(cell / dx) : Infinity;
  const tDeltaY = dy !== 0 ? Math.abs(cell / dy) : Infinity;
  const tDeltaZ = dz !== 0 ? Math.abs(cell / dz) : Infinity;

  let tMaxX = dx !== 0 ? ((stepX > 0 ? (ix + 1) * cell : ix * cell) - ox) / dx : Infinity;
  let tMaxY = dy !== 0 ? ((stepY > 0 ? (iy + 1) * cell : iy * cell) - oy) / dy : Infinity;
  let tMaxZ = dz !== 0 ? ((stepZ > 0 ? (iz + 1) * cell : iz * cell) - oz) / dz : Infinity;

  let t = 0;
  const limit = maxDist / cell + 3;
  for (let i = 0; i < limit; i++) {
    if (tMaxX < tMaxY && tMaxX < tMaxZ) {
      ix += stepX; t = tMaxX; tMaxX += tDeltaX;
    } else if (tMaxY < tMaxZ) {
      iy += stepY; t = tMaxY; tMaxY += tDeltaY;
    } else {
      iz += stepZ; t = tMaxZ; tMaxZ += tDeltaZ;
    }
    if (t > maxDist) return null;
    if (solid(ix, iy, iz)) return { t, ix, iy, iz };
  }
  return null;
}

/** Ray against a sphere; returns the near hit distance or null. */
export function raySphere(
  ox: number, oy: number, oz: number,
  dx: number, dy: number, dz: number,
  cx: number, cy: number, cz: number, radius: number,
): number | null {
  const lx = ox - cx, ly = oy - cy, lz = oz - cz;
  const b = lx * dx + ly * dy + lz * dz;
  const c = lx * lx + ly * ly + lz * lz - radius * radius;
  const disc = b * b - c;
  if (disc < 0) return null;
  const sq = Math.sqrt(disc);
  const t0 = -b - sq;
  if (t0 >= 0) return t0;
  const t1 = -b + sq;
  return t1 >= 0 ? t1 : null;
}
