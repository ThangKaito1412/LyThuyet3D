import type { VehicleSpec } from '../core/types';
import type { CourseLayout, Pose2D, StationId, Vec2 } from '../course/types';

export interface PolylineSample {
  point: Vec2;
  tangentYaw: number;
  s: number;
}

export interface ResampledPath {
  points: Vec2[];
  cumDist: number[];
  totalLength: number;
}

export interface StationGuideData {
  stationId: StationId;
  /** Đường tim xanh lá gợi ý cho bài hiện tại */
  path: Vec2[];
  /** Vị trí vạch dừng mục tiêu (nếu bài có yêu cầu dừng vạch) */
  stopTargetCenter: Vec2 | null;
  stopTargetYaw: number;
  stopTargetWidth: number;
}

export function forwardOf(yaw: number): Vec2 {
  return { x: Math.sin(yaw), z: Math.cos(yaw) };
}

export function leftOf(yaw: number): Vec2 {
  return { x: Math.cos(yaw), z: -Math.sin(yaw) };
}

export function localToWorld(origin: Pose2D, u: number, v: number): Vec2 {
  const f = forwardOf(origin.yaw);
  const l = leftOf(origin.yaw);
  return {
    x: origin.x + f.x * u + l.x * v,
    z: origin.z + f.z * u + l.z * v,
  };
}

export function worldToLocal(origin: Pose2D, p: Vec2): { u: number; v: number } {
  const dx = p.x - origin.x;
  const dz = p.z - origin.z;
  const f = forwardOf(origin.yaw);
  const l = leftOf(origin.yaw);
  return {
    u: dx * f.x + dz * f.z,
    v: dx * l.x + dz * l.z,
  };
}

export function normalizeAngle(rad: number): number {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/** Lấy mẫu đều polyline theo khoảng bước stepM (mét) để bám đường mượt ở 120 Hz */
export function resamplePolyline(pts: Vec2[], stepM = 0.5): ResampledPath {
  if (pts.length === 0) return { points: [], cumDist: [], totalLength: 0 };
  if (pts.length === 1) return { points: [{ ...pts[0] }], cumDist: [0], totalLength: 0 };

  const out: Vec2[] = [{ ...pts[0] }];
  const cum: number[] = [0];
  let total = 0;

  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const segLen = Math.hypot(b.x - a.x, b.z - a.z);
    if (segLen < 1e-4) continue;
    const steps = Math.max(1, Math.ceil(segLen / stepM));
    for (let k = 1; k <= steps; k++) {
      const t = k / steps;
      const nx = a.x + (b.x - a.x) * t;
      const nz = a.z + (b.z - a.z) * t;
      const prev = out[out.length - 1];
      const d = Math.hypot(nx - prev.x, nz - prev.z);
      if (d > 1e-4) {
        total += d;
        out.push({ x: nx, z: nz });
        cum.push(total);
      }
    }
  }
  return { points: out, cumDist: cum, totalLength: total };
}

/**
 * Chiếu điểm (x, z) lên đường tham chiếu và lấy điểm nhìn trước (lookahead) cách aheadM mét.
 * Hỗ trợ cửa sổ tìm kiếm quanh chỉ số cũ để tránh nhảy nhầm nhánh khi đường đi gần nhau.
 */
export function sampleLookahead(
  path: ResampledPath,
  x: number,
  z: number,
  lookaheadM: number,
  hintIndex?: number,
): {
  nearestIndex: number;
  nearestDist: number;
  sAlong: number;
  target: Vec2;
  tangentYaw: number;
  remainingM: number;
} {
  const pts = path.points;
  const n = pts.length;
  if (n < 2) {
    const p = pts[0] ?? { x, z };
    return { nearestIndex: 0, nearestDist: 0, sAlong: 0, target: p, tangentYaw: 0, remainingM: 0 };
  }

  let startIdx = 0;
  let endIdx = n - 1;
  if (hintIndex !== undefined && hintIndex >= 0 && hintIndex < n) {
    startIdx = Math.max(0, hintIndex - 12);
    endIdx = Math.min(n - 1, hintIndex + 40);
  }

  let bestIdx = startIdx;
  let bestD2 = Infinity;
  for (let i = startIdx; i <= endIdx; i++) {
    const dx = pts[i].x - x;
    const dz = pts[i].z - z;
    const d2 = dx * dx + dz * dz;
    if (d2 < bestD2) {
      bestD2 = d2;
      bestIdx = i;
    }
  }

  // Nếu quá xa khỏi cửa sổ gợi ý (> 7 m), quét toàn bộ đường
  if (bestD2 > 49 && (startIdx > 0 || endIdx < n - 1)) {
    for (let i = 0; i < n; i++) {
      const dx = pts[i].x - x;
      const dz = pts[i].z - z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) {
        bestD2 = d2;
        bestIdx = i;
      }
    }
  }

  const sAlong = path.cumDist[bestIdx];
  const targetS = Math.min(path.totalLength, sAlong + lookaheadM);

  let tIdx = bestIdx;
  while (tIdx < n - 1 && path.cumDist[tIdx] < targetS) {
    tIdx++;
  }

  const pPrev = pts[Math.max(0, tIdx - 1)];
  const pNext = pts[Math.min(n - 1, tIdx + 1)];
  const tangentYaw = Math.atan2(pNext.x - pPrev.x, pNext.z - pPrev.z);

  return {
    nearestIndex: bestIdx,
    nearestDist: Math.sqrt(bestD2),
    sAlong,
    target: pts[tIdx],
    tangentYaw,
    remainingM: Math.max(0, path.totalLength - sAlong),
  };
}

/**
 * Sinh đường tim tham số cho Bài 4 (Vệt bánh xe & Đường vòng vuông góc):
 * - Căn chính xác bánh sau bên phụ đi giữa vệt bánh (v_align = wheelTrackCenterV + rearTrack/2).
 * - Qua 2 góc vuông 90° theo bán kính quay thực của xe (spec.rearMinRadius), mở cua rộng về mép ngoài để không chạm vạch.
 */
export function buildStation4ReferencePath(layout: CourseLayout, spec: VehicleSpec): Vec2[] {
  const st4 = layout.stations.find((s) => s.id === 'vet_banh_vuong_goc');
  if (!st4) return [];

  // Bố cục SVG có hình học làn chữ Z riêng bám theo map-world.json -> dùng đúng tuyến đã tính mượt theo mép cỏ
  if (layout.layoutKind === 'svg' && st4.referencePath.length >= 2) {
    return st4.referencePath.map((p) => ({ ...p }));
  }

  const origin = st4.entryPose;
  const wt = layout.wheelTrackZone;
  const wtStartLocal = worldToLocal(origin, wt.start);
  const wtEndLocal = worldToLocal(origin, wt.end);
  const exitLocal = worldToLocal(origin, st4.exitPose);

  const Bv = st4.measuredDimensions.Bv ?? 2.2 * spec.dimensions.width;
  const Lv = st4.measuredDimensions.Lv ?? 2.0 * spec.dimensions.length;
  const halfBv = Bv * 0.5;
  const leg1Len = wtEndLocal.u + Math.max(4.5, spec.dimensions.length * 1.05);

  // Tọa độ v của tâm trục sau để 2 bánh bên phải (FR, RR) lăn chính giữa dải vệt bánh xe
  const vAlign = wtStartLocal.v + spec.dimensions.rearTrack * 0.5;

  // Mở cua chữ Z thông minh: bám gần mép ngoài của từng góc cua rồi bo cung tròn bán kính thực
  const R = Math.max(spec.rearMinRadius + 0.12, 4.28);
  const uLeg2 = leg1Len - Math.min(0.45, halfBv * 0.24); // hơi lệch về mép ngoài góc cua 2
  const uStart1 = Math.max(wtEndLocal.u + 0.25, uLeg2 - R);
  const vEnd1 = vAlign + R;

  // Cung 2 (rẽ phải từ hướng +v sang +u): kết thúc sát đường tâm đoạn ra (v = Lv)
  const vStart2 = Math.max(vEnd1 + 0.15, Lv - R);
  const uEnd2 = uLeg2 + R;

  const pts: Vec2[] = [
    localToWorld(origin, -2.5, vAlign * 0.4),
    localToWorld(origin, -0.8, vAlign),
    localToWorld(origin, 0.8, vAlign),
    localToWorld(origin, wtStartLocal.u, vAlign),
    localToWorld(origin, wtEndLocal.u, vAlign),
    localToWorld(origin, uStart1, vAlign),
  ];

  // Cung 1: quay 90° sang trái (+v) quanh tâm (uStart1, vAlign + R)
  const c1u = uStart1;
  const c1v = vAlign + R;
  const arcSteps = 14;
  for (let i = 1; i <= arcSteps; i++) {
    const theta = -Math.PI * 0.5 + (Math.PI * 0.5) * (i / arcSteps);
    pts.push(localToWorld(origin, c1u + Math.cos(theta) * R, c1v + Math.sin(theta) * R));
  }

  // Đoạn chuyển tiếp ngắn trên chân giữa (nếu vStart2 > vEnd1)
  if (vStart2 > vEnd1 + 0.05) {
    pts.push(localToWorld(origin, uLeg2, vStart2));
  }

  // Cung 2: quay 90° sang phải (+u) quanh tâm (uLeg2 + R, vStart2)
  const c2u = uLeg2 + R;
  const c2v = vStart2;
  for (let i = 1; i <= arcSteps; i++) {
    const theta = Math.PI - (Math.PI * 0.5) * (i / arcSteps);
    pts.push(localToWorld(origin, c2u + Math.cos(theta) * R, c2v + Math.sin(theta) * R));
  }

  pts.push(
    localToWorld(origin, Math.max(uEnd2 + 1.0, exitLocal.u), Lv),
    localToWorld(origin, exitLocal.u + 3.0, Lv),
  );
  return pts;
}

/**
 * Sinh đường tim tham số cho từng bài (dùng cho cả Autopilot và dải xanh hướng dẫn 3D).
 */
export function buildStationReferencePath(
  layout: CourseLayout,
  spec: VehicleSpec,
  stationId: StationId,
  intersectionPassIndex: 1 | 2 | 3 | 4 = 1,
): Vec2[] {
  if (stationId === 'vet_banh_vuong_goc') {
    return buildStation4ReferencePath(layout, spec);
  }
  if (stationId === 'nga_tu') {
    const pass =
      layout.intersection.passes.find((p) => p.passIndex === intersectionPassIndex) ??
      layout.intersection.passes[0];
    const extraExit = localToWorld(pass.exitPose, 4.5, 0);
    return [localToWorld(pass.entryPose, -2.5, 0), ...pass.pathPoints, extraExit];
  }

  const st = layout.stations.find((s) => s.id === stationId);
  if (!st) return [];

  // Trên bản đồ SVG, tuyến Bài 6 đã bao gồm sẵn đoạn vào hành lang và đoạn thoát chữ S nên dùng trực tiếp,
  // không kéo dài mù 2 m / 4,5 m khiến đường cắt ngang đảo cỏ.
  if (layout.layoutKind === 'svg' && stationId === 'quanh_co' && st.referencePath.length >= 2) {
    return st.referencePath.map((p) => ({ ...p }));
  }

  if (stationId === 'ghep_doc') {
    const zone = layout.parkingZones.find((z) => z.stationId === 'ghep_doc');
    if (zone) {
      const origin = st.entryPose;
      const bayLoc = worldToLocal(origin, zone.center);
      const exitLoc = worldToLocal(origin, st.exitPose);
      const Ed = st.measuredDimensions.Ed ?? 1.2 * spec.dimensions.length;
      const vApp = -(Ed * 0.5 - spec.dimensions.width * 0.5 - 0.36);
      const isReverseExit = Math.cos(st.exitPose.yaw - origin.yaw) < -0.5;
      if (isReverseExit) {
        return [
          localToWorld(origin, -1.0, 0),
          localToWorld(origin, bayLoc.u * 0.5, -vApp),
          localToWorld(origin, bayLoc.u + 1.6, -vApp - 1.0),
          zone.center,
          localToWorld(origin, bayLoc.u, 0),
          { x: st.exitPose.x, z: st.exitPose.z },
          localToWorld(st.exitPose, 3.0, 0),
        ];
      }
      return [
        localToWorld(origin, -1.0, 0),
        localToWorld(origin, bayLoc.u * 0.5, vApp),
        localToWorld(origin, bayLoc.u + 1.6, vApp + 1.0),
        zone.center,
        localToWorld(origin, bayLoc.u, 0),
        localToWorld(origin, exitLoc.u + 3.0, 0),
      ];
    }
  }

  if (stationId === 'ghep_ngang') {
    const zone = layout.parkingZones.find((z) => z.stationId === 'ghep_ngang');
    if (zone) {
      const origin = st.entryPose;
      const bayLoc = worldToLocal(origin, zone.center);
      const exitLoc = worldToLocal(origin, st.exitPose);
      const Lg = st.measuredDimensions.Lg ?? 1.5 * spec.dimensions.length;
      return [
        localToWorld(origin, -1.0, 0),
        localToWorld(origin, bayLoc.u + Lg * 0.5 + 1.2, -0.75),
        zone.center,
        localToWorld(origin, bayLoc.u + Lg * 0.5 + 1.8, 0),
        localToWorld(origin, exitLoc.u + 3.0, 0),
      ];
    }
  }

  const startPt = localToWorld(st.entryPose, -2.0, 0);
  const endPt = localToWorld(st.exitPose, 4.5, 0);
  return [startPt, ...st.referencePath, endPt];
}

/** Thông tin trực quan hóa đường dẫn xanh lá & vạch dừng mục tiêu cho bài đang chọn */
export function getStationGuideData(
  layout: CourseLayout,
  spec: VehicleSpec,
  stationId: StationId,
  intersectionPassIndex: 1 | 2 | 3 | 4 = 1,
): StationGuideData {
  const path = buildStationReferencePath(layout, spec, stationId, intersectionPassIndex);
  const stopLine =
    stationId === 'nga_tu'
      ? layout.intersection.passes.find((p) => p.passIndex === intersectionPassIndex)?.stopLine ?? null
      : layout.stopLines.find((s) => s.stationId === stationId) ?? null;

  return {
    stationId,
    path,
    stopTargetCenter: stopLine ? { ...stopLine.center } : null,
    stopTargetYaw: stopLine ? stopLine.yaw : 0,
    stopTargetWidth: stopLine ? stopLine.roadWidth : 3.8,
  };
}
