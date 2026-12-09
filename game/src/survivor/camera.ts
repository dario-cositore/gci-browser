import { PerspectiveCamera, Vector3 } from 'three';
import type { InputState } from '../input';

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Third person orbit camera driven by the mouse while pointer-locked. */
export class ThirdPersonCamera {
  yaw = 0;
  pitch = 0.45;
  distance = 1100;

  update(camera: PerspectiveCamera, target: Vector3, input: InputState): void {
    this.yaw -= input.mouseDX * 0.0022;
    this.pitch = clamp(this.pitch - input.mouseDY * 0.0022, 0.12, 1.15);
    const offset = new Vector3(
      Math.sin(this.yaw) * Math.cos(this.pitch),
      Math.sin(this.pitch),
      Math.cos(this.yaw) * Math.cos(this.pitch),
    ).multiplyScalar(this.distance);
    camera.position.copy(target).add(offset);
    camera.lookAt(target.x, target.y + 130, target.z);
  }
}
