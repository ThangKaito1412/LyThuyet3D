import type { Vec2, VehicleSpec, VehicleState, WheelPose } from '../core/types';
import type {
  CurbLine,
  GateLine,
  LimitLine,
  ParkingZoneSpec,
  StopLine,
  WheelTrackZoneSpec,
} from '../course/types';

export interface WheelLineContact {
  wheelId: WheelPose['id'];
  lineId: string;
  stationId: string;
  /** Khoảng hở có dấu (mét): âm = đè lên vạch/bó vỉa, dương = còn cách vạch */
  clearanceM: number;
  point: Vec2;
}

export interface StopMeasurement {
  /** Khoảng cách có dấu từ mép trước cản trước tới mép gần của vạch dừng (mét). 0..tolerance = đạt, <0 = quá vạch, >tolerance = chưa đến */
  distanceM: number;
  /** Độ lệch ngang so với tâm vạch dừng (mét) */
  lateralOffsetM: number;
  /** Nằm trong phạm vi bề rộng làn của vạch dừng */
  withinLane: boolean;
}

export interface ParkingEvaluation {
  cornersInside: number;
  allInside: boolean;
  anyInside: boolean;
  /** Sai lệch góc hướng thân xe so với trục ô đỗ (rad, 0..PI/2) */
  headingErrorRad: number;
  /** Khoảng cách lớn nhất các góc bị thò ra ngoài ô (mét, 0 nếu toàn bộ trong ô) */
  maxOverflowM: number;
}

/**
 * 4 góc hình chiếu thân xe trên mặt phẳng XZ (FL, FR, RL, RR).
 * Tọa độ state.x, state.z là tâm trục sau; forward = (sin yaw, cos yaw), left = (cos yaw, -sin yaw).
 */
export function getVehicleBodyCorners(
  state: Pick<VehicleState, 'x' | 'z' | 'yaw'>,
  spec: VehicleSpec,
): [Vec2, Vec2, Vec2, Vec2] {
  const sinY = Math.sin(state.yaw);
  const cosY = Math.cos(state.yaw);
  const fx = sinY;
  const fz = cosY;
  const lx = cosY;
  const lz = -sinY;

  const front = spec.dimensions.wheelbase + spec.dimensions.frontOverhang;
  const rear = -spec.dimensions.rearOverhang;
  const halfW = spec.dimensions.width * 0.5;

  return [
    { x: state.x + fx * front + lx * halfW, z: state.z + fz * front + lz * halfW }, // FL
    { x: state.x + fx * front - lx * halfW, z: state.z + fz * front - lz * halfW }, // FR
    { x: state.x + fx * rear + lx * halfW, z: state.z + fz * rear + lz * halfW }, // RL
    { x: state.x + fx * rear - lx * halfW, z: state.z + fz * rear - lz * halfW }, // RR
  ];
}

/** Điểm giữa cản trước của xe */
export function getFrontBumperCenter(
  state: Pick<VehicleState, 'x' | 'z' | 'yaw'>,
  spec: VehicleSpec,
): Vec2 {
  const front = spec.dimensions.wheelbase + spec.dimensions.frontOverhang;
  return {
    x: state.x + Math.sin(state.yaw) * front,
    z: state.z + Math.cos(state.yaw) * front,
  };
}

/** Khoảng cách từ điểm (px, pz) tới hộp trục AABB [-hw, hw] x [-hl, hl] */
function pointToAabbDist(px: number, pz: number, hw: number, hl: number): number {
  const dx = Math.max(0, Math.abs(px) - hw);
  const dz = Math.max(0, Math.abs(pz) - hl);
  return Math.hypot(dx, dz);
}

/** Kiểm tra đoạn thẳng A->B có cắt AABB [-hw, hw] x [-hl, hl] không (Liang-Barsky) */
function segmentIntersectsAabb(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  hw: number,
  hl: number,
): boolean {
  let t0 = 0;
  let t1 = 1;
  const dx = bx - ax;
  const dz = bz - az;

  const clip = (p: number, q: number): boolean => {
    if (Math.abs(p) < 1e-12) return q >= 0;
    const r = q / p;
    if (p < 0) {
      if (r > t1) return false;
      if (r > t0) t0 = r;
    } else {
      if (r < t0) return false;
      if (r < t1) t1 = r;
    }
    return true;
  };

  if (!clip(-dx, ax + hw)) return false;
  if (!clip(dx, hw - ax)) return false;
  if (!clip(-dz, az + hl)) return false;
  if (!clip(dz, hl - az)) return false;
  return t0 <= t1;
}

/**
 * Khoảng cách Euclid chính xác tuyệt đối giữa đoạn thẳng A->B và hộp trục AABB [-hw, hw] x [-hl, hl].
 * Trả về 0 nếu đoạn thẳng chạm/xuyên qua hộp.
 */
function segmentToAabbDistance(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  hw: number,
  hl: number,
): number {
  if (segmentIntersectsAabb(ax, az, bx, bz, hw, hl)) return 0;

  const dx = bx - ax;
  const dz = bz - az;
  const lenSq = dx * dx + dz * dz;

  let best = Math.min(pointToAabbDist(ax, az, hw, hl), pointToAabbDist(bx, bz, hw, hl));
  if (lenSq < 1e-12) return best;

  const evalT = (t: number): void => {
    if (t <= 0 || t >= 1) return;
    const d = pointToAabbDist(ax + dx * t, az + dz * t, hw, hl);
    if (d < best) best = d;
  };

  // Giao với 4 đường biên mở rộng của AABB
  if (Math.abs(dx) > 1e-12) {
    evalT((-hw - ax) / dx);
    evalT((hw - ax) / dx);
  }
  if (Math.abs(dz) > 1e-12) {
    evalT((-hl - az) / dz);
    evalT((hl - az) / dz);
  }

  // Hình chiếu vuông góc của 4 đỉnh AABB lên đoạn AB
  const corners: readonly [number, number][] = [
    [-hw, -hl],
    [hw, -hl],
    [-hw, hl],
    [hw, hl],
  ];
  for (const [cx, cz] of corners) {
    const t = ((cx - ax) * dx + (cz - az) * dz) / lenSq;
    evalT(t);
  }

  return best;
}

/**
 * Khoảng hở có dấu giữa hình chữ nhật vết tiếp xúc bánh xe (width x 0,18 m)
 * và một đường dải (vạch giới hạn rộng 0,10 m hoặc bó vỉa).
 * Giá trị âm (ví dụ -0,001 m = 1 mm đè lên vạch) nghĩa là bánh đã chạm/đè vạch.
 */
export function wheelToRibbonClearance(
  wheel: WheelPose,
  points: readonly Vec2[],
  ribbonWidth: number,
): number {
  if (points.length < 2) return Infinity;

  const sinY = Math.sin(wheel.yaw);
  const cosY = Math.cos(wheel.yaw);
  // Hệ trục cục bộ của bánh: +u = trái (cosY, -sinY), +v = tiến (sinY, cosY)
  const hw = wheel.contactWidth * 0.5;
  const hl = wheel.contactLength * 0.5;
  const halfRibbon = ribbonWidth * 0.5;

  let minDist = Infinity;

  let prevX = points[0].x - wheel.x;
  let prevZ = points[0].z - wheel.z;
  let prevU = prevX * cosY - prevZ * sinY;
  let prevV = prevX * sinY + prevZ * cosY;

  for (let i = 1; i < points.length; i++) {
    const curX = points[i].x - wheel.x;
    const curZ = points[i].z - wheel.z;
    const curU = curX * cosY - curZ * sinY;
    const curV = curX * sinY + curZ * cosY;

    // Lọc nhanh theo hình bao (bounding) tránh tính thừa các đoạn ở xa
    const segMinU = Math.min(prevU, curU);
    const segMaxU = Math.max(prevU, curU);
    const segMinV = Math.min(prevV, curV);
    const segMaxV = Math.max(prevV, curV);
    const quickClearance =
      Math.max(segMinU - hw, -hw - segMaxU, segMinV - hl, -hl - segMaxV, 0) - halfRibbon;

    if (quickClearance < minDist) {
      const dist = segmentToAabbDistance(prevU, prevV, curU, curV, hw, hl) - halfRibbon;
      if (dist < minDist) {
        minDist = dist;
        if (minDist <= -halfRibbon) {
          return minDist;
        }
      }
    }

    prevU = curU;
    prevV = curV;
  }

  return minDist;
}

/**
 * Tìm khoảng hở nhỏ nhất của từng bánh xe đối với tập vạch giới hạn (hoặc chỉ 1 bài cụ thể).
 */
export function checkWheelsAgainstLimitLines(
  wheels: readonly WheelPose[],
  limitLines: readonly LimitLine[],
  stationFilter?: string,
): Map<string, WheelLineContact> {
  const result = new Map<string, WheelLineContact>();

  for (const w of wheels) {
    for (const line of limitLines) {
      if (stationFilter && line.stationId !== stationFilter) continue;
      if (line.kind === 'center_divider') continue;
      const clearance = wheelToRibbonClearance(w, line.points, line.width);
      const key = `${w.id}:${line.id}`;
      result.set(key, {
        wheelId: w.id,
        lineId: line.id,
        stationId: line.stationId,
        clearanceM: clearance,
        point: { x: w.x, z: w.z },
      });
    }
  }

  return result;
}

/**
 * Kiểm tra bất kỳ bánh xe nào có leo lên bó vỉa không (clearance < 0).
 */
export function findCurbMountContact(
  wheels: readonly WheelPose[],
  curbLines: readonly CurbLine[],
): WheelLineContact | null {
  for (const w of wheels) {
    for (const curb of curbLines) {
      const clearance = wheelToRibbonClearance(w, curb.points, curb.width);
      if (clearance < 0) {
        return {
          wheelId: w.id,
          lineId: curb.id,
          stationId: curb.stationId,
          clearanceM: clearance,
          point: { x: w.x, z: w.z },
        };
      }
    }
  }
  return null;
}

/**
 * Đo khoảng cách có dấu từ hình chiếu cản trước của xe đến mép gần của vạch dừng.
 * - `0 <= distanceM <= 0.50` -> Đạt
 * - `distanceM < 0` -> Dừng quá vạch
 * - `distanceM > 0.50` -> Dừng chưa đến vạch
 */
export function measureStopLineDistance(
  state: Pick<VehicleState, 'x' | 'z' | 'yaw'>,
  spec: VehicleSpec,
  stopLine: StopLine,
): StopMeasurement {
  const corners = getVehicleBodyCorners(state, spec);
  const fx = stopLine.forward.x;
  const fz = stopLine.forward.z;
  const lx = fz;
  const lz = -fx;

  // Mép gần của vạch dừng (phía xe đang tiến tới)
  const nearEdgeS = stopLine.center.x * fx + stopLine.center.z * fz - stopLine.lineWidth * 0.5;

  // Hình chiếu xa nhất về phía trước của 2 góc cản trước (FL, FR)
  const sFL = corners[0].x * fx + corners[0].z * fz;
  const sFR = corners[1].x * fx + corners[1].z * fz;
  const bumperS = Math.max(sFL, sFR);

  const frontCenter = getFrontBumperCenter(state, spec);
  const dx = frontCenter.x - stopLine.center.x;
  const dz = frontCenter.z - stopLine.center.z;
  const lateralOffsetM = dx * lx + dz * lz;

  return {
    distanceM: nearEdgeS - bumperS,
    lateralOffsetM,
    withinLane: Math.abs(lateralOffsetM) <= stopLine.roadWidth * 0.65,
  };
}

/**
 * Đánh giá vị trí 4 góc thân xe trong ô đỗ (ghép dọc / ghép ngang).
 */
export function evaluateParkingZone(
  state: Pick<VehicleState, 'x' | 'z' | 'yaw'>,
  spec: VehicleSpec,
  zone: ParkingZoneSpec,
): ParkingEvaluation {
  const corners = getVehicleBodyCorners(state, spec);
  const fx = Math.sin(zone.yaw);
  const fz = Math.cos(zone.yaw);
  const lx = fz;
  const lz = -fx;
  const halfL = zone.length * 0.5;
  const halfW = zone.width * 0.5;

  let cornersInside = 0;
  let maxOverflowM = 0;

  for (const c of corners) {
    const dx = c.x - zone.center.x;
    const dz = c.z - zone.center.z;
    const u = dx * fx + dz * fz;
    const v = dx * lx + dz * lz;
    const overU = Math.max(0, Math.abs(u) - halfL);
    const overV = Math.max(0, Math.abs(v) - halfW);
    const overflow = Math.hypot(overU, overV);
    if (overflow <= 1e-4) {
      cornersInside++;
    } else if (overflow > maxOverflowM) {
      maxOverflowM = overflow;
    }
  }

  let angleDiff = Math.abs(Math.atan2(Math.sin(state.yaw - zone.yaw), Math.cos(state.yaw - zone.yaw)));
  if (angleDiff > Math.PI * 0.5) {
    angleDiff = Math.PI - angleDiff;
  }

  return {
    cornersInside,
    allInside: cornersInside === 4,
    anyInside: cornersInside > 0,
    headingErrorRad: angleDiff,
    maxOverflowM,
  };
}

/**
 * Tọa độ cục bộ của 1 bánh xe so với hành lang vệt bánh xe (Bài 4).
 * s = vị trí dọc theo vệt bánh [0 .. length]; lat = độ lệch ngang so với tim vệt bánh.
 */
export function projectWheelOnTrack(
  wheel: Pick<WheelPose, 'x' | 'z'>,
  zone: WheelTrackZoneSpec,
): { s: number; lat: number; insideWidth: boolean; insideSpan: boolean } {
  const fx = zone.forward.x;
  const fz = zone.forward.z;
  const lx = fz;
  const lz = -fx;
  const dx = wheel.x - zone.start.x;
  const dz = wheel.z - zone.start.z;
  const s = dx * fx + dz * fz;
  const lat = dx * lx + dz * lz;
  const halfW = zone.width * 0.5;
  return {
    s,
    lat,
    insideWidth: Math.abs(lat) <= halfW,
    insideSpan: s >= 0 && s <= zone.length,
  };
}

/**
 * Kiểm tra đoạn chuyển động prev -> curr có cắt qua cổng GateLine không.
 * Trả về: +1 nếu đi qua đúng chiều normal, -1 nếu đi ngược chiều, 0 nếu không cắt.
 */
export function checkGateCrossing(prev: Vec2, curr: Vec2, gate: GateLine, extendM = 1.2): -1 | 0 | 1 {
  const gx = gate.b.x - gate.a.x;
  const gz = gate.b.z - gate.a.z;
  const glen = Math.hypot(gx, gz);
  if (glen < 1e-6) return 0;

  const ux = gx / glen;
  const uz = gz / glen;
  const ax = gate.a.x - ux * extendM;
  const az = gate.a.z - uz * extendM;
  const bx = gate.b.x + ux * extendM;
  const bz = gate.b.z + uz * extendM;

  const dx = curr.x - prev.x;
  const dz = curr.z - prev.z;
  const ex = bx - ax;
  const ez = bz - az;

  const denom = dx * ez - dz * ex;
  if (Math.abs(denom) < 1e-9) return 0;

  const qpx = ax - prev.x;
  const qpz = az - prev.z;
  const t = (qpx * ez - qpz * ex) / denom;
  const u = (qpx * dz - qpz * dx) / denom;

  if (t >= 0 && t <= 1 && u >= 0 && u <= 1) {
    const dir = dx * gate.normal.x + dz * gate.normal.z;
    return dir >= 0 ? 1 : -1;
  }
  return 0;
}

/**
 * Bộ theo dõi chạm vạch có độ trễ nhả (hysteresis >= 2 cm) và đếm giữ liên tục 5 giây.
 * Dùng cho từng cặp (bánh xe, vạch giới hạn) theo mục 8.1.
 */
export class LineTouchTracker {
  private readonly states = new Map<string, { touching: boolean; holdSec: number; sinceTouchSec: number }>();

  constructor(
    private readonly releaseHysteresisM = 0.02,
    private readonly repeatHoldSec = 5.0,
    /** Giãn cách tối thiểu giữa 2 lần "chạm mới" của cùng một cặp (bánh, vạch) để xe rung lắc sát vạch không bị trừ điểm dồn dập */
    private readonly retouchCooldownSec = 1.0,
  ) {}

  reset(): void {
    this.states.clear();
  }

  /**
   * Cập nhật 1 bước thời gian cho cặp khóa `key` với khoảng hở có dấu `clearanceM`.
   * Trả về:
   * - `newTouch`: vừa mới chạm vạch (trừ 5 điểm `de_vach`)
   * - `repeat5s`: giữ bánh trên vạch đủ thêm 5 giây liên tục (trừ 5 điểm `de_vach_5s`)
   */
  update(key: string, clearanceM: number, dt: number): { newTouch: boolean; repeat5s: boolean } {
    let st = this.states.get(key);
    if (!st) {
      st = { touching: false, holdSec: 0, sinceTouchSec: 1e6 };
      this.states.set(key, st);
    }

    let newTouch = false;
    let repeat5s = false;
    st.sinceTouchSec += dt;

    if (!st.touching) {
      if (clearanceM < 0) {
        st.touching = true;
        st.holdSec = 0;
        if (st.sinceTouchSec >= this.retouchCooldownSec) {
          newTouch = true;
        }
        st.sinceTouchSec = 0;
      }
    } else {
      if (clearanceM >= this.releaseHysteresisM) {
        st.touching = false;
        st.holdSec = 0;
      } else {
        st.holdSec += dt;
        if (st.holdSec >= this.repeatHoldSec) {
          st.holdSec -= this.repeatHoldSec;
          repeat5s = true;
        }
      }
    }

    return { newTouch, repeat5s };
  }
}
