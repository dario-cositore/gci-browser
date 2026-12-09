export interface InputState {
  forward: boolean;
  back: boolean;
  left: boolean;
  right: boolean;
  jump: boolean;
  crouch: boolean;
  sprint: boolean;
  firing: boolean;
  mouseDX: number;
  mouseDY: number;
}

/** Keyboard state plus accumulated mouse deltas while pointer-locked. */
export class Input {
  private readonly keys = new Set<string>();
  private readonly pressed = new Set<string>();
  private mouseDX = 0;
  private mouseDY = 0;
  private locked = false;
  private mouseDown = false;

  constructor(canvas: HTMLElement) {
    addEventListener('keydown', (e) => {
      if (!this.keys.has(e.code)) this.pressed.add(e.code);
      this.keys.add(e.code);
      if (['Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) e.preventDefault();
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => {
      this.keys.clear();
      this.mouseDown = false;
    });
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === canvas;
      if (!this.locked) this.mouseDown = false;
    });
    addEventListener('mousemove', (e) => {
      if (!this.locked) return;
      this.mouseDX += e.movementX;
      this.mouseDY += e.movementY;
    });
    addEventListener('mousedown', (e) => {
      if (this.locked && e.button === 0) this.mouseDown = true;
    });
    addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouseDown = false;
    });
  }

  /** True once per physical key press. */
  consumePress(code: string): boolean {
    const hit = this.pressed.has(code);
    this.pressed.delete(code);
    return hit;
  }

  /** Snapshot for one simulation step; resets mouse deltas and presses. */
  consume(): InputState {
    const state: InputState = {
      forward: this.keys.has('KeyW'),
      back: this.keys.has('KeyS'),
      left: this.keys.has('KeyA'),
      right: this.keys.has('KeyD'),
      jump: this.keys.has('Space'),
      crouch: this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'),
      sprint: this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'),
      firing: this.mouseDown,
      mouseDX: this.mouseDX,
      mouseDY: this.mouseDY,
    };
    this.mouseDX = 0;
    this.mouseDY = 0;
    return state;
  }
}
