import { WEAPON_ORDER, WeaponId } from '../types';

export interface InputSnapshot {
  moveX: number; // -1..1
  moveZ: number; // -1..1 (forward is -1)
  lookDeltaX: number;
  lookDeltaY: number;
  sprint: boolean;
  jumpPressed: boolean;
  dodgePressed: boolean;
  lightAttackPressed: boolean;
  heavyAttackPressed: boolean;
  deflectHeld: boolean;
  deflectPressed: boolean;
  lockOnPressed: boolean;
  interactPressed: boolean;
  weaponSwitch: WeaponId | null;
  cycleWeaponDelta: number;
  toggleHelpPressed: boolean;
  cycleTimePressed: boolean;
  usingGamepad: boolean;
}

export class InputManager {
  private keys = new Set<string>();
  private mouseDeltaX = 0;
  private mouseDeltaY = 0;
  private pointerLocked = false;
  private isDraggingCamera = false;
  private lastMouseX = 0;
  private lastMouseY = 0;

  private pendingJump = false;
  private pendingDodge = false;
  private pendingLight = false;
  private pendingHeavy = false;
  private pendingDeflect = false;
  private pendingLockOn = false;
  private pendingInteract = false;
  private pendingWeapon: WeaponId | null = null;
  private pendingWeaponDelta = 0;
  private pendingHelp = false;
  private pendingTime = false;

  private prevGamepadButtons: boolean[] = [];
  private usingGamepad = false;
  private shiftHeldTime = 0;
  private canvas: HTMLCanvasElement;
  public active = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.bindEvents();
  }

  public isPointerLocked(): boolean {
    return this.pointerLocked;
  }

  private bindEvents(): void {
    window.addEventListener('keydown', (e) => {
      if (!this.active) return;
      const code = e.code;
      if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
        e.preventDefault();
      }
      if (!this.keys.has(code)) {
        if (code === 'Space') this.pendingJump = true;
        if (code === 'ShiftLeft' || code === 'ShiftRight') {
          this.pendingDodge = true;
          this.shiftHeldTime = 0;
        }
        if (code === 'KeyJ') this.pendingLight = true;
        if (code === 'KeyK') this.pendingHeavy = true;
        if (code === 'KeyF') this.pendingDeflect = true;
        if (code === 'Tab') this.pendingLockOn = true;
        if (code === 'KeyE') this.pendingInteract = true;
        if (code === 'KeyQ') this.pendingWeaponDelta = 1;
        if (code === 'KeyH') this.pendingHelp = true;
        if (code === 'KeyM') this.pendingTime = true;

        if (code === 'Digit1') this.pendingWeapon = 'sword';
        if (code === 'Digit2') this.pendingWeapon = 'spear';
        if (code === 'Digit3') this.pendingWeapon = 'staff';
        if (code === 'Digit4') this.pendingWeapon = 'dual_sabers';
        if (code === 'Digit5') this.pendingWeapon = 'fists';
      }
      this.keys.add(code);
      this.usingGamepad = false;
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.isDraggingCamera = false;
    });

    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === this.canvas;
    });

    this.canvas.addEventListener('mousedown', (e) => {
      if (!this.active) return;
      if (e.button === 0) {
        if (!this.pointerLocked) {
          this.canvas.requestPointerLock?.();
        }
        this.pendingLight = true;
      } else if (e.button === 2) {
        this.pendingHeavy = true;
      } else if (e.button === 1) {
        e.preventDefault();
        this.pendingLockOn = true;
      }
      this.isDraggingCamera = true;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
    });

    window.addEventListener('mouseup', () => {
      this.isDraggingCamera = false;
    });

    window.addEventListener('mousemove', (e) => {
      if (!this.active) return;
      if (this.pointerLocked) {
        this.mouseDeltaX += e.movementX;
        this.mouseDeltaY += e.movementY;
      } else if (this.isDraggingCamera) {
        this.mouseDeltaX += e.clientX - this.lastMouseX;
        this.mouseDeltaY += e.clientY - this.lastMouseY;
        this.lastMouseX = e.clientX;
        this.lastMouseY = e.clientY;
      }
    });

    this.canvas.addEventListener('contextmenu', (e) => {
      if (this.active) e.preventDefault();
    });

    window.addEventListener(
      'wheel',
      (e) => {
        if (!this.active) return;
        if (Math.abs(e.deltaY) > 6) {
          this.pendingWeaponDelta = e.deltaY > 0 ? 1 : -1;
        }
      },
      { passive: true }
    );
  }

  public poll(dt: number): InputSnapshot {
    let moveX = 0;
    let moveZ = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveZ -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveZ += 1;

    let lookDeltaX = this.mouseDeltaX * 0.0032;
    let lookDeltaY = this.mouseDeltaY * 0.0026;
    this.mouseDeltaX = 0;
    this.mouseDeltaY = 0;

    const shiftDown = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    if (shiftDown) this.shiftHeldTime += dt;
    let sprint = shiftDown && this.shiftHeldTime > 0.16;
    let deflectHeld = this.keys.has('KeyF');

    let jumpPressed = this.pendingJump;
    let dodgePressed = this.pendingDodge;
    let lightAttackPressed = this.pendingLight;
    let heavyAttackPressed = this.pendingHeavy;
    let deflectPressed = this.pendingDeflect;
    let lockOnPressed = this.pendingLockOn;
    let interactPressed = this.pendingInteract;
    let weaponSwitch = this.pendingWeapon;
    let cycleWeaponDelta = this.pendingWeaponDelta;
    const toggleHelpPressed = this.pendingHelp;
    const cycleTimePressed = this.pendingTime;

    this.pendingJump = false;
    this.pendingDodge = false;
    this.pendingLight = false;
    this.pendingHeavy = false;
    this.pendingDeflect = false;
    this.pendingLockOn = false;
    this.pendingInteract = false;
    this.pendingWeapon = null;
    this.pendingWeaponDelta = 0;
    this.pendingHelp = false;
    this.pendingTime = false;

    // Poll standard Gamepad API (Xbox / PlayStation / Generic controller)
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const gp = pads[0];
    if (gp && gp.connected) {
      const dz = 0.16;
      const lx = Math.abs(gp.axes[0] ?? 0) > dz ? gp.axes[0] : 0;
      const ly = Math.abs(gp.axes[1] ?? 0) > dz ? gp.axes[1] : 0;
      const rx = Math.abs(gp.axes[2] ?? 0) > dz ? gp.axes[2] : 0;
      const ry = Math.abs(gp.axes[3] ?? 0) > dz ? gp.axes[3] : 0;

      if (Math.hypot(lx, ly) > 0.01) {
        moveX = lx;
        moveZ = ly;
        this.usingGamepad = true;
      }
      if (Math.hypot(rx, ry) > 0.01) {
        lookDeltaX += rx * dt * 2.6;
        lookDeltaY += ry * dt * 1.9;
        this.usingGamepad = true;
      }

      const pressed = (idx: number): boolean => Boolean(gp.buttons[idx]?.pressed);
      const justPressed = (idx: number): boolean =>
        pressed(idx) && !this.prevGamepadButtons[idx];

      if (justPressed(0)) jumpPressed = true; // A / Cross
      if (justPressed(1)) dodgePressed = true; // B / Circle
      if (pressed(1)) sprint = true;
      if (justPressed(2)) lightAttackPressed = true; // X / Square
      if (justPressed(3)) heavyAttackPressed = true; // Y / Triangle
      if (pressed(4)) deflectHeld = true; // LB
      if (justPressed(4)) deflectPressed = true;
      if (justPressed(5)) cycleWeaponDelta = 1; // RB
      if (justPressed(11)) lockOnPressed = true; // R3
      if (justPressed(14)) cycleWeaponDelta = -1; // D-Pad Left
      if (justPressed(15)) cycleWeaponDelta = 1; // D-Pad Right
      if (justPressed(12)) interactPressed = true; // D-Pad Up

      this.prevGamepadButtons = gp.buttons.map((b) => b.pressed);
    }

    const len = Math.hypot(moveX, moveZ);
    if (len > 1) {
      moveX /= len;
      moveZ /= len;
    }

    return {
      moveX,
      moveZ,
      lookDeltaX,
      lookDeltaY,
      sprint,
      jumpPressed,
      dodgePressed,
      lightAttackPressed,
      heavyAttackPressed,
      deflectHeld,
      deflectPressed,
      lockOnPressed,
      interactPressed,
      weaponSwitch,
      cycleWeaponDelta,
      toggleHelpPressed,
      cycleTimePressed,
      usingGamepad: this.usingGamepad,
    };
  }
}

export function cycleWeapon(current: WeaponId, delta: number): WeaponId {
  const idx = WEAPON_ORDER.indexOf(current);
  const next = (idx + delta + WEAPON_ORDER.length) % WEAPON_ORDER.length;
  return WEAPON_ORDER[next];
}
