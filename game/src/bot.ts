import { CapsuleGeometry, Group, Mesh, MeshLambertMaterial, Vector3 } from 'three';
import type { VoxelGrid } from './collision';
import type { Target } from './weapon';

const GRAVITY = 980;
const RADIUS = 34;
const HEIGHT = 170;

const COLORS = [0xc44b32, 0x2a6f97, 0x6a994e, 0xbc6c25, 0x7b2cbf, 0x9e2a2b];

export class Bot implements Target {
  readonly id: number;
  readonly mesh: Mesh;
  readonly center = new Vector3();
  readonly radius = 30;
  readonly position = new Vector3(); // feet
  hp = 100;
  alive = true;
  private baseColor: number;
  private flashUntil = 0;
  private velocity = new Vector3();
  private wanderDir = new Vector3();
  private wanderUntil = 0;
  private respawnAt = 0;
  private readonly spawn: Vector3;

  constructor(id: number, grid: VoxelGrid, spawn: Vector3, parent: Group) {
    this.id = id;
    this.spawn = spawn.clone();
    this.position.copy(spawn);
    this.baseColor = COLORS[id % COLORS.length];
    const material = new MeshLambertMaterial({ color: this.baseColor });
    this.mesh = new Mesh(new CapsuleGeometry(RADIUS, HEIGHT - RADIUS * 2, 4, 8), material);
    parent.add(this.mesh);
    this.update(0, grid, new Vector3(), 0);
  }

  damage(amount: number, now: number): boolean {
    if (!this.alive) return false;
    this.hp -= amount;
    this.flashUntil = now + 120;
    if (this.hp <= 0) {
      this.alive = false;
      this.respawnAt = now + 5000;
      this.mesh.visible = false;
      return true;
    }
    return false;
  }

  update(dt: number, grid: VoxelGrid, playerPos: Vector3, now: number): void {
    if (!this.alive) {
      if (now >= this.respawnAt) this.respawn(grid);
      return;
    }
    (this.mesh.material as MeshLambertMaterial).color.setHex(
      now < this.flashUntil ? 0xffffff : this.baseColor,
    );

    // wander, or walk toward the player when close
    const toPlayer = new Vector3().subVectors(playerPos, this.position);
    if (toPlayer.length() < 1800) {
      toPlayer.y = 0;
      this.wanderDir.copy(toPlayer).normalize();
    } else if (now > this.wanderUntil) {
      this.wanderDir.set(Math.random() - 0.5, 0, Math.random() - 0.5).normalize();
      this.wanderUntil = now + 2000 + Math.random() * 3000;
    }

    const speed = 160;
    const step = this.wanderDir.clone().multiplyScalar(speed * dt);

    // horizontal move only into free space
    const probeX = this.position.x + step.x + Math.sign(step.x) * RADIUS;
    const probeZ = this.position.z + step.z + Math.sign(step.z) * RADIUS;
    if (!grid.has(Math.floor(probeX / grid.cell), Math.floor((this.position.y + HEIGHT / 2) / grid.cell), Math.floor(this.position.z / grid.cell))) {
      this.position.x += step.x;
    } else {
      this.wanderUntil = 0;
    }
    if (!grid.has(Math.floor(this.position.x / grid.cell), Math.floor((this.position.y + HEIGHT / 2) / grid.cell), Math.floor(probeZ / grid.cell))) {
      this.position.z += step.z;
    } else {
      this.wanderUntil = 0;
    }

    // gravity and ground
    this.velocity.y -= GRAVITY * dt;
    this.position.y += this.velocity.y * dt;
    const feetIx = Math.floor(this.position.x / grid.cell);
    const feetIz = Math.floor(this.position.z / grid.cell);
    const underIy = Math.floor((this.position.y - 2) / grid.cell);
    if (grid.has(feetIx, underIy, feetIz)) {
      this.position.y = (underIy + 1) * grid.cell;
      this.velocity.y = 0;
    }

    this.center.set(this.position.x, this.position.y + HEIGHT / 2, this.position.z);
    this.mesh.position.copy(this.center);
  }

  private respawn(grid: VoxelGrid): void {
    this.position.copy(this.spawn);
    this.velocity.set(0, 0, 0);
    const underIy = Math.floor((this.position.y - 2) / grid.cell);
    let y = this.position.y;
    const ix = Math.floor(this.position.x / grid.cell);
    const iz = Math.floor(this.position.z / grid.cell);
    let iy = underIy;
    for (let i = 0; i < 200 && !grid.has(ix, iy, iz); i++) iy--;
    y = (iy + 1) * grid.cell + 10;
    this.position.y = y;
    this.hp = 100;
    this.alive = true;
    this.mesh.visible = true;
    (this.mesh.material as MeshLambertMaterial).color.setHex(this.baseColor);
    this.center.set(this.position.x, this.position.y + HEIGHT / 2, this.position.z);
    this.mesh.position.copy(this.center);
  }
}
