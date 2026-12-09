import type { ControlInput } from '../core/types';
import type { VehiclePhysics } from '../vehicle/physics';
import { KeyboardInput, type DiscreteInputActions } from './keyboard';
import { TouchControls, type TouchActionCallbacks } from './touch';

export interface InputSettings {
  easyMode: boolean;
  autoCenterSteer: boolean;
  autoCreep: boolean;
  steerSensitivity: number;
}

/**
 * Hợp nhất đầu vào bàn phím và cảm ứng thành một ControlInput duy nhất cho bộ vật lý 120 Hz.
 * Xử lý tự động tiến / phanh-lùi ở Chế độ Dễ.
 */
export class InputController {
  readonly keyboard: KeyboardInput;
  readonly touch: TouchControls;
  private settings: InputSettings;
  private easyReverseHold = 0;

  constructor(
    touchParent: HTMLElement,
    kbActions: DiscreteInputActions,
    touchActions: TouchActionCallbacks,
    initialSettings: InputSettings,
  ) {
    this.settings = { ...initialSettings };
    this.keyboard = new KeyboardInput(kbActions);
    this.touch = new TouchControls(touchParent, touchActions);
    this.touch.setEasyMode(initialSettings.easyMode);
  }

  updateSettings(partial: Partial<InputSettings>): void {
    this.settings = { ...this.settings, ...partial };
    if (partial.easyMode !== undefined) {
      this.touch.setEasyMode(partial.easyMode);
    }
  }

  sample(dt: number, physics: VehiclePhysics): ControlInput {
    const kb = this.keyboard.sample(dt, this.settings.steerSensitivity);
    const tc = this.touch.sample();

    if (this.settings.easyMode) {
      return this.sampleEasyMode(dt, physics, kb, tc);
    }

    const throttle = Math.max(kb.throttle, tc.throttle);
    const brake = Math.max(kb.brake, tc.brake);
    const clutch = Math.max(kb.clutch, tc.clutch);

    const steerTargetDeg = tc.wheelActive ? tc.steerTargetDeg : null;
    const steerAxis = steerTargetDeg !== null ? 0 : kb.steerAxis + tc.steerAxis;

    return {
      throttle,
      brake,
      clutch,
      steerAxis,
      steerTargetDeg,
      autoCenterSteer: this.settings.autoCenterSteer,
      autoCreep: this.settings.autoCreep,
    };
  }

  private sampleEasyMode(
    dt: number,
    physics: VehiclePhysics,
    kb: ReturnType<KeyboardInput['sample']>,
    tc: ReturnType<TouchControls['sample']>,
  ): ControlInput {
    const s = physics.state;
    const wantFwd = kb.throttle > 0.05 || tc.easyForward;
    const wantBack = kb.brake > 0.05 || tc.easyBrakeReverse;
    const steerAxis = Math.max(
      -1,
      Math.min(1, kb.steerAxis + tc.steerAxis),
    );

    if (!s.engineRunning) {
      physics.toggleEngine();
    }

    let throttle = 0;
    let brake = 0;

    if (wantFwd) {
      this.easyReverseHold = 0;
      if (s.handbrake) physics.setHandbrake(false);
      if (s.speed < -0.15) {
        brake = 0.85;
      } else {
        if (s.transmission === 'AT' && s.autoSelector !== 'D') {
          physics.setAutoSelector('D', 1);
        }
        throttle = Math.max(kb.throttle, tc.easyForward ? 0.55 : 0);
      }
    } else if (wantBack) {
      if (s.speed > 0.15) {
        brake = 0.85;
        this.easyReverseHold = 0;
      } else {
        this.easyReverseHold += dt;
        if (this.easyReverseHold < 0.25) {
          brake = 0.6;
        } else {
          if (s.handbrake) physics.setHandbrake(false);
          if (s.transmission === 'AT' && s.autoSelector !== 'R') {
            physics.setAutoSelector('R', 1);
          }
          throttle = Math.max(kb.brake * 0.55, tc.easyBrakeReverse ? 0.42 : 0);
        }
      }
    } else {
      this.easyReverseHold = 0;
      // Ở chế độ dễ, thả nút ga sẽ giảm tốc mượt tự nhiên rồi giữ nhẹ khi gần dừng hẳn
      if (Math.abs(s.speed) < 0.14) {
        brake = 0.35;
      }
    }

    return {
      throttle,
      brake,
      clutch: 0,
      steerAxis,
      steerTargetDeg: null,
      autoCenterSteer: true,
      autoCreep: this.settings.autoCreep,
    };
  }

  dispose(): void {
    this.keyboard.dispose();
  }
}
