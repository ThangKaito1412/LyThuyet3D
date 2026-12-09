import type { BlinkerState, CameraMode, QuickLookDirection } from '../core/types';

export interface DiscreteInputActions {
  onShiftUp(): void;
  onShiftDown(): void;
  onSelectReverse(): void;
  onToggleHandbrake(): void;
  onToggleSeatbelt(): void;
  onToggleEngine(): void;
  onBlinker(dir: BlinkerState): void;
  onToggleHazard(): void;
  onCameraMode(mode: CameraMode): void;
  onQuickLook?(dir: QuickLookDirection): void;
  onToggleMirrors?(): void;
  onCycleAdvisorTab?(): void;
  onHorn?(): void;
  onToggleHud(): void;
  onToggleMap(): void;
  onEscape?(): void;
  onResetFlat(): void;
}

export interface KeyboardSample {
  throttle: number;
  brake: number;
  clutch: number;
  steerAxis: number;
  anyActive: boolean;
}

function approach(cur: number, target: number, rate: number, dt: number): number {
  if (cur < target) return Math.min(target, cur + rate * dt);
  if (cur > target) return Math.max(target, cur - rate * dt);
  return cur;
}

/**
 * Điều khiển bàn phím đầy đủ GĐ5 theo mục 11:
 * W/↑ ga, S/↓ phanh, A/D hoặc ←/→ lái, Shift côn, V giữ điểm bám côn,
 * E/Q lên/xuống số, R lùi, Space phanh tay, Z/C xi-nhan, X đèn khẩn,
 * B dây an toàn, F nổ máy, 1–5 góc máy, J/L/K/I liếc nhanh trong buồng lái,
 * Tab chuyển trang bảng dẫn đường, N bật/tắt gương, G còi xe, H ẩn/hiện HUD, M sơ đồ.
 */
export class KeyboardInput {
  private readonly held = new Set<string>();
  private readonly actions: DiscreteInputActions;
  private throttle = 0;
  private brake = 0;
  private clutch = 0;

  constructor(actions: DiscreteInputActions) {
    this.actions = actions;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
  }

  sample(dt: number, sensitivity = 1.0): KeyboardSample {
    const gasOn = this.held.has('KeyW') || this.held.has('ArrowUp');
    const brakeOn = this.held.has('KeyS') || this.held.has('ArrowDown');
    const leftOn = this.held.has('KeyA') || this.held.has('ArrowLeft');
    const rightOn = this.held.has('KeyD') || this.held.has('ArrowRight');
    const clutchFull = this.held.has('ShiftLeft') || this.held.has('ShiftRight');
    const clutchBite = this.held.has('KeyV');

    this.throttle = approach(this.throttle, gasOn ? 1 : 0, gasOn ? 2.8 : 5.5, dt);
    this.brake = approach(this.brake, brakeOn ? 1 : 0, brakeOn ? 4.2 : 6.0, dt);

    const clutchTarget = clutchFull ? 1.0 : clutchBite ? 0.52 : 0.0;
    const clutchRate = clutchFull ? 9.0 : clutchBite ? 4.5 : 7.5;
    this.clutch = approach(this.clutch, clutchTarget, clutchRate, dt);

    const rawSteer = (leftOn ? 1 : 0) - (rightOn ? 1 : 0);
    const steerAxis = rawSteer * Math.max(0.5, Math.min(1.6, sensitivity));

    const anyActive =
      gasOn || brakeOn || leftOn || rightOn || clutchFull || clutchBite ||
      this.throttle > 0.01 || this.brake > 0.01 || this.clutch > 0.01;

    return {
      throttle: this.throttle,
      brake: this.brake,
      clutch: this.clutch,
      steerAxis,
      anyActive,
    };
  }

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    const code = e.code;
    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space' ||
      code === 'Tab'
    ) {
      e.preventDefault();
    }

    const firstPress = !this.held.has(code);
    this.held.add(code);
    if (!firstPress) return;

    switch (code) {
      case 'KeyE':
        this.actions.onShiftUp();
        break;
      case 'KeyQ':
        this.actions.onShiftDown();
        break;
      case 'KeyR':
        this.actions.onSelectReverse();
        break;
      case 'Space':
        this.actions.onToggleHandbrake();
        break;
      case 'KeyB':
        this.actions.onToggleSeatbelt();
        break;
      case 'KeyF':
        this.actions.onToggleEngine();
        break;
      case 'KeyZ':
        this.actions.onBlinker(-1);
        break;
      case 'KeyC':
        this.actions.onBlinker(1);
        break;
      case 'KeyX':
        this.actions.onToggleHazard();
        break;
      case 'Digit1':
        this.actions.onCameraMode(1);
        break;
      case 'Digit2':
        this.actions.onCameraMode(2);
        break;
      case 'Digit3':
        this.actions.onCameraMode(3);
        break;
      case 'Digit4':
        this.actions.onCameraMode(4);
        break;
      case 'Digit5':
        this.actions.onCameraMode(5);
        break;
      case 'KeyJ':
        this.actions.onQuickLook?.('left');
        break;
      case 'KeyL':
        this.actions.onQuickLook?.('right');
        break;
      case 'KeyK':
        this.actions.onQuickLook?.('rear');
        break;
      case 'KeyI':
        this.actions.onQuickLook?.('center');
        break;
      case 'KeyN':
        this.actions.onToggleMirrors?.();
        break;
      case 'Tab':
        this.actions.onCycleAdvisorTab?.();
        break;
      case 'KeyG':
        this.actions.onHorn?.();
        break;
      case 'KeyH':
        this.actions.onToggleHud();
        break;
      case 'KeyM':
        this.actions.onToggleMap();
        break;
      case 'Escape':
        this.actions.onEscape?.();
        break;
      case 'Backspace':
        this.actions.onResetFlat();
        break;
      default:
        break;
    }
  };

  private readonly onKeyUp = (e: KeyboardEvent): void => {
    this.held.delete(e.code);
  };

  private readonly onBlur = (): void => {
    this.held.clear();
    this.throttle = 0;
    this.brake = 0;
    this.clutch = 0;
  };
}
