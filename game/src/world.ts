import {
  Box3,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Mesh,
  MeshLambertMaterial,
  Points,
  PointsMaterial,
  Sphere,
  Vector3,
} from 'three';
import { VoxelGrid } from './collision';

export interface World {
  points: Points;
  mesh: Mesh;
  grid: VoxelGrid;
  positions: Float32Array;
  bounds: Box3;
  count: number;      // point cloud vertices
  meshVertices: number;
  triangles: number;
}

const VERTEX_STRIDE = 56; // bytes, see docs/MESH_FORMAT.md
const SENTINEL = 1e6;

/**
 * Loads the vertex dump produced by viewer/build_data.py (f32 x3 position,
 * f32 x3 normal per vertex) and the real map mesh produced by
 * viewer/build_mesh.py (56-byte stride vertices plus u32 triangle indices).
 */
export async function loadWorld(
  verticesUrl: string,
  meshUrl: string,
  trianglesUrl: string,
): Promise<World> {
  const res = await fetch(verticesUrl);
  if (!res.ok) throw new Error(`cannot load ${verticesUrl}: ${res.status}`);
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

  const pointGeometry = new BufferGeometry();
  pointGeometry.setAttribute('position', new BufferAttribute(positions, 3));
  pointGeometry.setAttribute('color', new BufferAttribute(colors, 3));
  const points = new Points(
    pointGeometry,
    new PointsMaterial({ size: 2, sizeAttenuation: false, vertexColors: true }),
  );
  points.frustumCulled = false;

  // the real triangle mesh from the MESH v2 descriptor table
  const meshRes = await fetch(meshUrl);
  const triRes = await fetch(trianglesUrl);
  if (!meshRes.ok || !triRes.ok) throw new Error('cannot load the map mesh');
  const raw = new Float32Array(await meshRes.arrayBuffer());
  const stride = VERTEX_STRIDE / 4;
  const n = raw.length / stride;
  const mpos = new Float32Array(n * 3);
  const mnor = new Float32Array(n * 3);
  const mcol = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const o = i * stride;
    const x = raw[o], y = raw[o + 1], z = raw[o + 2];
    const nx = raw[o + 3], ny = raw[o + 4], nz = raw[o + 5];
    // sentinel records are never referenced by a kept triangle; park them
    const ok = Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z) &&
      Math.abs(x) < SENTINEL && Math.abs(y) < SENTINEL && Math.abs(z) < SENTINEL;
    mpos[i * 3] = ok ? x : 0;
    mpos[i * 3 + 1] = ok ? y : 0;
    mpos[i * 3 + 2] = ok ? z : 0;
    mnor[i * 3] = ok ? nx : 0;
    mnor[i * 3 + 1] = ok ? ny : 0;
    mnor[i * 3 + 2] = ok ? nz : 1;
    const d = Math.max(0, nx * light.x + ny * light.y + nz * light.z);
    const c = 0.15 + 0.85 * d;
    new Color(c * 0.82, c * 0.86, c * 0.95).toArray(mcol, i * 3);
  }
  const index = new Uint32Array(await triRes.arrayBuffer());
  const meshGeometry = new BufferGeometry();
  meshGeometry.setAttribute('position', new BufferAttribute(mpos, 3));
  meshGeometry.setAttribute('normal', new BufferAttribute(mnor, 3));
  meshGeometry.setAttribute('color', new BufferAttribute(mcol, 3));
  meshGeometry.setIndex(new BufferAttribute(index, 1));
  meshGeometry.boundingSphere = bounds.getBoundingSphere(new Sphere());
  const mesh = new Mesh(
    meshGeometry,
    new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }),
  );
  mesh.visible = true;
  points.visible = false;

  return {
    points,
    mesh,
    grid: new VoxelGrid(positions),
    positions,
    bounds,
    count,
    meshVertices: n,
    triangles: index.length / 3,
  };
}
