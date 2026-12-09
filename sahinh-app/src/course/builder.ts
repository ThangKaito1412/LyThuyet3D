import luatData from '../../../sahinh/du-lieu/luat-sahinh.json';
import type { GroundSampler, LicenseClass } from '../core/types';
import { getVehicleSpec } from '../vehicle/specs';
import { DEFAULT_TRAFFIC_LIGHT_CYCLE } from './trafficLight';
import { generateCurbContours } from './curbGen';
import type {
  ConcretePadSpec,
  CourseLayout,
  CourseRampSpec,
  CrosswalkSpec,
  CurbLine,
  GateLine,
  GrassIslandSpec,
  HatchedZoneSpec,
  HazardZoneSpec,
  IntersectionPassSpec,
  IntersectionSpec,
  LimitLine,
  ParkingZoneSpec,
  Pose2D,
  RailCrossingSpec,
  RectBox,
  RoadArrowSpec,
  RoadSurface,
  RoadTextSpec,
  SignSpec,
  StationBlock,
  StationId,
  StopGuideSpec,
  StopLine,
  TrafficLightCycle,
  Vec2,
  WheelTrackZoneSpec,
} from './types';

const chung = luatData.hinh_hoc.chung;
const docRule = luatData.hinh_hoc.doc;
const docDownRule = luatData.gia_dinh.doc_xuong;
const duongSatRule = luatData.hinh_hoc.duong_sat;
const doiSoRule = luatData.hinh_hoc.doi_so;
const tenBaiMap = luatData.ten_bai as Record<StationId, string>;

const SHORT_NAMES: Record<StationId, string> = {
  xuat_phat: 'Xuất phát',
  nguoi_di_bo: 'Người đi bộ',
  doc: 'Dừng ngang dốc',
  vet_banh_vuong_goc: 'Vệt bánh & Vuông góc',
  nga_tu: 'Ngã tư đèn',
  quanh_co: 'Quanh co chữ S',
  ghep_doc: 'Ghép dọc',
  ghep_ngang: 'Ghép ngang',
  duong_sat: 'Đường sắt',
  doi_so: 'Đổi số đường bằng',
  ket_thuc: 'Kết thúc',
};

function forwardOf(yaw: number): Vec2 {
  return { x: Math.sin(yaw), z: Math.cos(yaw) };
}

function leftOf(yaw: number): Vec2 {
  return { x: Math.cos(yaw), z: -Math.sin(yaw) };
}

/** Biến đổi tọa độ cục bộ bài (u = tiến, v = sang trái) sang thế giới XZ */
function localToWorld(origin: Pose2D, u: number, v: number): Vec2 {
  const f = forwardOf(origin.yaw);
  const l = leftOf(origin.yaw);
  return {
    x: origin.x + f.x * u + l.x * v,
    z: origin.z + f.z * u + l.z * v,
  };
}

function makeGate(
  id: string,
  stationId: StationId,
  center: Vec2,
  yaw: number,
  width: number,
  passIndex?: number,
): GateLine {
  const l = leftOf(yaw);
  const f = forwardOf(yaw);
  const hw = width * 0.5;
  return {
    id,
    stationId,
    passIndex,
    a: { x: center.x - l.x * hw, z: center.z - l.z * hw },
    b: { x: center.x + l.x * hw, z: center.z + l.z * hw },
    normal: f,
  };
}

function makeStopLine(
  id: string,
  stationId: StationId,
  center: Vec2,
  yaw: number,
  roadWidth: number,
  passIndex?: number,
): StopLine {
  return {
    id,
    stationId,
    passIndex,
    center,
    yaw,
    roadWidth,
    lineWidth: chung.de_xuat_vach_dung_rong_m,
    forward: forwardOf(yaw),
  };
}

function boundsFromPoints(pts: Vec2[], pad = 0): RectBox {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.z < minZ) minZ = p.z;
    if (p.z > maxZ) maxZ = p.z;
  }
  return {
    minX: minX - pad,
    maxX: maxX + pad,
    minZ: minZ - pad,
    maxZ: maxZ + pad,
  };
}

/** Bo tròn các góc gấp khúc của đường tim bằng cung tròn bán kính radius */
function filletPolyline(pts: Vec2[], radius: number, arcSegs = 10): Vec2[] {
  if (pts.length <= 2 || radius <= 0.05) return pts.map((p) => ({ ...p }));
  const out: Vec2[] = [{ ...pts[0] }];
  for (let i = 1; i < pts.length - 1; i++) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const next = pts[i + 1];

    const v1x = prev.x - curr.x;
    const v1z = prev.z - curr.z;
    const len1 = Math.hypot(v1x, v1z);
    const v2x = next.x - curr.x;
    const v2z = next.z - curr.z;
    const len2 = Math.hypot(v2x, v2z);
    if (len1 < 0.01 || len2 < 0.01) continue;

    const u1x = v1x / len1;
    const u1z = v1z / len1;
    const u2x = v2x / len2;
    const u2z = v2z / len2;

    const dot = Math.max(-1, Math.min(1, u1x * u2x + u1z * u2z));
    const angle = Math.acos(dot);
    if (angle > Math.PI - 0.04 || angle < 0.04) {
      out.push({ ...curr });
      continue;
    }

    const halfAngle = angle * 0.5;
    const tanHalf = Math.tan(halfAngle);
    const maxCut = Math.min(len1, len2) * 0.45;
    const cut = Math.min(radius / tanHalf, maxCut);
    const effR = cut * tanHalf;

    const t1 = { x: curr.x + u1x * cut, z: curr.z + u1z * cut };
    const t2 = { x: curr.x + u2x * cut, z: curr.z + u2z * cut };

    const bisX = u1x + u2x;
    const bisZ = u1z + u2z;
    const bisLen = Math.hypot(bisX, bisZ);
    if (bisLen < 1e-4) {
      out.push({ ...curr });
      continue;
    }
    const centerDist = effR / Math.sin(halfAngle);
    const cx = curr.x + (bisX / bisLen) * centerDist;
    const cz = curr.z + (bisZ / bisLen) * centerDist;

    const a1 = Math.atan2(t1.z - cz, t1.x - cx);
    let a2 = Math.atan2(t2.z - cz, t2.x - cx);
    let diff = a2 - a1;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;

    for (let s = 0; s <= arcSegs; s++) {
      const ang = a1 + diff * (s / arcSegs);
      out.push({
        x: cx + Math.cos(ang) * effR,
        z: cz + Math.sin(ang) * effR,
      });
    }
  }
  out.push({ ...pts[pts.length - 1] });
  return out;
}

/** Dịch đường polyline song song sang trái một khoảng offset (m) */
function offsetPolyline(pts: Vec2[], leftOffset: number): Vec2[] {
  const n = pts.length;
  if (n < 2) return pts.map((p) => ({ ...p }));

  const segLeft: Vec2[] = [];
  for (let i = 0; i < n - 1; i++) {
    const dx = pts[i + 1].x - pts[i].x;
    const dz = pts[i + 1].z - pts[i].z;
    const len = Math.hypot(dx, dz) || 1;
    // Quy ước: forward = (dx, dz)/len => left = (dz, -dx)/len
    segLeft.push({ x: dz / len, z: -dx / len });
  }

  const out: Vec2[] = [];
  for (let i = 0; i < n; i++) {
    if (i === 0) {
      out.push({ x: pts[0].x + segLeft[0].x * leftOffset, z: pts[0].z + segLeft[0].z * leftOffset });
    } else if (i === n - 1) {
      const sl = segLeft[n - 2];
      out.push({ x: pts[i].x + sl.x * leftOffset, z: pts[i].z + sl.z * leftOffset });
    } else {
      const n1 = segLeft[i - 1];
      const n2 = segLeft[i];
      const bx = n1.x + n2.x;
      const bz = n1.z + n2.z;
      const bLen = Math.hypot(bx, bz);
      if (bLen < 1e-4) {
        out.push({ x: pts[i].x + n1.x * leftOffset, z: pts[i].z + n1.z * leftOffset });
      } else {
        const ux = bx / bLen;
        const uz = bz / bLen;
        const cosHalf = Math.max(0.45, ux * n1.x + uz * n1.z);
        const miter = leftOffset / cosHalf;
        out.push({ x: pts[i].x + ux * miter, z: pts[i].z + uz * miter });
      }
    }
  }
  return out;
}

/**
 * Mặt đường vật lý dùng chung một nguồn tọa độ với dốc 3D Bài 3 (bất kể hướng dốc).
 */
export class CourseGround implements GroundSampler {
  private readonly ramp: CourseRampSpec;
  private readonly leftDir: Vec2;
  private readonly totalLen: number;
  private readonly halfTotalWidth: number;
  readonly fenceBounds: RectBox;

  constructor(ramp: CourseRampSpec, fenceBounds: RectBox) {
    this.ramp = ramp;
    this.leftDir = { x: ramp.forward.z, z: -ramp.forward.x };
    this.totalLen = ramp.upLength + ramp.crestLength + ramp.downLength;
    this.halfTotalWidth = ramp.roadWidth * 0.5 + ramp.shoulderWidth;
    this.fenceBounds = fenceBounds;
  }

  heightAt(x: number, z: number): number {
    const dx = x - this.ramp.startCenter.x;
    const dz = z - this.ramp.startCenter.z;
    const u = dx * this.ramp.forward.x + dz * this.ramp.forward.z;
    const v = dx * this.leftDir.x + dz * this.leftDir.z;
    if (Math.abs(v) > this.halfTotalWidth || u < 0 || u > this.totalLen) {
      return 0;
    }
    if (u <= this.ramp.upLength) {
      return u * this.ramp.upGrade;
    }
    if (u <= this.ramp.upLength + this.ramp.crestLength) {
      return this.ramp.crestHeight;
    }
    const downU = u - (this.ramp.upLength + this.ramp.crestLength);
    return Math.max(0, this.ramp.crestHeight - downU * this.ramp.downGrade);
  }

  slopeAlong(x: number, z: number, headingYaw: number): number {
    const eps = 0.25;
    const fx = Math.sin(headingYaw) * eps;
    const fz = Math.cos(headingYaw) * eps;
    const hFront = this.heightAt(x + fx, z + fz);
    const hBack = this.heightAt(x - fx, z - fz);
    return (hFront - hBack) / (2 * eps);
  }
}

export interface BuildCourseOptions {
  trafficLightCycle?: TrafficLightCycle;
}

/**
 * Sinh toàn bộ sân sát hạch 11 bài theo đúng bố cục sân thi thật Việt Nam
 * (tham chiếu sahinh/tham-khao/so-do-tren-cao/01_so-do-11-bai-danh-so.jpg)
 * và đúng từng công thức kích thước QCVN 15:2026 trong sahinh/du-lieu/luat-sahinh.json:
 *
 * - Hàng dưới (Nam, trái -> phải, hướng Đông +X):
 *     Bài 1 (Xuất phát) -> Bài 2 (Người đi bộ) -> Bài 3 (Dốc 10%)
 * - Góc Đông Nam (phải -> trái, chữ Z hướng Tây -X):
 *     Bài 4 (Vệt bánh xe & đường vòng vuông góc)
 * - Giữa sân (0, 0):
 *     Bài 5 (Ngã tư đèn 3 màu, 4 lượt giao thông bên phải chuẩn sân thật:
 *       Lượt 1 sau B4: Nam -> Bắc đi thẳng sang B6;
 *       Lượt 2 sau B6: Đông -> Tây đi thẳng sang B7;
 *       Lượt 3 sau B7: Bắc -> Đông rẽ trái sang B8;
 *       Lượt 4 sau B10: Tây -> Nam rẽ phải về B11)
 * - Góc Đông Bắc (trên phải): Bài 6 (Đường vòng quanh co chữ S)
 * - Góc Tây Bắc (trên trái): Bài 7 (Ghép xe dọc vào nơi đỗ)
 * - Mép Đông trên (hướng Bắc -Z): Bài 8 (Tạm dừng chỗ đường sắt)
 * - Hàng trên cùng (mép Bắc, phải -> trái, >= 100 m): Bài 9 (Thay đổi số đường bằng)
 * - Giữa trái (Tây trung, hướng Đông +X): Bài 10 (Ghép xe ngang vào nơi đỗ)
 * - Góc Tây Nam (mép trái dưới, hướng Nam +Z): Bài 11 (Kết thúc)
 */
export function buildCourse(cls: LicenseClass = 'B', options: BuildCourseOptions = {}): CourseLayout {
  const spec = getVehicleSpec(cls);
  const a = spec.dimensions.length;
  const b = spec.dimensions.width;
  const B1 = spec.dimensions.rearTireWidth;
  const Rqv = spec.dimensions.turningRadiusOuter;
  const speedLimitKmh = (luatData.hang[cls] as { toc_do_kmh: number }).toc_do_kmh;

  // Quy chuẩn chung QCVN 15:2026
  const limitW = chung.vach_gioi_han.rong_m; // 0.10 m
  const curbGap = Math.max(chung.vach_gioi_han.cach_bo_via_toi_thieu_m, 0.15); // >= 0.10 m
  const curbH = chung.bo_via_cao_toi_thieu_m; // 0.15 m
  const curbW = 0.22;
  const limitToCurbCenter = limitW * 0.5 + curbGap + curbW * 0.5;

  // Bề rộng làn đường nối: tối thiểu 3.5 m theo QCVN, mở rộng theo xe dài/rộng
  const laneW = Math.max(chung.lan_duong_rong_toi_thieu_m, Math.max(4.0, b * 2.15));
  const halfLane = laneW * 0.5;

  // Hệ số co giãn bố cục tổng thể theo chiều dài xe (B = 1.0, tự mở rộng cho C1/C/D1/D2/D)
  const layoutScale = Math.max(1.0, a / 4.43);

  // Khoảng cách từ 2 bánh sau (trục sau) đến tâm vạch dừng trắng khi đầu xe dừng đúng giữa vùng đạt chuẩn (0,22 m trước mép vạch trắng 0,20 m)
  // Khi 2 bánh xe sau vừa chạm vạch vàng này -> đầu xe luôn nằm chuẩn trong vùng 0..50 cm trước vạch dừng trắng!
  const rearWheelGuideOffset = spec.dimensions.wheelbase + spec.dimensions.frontOverhang + 0.32;
  const driverShoulderOffset = spec.dimensions.wheelbase * 0.55 + spec.dimensions.frontOverhang + 0.32;

  const eastYaw = Math.PI * 0.5; // forward = (+1, 0), left = (0, -1) Bắc, right = (0, +1) Nam
  const westYaw = -Math.PI * 0.5; // forward = (-1, 0), left = (0, +1) Nam, right = (0, -1) Bắc
  const northYaw = Math.PI; // forward = (0, -1), left = (-1, 0) Tây, right = (+1, 0) Đông
  const southYaw = 0; // forward = (0, +1), left = (+1, 0) Đông, right = (-1, 0) Tây

  const roadSurfaces: RoadSurface[] = [];
  const limitLines: LimitLine[] = [];
  const curbLines: CurbLine[] = [];
  const stopLines: StopLine[] = [];
  const stopGuides: StopGuideSpec[] = [];
  const crosswalks: CrosswalkSpec[] = [];
  const parkingZones: ParkingZoneSpec[] = [];
  const signs: SignSpec[] = [];
  const roadTexts: RoadTextSpec[] = [];
  const roadArrows: RoadArrowSpec[] = [];
  const stations: StationBlock[] = [];
  const auxiliaryRoads: RoadSurface[] = [];
  const auxiliaryCurbs: CurbLine[] = [];
  const auxiliaryMarkings: LimitLine[] = [];
  const dashedLines: Vec2[][] = [];
  const hatchedZones: HatchedZoneSpec[] = [];

  const guideLights: Vec2[] = [];

  const addGuideLightStrip = (a: Vec2, b: Vec2, stepM = 3.4): void => {
    const dist = Math.hypot(b.x - a.x, b.z - a.z);
    if (dist < 1.2) return;
    const count = Math.max(2, Math.floor(dist / stepM));
    for (let i = 1; i < count; i++) {
      const t = i / count;
      guideLights.push({
        x: a.x + (b.x - a.x) * t,
        z: a.z + (b.z - a.z) * t,
      });
    }
  };

  const addStraightBorders = (
    prefix: string,
    stationId: StationId,
    origin: Pose2D,
    uStart: number,
    uEnd: number,
    width: number,
    addLimit = true,
    curbSides: { left?: boolean; right?: boolean } = { left: true, right: true },
  ): void => {
    const hw = width * 0.5;
    const cOff = hw + limitToCurbCenter;
    const pL0 = localToWorld(origin, uStart, hw);
    const pL1 = localToWorld(origin, uEnd, hw);
    const pR0 = localToWorld(origin, uStart, -hw);
    const pR1 = localToWorld(origin, uEnd, -hw);
    if (addLimit) {
      limitLines.push(
        { id: `${prefix}_lim_L`, stationId, kind: 'limit', width: limitW, points: [pL0, pL1] },
        { id: `${prefix}_lim_R`, stationId, kind: 'limit', width: limitW, points: [pR0, pR1] },
      );
    }
    if (curbSides.left !== false) {
      curbLines.push({
        id: `${prefix}_curb_L`,
        stationId,
        height: curbH,
        width: curbW,
        points: [localToWorld(origin, uStart, cOff), localToWorld(origin, uEnd, cOff)],
      });
    }
    if (curbSides.right !== false) {
      curbLines.push({
        id: `${prefix}_curb_R`,
        stationId,
        height: curbH,
        width: curbW,
        points: [localToWorld(origin, uStart, -cOff), localToWorld(origin, uEnd, -cOff)],
      });
    }
  };

  const addHeaderSign = (order: number, stationId: StationId, origin: Pose2D, uOffset = -1.0, halfW = halfLane): void => {
    signs.push({
      id: `hdr_b${order}`,
      stationId,
      kind: 'station_header',
      position: localToWorld(origin, uOffset, -(halfW + 1.35)),
      yaw: origin.yaw + Math.PI,
      label: `BÀI ${order}`,
      sublabel: SHORT_NAMES[stationId],
    });
  };

  const addConnectorRoad = (
    id: string,
    rawPoints: Vec2[],
    radius: number,
    width = laneW,
    curbOpts: boolean | { left?: boolean; right?: boolean } = true,
  ): Vec2[] => {
    const smooth = filletPolyline(rawPoints, radius, 12);
    roadSurfaces.push({ id, width, points: smooth });
    const allowL = typeof curbOpts === 'boolean' ? curbOpts : curbOpts.left !== false;
    const allowR = typeof curbOpts === 'boolean' ? curbOpts : curbOpts.right !== false;
    const curbOff = width * 0.5 + limitToCurbCenter;
    if (allowL) {
      curbLines.push({
        id: `${id}_cL`,
        stationId: 'connector',
        height: curbH,
        width: curbW,
        points: offsetPolyline(smooth, curbOff),
      });
    }
    if (allowR) {
      curbLines.push({
        id: `${id}_cR`,
        stationId: 'connector',
        height: curbH,
        width: curbW,
        points: offsetPolyline(smooth, -curbOff),
      });
    }
    if (smooth.length >= 2) {
      const midIdx = Math.floor(smooth.length / 2);
      const pA = smooth[Math.max(0, midIdx - 1)];
      const pB = smooth[Math.min(smooth.length - 1, midIdx)];
      const yaw = Math.atan2(pB.x - pA.x, pB.z - pA.z);
      roadArrows.push({ position: pA, yaw, kind: 'straight' });
    }
    return smooth;
  };

  /**
   * Tạo góc rẽ VUÔNG GÓC 90° sắc nét cho các rìa bản đồ (giống góc sau Dốc cầu):
   * - Mặt đường vuông góc không bo tròn rộng
   * - Bó vỉa bê tông ngoài vuông góc 90°, bó vỉa trong vát mép nhẹ 0.7 m
   * - Trả về đường tim tham chiếu cua mượt gọn bên trong góc vuông cho Autopilot
   */
  const addSquareCornerRoad = (
    id: string,
    start: Vec2,
    corner: Vec2,
    end: Vec2,
    width = laneW + 0.8,
    curbOpts: { outer?: boolean; inner?: boolean } = { outer: true, inner: true },
  ): Vec2[] => {
    const hw = width * 0.5;
    const cOff = hw + limitToCurbCenter;
    const d1x = corner.x - start.x;
    const d1z = corner.z - start.z;
    const len1 = Math.max(0.01, Math.hypot(d1x, d1z));
    const u1x = d1x / len1;
    const u1z = d1z / len1;

    const d2x = end.x - corner.x;
    const d2z = end.z - corner.z;
    const len2 = Math.max(0.01, Math.hypot(d2x, d2z));
    const u2x = d2x / len2;
    const u2z = d2z / len2;

    // 2 đoạn mặt đường chồng khớp vuông góc tại corner
    roadSurfaces.push(
      { id: `${id}_leg1`, width, points: [start, { x: corner.x + u1x * hw, z: corner.z + u1z * hw }] },
      { id: `${id}_leg2`, width, points: [{ x: corner.x - u2x * hw, z: corner.z - u2z * hw }, end] },
    );

    // Xác định hướng rẽ trái hay phải (cross = u1x*u2z - u1z*u2x; trong hệ X phải, Z xuống: leftOf(u) = (u.z, -u.x))
    const l1x = u1z;
    const l1z = -u1x;
    const l2x = u2z;
    const l2z = -u2x;
    const turnDot = l1x * u2x + l1z * u2z; // > 0 là rẽ trái, < 0 là rẽ phải
    const innerSign = turnDot >= 0 ? 1 : -1;
    const outerSign = -innerSign;

    if (curbOpts.outer !== false) {
      const oStart = { x: start.x + l1x * outerSign * cOff, z: start.z + l1z * outerSign * cOff };
      const oCorner = {
        x: corner.x + (l1x + l2x) * outerSign * cOff,
        z: corner.z + (l1z + l2z) * outerSign * cOff,
      };
      const oEnd = { x: end.x + l2x * outerSign * cOff, z: end.z + l2z * outerSign * cOff };
      curbLines.push({
        id: `${id}_cOuter`,
        stationId: 'connector',
        height: curbH,
        width: curbW,
        points: [oStart, oCorner, oEnd],
      });
    }
    if (curbOpts.inner !== false) {
      const iStart = { x: start.x + l1x * innerSign * cOff, z: start.z + l1z * innerSign * cOff };
      const iCorner = {
        x: corner.x + (l1x + l2x) * innerSign * cOff,
        z: corner.z + (l1z + l2z) * innerSign * cOff,
      };
      const iEnd = { x: end.x + l2x * innerSign * cOff, z: end.z + l2z * innerSign * cOff };
      curbLines.push({
        id: `${id}_cInner`,
        stationId: 'connector',
        height: curbH,
        width: curbW,
        points: filletPolyline([iStart, iCorner, iEnd], 0.7, 4),
      });
    }

    const yaw1 = Math.atan2(u1x, u1z);
    if (len1 > 6.5) {
      roadArrows.push({
        position: { x: corner.x - u1x * Math.min(7.5, len1 * 0.45), z: corner.z - u1z * Math.min(7.5, len1 * 0.45) },
        yaw: yaw1,
        kind: turnDot >= 0 ? 'left' : 'right',
      });
    }

    return filletPolyline([start, corner, end], Math.min(4.2, Math.max(2.6, hw * 0.95)), 10);
  };

  // =========================================================================
  // TRUNG TÂM SÂN (0, 0) -> BÀI 5: NGÃ TƯ CÓ TÍN HIỆU ĐÈN (Hình 11)
  // Khởi tạo trước để 4 nhánh làm trục chuẩn giao thông bên phải cho cả 4 góc sân
  // =========================================================================
  const intCenter: Vec2 = { x: 0, z: 0 };
  const intRoadW = Math.max(8.0, laneW * 2); // Đường 2 chiều rộng >= 8.0 m
  const intHalfW = intRoadW * 0.5;
  const laneOff = intRoadW * 0.25; // Tâm mỗi làn (+2.0 m / -2.0 m)
  const intArmHalf = Math.round(14 * layoutScale);
  const stopDistFromBox = intHalfW + 3.2;

  roadSurfaces.push(
    { id: 'road_int_NS', width: intRoadW, points: [{ x: 0, z: -intArmHalf }, { x: 0, z: intArmHalf }] },
    { id: 'road_int_EW', width: intRoadW, points: [{ x: -intArmHalf, z: 0 }, { x: intArmHalf, z: 0 }] },
  );

  // Vạch vàng tim đường 4 nhánh ngã tư
  limitLines.push(
    { id: 'int_div_N', stationId: 'nga_tu', kind: 'center_divider', width: 0.14, points: [{ x: 0, z: -intArmHalf }, { x: 0, z: -stopDistFromBox }] },
    { id: 'int_div_S', stationId: 'nga_tu', kind: 'center_divider', width: 0.14, points: [{ x: 0, z: stopDistFromBox }, { x: 0, z: intArmHalf }] },
    { id: 'int_div_W', stationId: 'nga_tu', kind: 'center_divider', width: 0.14, points: [{ x: -intArmHalf, z: 0 }, { x: -stopDistFromBox, z: 0 }] },
    { id: 'int_div_E', stationId: 'nga_tu', kind: 'center_divider', width: 0.14, points: [{ x: stopDistFromBox, z: 0 }, { x: intArmHalf, z: 0 }] },
  );

  // 4 bó vỉa bo góc ngã tư
  const cornerC = intHalfW + limitToCurbCenter;
  const cornerR = 3.2;
  const cornerDefs: [string, Vec2, Vec2, Vec2][] = [
    ['NE', { x: cornerC, z: -intArmHalf }, { x: cornerC, z: -cornerC }, { x: intArmHalf, z: -cornerC }],
    ['SE', { x: intArmHalf, z: cornerC }, { x: cornerC, z: cornerC }, { x: cornerC, z: intArmHalf }],
    ['SW', { x: -cornerC, z: intArmHalf }, { x: -cornerC, z: cornerC }, { x: -intArmHalf, z: cornerC }],
    ['NW', { x: -intArmHalf, z: -cornerC }, { x: -cornerC, z: -cornerC }, { x: -cornerC, z: -intArmHalf }],
  ];
  for (const [tag, p0, p1, p2] of cornerDefs) {
    curbLines.push({
      id: `int_curb_${tag}`,
      stationId: 'nga_tu',
      height: curbH,
      width: curbW,
      points: filletPolyline([p0, p1, p2], cornerR, 8),
    });
  }

  // 4 vạch đi bộ quanh nút giao
  crosswalks.push(
    { id: 'cw_int_N', stationId: 'nga_tu', center: { x: 0, z: -(intHalfW + 1.45) }, yaw: southYaw, roadWidth: intRoadW - 0.5, depth: 2.3 },
    { id: 'cw_int_S', stationId: 'nga_tu', center: { x: 0, z: intHalfW + 1.45 }, yaw: northYaw, roadWidth: intRoadW - 0.5, depth: 2.3 },
    { id: 'cw_int_E', stationId: 'nga_tu', center: { x: intHalfW + 1.45, z: 0 }, yaw: westYaw, roadWidth: intRoadW - 0.5, depth: 2.3 },
    { id: 'cw_int_W', stationId: 'nga_tu', center: { x: -(intHalfW + 1.45), z: 0 }, yaw: eastYaw, roadWidth: intRoadW - 0.5, depth: 2.3 },
  );

  // 4 lượt đi qua Ngã tư đúng luật đi bên phải & khớp sơ đồ sân thi thật:
  // Lượt 1 (sau Bài 4 -> Bài 6): từ Nam (+laneOff, +intArmHalf) đi THẲNG lên Bắc (+laneOff, -intArmHalf)
  const p1Stop = makeStopLine('stop_int_1', 'nga_tu', { x: laneOff, z: stopDistFromBox }, northYaw, intHalfW - 0.2, 1);
  // Lượt 2 (sau Bài 6 -> Bài 7): từ Đông (+intArmHalf, -laneOff) đi THẲNG sang Tây (-intArmHalf, -laneOff)
  const p2Stop = makeStopLine('stop_int_2', 'nga_tu', { x: stopDistFromBox, z: -laneOff }, westYaw, intHalfW - 0.2, 2);
  // Lượt 3 (sau Bài 7 -> Bài 8): từ Bắc (-laneOff, -intArmHalf) RẼ TRÁI sang Đông (+intArmHalf, +laneOff)
  const p3Stop = makeStopLine('stop_int_3', 'nga_tu', { x: -laneOff, z: -stopDistFromBox }, southYaw, intHalfW - 0.2, 3);
  // Lượt 4 (sau Bài 10 -> Bài 11): từ Tây (-intArmHalf, +laneOff) RẼ PHẢI xuống Nam (-laneOff, +intArmHalf)
  const p4Stop = makeStopLine('stop_int_4', 'nga_tu', { x: -stopDistFromBox, z: laneOff }, eastYaw, intHalfW - 0.2, 4);
  stopLines.push(p1Stop, p2Stop, p3Stop, p4Stop);

  // Vạch vàng canh dừng trước vạch dừng trắng ở mỗi lượt qua ngã tư (2 bánh sau chạm vạch vàng = mũi xe đúng vị trí)
  for (const [idx, sl] of [p1Stop, p2Stop, p3Stop, p4Stop].entries()) {
    const f = forwardOf(sl.yaw);
    const rt = { x: -leftOf(sl.yaw).x, z: -leftOf(sl.yaw).z };
    stopGuides.push({
      id: `guide_int_${idx + 1}`,
      stationId: 'nga_tu',
      center: { x: sl.center.x - f.x * rearWheelGuideOffset, z: sl.center.z - f.z * rearWheelGuideOffset },
      shoulderLineCenter: { x: sl.center.x - f.x * driverShoulderOffset, z: sl.center.z - f.z * driverShoulderOffset },
      polePosition: {
        x: sl.center.x - f.x * driverShoulderOffset + rt.x * (sl.roadWidth * 0.5 + 0.95),
        z: sl.center.z - f.z * driverShoulderOffset + rt.z * (sl.roadWidth * 0.5 + 0.95),
      },
      yaw: sl.yaw,
      roadWidth: sl.roadWidth,
    });
  }

  const intersectionPasses: IntersectionPassSpec[] = [
    {
      passIndex: 1,
      orderAfterStation: 'vet_banh_vuong_goc',
      axis: 'NS',
      maneuver: 'straight',
      entryPose: { x: laneOff, z: intArmHalf, yaw: northYaw },
      exitPose: { x: laneOff, z: -intArmHalf, yaw: northYaw },
      stopLine: p1Stop,
      entryGate: makeGate('gate_int1_in', 'nga_tu', { x: laneOff, z: intArmHalf - 1 }, northYaw, intHalfW, 1),
      exitGate: makeGate('gate_int1_out', 'nga_tu', { x: laneOff, z: -intArmHalf + 1 }, northYaw, intHalfW, 1),
      pathPoints: [{ x: laneOff, z: intArmHalf }, { x: laneOff, z: -intArmHalf }],
    },
    {
      passIndex: 2,
      orderAfterStation: 'quanh_co',
      axis: 'EW',
      maneuver: 'straight',
      entryPose: { x: intArmHalf, z: -laneOff, yaw: westYaw },
      exitPose: { x: -intArmHalf, z: -laneOff, yaw: westYaw },
      stopLine: p2Stop,
      entryGate: makeGate('gate_int2_in', 'nga_tu', { x: intArmHalf - 1, z: -laneOff }, westYaw, intHalfW, 2),
      exitGate: makeGate('gate_int2_out', 'nga_tu', { x: -intArmHalf + 1, z: -laneOff }, westYaw, intHalfW, 2),
      pathPoints: [{ x: intArmHalf, z: -laneOff }, { x: -intArmHalf, z: -laneOff }],
    },
    {
      passIndex: 3,
      orderAfterStation: 'ghep_doc',
      axis: 'NS',
      maneuver: 'left',
      entryPose: { x: -laneOff, z: -intArmHalf, yaw: southYaw },
      exitPose: { x: intArmHalf, z: laneOff, yaw: eastYaw },
      stopLine: p3Stop,
      entryGate: makeGate('gate_int3_in', 'nga_tu', { x: -laneOff, z: -intArmHalf + 1 }, southYaw, intHalfW, 3),
      exitGate: makeGate('gate_int3_out', 'nga_tu', { x: intArmHalf - 1, z: laneOff }, eastYaw, intHalfW, 3),
      pathPoints: filletPolyline(
        [{ x: -laneOff, z: -intArmHalf }, { x: -laneOff, z: laneOff }, { x: intArmHalf, z: laneOff }],
        laneOff * 2.2 + 2.5,
        12,
      ),
    },
    {
      passIndex: 4,
      orderAfterStation: 'ghep_ngang',
      axis: 'EW',
      maneuver: 'right',
      entryPose: { x: -intArmHalf, z: laneOff, yaw: eastYaw },
      exitPose: { x: -laneOff, z: intArmHalf, yaw: southYaw },
      stopLine: p4Stop,
      entryGate: makeGate('gate_int4_in', 'nga_tu', { x: -intArmHalf + 1, z: laneOff }, eastYaw, intHalfW, 4),
      exitGate: makeGate('gate_int4_out', 'nga_tu', { x: -laneOff, z: intArmHalf - 1 }, southYaw, intHalfW, 4),
      pathPoints: filletPolyline(
        [{ x: -intArmHalf, z: laneOff }, { x: -laneOff, z: laneOff }, { x: -laneOff, z: intArmHalf }],
        Math.max(4.5, laneOff * 1.8),
        10,
      ),
    },
  ];

  // 4 cột đèn 3 màu có đếm ngược tại 4 góc ngã tư, quay mặt về từng làn vào
  const poleOff = intHalfW + 1.5;
  const intersection: IntersectionSpec = {
    center: intCenter,
    armHalfLength: intArmHalf,
    roadWidth: intRoadW,
    cornerRadius: cornerR,
    defaultCycle: options.trafficLightCycle ?? DEFAULT_TRAFFIC_LIGHT_CYCLE,
    poles: [
      { id: 'tl_S_in', axis: 'NS', position: { x: poleOff, z: -poleOff }, yaw: southYaw, directionLabel: 'Đi thẳng', passIndex: 1 },
      { id: 'tl_E_in', axis: 'EW', position: { x: -poleOff, z: -poleOff }, yaw: eastYaw, directionLabel: 'Đi thẳng', passIndex: 2 },
      { id: 'tl_N_in', axis: 'NS', position: { x: -poleOff, z: poleOff }, yaw: northYaw, directionLabel: 'Rẽ trái', passIndex: 3 },
      { id: 'tl_W_in', axis: 'EW', position: { x: poleOff, z: poleOff }, yaw: westYaw, directionLabel: 'Rẽ phải', passIndex: 4 },
    ],
    passes: intersectionPasses,
  };

  // Mũi tên chỉ hướng trên 4 nhánh vào ngã tư
  roadArrows.push(
    { position: { x: laneOff, z: stopDistFromBox + 3.2 }, yaw: northYaw, kind: 'straight' },
    { position: { x: stopDistFromBox + 3.2, z: -laneOff }, yaw: westYaw, kind: 'straight' },
    { position: { x: -laneOff, z: -(stopDistFromBox + 3.2) }, yaw: southYaw, kind: 'left' },
    { position: { x: -(stopDistFromBox + 3.2), z: laneOff }, yaw: eastYaw, kind: 'right' },
  );

  // Biển báo ngã tư theo QCVN Hình 11
  signs.push(
    { id: 'sign_int_1', stationId: 'nga_tu', kind: 'traffic_signal', position: { x: intHalfW + 1.4, z: intArmHalf - 1.5 }, yaw: southYaw },
    { id: 'sign_int_1d', stationId: 'nga_tu', kind: 'dir_straight', position: { x: intHalfW + 1.4, z: stopDistFromBox + 1.2 }, yaw: southYaw },
    { id: 'sign_int_2d', stationId: 'nga_tu', kind: 'dir_straight', position: { x: stopDistFromBox + 1.2, z: -(intHalfW + 1.4) }, yaw: eastYaw },
    { id: 'sign_int_3d', stationId: 'nga_tu', kind: 'dir_left', position: { x: -(intHalfW + 1.4), z: -(stopDistFromBox + 1.2) }, yaw: northYaw },
    { id: 'sign_int_4d', stationId: 'nga_tu', kind: 'dir_right', position: { x: -(stopDistFromBox + 1.2), z: intHalfW + 1.4 }, yaw: westYaw },
    { id: 'hdr_b5', stationId: 'nga_tu', kind: 'station_header', position: { x: intHalfW + 1.8, z: intArmHalf - 4.2 }, yaw: southYaw, label: 'BÀI 5', sublabel: SHORT_NAMES.nga_tu },
  );

  // =========================================================================
  // HÀNG DƯỚI (MÉP NAM, HƯỚNG ĐÔNG +X): BÀI 1 -> BÀI 2 -> BÀI 3
  // =========================================================================
  const southZ = Math.round(78 * layoutScale);

  // ----- BÀI 1: XUẤT PHÁT (Hình 7) -----
  const b1Len = 18;
  const b1StopU = 10;
  const b1Origin: Pose2D = { x: -Math.round(48 * layoutScale), z: southZ, yaw: eastYaw };
  const b1StopPos = localToWorld(b1Origin, b1StopU, 0);
  const b1ExitPos = localToWorld(b1Origin, b1Len, 0);
  const b1SpawnPos = localToWorld(b1Origin, b1StopU - a - 0.8, 0);

  roadSurfaces.push({ id: 'road_b1', width: laneW, points: [b1Origin, b1ExitPos] });
  addStraightBorders('b1', 'xuat_phat', b1Origin, 0, b1Len, laneW, false);
  stopLines.push(makeStopLine('stop_b1', 'xuat_phat', b1StopPos, eastYaw, laneW));
  roadTexts.push({
    text: 'XUẤT PHÁT',
    position: localToWorld(b1Origin, b1StopU + 1.6, 0),
    yaw: eastYaw,
    width: laneW * 0.82,
    length: 1.6,
  });
  roadArrows.push({ position: localToWorld(b1Origin, 3.0, 0), yaw: eastYaw, kind: 'straight' });
  addHeaderSign(1, 'xuat_phat', b1Origin, 1.5);

  const station1: StationBlock = {
    order: 1,
    id: 'xuat_phat',
    name: tenBaiMap.xuat_phat,
    shortName: SHORT_NAMES.xuat_phat,
    entryPose: { ...b1Origin },
    exitPose: { x: b1ExitPos.x, z: b1ExitPos.z, yaw: eastYaw },
    spawnPose: { x: b1SpawnPos.x, z: b1SpawnPos.z, yaw: eastYaw },
    entryGate: makeGate('gate_b1_in', 'xuat_phat', localToWorld(b1Origin, 1.0, 0), eastYaw, laneW),
    exitGate: makeGate('gate_b1_out', 'xuat_phat', localToWorld(b1Origin, b1StopU + 6.0, 0), eastYaw, laneW),
    bounds: boundsFromPoints([b1Origin, b1ExitPos], halfLane + 1.0),
    measuredDimensions: { chieuRongLan: laneW, vachDungRong: chung.de_xuat_vach_dung_rong_m },
    annotations: [
      {
        label: `Làn ${laneW.toFixed(1)}m`,
        a: localToWorld(b1Origin, 6, halfLane),
        b: localToWorld(b1Origin, 6, -halfLane),
        meters: laneW,
      },
    ],
    referencePath: [b1Origin, b1ExitPos],
  };

  // ----- BÀI 2: DỪNG XE NHƯỜNG ĐƯỜNG CHO NGƯỜI ĐI BỘ (Hình 8) -----
  const b2Origin: Pose2D = { x: b1ExitPos.x + 12, z: southZ, yaw: eastYaw };
  const b2Len = 16;
  const b2StopU = 8;
  const b2StopPos = localToWorld(b2Origin, b2StopU, 0);
  const b2ExitPos = localToWorld(b2Origin, b2Len, 0);
  const b2SpawnPos = localToWorld(b2Origin, 1.0, 0);

  const conn12 = addConnectorRoad('conn_1_2', [b1ExitPos, b2Origin], 4, laneW);
  roadSurfaces.push({ id: 'road_b2', width: laneW, points: [b2Origin, b2ExitPos] });
  addStraightBorders('b2', 'nguoi_di_bo', b2Origin, 0, b2Len, laneW, false);
  stopLines.push(makeStopLine('stop_b2', 'nguoi_di_bo', b2StopPos, eastYaw, laneW));
  stopGuides.push({
    id: 'guide_b2',
    stationId: 'nguoi_di_bo',
    center: localToWorld(b2Origin, b2StopU - rearWheelGuideOffset, 0),
    shoulderLineCenter: localToWorld(b2Origin, b2StopU - driverShoulderOffset, 0),
    polePosition: localToWorld(b2Origin, b2StopU - driverShoulderOffset, -(halfLane + 0.72)),
    yaw: eastYaw,
    roadWidth: laneW,
  });
  crosswalks.push({
    id: 'cw_b2',
    stationId: 'nguoi_di_bo',
    center: localToWorld(b2Origin, b2StopU + 2.1, 0),
    yaw: eastYaw,
    roadWidth: laneW - 0.3,
    depth: 3.0,
  });
  signs.push(
    { id: 'sign_b2_ped', stationId: 'nguoi_di_bo', kind: 'pedestrian', position: localToWorld(b2Origin, b2StopU - 4.0, -(halfLane + 1.25)), yaw: westYaw },
    { id: 'sign_b2_stop', stationId: 'nguoi_di_bo', kind: 'stop', position: localToWorld(b2Origin, b2StopU, -(halfLane + 1.25)), yaw: westYaw },
  );
  addHeaderSign(2, 'nguoi_di_bo', b2Origin, 0.5);

  const station2: StationBlock = {
    order: 2,
    id: 'nguoi_di_bo',
    name: tenBaiMap.nguoi_di_bo,
    shortName: SHORT_NAMES.nguoi_di_bo,
    entryPose: { ...b2Origin },
    exitPose: { x: b2ExitPos.x, z: b2ExitPos.z, yaw: eastYaw },
    spawnPose: { x: b2SpawnPos.x, z: b2SpawnPos.z, yaw: eastYaw },
    entryGate: makeGate('gate_b2_in', 'nguoi_di_bo', localToWorld(b2Origin, 0.5, 0), eastYaw, laneW),
    exitGate: makeGate('gate_b2_out', 'nguoi_di_bo', localToWorld(b2Origin, b2Len - 1.0, 0), eastYaw, laneW),
    bounds: boundsFromPoints([b2Origin, b2ExitPos], halfLane + 1.0),
    measuredDimensions: { chieuRongLan: laneW, vachDungA: luatData.quy_dinh_chung.dung_xe_A_toi_da_m },
    annotations: [
      {
        label: 'A ≤ 0,5m',
        a: localToWorld(b2Origin, b2StopU - 0.5, 0),
        b: localToWorld(b2Origin, b2StopU, 0),
        meters: 0.5,
      },
    ],
    referencePath: [b2Origin, b2ExitPos],
  };

  // ----- BÀI 3: DỪNG VÀ KHỞI HÀNH XE NGANG DỐC (Hình 9) -----
  const b3Origin: Pose2D = { x: b2ExitPos.x + 12, z: southZ, yaw: eastYaw };
  const rampUpLen = docRule.doc_len_dai_m; // 15 m
  const rampGrade = docRule.do_doc; // 0.10
  const rampCrestLen = docRule.dinh_doc_dai_m; // 10 m
  const rampDownLen = docDownRule.dai_m; // 15 m
  const rampDownGrade = docDownRule.do_doc_phan_tram / 100; // 0.10
  const rampCrestH = rampUpLen * rampGrade; // 1.5 m
  const rampStopOff = Math.max(docRule.vach_dung_cach_chan_doc_toi_thieu_m + 2, 8); // 8 m (>= 6 m)
  const rampLead = 4;
  const b3TotalLen = rampLead + rampUpLen + rampCrestLen + rampDownLen + rampLead; // 48 m

  const rampFootPos = localToWorld(b3Origin, rampLead, 0);
  const rampStopPos = localToWorld(b3Origin, rampLead + rampStopOff, 0);
  const b3ExitPos = localToWorld(b3Origin, b3TotalLen, 0);
  const b3SpawnPos = localToWorld(b3Origin, 0.5, 0);

  const rampSpec: CourseRampSpec = {
    stationId: 'doc',
    startCenter: rampFootPos,
    forward: forwardOf(eastYaw),
    yaw: eastYaw,
    roadWidth: laneW,
    shoulderWidth: 0.8,
    upLength: rampUpLen,
    upGrade: rampGrade,
    crestLength: rampCrestLen,
    downLength: rampDownLen,
    downGrade: rampDownGrade,
    crestHeight: rampCrestH,
    stopLineOffsetFromFoot: rampStopOff,
  };

  const conn23 = addConnectorRoad('conn_2_3', [b2ExitPos, b3Origin], 4, laneW);
  roadSurfaces.push({ id: 'road_b3_in', width: laneW, points: [b3Origin, rampFootPos] });
  roadSurfaces.push({
    id: 'road_b3_out',
    width: laneW,
    points: [localToWorld(b3Origin, rampLead + rampUpLen + rampCrestLen + rampDownLen, 0), b3ExitPos],
  });
  stopLines.push(makeStopLine('stop_b3', 'doc', rampStopPos, eastYaw, laneW));
  stopGuides.push({
    id: 'guide_b3',
    stationId: 'doc',
    center: localToWorld(b3Origin, rampLead + rampStopOff - rearWheelGuideOffset, 0),
    shoulderLineCenter: localToWorld(b3Origin, rampLead + rampStopOff - driverShoulderOffset, 0),
    polePosition: localToWorld(b3Origin, rampLead + rampStopOff - driverShoulderOffset, -(halfLane + 0.56)),
    yaw: eastYaw,
    roadWidth: laneW,
  });
  signs.push(
    { id: 'sign_b3_up', stationId: 'doc', kind: 'uphill', position: localToWorld(b3Origin, rampLead - 1.5, -(halfLane + 1.35)), yaw: westYaw },
    { id: 'sign_b3_stop', stationId: 'doc', kind: 'stop', position: localToWorld(b3Origin, rampLead + rampStopOff, -(halfLane + 1.35)), yaw: westYaw },
    { id: 'sign_b3_down', stationId: 'doc', kind: 'downhill', position: localToWorld(b3Origin, rampLead + rampUpLen + rampCrestLen - 1.0, -(halfLane + 1.35)), yaw: westYaw },
  );
  addHeaderSign(3, 'doc', b3Origin, 0.2);

  const station3: StationBlock = {
    order: 3,
    id: 'doc',
    name: tenBaiMap.doc,
    shortName: SHORT_NAMES.doc,
    entryPose: { ...b3Origin },
    exitPose: { x: b3ExitPos.x, z: b3ExitPos.z, yaw: eastYaw },
    spawnPose: { x: b3SpawnPos.x, z: b3SpawnPos.z, yaw: eastYaw },
    entryGate: makeGate('gate_b3_in', 'doc', localToWorld(b3Origin, 1.0, 0), eastYaw, laneW),
    exitGate: makeGate('gate_b3_out', 'doc', localToWorld(b3Origin, b3TotalLen - 1.0, 0), eastYaw, laneW),
    bounds: boundsFromPoints([b3Origin, b3ExitPos], halfLane + 1.2),
    measuredDimensions: {
      docLenDai: rampUpLen,
      doDocPhanTram: rampGrade * 100,
      dinhDocDai: rampCrestLen,
      docXuongDai: rampDownLen,
      vachDungCachChanDoc: rampStopOff,
      caoDinhDoc: rampCrestH,
    },
    annotations: [
      { label: `Dốc lên ${rampUpLen}m (${(rampGrade * 100).toFixed(0)}%)`, a: localToWorld(b3Origin, rampLead, halfLane + 1.2), b: localToWorld(b3Origin, rampLead + rampUpLen, halfLane + 1.2), meters: rampUpLen },
      { label: `Đỉnh ${rampCrestLen}m`, a: localToWorld(b3Origin, rampLead + rampUpLen, halfLane + 1.2), b: localToWorld(b3Origin, rampLead + rampUpLen + rampCrestLen, halfLane + 1.2), meters: rampCrestLen },
      { label: `Vạch dừng ${rampStopOff}m`, a: localToWorld(b3Origin, rampLead, -(halfLane + 1.2)), b: localToWorld(b3Origin, rampLead + rampStopOff, -(halfLane + 1.2)), meters: rampStopOff },
    ],
    referencePath: [b3Origin, rampFootPos, rampStopPos, b3ExitPos],
  };

  // =========================================================================
  // GÓC ĐÔNG NAM -> BÀI 4: VỆT BÁNH XE VÀ ĐƯỜNG VÒNG VUÔNG GÓC (Hình 10)
  // Đi từ Đông sang Tây (westYaw), vệt bánh bên phải (v < 0 = Bắc),
  // rồi rẽ trái (Nam +Z) bước Lv và rẽ phải (Tây -X) đoạn ra Sv -> ra trục giữa
  // =========================================================================
  const Bvb = B1 + 0.2;
  const Lvb = a;
  const Bv = 2.2 * b;
  const Lv = 2.0 * a;
  const Sv = 1.5 * a;
  const halfBv = Bv * 0.5;

  const b4EntryUTrackStart = 3.5;
  const b4EntryUTrackEnd = b4EntryUTrackStart + Lvb;
  const b4Leg1Len = b4EntryUTrackEnd + Math.max(4.5, a * 1.05);
  const b4Leg3CenterLen = Sv - halfBv;
  const b4ExitX = Math.max(Math.round(22 * layoutScale), intArmHalf + 10);
  // Đặt lối Bài 4 của hạng đang thi ở vị trí dưới cùng (như cửa B trên sơ đồ thật) để xếp đủ 4 cửa B/D/C/E dọc trục Đông
  const b4Origin: Pose2D = {
    x: b4ExitX + b4Leg1Len + b4Leg3CenterLen,
    z: Math.round(52 * layoutScale),
    yaw: westYaw,
  };

  const b4C1 = localToWorld(b4Origin, b4Leg1Len, 0);
  const b4C2 = localToWorld(b4Origin, b4Leg1Len, Lv);
  const b4ExitPos = localToWorld(b4Origin, b4Leg1Len + b4Leg3CenterLen, Lv);
  const b4SpawnPos = localToWorld(b4Origin, -1.5, 0);

  // Căn thẳng mép Đông tổng thể đủ rộng chứa cả 4 cửa Bài 6 chữ S ở góc Đông Bắc và 4 cửa Bài 4 chữ Z ở Đông Nam
  const eastOuterX = Math.round(Math.max(b3ExitPos.x + 18 * layoutScale, b4Origin.x + 22 * layoutScale, 94 * layoutScale));
  const seCornerRoadW = laneW + 0.8;
  const seHalfW = seCornerRoadW * 0.5;
  const seCurbOff = seHalfW + limitToCurbCenter;
  const eastFeederTopZ = Math.round(10 * layoutScale);

  // Sau Bài 3 (Dốc cầu) đi thẳng rồi rẽ GÓC VUÔNG 90° lên phía Bắc dọc trục Đông phục vụ đủ 4 cửa Bài 4 (B, D, C, E)
  roadSurfaces.push(
    { id: 'conn_3_4_south', width: seCornerRoadW, points: [b3ExitPos, { x: eastOuterX + seHalfW, z: southZ }] },
    { id: 'conn_3_4_east', width: seCornerRoadW, points: [{ x: eastOuterX, z: southZ + seHalfW }, { x: eastOuterX, z: eastFeederTopZ - seHalfW }] },
    { id: 'conn_3_4_in4', width: laneW, points: [{ x: eastOuterX + seHalfW, z: b4Origin.z }, b4Origin] },
  );
  // Bó vỉa bê tông ngoài góc Đông Nam (vuông góc 90° sắc nét kéo lên tới hết cửa E)
  curbLines.push({
    id: 'conn_3_4_cOuter',
    stationId: 'connector',
    height: curbH,
    width: curbW,
    points: [
      { x: b3ExitPos.x, z: southZ + seCurbOff },
      { x: eastOuterX + seCurbOff, z: southZ + seCurbOff },
      { x: eastOuterX + seCurbOff, z: eastFeederTopZ - seCurbOff },
    ],
  });
  // Bó vỉa trong góc Đông Nam (chỉ ôm góc dưới giữa Bài 3 và cửa B, KHÔNG chắn ngang các cửa vào D/C/E)
  curbLines.push({
    id: 'conn_3_4_cInnerSE',
    stationId: 'connector',
    height: curbH,
    width: curbW,
    points: filletPolyline(
      [
        { x: b3ExitPos.x, z: southZ - seCurbOff },
        { x: eastOuterX - seCurbOff, z: southZ - seCurbOff },
        { x: eastOuterX - seCurbOff, z: b4Origin.z + halfLane + limitToCurbCenter },
        { x: b4Origin.x, z: b4Origin.z + halfLane + limitToCurbCenter },
      ],
      0.7,
      4,
    ),
  });
  // Mũi tên rẽ trái vào góc vuông Đông Nam & vào cửa Bài 4
  roadArrows.push(
    { position: { x: eastOuterX - 7.5, z: southZ }, yaw: eastYaw, kind: 'left' },
    { position: { x: eastOuterX, z: b4Origin.z + 9.0 }, yaw: northYaw, kind: 'left' },
  );
  // Đường tim tham chiếu cho Autopilot cua mượt gọn trong góc vuông 90°
  const conn34 = filletPolyline(
    [b3ExitPos, { x: eastOuterX, z: southZ }, { x: eastOuterX, z: b4Origin.z }, b4Origin],
    Math.min(4.2, Math.max(2.6, seHalfW * 0.95)),
    10,
  );

  const b4CornerSmooth = filletPolyline([b4Origin, b4C1, b4C2, b4ExitPos], halfBv * 0.85, 8);
  roadSurfaces.push(
    { id: 'road_b4_1', width: Bv, points: [b4Origin, localToWorld(b4Origin, b4Leg1Len + halfBv, 0)] },
    { id: 'road_b4_2', width: Bv, points: [localToWorld(b4Origin, b4Leg1Len, -halfBv), localToWorld(b4Origin, b4Leg1Len, Lv + halfBv)] },
    { id: 'road_b4_3', width: Bv, points: [localToWorld(b4Origin, b4Leg1Len - halfBv, Lv), b4ExitPos] },
  );

  const b4OuterRightLim = filletPolyline(
    [
      localToWorld(b4Origin, 0, -halfBv),
      localToWorld(b4Origin, b4Leg1Len + halfBv, -halfBv),
      localToWorld(b4Origin, b4Leg1Len + halfBv, Lv - halfBv),
      localToWorld(b4Origin, b4Leg1Len + b4Leg3CenterLen, Lv - halfBv),
    ],
    0.55,
    6,
  );
  const b4OuterLeftLim = filletPolyline(
    [
      localToWorld(b4Origin, 0, halfBv),
      localToWorld(b4Origin, b4Leg1Len - halfBv, halfBv),
      localToWorld(b4Origin, b4Leg1Len - halfBv, Lv + halfBv),
      localToWorld(b4Origin, b4Leg1Len + b4Leg3CenterLen, Lv + halfBv),
    ],
    0.55,
    6,
  );
  limitLines.push(
    { id: 'b4_lim_R', stationId: 'vet_banh_vuong_goc', kind: 'limit', width: limitW, points: b4OuterRightLim },
    { id: 'b4_lim_L', stationId: 'vet_banh_vuong_goc', kind: 'limit', width: limitW, points: b4OuterLeftLim },
  );

  const b4CurbOffset = halfBv + limitToCurbCenter;
  const b4CurbR = filletPolyline(
    [
      localToWorld(b4Origin, 0, -b4CurbOffset),
      localToWorld(b4Origin, b4Leg1Len + b4CurbOffset, -b4CurbOffset),
      localToWorld(b4Origin, b4Leg1Len + b4CurbOffset, Lv - b4CurbOffset),
      localToWorld(b4Origin, b4Leg1Len + b4Leg3CenterLen, Lv - b4CurbOffset),
    ],
    0.65,
    6,
  );
  const b4CurbL = filletPolyline(
    [
      localToWorld(b4Origin, 0, b4CurbOffset),
      localToWorld(b4Origin, b4Leg1Len - b4CurbOffset, b4CurbOffset),
      localToWorld(b4Origin, b4Leg1Len - b4CurbOffset, Lv + b4CurbOffset),
      localToWorld(b4Origin, b4Leg1Len + b4Leg3CenterLen, Lv + b4CurbOffset),
    ],
    0.65,
    6,
  );
  curbLines.push(
    { id: 'b4_curb_R', stationId: 'vet_banh_vuong_goc', height: curbH, width: curbW, points: b4CurbR },
    { id: 'b4_curb_L', stationId: 'vet_banh_vuong_goc', height: curbH, width: curbW, points: b4CurbL },
  );

  const wheelTrackRightClearance = Math.max(0.32, 0.22 * b);
  const wheelTrackCenterV = -(halfBv - wheelTrackRightClearance - Bvb * 0.5);
  const wtStart = localToWorld(b4Origin, b4EntryUTrackStart, wheelTrackCenterV);
  const wtEnd = localToWorld(b4Origin, b4EntryUTrackEnd, wheelTrackCenterV);
  const wheelTrackZone: WheelTrackZoneSpec = {
    stationId: 'vet_banh_vuong_goc',
    start: wtStart,
    end: wtEnd,
    forward: forwardOf(westYaw),
    width: Bvb,
    length: Lvb,
  };
  limitLines.push(
    {
      id: 'b4_wt_outer',
      stationId: 'vet_banh_vuong_goc',
      kind: 'wheel_track',
      width: limitW,
      points: [
        localToWorld(b4Origin, b4EntryUTrackStart, wheelTrackCenterV - Bvb * 0.5 - limitW * 0.5),
        localToWorld(b4Origin, b4EntryUTrackEnd, wheelTrackCenterV - Bvb * 0.5 - limitW * 0.5),
      ],
    },
    {
      id: 'b4_wt_inner',
      stationId: 'vet_banh_vuong_goc',
      kind: 'wheel_track',
      width: limitW,
      points: [
        localToWorld(b4Origin, b4EntryUTrackStart, wheelTrackCenterV + Bvb * 0.5 + limitW * 0.5),
        localToWorld(b4Origin, b4EntryUTrackEnd, wheelTrackCenterV + Bvb * 0.5 + limitW * 0.5),
      ],
    },
  );
  roadArrows.push({ position: localToWorld(b4Origin, 1.4, 0), yaw: westYaw, kind: 'straight' });
  roadTexts.push({
    text: `HẠNG ${cls}`,
    position: localToWorld(b4Origin, -3.2, 0),
    yaw: westYaw,
    width: 2.2,
    length: 1.2,
  });
  addHeaderSign(4, 'vet_banh_vuong_goc', b4Origin, -1.2, halfBv);

  const station4: StationBlock = {
    order: 4,
    id: 'vet_banh_vuong_goc',
    name: tenBaiMap.vet_banh_vuong_goc,
    shortName: SHORT_NAMES.vet_banh_vuong_goc,
    entryPose: { ...b4Origin },
    exitPose: { x: b4ExitPos.x, z: b4ExitPos.z, yaw: westYaw },
    spawnPose: { x: b4SpawnPos.x, z: b4SpawnPos.z, yaw: westYaw },
    entryGate: makeGate('gate_b4_in', 'vet_banh_vuong_goc', b4Origin, westYaw, Bv),
    exitGate: makeGate('gate_b4_out', 'vet_banh_vuong_goc', b4ExitPos, westYaw, Bv),
    bounds: boundsFromPoints([...b4CurbL, ...b4CurbR], 0.8),
    measuredDimensions: { Bvb, Lvb, Bv, Lv, Sv },
    annotations: [
      { label: `Bvb=${Bvb.toFixed(2)}m`, a: localToWorld(b4Origin, b4EntryUTrackStart + Lvb * 0.5, wheelTrackCenterV - Bvb * 0.5), b: localToWorld(b4Origin, b4EntryUTrackStart + Lvb * 0.5, wheelTrackCenterV + Bvb * 0.5), meters: Bvb },
      { label: `Bv=${Bv.toFixed(2)}m`, a: localToWorld(b4Origin, b4Leg1Len, -halfBv), b: localToWorld(b4Origin, b4Leg1Len, halfBv), meters: Bv },
      { label: `Lv=${Lv.toFixed(2)}m`, a: b4C1, b: b4C2, meters: Lv },
      { label: `Sv=${Sv.toFixed(2)}m`, a: localToWorld(b4Origin, b4Leg1Len - halfBv, Lv + halfBv + 0.8), b: localToWorld(b4Origin, b4Leg1Len + b4Leg3CenterLen, Lv + halfBv + 0.8), meters: Sv },
    ],
    referencePath: b4CornerSmooth,
  };

  // Nối từ Bài 4 (SE) sang trục giữa hướng Bắc vào Ngã tư Lượt 1 (không đặt bó vỉa giữa 2 làn đường trục Bắc-Nam)
  const conn45 = addConnectorRoad(
    'conn_4_5',
    [b4ExitPos, { x: laneOff, z: b4ExitPos.z }, intersectionPasses[0].entryPose],
    Math.max(5.5, halfLane + 2.2),
    laneW,
    { left: true, right: false },
  );
  limitLines.push({
    id: 'div_south_axis',
    stationId: 'nga_tu',
    kind: 'center_divider',
    width: 0.14,
    points: [{ x: 0, z: intArmHalf }, { x: 0, z: b4ExitPos.z }],
  });
  addGuideLightStrip({ x: 0, z: intArmHalf + 1.5 }, { x: 0, z: b4ExitPos.z - 1.5 }, 3.8);

  // Station 5: Ngã tư có tín hiệu đèn
  const station5: StationBlock = {
    order: 5,
    id: 'nga_tu',
    name: tenBaiMap.nga_tu,
    shortName: SHORT_NAMES.nga_tu,
    entryPose: intersectionPasses[0].entryPose,
    exitPose: intersectionPasses[0].exitPose,
    spawnPose: { x: laneOff, z: intArmHalf + 1.5, yaw: northYaw },
    entryGate: intersectionPasses[0].entryGate,
    exitGate: intersectionPasses[0].exitGate,
    bounds: {
      minX: -intArmHalf - 1,
      maxX: intArmHalf + 1,
      minZ: -intArmHalf - 1,
      maxZ: intArmHalf + 1,
    },
    measuredDimensions: { rongDuong2Chieu: intRoadW, banKinhGoc: cornerR, soLuotQua: 4 },
    annotations: [
      { label: `Đường ${intRoadW.toFixed(0)}m`, a: { x: -intHalfW, z: intArmHalf - 2 }, b: { x: intHalfW, z: intArmHalf - 2 }, meters: intRoadW },
    ],
    referencePath: intersectionPasses[0].pathPoints,
  };

  // =========================================================================
  // GÓC ĐÔNG BẮC -> BÀI 6: ĐƯỜNG VÒNG QUANH CO CHỮ S (Hình 12)
  // Đúng sơ đồ thi thật: đi vào từ phía BẮC xuống NAM (southYaw) với đủ 4 cửa B / C / D / E xếp ngang từ Tây sang Đông!
  // Bqc = 2.2*b, Rn = Rqv + 1.2, Rtr = Rn - Bqc, Sqc = Rn + Rtr, đường nối tâm O1-O2 nghiêng 45°
  // =========================================================================
  const Bqc = 2.2 * b;
  const Rn = Rqv + 1.2;
  const Rtr = Rn - Bqc;
  const Sqc = Rn + Rtr;
  const Rmid = Sqc * 0.5;
  const halfBqc = Bqc * 0.5;
  const b6Lead = 4.0;

  const b6Origin: Pose2D = {
    x: Math.round(14 * layoutScale),
    z: -Math.round(54 * layoutScale), // dời lên sát đường tăng tốc phía Bắc như sơ đồ mẫu
    yaw: southYaw, // +u = Nam (+Z), +v = Đông (+X)
  };
  const b6TopFeedZ = Math.round(b6Origin.z - 10 * layoutScale);

  const sq2 = Math.SQRT1_2;
  const o1Local = { u: b6Lead, v: -Rmid };
  const o2Local = { u: b6Lead + Sqc * sq2, v: -Rmid - Sqc * sq2 };
  const b6CenterLocal: Vec2[] = [{ x: 0, z: 0 }];
  const arcSteps = 22;

  // Cung 1 quanh O1: quay 135°
  for (let i = 0; i <= arcSteps; i++) {
    const ang = Math.PI * 0.5 - (3 * Math.PI * 0.25) * (i / arcSteps);
    b6CenterLocal.push({
      x: o1Local.u + Math.cos(ang) * Rmid,
      z: o1Local.v + Math.sin(ang) * Rmid,
    });
  }
  // Cung 2 quanh O2: quay ngược 135° thoát thẳng hướng Nam (+u)
  for (let i = 1; i <= arcSteps; i++) {
    const ang = (3 * Math.PI * 0.25) + (3 * Math.PI * 0.25) * (i / arcSteps);
    b6CenterLocal.push({
      x: o2Local.u + Math.cos(ang) * Rmid,
      z: o2Local.v + Math.sin(ang) * Rmid,
    });
  }
  const b6ExitLocalEnd = { x: o2Local.u + b6Lead, z: o2Local.v - Rmid };
  b6CenterLocal.push(b6ExitLocalEnd);

  // Phản chiếu -v sang +v (Đông +X) khi vào hướng Nam để chữ S uốn từ Bắc xuống Nam lệch sang Đông đúng sơ đồ mẫu
  const b6CenterPts = b6CenterLocal.map((p) => localToWorld(b6Origin, p.x, -p.z));
  const b6ExitPos = b6CenterPts[b6CenterPts.length - 1];
  const b6SpawnPos = localToWorld(b6Origin, -1.5, 0);

  const b6LeftLim = offsetPolyline(b6CenterPts, halfBqc);
  const b6RightLim = offsetPolyline(b6CenterPts, -halfBqc);
  const b6LeftCurb = offsetPolyline(b6CenterPts, halfBqc + limitToCurbCenter);
  const b6RightCurb = offsetPolyline(b6CenterPts, -(halfBqc + limitToCurbCenter));

  roadSurfaces.push({ id: 'road_b6', width: Bqc + 0.2, points: b6CenterPts });
  limitLines.push(
    { id: 'b6_lim_L', stationId: 'quanh_co', kind: 'limit', width: limitW, points: b6LeftLim },
    { id: 'b6_lim_R', stationId: 'quanh_co', kind: 'limit', width: limitW, points: b6RightLim },
  );
  curbLines.push(
    { id: 'b6_curb_L', stationId: 'quanh_co', height: curbH, width: curbW, points: b6LeftCurb },
    { id: 'b6_curb_R', stationId: 'quanh_co', height: curbH, width: curbW, points: b6RightCurb },
  );

  const o1World = localToWorld(b6Origin, o1Local.u, -o1Local.v);
  const o2World = localToWorld(b6Origin, o2Local.u, -o2Local.v);
  roadArrows.push({ position: localToWorld(b6Origin, 1.5, 0), yaw: southYaw, kind: 'straight' });
  roadTexts.push({ text: cls, position: localToWorld(b6Origin, -2.8, 0), yaw: southYaw, width: 2.0, length: 1.4 });
  addHeaderSign(6, 'quanh_co', b6Origin, -1.0, halfBqc);

  const station6: StationBlock = {
    order: 6,
    id: 'quanh_co',
    name: tenBaiMap.quanh_co,
    shortName: SHORT_NAMES.quanh_co,
    entryPose: { ...b6Origin },
    exitPose: { x: b6ExitPos.x, z: b6ExitPos.z, yaw: southYaw },
    spawnPose: { x: b6SpawnPos.x, z: b6SpawnPos.z, yaw: southYaw },
    entryGate: makeGate('gate_b6_in', 'quanh_co', b6Origin, southYaw, Bqc),
    exitGate: makeGate('gate_b6_out', 'quanh_co', b6ExitPos, southYaw, Bqc),
    bounds: boundsFromPoints([...b6LeftCurb, ...b6RightCurb], 0.8),
    measuredDimensions: { Bqc, Rn, Rtr, Sqc, gocNoiTamDo: 45 },
    annotations: [
      { label: `Sqc=${Sqc.toFixed(2)}m (45°)`, a: o1World, b: o2World, meters: Sqc },
      { label: `Bqc=${Bqc.toFixed(2)}m`, a: b6LeftLim[0], b: b6RightLim[0], meters: Bqc },
    ],
    referencePath: b6CenterPts,
  };

  // Nối từ Ngã tư Lượt 1 (+laneOff, -intArmHalf) lên phía Bắc -> rẽ phải vào tuyến gom cửa B/C/D/E rồi vào Bài 6 hướng Nam
  const conn56 = addConnectorRoad(
    'conn_5_6',
    [intersectionPasses[0].exitPose, { x: laneOff, z: b6TopFeedZ }, { x: b6Origin.x, z: b6TopFeedZ }, b6Origin],
    Math.max(4.6, halfLane + 1.8),
    laneW,
    { left: true, right: false }, // Không đặt bó vỉa cắt ngang lối vào các cửa chữ S & tim đường Bắc-Nam
  );
  limitLines.push({
    id: 'div_north_axis',
    stationId: 'nga_tu',
    kind: 'center_divider',
    width: 0.14,
    points: [{ x: 0, z: -intArmHalf }, { x: 0, z: b6TopFeedZ + halfLane }],
  });
  addGuideLightStrip({ x: 0, z: -intArmHalf - 1.5 }, { x: 0, z: b6TopFeedZ + halfLane + 1.5 }, 3.8);

  // Nối từ đầu ra Bài 6 (chữ S) đi Nam xuống đại lộ Đông-Tây (z = -laneOff) rồi rẽ phải đi Tây vào Ngã tư Lượt 2
  const b6ReturnX = Math.round(b6ExitPos.x);
  const conn6Int2 = addConnectorRoad(
    'conn_6_int2',
    [b6ExitPos, { x: b6ReturnX, z: -laneOff }, intersectionPasses[1].entryPose],
    Math.max(5.2, halfLane + 2.0),
    laneW,
    { left: false, right: false }, // Mặt đường thoáng không đặt bó vỉa giữa trục Đông-Tây
  );
  limitLines.push({
    id: 'div_east_axis',
    stationId: 'nga_tu',
    kind: 'center_divider',
    width: 0.14,
    points: [{ x: intArmHalf, z: 0 }, { x: eastOuterX - seHalfW, z: 0 }],
  });
  addGuideLightStrip({ x: intArmHalf + 1.5, z: 0 }, { x: eastOuterX - seHalfW - 2.0, z: 0 }, 3.8);

  // =========================================================================
  // GÓC TÂY BẮC -> BÀI 7: GHÉP XE DỌC VÀO NƠI ĐỖ (Hình 13)
  // Đúng lối vào & lối ra hạng B thực tế: vào từ phía BẮC chạy hướng NAM (southYaw),
  // ô chuồng nằm bên TRÁI (+X) — học viên bám trái, đánh lái phải mở góc, cài R đánh lái trái lùi vào chuồng!
  // =========================================================================
  const Ld = a + 1.0;
  const Rd = b + 0.6;
  const Ed = 1.2 * a;
  const b7HalfEd = Ed * 0.5;
  const b7TotalLen = Ed + Rd + Ed;
  const b7BayCenterU = Ed + Rd * 0.5;
  const b7BayEntryV = b7HalfEd; // Mép TRÁI (+X) khi xe đi hướng Nam (southYaw)
  const b7BayBackV = b7BayEntryV + Ld; // Đáy chuồng sâu Ld về phía Đông (+X)

  // Đảm bảo khu Tây Bắc đủ rộng xếp gọn cả chuồng B (trái), D (trên), C (phải), E (dưới)
  const b7LaneX = -Math.round(Math.max(46 * layoutScale, intArmHalf + b7HalfEd + Ld + 22));
  const b7Origin: Pose2D = { x: b7LaneX, z: -Math.round(50 * layoutScale), yaw: southYaw };
  const b7ExitPos = localToWorld(b7Origin, b7TotalLen, 0);
  const b7SpawnPos = localToWorld(b7Origin, 0.5, 0);

  roadSurfaces.push(
    { id: 'road_b7_corridor', width: Ed, points: [b7Origin, b7ExitPos] },
    {
      id: 'road_b7_bay',
      width: Rd,
      points: [
        localToWorld(b7Origin, b7BayCenterU, b7BayEntryV - 0.2),
        localToWorld(b7Origin, b7BayCenterU, b7BayBackV),
      ],
    },
  );

  // Mép phải hành lang (-v = Tây -X) thẳng liền, mép trái (+v = Đông +X) mở miệng chuồng
  const b7RightLimPts = [localToWorld(b7Origin, 0, -b7HalfEd), localToWorld(b7Origin, b7TotalLen, -b7HalfEd)];
  const b7LeftBayLimPts = [
    localToWorld(b7Origin, 0, b7BayEntryV),
    localToWorld(b7Origin, Ed, b7BayEntryV),
    localToWorld(b7Origin, Ed, b7BayBackV),
    localToWorld(b7Origin, Ed + Rd, b7BayBackV),
    localToWorld(b7Origin, Ed + Rd, b7BayEntryV),
    localToWorld(b7Origin, b7TotalLen, b7BayEntryV),
  ];
  limitLines.push(
    { id: 'b7_lim_R', stationId: 'ghep_doc', kind: 'limit', width: limitW, points: b7RightLimPts },
    { id: 'b7_lim_bay', stationId: 'ghep_doc', kind: 'limit', width: limitW, points: b7LeftBayLimPts },
  );

  const b7CurbR = [
    localToWorld(b7Origin, 0, -(b7HalfEd + limitToCurbCenter)),
    localToWorld(b7Origin, b7TotalLen, -(b7HalfEd + limitToCurbCenter)),
  ];
  const b7CurbL = [
    localToWorld(b7Origin, 0, b7BayEntryV + limitToCurbCenter),
    localToWorld(b7Origin, Ed - limitToCurbCenter, b7BayEntryV + limitToCurbCenter),
    localToWorld(b7Origin, Ed - limitToCurbCenter, b7BayBackV + limitToCurbCenter),
    localToWorld(b7Origin, Ed + Rd + limitToCurbCenter, b7BayBackV + limitToCurbCenter),
    localToWorld(b7Origin, Ed + Rd + limitToCurbCenter, b7BayEntryV + limitToCurbCenter),
    localToWorld(b7Origin, b7TotalLen, b7BayEntryV + limitToCurbCenter),
  ];
  curbLines.push(
    { id: 'b7_curb_R', stationId: 'ghep_doc', height: curbH, width: curbW, points: b7CurbR },
    { id: 'b7_curb_bay', stationId: 'ghep_doc', height: curbH, width: curbW, points: b7CurbL },
  );

  const b7BayCenter = localToWorld(b7Origin, b7BayCenterU, b7BayEntryV + Ld * 0.5);
  const ghepDocZone: ParkingZoneSpec = {
    id: 'park_ghep_doc',
    stationId: 'ghep_doc',
    center: b7BayCenter,
    yaw: westYaw, // Đầu xe hướng ra cửa chuồng (-X) khi đã lùi gọn vào ô
    length: Ld,
    width: Rd,
    corners: [
      localToWorld(b7Origin, Ed, b7BayEntryV),
      localToWorld(b7Origin, Ed, b7BayBackV),
      localToWorld(b7Origin, Ed + Rd, b7BayBackV),
      localToWorld(b7Origin, Ed + Rd, b7BayEntryV),
    ],
  };
  parkingZones.push(ghepDocZone);

  signs.push({
    id: 'sign_b7_P',
    stationId: 'ghep_doc',
    kind: 'parking',
    position: localToWorld(b7Origin, b7BayCenterU, b7BayBackV + 1.15),
    yaw: westYaw,
  });
  roadArrows.push({ position: localToWorld(b7Origin, 1.8, 0), yaw: southYaw, kind: 'straight' });
  addHeaderSign(7, 'ghep_doc', b7Origin, -1.0, b7HalfEd);

  const station7: StationBlock = {
    order: 7,
    id: 'ghep_doc',
    name: tenBaiMap.ghep_doc,
    shortName: SHORT_NAMES.ghep_doc,
    entryPose: { ...b7Origin },
    exitPose: { x: b7ExitPos.x, z: b7ExitPos.z, yaw: southYaw },
    spawnPose: { x: b7SpawnPos.x, z: b7SpawnPos.z, yaw: southYaw },
    entryGate: makeGate('gate_b7_in', 'ghep_doc', b7Origin, southYaw, Ed),
    exitGate: makeGate('gate_b7_out', 'ghep_doc', b7ExitPos, southYaw, Ed),
    bounds: boundsFromPoints([...b7CurbL, ...b7CurbR], 0.8),
    measuredDimensions: { Ld, Rd, Ed },
    annotations: [
      { label: `Ld=${Ld.toFixed(2)}m`, a: localToWorld(b7Origin, Ed + Rd + 0.6, b7BayEntryV), b: localToWorld(b7Origin, Ed + Rd + 0.6, b7BayBackV), meters: Ld },
      { label: `Rd=${Rd.toFixed(2)}m`, a: localToWorld(b7Origin, Ed, b7BayBackV + 0.7), b: localToWorld(b7Origin, Ed + Rd, b7BayBackV + 0.7), meters: Rd },
      { label: `Ed=${Ed.toFixed(2)}m`, a: localToWorld(b7Origin, 2.0, b7HalfEd), b: localToWorld(b7Origin, 2.0, -b7HalfEd), meters: Ed },
    ],
    referencePath: [b7Origin, localToWorld(b7Origin, b7BayCenterU, 0), b7ExitPos],
  };

  // Nối từ Ngã tư Lượt 2 (-intArmHalf, -laneOff) đi Tây qua chuồng E -> rẽ phải lên Bắc dọc mép Tây khối NW -> rẽ phải vào cửa B từ trên xuống
  const b7TopLoopZ = Math.round(b7Origin.z - 10 * layoutScale);
  const b7WestApproachX = Math.round(b7LaneX - 12 * layoutScale);
  const connInt2B7 = addConnectorRoad(
    'conn_int2_7',
    [
      intersectionPasses[1].exitPose,
      { x: b7WestApproachX, z: -laneOff },
      { x: b7WestApproachX, z: b7TopLoopZ },
      { x: b7LaneX, z: b7TopLoopZ },
      b7Origin,
    ],
    Math.max(4.8, halfLane + 2.0),
    laneW,
    { left: false, right: false }, // Không cắt bó vỉa ngang qua đại lộ Đông-Tây hay miệng chuồng B/D/E
  );

  // Nối từ đầu ra phía Nam Bài 7 (Ghép dọc) rẽ trái đi Đông trên đường thoát nội bộ (z = -20) rồi rẽ phải vào Ngã tư Lượt 3 (-laneOff, -intArmHalf)
  const b7ExitLoopZ = Math.round(Math.max(b7ExitPos.z + 14 * layoutScale, -20 * layoutScale));
  const conn7Int3 = addConnectorRoad(
    'conn_7_int3',
    [b7ExitPos, { x: b7LaneX, z: b7ExitLoopZ }, { x: -laneOff, z: b7ExitLoopZ }, intersectionPasses[2].entryPose],
    Math.max(5.0, halfLane + 2.0),
    laneW,
    { left: false, right: true },
  );

  // =========================================================================
  // MÉP ĐÔNG TRÊN -> BÀI 8: TẠM DỪNG CHỖ ĐƯỜNG SẮT (Hình 16)
  // Chạy hướng Bắc (-Z) trên mép Đông, vạch dừng cách ray ngoài cùng đúng 5.0 m
  // =========================================================================
  const b8X = Math.round(Math.max(eastOuterX, b6Origin.x + 80 * layoutScale));
  const b8Origin: Pose2D = { x: b8X, z: -Math.round(14 * layoutScale), yaw: northYaw };
  const b8Len = 26;
  const b8StopU = 10;
  const railGauge = 1.435;
  const distStopToOuterRail = duongSatRule.vach_dung_cach_ray_ngoai_cung_toi_thieu_m; // 5.0 m
  const b8OuterRailU = b8StopU + distStopToOuterRail;
  const b8RailCenterU = b8OuterRailU + railGauge * 0.5;
  const b8StopPos = localToWorld(b8Origin, b8StopU, 0);
  const b8RailCenter = localToWorld(b8Origin, b8RailCenterU, 0);
  const b8ExitPos = localToWorld(b8Origin, b8Len, 0);
  const b8SpawnPos = localToWorld(b8Origin, 1.0, 0);

  // Nối từ Ngã tư Lượt 3 (+intArmHalf, +laneOff) đi thẳng Đông -> rẽ GÓC VUÔNG 90° lên Bắc vào Bài 8 (Đường sắt)
  const connInt3B8 = addSquareCornerRoad(
    'conn_int3_8',
    intersectionPasses[2].exitPose,
    { x: b8X, z: laneOff },
    b8Origin,
    laneW + 0.6,
    { outer: true, inner: false }, // Không chặn mặt phía Bắc giao với trục Đông-Tây
  );

  roadSurfaces.push({ id: 'road_b8', width: laneW, points: [b8Origin, b8ExitPos] });
  addStraightBorders('b8', 'duong_sat', b8Origin, 0, b8Len, laneW, false);
  stopLines.push(makeStopLine('stop_b8', 'duong_sat', b8StopPos, northYaw, laneW));
  stopGuides.push({
    id: 'guide_b8',
    stationId: 'duong_sat',
    center: localToWorld(b8Origin, b8StopU - rearWheelGuideOffset, 0),
    shoulderLineCenter: localToWorld(b8Origin, b8StopU - driverShoulderOffset, 0),
    polePosition: localToWorld(b8Origin, b8StopU - driverShoulderOffset, -(halfLane + 0.72)),
    yaw: northYaw,
    roadWidth: laneW,
  });

  const railCrossing: RailCrossingSpec = {
    stationId: 'duong_sat',
    center: b8RailCenter,
    yaw: northYaw,
    roadWidth: laneW,
    railGauge,
    stopLineCenter: b8StopPos,
    distanceStopToOuterRail: distStopToOuterRail,
  };

  signs.push(
    { id: 'sign_b8_rail1', stationId: 'duong_sat', kind: 'rail_unguarded', position: localToWorld(b8Origin, b8StopU - 4.5, -(halfLane + 1.25)), yaw: southYaw },
    { id: 'sign_b8_stop', stationId: 'duong_sat', kind: 'stop', position: localToWorld(b8Origin, b8StopU, -(halfLane + 1.25)), yaw: southYaw },
    { id: 'sign_b8_cross', stationId: 'duong_sat', kind: 'rail_cross', position: localToWorld(b8Origin, b8OuterRailU - 1.2, -(halfLane + 1.25)), yaw: southYaw },
  );
  addHeaderSign(8, 'duong_sat', b8Origin, 0.2);

  const station8: StationBlock = {
    order: 8,
    id: 'duong_sat',
    name: tenBaiMap.duong_sat,
    shortName: SHORT_NAMES.duong_sat,
    entryPose: { ...b8Origin },
    exitPose: { x: b8ExitPos.x, z: b8ExitPos.z, yaw: northYaw },
    spawnPose: { x: b8SpawnPos.x, z: b8SpawnPos.z, yaw: northYaw },
    entryGate: makeGate('gate_b8_in', 'duong_sat', localToWorld(b8Origin, 0.5, 0), northYaw, laneW),
    exitGate: makeGate('gate_b8_out', 'duong_sat', localToWorld(b8Origin, b8Len - 1.0, 0), northYaw, laneW),
    bounds: boundsFromPoints([b8Origin, b8ExitPos], halfLane + 1.5),
    measuredDimensions: { cachRayNgoaiCung: distStopToOuterRail, khoDuongSat: railGauge },
    annotations: [
      { label: `Cách ray ${distStopToOuterRail.toFixed(0)}m`, a: localToWorld(b8Origin, b8StopU, halfLane + 1.1), b: localToWorld(b8Origin, b8OuterRailU, halfLane + 1.1), meters: distStopToOuterRail },
    ],
    referencePath: [b8Origin, b8StopPos, b8RailCenter, b8ExitPos],
  };

  // =========================================================================
  // HÀNG TRÊN CÙNG (MÉP BẮC, HƯỚNG TÂY -X) -> BÀI 9: THAY ĐỔI SỐ TRÊN ĐƯỜNG BẰNG (Hình 17)
  // Đoạn thẳng >= 100 m; biển 1 cách đầu >= 20 m; 3 biển cách nhau 25 m
  // =========================================================================
  const b6TopZ = Math.min(...b6LeftCurb.map((p) => p.z), ...b6RightCurb.map((p) => p.z), b6TopFeedZ);
  const northZ = Math.round(Math.min(-74 * layoutScale, b7TopLoopZ - 16, b6TopZ - 10, b8ExitPos.z - 16));
  const b9Len = Math.max(doiSoRule.duong_thang_toi_thieu_m, 104); // 104 m (>= 100 m)
  const b9StartX = Math.round(Math.min(b8X - 16 * layoutScale, Math.max(54 * layoutScale, b8X - 18)));
  const b9Origin: Pose2D = { x: b9StartX, z: northZ, yaw: westYaw };
  const b9Sign1U = Math.max(doiSoRule.bien_1_cach_dau_toi_thieu_m, 22);
  const b9Sign2U = b9Sign1U + doiSoRule.bien_1_den_bien_2_m; // +25 m
  const b9Sign3U = b9Sign2U + doiSoRule.bien_2_den_bien_3_m; // +25 m
  const b9ExitPos = localToWorld(b9Origin, b9Len, 0);
  const b9SpawnPos = localToWorld(b9Origin, 2.0, 0);

  // Sau Bài 8 (Đường sắt) rẽ GÓC VUÔNG 90° sắc nét sang trái vào Bài 9 (Tăng tốc)
  const conn89 = addSquareCornerRoad('conn_8_9', b8ExitPos, { x: b8X, z: northZ }, b9Origin, laneW + 0.8);

  roadSurfaces.push({ id: 'road_b9', width: laneW, points: [b9Origin, b9ExitPos] });
  addStraightBorders('b9', 'doi_so', b9Origin, 0, b9Len, laneW, false);

  signs.push(
    { id: 'sign_b9_1', stationId: 'doi_so', kind: 'shift_start', position: localToWorld(b9Origin, b9Sign1U, -(halfLane + 1.35)), yaw: eastYaw, label: doiSoRule.chu_bien[0] },
    { id: 'sign_b9_2_spd', stationId: 'doi_so', kind: 'speed_min', position: localToWorld(b9Origin, b9Sign2U, -(halfLane + 1.35)), yaw: eastYaw, numericValue: speedLimitKmh, label: doiSoRule.chu_bien[1] },
    { id: 'sign_b9_3_spd', stationId: 'doi_so', kind: 'speed_max', position: localToWorld(b9Origin, b9Sign3U, -(halfLane + 1.35)), yaw: eastYaw, numericValue: speedLimitKmh, label: doiSoRule.chu_bien[2] },
  );
  roadArrows.push(
    { position: localToWorld(b9Origin, 10, 0), yaw: westYaw, kind: 'straight' },
    { position: localToWorld(b9Origin, b9Sign2U, 0), yaw: westYaw, kind: 'straight' },
  );
  addHeaderSign(9, 'doi_so', b9Origin, 1.5);

  const station9: StationBlock = {
    order: 9,
    id: 'doi_so',
    name: tenBaiMap.doi_so,
    shortName: SHORT_NAMES.doi_so,
    entryPose: { ...b9Origin },
    exitPose: { x: b9ExitPos.x, z: b9ExitPos.z, yaw: westYaw },
    spawnPose: { x: b9SpawnPos.x, z: b9SpawnPos.z, yaw: westYaw },
    entryGate: makeGate('gate_b9_in', 'doi_so', localToWorld(b9Origin, 1.0, 0), westYaw, laneW),
    exitGate: makeGate('gate_b9_out', 'doi_so', localToWorld(b9Origin, b9Len - 2.0, 0), westYaw, laneW),
    bounds: boundsFromPoints([b9Origin, b9ExitPos], halfLane + 1.5),
    measuredDimensions: {
      duongThangDai: b9Len,
      bien1CachDau: b9Sign1U,
      bien1DenBien2: b9Sign2U - b9Sign1U,
      bien2DenBien3: b9Sign3U - b9Sign2U,
      tocDoBienKmh: speedLimitKmh,
    },
    annotations: [
      { label: `Thẳng ${b9Len}m`, a: localToWorld(b9Origin, 0, halfLane + 1.4), b: localToWorld(b9Origin, b9Len, halfLane + 1.4), meters: b9Len },
      { label: '25m', a: localToWorld(b9Origin, b9Sign1U, -(halfLane + 1.8)), b: localToWorld(b9Origin, b9Sign2U, -(halfLane + 1.8)), meters: 25 },
      { label: '25m', a: localToWorld(b9Origin, b9Sign2U, -(halfLane + 1.8)), b: localToWorld(b9Origin, b9Sign3U, -(halfLane + 1.8)), meters: 25 },
    ],
    referencePath: [b9Origin, b9ExitPos],
  };

  // =========================================================================
  // GIỮA TRÁI (HƯỚNG ĐÔNG +X) -> BÀI 10: GHÉP XE NGANG VÀO NƠI ĐỖ (Hình 14/15)
  // Hạng B: Lg = 1.5*a, Rg = 1.25*b; C/D1/D2/D: Lg = (5/3)*a, Rg = 1.25*b
  // Ô đỗ khoét vào bên PHẢI (Nam, v < 0) của làn chạy hướng Đông dẫn thẳng tới Ngã tư Lượt 4
  // =========================================================================
  const Lg = cls === 'B' ? 1.5 * a : (5 / 3) * a;
  const Rg = 1.25 * b;
  const b10Lead = Math.max(7.5, a * 1.4);
  const b10TotalLen = b10Lead + Lg + b10Lead;
  const b10EndX = -(intArmHalf + 12);
  const b10OriginX = b10EndX - b10TotalLen;
  const b10Origin: Pose2D = { x: b10OriginX, z: laneOff, yaw: eastYaw };
  const b10BayStartU = b10Lead;
  const b10BayEndU = b10Lead + Lg;
  const b10BayEntryV = -halfLane; // Mép phải (+Z)
  const b10BayBackV = b10BayEntryV - Rg;
  const b10ExitPos = localToWorld(b10Origin, b10TotalLen, 0);
  const b10SpawnPos = localToWorld(b10Origin, 1.0, 0);

  const b7MinX = Math.min(...b7CurbR.map((p) => p.x), b7WestApproachX - halfLane);
  const westOuterX = Math.round(Math.min(b9ExitPos.x - 16 * layoutScale, b7MinX - 16, b10OriginX - 18));

  // Sau Bài 9 (Tăng tốc) rẽ GÓC VUÔNG 90° xuống mép Tây rồi rẽ GÓC VUÔNG 90° vào Bài 10 (Ghép ngang)
  // QUAN TRỌNG: Không đặt bó vỉa giữa trục đường đôi Đông-Tây (z=0) và không đặt bó vỉa cắt ngang cửa chuồng ghép ngang thứ 2!
  const nwMidZ = Math.round((northZ + laneOff) * 0.5);
  const conn910Top = addSquareCornerRoad(
    'conn_9_10_nw',
    b9ExitPos,
    { x: westOuterX, z: northZ },
    { x: westOuterX, z: nwMidZ },
    laneW + 0.8,
    { outer: true, inner: true },
  );
  const conn910Bot = addSquareCornerRoad(
    'conn_9_10_mw',
    { x: westOuterX, z: nwMidZ },
    { x: westOuterX, z: laneOff },
    b10Origin,
    laneW + 0.8,
    { outer: false, inner: false }, // Tách bó vỉa ngoài để mở miệng chuồng ghép ngang đôi 10 & không chặn tim đường z=0
  );
  // Bó vỉa bê tông ngoài mép Tây (ôm dọc từ nwMidZ xuống góc vuông (westOuterX, laneOff) tới trước miệng chuồng 10 phụ)
  const mwCurbOff = (laneW + 0.8) * 0.5 + limitToCurbCenter;
  const b10Bay2CenterX = b10OriginX - Lg * 0.65 - 2.2;
  const hasB10Bay2 = b10Bay2CenterX - Lg * 0.5 > westOuterX + halfLane + 4.0;
  const mwSouthCurbEndX = hasB10Bay2 ? b10Bay2CenterX - Lg * 0.5 - limitToCurbCenter : b10OriginX;
  curbLines.push({
    id: 'conn_9_10_cWestOuter',
    stationId: 'connector',
    height: curbH,
    width: curbW,
    points: [
      { x: westOuterX - mwCurbOff, z: nwMidZ },
      { x: westOuterX - mwCurbOff, z: laneOff + mwCurbOff },
      { x: mwSouthCurbEndX, z: laneOff + mwCurbOff },
    ],
  });
  if (hasB10Bay2) {
    // Nối gọn bó vỉa từ mép phải chuồng 10 phụ tới đầu Bài 10 chính (không cắt ngang cửa chuồng!)
    const bay2RightX = b10Bay2CenterX + Lg * 0.5 + limitToCurbCenter;
    if (bay2RightX < b10OriginX - 0.3) {
      curbLines.push({
        id: 'conn_9_10_cBetweenBays',
        stationId: 'connector',
        height: curbH,
        width: curbW,
        points: [
          { x: bay2RightX, z: laneOff + halfLane + limitToCurbCenter },
          { x: b10OriginX, z: laneOff + halfLane + limitToCurbCenter },
        ],
      });
    }
  }
  // Vạch tim vàng phân làn giữa 2 chiều đại lộ Tây (z = 0) + đèn dẫn đường ánh sáng nhẹ thay thế bó vỉa giữa đường
  limitLines.push({
    id: 'div_west_axis',
    stationId: 'nga_tu',
    kind: 'center_divider',
    width: 0.14,
    points: [{ x: westOuterX + halfLane + 2.0, z: 0 }, { x: -intArmHalf, z: 0 }],
  });
  addGuideLightStrip({ x: westOuterX + halfLane + 3.0, z: 0 }, { x: -intArmHalf - 1.5, z: 0 }, 3.6);

  const conn910 = [...conn910Top, ...conn910Bot.slice(1)];

  roadSurfaces.push(
    { id: 'road_b10_lane', width: laneW, points: [b10Origin, b10ExitPos] },
    {
      id: 'road_b10_bay',
      width: Rg + 0.4,
      points: [
        localToWorld(b10Origin, b10BayStartU, b10BayEntryV - Rg * 0.5),
        localToWorld(b10Origin, b10BayEndU, b10BayEntryV - Rg * 0.5),
      ],
    },
  );

  const b10LeftLim = [localToWorld(b10Origin, 0, halfLane), localToWorld(b10Origin, b10TotalLen, halfLane)];
  const b10RightLim = [
    localToWorld(b10Origin, 0, b10BayEntryV),
    localToWorld(b10Origin, b10BayStartU, b10BayEntryV),
    localToWorld(b10Origin, b10BayStartU, b10BayBackV),
    localToWorld(b10Origin, b10BayEndU, b10BayBackV),
    localToWorld(b10Origin, b10BayEndU, b10BayEntryV),
    localToWorld(b10Origin, b10TotalLen, b10BayEntryV),
  ];
  limitLines.push(
    { id: 'b10_lim_L', stationId: 'ghep_ngang', kind: 'limit', width: limitW, points: b10LeftLim },
    { id: 'b10_lim_bay', stationId: 'ghep_ngang', kind: 'limit', width: limitW, points: b10RightLim },
  );

  // Mép trái (Bắc) dùng vạch tim vàng chung với nhánh Tây của Ngã tư; mép phải (Nam) có bó vỉa đỏ-trắng ôm ô đỗ
  const b10CurbR = [
    localToWorld(b10Origin, 0, b10BayEntryV - limitToCurbCenter),
    localToWorld(b10Origin, b10BayStartU - limitToCurbCenter, b10BayEntryV - limitToCurbCenter),
    localToWorld(b10Origin, b10BayStartU - limitToCurbCenter, b10BayBackV - limitToCurbCenter),
    localToWorld(b10Origin, b10BayEndU + limitToCurbCenter, b10BayBackV - limitToCurbCenter),
    localToWorld(b10Origin, b10BayEndU + limitToCurbCenter, b10BayEntryV - limitToCurbCenter),
    localToWorld(b10Origin, b10TotalLen, b10BayEntryV - limitToCurbCenter),
  ];
  curbLines.push({ id: 'b10_curb_bay', stationId: 'ghep_ngang', height: curbH, width: curbW, points: b10CurbR });

  const b10BayCenter = localToWorld(b10Origin, (b10BayStartU + b10BayEndU) * 0.5, b10BayEntryV - Rg * 0.5);
  parkingZones.push({
    id: 'park_ghep_ngang',
    stationId: 'ghep_ngang',
    center: b10BayCenter,
    yaw: eastYaw,
    length: Lg,
    width: Rg,
    corners: [
      localToWorld(b10Origin, b10BayStartU, b10BayEntryV),
      localToWorld(b10Origin, b10BayStartU, b10BayBackV),
      localToWorld(b10Origin, b10BayEndU, b10BayBackV),
      localToWorld(b10Origin, b10BayEndU, b10BayEntryV),
    ],
  });

  signs.push({
    id: 'sign_b10_P',
    stationId: 'ghep_ngang',
    kind: 'parking',
    position: localToWorld(b10Origin, (b10BayStartU + b10BayEndU) * 0.5, b10BayBackV - 1.15),
    yaw: westYaw,
  });
  addHeaderSign(10, 'ghep_ngang', b10Origin, 0.2);

  const station10: StationBlock = {
    order: 10,
    id: 'ghep_ngang',
    name: tenBaiMap.ghep_ngang,
    shortName: SHORT_NAMES.ghep_ngang,
    entryPose: { ...b10Origin },
    exitPose: { x: b10ExitPos.x, z: b10ExitPos.z, yaw: eastYaw },
    spawnPose: { x: b10SpawnPos.x, z: b10SpawnPos.z, yaw: eastYaw },
    entryGate: makeGate('gate_b10_in', 'ghep_ngang', b10Origin, eastYaw, laneW),
    exitGate: makeGate('gate_b10_out', 'ghep_ngang', b10ExitPos, eastYaw, laneW),
    bounds: boundsFromPoints([...b10LeftLim, ...b10CurbR], 0.8),
    measuredDimensions: { Lg, Rg },
    annotations: [
      { label: `Lg=${Lg.toFixed(2)}m`, a: localToWorld(b10Origin, b10BayStartU, b10BayBackV - 0.8), b: localToWorld(b10Origin, b10BayEndU, b10BayBackV - 0.8), meters: Lg },
      { label: `Rg=${Rg.toFixed(2)}m`, a: localToWorld(b10Origin, b10BayEndU + 0.8, b10BayEntryV), b: localToWorld(b10Origin, b10BayEndU + 0.8, b10BayBackV), meters: Rg },
    ],
    referencePath: [b10Origin, b10ExitPos],
  };

  // Nối thẳng từ Bài 10 (Ghép ngang) vào nhánh Tây Ngã tư Lượt 4 (-intArmHalf, +laneOff)
  const conn10Int4 = addConnectorRoad(
    'conn_10_int4',
    [b10ExitPos, intersectionPasses[3].entryPose],
    4,
    laneW,
    false,
  );

  // =========================================================================
  // GÓC TÂY NAM (MÉP TRÁI DƯỚI, HƯỚNG NAM +Z) -> BÀI 11: KẾT THÚC (Hình 7)
  // =========================================================================
  const b11TurnZ = Math.round(Math.max(24 * layoutScale, laneOff + halfLane + Rg + 12));
  const b11Origin: Pose2D = {
    x: westOuterX,
    z: b11TurnZ + Math.round(12 * layoutScale),
    yaw: southYaw,
  };
  const b11Len = 22;
  const b11FinishU = 12;
  const b11FinishPos = localToWorld(b11Origin, b11FinishU, 0);
  const b11ExitPos = localToWorld(b11Origin, b11Len, 0);
  const b11SpawnPos = localToWorld(b11Origin, 1.0, 0);

  // Góc vuông 90° từ Ngã tư Lượt 4 sang Tây rồi rẽ vuông góc 90° xuống Bài 11 (Kết thúc)
  const swMidX = Math.round((-laneOff + westOuterX) * 0.5);
  const connInt4B11A = addSquareCornerRoad(
    'conn_int4_11_a',
    intersectionPasses[3].exitPose,
    { x: -laneOff, z: b11TurnZ },
    { x: swMidX, z: b11TurnZ },
    laneW + 0.6,
    { outer: true, inner: true },
  );
  const connInt4B11B = addSquareCornerRoad(
    'conn_int4_11_b',
    { x: swMidX, z: b11TurnZ },
    { x: westOuterX, z: b11TurnZ },
    b11Origin,
    laneW + 0.8,
    { outer: true, inner: true },
  );
  const connInt4B11 = [...connInt4B11A, ...connInt4B11B.slice(1)];

  roadSurfaces.push({ id: 'road_b11', width: laneW, points: [b11Origin, b11ExitPos] });
  addStraightBorders('b11', 'ket_thuc', b11Origin, 0, b11Len, laneW, false);
  stopLines.push(makeStopLine('stop_b11', 'ket_thuc', b11FinishPos, southYaw, laneW));
  roadTexts.push({
    text: 'KẾT THÚC',
    position: localToWorld(b11Origin, b11FinishU + 1.6, 0),
    yaw: southYaw,
    width: laneW * 0.82,
    length: 1.6,
  });
  roadArrows.push({ position: localToWorld(b11Origin, 4.0, 0), yaw: southYaw, kind: 'straight' });
  addHeaderSign(11, 'ket_thuc', b11Origin, 0.5);

  const station11: StationBlock = {
    order: 11,
    id: 'ket_thuc',
    name: tenBaiMap.ket_thuc,
    shortName: SHORT_NAMES.ket_thuc,
    entryPose: { ...b11Origin },
    exitPose: { x: b11ExitPos.x, z: b11ExitPos.z, yaw: southYaw },
    spawnPose: { x: b11SpawnPos.x, z: b11SpawnPos.z, yaw: southYaw },
    entryGate: makeGate('gate_b11_in', 'ket_thuc', localToWorld(b11Origin, 1.0, 0), southYaw, laneW),
    exitGate: makeGate('gate_b11_out', 'ket_thuc', localToWorld(b11Origin, b11FinishU + 3.0, 0), southYaw, laneW),
    bounds: boundsFromPoints([b11Origin, b11ExitPos], halfLane + 1.0),
    measuredDimensions: { chieuRongLan: laneW, vachDungRong: chung.de_xuat_vach_dung_rong_m },
    annotations: [],
    referencePath: [b11Origin, b11FinishPos, b11ExitPos],
  };

  // Góc vuông 90° Tây Nam quay vòng từ sau Bài 11 về lại khu xuất phát Bài 1 (khép kín vòng sân thật)
  addSquareCornerRoad('conn_11_return', b11ExitPos, { x: westOuterX, z: southZ }, b1Origin, laneW + 0.8);

  // Sắp xếp 11 bài đúng thứ tự chuẩn của hạng B (1 -> 11)
  stations.push(
    station1,
    station2,
    station3,
    station4,
    station5,
    station6,
    station7,
    station8,
    station9,
    station10,
    station11,
  );

  // =========================================================================
  // 5 VỊ TRÍ TÌNH HUỐNG NGUY HIỂM (ngoài hoàn toàn khu vực 11 bài — QCVN loại 1)
  // =========================================================================
  const pickMid = (pts: Vec2[], frac = 0.5): { position: Vec2; yaw: number } => {
    const idx = Math.max(1, Math.min(pts.length - 1, Math.floor(pts.length * frac)));
    const a0 = pts[idx - 1];
    const b0 = pts[idx];
    return {
      position: {
        x: (a0.x + b0.x) * 0.5,
        z: (a0.z + b0.z) * 0.5,
      },
      yaw: Math.atan2(b0.x - a0.x, b0.z - a0.z),
    };
  };

  const hazardZones: HazardZoneSpec[] = [
    { id: 'hz_1', ...pickMid(conn45, 0.45), triggerRadius: 4.0 },
    { id: 'hz_2', ...pickMid(conn56, 0.50), triggerRadius: 4.0 },
    { id: 'hz_3', ...pickMid(connInt3B8, 0.48), triggerRadius: 4.0 },
    { id: 'hz_4', ...pickMid(conn910, 0.52), triggerRadius: 4.0 },
    { id: 'hz_5', ...pickMid(connInt4B11, 0.50), triggerRadius: 4.0 },
  ];

  // =========================================================================
  // GHÉP TOÀN BỘ ĐƯỜNG TIM THAM CHIẾU TỪ BÀI 1 ĐẾN BÀI 11 (đủ 4 lượt ngã tư)
  // =========================================================================
  const segments: Vec2[][] = [
    station1.referencePath,
    conn12,
    station2.referencePath,
    conn23,
    station3.referencePath,
    conn34,
    station4.referencePath,
    conn45,
    intersectionPasses[0].pathPoints,
    conn56,
    station6.referencePath,
    conn6Int2,
    intersectionPasses[1].pathPoints,
    connInt2B7,
    station7.referencePath,
    conn7Int3,
    intersectionPasses[2].pathPoints,
    connInt3B8,
    station8.referencePath,
    conn89,
    station9.referencePath,
    conn910,
    station10.referencePath,
    conn10Int4,
    intersectionPasses[3].pathPoints,
    connInt4B11,
    station11.referencePath,
  ];

  const referenceLoop: Vec2[] = [];
  for (const seg of segments) {
    for (const pt of seg) {
      const last = referenceLoop[referenceLoop.length - 1];
      if (!last || Math.hypot(pt.x - last.x, pt.z - last.z) > 0.25) {
        referenceLoop.push(pt);
      }
    }
  }

  const allPts: Vec2[] = [...referenceLoop];
  for (const r of roadSurfaces) {
    for (const p of r.points) {
      allPts.push(p);
    }
  }
  for (const st of stations) {
    allPts.push({ x: st.bounds.minX, z: st.bounds.minZ }, { x: st.bounds.maxX, z: st.bounds.maxZ });
  }

  // Hàng rào bao quanh sát vành đai sân sát hạch (xe bị chặn cứng không thể ra khỏi map)
  const fenceBounds = boundsFromPoints(allPts, halfLane + 4.8);
  const worldBounds = {
    minX: fenceBounds.minX - 6,
    maxX: fenceBounds.maxX + 6,
    minZ: fenceBounds.minZ - 6,
    maxZ: fenceBounds.maxZ + 6,
  };

  // Bãi xe chờ sát hạch góc Tây Nam (nằm gọn phía Đông Bài 11 và phía Bắc tuyến quay đầu Nam)
  const waitingLot: RectBox = {
    minX: station11.bounds.maxX + 5.5,
    maxX: station11.bounds.maxX + 23.5,
    minZ: Math.min(station11.bounds.minZ + 1.5, southZ - 21),
    maxZ: Math.min(station11.bounds.maxZ - 1.5, southZ - 7),
  };

  // Các nền bê tông sáng hơn mặt đường nhựa tại khu vực Bài 4, Bài 7, Bài 10
  const concretePads: ConcretePadSpec[] = [
    {
      id: 'pad_b4',
      bounds: {
        minX: station4.bounds.minX - 1.2,
        maxX: station4.bounds.maxX + 1.2,
        minZ: station4.bounds.minZ - 1.2,
        maxZ: station4.bounds.maxZ + 1.2,
      },
    },
    {
      id: 'pad_b7',
      bounds: {
        minX: station7.bounds.minX - 1.2,
        maxX: station7.bounds.maxX + 1.2,
        minZ: station7.bounds.minZ - 1.2,
        maxZ: station7.bounds.maxZ + 1.2,
      },
    },
    {
      id: 'pad_b10',
      bounds: {
        minX: station10.bounds.minX - 1.2,
        maxX: station10.bounds.maxX + 1.2,
        minZ: station10.bounds.minZ - 1.2,
        maxZ: station10.bounds.maxZ + 1.2,
      },
    },
  ];

  // =========================================================================
  // BỔ SUNG ĐẦY ĐỦ 4 CỬA VÀO BÀI 4, 4 CỬA VÀO BÀI 6, ĐỦ CHUỒNG BÀI 7 & BÀI 10
  // (Hiển thị đầy đủ trên cả 3D và bản đồ 2D khớp sát sơ đồ sân thi thật Việt Nam)
  // =========================================================================

  // A. Bài 4 (Hàng đinh & đường vòng vuông góc chữ Z): Đủ ĐÚNG 4 cửa vào B, D, C, E dọc trục Đông (xếp bậc thang như ảnh mẫu)
  const b4AllLabels: string[] = ['B', 'D', 'C', 'E'];
  const b4OtherLabels = b4AllLabels.filter((lbl) => lbl !== cls).slice(0, 3);
  const b4TopAvail = intHalfW + 6.5;
  const b4BotAvail = station4.bounds.minZ - 3.6;
  const b4StepZ = Math.max(9.5 * layoutScale, (b4BotAvail - b4TopAvail) / 3);
  const b4AuxSlots = [
    { label: b4OtherLabels[2] ?? 'E', zCenter: Math.round(b4TopAvail + b4StepZ * 0.2), leg1Mul: 0.62 },
    { label: b4OtherLabels[1] ?? 'C', zCenter: Math.round(b4TopAvail + b4StepZ * 1.15), leg1Mul: 0.78 },
    { label: b4OtherLabels[0] ?? 'D', zCenter: Math.round(b4TopAvail + b4StepZ * 2.1), leg1Mul: 0.92 },
  ];
  for (const aux of b4AuxSlots) {
    const auxBv = Math.min(Bv * 0.92, 3.6 * layoutScale);
    const auxHalfBv = auxBv * 0.5;
    const auxLv = Math.min(Lv * 0.52, Math.max(3.8, b4StepZ - auxBv - 2.2));
    const auxLeg1 = Math.max(11 * layoutScale, b4Leg1Len * aux.leg1Mul);
    const auxLeg3 = Math.max(5.5 * layoutScale, b4Leg3CenterLen * 0.9);
    const orig: Pose2D = { x: eastOuterX - seHalfW - 0.5, z: aux.zCenter, yaw: westYaw };
    const leg1End = localToWorld(orig, auxLeg1 + auxHalfBv, 0);
    const leg2Start = localToWorld(orig, auxLeg1, -auxHalfBv);
    const leg2End = localToWorld(orig, auxLeg1, auxLv + auxHalfBv);
    const leg3Start = localToWorld(orig, auxLeg1 - auxHalfBv, auxLv);
    const leg3End = localToWorld(orig, auxLeg1 + auxLeg3, auxLv);

    auxiliaryRoads.push(
      { id: `aux_b4_${aux.label}_1`, width: auxBv, points: [{ x: eastOuterX, z: aux.zCenter }, leg1End] },
      { id: `aux_b4_${aux.label}_2`, width: auxBv, points: [leg2Start, leg2End] },
      { id: `aux_b4_${aux.label}_3`, width: auxBv, points: [leg3Start, leg3End] },
    );

    const aCurbOff = auxHalfBv + limitToCurbCenter;
    auxiliaryCurbs.push(
      {
        id: `aux_b4_${aux.label}_cR`,
        stationId: 'vet_banh_vuong_goc',
        height: curbH,
        width: curbW,
        points: [
          localToWorld(orig, 0, -aCurbOff),
          localToWorld(orig, auxLeg1 + aCurbOff, -aCurbOff),
          localToWorld(orig, auxLeg1 + aCurbOff, auxLv - aCurbOff),
          localToWorld(orig, auxLeg1 + auxLeg3, auxLv - aCurbOff),
        ],
      },
      {
        id: `aux_b4_${aux.label}_cL`,
        stationId: 'vet_banh_vuong_goc',
        height: curbH,
        width: curbW,
        points: [
          localToWorld(orig, 0, aCurbOff),
          localToWorld(orig, auxLeg1 - aCurbOff, aCurbOff),
          localToWorld(orig, auxLeg1 - aCurbOff, auxLv + aCurbOff),
          localToWorld(orig, auxLeg1 + auxLeg3, auxLv + aCurbOff),
        ],
      },
    );

    auxiliaryMarkings.push(
      {
        id: `aux_b4_${aux.label}_limR`,
        stationId: 'vet_banh_vuong_goc',
        kind: 'limit',
        width: limitW,
        points: [
          localToWorld(orig, 0, -auxHalfBv),
          localToWorld(orig, auxLeg1 + auxHalfBv, -auxHalfBv),
          localToWorld(orig, auxLeg1 + auxHalfBv, auxLv - auxHalfBv),
          localToWorld(orig, auxLeg1 + auxLeg3, auxLv - auxHalfBv),
        ],
      },
      {
        id: `aux_b4_${aux.label}_limL`,
        stationId: 'vet_banh_vuong_goc',
        kind: 'limit',
        width: limitW,
        points: [
          localToWorld(orig, 0, auxHalfBv),
          localToWorld(orig, auxLeg1 - auxHalfBv, auxHalfBv),
          localToWorld(orig, auxLeg1 - auxHalfBv, auxLv + auxHalfBv),
          localToWorld(orig, auxLeg1 + auxLeg3, auxLv + auxHalfBv),
        ],
      },
      {
        id: `aux_b4_${aux.label}_wt1`,
        stationId: 'vet_banh_vuong_goc',
        kind: 'wheel_track',
        width: limitW,
        points: [
          localToWorld(orig, 3.0, -auxHalfBv + 0.36),
          localToWorld(orig, 3.0 + Lvb * 0.9, -auxHalfBv + 0.36),
        ],
      },
      {
        id: `aux_b4_${aux.label}_wt2`,
        stationId: 'vet_banh_vuong_goc',
        kind: 'wheel_track',
        width: limitW,
        points: [
          localToWorld(orig, 3.0, -auxHalfBv + 0.36 + Bvb),
          localToWorld(orig, 3.0 + Lvb * 0.9, -auxHalfBv + 0.36 + Bvb),
        ],
      },
    );

    roadTexts.push({
      text: aux.label,
      position: localToWorld(orig, -2.0, 0),
      yaw: westYaw,
      width: 2.0,
      length: 1.5,
    });
    roadArrows.push({ position: localToWorld(orig, 1.4, 0), yaw: westYaw, kind: 'straight' });
  }

  // B. Bài 6 (Đường vòng quanh co chữ S): Đủ ĐÚNG 4 cửa vào B / C / D / E xếp từ Tây sang Đông hướng Bắc -> Nam!
  const b6AllLabels: string[] = ['B', 'C', 'D', 'E'];
  const b6OtherLabels = b6AllLabels.filter((lbl) => lbl !== cls).slice(0, 3);
  const b6MaxAllowX = b8X - halfLane - 8.5;
  const b6AuxSpan = Math.max(32 * layoutScale, b6MaxAllowX - (b6Origin.x + 15 * layoutScale));
  const b6AuxStepX = Math.min(19 * layoutScale, b6AuxSpan / 3);
  const b6AuxStartX = b6Origin.x + Math.max(19 * layoutScale, b6AuxStepX);

  // Tuyến đường gom trên đỉnh (z = b6TopFeedZ) dẫn tới cả 4 cửa B, C, D, E và tuyến thu dưới (z = -laneOff)
  const b6LastEntryX = b6AuxStartX + b6AuxStepX * 2;
  auxiliaryRoads.push(
    {
      id: 'aux_b6_top_feeder',
      width: laneW,
      points: [{ x: b6Origin.x, z: b6TopFeedZ }, { x: b6LastEntryX + halfLane, z: b6TopFeedZ }],
    },
    {
      id: 'aux_b6_bot_collector',
      width: laneW,
      points: [{ x: b6ReturnX, z: -laneOff }, { x: b6MaxAllowX, z: -laneOff }],
    },
  );

  for (let idx = 0; idx < 3; idx++) {
    const lbl = b6OtherLabels[idx] ?? ['C', 'D', 'E'][idx];
    const entryX = Math.round(b6AuxStartX + idx * b6AuxStepX);
    const auxSOrig: Pose2D = { x: entryX, z: b6Origin.z, yaw: southYaw };
    const auxRmid = Math.min(Rmid * (0.76 + idx * 0.05), b6AuxStepX * 0.3);
    const auxBqc = Math.min(Bqc, 3.5 * layoutScale);
    const auxHalfBqc = auxBqc * 0.5;
    const auxLead = 3.0;
    const auxSqc = auxRmid * 2;
    const ao1 = { u: auxLead, v: -auxRmid };
    const ao2 = { u: auxLead + auxSqc * sq2, v: -auxRmid - auxSqc * sq2 };
    const auxSLoc: Vec2[] = [{ x: 0, z: 0 }];
    for (let i = 0; i <= 16; i++) {
      const ang = Math.PI * 0.5 - (3 * Math.PI * 0.25) * (i / 16);
      auxSLoc.push({ x: ao1.u + Math.cos(ang) * auxRmid, z: ao1.v + Math.sin(ang) * auxRmid });
    }
    for (let i = 1; i <= 16; i++) {
      const ang = (3 * Math.PI * 0.25) + (3 * Math.PI * 0.25) * (i / 16);
      auxSLoc.push({ x: ao2.u + Math.cos(ang) * auxRmid, z: ao2.v + Math.sin(ang) * auxRmid });
    }
    auxSLoc.push({ x: ao2.u + auxLead, z: ao2.v - auxRmid });
    const auxSPts = auxSLoc.map((p) => localToWorld(auxSOrig, p.x, -p.z));
    const auxEndPt = auxSPts[auxSPts.length - 1];

    auxiliaryRoads.push(
      { id: `aux_b6_${lbl}_in`, width: auxBqc, points: [{ x: entryX, z: b6TopFeedZ }, auxSOrig] },
      { id: `aux_b6_${lbl}_S`, width: auxBqc + 0.2, points: auxSPts },
      { id: `aux_b6_${lbl}_out`, width: auxBqc, points: [auxEndPt, { x: auxEndPt.x, z: -laneOff }] },
    );
    auxiliaryMarkings.push(
      { id: `aux_b6_${lbl}_limL`, stationId: 'quanh_co', kind: 'limit', width: limitW, points: offsetPolyline(auxSPts, auxHalfBqc) },
      { id: `aux_b6_${lbl}_limR`, stationId: 'quanh_co', kind: 'limit', width: limitW, points: offsetPolyline(auxSPts, -auxHalfBqc) },
    );
    auxiliaryCurbs.push(
      { id: `aux_b6_${lbl}_cL`, stationId: 'quanh_co', height: curbH, width: curbW, points: offsetPolyline(auxSPts, auxHalfBqc + limitToCurbCenter) },
      { id: `aux_b6_${lbl}_cR`, stationId: 'quanh_co', height: curbH, width: curbW, points: offsetPolyline(auxSPts, -(auxHalfBqc + limitToCurbCenter)) },
    );
    roadTexts.push({
      text: lbl,
      position: { x: entryX, z: b6TopFeedZ + 2.4 },
      yaw: southYaw,
      width: 2.0,
      length: 1.4,
    });
    roadArrows.push({ position: localToWorld(auxSOrig, 1.2, 0), yaw: southYaw, kind: 'straight' });
  }

  // C. Bài 7 (Ghép xe dọc): Đủ các ô chuồng hạng B, D, C, E quanh khối Tây Bắc đúng như sơ đồ mẫu
  const addAuxParkingBay = (
    id: string,
    label: string,
    stationId: 'ghep_doc' | 'ghep_ngang',
    entryCenter: Vec2,
    intoBayYaw: number,
    bayDepth: number,
    bayWidth: number,
    signPos?: Vec2,
  ): void => {
    const f = forwardOf(intoBayYaw);
    const l = leftOf(intoBayYaw);
    const hw = bayWidth * 0.5;
    const pBack = { x: entryCenter.x + f.x * bayDepth, z: entryCenter.z + f.z * bayDepth };
    auxiliaryRoads.push({ id: `road_${id}`, width: bayWidth + 0.3, points: [entryCenter, pBack] });

    const cFL = { x: entryCenter.x + l.x * hw, z: entryCenter.z + l.z * hw };
    const cBL = { x: pBack.x + l.x * hw, z: pBack.z + l.z * hw };
    const cBR = { x: pBack.x - l.x * hw, z: pBack.z - l.z * hw };
    const cFR = { x: entryCenter.x - l.x * hw, z: entryCenter.z - l.z * hw };
    auxiliaryMarkings.push({ id: `lim_${id}`, stationId, kind: 'limit', width: limitW, points: [cFL, cBL, cBR, cFR] });

    const co = hw + limitToCurbCenter;
    const cFL2 = { x: entryCenter.x + l.x * co, z: entryCenter.z + l.z * co };
    const cBL2 = { x: pBack.x + f.x * limitToCurbCenter + l.x * co, z: pBack.z + f.z * limitToCurbCenter + l.x * 0 + l.z * co };
    const cBR2 = { x: pBack.x + f.x * limitToCurbCenter - l.x * co, z: pBack.z + f.z * limitToCurbCenter - l.z * co };
    const cFR2 = { x: entryCenter.x - l.x * co, z: entryCenter.z - l.z * co };
    auxiliaryCurbs.push({ id: `curb_${id}`, stationId, height: curbH, width: curbW, points: [cFL2, cBL2, cBR2, cFR2] });

    roadTexts.push({
      text: label,
      position: { x: entryCenter.x - f.x * 1.6, z: entryCenter.z - f.z * 1.6 },
      yaw: intoBayYaw,
      width: 1.9,
      length: 1.3,
    });
    if (signPos) {
      signs.push({
        id: `sign_${id}_P`,
        stationId,
        kind: 'parking',
        position: signPos,
        yaw: intoBayYaw + Math.PI,
      });
    }
  };

  // Tuyến trên nối từ B sang chuồng D và sân chuồng C phía Đông khối Tây Bắc (đúng ảnh sơ đồ mẫu)
  const b7CX = -Math.round(Math.max(22 * layoutScale, intHalfW + Ld + 8));
  auxiliaryRoads.push({
    id: 'aux_b7_top_east',
    width: laneW,
    points: [{ x: b7LaneX, z: b7TopLoopZ }, { x: -laneOff, z: b7TopLoopZ }],
  });

  // Chuồng 7-D (nằm dọc mép trên khối Tây Bắc, quay vào hướng Nam +Z từ tuyến b7TopLoopZ)
  const b7DX = Math.round((b7LaneX + b7CX) * 0.5);
  if (b7DX > station7.bounds.maxX + 2 && b7DX + Rd < b7CX - 3) {
    addAuxParkingBay(
      'aux_b7_D',
      'D',
      'ghep_doc',
      { x: b7DX, z: b7TopLoopZ + halfLane },
      southYaw,
      Ld * 0.95,
      Rd * 1.15,
      { x: b7DX, z: b7TopLoopZ + halfLane + Ld * 0.95 + 1.1 },
    );
  }
  // Khu sân + chuồng 7-C (hành lang dọc đi từ trên xuống giống B, chuồng C mở sang Đông +X)
  if (b7CX > station7.bounds.maxX + 4 && b7CX + Ld + 3 < -intHalfW) {
    const b7CStartZ = b7TopLoopZ + halfLane;
    const b7CEndZ = b7ExitLoopZ - 4;
    const b7CBayZ = (b7CStartZ + b7CEndZ) * 0.5;
    auxiliaryRoads.push({
      id: 'road_aux_b7_C_corridor',
      width: Ed * 1.15,
      points: [{ x: b7CX, z: b7CStartZ }, { x: b7CX, z: b7CEndZ }],
    });
    addAuxParkingBay(
      'aux_b7_C',
      'C',
      'ghep_doc',
      { x: b7CX + Ed * 0.55, z: b7CBayZ },
      eastYaw,
      Ld * 1.1,
      Rd * 1.2,
      { x: b7CX + Ed * 0.55 + Ld * 1.1 + 1.1, z: b7CBayZ },
    );
    roadTexts.push({
      text: 'C',
      position: { x: b7CX, z: b7TopLoopZ + 2.2 },
      yaw: southYaw,
      width: 2.0,
      length: 1.4,
    });
  }
  // Chuồng 7-E (mép dưới khối Tây Bắc, quay vào hướng Bắc -Z từ nhánh Tây Ngã tư z = -laneOff)
  const b7EX = Math.round(-28 * layoutScale);
  if (b7EX - Lg * 0.5 > b7WestApproachX + halfLane + 4) {
    addAuxParkingBay(
      'aux_b7_E',
      'E',
      'ghep_doc',
      { x: b7EX, z: -intHalfW - 0.2 },
      northYaw,
      Rg * 1.1,
      Lg * 1.05,
      { x: b7EX, z: -intHalfW - Rg * 1.1 - 1.3 },
    );
  }
  roadTexts.push({
    text: cls,
    position: { x: b7LaneX, z: b7TopLoopZ + 2.2 },
    yaw: southYaw,
    width: 2.0,
    length: 1.4,
  });

  // D. Bài 10 (Ghép xe ngang): Chuồng ghép ngang thứ 2 nối tiếp (`10` và `10`) mở miệng thoáng sạch (KHÔNG bị bó vỉa chắn ngang!)
  if (hasB10Bay2) {
    const bay2Entry: Vec2 = { x: b10Bay2CenterX, z: laneOff + halfLane };
    addAuxParkingBay(
      'aux_b10_bay2',
      '10',
      'ghep_ngang',
      bay2Entry,
      southYaw,
      Rg,
      Lg,
      { x: b10Bay2CenterX, z: laneOff + halfLane + Rg + 1.15 },
    );
    roadTexts.push({
      text: '10',
      position: { x: b10BayCenter.x, z: laneOff },
      yaw: eastYaw,
      width: 1.8,
      length: 1.2,
    });
  }

  // E. Vạch phân làn nét đứt trắng trên các trục chính (Nam, Đông, Bắc, Tây)
  dashedLines.push(
    [{ x: b1Origin.x + 2, z: southZ }, { x: b2Origin.x - 1, z: southZ }],
    [{ x: b2ExitPos.x + 1, z: southZ }, { x: b3Origin.x - 1, z: southZ }],
    [{ x: b3ExitPos.x + 1, z: southZ }, { x: eastOuterX - 2, z: southZ }],
    [{ x: eastOuterX, z: southZ - 3 }, { x: eastOuterX, z: b4Origin.z + 3 }],
    [{ x: b8X, z: laneOff - 3 }, { x: b8X, z: b8Origin.z + 1 }],
    [{ x: b9Origin.x - 4, z: northZ }, { x: b9ExitPos.x + 4, z: northZ }],
    [{ x: westOuterX, z: northZ + 6 }, { x: westOuterX, z: laneOff - 4 }],
    [{ x: westOuterX, z: b11TurnZ + 5 }, { x: westOuterX, z: b11Origin.z - 1 }],
  );

  // F. Vạch mắt võng chéo trắng (gore markings) tại các nút chuyển làn giống sơ đồ mẫu
  hatchedZones.push(
    { id: 'hatch_w_b10', center: { x: westOuterX + halfLane + 2.4, z: laneOff + halfLane + 2.2 }, yaw: eastYaw, width: 3.4, length: 4.8 },
    { id: 'hatch_sw_int', center: { x: -(intHalfW + 2.6), z: intHalfW + 2.6 }, yaw: Math.PI * 0.25, width: 2.6, length: 4.0 },
    { id: 'hatch_ne_b4', center: { x: eastOuterX - halfLane - 2.6, z: intHalfW + 2.4 }, yaw: eastYaw, width: 3.0, length: 4.6 },
  );

  // Hàm kiểm tra hình chữ nhật đảo cỏ có hoàn toàn cách xa mọi tuyến đường, bài thi, làn phụ, bãi chờ và hàng rào
  const distPointToRect = (px: number, pz: number, r: RectBox): number => {
    const dx = px < r.minX ? r.minX - px : px > r.maxX ? px - r.maxX : 0;
    const dz = pz < r.minZ ? r.minZ - pz : pz > r.maxZ ? pz - r.maxZ : 0;
    return Math.hypot(dx, dz);
  };

  const boxesOverlap = (a: RectBox, b: RectBox, pad = 0): boolean =>
    a.minX - pad < b.maxX && a.maxX + pad > b.minX && a.minZ - pad < b.maxZ && a.maxZ + pad > b.minZ;

  const isIslandSafe = (box: RectBox): boolean => {
    if (box.maxX - box.minX < 4.5 || box.maxZ - box.minZ < 4.5) return false;
    if (
      box.minX < fenceBounds.minX + 2.2 ||
      box.maxX > fenceBounds.maxX - 2.2 ||
      box.minZ < fenceBounds.minZ + 2.2 ||
      box.maxZ > fenceBounds.maxZ - 2.2
    ) {
      return false;
    }
    if (boxesOverlap(box, waitingLot, 2.2)) return false;
    for (const st of stations) {
      if (boxesOverlap(box, st.bounds, 1.4)) return false;
    }
    for (const pz of parkingZones) {
      const pb = boundsFromPoints(pz.corners, 1.8);
      if (boxesOverlap(box, pb, 0)) return false;
    }
    // Kiểm tra khoảng cách tới tất cả các đoạn đường nhựa chính & làn phụ (lấy mẫu mật độ 2.5 m/điểm)
    const allRoadsToAvoid = [...roadSurfaces, ...auxiliaryRoads];
    for (const road of allRoadsToAvoid) {
      const minClear = road.width * 0.5 + 1.5;
      const pts = road.points;
      for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[i];
        const p1 = pts[i + 1];
        const segLen = Math.hypot(p1.x - p0.x, p1.z - p0.z);
        const steps = Math.max(1, Math.ceil(segLen / 2.5));
        for (let k = 0; k <= steps; k++) {
          const t = k / steps;
          const sx = p0.x + (p1.x - p0.x) * t;
          const sz = p0.z + (p1.z - p0.z) * t;
          if (distPointToRect(sx, sz, box) < minClear) {
            return false;
          }
        }
      }
    }
    return true;
  };

  // Sinh các đảo cỏ nổi có bó vỉa vàng theo đúng cấu trúc ô đất trống của sân sát hạch thực tế
  const rawIslandCandidates: { id: string; bounds: RectBox; r: number }[] = [
    // Ô Tây Nam (giữa trục giữa, Bài 11 và đường Nam)
    {
      id: 'island_sw_inner',
      bounds: {
        minX: waitingLot.maxX + 4.5,
        maxX: -intHalfW - 4.8,
        minZ: b11TurnZ + halfLane + 4.0,
        maxZ: southZ - halfLane - 4.0,
      },
      r: 2.2,
    },
    // Ô Giữa Tây (giữa Bài 10 và đường quay về Bài 11)
    {
      id: 'island_mw_below_b10',
      bounds: {
        minX: westOuterX + halfLane + 4.5,
        maxX: -intHalfW - 5.5,
        minZ: station10.bounds.maxZ + 3.2,
        maxZ: b11TurnZ - halfLane - 3.6,
      },
      r: 2.0,
    },
    // Ô Tây Bắc bên phải Bài 7 (giữa Bài 7, Ngã tư nhánh Bắc và đường vòng trên)
    {
      id: 'island_nw_east_of_b7',
      bounds: {
        minX: station7.bounds.maxX + 3.8,
        maxX: -intHalfW - 5.0,
        minZ: b7TopLoopZ + halfLane + 4.2,
        maxZ: -intHalfW - 4.8,
      },
      r: 2.4,
    },
    // Ô Tây Bắc bên trái Bài 7 (giữa tuyến nối Tây từ Bài 9 và hành lang Bài 7)
    {
      id: 'island_nw_west_of_b7',
      bounds: {
        minX: westOuterX + halfLane + 4.5,
        maxX: station7.bounds.minX - 3.8,
        minZ: northZ + halfLane + 4.5,
        maxZ: -intHalfW - 5.0,
      },
      r: 2.4,
    },
    // Ô Bắc Tây (giữa đường Bài 9 và vòng trên Bài 7)
    {
      id: 'island_north_west',
      bounds: {
        minX: station7.bounds.minX + 2.0,
        maxX: -intHalfW - 5.0,
        minZ: northZ + halfLane + 4.0,
        maxZ: b7TopLoopZ - halfLane - 4.0,
      },
      r: 2.0,
    },
    // Ô Bắc Đông (giữa đường Bài 9 và Bài 6 chữ S)
    {
      id: 'island_north_east',
      bounds: {
        minX: intHalfW + 5.0,
        maxX: b8X - halfLane - 5.0,
        minZ: northZ + halfLane + 4.2,
        maxZ: station6.bounds.minZ - 3.6,
      },
      r: 2.2,
    },
    // Ô Đông Bắc dưới Bài 6 (giữa Ngã tư nhánh Bắc, Bài 6 và nhánh Đông Ngã tư)
    {
      id: 'island_ne_inner',
      bounds: {
        minX: intHalfW + 5.2,
        maxX: station6.bounds.minX - 3.6,
        minZ: station6.bounds.minZ + 2.0,
        maxZ: -intHalfW - 5.2,
      },
      r: 2.0,
    },
    // Ô Đông giữa (giữa đường về từ Bài 6 và Bài 8 Đường sắt)
    {
      id: 'island_east_mid',
      bounds: {
        minX: b6ReturnX + halfLane + 3.8,
        maxX: b8X - halfLane - 3.8,
        minZ: station6.bounds.minZ + 3.0,
        maxZ: -intHalfW - 5.0,
      },
      r: 1.8,
    },
    // Ô Đông Nam phía trên Bài 4 (giữa nhánh Đông Ngã tư, Bài 4 và đường Đông)
    {
      id: 'island_se_above_b4',
      bounds: {
        minX: intHalfW + 6.0,
        maxX: eastOuterX - halfLane - 5.0,
        minZ: intHalfW + 5.2,
        maxZ: station4.bounds.minZ - 3.8,
      },
      r: 2.4,
    },
    // Ô Đông Nam phía dưới Bài 4 (giữa Bài 4 và tuyến Nam Bài 2–Bài 3)
    {
      id: 'island_se_below_b4',
      bounds: {
        minX: station4.bounds.minX + 4.0,
        maxX: eastOuterX - halfLane - 5.0,
        minZ: station4.bounds.maxZ + 3.8,
        maxZ: southZ - halfLane - 4.8,
      },
      r: 2.2,
    },
    // Ô Giữa Nam (giữa trục Ngã tư nhánh Nam, Bài 4 và tuyến Bài 1–Bài 2)
    {
      id: 'island_south_mid',
      bounds: {
        minX: intHalfW + 5.0,
        maxX: station4.bounds.minX - 4.2,
        minZ: intHalfW + 5.5,
        maxZ: southZ - halfLane - 5.5,
      },
      r: 2.0,
    },
    // Dải cỏ ngang giữa khu Bài 10 (ghép ngang đôi) và đường quay về Bài 11 (nửa Đông)
    {
      id: 'island_mw_below_b10_east',
      bounds: {
        minX: station10.bounds.minX + 1.0,
        maxX: -intHalfW - 5.5,
        minZ: station10.bounds.maxZ + 3.0,
        maxZ: b11TurnZ - halfLane - 3.4,
      },
      r: 1.8,
    },
    // Ô cỏ giữa bãi xe chờ và đường ngang rẽ vào Bài 11
    {
      id: 'island_sw_above_lot',
      bounds: {
        minX: waitingLot.minX,
        maxX: waitingLot.maxX,
        minZ: b11TurnZ + halfLane + 3.8,
        maxZ: waitingLot.minZ - 3.2,
      },
      r: 1.8,
    },
    // Dải cỏ ngang phía trên Bài 1–Bài 2–Bài 3 (giữa đường xuất phát và khu Bài 4)
    {
      id: 'island_south_strip_center',
      bounds: {
        minX: intHalfW + 5.2,
        maxX: station4.bounds.maxX - 6.0,
        minZ: station4.bounds.maxZ + 3.6,
        maxZ: southZ - halfLane - 4.4,
      },
      r: 2.0,
    },
    // Ô cỏ giữa trục Ngã tư nhánh Đông và khu đa hạng Bài 4 (phía Tây khu Bài 4)
    {
      id: 'island_se_mid_west',
      bounds: {
        minX: intHalfW + 5.5,
        maxX: station4.bounds.minX - 3.6,
        minZ: intHalfW + 5.2,
        maxZ: station4.bounds.minZ + 2.0,
      },
      r: 1.8,
    },
    // Ô cỏ phía Tây Bài 10 (trong góc vòng từ Bài 9 xuống Bài 10)
    {
      id: 'island_west_mid_strip',
      bounds: {
        minX: westOuterX + halfLane + 4.2,
        maxX: station7.bounds.minX - 4.2,
        minZ: -intHalfW - 14.0,
        maxZ: -intHalfW - 5.0,
      },
      r: 1.8,
    },
    // Ô cỏ Đông Nam sát tuyến Bài 3 lên góc 90 độ
    {
      id: 'island_se_corner_inner',
      bounds: {
        minX: station4.bounds.maxX + 3.8,
        maxX: eastOuterX - halfLane - 4.6,
        minZ: station4.bounds.maxZ + 3.4,
        maxZ: southZ - halfLane - 4.6,
      },
      r: 1.8,
    },
  ];

  // Bổ sung thêm các ứng viên đảo cỏ an toàn đảm bảo luôn >= 6 đảo cỏ đẹp trên cả 6 hạng xe
  rawIslandCandidates.push(
    {
      id: 'island_north_strip_center',
      bounds: {
        minX: b6Origin.x + 2,
        maxX: b8X - halfLane - 6,
        minZ: northZ + halfLane + 4.0,
        maxZ: b6TopFeedZ - halfLane - 4.0,
      },
      r: 2.0,
    },
    {
      id: 'island_nw_far_west',
      bounds: {
        minX: westOuterX + halfLane + 4.0,
        maxX: b7WestApproachX - halfLane - 4.0,
        minZ: northZ + halfLane + 4.5,
        maxZ: -intHalfW - 5.5,
      },
      r: 2.0,
    },
    {
      id: 'island_b7_lower_pocket',
      bounds: {
        minX: b7WestApproachX + halfLane + 3.5,
        maxX: b7LaneX - b7HalfEd - 3.8,
        minZ: b7TopLoopZ + halfLane + 4.0,
        maxZ: -intHalfW - 5.0,
      },
      r: 1.8,
    },
    {
      id: 'island_b7_mid_green',
      bounds: {
        minX: b7LaneX + b7HalfEd + 4.0,
        maxX: b7CX - Ed * 0.6 - 3.6,
        minZ: b7ExitLoopZ + halfLane + 3.6,
        maxZ: -intHalfW - 4.5,
      },
      r: 1.8,
    },
    {
      id: 'island_se_bottom_wide',
      bounds: {
        minX: intHalfW + 5.5,
        maxX: eastOuterX - seHalfW - 5.0,
        minZ: station4.bounds.maxZ + 3.4,
        maxZ: southZ - halfLane - 4.4,
      },
      r: 2.0,
    },
    {
      id: 'island_se_west_of_b4',
      bounds: {
        minX: intHalfW + 5.5,
        maxX: station4.bounds.minX - 4.0,
        minZ: intHalfW + 5.5,
        maxZ: southZ - halfLane - 5.5,
      },
      r: 2.0,
    },
    // Khối cỏ xanh lớn khu Đông Nam (phía dưới nhánh Đông Ngã tư, phía trên hàng đinh chữ Z Bài 4 — đúng sơ đồ mẫu)
    {
      id: 'island_se_central_block',
      bounds: {
        minX: intHalfW + 4.8,
        maxX: Math.min(eastOuterX - halfLane - 12.0, station4.bounds.maxX + 8.0),
        minZ: intHalfW + 4.2,
        maxZ: station4.bounds.minZ - 9.0,
      },
      r: 2.4,
    },
    // Dải cỏ ngang ngay phía dưới ô Bài 10 Ghép xe ngang (đúng ô xanh mang nhãn "10. Ghép xe ngang")
    {
      id: 'island_b10_label_strip',
      bounds: {
        minX: westOuterX + halfLane + 3.5,
        maxX: -intHalfW - 4.8,
        minZ: station10.bounds.maxZ + 2.2,
        maxZ: b11TurnZ - halfLane - 2.4,
      },
      r: 1.8,
    },
    // Dải cỏ dài phía trên khu Bài 7 (giữa đường Bài 9 và khu đỗ xe dọc B-D-C)
    {
      id: 'island_nw_top_strip',
      bounds: {
        minX: station7.bounds.minX - 10.0,
        maxX: -intHalfW - 4.5,
        minZ: northZ + halfLane + 3.0,
        maxZ: northZ + halfLane + 10.5,
      },
      r: 1.8,
    },
    // Dải cỏ trên khu vực Xuất phát & Dừng người đi bộ (đúng ô xanh mang nhãn "1. Xuất phát / 2. Dừng vạch đi bộ")
    {
      id: 'island_south_label_west',
      bounds: {
        minX: station1.bounds.minX - 12.0,
        maxX: station1.bounds.maxX - 8.0,
        minZ: southZ - halfLane - 11.0,
        maxZ: southZ - halfLane - 3.6,
      },
      r: 1.8,
    },
    {
      id: 'island_south_label_east',
      bounds: {
        minX: station4.bounds.maxX + 4.0,
        maxX: eastOuterX - halfLane - 10.0,
        minZ: station4.bounds.maxZ - 7.0,
        maxZ: southZ - halfLane - 10.0,
      },
      r: 1.8,
    },
    // Ô cỏ xanh phía Tây Bài 6 Chữ S (ngay cạnh Ngã tư nhánh Bắc)
    {
      id: 'island_ne_west_pocket',
      bounds: {
        minX: intHalfW + 4.0,
        maxX: intHalfW + 14.0,
        minZ: -intHalfW - 18.0,
        maxZ: -intHalfW - 10.0,
      },
      r: 1.8,
    },
    // Khối cỏ xanh trung tâm khu Đông Nam (phía dưới nhánh Đông Ngã tư, phía trên Bài 4)
    {
      id: 'island_se_green_west',
      bounds: {
        minX: intHalfW + 5.0,
        maxX: station4.bounds.minX + 18.0,
        minZ: intHalfW + 4.5,
        maxZ: station4.bounds.minZ - 12.0,
      },
      r: 2.2,
    },
    // Dải cỏ ngang ngay phía trên Bài 2 Người đi bộ
    {
      id: 'island_south_pedestrian_strip',
      bounds: {
        minX: station2.bounds.minX + 14.0,
        maxX: station3.bounds.minX + 9.0,
        minZ: southZ - halfLane - 10.5,
        maxZ: southZ - halfLane - 3.5,
      },
      r: 1.8,
    },
    // Ô cỏ phía Tây Bài 8 Đường sắt (đúng khối cỏ mang nhãn "8. Xe lửa")
    {
      id: 'island_ne_b8_pocket',
      bounds: {
        minX: b8X - halfLane - 18.0,
        maxX: b8X - halfLane - 7.5,
        minZ: northZ + halfLane + 18.0,
        maxZ: northZ + halfLane + 26.5,
      },
      r: 1.8,
    },
  );

  const grassIslands: GrassIslandSpec[] = [];
  for (const cand of rawIslandCandidates) {
    if (
      isIslandSafe(cand.bounds) &&
      !grassIslands.some((g) => boxesOverlap(cand.bounds, g.bounds, 1.5))
    ) {
      grassIslands.push({ id: cand.id, bounds: cand.bounds, cornerRadius: cand.r });
    }
  }

  // =========================================================================
  // BÓ VỈA TỰ ĐỘNG: dựng liền mạch theo MỌI mép mặt đường (không còn chỗ thiếu lề, góc bo khớp đường)
  // Thay thế toàn bộ bó vỉa vẽ tay; đảo cỏ cũng sinh từ các lỗ kín giữa mạng đường (như sơ đồ sân thật)
  // =========================================================================
  // Vá khe hở dọc mép Đông (giữa nhánh Đông ngã tư và trục Đông vào Bài 4) để mạng đường kín
  roadSurfaces.push({
    id: 'road_east_link',
    width: seCornerRoadW,
    points: [{ x: eastOuterX, z: -2 }, { x: eastOuterX, z: eastFeederTopZ + 4 }],
  });
  // Dải mặt đường dưới cầu dốc Bài 3 (cầu dốc dựng mô hình riêng phía trên)
  roadSurfaces.push({
    id: 'road_ramp_base',
    width: rampSpec.roadWidth,
    points: [
      { x: rampSpec.startCenter.x, z: rampSpec.startCenter.z },
      {
        x: rampSpec.startCenter.x + rampSpec.forward.x * (rampSpec.upLength + rampSpec.crestLength + rampSpec.downLength),
        z: rampSpec.startCenter.z + rampSpec.forward.z * (rampSpec.upLength + rampSpec.crestLength + rampSpec.downLength),
      },
    ],
  });
  // Vá khe hở dọc mép Tây (giữa Bài 10 và đoạn rẽ xuống Bài 11) để mạng đường kín như sơ đồ thật
  roadSurfaces.push({
    id: 'road_west_link',
    width: laneW + 0.8,
    points: [{ x: westOuterX, z: laneOff - 2 }, { x: westOuterX, z: b11TurnZ + 6 }],
  });
  const wallW = 0.6; // tường vỉa dày
  const wallH = 0.22; // giảm 60% so với 0,55
  const wallCenterOffset = limitW * 0.5 + curbGap + wallW * 0.5 + 0.25; // chừa thêm 25 cm lề cho xe lớn quét góc
  const rampDirF = rampSpec.forward;
  const rampDirL = { x: rampSpec.forward.z, z: -rampSpec.forward.x };
  const rampTotalLen = rampSpec.upLength + rampSpec.crestLength + rampSpec.downLength;
  const rampHalfWide = rampSpec.roadWidth * 0.5 + wallCenterOffset + wallW;
  const genRes = generateCurbContours(
    [
      ...[...roadSurfaces, ...auxiliaryRoads].map((r) => ({ points: r.points, halfWidth: r.width * 0.5 })),
      // Bãi xe chờ: mảng nền riêng có bó vỉa bao quanh
      {
        points: [
          { x: waitingLot.minX + 0.4, z: (waitingLot.minZ + waitingLot.maxZ) * 0.5 },
          { x: waitingLot.maxX - 0.4, z: (waitingLot.minZ + waitingLot.maxZ) * 0.5 },
        ],
        halfWidth: (waitingLot.maxZ - waitingLot.minZ) * 0.5 - wallCenterOffset,
      },
    ],
    {
      bounds: worldBounds,
      offset: wallCenterOffset,
      cornerRadius: 1.9,
      minHoleArea: 16,
      exclude: (p: Vec2): boolean => {
        const dx = p.x - rampSpec.startCenter.x;
        const dz = p.z - rampSpec.startCenter.z;
        const u = dx * rampDirF.x + dz * rampDirF.z;
        const v = dx * rampDirL.x + dz * rampDirL.z;
        return u > -0.2 && u < rampTotalLen + 0.2 && Math.abs(v) < rampHalfWide;
      },
    },
  );
  curbLines.length = 0;
  auxiliaryCurbs.length = 0;
  genRes.curbs.forEach((c, idx) => {
    curbLines.push({ id: `curb_auto_${idx}`, stationId: 'connector', height: wallH, width: wallW, points: c.points });
  });
  const grassPolygons = genRes.islands;

  const ground = new CourseGround(rampSpec, fenceBounds);

  return {
    cls,
    stations,
    roadSurfaces,
    limitLines,
    curbLines,
    stopLines,
    stopGuides,
    crosswalks,
    wheelTrackZone,
    parkingZones,
    railCrossing,
    ramp: rampSpec,
    intersection,
    signs,
    roadTexts,
    roadArrows,
    hazardZones,
    grassIslands: [],
    grassPolygons,
    concretePads,
    auxiliaryRoads,
    auxiliaryCurbs,
    auxiliaryMarkings,
    dashedLines,
    hatchedZones,
    waitingLot,
    fenceBounds,
    guideLights,
    referenceLoop,
    worldBounds,
    ground,
  };
}
