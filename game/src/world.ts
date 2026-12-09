import {
  Box3,
  BufferAttribute,
  BufferGeometry,
  Points,
  PointsMaterial,
  Vector3,
} from 'three';
import { VoxelGrid } from './collision';

export interface World {
  points: Points;
  grid: VoxelGrid;
  positions: Float32Array;
  bounds: Box3;
  count: number;
}

/**
 * Loads the vertex dump produced by viewer/build_data.py:
 * per vertex, f32 position xyz followed by f32 normal xyz (24 bytes).
 */
export async function loadWorld(url: string): Promise<World> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`cannot load ${url}: ${res.status}`);
  const buf = await res.arrayBuffer();
  const src = new Float32Array(buf);
  const count = buf.byteLength / 24;

  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const bounds = new Box3();
  const light = new Vector3(0.5, 0.8, 0.35).normalize();
  const p = new Vector3();

  for (let i = 0; i < count; i++) {
    const x = src[i * 6], y = src[i * 6 + 1], z = src[i * 6 + 2];
    const nx = src[i * 6 + 3], ny = src[i * 6 + 4], nz = src[i * 6 + 5];
    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;
    bounds.expandByPoint(p.set(x, y, z));
    const d = Math.max(0, nx * light.x + ny * light.y + nz * light.z);
    const c = (0.10 + 0.75 * d) * 0.9;
    colors[i * 3] = c * 0.75;
    colors[i * 3 + 1] = c * 0.82;
    colors[i * 3 + 2] = c;
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  const points = new Points(
    geometry,
    new PointsMaterial({ size: 2, sizeAttenuation: false, vertexColors: true }),
  );
  points.frustumCulled = false;

  return {
    points,
    grid: new VoxelGrid(positions),
    positions,
    bounds,
    count,
  };
}
