import type {
  AutomaticGear,
  BlinkerState,
  ControlInput,
  GroundSampler,
  LicenseClass,
  ManualGear,
  TransmissionType,
  VehicleSpec,
  VehicleState,
  WheelPose,
} from '../core/types';
import { getVehicleSpec } from './specs';

const GRAVITY = 9.81;
const DRIVETRAIN_EFFICIENCY = 0.90;
const TIRE_CONTACT_LENGTH = 0.18; // Mục 8.1: dài vệt tiếp xúc lốp 0,18 m
const CLUTCH_BITE_START = 0.35; // Hành trình nhả côn bắt đầu bám (35%)
const CLUTCH_BITE_END = 0.60; // Hành trình nhả côn bám gần hết (60%)
const ENGINE_INERTIA = 0.22; // kg·m²

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Đường cong mô-men cực đại đơn giản theo vòng tua động cơ (0..1 nhân với maxTorqueNm).
 */
function torqueCurveFactor(rpm: number, fuelType: 'petrol' | 'diesel', redline: number): number {
  if (rpm <= 350) return 0.25;
  if (rpm >= redline) return 0.15;
  if (fuelType === 'diesel') {
    if (rpm < 1200) return 0.62 + 0.38 * ((rpm - 350) / 850);
    if (rpm < 2400) return 1.0;
    return Math.max(0.5, 1.0 - 0.5 * ((rpm - 2400) / (redline - 2400)));
  }
  // Động cơ xăng (hạng B)
  if (rpm < 1500) return 0.55 + 0.30 * ((rpm - 350) / 1150);
  if (rpm < 3800) return 0.85 + 0.15 * ((rpm - 1500) / 2300);
  return Math.max(0.6, 1.0 - 0.4 * ((rpm - 3800) / (redline - 3800)));
}

/**
 * Tính góc lái Ackermann cho bánh trước trái (FL) và bánh trước phải (FR).
 * Quy ước: delta > 0 là quay trái (+X), FL nằm ở +t/2, FR nằm ở -t/2.
 */
export function computeAckermannAngles(
  delta: number,
  wheelbase: number,
  frontTrack: number,
): { steerFL: number; steerFR: number } {
  if (Math.abs(delta) < 1e-6) {
    return { steerFL: 0, steerFR: 0 };
  }
  const R = wheelbase / Math.tan(delta); // Dương khi rẽ trái, âm khi rẽ phải
  const halfT = frontTrack * 0.5;
  const steerFL = Math.atan(wheelbase / (R - halfT));
  const steerFR = Math.atan(wheelbase / (R + halfT));
  return { steerFL, steerFR };
}

/**
 * Tính tọa độ thế giới và góc hướng của cả 4 bánh xe (dùng cho cả vẽ 3D và cảm biến đè vạch GĐ3).
 */
export function computeWheelPoses(
  x: number,
  z: number,
  yaw: number,
  steerFL: number,
  steerFR: number,
  spec: VehicleSpec,
  ground: GroundSampler,
): [WheelPose, WheelPose, WheelPose, WheelPose] {
  const { wheelbase, frontTrack, rearTrack, rearTireWidth } = spec.dimensions;
  const sinY = Math.sin(yaw);
  const cosY = Math.cos(yaw);
  // Vector hướng trước: (sinY, cosY); vector hướng trái (+X cục bộ): (cosY, -sinY)
  const fx = sinY;
  const fz = cosY;
  const lx = cosY;
  const lz = -sinY;

  const frontTireWidth = Math.min(rearTireWidth, 0.24);
  const halfFT = frontTrack * 0.5;
  const halfRT = rearTrack * 0.5;

  const makeWheel = (
    id: WheelPose['id'],
    localLeft: number,
    localFwd: number,
    steerAngle: number,
    contactWidth: number,
  ): WheelPose => {
    const wx = x + fx * localFwd + lx * localLeft;
    const wz = z + fz * localFwd + lz * localLeft;
    const wy = ground.heightAt(wx, wz);
    return {
      id,
      x: wx,
      y: wy,
      z: wz,
      yaw: yaw + steerAngle,
      steerAngle,
      contactWidth,
      contactLength: TIRE_CONTACT_LENGTH,
    };
  };

  return [
    makeWheel('FL', halfFT, wheelbase, steerFL, frontTireWidth),
    makeWheel('FR', -halfFT, wheelbase, steerFR, frontTireWidth),
    makeWheel('RL', halfRT, 0, 0, rearTireWidth),
    makeWheel('RR', -halfRT, 0, 0, rearTireWidth),
  ];
}

export interface ShiftResult {
  ok: boolean;
  reason?: string;
}

export interface StepEvents {
  stalledThisStep: boolean;
  stallReason?: string;
}

/**
 * Bộ mô phỏng vật lý xe chạy bước cố định 120 Hz.
 * Không phụ thuộc Three.js — kiểm thử trực tiếp được trên Node.js.
 */
export class VehiclePhysics {
  readonly spec: VehicleSpec;
  readonly state: VehicleState;
  private prevClutch = 0;
  private stallCooldown = 0;
  private smoothBrake = 0;
  private smoothThrottle = 0;

  constructor(
    cls: LicenseClass = 'B',
    transmission: TransmissionType = 'MT',
    spawn: { x?: number; z?: number; yaw?: number; handbrake?: boolean } = {},
    ground?: GroundSampler,
  ) {
    this.spec = getVehicleSpec(cls);
    const validTx: TransmissionType = this.spec.supportedTransmissions.includes(transmission)
      ? transmission
      : this.spec.supportedTransmissions[0];

    const x = spawn.x ?? 0;
    const z = spawn.z ?? 0;
    const yaw = spawn.yaw ?? 0;
    const sampler: GroundSampler = ground ?? { heightAt: () => 0 };
    const y = sampler.heightAt(x, z);
    const wheels = computeWheelPoses(x, z, yaw, 0, 0, this.spec, sampler);

    this.state = {
      cls,
      transmission: validTx,
      x,
      y,
      z,
      yaw,
      pitch: 0,
      visualPitchOffset: 0,
      visualRoll: 0,
      clutchVibration: 0,
      speed: 0,
      accel: 0,
      slopeGrade: 0,
      steeringWheelDeg: 0,
      steerRad: 0,
      steerFL: 0,
      steerFR: 0,
      wheelSpinRad: 0,
      engineRunning: true,
      stalled: false,
      stallCount: 0,
      rpm: this.spec.drivetrain.idleRpm,
      manualGear: 0,
      autoSelector: 'P',
      autoActiveGear: 0,
      handbrake: spawn.handbrake ?? true,
      seatbelt: false,
      blinker: 0,
      hazard: false,
      braking: false,
      throttle: 0,
      brake: 0,
      clutch: 0,
      rollingBack: false,
      wheels,
    };

    this.updateSlope(sampler);
  }

  reset(
    pose: { x: number; z: number; yaw: number; handbrake?: boolean; gear?: ManualGear; autoSelector?: AutomaticGear },
    ground: GroundSampler,
  ): void {
    const s = this.state;
    s.x = pose.x;
    s.z = pose.z;
    s.yaw = pose.yaw;
    s.y = ground.heightAt(pose.x, pose.z);
    s.speed = 0;
    s.accel = 0;
    s.steeringWheelDeg = 0;
    s.steerRad = 0;
    s.steerFL = 0;
    s.steerFR = 0;
    s.visualPitchOffset = 0;
    s.visualRoll = 0;
    s.clutchVibration = 0;
    s.engineRunning = true;
    s.stalled = false;
    s.rpm = this.spec.drivetrain.idleRpm;
    s.manualGear = pose.gear ?? 0;
    s.autoSelector = pose.autoSelector ?? 'P';
    s.autoActiveGear = s.autoSelector === 'D' ? 1 : s.autoSelector === 'R' ? -1 : 0;
    s.handbrake = pose.handbrake ?? true;
    s.rollingBack = false;
    s.braking = false;
    this.prevClutch = 0;
    this.stallCooldown = 0;
    this.smoothBrake = 0;
    this.smoothThrottle = 0;
    this.updateSlope(ground);
    s.wheels = computeWheelPoses(s.x, s.z, s.yaw, 0, 0, this.spec, ground);
  }

  setTransmission(tx: TransmissionType): void {
    if (!this.spec.supportedTransmissions.includes(tx)) return;
    this.state.transmission = tx;
    this.state.speed = 0;
    this.state.accel = 0;
    this.state.engineRunning = true;
    this.state.stalled = false;
    this.state.rpm = this.spec.drivetrain.idleRpm;
    this.state.manualGear = 0;
    this.state.autoSelector = 'P';
    this.state.autoActiveGear = 0;
    this.state.handbrake = true;
    this.state.clutchVibration = 0;
  }

  toggleEngine(): boolean {
    const s = this.state;
    if (s.engineRunning) {
      s.engineRunning = false;
      s.stalled = false;
      return false;
    }
    // Khởi động lại máy: ở MT nên đạp côn hoặc về N; nếu đang gài số mà nhả côn vẫn cho đề nếu đang dừng hoặc nhắc
    if (s.transmission === 'MT' && s.manualGear !== 0 && s.clutch < 0.5) {
      s.manualGear = 0;
    }
    s.engineRunning = true;
    s.stalled = false;
    s.rpm = this.spec.drivetrain.idleRpm;
    this.stallCooldown = 0.25;
    return true;
  }

  toggleHandbrake(): boolean {
    this.state.handbrake = !this.state.handbrake;
    return this.state.handbrake;
  }

  setHandbrake(on: boolean): void {
    this.state.handbrake = on;
  }

  toggleSeatbelt(): boolean {
    this.state.seatbelt = !this.state.seatbelt;
    return this.state.seatbelt;
  }

  setBlinker(dir: BlinkerState): void {
    this.state.blinker = this.state.blinker === dir ? 0 : dir;
  }

  toggleHazard(): boolean {
    this.state.hazard = !this.state.hazard;
    return this.state.hazard;
  }

  /**
   * Sang số cho số sàn (MT).
   * Về số 0 (N) luôn được; sang số 1..5 hoặc R bắt buộc đạp côn >= 65%.
   */
  setManualGear(target: ManualGear, currentClutch = this.state.clutch): ShiftResult {
    const s = this.state;
    if (s.transmission !== 'MT') {
      return { ok: false, reason: 'Xe đang ở chế độ số tự động' };
    }
    if (target === s.manualGear) return { ok: true };

    if (target !== 0 && currentClutch < 0.65) {
      return { ok: false, reason: 'Phải đạp côn (Shift) để sang số' };
    }
    if (target === -1 && s.speed > 0.6) {
      return { ok: false, reason: 'Dừng hẳn xe trước khi vào số lùi (R)' };
    }
    if (target > 0 && s.speed < -0.6) {
      return { ok: false, reason: 'Dừng hẳn xe trước khi vào số tiến' };
    }

    s.manualGear = target;
    return { ok: true };
  }

  shiftUp(currentClutch = this.state.clutch, currentBrake = this.state.brake): ShiftResult {
    if (this.state.transmission === 'AT') {
      const order: AutomaticGear[] = ['P', 'R', 'N', 'D'];
      const idx = order.indexOf(this.state.autoSelector);
      if (idx < order.length - 1) {
        return this.setAutoSelector(order[idx + 1], currentBrake);
      }
      return { ok: true };
    }
    const next = Math.min(5, this.state.manualGear + 1) as ManualGear;
    return this.setManualGear(next, currentClutch);
  }

  shiftDown(currentClutch = this.state.clutch, currentBrake = this.state.brake): ShiftResult {
    if (this.state.transmission === 'AT') {
      const order: AutomaticGear[] = ['P', 'R', 'N', 'D'];
      const idx = order.indexOf(this.state.autoSelector);
      if (idx > 0) {
        return this.setAutoSelector(order[idx - 1], currentBrake);
      }
      return { ok: true };
    }
    const prev = Math.max(-1, this.state.manualGear - 1) as ManualGear;
    return this.setManualGear(prev, currentClutch);
  }

  /**
   * Chuyển cần số tự động P-R-N-D.
   * Quy định mục 7.2: phải đạp phanh mới ra khỏi số P.
   */
  setAutoSelector(target: AutomaticGear, currentBrake = this.state.brake): ShiftResult {
    const s = this.state;
    if (s.transmission !== 'AT') {
      return { ok: false, reason: 'Xe đang ở chế độ số sàn' };
    }
    if (target === s.autoSelector) return { ok: true };

    if (s.autoSelector === 'P' && target !== 'P' && currentBrake < 0.25) {
      return { ok: false, reason: 'Đạp phanh chân trước khi ra khỏi số P' };
    }
    if (target === 'P' && Math.abs(s.speed) > 0.4) {
      return { ok: false, reason: 'Dừng hẳn xe trước khi về số P' };
    }
    if (target === 'R' && s.speed > 0.6) {
      return { ok: false, reason: 'Dừng hẳn xe trước khi vào số R' };
    }
    if (target === 'D' && s.speed < -0.6) {
      return { ok: false, reason: 'Dừng hẳn xe trước khi vào số D' };
    }

    s.autoSelector = target;
    s.autoActiveGear = target === 'D' ? 1 : target === 'R' ? -1 : 0;
    return { ok: true };
  }

  /**
   * Tiến 1 bước vật lý cố định dt (chuẩn 1/120 s).
   */
  step(dt: number, input: ControlInput, ground: GroundSampler): StepEvents {
    const s = this.state;
    const dtParams = this.spec.drivetrain;
    const dim = this.spec.dimensions;
    const events: StepEvents = { stalledThisStep: false };

    if (this.stallCooldown > 0) {
      this.stallCooldown = Math.max(0, this.stallCooldown - dt);
    }

    const rawThrottle = clamp(input.throttle, 0, 1);
    const rawBrake = clamp(input.brake, 0, 1);
    const clutch = s.transmission === 'MT' ? clamp(input.clutch, 0, 1) : 0;
    const allowAutoCreep = input.autoCreep ?? true;

    // Điều biến chân ga & phanh thủy lực mượt (tránh giật cục khi nhấp phím nhưng vẫn phanh kịp trong 3 s)
    const throttleRate = rawThrottle > this.smoothThrottle ? 14 : 11;
    const brakeRate = rawBrake > this.smoothBrake ? (rawBrake >= 0.85 ? 34 : 16) : 13;
    this.smoothThrottle += (rawThrottle - this.smoothThrottle) * (1 - Math.exp(-throttleRate * dt));
    this.smoothBrake += (rawBrake - this.smoothBrake) * (1 - Math.exp(-brakeRate * dt));
    if (rawThrottle === 0 && this.smoothThrottle < 0.004) this.smoothThrottle = 0;
    if (rawBrake === 0 && this.smoothBrake < 0.004) this.smoothBrake = 0;

    const throttle = this.smoothThrottle;
    const brake = this.smoothBrake;
    s.throttle = rawThrottle;
    s.brake = rawBrake;
    s.clutch = clutch;
    s.braking = rawBrake > 0.05 || brake > 0.06;

    // 1. Cập nhật góc vô lăng và góc Ackermann
    this.updateSteering(dt, input);

    // 2. Lấy độ dốc tại vị trí hiện tại
    const sinTheta = this.updateSlope(ground);

    // 3. Truyền động (AT hoặc MT) -> lực đẩy bánh xe F_drive
    let driveForce = 0;
    let clutchReleaseRate = 0;
    if (s.transmission === 'MT') {
      clutchReleaseRate = (this.prevClutch - clutch) / Math.max(dt, 1e-4);
      const mtOut = this.stepManualDrivetrain(dt, throttle, clutch, clutchReleaseRate, allowAutoCreep);
      driveForce = mtOut.driveForce;
      if (mtOut.stalled) {
        events.stalledThisStep = true;
        events.stallReason = mtOut.reason;
      }
    } else {
      driveForce = this.stepAutoDrivetrain(dt, throttle, brake, allowAutoCreep);
      s.clutchVibration = 0;
    }
    this.prevClutch = clutch;

    // 4. Phương trình dọc trục: m*a = F_động_cơ - F_phanh - F_lăn - F_cản_gió - m*g*sinθ
    const m = dtParams.massKg;
    const gravityForce = -m * GRAVITY * sinTheta;
    const aeroForce = -dtParams.aeroDragCoeff * s.speed * Math.abs(s.speed);
    const normalForce = m * GRAVITY * Math.cos(s.pitch);
    const rollingMax = dtParams.rollingResistance * normalForce;

    // Đường cong phanh tăng tiến êm dịu + giảm giật mũi xe lúc gần dừng hẳn (< 0,6 m/s) trên đường bằng
    const progressiveBrake = brake > 0 ? Math.pow(brake, 1.16) : 0;
    const nearStopEase =
      Math.abs(s.speed) < 0.6 && Math.abs(s.slopeGrade) < 0.025 && brake > 0 && rawBrake < 0.95
        ? 0.68 + 0.32 * clamp(Math.abs(s.speed) / 0.6, 0, 1)
        : 1.0;

    // Khóa số P trên xe AT giữ cứng xe như phanh đỗ cơ khí
    const parkLockForce = s.transmission === 'AT' && s.autoSelector === 'P' ? 14000 : 0;
    const brakeForceMag =
      progressiveBrake * nearStopEase * dtParams.maxBrakeForceN +
      (s.handbrake ? dtParams.maxHandbrakeForceN : 0) +
      parkLockForce;

    // Lực hãm trôi tự nhiên khi thả hết ga (nếu tắt tự bò -> xe giảm tốc đều, êm về 0 km/h)
    const coastDragForce =
      !allowAutoCreep && rawThrottle < 0.02 && Math.abs(s.speed) > 0.03
        ? -Math.sign(s.speed) * m * (0.42 + Math.min(0.45, Math.abs(s.speed) * 0.08))
        : 0;

    const netActiveForce = driveForce + gravityForce + aeroForce + coastDragForce;
    const speedEps = 0.012;

    if (Math.abs(s.speed) < speedEps) {
      // Ma sát tĩnh: phanh + phanh tay + cản lăn giữ xe đứng yên khi đủ lớn
      const staticHold = brakeForceMag + rollingMax;
      if (Math.abs(netActiveForce) <= staticHold) {
        s.speed = 0;
        s.accel = 0;
      } else {
        const moveDir = Math.sign(netActiveForce);
        const totalForce = netActiveForce - moveDir * staticHold;
        s.accel = totalForce / m;
        s.speed += s.accel * dt;
      }
    } else {
      const dir = Math.sign(s.speed);
      const resistMag = brakeForceMag + rollingMax;
      const totalForce = netActiveForce - dir * resistMag;
      const nextSpeed = s.speed + (totalForce / m) * dt;
      // Không cho lực phanh / cản lăn làm xe giật ngược chiều qua 0
      if (Math.sign(nextSpeed) !== dir && Math.abs(netActiveForce) <= resistMag) {
        s.speed = 0;
        s.accel = 0;
      } else {
        s.accel = (nextSpeed - s.speed) / dt;
        s.speed = nextSpeed;
      }
    }

    // 5. Cập nhật động học lái hai bánh (kinematic bicycle, midpoint integration cho bán kính chuẩn tuyệt đối)
    const omega = (s.speed / dim.wheelbase) * Math.tan(s.steerRad);
    const midYaw = s.yaw + 0.5 * omega * dt;
    // Thành phần vận tốc chiếu lên mặt phẳng ngang XZ theo độ dốc
    const horizSpeed = s.speed * Math.cos(s.pitch);
    s.x += horizSpeed * Math.sin(midYaw) * dt;
    s.z += horizSpeed * Math.cos(midYaw) * dt;
    s.yaw = normalizeAngle(s.yaw + omega * dt);

    // 5b. Chặn cứng bởi hàng rào bao quanh sân: cả 4 góc thân xe không bao giờ vượt ra khỏi map
    if (ground.fenceBounds) {
      const margin = 0.28;
      const minX = ground.fenceBounds.minX + margin;
      const maxX = ground.fenceBounds.maxX - margin;
      const minZ = ground.fenceBounds.minZ + margin;
      const maxZ = ground.fenceBounds.maxZ - margin;

      const fx = Math.sin(s.yaw);
      const fz = Math.cos(s.yaw);
      const lx = Math.cos(s.yaw);
      const lz = -Math.sin(s.yaw);
      const uFront = dim.wheelbase + dim.frontOverhang;
      const uRear = -dim.rearOverhang;
      const halfW = dim.width * 0.5;

      const corners: [number, number][] = [
        [s.x + fx * uFront + lx * halfW, s.z + fz * uFront + lz * halfW],
        [s.x + fx * uFront - lx * halfW, s.z + fz * uFront - lz * halfW],
        [s.x + fx * uRear + lx * halfW, s.z + fz * uRear + lz * halfW],
        [s.x + fx * uRear - lx * halfW, s.z + fz * uRear - lz * halfW],
      ];

      let pushX = 0;
      let pushZ = 0;
      for (const [cx, cz] of corners) {
        if (cx < minX) pushX = Math.max(pushX, minX - cx);
        if (cx > maxX) pushX = Math.min(pushX, maxX - cx);
        if (cz < minZ) pushZ = Math.max(pushZ, minZ - cz);
        if (cz > maxZ) pushZ = Math.min(pushZ, maxZ - cz);
      }
      if (pushX !== 0 || pushZ !== 0) {
        s.x += pushX;
        s.z += pushZ;
        // Triệt tiêu vận tốc đâm xuyên ra phía hàng rào
        const vx = s.speed * fx;
        const vz = s.speed * fz;
        const pushingOut = (pushX > 0 && vx < 0) || (pushX < 0 && vx > 0) || (pushZ > 0 && vz < 0) || (pushZ < 0 && vz > 0);
        if (pushingOut) {
          s.speed = 0;
          s.accel = 0;
        }
      }
    }

    s.y = ground.heightAt(s.x, s.z);

    // Góc lăn bánh xe theo quãng đường thực
    s.wheelSpinRad += (s.speed * dt) / dtParams.wheelRadiusM;

    // Cập nhật lại độ dốc & tọa độ 4 bánh tại vị trí mới
    this.updateSlope(ground);
    s.wheels = computeWheelPoses(s.x, s.z, s.yaw, s.steerFL, s.steerFR, this.spec, ground);

    // Cờ tụt dốc (đang trên dốc dương và trượt lùi dù không cài số lùi)
    const inReverse =
      (s.transmission === 'MT' && s.manualGear === -1) ||
      (s.transmission === 'AT' && s.autoSelector === 'R');
    s.rollingBack = s.slopeGrade > 0.03 && s.speed < -0.04 && !inReverse;

    // 6. Chúi đầu và nghiêng thân xe mượt như giảm xóc thực (chỉ để nhìn, không ảnh hưởng vật lý hay chấm điểm)
    const targetPitchOff = clamp(-s.accel * 0.0068, -0.036, 0.036);
    const lateralAccel = s.speed * omega;
    const targetRoll = clamp(lateralAccel * 0.0096, -0.044, 0.044);
    const suspBlend = 1 - Math.exp(-6.8 * dt);
    s.visualPitchOffset += (targetPitchOff - s.visualPitchOffset) * suspBlend;
    s.visualRoll += (targetRoll - s.visualRoll) * suspBlend;

    return events;
  }

  private updateSteering(dt: number, input: ControlInput): void {
    const s = this.state;
    const maxDeg = this.spec.maxSteeringWheelDeg;
    const maxRate = this.spec.keySteerRateDegPerSec;

    if (input.steerTargetDeg !== null) {
      const target = clamp(input.steerTargetDeg, -maxDeg, maxDeg);
      const diff = target - s.steeringWheelDeg;
      const maxStep = maxRate * 2.2 * dt; // Vô lăng cảm ứng theo tay nhanh và mượt
      s.steeringWheelDeg += clamp(diff, -maxStep, maxStep);
    } else if (Math.abs(input.steerAxis) > 1e-3) {
      s.steeringWheelDeg = clamp(
        s.steeringWheelDeg + input.steerAxis * maxRate * dt,
        -maxDeg,
        maxDeg,
      );
    } else if (input.autoCenterSteer) {
      // Tự trả lái tỷ lệ theo vận tốc (xe đứng yên vẫn trả nhẹ để dễ chơi phím)
      const speedFactor = 0.45 + Math.min(1.6, Math.abs(s.speed) * 0.28);
      const returnRate = maxRate * 0.72 * speedFactor;
      if (Math.abs(s.steeringWheelDeg) <= returnRate * dt) {
        s.steeringWheelDeg = 0;
      } else {
        s.steeringWheelDeg -= Math.sign(s.steeringWheelDeg) * returnRate * dt;
      }
    }

    s.steerRad = (s.steeringWheelDeg / maxDeg) * this.spec.maxSteerRad;
    const ack = computeAckermannAngles(
      s.steerRad,
      this.spec.dimensions.wheelbase,
      this.spec.dimensions.frontTrack,
    );
    s.steerFL = ack.steerFL;
    s.steerFR = ack.steerFR;
  }

  private updateSlope(ground: GroundSampler): number {
    const s = this.state;
    const L = this.spec.dimensions.wheelbase;
    const yRear = ground.heightAt(s.x, s.z);
    const fx = s.x + Math.sin(s.yaw) * L;
    const fz = s.z + Math.cos(s.yaw) * L;
    const yFront = ground.heightAt(fx, fz);
    const sinTheta = clamp((yFront - yRear) / L, -0.5, 0.5);
    s.pitch = Math.asin(sinTheta);
    s.slopeGrade = Math.tan(s.pitch);
    return sinTheta;
  }

  private getManualGearSignedRatio(gear: ManualGear): number {
    const dt = this.spec.drivetrain;
    if (gear === 0) return 0;
    if (gear === -1) return -dt.reverseGear * dt.finalDrive;
    return dt.forwardGears[gear - 1] * dt.finalDrive;
  }

  private stepManualDrivetrain(
    dt: number,
    throttle: number,
    clutch: number,
    clutchReleaseRate: number,
    allowAutoCreep: boolean,
  ): { driveForce: number; stalled: boolean; reason?: string } {
    const s = this.state;
    const p = this.spec.drivetrain;

    const release = 1 - clutch; // 0 = đạp hết côn, 1 = nhả hết côn
    const engage = smoothstep(CLUTCH_BITE_START, CLUTCH_BITE_END, release);
    const gearRatio = this.getManualGearSignedRatio(s.manualGear);

    if (!s.engineRunning) {
      s.rpm = Math.max(0, s.rpm - 1800 * dt);
      s.clutchVibration = 0;
      // Phanh động cơ nhẹ khi máy tắt mà vẫn gài số đóng côn
      if (gearRatio !== 0 && engage > 0.1) {
        const dragForce = -Math.sign(s.speed) * Math.min(Math.abs(s.speed) * 400, 900) * engage;
        return { driveForce: dragForce, stalled: false };
      }
      return { driveForce: 0, stalled: false };
    }

    // Bộ điều tốc không tải (idle governor) giữ vòng tua quanh idleRpm và chống tắt khi đỡ côn êm trên đường bằng
    const idleError = p.idleRpm - s.rpm;
    const idleThrottle = clamp(0.11 + idleError * 0.0022, 0, 0.44);
    // Bướm ga phi tuyến nhẹ giúp mớm ga 20-35% khi khởi hành / đề-pa đủ mô-men như xe thật
    const pedalThrottle = throttle > 0 ? Math.pow(throttle, 0.75) : 0;
    const effThrottle = Math.max(pedalThrottle, idleThrottle);

    const maxAvailableTorque = p.maxTorqueNm * torqueCurveFactor(s.rpm, p.fuelType, p.redlineRpm);
    const engineGrossTorque = effThrottle * maxAvailableTorque;
    const engineFriction = 6 + (s.rpm / p.redlineRpm) * 24;

    // Không gài số hoặc cắt hết côn: động cơ quay tự do
    if (gearRatio === 0 || engage <= 0.001) {
      const netEngineTorque = engineGrossTorque - engineFriction;
      const dOmega = netEngineTorque / (ENGINE_INERTIA * 1.6);
      s.rpm = clamp(s.rpm + (dOmega * 60) / (2 * Math.PI) * dt, p.idleRpm * 0.9, p.redlineRpm);
      s.clutchVibration = 0;
      return { driveForce: 0, stalled: false };
    }

    // Tốc độ trục sơ cấp hộp số quy đổi từ tốc độ bánh xe
    const wheelRpm = (s.speed / (2 * Math.PI * p.wheelRadiusM)) * 60;
    const shaftRpm = wheelRpm * gearRatio; // cùng dấu khi đi đúng chiều số

    // Kiểm tra nhả côn đột ngột khi xe đang đứng yên/rất chậm và ít ga -> chết máy ngay
    const rpmSlip = s.rpm - shaftRpm;
    if (
      this.stallCooldown <= 0 &&
      Math.abs(s.speed) < 0.8 &&
      throttle < 0.14 &&
      engage > 0.72 &&
      clutchReleaseRate > 1.8 &&
      shaftRpm < 380
    ) {
      s.engineRunning = false;
      s.stalled = true;
      s.stallCount += 1;
      s.rpm = 0;
      s.clutchVibration = 0;
      return { driveForce: 0, stalled: true, reason: 'Nhả côn quá nhanh khiến xe bị chết máy' };
    }

    // Mô-men truyền qua lá côn tăng tiến mượt trong vùng điểm bám 35-60% và khóa chặt khi nhả hết côn
    const clutchCapacityNm = p.maxTorqueNm * (0.28 * engage + 1.45 * engage * engage);
    const slipGain = 0.052 * engage + 0.145 * engage * engage;
    const clutchTorque = clamp(rpmSlip * slipGain, -clutchCapacityNm, clutchCapacityNm);

    // Cập nhật vòng tua bánh đà động cơ (tính cả quán tính bánh đà + mâm ép)
    const netEngineTorque = engineGrossTorque - engineFriction - clutchTorque;
    const dRpm = ((netEngineTorque / (ENGINE_INERTIA * 1.6)) * 60) / (2 * Math.PI) * dt;
    s.rpm = clamp(s.rpm + dRpm, 0, p.redlineRpm);

    // Rung nhẹ thân xe ở điểm bám côn khi có độ trượt và đang truyền lực
    const inBiteZone = engage > 0.06 && engage < 0.92;
    s.clutchVibration = inBiteZone ? clamp(Math.abs(clutchTorque) / 48, 0, 1) : 0;

    // Chết máy nếu vòng tua tụt dưới ngưỡng stallRpm khi côn đang đóng mạnh
    if (this.stallCooldown <= 0 && s.rpm < p.stallRpm && engage > 0.55) {
      s.engineRunning = false;
      s.stalled = true;
      s.stallCount += 1;
      s.rpm = 0;
      s.clutchVibration = 0;
      return { driveForce: 0, stalled: true, reason: 'Vòng tua tụt quá thấp, xe bị chết máy' };
    }

    // Khi tắt tự bò và người lái nhả hết ga: không kéo xe tự trôi đi mà cho xe trôi chậm tự nhiên về 0
    if (!allowAutoCreep && throttle < 0.02 && clutchTorque > 0) {
      const coastDrive = Math.abs(s.speed) > 0.08 ? -Math.sign(s.speed) * 260 * engage : 0;
      s.rpm = Math.max(p.idleRpm, s.rpm + (p.idleRpm - s.rpm) * (1 - Math.exp(-6 * dt)));
      return { driveForce: coastDrive, stalled: false };
    }

    // Đổi mô-men trục sang lực kéo tại mặt tiếp xúc lốp
    const driveForce = (clutchTorque * gearRatio * DRIVETRAIN_EFFICIENCY) / p.wheelRadiusM;
    return { driveForce, stalled: false };
  }

  private stepAutoDrivetrain(dt: number, throttle: number, brake: number, allowAutoCreep: boolean): number {
    const s = this.state;
    const p = this.spec.drivetrain;

    if (!s.engineRunning) {
      s.rpm = Math.max(0, s.rpm - 1800 * dt);
      return 0;
    }

    if (s.autoSelector === 'P' || s.autoSelector === 'N') {
      s.autoActiveGear = 0;
      const targetRpm = p.idleRpm + throttle * (p.redlineRpm - p.idleRpm) * 0.72;
      s.rpm += (targetRpm - s.rpm) * (1 - Math.exp(-7 * dt));
      return 0;
    }

    const isReverse = s.autoSelector === 'R';
    if (isReverse) {
      s.autoActiveGear = -1;
    } else {
      // Tự động lên/xuống số theo vận tốc và mức đạp ga
      const kmh = Math.max(0, s.speed * 3.6);
      const shiftBias = throttle * 14;
      if (s.autoActiveGear < 1) s.autoActiveGear = 1;
      const upSpeeds = [0, 16 + shiftBias, 30 + shiftBias, 48 + shiftBias, 68 + shiftBias, 999];
      const downSpeeds = [0, 0, 11 + shiftBias * 0.5, 22 + shiftBias * 0.5, 38 + shiftBias * 0.5, 55];

      if (s.autoActiveGear < 5 && kmh > upSpeeds[s.autoActiveGear]) {
        s.autoActiveGear += 1;
      } else if (s.autoActiveGear > 1 && kmh < downSpeeds[s.autoActiveGear]) {
        s.autoActiveGear -= 1;
      }
    }

    const gearRatio = isReverse
      ? -p.reverseGear * p.finalDrive
      : p.forwardGears[s.autoActiveGear - 1] * p.finalDrive;

    const dir = isReverse ? -1 : 1;
    const dirSpeed = s.speed * dir;

    // Bò xe bằng biến mô (torque converter creep): chỉ kích hoạt khi bật tùy chọn tự bò
    let creepTorque = 0;
    if (allowAutoCreep && brake < 0.08 && throttle < 0.08) {
      const speedDeficit = clamp((p.atCreepSpeedMs - dirSpeed) / p.atCreepSpeedMs, 0, 1.4);
      creepTorque = 30 * speedDeficit;
    }

    // Lực kéo từ bàn đạp ga qua biến mô (khuếch đại mô-men nhẹ lúc khởi hành)
    const converterBoost = dirSpeed < 2.5 ? 1.35 : 1.0;
    const curve = torqueCurveFactor(s.rpm, p.fuelType, p.redlineRpm);
    const gasTorque = throttle * p.maxTorqueNm * curve * converterBoost;

    // Khi thả hết ga: phanh động cơ nhẹ giúp xe giảm tốc mượt về 0 thay vì trôi mãi
    const wheelRpm = (s.speed / (2 * Math.PI * p.wheelRadiusM)) * 60;
    const coupledRpm = Math.abs(wheelRpm * gearRatio);
    let engineBrakeTorque = 0;
    if (throttle < 0.03) {
      if (!allowAutoCreep) {
        engineBrakeTorque = dirSpeed > 0.04 ? -Math.min(24, 6 + dirSpeed * 4.2) : 0;
      } else if (dirSpeed > p.atCreepSpeedMs * 1.15) {
        engineBrakeTorque = -Math.min(18, (dirSpeed - p.atCreepSpeedMs) * 4);
      }
    }

    const wheelSideTorque = Math.max(creepTorque, gasTorque) + engineBrakeTorque;

    // Cập nhật vòng tua mượt theo biến mô
    const stallSlipRpm = p.idleRpm + throttle * 1450;
    const targetRpm = clamp(Math.max(stallSlipRpm, coupledRpm * 1.04), p.idleRpm, p.redlineRpm);
    s.rpm += (targetRpm - s.rpm) * (1 - Math.exp(-8 * dt));

    return (wheelSideTorque * gearRatio * DRIVETRAIN_EFFICIENCY) / p.wheelRadiusM;
  }
}

function normalizeAngle(rad: number): number {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
