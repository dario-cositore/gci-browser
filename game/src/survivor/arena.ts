import {
  Box3,
  BoxGeometry,
  CanvasTexture,
  Color,
  Group,
  Mesh,
  MeshLambertMaterial,
  PlaneGeometry,
  RepeatWrapping,
  SRGBColorSpace,
  Vector3,
} from 'three';

export interface Arena {
  group: Group;
  size: number;
  boundMin: number;
  boundMax: number;
  colliders: Box3[];
  spawn: Vector3;
}

/** Procedural asphalt-ish texture, original content generated at runtime. */
function asphaltTexture(): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#3a3f45';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4000; i++) {
    const v = 40 + Math.random() * 40;
    g.fillStyle = `rgb(${v},${v + 4},${v + 8})`;
    g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  g.strokeStyle = '#2c3036';
  g.lineWidth = 2;
  for (let i = 0; i <= 256; i += 64) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.stroke();
    g.beginPath(); g.moveTo(0, i); g.lineTo(256, i); g.stroke();
  }
  const tex = new CanvasTexture(c);
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.repeat.set(12, 12);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

/** Builds the S1 arena: floor, boundary walls and a few crates. */
export function buildArena(): Arena {
  const group = new Group();
  const size = 9000; // cm
  const half = size / 2;
  const colliders: Box3[] = [];

  const floorTex = asphaltTexture();
  const floor = new Mesh(
    new PlaneGeometry(size, size),
    new MeshLambertMaterial({ map: floorTex }),
  );
  floor.rotation.x = -Math.PI / 2;
  group.add(floor);

  const wallMat = new MeshLambertMaterial({ color: new Color(0x2f3a46) });
  const wallH = 700;
  const wallT = 200;
  const walls: [number, number, number, number][] = [
    [0, half + wallT / 2, size + wallT * 2, wallT],  // +z
    [0, -half - wallT / 2, size + wallT * 2, wallT], // -z
    [half + wallT / 2, 0, wallT, size],              // +x
    [-half - wallT / 2, 0, wallT, size],             // -x
  ];
  for (const [x, z, w, d] of walls) {
    const m = new Mesh(new BoxGeometry(w, wallH, d), wallMat);
    m.position.set(x, wallH / 2, z);
    group.add(m);
    colliders.push(new Box3(
      new Vector3(x - w / 2, 0, z - d / 2),
      new Vector3(x + w / 2, wallH, z + d / 2),
    ));
  }

  const crateMat = new MeshLambertMaterial({ color: new Color(0x6a5233) });
  const crates: [number, number, number][] = [
    [-2400, 1800, 400], [2200, -1600, 500], [600, 2600, 350],
    [-1800, -2600, 450], [3000, 2400, 400], [-3200, -600, 500],
  ];
  for (const [x, z, s] of crates) {
    const m = new Mesh(new BoxGeometry(s, s, s), crateMat);
    m.position.set(x, s / 2, z);
    group.add(m);
    colliders.push(new Box3(
      new Vector3(x - s / 2, 0, z - s / 2),
      new Vector3(x + s / 2, s, z + s / 2),
    ));
  }

  return {
    group,
    size,
    boundMin: -half,
    boundMax: half,
    colliders,
    spawn: new Vector3(0, 0, 0),
  };
}
