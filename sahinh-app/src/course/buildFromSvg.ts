import luatData from '../../../sahinh/du-lieu/luat-sahinh.json';
import type { GroundSampler, LicenseClass } from '../core/types';
import { getVehicleSpec } from '../vehicle/specs';
import { buildCourse, CourseGround } from './builder';
import {
  loadSvgMap,
  svgRoadSurfaces,
  type SvgMapLayout,
  type SvgRoad,
} from './svgMap';
import { DEFAULT_TRAFFIC_LIGHT_CYCLE } from './trafficLight';
import type {
  BuildSvgCourseOptions,
  ConcretePadSpec,
  CourseLayout,
  CourseRampSpec,
  CreateCourseOptions,
  CrosswalkSpec,
  CurbLine,
  GateLine,
  HatchedZoneSpec,
  HazardZoneSpec,
  IntersectionAxis,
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
  TrafficLightPoleSpec,
  Vec2,
  WheelTrackZoneSpec,
} from './types';

/**
 * Dựng hoàn chỉnh `CourseLayout` cho sân sát hạch 3D từ sơ đồ chuẩn SVG
 * (`sahinh/thiet-ke-map/so-do-11-bai.svg` và bản xuất mét `map-world.json`).
 *
 * Nguyên tắc ưu tiên khi có sai khác:
 *   Văn bản QCVN 15:2026/BCA > `sahinh/du-lieu/luat-sahinh.json` > sơ đồ SVG.
 *
 * Các giả định / mục có sai khác đều được mở thành tùy chọn trong `BuildSvgCourseOptions`:
 * 1. `rampMode` (mặc định `'qcvn'`): cầu dốc Bài 3 dùng chiều dài chuẩn 15 m / 10 m / 15 m (độ dốc 10%,
 *    vạch dừng cách chân dốc >= 6 m) thay vì kích thước rút gọn 10,8 m / 9,6 m / 12,4 m của hình SVG.
 * 2. `railGaugeMode` (mặc định `'qcvn'`): khổ đường sắt 1,435 m thay vì 1,2 m trong SVG; vạch dừng luôn
 *    cách ray ngoài cùng tối thiểu 5,0 m theo QCVN.
 * 3. `activeLane` / `ghepDocBay` / `ghepNgangBay`: chọn làn/ô đỗ hoạt động theo hạng xe (có thể ghi đè).
 * 4. Bài 11 (`ket_thuc`): trên sơ đồ SVG khối cỏ Bài 11 nối liền dải cỏ Bài 3 (`z = 35,67..42,4`), nên
 *    vạch kết thúc được bố trí ngay trên hành lang rộng Bắc–Nam giữa Bài 11 và Bài 4 (`x = -9,4`, rộng > 8 m)
 *    để xe rời ngã tư lượt 4 (rẽ phải) chạy thẳng qua vạch kết thúc mà không va chạm cỏ và không chồng lên Bài 1.
 * 5. Năm vị trí tình huống nguy hiểm (`hazardZones`) đặt trên các đoạn đường nối nằm hoàn toàn ngoài khung 11 bài.
 */

const chungRule = luatData.hinh_hoc.chung;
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

const SVG_STATION_ORDER: readonly StationId[] = [
  'xuat_phat',
  'nguoi_di_bo',
  'doc',
  'vet_banh_vuong_goc',
  'nga_tu',
  'quanh_co',
  'ghep_doc',
  'duong_sat',
  'doi_so',
  'ghep_ngang',
  'ket_thuc',
];

function forwardOf(yaw: number): Vec2 {
  return { x: Math.sin(yaw), z: Math.cos(yaw) };
}

function leftOf(yaw: number): Vec2 {
  return { x: Math.cos(yaw), z: -Math.sin(yaw) };
}

function rightOf(yaw: number): Vec2 {
  return { x: -Math.cos(yaw), z: Math.sin(yaw) };
}

function shiftAlong(p: Vec2, yaw: number, forwardDist: number, leftDist = 0): Vec2 {
  const f = forwardOf(yaw);
  const l = leftOf(yaw);
  return {
    x: p.x + f.x * forwardDist + l.x * leftDist,
    z: p.z + f.z * forwardDist + l.z * leftDist,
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
    lineWidth: chungRule.de_xuat_vach_dung_rong_m,
    forward: forwardOf(yaw),
  };
}

/**
 * Sinh vạch vàng canh 2 bánh xe sau + cọc tiêu bên lề trước vạch dừng trắng.
 * Với Bài 2, Bài 3, Bài 8: guideBackOffset = -(wheelbase + frontOverhang + lineWidth/2 + 0,25)
 * để khi 2 bánh sau cán đúng lên vạch vàng thì mũi xe dừng chuẩn giữa vùng đạt (0..50 cm trước vạch trắng).
 */
function makeStopGuide(
  id: string,
  stationId: StopGuideSpec['stationId'],
  stopLine: StopLine,
  fence: RectBox,
  poleSide: 'right' | 'left' = 'right',
  guideBackOffset = -0.26,
): StopGuideSpec {
  const center = shiftAlong(stopLine.center, stopLine.yaw, guideBackOffset);
  const shoulderLineCenter = shiftAlong(stopLine.center, stopLine.yaw, guideBackOffset * 0.65);
  const lateralOffset = stopLine.roadWidth * 0.5 + 0.48;
  const sideDir = poleSide === 'right' ? rightOf(stopLine.yaw) : leftOf(stopLine.yaw);
  const rawPole = {
    x: center.x + sideDir.x * lateralOffset,
    z: center.z + sideDir.z * lateralOffset,
  };
  // Giữ cọc tiêu gọn trong hàng rào sân
  const polePosition: Vec2 = {
    x: Math.max(fence.minX + 0.35, Math.min(fence.maxX - 0.35, rawPole.x)),
    z: Math.max(fence.minZ + 0.35, Math.min(fence.maxZ - 0.35, rawPole.z)),
  };
  return {
    id,
    stationId,
    center,
    shoulderLineCenter,
    polePosition,
    yaw: stopLine.yaw,
    roadWidth: stopLine.roadWidth,
  };
}

/**
 * Sinh 4 góc hình chữ nhật theo chiều ngược kim đồng hồ (diện tích có dấu dương trên mặt phẳng XZ),
 * phục vụ chuẩn `ParkingZoneSpec.corners`.
 */
function makeCcwRectCorners(
  center: Vec2,
  yaw: number,
  length: number,
  width: number,
): [Vec2, Vec2, Vec2, Vec2] {
  const f = forwardOf(yaw);
  const l = leftOf(yaw);
  const hl = length * 0.5;
  const hw = width * 0.5;

  const br: Vec2 = { x: center.x - f.x * hl - l.x * hw, z: center.z - f.z * hl - l.z * hw };
  const bl: Vec2 = { x: center.x - f.x * hl + l.x * hw, z: center.z - f.z * hl + l.z * hw };
  const fl: Vec2 = { x: center.x + f.x * hl + l.x * hw, z: center.z + f.z * hl + l.z * hw };
  const fr: Vec2 = { x: center.x + f.x * hl - l.x * hw, z: center.z + f.z * hl - l.z * hw };

  // Kiểm tra diện tích có dấu (shoelace); nếu âm thì đảo thứ tự để luôn ngược chiều kim đồng hồ
  const poly: [Vec2, Vec2, Vec2, Vec2] = [br, bl, fl, fr];
  let area2 = 0;
  for (let i = 0; i < 4; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % 4];
    area2 += a.x * b.z - b.x * a.z;
  }
  return area2 >= 0 ? poly : [br, fr, fl, bl];
}

/** Dịch song song một polyline theo phương pháp tuyến trái (+offset) hoặc phải (-offset) */
function offsetPolyline(pts: Vec2[], offset: number): Vec2[] {
  if (pts.length < 2) return pts.map((p) => ({ ...p }));
  const out: Vec2[] = [];
  for (let i = 0; i < pts.length; i++) {
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(pts.length - 1, i + 1)];
    const dx = next.x - prev.x;
    const dz = next.z - prev.z;
    const len = Math.hypot(dx, dz) || 1;
    // Pháp tuyến trái với vector tiến (dx, dz): (dz/len, -dx/len)
    const lx = dz / len;
    const lz = -dx / len;
    out.push({
      x: pts[i].x + lx * offset,
      z: pts[i].z + lz * offset,
    });
  }
  return out;
}

/** Tạo quỹ đạo cong mượt bậc 2 (Bezier) giữa 2 tư thế vào/ra ở ngã tư */
function buildTurnCurve(entry: Vec2, corner: Vec2, exit: Vec2, steps = 12): Vec2[] {
  const out: Vec2[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    out.push({
      x: u * u * entry.x + 2 * u * t * corner.x + t * t * exit.x,
      z: u * u * entry.z + 2 * u * t * corner.z + t * t * exit.z,
    });
  }
  return out;
}

function pointInPolygon(p: Vec2, ring: Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i].x;
    const zi = ring[i].z;
    const xj = ring[j].x;
    const zj = ring[j].z;
    const intersect =
      zi > p.z !== zj > p.z && p.x < ((xj - xi) * (p.z - zi)) / (zj - zi || 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function mapClassToDefaultLane(cls: LicenseClass): 'B' | 'C' | 'D' | 'E' {
  switch (cls) {
    case 'B':
      return 'B';
    case 'C1':
    case 'C':
      return 'C';
    case 'D1':
    case 'D2':
      return 'D';
    case 'D':
      return 'E';
  }
}

function pickSRoadForClass(map: SvgMapLayout, cls: LicenseClass): SvgRoad {
  const targetId =
    cls === 'B' || cls === 'C1'
      ? 's_duoi_trai'
      : cls === 'C'
        ? 's_tren_trai'
        : cls === 'D1' || cls === 'D2'
          ? 's_duoi_phai'
          : 's_tren_phai';
  return map.sRoads.find((r) => r.id === targetId) ?? map.sRoads[0];
}

function computePoseYaw(from: Vec2, to: Vec2): number {
  return Math.atan2(to.x - from.x, to.z - from.z);
}

interface NamedPolygon {
  id: string;
  outer: Vec2[];
  holes: Vec2[][];
}

function distToSegmentWithClosest(p: Vec2, a: Vec2, b: Vec2): { d: number; closest: Vec2 } {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const l2 = dx * dx + dz * dz;
  if (l2 < 1e-9) {
    return { d: Math.hypot(p.x - a.x, p.z - a.z), closest: { x: a.x, z: a.z } };
  }
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / l2));
  const cx = a.x + t * dx;
  const cz = a.z + t * dz;
  return { d: Math.hypot(p.x - cx, p.z - cz), closest: { x: cx, z: cz } };
}

function nearestPointOnRing(p: Vec2, ring: Vec2[]): { d: number; closest: Vec2 } {
  let best = { d: Infinity, closest: { x: p.x, z: p.z } };
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    const r = distToSegmentWithClosest(p, a, b);
    if (r.d < best.d) best = r;
  }
  return best;
}

function smoothBell(val: number, lo: number, hi: number, ramp: number): number {
  if (val <= lo || val >= hi) return 0;
  let w = 1;
  if (val < lo + ramp) {
    const t = (val - lo) / Math.max(ramp, 1e-4);
    w *= 0.5 - 0.5 * Math.cos(Math.PI * t);
  }
  if (val > hi - ramp) {
    const t = (hi - val) / Math.max(ramp, 1e-4);
    w *= 0.5 - 0.5 * Math.cos(Math.PI * t);
  }
  return w;
}

/**
 * Loại bỏ các đoạn ngắn vụn (gây gập bó vỉa) và làm mượt các răng cưa lồi lõm do tự động trace ảnh mẫu
 * ở các mảng cỏ Bài 6 (`zone6_co1..5`) bằng thuật toán Taubin không co ngót diện tích.
 * Giữ nguyên tuyệt đối các cạnh thẳng dài và các góc vuông cấu trúc của sân.
 */
function regularizePolygonRing(
  rawRing: Vec2[],
  isZone6: boolean,
  minSegLen: number,
  taubinPasses: number,
): Vec2[] {
  if (rawRing.length < 4) return rawRing.map((p) => ({ ...p }));

  // Bước 1: Gộp các điểm quá sát nhau (< minSegLen) khi không phải góc cấu trúc gắt
  let ring: Vec2[] = rawRing.map((p) => ({ ...p }));
  for (let pass = 0; pass < 2; pass++) {
    const cleaned: Vec2[] = [];
    for (let i = 0; i < ring.length; i++) {
      const p = ring[i];
      if (cleaned.length === 0) {
        cleaned.push(p);
        continue;
      }
      const prev = cleaned[cleaned.length - 1];
      const next = ring[(i + 1) % ring.length];
      const dPrev = Math.hypot(p.x - prev.x, p.z - prev.z);
      const dNext = Math.hypot(next.x - p.x, next.z - p.z);
      if (dPrev < minSegLen && dNext > 0.01) {
        // Kiểm tra góc rẽ: chỉ giữ nếu là góc vuông gắt (> 55°) của kết cấu ô đỗ/bài 4
        const dot =
          ((p.x - prev.x) * (next.x - p.x) + (p.z - prev.z) * (next.z - p.z)) /
          Math.max(dPrev * dNext, 1e-6);
        if (!isZone6 && dot < 0.55) {
          cleaned.push(p);
        } else {
          // Thay điểm cũ bằng trung điểm nhẹ để giữ tròn đều không tạo bậc thang
          cleaned[cleaned.length - 1] = {
            x: (prev.x + p.x) * 0.5,
            z: (prev.z + p.z) * 0.5,
          };
        }
      } else {
        cleaned.push(p);
      }
    }
    if (cleaned.length >= 4) {
      const first = cleaned[0];
      const last = cleaned[cleaned.length - 1];
      if (Math.hypot(first.x - last.x, first.z - last.z) < minSegLen) {
        cleaned.pop();
      }
      ring = cleaned;
    }
  }

  // Bước 2: Làm mượt Taubin (λ dương, μ âm) chỉ trên các đoạn cong mềm (không đụng tường thẳng dài > 5,5 m)
  if (taubinPasses > 0) {
    const applyStep = (pts: Vec2[], factor: number): Vec2[] => {
      const n = pts.length;
      const out: Vec2[] = new Array(n);
      for (let i = 0; i < n; i++) {
        const a = pts[(i - 1 + n) % n];
        const b = pts[i];
        const c = pts[(i + 1) % n];
        const d1 = Math.hypot(b.x - a.x, b.z - a.z);
        const d2 = Math.hypot(c.x - b.x, c.z - b.z);
        // Giữ nguyên đỉnh nằm trên cạnh thẳng dài hoặc cạnh thẳng dọc/ngang theo trục tọa độ (như bờ lề Bài 8)
        const onVerticalEdge = Math.abs(a.x - b.x) < 0.08 && Math.abs(c.x - b.x) < 0.08;
        const onHorizontalEdge = Math.abs(a.z - b.z) < 0.08 && Math.abs(c.z - b.z) < 0.08;
        if (d1 > 5.5 || d2 > 5.5 || onVerticalEdge || onHorizontalEdge) {
          out[i] = { ...b };
          continue;
        }
        const avgX = (a.x + c.x) * 0.5;
        const avgZ = (a.z + c.z) * 0.5;
        out[i] = {
          x: b.x + (avgX - b.x) * factor,
          z: b.z + (avgZ - b.z) * factor,
        };
      }
      return out;
    };

    for (let k = 0; k < taubinPasses; k++) {
      ring = applyStep(ring, 0.48);
      ring = applyStep(ring, -0.45);
    }
  }

  return ring;
}

/**
 * Chuẩn hóa toàn bộ đa giác cỏ SVG:
 * - Mở nhẹ đoạn thắt cổ chai `s_duoi_trai` (giữa `zone6_co2` và `zone6_co3`) để 4 đường chữ S đều rộng >= 3,5 m.
 * - Làm mượt toàn bộ viền lượn sóng của `zone6_co1..5` (xóa hoàn toàn hiện tượng mặt lề lồi lõm bất thường).
 * - Lọc đoạn ngắn vụn trên các đa giác cỏ khác để bó vỉa 3D không bị gập góc.
 */
function buildSmoothedGrassPolygons(map: SvgMapLayout): NamedPolygon[] {
  return map.grassPolygons.map((g) => {
    const isZone6 = g.id.startsWith('zone6_');
    let outer = g.outer.map((p) => ({ ...p }));

    // Mở nhẹ đoạn hẹp s_duoi_trai (giữa zone6_co2 và zone6_co3) để đạt chuẩn rộng >= 3,9 m thông thoáng cả 2 mép bó vỉa
    if (g.id === 'zone6_co2') {
      outer = outer.map((p) => {
        let x = p.x;
        let z = p.z;
        if (x >= -3.8 && x <= 10.2 && z >= -23.0 && z <= -17.0) {
          const w = smoothBell(x, -3.8, 10.2, 1.5);
          z -= 0.82 * w;
        }
        // Mở nhẹ vai cong thoát xuống hành lang hl_359 (x=7..10,6, z=-21,8..-13,8) để bánh trước trái không chạm vỉa
        if (p.x >= 6.8 && p.x <= 10.6 && p.z >= -21.8 && p.z <= -13.8) {
          const wz = smoothBell(p.z, -21.8, -13.8, 1.8);
          x += 1.8 * wz;
        }
        return { x, z };
      });
    } else if (g.id === 'zone6_co3') {
      outer = outer.map((p) => {
        if (p.x >= -4.8 && p.x <= 7.2 && p.z >= -20.4 && p.z <= -15.2) {
          const w = smoothBell(p.x, -4.8, 7.2, 1.6);
          return { x: p.x, z: p.z + 0.68 * w };
        }
        return p;
      });
    } else if (g.id === 'zone6_co5') {
      // Làm thẳng hoàn toàn cạnh Đông đảo cỏ Bài 8 (xóa vết lồi ra x=58,36 gây cong lề tại đường sắt)
      outer = outer.map((p) => {
        if (p.x >= 57.1 && p.z >= -37.6 && p.z <= -12.8) {
          return { x: 57.5, z: p.z };
        }
        return p;
      });
    } else if (g.id === 'zone4_co1') {
      // Cắt phẳng phần đuôi Đông của zone4_co1 về đúng x = 54,667 cho thẳng hàng với toàn bộ cửa vào Bài 4
      outer = outer.map((p) => {
        if (p.x > 53.0) {
          return { x: Number((p.x - 1.333).toFixed(3)), z: p.z };
        }
        return p;
      });
    } else if (g.id === 'zone4_co4') {
      // Nới tường Đông hành lang chữ Z Bài 4 (x=36,67 -> 35,32) để đủ bề rộng thông thủy chuẩn Bv = 3,81 m giữa hai bó vỉa
      outer = outer.map((p) => {
        if (p.x >= 36.0 && p.x <= 36.8 && p.z >= 25.5 && p.z <= 32.8) {
          return { x: p.x - 1.35, z: p.z };
        }
        return p;
      });
    } else if (g.id === 'zone4_co5') {
      // 1) Xóa đoạn lồi góc 90° sau Bài 3 (x=57,667 -> 54,667) để thẳng hàng tuyệt đối với các cửa vào Bài 4
      // 2) Nới hành lang thoát hướng Tây Bài 4 (z=35,67 -> 37,65) để xe quay phải không chạm vỉa
      outer = outer.map((p) => {
        let x = p.x;
        let z = p.z;
        if (x > 51.67) {
          x = Number((x - 3.0).toFixed(3));
        }
        if (x >= -14.0 && x <= 40.5 && Math.abs(z - 35.667) < 0.08) {
          z = 37.65;
        }
        return { x, z };
      });
    } else if (g.id === 'zone7_co1') {
      // Mở rộng chuồng ghép dọc đầu tiên Hạng B phía Tây (zone7_pad1/2) đủ chuẩn QCVN (Ld=5,43 m, Rd=2,33 m, Ed=5,32 m)
      // đồng thời giữ chuồng phía Đông (zone7_pad5/6) cho Hạng C
      outer = outer.map((p) => {
        let x = p.x;
        let z = p.z;
        // Nới nhẹ tường Tây hành lang chuồng B (-53,33 -> -53,60) để mở góc 45° rộng thoáng
        if (x <= -53.2 && x >= -53.5 && z >= -38.4 && z <= -22.8) {
          x = -53.6;
        }
        // Kéo dài đáy Nam hành lang chuồng B (-22,4..-23,7 -> -18,0..-19,3) để mũi xe có dư khoảng lùi 45°
        if (p.x >= -53.5 && p.x <= -47.5 && p.z >= -23.7 && p.z <= -22.2) {
          z = Number((p.z + 4.4).toFixed(3));
        }
        // Nới hốc chuồng Hạng B (x=-47,47..-43,67, z=-29,13..-27,33) -> sâu -41,25 và rộng [-29,95..-26,55]
        if (p.x >= -47.6 && p.x <= -43.5 && p.z >= -29.2 && p.z <= -27.2) {
          if (Math.abs(p.x + 43.667) < 0.08) x = -41.25;
          if (Math.abs(p.z + 29.133) < 0.08) z = -29.95;
          if (Math.abs(p.z + 27.333) < 0.08) z = -26.55;
        }
        // Giữ nới 2 cạnh Bắc/Nam hốc chuồng ghép dọc phía Đông (Hạng C)
        if (p.x >= -20.8 && p.x <= -14.2) {
          if (Math.abs(p.z + 28.2) < 0.08) z = -29.65;
          if (Math.abs(p.z + 25.667) < 0.08) z = -24.85;
        }
        return { x, z };
      });
    } else if (g.id === 'zone10_co1') {
      // Lùi tường đáy hốc ghép ngang (z=-4,5 -> -4,05) để bó vỉa rộng 0,34 m nằm gọn ngoài vạch đáy Rg = 2,16 m
      outer = outer.map((p) => {
        if (p.x >= -52.0 && p.x <= -21.0 && Math.abs(p.z + 4.5) < 0.08) {
          return { x: p.x, z: -4.05 };
        }
        return p;
      });
    }

    const smoothed = regularizePolygonRing(
      outer,
      isZone6,
      isZone6 ? 0.55 : 0.25,
      isZone6 ? 4 : 0,
    );

    return {
      id: g.id,
      outer: smoothed,
      holes: (g.holes ?? []).map((h) => h.map((p) => ({ ...p }))),
    };
  });
}

interface SCurveCorridorConfig {
  id: string;
  northGrassId: string;
  southGrassId: string;
  entryX: number;
  entryStartZ: number;
  exitX: number;
  exitEndZ: number;
  trimMinX: number;
  trimMaxX: number;
}

const S_CURVE_CONFIGS: readonly SCurveCorridorConfig[] = [
  {
    id: 's_duoi_trai',
    northGrassId: 'zone6_co2',
    southGrassId: 'zone6_co3',
    entryX: -4.2,
    entryStartZ: -31.5,
    exitX: 7.7,
    exitEndZ: -13.4,
    trimMinX: -3.2,
    trimMaxX: 4.8,
  },
  {
    id: 's_tren_trai',
    northGrassId: 'zone6_co4',
    southGrassId: 'zone6_co2',
    entryX: 0.5,
    entryStartZ: -37.2,
    exitX: 18.2,
    exitEndZ: -11.6,
    trimMinX: 1.4,
    trimMaxX: 17.2,
  },
  {
    id: 's_duoi_phai',
    northGrassId: 'zone6_co1',
    southGrassId: 'zone6_co4',
    entryX: 24.4,
    entryStartZ: -35.0,
    exitX: 43.8,
    exitEndZ: -11.6,
    trimMinX: 25.4,
    trimMaxX: 42.6,
  },
  {
    id: 's_tren_phai',
    northGrassId: 'zone6_co5',
    southGrassId: 'zone6_co1',
    entryX: 28.8,
    entryStartZ: -37.2,
    exitX: 55.2,
    exitEndZ: -11.6,
    trimMinX: 29.8,
    trimMaxX: 54.0,
  },
];

interface CleanSCurveResult {
  id: string;
  medialPoints: Vec2[];
  halfWidths: number[];
  drivePath: Vec2[];
  concreteOuter: Vec2[];
  limitLeft: Vec2[];
  limitRight: Vec2[];
  minClearWidth: number;
  entryPose: Pose2D;
  spawnPose: Pose2D;
  exitPose: Pose2D;
}

/**
 * Tính lại tim chuẩn cách đều 2 đảo cỏ (medial axis) cho từng đoạn chữ S Bài 6,
 * sinh dải bê tông chữ S sạch (mép giấu gọn dưới bó vỉa cỏ, không bị bướu xám lồi vào hành lang),
 * vạch giới hạn trắng luôn nằm gọn trong lòng đường và đường chạy mẫu nối mượt từ hành lang dọc vào chữ S.
 */
function buildCleanSCurve(
  sr: SvgRoad,
  cfg: SCurveCorridorConfig,
  grassById: Map<string, Vec2[]>,
  maxHalfLim: number,
): CleanSCurveResult {
  const northRing = grassById.get(cfg.northGrassId) ?? [];
  const southRing = grassById.get(cfg.southGrassId) ?? [];

  // 1. Lọc phần tim chữ S nằm gọn giữa hai hành lang dọc và ngoài đảo cỏ
  let pts: Vec2[] = sr.points
    .filter(
      (p) =>
        p.x >= cfg.trimMinX &&
        p.x <= cfg.trimMaxX &&
        !pointInPolygon(p, northRing) &&
        !pointInPolygon(p, southRing),
    )
    .map((p) => ({ ...p }));

  if (pts.length < 4) {
    pts = sr.points.slice(Math.floor(sr.points.length * 0.15), Math.ceil(sr.points.length * 0.85));
  }

  // 2. Căn đều giữa 2 mép cỏ Bắc/Nam + làm mượt nhẹ 4 vòng
  for (let iter = 0; iter < 4; iter++) {
    const centered = pts.map((p) => {
      const nHit = nearestPointOnRing(p, northRing);
      const sHit = nearestPointOnRing(p, southRing);
      const mx = (nHit.closest.x + sHit.closest.x) * 0.5;
      const mz = (nHit.closest.z + sHit.closest.z) * 0.5;
      return {
        x: p.x + (mx - p.x) * 0.65,
        z: p.z + (mz - p.z) * 0.65,
      };
    });
    const smoothed = centered.map((p, i) => {
      if (i === 0 || i === centered.length - 1) return p;
      const prev = centered[i - 1];
      const next = centered[i + 1];
      return {
        x: p.x * 0.5 + (prev.x + next.x) * 0.25,
        z: p.z * 0.5 + (prev.z + next.z) * 0.25,
      };
    });
    pts = smoothed;
  }

  // 3. Đo bề rộng thông thủy thực tế dọc tim chữ S
  const halfWidths: number[] = [];
  let minClearWidth = Infinity;
  for (const p of pts) {
    const dN = nearestPointOnRing(p, northRing).d;
    const dS = nearestPointOnRing(p, southRing).d;
    const clearW = dN + dS;
    minClearWidth = Math.min(minClearWidth, clearW);
    halfWidths.push(Math.max(1.2, Math.min(dN, dS)));
  }

  // 4. Sinh dải bê tông chữ S mịn (rộng hơn lòng đường 0,32 m mỗi bên để mép giấu kín dưới đảo cỏ cao 0,14 m & bó vỉa)
  const concreteLeft: Vec2[] = [];
  const concreteRight: Vec2[] = [];
  for (let i = 0; i < pts.length; i++) {
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(pts.length - 1, i + 1)];
    const dx = next.x - prev.x;
    const dz = next.z - prev.z;
    const len = Math.hypot(dx, dz) || 1;
    const lx = dz / len;
    const lz = -dx / len;
    const hw = halfWidths[i] + 0.34;
    concreteLeft.push({ x: pts[i].x + lx * hw, z: pts[i].z + lz * hw });
    concreteRight.push({ x: pts[i].x - lx * hw, z: pts[i].z - lz * hw });
  }
  const concreteOuter: Vec2[] = [...concreteLeft, ...concreteRight.reverse()];

  // 5. Sinh 2 vạch giới hạn trắng nằm hoàn toàn bên trong lòng đường (sát mép bó vỉa, cách mép cỏ >= 0,24 m -> không cắt cỏ)
  const limitLeft: Vec2[] = [];
  const limitRight: Vec2[] = [];
  const trimIdx = Math.min(4, Math.floor(pts.length * 0.16));
  for (let i = trimIdx; i < pts.length - trimIdx; i++) {
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(pts.length - 1, i + 1)];
    const dx = next.x - prev.x;
    const dz = next.z - prev.z;
    const len = Math.hypot(dx, dz) || 1;
    const lx = dz / len;
    const lz = -dx / len;
    const off = Math.max(1.4, Math.min(maxHalfLim, halfWidths[i] - 0.24));
    limitLeft.push({ x: pts[i].x + lx * off, z: pts[i].z + lz * off });
    limitRight.push({ x: pts[i].x - lx * off, z: pts[i].z - lz * off });
  }

  // 6. Ghép tuyến chạy xe mượt từ hành lang dọc vào (yaw=0) -> bo cua vào chữ S -> thoát dọc xuống (yaw=0)
  const pFirst = pts[0];
  const pLast = pts[pts.length - 1];
  const entryBendStart: Vec2 = { x: cfg.entryX, z: Math.min(cfg.entryStartZ + 5.2, pFirst.z - 3.1) };
  const entryCorner: Vec2 = { x: cfg.entryX, z: pFirst.z };
  const entryArc = buildTurnCurve(entryBendStart, entryCorner, pFirst, 8);

  const exitCorner: Vec2 = { x: cfg.exitX, z: pLast.z };
  const exitBendEnd: Vec2 = { x: cfg.exitX, z: Math.min(cfg.exitEndZ - 0.8, pLast.z + 2.8) };
  const exitArc = buildTurnCurve(pLast, exitCorner, exitBendEnd, 8);

  const drivePath: Vec2[] = [
    { x: cfg.entryX, z: cfg.entryStartZ },
    ...entryArc,
    ...pts.slice(1, pts.length - 1),
    ...exitArc,
    { x: cfg.exitX, z: cfg.exitEndZ },
  ];

  const spawnPose: Pose2D = { x: cfg.entryX, z: cfg.entryStartZ, yaw: 0 };
  const entryPose: Pose2D = {
    x: cfg.entryX,
    z: Math.min(entryBendStart.z - 1.5, cfg.entryStartZ + 3.2),
    yaw: 0,
  };
  const exitPose: Pose2D = { x: cfg.exitX, z: cfg.exitEndZ, yaw: 0 };

  return {
    id: sr.id,
    medialPoints: pts,
    halfWidths,
    drivePath,
    concreteOuter,
    limitLeft,
    limitRight,
    minClearWidth,
    entryPose,
    spawnPose,
    exitPose,
  };
}

/** Tạo đường nối có bo góc mượt qua danh sách đỉnh đường phố (không bao giờ cắt ngang góc cỏ) */
function buildFilletedPolyline(waypoints: Vec2[], cornerRadius = 2.6, stepsPerCorner = 6): Vec2[] {
  if (waypoints.length < 3) return waypoints.map((p) => ({ ...p }));
  const out: Vec2[] = [{ ...waypoints[0] }];
  for (let i = 1; i < waypoints.length - 1; i++) {
    const a = waypoints[i - 1];
    const b = waypoints[i];
    const c = waypoints[i + 1];
    const d1 = Math.hypot(b.x - a.x, b.z - a.z);
    const d2 = Math.hypot(c.x - b.x, c.z - b.z);
    if (d1 < 0.2 || d2 < 0.2) {
      out.push({ ...b });
      continue;
    }
    const r = Math.min(cornerRadius, d1 * 0.42, d2 * 0.42);
    const pIn: Vec2 = {
      x: b.x - ((b.x - a.x) / d1) * r,
      z: b.z - ((b.z - a.z) / d1) * r,
    };
    const pOut: Vec2 = {
      x: b.x + ((c.x - b.x) / d2) * r,
      z: b.z + ((c.z - b.z) / d2) * r,
    };
    const arc = buildTurnCurve(pIn, b, pOut, stepsPerCorner);
    out.push(...arc);
  }
  out.push({ ...waypoints[waypoints.length - 1] });
  return out;
}

/**
 * Sinh bó vỉa chạy bám sát đường viền ngoài các đa giác cỏ đã làm mượt của sơ đồ SVG,
 * tự động loại bỏ đoạn khe nội bộ giữa hai mảnh cỏ ghép liền (`zone4_co5` & `zone4_co6` tại x = -13,6)
 * và không để bó vỉa lấn vào lòng cầu dốc Bài 3 hoặc lòng ngã tư.
 */
function buildCurbsFromGrassPolygons(
  smoothedGrass: NamedPolygon[],
  ramp: CourseRampSpec,
  intersectionBox: RectBox,
  curbHeight: number,
  curbWidth: number,
): CurbLine[] {
  const curbs: CurbLine[] = [];
  const allRings = smoothedGrass.map((g) => g.outer);
  const rampEndX = ramp.startCenter.x + ramp.forward.x * (ramp.upLength + ramp.crestLength + ramp.downLength);
  const rampHalfW = ramp.roadWidth * 0.5 + 0.35;

  const isExcludedPoint = (p: Vec2): boolean => {
    // Không đặt bó vỉa lọt vào lòng đường ngã tư
    if (
      p.x > intersectionBox.minX + 0.15 &&
      p.x < intersectionBox.maxX - 0.15 &&
      p.z > intersectionBox.minZ + 0.15 &&
      p.z < intersectionBox.maxZ - 0.15
    ) {
      return true;
    }
    // Không đặt bó vỉa đè lên mặt cầu dốc Bài 3
    if (
      p.x >= ramp.startCenter.x - 0.3 &&
      p.x <= rampEndX + 0.3 &&
      Math.abs(p.z - ramp.startCenter.z) < rampHalfW
    ) {
      return true;
    }
    return false;
  };

  for (let gIdx = 0; gIdx < smoothedGrass.length; gIdx++) {
    const poly = smoothedGrass[gIdx];
    const ring = poly.outer;
    if (ring.length < 3) continue;

    // Tách thành các chuỗi đoạn hợp lệ dọc theo viền khép kín của đa giác cỏ
    let currentRun: Vec2[] = [];
    let runCounter = 0;

    const flushRun = (): void => {
      if (currentRun.length >= 2) {
        curbs.push({
          id: `svg_curb_${poly.id}_${runCounter++}`,
          stationId: 'connector',
          height: curbHeight,
          width: curbWidth,
          points: currentRun,
        });
      }
      currentRun = [];
    };

    for (let i = 0; i < ring.length; i++) {
      const a = ring[i];
      const b = ring[(i + 1) % ring.length];
      const mid: Vec2 = { x: (a.x + b.x) * 0.5, z: (a.z + b.z) * 0.5 };

      // Bỏ khe ghép nội bộ giữa zone4_co5 (dải Bài 3) và zone4_co6 (khối Bài 11) tại x = -13,6
      const isMergedSeam =
        (poly.id === 'zone4_co5' || poly.id === 'zone4_co6') &&
        Math.abs(a.x + 13.6) < 0.2 &&
        Math.abs(b.x + 13.6) < 0.2 &&
        Math.min(a.z, b.z) >= 35.4 &&
        Math.max(a.z, b.z) <= 42.6;

      // Bỏ đoạn nằm lọt hoàn toàn trong đa giác cỏ khác
      let insideOtherGrass = false;
      for (let otherIdx = 0; otherIdx < allRings.length; otherIdx++) {
        if (otherIdx === gIdx) continue;
        if (pointInPolygon(mid, allRings[otherIdx])) {
          insideOtherGrass = true;
          break;
        }
      }

      if (isMergedSeam || insideOtherGrass || isExcludedPoint(mid)) {
        flushRun();
        continue;
      }

      if (currentRun.length === 0) {
        currentRun.push({ ...a }, { ...b });
      } else {
        const last = currentRun[currentRun.length - 1];
        if (Math.hypot(last.x - a.x, last.z - a.z) > 0.05) {
          currentRun.push({ ...a });
        }
        currentRun.push({ ...b });
      }
    }
    flushRun();
  }

  return curbs;
}

/**
 * Dựng bố cục sân 3D hoàn chỉnh `CourseLayout` từ sơ đồ SVG (`so-do-11-bai.svg` / `map-world.json`).
 * Giữ nguyên thứ tự 11 bài và 4 lượt qua ngã tư, bổ sung đầy đủ cổng vào/ra, vạch dừng,
 * vạch canh dừng, ô đỗ ghép dọc/ngang, biển báo, vùng nguy hiểm, đèn ngã tư, bó vỉa và cao độ dốc.
 */
export function buildCourseFromSvg(
  cls: LicenseClass = 'B',
  options: BuildSvgCourseOptions = {},
): CourseLayout {
  const map = loadSvgMap();
  const spec = getVehicleSpec(cls);
  const dim = spec.dimensions;
  const a = dim.length;
  const b = dim.width;
  const B1 = dim.rearTireWidth;
  const Rqv = dim.turningRadiusOuter;
  const classRule = luatData.hang[cls];

  const rampMode = options.rampMode ?? 'qcvn';
  const railGaugeMode = options.railGaugeMode ?? 'qcvn';
  const activeLane = options.activeLane ?? mapClassToDefaultLane(cls);
  const ghepNgangBay = options.ghepNgangBay ?? 1;
  const curbHeight = Math.max(chungRule.bo_via_cao_toi_thieu_m, options.curbHeight ?? 0.22);
  const curbWidth = Math.max(0.16, options.curbWidth ?? 0.34);
  const includeCurbsFromGrass = options.includeCurbsFromGrass ?? true;

  const limitW = chungRule.vach_gioi_han.rong_m; // 0,10 m
  // Mở rộng nhẹ biên Nam & Đông của hàng rào để lan can cầu dốc Bài 3 (z=47,5) và lề phải Bài 8 (x=62,9) không bị cắt xuyên hàng rào
  const fenceBounds: RectBox = {
    minX: map.fenceBounds.minX,
    maxX: Math.max(map.fenceBounds.maxX, 64.2),
    minZ: map.fenceBounds.minZ,
    maxZ: Math.max(map.fenceBounds.maxZ, 48.6),
  };
  const worldBounds: RectBox = { ...map.worldBounds };

  // 1. Lấy mạng đường và làm mượt các đa giác cỏ (đặc biệt Bài 6: không lồi lõm, rộng đều >= 3,5 m)
  const roadSurfaces: RoadSurface[] = svgRoadSurfaces(map);
  const smoothedGrass = buildSmoothedGrassPolygons(map);
  const grassById = new Map<string, Vec2[]>(smoothedGrass.map((g) => [g.id, g.outer]));
  const grassPolygons = smoothedGrass.map((g) => ({ id: g.id, outer: g.outer, holes: g.holes }));
  const concretePolygons: { outer: Vec2[]; holes?: Vec2[][] }[] = [];
  const concretePads: ConcretePadSpec[] = map.concretePads.map((p) => {
    const b = { ...p.bounds };
    if (p.id === 'zone7_pad1') {
      b.minX = -53.6;
      b.maxX = -47.47;
      b.maxZ = -18.2;
    } else if (p.id === 'zone7_pad2') {
      b.minX = -48.0;
      b.maxX = -41.25;
      b.minZ = -29.95;
      b.maxZ = -26.55;
    } else if (p.id === 'zone7_pad6') {
      b.minZ = -29.65;
      b.maxZ = -24.85;
    } else if (p.id === 'zone10_pad1' || p.id === 'zone10_pad2') {
      b.maxZ = -4.05;
    }
    return { id: p.id, bounds: b };
  });

  // 2. Cầu dốc Bài 3 (độ dốc lên 16% > 15% tạo cảm giác dốc cầu rõ rệt, kéo dài đoạn xuống dốc & thả trớn phẳng ~19 m trước góc Đông Nam)
  const rampStartCenter: Vec2 = rampMode === 'svg' ? { ...map.ramp.startCenter } : { x: -8.0, z: 44.8 };
  const rampUpLength = rampMode === 'svg' ? map.ramp.upLength : docRule.doc_len_dai_m; // 15 m
  const rampCrestLength = rampMode === 'svg' ? map.ramp.crestLength : docRule.dinh_doc_dai_m; // 10 m
  const rampDownLength = rampMode === 'svg' ? map.ramp.downLength : 22.0; // kéo dài đoạn xuống dốc mượt
  const rampUpGrade = rampMode === 'svg' ? docRule.do_doc : 0.16; // 16% (> 15%)
  const rampCrestHeight = Number((rampUpLength * rampUpGrade).toFixed(3)); // 2,40 m
  const rampDownGrade =
    rampMode === 'svg'
      ? docDownRule.do_doc_phan_tram / 100
      : Number((rampCrestHeight / rampDownLength).toFixed(4)); // ~10,9%
  const rampStopOffset =
    rampMode === 'svg'
      ? Math.max(docRule.vach_dung_cach_chan_doc_toi_thieu_m, 6.0)
      : Math.max(docRule.vach_dung_cach_chan_doc_toi_thieu_m, 6.5);

  const ramp: CourseRampSpec = {
    stationId: 'doc',
    startCenter: rampStartCenter,
    forward: { ...map.ramp.forward },
    yaw: map.ramp.yaw,
    roadWidth: map.ramp.roadWidth,
    shoulderWidth: 0.2,
    upLength: rampUpLength,
    upGrade: rampUpGrade,
    crestLength: rampCrestLength,
    downLength: rampDownLength,
    downGrade: rampDownGrade,
    crestHeight: rampCrestHeight,
    stopLineOffsetFromFoot: rampStopOffset,
  };
  const rampTotalLen = ramp.upLength + ramp.crestLength + ramp.downLength;
  const rampEndX = ramp.startCenter.x + ramp.forward.x * rampTotalLen;

  // Khoảng lùi chuẩn từ tâm vạch dừng trắng về vạch vàng canh 2 bánh xe sau:
  // khi 2 bánh sau (RL, RR) cán đúng lên vạch vàng thì mũi xe dừng đúng giữa khoảng đạt (25 cm trước vạch trắng)
  const rearWheelGuideOffset = -(dim.wheelbase + dim.frontOverhang + chungRule.de_xuat_vach_dung_rong_m * 0.5 + 0.25);

  // 3. Đường sắt Bài 8 (ưu tiên khổ chuẩn 1,435 m khi railGaugeMode === 'qcvn', giữ vạch dừng cách ray >= 5 m)
  const railGauge = railGaugeMode === 'svg' ? map.railCrossing.railGauge : 1.435;
  const railStopDist = duongSatRule.vach_dung_cach_ray_ngoai_cung_toi_thieu_m; // 5,0 m
  const railCenter: Vec2 = { x: 60.4, z: map.railCrossing.center.z }; // căn đúng tim duong_bien_phai (x = 60,4)
  const railYaw = map.railCrossing.yaw; // PI (hướng Bắc -Z)
  const railStopCenter = shiftAlong(railCenter, railYaw, -(railGauge * 0.5 + railStopDist));

  const railCrossing: RailCrossingSpec = {
    stationId: 'duong_sat',
    center: railCenter,
    yaw: railYaw,
    roadWidth: map.railCrossing.roadWidth,
    railGauge,
    stopLineCenter: railStopCenter,
    distanceStopToOuterRail: railStopDist,
  };

  // Các danh sách tích lũy dùng chung cho toàn sân
  const limitLines: LimitLine[] = [];
  const auxiliaryMarkings: LimitLine[] = [];
  const stopLines: StopLine[] = [];
  const stopGuides: StopGuideSpec[] = [];
  const crosswalks: CrosswalkSpec[] = [];
  const parkingZones: ParkingZoneSpec[] = [];
  const signs: SignSpec[] = [];
  const roadTexts: RoadTextSpec[] = [];
  const roadArrows: RoadArrowSpec[] = [];
  const hatchedZones: HatchedZoneSpec[] = [];
  const dashedLines: Vec2[][] = [];
  const guideLights: Vec2[] = [];

  // ===========================================================================
  // 4. SINH CHI TIẾT TỪNG BÀI (1 → 11) THEO ĐÚNG THỨ TỰ BẮT BUỘC
  // ===========================================================================

  // --- BÀI 1: XUẤT PHÁT (hàng dưới, góc Tây Nam, hướng Đông +X) ---
  const b1StartStopCenter: Vec2 = { x: -44.0, z: 44.8 };
  const b1StopLine = makeStopLine('stop_b1_start', 'xuat_phat', b1StartStopCenter, Math.PI * 0.5, 4.4);
  stopLines.push(b1StopLine);
  roadTexts.push({
    text: 'XUẤT PHÁT',
    position: { x: -47.2, z: 44.8 },
    yaw: Math.PI * 0.5,
    width: 3.4,
    length: 1.5,
  });
  roadArrows.push({ position: { x: -34.0, z: 44.8 }, yaw: Math.PI * 0.5, kind: 'straight' });
  signs.push({
    id: 'sign_b1_header',
    stationId: 'xuat_phat',
    kind: 'station_header',
    position: { x: -44.0, z: 41.8 },
    yaw: -Math.PI * 0.5,
    label: 'BÀI 1: XUẤT PHÁT',
    sublabel: 'Bật xi-nhan trái',
  });

  const st1Entry: Pose2D = { x: -56.0, z: 44.8, yaw: Math.PI * 0.5 };
  const st1Spawn: Pose2D = { x: -49.5, z: 44.8, yaw: Math.PI * 0.5 };
  const st1Exit: Pose2D = { x: -33.0, z: 44.8, yaw: Math.PI * 0.5 };
  const station1: StationBlock = {
    order: 1,
    id: 'xuat_phat',
    name: tenBaiMap.xuat_phat,
    shortName: SHORT_NAMES.xuat_phat,
    entryPose: st1Entry,
    exitPose: st1Exit,
    spawnPose: st1Spawn,
    entryGate: makeGate('gate_in_b1', 'xuat_phat', st1Entry, st1Entry.yaw, 4.8),
    exitGate: makeGate('gate_out_b1', 'xuat_phat', st1Exit, st1Exit.yaw, 4.8),
    bounds: { minX: -59.2, maxX: -32.5, minZ: 42.4, maxZ: 47.2 },
    measuredDimensions: {
      chieuRongLan: 4.4,
      vachDungRong: chungRule.de_xuat_vach_dung_rong_m,
    },
    annotations: [],
    referencePath: [
      { x: -56.0, z: 44.8 },
      { x: -44.0, z: 44.8 },
      { x: -33.0, z: 44.8 },
    ],
  };

  // --- BÀI 2: DỪNG XE NHƯỜNG ĐƯỜNG CHO NGƯỜI ĐI BỘ (kéo gần lại sau Bài 1 cho hợp lý) ---
  const b2StopX = -23.0;
  const cw2: CrosswalkSpec = {
    id: 'cw_b2_pedestrian',
    stationId: 'nguoi_di_bo',
    center: { x: -19.4, z: 44.8 },
    yaw: Math.PI * 0.5,
    roadWidth: 4.4,
    depth: 4.8,
  };
  crosswalks.push(cw2);

  const b2StopLine = makeStopLine(
    'stop_b2_ped',
    'nguoi_di_bo',
    { x: b2StopX, z: 44.8 },
    Math.PI * 0.5,
    cw2.roadWidth,
  );
  stopLines.push(b2StopLine);
  stopGuides.push(makeStopGuide('sg_b2_ped', 'nguoi_di_bo', b2StopLine, fenceBounds, 'left', rearWheelGuideOffset));
  signs.push(
    {
      id: 'sign_b2_stop',
      stationId: 'nguoi_di_bo',
      kind: 'stop',
      position: { x: b2StopX, z: 41.8 },
      yaw: -Math.PI * 0.5,
    },
    {
      id: 'sign_b2_ped',
      stationId: 'nguoi_di_bo',
      kind: 'pedestrian',
      position: { x: cw2.center.x, z: 41.8 },
      yaw: -Math.PI * 0.5,
    },
    {
      id: 'sign_b2_header',
      stationId: 'nguoi_di_bo',
      kind: 'station_header',
      position: { x: -29.5, z: 41.8 },
      yaw: -Math.PI * 0.5,
      label: 'BÀI 2: NGƯỜI ĐI BỘ',
      sublabel: '2 bánh sau cán vạch vàng',
    },
  );

  const st2Entry: Pose2D = { x: -30.5, z: 44.8, yaw: Math.PI * 0.5 };
  const st2Spawn: Pose2D = { x: -30.5, z: 44.8, yaw: Math.PI * 0.5 };
  const st2Exit: Pose2D = { x: -14.5, z: 44.8, yaw: Math.PI * 0.5 };
  const station2: StationBlock = {
    order: 2,
    id: 'nguoi_di_bo',
    name: tenBaiMap.nguoi_di_bo,
    shortName: SHORT_NAMES.nguoi_di_bo,
    entryPose: st2Entry,
    exitPose: st2Exit,
    spawnPose: st2Spawn,
    entryGate: makeGate('gate_in_b2', 'nguoi_di_bo', st2Entry, st2Entry.yaw, 4.8),
    exitGate: makeGate('gate_out_b2', 'nguoi_di_bo', st2Exit, st2Exit.yaw, 4.8),
    bounds: { minX: -31.5, maxX: -14.0, minZ: 42.4, maxZ: 47.4 },
    measuredDimensions: {
      chieuRongLan: cw2.roadWidth,
      vachDungA: luatData.quy_dinh_chung.dung_xe_A_toi_da_m,
    },
    annotations: [
      {
        label: 'Dừng ≤ 0,5 m',
        a: { x: b2StopX - 0.5, z: 41.2 },
        b: { x: b2StopX, z: 41.2 },
        meters: 0.5,
      },
    ],
    referencePath: [
      { x: st2Entry.x, z: 44.8 },
      { x: b2StopX, z: 44.8 },
      { x: st2Exit.x, z: 44.8 },
    ],
  };

  // --- BÀI 3: DỪNG VÀ KHỞI HÀNH XE NGANG DỐC (độ dốc 16% > 15% + đoạn thả dốc dài thoáng) ---
  const b3StopX = ramp.startCenter.x + ramp.stopLineOffsetFromFoot;
  const b3StopLine = makeStopLine(
    'stop_b3_ramp',
    'doc',
    { x: b3StopX, z: ramp.startCenter.z },
    ramp.yaw,
    ramp.roadWidth,
  );
  const upGradePct = Math.round(ramp.upGrade * 100);
  const downGradePct = Math.round(ramp.downGrade * 100);
  stopLines.push(b3StopLine);
  stopGuides.push(makeStopGuide('sg_b3_ramp', 'doc', b3StopLine, fenceBounds, 'left', rearWheelGuideOffset));
  roadTexts.push({
    text: `${upGradePct}%`,
    position: { x: ramp.startCenter.x + ramp.upLength * 0.5, z: ramp.startCenter.z },
    yaw: ramp.yaw,
    width: 2.2,
    length: 1.6,
  });
  signs.push(
    {
      id: 'sign_b3_uphill',
      stationId: 'doc',
      kind: 'uphill',
      position: { x: ramp.startCenter.x - 0.8, z: 41.7 },
      yaw: -Math.PI * 0.5,
      numericValue: upGradePct,
    },
    {
      id: 'sign_b3_stop',
      stationId: 'doc',
      kind: 'stop',
      position: { x: b3StopX, z: 41.7 },
      yaw: -Math.PI * 0.5,
    },
    {
      id: 'sign_b3_downhill',
      stationId: 'doc',
      kind: 'downhill',
      position: { x: ramp.startCenter.x + ramp.upLength + ramp.crestLength, z: 41.7 },
      yaw: -Math.PI * 0.5,
      numericValue: downGradePct,
    },
    {
      id: 'sign_b3_header',
      stationId: 'doc',
      kind: 'station_header',
      position: { x: ramp.startCenter.x + 2.0, z: 41.7 },
      yaw: -Math.PI * 0.5,
      label: 'BÀI 3: NGANG DỐC',
      sublabel: `Dốc ${upGradePct}% · Bánh sau cán vạch vàng`,
    },
  );

  const st3Entry: Pose2D = { x: ramp.startCenter.x - 4.0, z: 44.8, yaw: Math.PI * 0.5 };
  const st3Spawn: Pose2D = { x: ramp.startCenter.x - 4.0, z: 44.8, yaw: Math.PI * 0.5 };
  const st3Exit: Pose2D = { x: rampEndX + 2.5, z: 44.8, yaw: Math.PI * 0.5 };
  const station3: StationBlock = {
    order: 3,
    id: 'doc',
    name: tenBaiMap.doc,
    shortName: SHORT_NAMES.doc,
    entryPose: st3Entry,
    exitPose: st3Exit,
    spawnPose: st3Spawn,
    entryGate: makeGate('gate_in_b3', 'doc', st3Entry, st3Entry.yaw, 4.8),
    exitGate: makeGate('gate_out_b3', 'doc', st3Exit, st3Exit.yaw, 4.8),
    bounds: { minX: st3Entry.x - 0.8, maxX: rampEndX + 3.0, minZ: 42.4, maxZ: 47.4 },
    measuredDimensions: {
      docLenDai: ramp.upLength,
      doDocPhanTram: upGradePct,
      dinhDocDai: ramp.crestLength,
      docXuongDai: ramp.downLength,
      vachDungCachChanDoc: ramp.stopLineOffsetFromFoot,
      caoDinhDoc: ramp.crestHeight,
    },
    annotations: [
      {
        label: `Dốc ${upGradePct}% (${ramp.upLength} m)`,
        a: { x: ramp.startCenter.x, z: 41.2 },
        b: { x: ramp.startCenter.x + ramp.upLength, z: 41.2 },
        meters: ramp.upLength,
      },
      {
        label: `Đỉnh ${ramp.crestLength} m`,
        a: { x: ramp.startCenter.x + ramp.upLength + 0.5, z: 41.2 },
        b: { x: ramp.startCenter.x + ramp.upLength + ramp.crestLength, z: 41.2 },
        meters: ramp.crestLength,
      },
    ],
    referencePath: [
      { x: st3Entry.x, z: 44.8 },
      { x: ramp.startCenter.x, z: 44.8 },
      { x: b3StopX, z: 44.8 },
      { x: ramp.startCenter.x + ramp.upLength, z: 44.8 },
      { x: ramp.startCenter.x + ramp.upLength + ramp.crestLength, z: 44.8 },
      { x: st3Exit.x, z: 44.8 },
    ],
  };

  // --- BÀI 4: QUA VỆT BÁNH XE VÀ ĐƯỜNG VÒNG VUÔNG GÓC (góc Đông Nam) ---
  const Bvb = Number((B1 + 0.2).toFixed(3));
  const Lvb = Number(a.toFixed(3));
  const Bv = Number((2.2 * b).toFixed(3));
  const Lv = Number((2.0 * a).toFixed(3));
  const Sv = Number((1.5 * a).toFixed(3));

  const activeWt =
    map.wheelTracks.find((w) => w.lane === activeLane) ??
    map.wheelTracks.find((w) => w.lane === 'B') ??
    map.wheelTracks[0];
  const wtStartX = Math.max(activeWt.a.x, activeWt.b.x);
  const wtZ = activeWt.a.z;
  const wheelTrackZone: WheelTrackZoneSpec = {
    stationId: 'vet_banh_vuong_goc',
    start: { x: wtStartX, z: wtZ },
    end: { x: wtStartX - Lvb, z: wtZ },
    forward: { x: -1, z: 0 },
    width: Bvb,
    length: Lvb,
  };

  // Vẽ dải vệt vàng bánh xe + ống hơi hàng đinh cho cả 4 làn (E, C, D, B) và bổ sung vạch dẫn hướng màu vàng ở cửa vào
  for (const wt of map.wheelTracks) {
    const isAct = wt.lane === activeWt.lane;
    const x0 = Math.max(wt.a.x, wt.b.x);
    const x1 = isAct ? x0 - Lvb : Math.min(wt.a.x, wt.b.x);
    const halfGap = isAct ? Bvb * 0.5 + limitW * 0.5 : wt.pairGap * 0.5;
    const targetList = isAct ? limitLines : auxiliaryMarkings;
    targetList.push(
      {
        id: `wt_${wt.lane}_north`,
        stationId: 'vet_banh_vuong_goc',
        kind: 'wheel_track',
        width: limitW,
        points: [
          { x: x0, z: wt.a.z - halfGap },
          { x: x1, z: wt.a.z - halfGap },
        ],
      },
      {
        id: `wt_${wt.lane}_south`,
        stationId: 'vet_banh_vuong_goc',
        kind: 'wheel_track',
        width: limitW,
        points: [
          { x: x0, z: wt.a.z + halfGap },
          { x: x1, z: wt.a.z + halfGap },
        ],
      },
    );
    // Vạch dẫn hướng màu vàng phía trước cửa vào vệt bánh giúp người lái canh thẳng bánh phải từ xa
    auxiliaryMarkings.push(
      {
        id: `wt_guide_${wt.lane}_north`,
        stationId: 'vet_banh_vuong_goc',
        kind: 'wheel_track',
        width: 0.14,
        points: [
          { x: x0 + 3.6, z: wt.a.z - halfGap },
          { x: x0 + 0.35, z: wt.a.z - halfGap },
        ],
      },
      {
        id: `wt_guide_${wt.lane}_south`,
        stationId: 'vet_banh_vuong_goc',
        kind: 'wheel_track',
        width: 0.14,
        points: [
          { x: x0 + 3.6, z: wt.a.z + halfGap },
          { x: x0 + 0.35, z: wt.a.z + halfGap },
        ],
      },
    );
  }

  // Tâm làn đi qua vệt bánh bên phụ (bên phải xe khi chạy hướng Tây yaw = -PI/2 -> phía -Z)
  const b4LaneCenterZ = wtZ + (dim.frontTrack + dim.rearTrack) * 0.25;
  // Hình học thực tế của hành lang chữ Z Bài 4 trên sơ đồ SVG theo từng làn (B/D/C/E)
  const b4ChannelByLane: Record<'B' | 'D' | 'C' | 'E', { turnX: number; stepZ: number; limNorth: number; limSouth: number }> = {
    B: { turnX: 38.55, stepZ: 33.95, limNorth: 25.95, limSouth: 29.05 },
    D: { turnX: 32.0, stepZ: 28.4, limNorth: 15.8, limSouth: 19.6 },
    C: { turnX: 25.4, stepZ: 22.8, limNorth: 9.2, limSouth: 13.0 },
    E: { turnX: 19.0, stepZ: 17.2, limNorth: -1.4, limSouth: 2.6 },
  };
  const b4Geom = b4ChannelByLane[activeWt.lane as 'B' | 'D' | 'C' | 'E'] ?? b4ChannelByLane.B;
  const b4TurnX1 = b4Geom.turnX;
  const b4StepZ = b4Geom.stepZ;

  // Vạch giới hạn 2 bên làn đi thẳng qua vệt bánh xe (nằm gọn trong khe cỏ, không lấn bó vỉa)
  limitLines.push(
    {
      id: 'b4_lim_north',
      stationId: 'vet_banh_vuong_goc',
      kind: 'limit',
      width: limitW,
      points: [
        { x: 52.0, z: b4Geom.limNorth },
        { x: b4TurnX1 + 1.5, z: b4Geom.limNorth },
      ],
    },
    {
      id: 'b4_lim_south',
      stationId: 'vet_banh_vuong_goc',
      kind: 'limit',
      width: limitW,
      points: [
        { x: 52.0, z: b4Geom.limSouth },
        { x: b4TurnX1 + 3.2, z: b4Geom.limSouth },
      ],
    },
  );

  const st4Entry: Pose2D = { x: 56.4, z: b4LaneCenterZ, yaw: -Math.PI * 0.5 };
  const st4Spawn: Pose2D = { x: 54.2, z: b4LaneCenterZ, yaw: -Math.PI * 0.5 };
  const st4Exit: Pose2D = { x: -4.4, z: b4StepZ, yaw: -Math.PI * 0.5 };

  // Tuyến đường mẫu Bài 4 bo mượt qua khúc chữ Z giữa zone4_co4 và zone4_co5 theo bán kính quay xe thực tế
  const b4RawPts: Vec2[] =
    activeWt.lane === 'B'
      ? [
          { x: st4Entry.x, z: b4LaneCenterZ },
          { x: wtStartX, z: b4LaneCenterZ },
          { x: wtStartX - Lvb, z: b4LaneCenterZ },
          { x: 40.6, z: b4LaneCenterZ },
          { x: 38.6, z: 29.8 },
          { x: 37.8, z: 33.2 },
          { x: 34.4, z: 34.7 },
          { x: st4Exit.x, z: 34.7 },
        ]
      : [
          { x: st4Entry.x, z: b4LaneCenterZ },
          { x: wtStartX, z: b4LaneCenterZ },
          { x: wtStartX - Lvb, z: b4LaneCenterZ },
          { x: b4TurnX1, z: b4LaneCenterZ },
          { x: b4TurnX1, z: b4StepZ },
          { x: st4Exit.x, z: b4StepZ },
        ];
  const b4Path = buildFilletedPolyline(b4RawPts, activeWt.lane === 'B' ? 2.2 : 3.2, 8);

  signs.push(
    {
      id: 'sign_b4_header',
      stationId: 'vet_banh_vuong_goc',
      kind: 'station_header',
      position: { x: 54.4, z: b4LaneCenterZ - 2.6 },
      yaw: Math.PI * 0.5,
      label: `BÀI 4: VỆT BÁNH (${activeWt.lane})`,
      sublabel: `Bvb = ${Bvb.toFixed(2)} m · Bv = ${Bv.toFixed(2)} m`,
    },
    // Biển phân hạng rõ ràng ở cửa vào cả 4 làn Bài 4 (B, D, C, E)
    {
      id: 'sign_cls_b4_B',
      stationId: 'vet_banh_vuong_goc',
      kind: 'class_lane',
      position: { x: 54.2, z: 30.1 },
      yaw: Math.PI * 0.5,
      label: 'HẠNG B',
      sublabel: 'Vệt bánh xe',
    },
    {
      id: 'sign_cls_b4_D',
      stationId: 'vet_banh_vuong_goc',
      kind: 'class_lane',
      position: { x: 54.2, z: 20.6 },
      yaw: Math.PI * 0.5,
      label: 'HẠNG D',
      sublabel: 'Vệt bánh xe',
    },
    {
      id: 'sign_cls_b4_C',
      stationId: 'vet_banh_vuong_goc',
      kind: 'class_lane',
      position: { x: 54.2, z: 14.3 },
      yaw: Math.PI * 0.5,
      label: 'HẠNG C',
      sublabel: 'Vệt bánh xe',
    },
    {
      id: 'sign_cls_b4_E',
      stationId: 'vet_banh_vuong_goc',
      kind: 'class_lane',
      position: { x: 54.2, z: 4.9 },
      yaw: Math.PI * 0.5,
      label: 'HẠNG E',
      sublabel: 'Vệt bánh xe',
    },
  );

  const station4: StationBlock = {
    order: 4,
    id: 'vet_banh_vuong_goc',
    name: tenBaiMap.vet_banh_vuong_goc,
    shortName: SHORT_NAMES.vet_banh_vuong_goc,
    entryPose: st4Entry,
    exitPose: st4Exit,
    spawnPose: st4Spawn,
    entryGate: makeGate('gate_in_b4', 'vet_banh_vuong_goc', st4Entry, st4Entry.yaw, Bv + 0.6),
    exitGate: makeGate('gate_out_b4', 'vet_banh_vuong_goc', st4Exit, st4Exit.yaw, Bv + 0.8),
    bounds: { minX: -4.8, maxX: 61.6, minZ: -6.0, maxZ: 37.6 },
    measuredDimensions: { Bvb, Lvb, Bv, Lv, Sv },
    annotations: [
      {
        label: `Bvb ${Bvb.toFixed(2)} m`,
        a: { x: wtStartX - Lvb * 0.5, z: wtZ + 1.8 },
        b: { x: wtStartX - Lvb * 0.5, z: wtZ + 1.8 + Bvb },
        meters: Bvb,
      },
      {
        label: `Lvb ${Lvb.toFixed(2)} m`,
        a: { x: wtStartX, z: wtZ - 1.8 },
        b: { x: wtStartX - Lvb, z: wtZ - 1.8 },
        meters: Lvb,
      },
    ],
    referencePath: b4Path,
  };

  // --- BÀI 5: QUA NGÃ TƯ CÓ TÍN HIỆU ĐÈN (4 LƯỢT CỐ ĐỊNH) ---
  const intCenter: Vec2 = { ...map.intersection.center }; // (-9,6, -9,2)
  const intW = map.intersection.roadWidth; // 7,2 m
  const intHalf = intW * 0.5; // 3,6 m
  const intersectionBox: RectBox = {
    minX: intCenter.x - intHalf, // -13,2
    maxX: intCenter.x + intHalf, // -6,0
    minZ: intCenter.z - intHalf, // -12,8
    maxZ: intCenter.z + intHalf, // -5,6
  };

  // 4 vạch đi bộ xung quanh lòng ngã tư
  crosswalks.push(
    {
      id: 'cw_nt_south',
      stationId: 'nga_tu',
      center: { x: intCenter.x, z: intersectionBox.maxZ + 0.5 },
      yaw: Math.PI,
      roadWidth: intW - 0.8,
      depth: 1.8,
    },
    {
      id: 'cw_nt_north',
      stationId: 'nga_tu',
      center: { x: intCenter.x, z: intersectionBox.minZ - 0.5 },
      yaw: 0,
      roadWidth: intW - 0.8,
      depth: 1.8,
    },
    {
      id: 'cw_nt_east',
      stationId: 'nga_tu',
      center: { x: intersectionBox.maxX + 0.5, z: intCenter.z },
      yaw: -Math.PI * 0.5,
      roadWidth: intW - 0.8,
      depth: 1.8,
    },
    {
      id: 'cw_nt_west',
      stationId: 'nga_tu',
      center: { x: intersectionBox.minX - 0.5, z: intCenter.z },
      yaw: Math.PI * 0.5,
      roadWidth: intW - 0.8,
      depth: 1.8,
    },
  );

  // 4 lượt ngã tư giữ đúng thứ tự, phân làn phải theo chiều đi và bố trí CẶP 2 VẠCH (vạch trắng sát vạch đi bộ + vạch vàng phía trước 1,2 m)
  // Đầu xe phải dừng TRƯỚC vạch vàng; đè hoặc vượt qua vạch vàng khi đèn đỏ bị trừ lỗi dừng quá / vượt đèn đỏ.
  const laneOff = 1.25;
  const passes: IntersectionPassSpec[] = map.intersection.passes.map((p) => {
    const axis: IntersectionAxis = p.from === 'N' || p.from === 'S' ? 'NS' : 'EW';
    let entryPose: Pose2D = { ...p.entryPose };
    let exitPose: Pose2D = { ...p.exitPose };
    if (p.from === 'S') {
      entryPose = { x: intCenter.x + laneOff, z: 2.6, yaw: p.entryPose.yaw };
      exitPose = { x: intCenter.x + laneOff, z: p.exitPose.z, yaw: p.exitPose.yaw };
    } else if (p.from === 'E') {
      entryPose = { x: 0.8, z: intCenter.z - laneOff, yaw: p.entryPose.yaw };
      exitPose = { x: p.exitPose.x, z: intCenter.z - laneOff, yaw: p.exitPose.yaw };
    } else if (p.from === 'N') {
      entryPose = { x: intCenter.x - laneOff, z: -21.0, yaw: p.entryPose.yaw };
      exitPose = { x: p.exitPose.x, z: intCenter.z + laneOff, yaw: p.exitPose.yaw };
    } else {
      // Nhánh Tây (từ Bài 10 z=-8,6 nhập vào Lượt 4): dùng độ lệch 1,05 m (z=-8,15) cách đều cả tim đường (-9,2) lẫn bó vỉa Nam (-6,5)
      entryPose = { x: -20.2, z: intCenter.z + 1.05, yaw: p.entryPose.yaw };
      exitPose = { x: intCenter.x - laneOff, z: p.exitPose.z, yaw: p.exitPose.yaw };
    }

    // Cặp 2 vạch dừng ngã tư: vạch TRẮNG sát vạch đi bộ (±1,80 m) và vạch VÀNG cách trước đó 1,20 m (±3,00 m)
    let whiteStopCenter: Vec2;
    let yellowStopCenter: Vec2;
    if (p.from === 'S') {
      whiteStopCenter = { x: entryPose.x, z: intersectionBox.maxZ + 1.8 };
      yellowStopCenter = { x: entryPose.x, z: intersectionBox.maxZ + 3.0 };
    } else if (p.from === 'N') {
      whiteStopCenter = { x: entryPose.x, z: intersectionBox.minZ - 1.8 };
      yellowStopCenter = { x: entryPose.x, z: intersectionBox.minZ - 3.0 };
    } else if (p.from === 'E') {
      whiteStopCenter = { x: intersectionBox.maxX + 1.8, z: entryPose.z };
      yellowStopCenter = { x: intersectionBox.maxX + 3.0, z: entryPose.z };
    } else {
      whiteStopCenter = { x: intersectionBox.minX - 1.8, z: entryPose.z };
      yellowStopCenter = { x: intersectionBox.minX - 3.0, z: entryPose.z };
    }

    const passStopLine: StopLine = {
      ...makeStopLine(
        `stop_nt_p${p.passIndex}`,
        'nga_tu',
        yellowStopCenter,
        entryPose.yaw,
        intW * 0.45,
        p.passIndex,
      ),
      color: 'yellow',
      secondaryWhiteCenter: whiteStopCenter,
    };
    stopLines.push(passStopLine);
    stopGuides.push(makeStopGuide(`sg_nt_p${p.passIndex}`, 'nga_tu', passStopLine, fenceBounds, 'right', 0));

    // Sinh đường dẫn mượt qua ngã tư
    const pathPoints: Vec2[] =
      p.maneuver === 'straight'
        ? [
            { x: entryPose.x, z: entryPose.z },
            yellowStopCenter,
            whiteStopCenter,
            { x: exitPose.x, z: exitPose.z },
          ]
        : [
            { x: entryPose.x, z: entryPose.z },
            yellowStopCenter,
            ...buildTurnCurve(
              whiteStopCenter,
              {
                x: p.from === 'N' || p.from === 'S' ? entryPose.x : exitPose.x,
                z: p.from === 'N' || p.from === 'S' ? exitPose.z : entryPose.z,
              },
              { x: exitPose.x, z: exitPose.z },
              10,
            ),
          ];

    // Mũi tên chỉ hướng trên mặt đường phía trước vạch vàng ngã tư
    roadArrows.push({
      position: shiftAlong(yellowStopCenter, entryPose.yaw, -2.2),
      yaw: entryPose.yaw,
      kind: p.maneuver,
    });

    return {
      passIndex: p.passIndex,
      orderAfterStation: p.orderAfterStation,
      axis,
      maneuver: p.maneuver,
      entryPose,
      exitPose,
      stopLine: passStopLine,
      entryGate: makeGate(
        `gate_in_nt_p${p.passIndex}`,
        'nga_tu',
        entryPose,
        entryPose.yaw,
        intW * 0.3,
        p.passIndex,
      ),
      exitGate: makeGate(
        `gate_out_nt_p${p.passIndex}`,
        'nga_tu',
        exitPose,
        exitPose.yaw,
        intW * 0.3,
        p.passIndex,
      ),
      pathPoints,
    };
  });

  // Vạch vàng liền tim đường 4 nhánh dẫn vào Ngã tư Bài 5 (phân tách 2 chiều xe sát vùng dừng, không chắn làn nhập từ Bài 6/10)
  limitLines.push(
    {
      id: 'nt_div_south',
      stationId: 'nga_tu',
      kind: 'center_divider',
      width: 0.14,
      points: [
        { x: intCenter.x, z: intersectionBox.maxZ + 1.6 },
        { x: intCenter.x, z: intersectionBox.maxZ + 6.4 },
      ],
    },
    {
      id: 'nt_div_north',
      stationId: 'nga_tu',
      kind: 'center_divider',
      width: 0.14,
      points: [
        { x: intCenter.x, z: intersectionBox.minZ - 1.6 },
        { x: intCenter.x, z: intersectionBox.minZ - 6.4 },
      ],
    },
    {
      id: 'nt_div_east',
      stationId: 'nga_tu',
      kind: 'center_divider',
      width: 0.14,
      points: [
        { x: intersectionBox.maxX + 1.6, z: intCenter.z },
        { x: intersectionBox.maxX + 4.8, z: intCenter.z },
      ],
    },
    {
      id: 'nt_div_west',
      stationId: 'nga_tu',
      kind: 'center_divider',
      width: 0.14,
      points: [
        { x: intersectionBox.minX - 1.6, z: intCenter.z },
        { x: intersectionBox.minX - 4.8, z: intCenter.z },
      ],
    },
  );

  // 4 cột đèn tín hiệu đặt ngoài 4 góc lòng ngã tư, không chắn mặt đường
  const poles: TrafficLightPoleSpec[] = [
    {
      id: 'tl_ne_pass1',
      axis: 'NS',
      position: { x: intersectionBox.maxX + 0.9, z: intersectionBox.minZ - 0.9 },
      yaw: 0, // quay về Nam đón lượt 1 (S→N)
      directionLabel: 'Đi thẳng',
      passIndex: 1,
    },
    {
      id: 'tl_nw_pass2',
      axis: 'EW',
      position: { x: intersectionBox.minX - 0.9, z: intersectionBox.minZ - 0.9 },
      yaw: Math.PI * 0.5, // quay về Đông đón lượt 2 (E→W)
      directionLabel: 'Đi thẳng',
      passIndex: 2,
    },
    {
      id: 'tl_se_pass3',
      axis: 'NS',
      position: { x: intersectionBox.maxX + 0.9, z: intersectionBox.maxZ + 0.9 },
      yaw: Math.PI, // quay về Bắc đón lượt 3 (N→E)
      directionLabel: 'Rẽ trái',
      passIndex: 3,
    },
    {
      id: 'tl_sw_pass4',
      axis: 'EW',
      position: { x: intersectionBox.minX - 0.9, z: intersectionBox.maxZ + 0.9 },
      yaw: -Math.PI * 0.5, // quay về Tây đón lượt 4 (W→S)
      directionLabel: 'Rẽ phải',
      passIndex: 4,
    },
  ];

  const intersection: IntersectionSpec = {
    center: intCenter,
    armHalfLength: 7.6,
    roadWidth: intW,
    cornerRadius: 1.6,
    defaultCycle: { ...DEFAULT_TRAFFIC_LIGHT_CYCLE },
    poles,
    passes,
  };

  signs.push(
    {
      id: 'sign_b5_tl_south',
      stationId: 'nga_tu',
      kind: 'traffic_signal',
      position: { x: intersectionBox.maxX + 1.4, z: intersectionBox.maxZ + 3.0 },
      yaw: 0,
    },
    {
      id: 'sign_b5_dir_straight',
      stationId: 'nga_tu',
      kind: 'dir_straight',
      position: { x: intersectionBox.maxX + 1.4, z: intersectionBox.maxZ + 5.2 },
      yaw: 0,
    },
    {
      id: 'sign_b5_header',
      stationId: 'nga_tu',
      kind: 'station_header',
      position: { x: intersectionBox.minX - 1.8, z: intersectionBox.maxZ + 2.6 },
      yaw: 0,
      label: 'BÀI 5: NGÃ TƯ ĐÈN',
      sublabel: '4 lượt: Thẳng · Thẳng · Trái · Phải',
    },
  );

  const pass1 = passes[0];
  const station5: StationBlock = {
    order: 5,
    id: 'nga_tu',
    name: tenBaiMap.nga_tu,
    shortName: SHORT_NAMES.nga_tu,
    entryPose: { ...pass1.entryPose },
    exitPose: { ...pass1.exitPose },
    spawnPose: shiftAlong(pass1.entryPose, pass1.entryPose.yaw, -1.8) as Pose2D & { yaw: number },
    entryGate: pass1.entryGate,
    exitGate: pass1.exitGate,
    bounds: intersectionBox,
    measuredDimensions: {
      rongDuong2Chieu: intW,
      banKinhGoc: intersection.cornerRadius,
      soLuotQua: passes.length,
    },
    annotations: [
      {
        label: `Ngã tư ${intW.toFixed(1)} m`,
        a: { x: intersectionBox.minX, z: intersectionBox.minZ - 2.6 },
        b: { x: intersectionBox.maxX, z: intersectionBox.minZ - 2.6 },
        meters: intW,
      },
    ],
    referencePath: pass1.pathPoints,
  };
  station5.spawnPose = {
    x: shiftAlong(pass1.entryPose, pass1.entryPose.yaw, -2.0).x,
    z: shiftAlong(pass1.entryPose, pass1.entryPose.yaw, -2.0).z,
    yaw: pass1.entryPose.yaw,
  };

  // --- BÀI 6: QUA ĐƯỜNG VÒNG QUANH CO (CHỮ S) ---
  const Bqc = Number((2.2 * b).toFixed(3));
  const Rn = Number((Rqv + 1.2).toFixed(3));
  const Rtr = Number((Rn - Bqc).toFixed(3));
  const Sqc = Number((Rn + Rtr).toFixed(3));

  const activeS = pickSRoadForClass(map, cls);
  const cleanSCurves = new Map<string, CleanSCurveResult>();
  for (const sr of map.sRoads) {
    const cfg = S_CURVE_CONFIGS.find((c) => c.id === sr.id);
    if (!cfg) continue;
    const cleaned = buildCleanSCurve(sr, cfg, grassById, Math.max(1.55, Bqc * 0.5));
    cleanSCurves.set(sr.id, cleaned);
    // Dải bê tông chữ S sạch, ôm kín mép cỏ & bó vỉa (không còn bướu xám lồi ra hành lang nhựa)
    concretePolygons.push({ outer: cleaned.concreteOuter });

    // Vạch giới hạn 2 mép đường chữ S nằm hoàn toàn trong lòng đường (không bao giờ cắt vào cỏ/bó vỉa)
    const isAct = sr.id === activeS.id;
    const targetList = isAct ? limitLines : auxiliaryMarkings;
    if (cleaned.limitLeft.length >= 2) {
      targetList.push({
        id: `s_lim_${sr.id}_l`,
        stationId: 'quanh_co',
        kind: 'limit',
        width: limitW,
        points: cleaned.limitLeft,
      });
    }
    if (cleaned.limitRight.length >= 2) {
      targetList.push({
        id: `s_lim_${sr.id}_r`,
        stationId: 'quanh_co',
        kind: 'limit',
        width: limitW,
        points: cleaned.limitRight,
      });
    }
  }

  const activeCleanS = cleanSCurves.get(activeS.id) ?? [...cleanSCurves.values()][0];
  const st6Entry: Pose2D = activeCleanS.entryPose;
  const st6Exit: Pose2D = activeCleanS.exitPose;
  const st6Spawn: Pose2D = activeCleanS.spawnPose;
  const sMedial = activeCleanS.medialPoints;

  signs.push(
    {
      id: 'sign_b6_header',
      stationId: 'quanh_co',
      kind: 'station_header',
      position: { x: -1.9, z: -38.8 },
      yaw: Math.PI,
      label: 'BÀI 6: QUANH CO CHỮ S',
      sublabel: `Bqc = ${Bqc.toFixed(2)} m`,
    },
    // Biển phân hạng cửa vào 4 đường chữ S (B, C, D, E)
    {
      id: 'sign_cls_b6_B',
      stationId: 'quanh_co',
      kind: 'class_lane',
      position: { x: -6.0, z: -38.6 },
      yaw: Math.PI,
      label: 'HẠNG B',
      sublabel: 'Quanh co chữ S',
    },
    {
      id: 'sign_cls_b6_C',
      stationId: 'quanh_co',
      kind: 'class_lane',
      position: { x: 2.6, z: -38.6 },
      yaw: Math.PI,
      label: 'HẠNG C',
      sublabel: 'Quanh co chữ S',
    },
    {
      id: 'sign_cls_b6_D',
      stationId: 'quanh_co',
      kind: 'class_lane',
      position: { x: 22.0, z: -38.6 },
      yaw: Math.PI,
      label: 'HẠNG D',
      sublabel: 'Quanh co chữ S',
    },
    {
      id: 'sign_cls_b6_E',
      stationId: 'quanh_co',
      kind: 'class_lane',
      position: { x: 31.2, z: -38.6 },
      yaw: Math.PI,
      label: 'HẠNG E',
      sublabel: 'Quanh co chữ S',
    },
  );

  const station6: StationBlock = {
    order: 6,
    id: 'quanh_co',
    name: tenBaiMap.quanh_co,
    shortName: SHORT_NAMES.quanh_co,
    entryPose: st6Entry,
    exitPose: st6Exit,
    spawnPose: st6Spawn,
    entryGate: makeGate('gate_in_b6', 'quanh_co', st6Entry, st6Entry.yaw, 3.8),
    exitGate: makeGate('gate_out_b6', 'quanh_co', st6Exit, st6Exit.yaw, 3.8),
    bounds: { minX: -5.95, maxX: 57.9, minZ: -39.4, maxZ: -11.4 },
    measuredDimensions: { Bqc, Rn, Rtr, Sqc, gocNoiTamDo: 45 },
    annotations: [
      {
        label: `Chữ S rộng ${activeCleanS.minClearWidth.toFixed(1)} m`,
        a: sMedial[Math.floor(sMedial.length * 0.45)],
        b: sMedial[Math.floor(sMedial.length * 0.55)],
        meters: Number(activeCleanS.minClearWidth.toFixed(2)),
      },
    ],
    referencePath: activeCleanS.drivePath.map((p) => ({ ...p })),
  };

  // --- BÀI 7: GHÉP XE DỌC VÀO NƠI ĐỖ (góc Tây Bắc, bãi bê tông zone7 mở cửa phía Bắc ra đường biên trên) ---
  const Ld = Number((a + 1.0).toFixed(3));
  const Rd = Number((b + 0.6).toFixed(3));
  const Ed = Number((1.2 * a).toFixed(3));

  // Mặc định Hạng B vào đúng chuồng đầu tiên phía Tây (zone7_pad1/2 - Hạng B); Hạng C/D/E dùng chuồng phía Đông (zone7_pad5/6).
  const useWestBay = options.ghepDocBay ? options.ghepDocBay === 'B' : cls === 'B';
  const b7OpeningX = useWestBay ? -47.47 : -20.667;
  // Căn tâm hành lang cách đúng Ed/2 về phía Tây so với miệng chuồng để Autopilot & người tập mở góc 45° chuẩn xác
  const b7CorridorX = Number((b7OpeningX - Ed * 0.5).toFixed(3));
  const b7BayCenterZ = useWestBay ? -28.25 : -26.93;
  // Đầu xe khi đỗ gọn quay ra hành lang (-X, yaw = -PI/2); đuôi xe lùi về phía Đông (+X)
  const b7BayYaw = -Math.PI * 0.5;
  const b7BayCenter: Vec2 = { x: b7OpeningX + Ld * 0.5, z: b7BayCenterZ };
  const b7Corners = makeCcwRectCorners(b7BayCenter, b7BayYaw, Ld, Rd);

  const ghepDocZone: ParkingZoneSpec = {
    id: 'pz_b7_ghep_doc',
    stationId: 'ghep_doc',
    center: b7BayCenter,
    yaw: b7BayYaw,
    length: Ld,
    width: Rd,
    corners: b7Corners,
  };
  parkingZones.push(ghepDocZone);

  // Vạch giới hạn 3 cạnh chuồng ghép dọc (mở cửa phía -X về hành lang)
  const b7BackX = b7OpeningX + Ld;
  const b7NorthZ = b7BayCenterZ - Rd * 0.5;
  const b7SouthZ = b7BayCenterZ + Rd * 0.5;
  limitLines.push({
    id: 'b7_bay_u',
    stationId: 'ghep_doc',
    kind: 'limit',
    width: limitW,
    points: [
      { x: b7OpeningX, z: b7NorthZ },
      { x: b7BackX, z: b7NorthZ },
      { x: b7BackX, z: b7SouthZ },
      { x: b7OpeningX, z: b7SouthZ },
    ],
  });

  // Vạch trang trí cho ô đỗ dọc phụ còn lại trên bãi zone7
  const auxBayOpenX = useWestBay ? -20.667 : -47.47;
  const auxBayZ = useWestBay ? -26.93 : -28.25;
  auxiliaryMarkings.push({
    id: 'b7_aux_bay',
    stationId: 'ghep_doc',
    kind: 'limit',
    width: limitW,
    points: [
      { x: auxBayOpenX, z: auxBayZ - Rd * 0.5 },
      { x: auxBayOpenX + Ld, z: auxBayZ - Rd * 0.5 },
      { x: auxBayOpenX + Ld, z: auxBayZ + Rd * 0.5 },
      { x: auxBayOpenX, z: auxBayZ + Rd * 0.5 },
    ],
  });

  signs.push(
    {
      id: 'sign_b7_parking',
      stationId: 'ghep_doc',
      kind: 'parking',
      position: { x: b7BackX + 1.0, z: b7BayCenterZ },
      yaw: -Math.PI * 0.5,
    },
    {
      id: 'sign_b7_header',
      stationId: 'ghep_doc',
      kind: 'station_header',
      position: { x: b7CorridorX - 4.2, z: -38.6 },
      yaw: Math.PI,
      label: 'BÀI 7: GHÉP DỌC',
      sublabel: `Ld = ${Ld.toFixed(2)} m · Rd = ${Rd.toFixed(2)} m`,
    },
    // Biển phân hạng rõ cho chuồng Ghép dọc Hạng B (đầu tiên phía Tây) và Hạng C (phía Đông)
    {
      id: 'sign_cls_b7_B',
      stationId: 'ghep_doc',
      kind: 'class_lane',
      position: { x: -46.8, z: -38.6 },
      yaw: Math.PI,
      label: 'HẠNG B',
      sublabel: 'Ghép dọc',
    },
    {
      id: 'sign_cls_b7_C',
      stationId: 'ghep_doc',
      kind: 'class_lane',
      position: { x: -19.8, z: -38.6 },
      yaw: Math.PI,
      label: 'HẠNG C',
      sublabel: 'Ghép dọc',
    },
  );

  // Trên sơ đồ SVG, bãi zone7 mở cửa phía Bắc (z = -38..-42) và bịt cỏ phía Nam:
  // Xe tiến từ Bắc xuống Nam (yaw = 0) -> chuồng nằm bên TRÁI (+X) đúng chuẩn QCVN, sau khi đỗ xong quay ra phía Bắc (yaw = PI)
  const b7ApproachX = Number((b7OpeningX - (b * 0.5 + 0.34)).toFixed(3));
  const st7Entry: Pose2D = { x: b7CorridorX, z: -37.2, yaw: 0 };
  const st7Spawn: Pose2D = { x: b7ApproachX, z: -36.5, yaw: 0 };
  const st7Exit: Pose2D = { x: b7CorridorX - 1.2, z: -36.4, yaw: Math.PI };
  const station7: StationBlock = {
    order: 7,
    id: 'ghep_doc',
    name: tenBaiMap.ghep_doc,
    shortName: SHORT_NAMES.ghep_doc,
    entryPose: st7Entry,
    exitPose: st7Exit,
    spawnPose: st7Spawn,
    entryGate: makeGate('gate_in_b7', 'ghep_doc', st7Entry, st7Entry.yaw, Math.min(6.4, Ed + 1.2)),
    exitGate: makeGate('gate_out_b7', 'ghep_doc', st7Exit, st7Exit.yaw, Math.min(6.4, Ed + 1.2)),
    bounds: { minX: -55.6, maxX: -12.4, minZ: -39.4, maxZ: -14.6 },
    measuredDimensions: { Ld, Rd, Ed },
    annotations: [
      {
        label: `Ld ${Ld.toFixed(2)} m`,
        a: { x: b7OpeningX, z: b7NorthZ - 0.6 },
        b: { x: b7BackX, z: b7NorthZ - 0.6 },
        meters: Ld,
      },
      {
        label: `Rd ${Rd.toFixed(2)} m`,
        a: { x: b7BackX + 0.6, z: b7NorthZ },
        b: { x: b7BackX + 0.6, z: b7SouthZ },
        meters: Rd,
      },
    ],
    referencePath: [
      { x: b7CorridorX, z: st7Entry.z },
      { x: b7CorridorX, z: b7BayCenterZ },
      { x: st7Exit.x, z: st7Exit.z },
    ],
  };

  // --- BÀI 8: TẠM DỪNG Ở CHỖ CÓ ĐƯỜNG SẮT CHẠY QUA (đường biên phải trên, hướng Bắc -Z) ---
  const b8StopLine = makeStopLine(
    'stop_b8_rail',
    'duong_sat',
    railCrossing.stopLineCenter,
    railYaw,
    railCrossing.roadWidth,
  );
  stopLines.push(b8StopLine);
  stopGuides.push(makeStopGuide('sg_b8_rail', 'duong_sat', b8StopLine, fenceBounds, 'right', rearWheelGuideOffset));
  signs.push(
    {
      id: 'sign_b8_unguarded',
      stationId: 'duong_sat',
      kind: 'rail_unguarded',
      position: { x: 63.0, z: railCrossing.stopLineCenter.z + 3.2 },
      yaw: 0,
    },
    {
      id: 'sign_b8_stop',
      stationId: 'duong_sat',
      kind: 'stop',
      position: { x: 63.0, z: railCrossing.stopLineCenter.z },
      yaw: 0,
    },
    {
      id: 'sign_b8_cross',
      stationId: 'duong_sat',
      kind: 'rail_cross',
      position: { x: 63.0, z: railCrossing.center.z + 1.8 },
      yaw: 0,
    },
    {
      id: 'sign_b8_header',
      stationId: 'duong_sat',
      kind: 'station_header',
      position: { x: 63.0, z: -19.2 },
      yaw: 0,
      label: 'BÀI 8: ĐƯỜNG SẮT',
      sublabel: '2 bánh sau cán vạch vàng',
    },
  );

  const st8Entry: Pose2D = { x: 60.4, z: -16.5, yaw: Math.PI };
  const st8Spawn: Pose2D = { x: 60.4, z: -17.0, yaw: Math.PI };
  const st8Exit: Pose2D = { x: 60.4, z: -35.8, yaw: Math.PI };
  const station8: StationBlock = {
    order: 8,
    id: 'duong_sat',
    name: tenBaiMap.duong_sat,
    shortName: SHORT_NAMES.duong_sat,
    entryPose: st8Entry,
    exitPose: st8Exit,
    spawnPose: st8Spawn,
    entryGate: makeGate('gate_in_b8', 'duong_sat', st8Entry, st8Entry.yaw, railCrossing.roadWidth + 0.4),
    exitGate: makeGate('gate_out_b8', 'duong_sat', st8Exit, st8Exit.yaw, railCrossing.roadWidth + 0.4),
    bounds: { minX: 58.3, maxX: 63.2, minZ: -36.5, maxZ: -17.0 },
    measuredDimensions: {
      cachRayNgoaiCung: railStopDist,
      khoDuongSat: railGauge,
    },
    annotations: [
      {
        label: `Cách ray ${railStopDist.toFixed(1)} m`,
        a: { x: 62.6, z: railCrossing.stopLineCenter.z },
        b: { x: 62.6, z: railCrossing.center.z + railGauge * 0.5 },
        meters: railStopDist,
      },
    ],
    referencePath: [
      { x: 60.4, z: st8Entry.z },
      { x: 60.4, z: railCrossing.stopLineCenter.z },
      { x: 60.4, z: railCrossing.center.z },
      { x: 60.4, z: st8Exit.z },
    ],
  };

  // --- BÀI 9: THAY ĐỔI SỐ TRÊN ĐƯỜNG BẰNG (đường biên Bắc, đi Đông → Tây yaw = -PI/2, dài >= 100 m) ---
  const st9Entry: Pose2D = { x: 56.0, z: -42.0, yaw: -Math.PI * 0.5 };
  const st9Spawn: Pose2D = { x: 54.0, z: -42.0, yaw: -Math.PI * 0.5 };
  const st9Exit: Pose2D = { x: -52.0, z: -42.0, yaw: -Math.PI * 0.5 };
  const b9Len = st9Entry.x - st9Exit.x; // 108 m >= 100 m
  const b9Dist1 = Math.max(doiSoRule.bien_1_cach_dau_toi_thieu_m, 22);
  const b9Dist12 = doiSoRule.bien_1_den_bien_2_m; // 25 m
  const b9Dist23 = doiSoRule.bien_2_den_bien_3_m; // 25 m
  const b9SpeedKmh = classRule.doi_so.kmh_tren;

  const b9Sign1X = st9Entry.x - b9Dist1; // 34,0
  const b9Sign2X = b9Sign1X - b9Dist12; // 9,0
  const b9Sign3X = b9Sign2X - b9Dist23; // -16,0
  const b9SignZ = -45.3; // lề phải theo chiều đi Tây, gọn trong hàng rào minZ = -46,8

  signs.push(
    {
      id: 'sign_b9_header',
      stationId: 'doi_so',
      kind: 'station_header',
      position: { x: 52.0, z: b9SignZ },
      yaw: Math.PI * 0.5,
      label: 'BÀI 9: ĐỔI SỐ ĐƯỜNG BẰNG',
      sublabel: `Tăng số · > ${b9SpeedKmh} km/h`,
    },
    {
      id: 'sign_b9_1_start',
      stationId: 'doi_so',
      kind: 'shift_start',
      position: { x: b9Sign1X, z: b9SignZ },
      yaw: Math.PI * 0.5,
      label: 'Tăng số · Tăng tốc',
    },
    {
      id: 'sign_b9_2_min',
      stationId: 'doi_so',
      kind: 'speed_min',
      position: { x: b9Sign2X, z: b9SignZ },
      yaw: Math.PI * 0.5,
      numericValue: b9SpeedKmh,
      label: `Tối thiểu ${b9SpeedKmh} km/h`,
    },
    {
      id: 'sign_b9_3_max',
      stationId: 'doi_so',
      kind: 'speed_max',
      position: { x: b9Sign3X, z: b9SignZ },
      yaw: Math.PI * 0.5,
      numericValue: b9SpeedKmh,
      label: `Tối đa ${b9SpeedKmh} km/h`,
    },
  );
  roadArrows.push(
    { position: { x: 42.0, z: -42.0 }, yaw: -Math.PI * 0.5, kind: 'straight' },
    { position: { x: -30.0, z: -42.0 }, yaw: -Math.PI * 0.5, kind: 'straight' },
  );

  const station9: StationBlock = {
    order: 9,
    id: 'doi_so',
    name: tenBaiMap.doi_so,
    shortName: SHORT_NAMES.doi_so,
    entryPose: st9Entry,
    exitPose: st9Exit,
    spawnPose: st9Spawn,
    entryGate: makeGate('gate_in_b9', 'doi_so', st9Entry, st9Entry.yaw, 5.2),
    exitGate: makeGate('gate_out_b9', 'doi_so', st9Exit, st9Exit.yaw, 5.2),
    bounds: { minX: -59.2, maxX: 61.6, minZ: -44.4, maxZ: -40.0 },
    measuredDimensions: {
      duongThangDai: b9Len,
      bien1CachDau: b9Dist1,
      bien1DenBien2: b9Dist12,
      bien2DenBien3: b9Dist23,
      tocDoBienKmh: b9SpeedKmh,
    },
    annotations: [
      {
        label: '25 m',
        a: { x: b9Sign1X, z: -44.2 },
        b: { x: b9Sign2X, z: -44.2 },
        meters: b9Dist12,
      },
      {
        label: '25 m',
        a: { x: b9Sign2X, z: -44.2 },
        b: { x: b9Sign3X, z: -44.2 },
        meters: b9Dist23,
      },
    ],
    referencePath: [
      { x: st9Entry.x, z: -42.0 },
      { x: b9Sign1X, z: -42.0 },
      { x: b9Sign2X, z: -42.0 },
      { x: b9Sign3X, z: -42.0 },
      { x: st9Exit.x, z: -42.0 },
    ],
  };

  // --- BÀI 10: GHÉP XE NGANG VÀO NƠI ĐỖ (2 ô bê tông lõm dọc mép Nam đường ngang) ---
  const Lg = Number(((cls === 'B' ? 1.5 : 5 / 3) * a).toFixed(3));
  const Rg = Number((1.25 * b).toFixed(3));

  const pad10A = map.concretePads.find((p) => p.id === 'zone10_pad1')?.bounds ?? {
    minX: -51.6,
    maxX: -38.2,
    minZ: -6.6,
    maxZ: -4.4,
  };
  const pad10B = map.concretePads.find((p) => p.id === 'zone10_pad2')?.bounds ?? {
    minX: -34.8,
    maxX: -21.6,
    minZ: -6.6,
    maxZ: -4.4,
  };
  const activePad10 = ghepNgangBay === 1 ? pad10A : pad10B;
  const auxPad10 = ghepNgangBay === 1 ? pad10B : pad10A;

  // Xe đi về Đông (+X, yaw = +PI/2) trên đường ngang -> ô ghép ngang nằm bên PHẢI (+Z)
  const b10BayYaw = Math.PI * 0.5;
  const b10CenterX = (activePad10.minX + activePad10.maxX) * 0.5;
  const b10OuterZ = activePad10.minZ; // -6,6 (mép tiếp giáp đường ngang)
  const b10CenterZ = b10OuterZ + Rg * 0.5;
  const b10Corners = makeCcwRectCorners({ x: b10CenterX, z: b10CenterZ }, b10BayYaw, Lg, Rg);

  const ghepNgangZone: ParkingZoneSpec = {
    id: 'pz_b10_ghep_ngang',
    stationId: 'ghep_ngang',
    center: { x: b10CenterX, z: b10CenterZ },
    yaw: b10BayYaw,
    length: Lg,
    width: Rg,
    corners: b10Corners,
  };
  parkingZones.push(ghepNgangZone);

  // Vạch giới hạn 3 cạnh chuồng ghép ngang (mở phía Bắc -Z ra đường ngang)
  const b10LeftX = b10CenterX - Lg * 0.5;
  const b10RightX = b10CenterX + Lg * 0.5;
  const b10BackZ = b10OuterZ + Rg;
  limitLines.push({
    id: 'b10_bay_u',
    stationId: 'ghep_ngang',
    kind: 'limit',
    width: limitW,
    points: [
      { x: b10LeftX, z: b10OuterZ },
      { x: b10LeftX, z: b10BackZ },
      { x: b10RightX, z: b10BackZ },
      { x: b10RightX, z: b10OuterZ },
    ],
  });

  // Vạch giới hạn phụ cho ô ghép ngang thứ 2
  const aux10Cx = (auxPad10.minX + auxPad10.maxX) * 0.5;
  auxiliaryMarkings.push({
    id: 'b10_aux_bay',
    stationId: 'ghep_ngang',
    kind: 'limit',
    width: limitW,
    points: [
      { x: aux10Cx - Lg * 0.5, z: auxPad10.minZ },
      { x: aux10Cx - Lg * 0.5, z: auxPad10.minZ + Rg },
      { x: aux10Cx + Lg * 0.5, z: auxPad10.minZ + Rg },
      { x: aux10Cx + Lg * 0.5, z: auxPad10.minZ },
    ],
  });

  signs.push(
    {
      id: 'sign_b10_parking',
      stationId: 'ghep_ngang',
      kind: 'parking',
      position: { x: b10CenterX, z: b10BackZ + 1.2 },
      yaw: -Math.PI * 0.5,
    },
    {
      id: 'sign_b10_header',
      stationId: 'ghep_ngang',
      kind: 'station_header',
      position: { x: b10LeftX - 2.2, z: -2.2 },
      yaw: -Math.PI * 0.5,
      label: 'BÀI 10: GHÉP NGANG',
      sublabel: `Lg = ${Lg.toFixed(2)} m · Rg = ${Rg.toFixed(2)} m`,
    },
    {
      id: 'sign_cls_b10_1',
      stationId: 'ghep_ngang',
      kind: 'class_lane',
      position: { x: -50.8, z: -2.2 },
      yaw: -Math.PI * 0.5,
      label: 'HẠNG B',
      sublabel: 'Ghép ngang 1',
    },
    {
      id: 'sign_cls_b10_2',
      stationId: 'ghep_ngang',
      kind: 'class_lane',
      position: { x: -34.2, z: -2.2 },
      yaw: -Math.PI * 0.5,
      label: 'HẠNG B',
      sublabel: 'Ghép ngang 2',
    },
  );

  const st10Entry: Pose2D = { x: -53.8, z: -8.6, yaw: Math.PI * 0.5 };
  const st10Spawn: Pose2D = {
    x: ghepNgangBay === 1 ? -53.5 : -42.0,
    z: -8.6,
    yaw: Math.PI * 0.5,
  };
  // Đặt cổng ra Bài 10 gọn trước cổng vào Ngã tư Lượt 4 (x = -21,4) để có đoạn chuyển làn mượt vào làn phải
  const st10Exit: Pose2D = {
    x: ghepNgangBay === 1 ? -27.5 : -22.2,
    z: -8.6,
    yaw: Math.PI * 0.5,
  };
  const station10: StationBlock = {
    order: 10,
    id: 'ghep_ngang',
    name: tenBaiMap.ghep_ngang,
    shortName: SHORT_NAMES.ghep_ngang,
    entryPose: st10Entry,
    exitPose: st10Exit,
    spawnPose: st10Spawn,
    entryGate: makeGate('gate_in_b10', 'ghep_ngang', st10Entry, st10Entry.yaw, 5.4),
    exitGate: makeGate('gate_out_b10', 'ghep_ngang', st10Exit, st10Exit.yaw, 5.4),
    bounds: { minX: -55.8, maxX: ghepNgangBay === 1 ? -26.5 : -21.8, minZ: -12.2, maxZ: 3.0 },
    measuredDimensions: { Lg, Rg },
    annotations: [
      {
        label: `Lg ${Lg.toFixed(2)} m`,
        a: { x: b10LeftX, z: b10BackZ + 0.5 },
        b: { x: b10RightX, z: b10BackZ + 0.5 },
        meters: Lg,
      },
      {
        label: `Rg ${Rg.toFixed(2)} m`,
        a: { x: b10RightX + 0.5, z: b10OuterZ },
        b: { x: b10RightX + 0.5, z: b10BackZ },
        meters: Rg,
      },
    ],
    referencePath: [
      { x: st10Entry.x, z: -8.6 },
      { x: b10CenterX, z: -8.6 },
      { x: st10Exit.x, z: -8.6 },
    ],
  };

  // --- BÀI 11: KẾT THÚC (trên đường ngang bờ Nam của đảo Bài 10 ghép ngang, giữa zone10_co1 z=3,0 và zone4_co6 z=9,0, đi hướng Tây yaw=-PI/2) ---
  const st11Entry: Pose2D = { x: -16.5, z: 6.0, yaw: -Math.PI * 0.5 };
  const st11Spawn: Pose2D = { x: -24.0, z: 6.0, yaw: -Math.PI * 0.5 };
  const st11Exit: Pose2D = { x: -48.5, z: 6.0, yaw: -Math.PI * 0.5 };
  const b11StopLine = makeStopLine('stop_b11_finish', 'ket_thuc', { x: -48.5, z: 6.0 }, -Math.PI * 0.5, 5.4);
  stopLines.push(b11StopLine);
  roadTexts.push({
    text: 'KẾT THÚC',
    position: { x: -44.8, z: 6.0 },
    yaw: -Math.PI * 0.5,
    width: 3.8,
    length: 1.5,
  });
  roadArrows.push(
    { position: { x: -24.0, z: 6.0 }, yaw: -Math.PI * 0.5, kind: 'straight' },
    { position: { x: -36.5, z: 6.0 }, yaw: -Math.PI * 0.5, kind: 'straight' },
  );
  signs.push({
    id: 'sign_b11_header',
    stationId: 'ket_thuc',
    kind: 'station_header',
    position: { x: -48.5, z: 2.3 },
    yaw: Math.PI * 0.5,
    label: 'BÀI 11: KẾT THÚC',
    sublabel: 'Bật xi-nhan phải qua vạch',
  });

  const station11: StationBlock = {
    order: 11,
    id: 'ket_thuc',
    name: tenBaiMap.ket_thuc,
    shortName: SHORT_NAMES.ket_thuc,
    entryPose: st11Entry,
    exitPose: st11Exit,
    spawnPose: st11Spawn,
    entryGate: makeGate('gate_in_b11', 'ket_thuc', st11Entry, st11Entry.yaw, 5.6),
    exitGate: makeGate('gate_out_b11', 'ket_thuc', st11Exit, st11Exit.yaw, 5.6),
    bounds: { minX: -53.5, maxX: -15.5, minZ: 3.1, maxZ: 8.9 },
    measuredDimensions: {
      chieuRongLan: 5.4,
      vachDungRong: chungRule.de_xuat_vach_dung_rong_m,
    },
    annotations: [],
    referencePath: [
      { x: st11Entry.x, z: 6.0 },
      { x: st11Exit.x, z: 6.0 },
    ],
  };

  // Kiểm tra đúng thứ tự 11 bài bắt buộc
  const stations: StationBlock[] = [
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
  ];
  for (let i = 0; i < SVG_STATION_ORDER.length; i++) {
    if (stations[i].id !== SVG_STATION_ORDER[i]) {
      throw new Error(`Thứ tự bài SVG không khớp tại vị trí ${i}: ${stations[i].id}`);
    }
  }

  // ===========================================================================
  // 5. CHỮ LÀN B/C/D/E, VẠCH TIM ĐỨT, VÙNG MẮT VÕNG, BÃI CHỜ & 5 VÙNG NGUY HIỂM
  // ===========================================================================
  for (const ll of map.laneLetters) {
    roadTexts.push({
      text: ll.code,
      position: { ...ll.position },
      yaw: 0,
      width: 1.8,
      length: 1.8,
    });
  }

  // Vạch tim nét đứt chi tiết trên toàn bộ các trục đường chính & đường biên
  dashedLines.push(
    [
      { x: -56.0, z: 44.8 },
      { x: -24.5, z: 44.8 },
    ],
    [
      { x: 40.5, z: 44.8 },
      { x: 56.5, z: 44.8 },
    ],
    [
      { x: -56.0, z: -42.0 },
      { x: 58.0, z: -42.0 },
    ],
    [
      { x: -56.0, z: -9.2 },
      { x: -26.0, z: -9.2 },
    ],
    [
      { x: 8.0, z: -9.2 },
      { x: 58.0, z: -9.2 },
    ],
    [
      { x: -9.6, z: -39.0 },
      { x: -9.6, z: -25.0 },
    ],
    [
      { x: -9.6, z: 6.5 },
      { x: -9.6, z: 33.5 },
    ],
    // Đường biên phải (Đông) & đường biên trái (Tây) & đường Bài 11 Kết thúc
    [
      { x: 58.6, z: 41.0 },
      { x: 58.6, z: -6.0 },
    ],
    [
      { x: -58.2, z: -39.0 },
      { x: -58.2, z: 41.0 },
    ],
    [
      { x: -14.0, z: 6.0 },
      { x: -46.5, z: 6.0 },
    ],
  );
  // Bổ sung mũi tên dẫn hướng dọc các tuyến biên & đoạn sau dốc cầu
  roadArrows.push(
    { position: { x: 48.0, z: 44.8 }, yaw: Math.PI * 0.5, kind: 'straight' },
    { position: { x: 58.6, z: 36.0 }, yaw: Math.PI, kind: 'straight' },
    { position: { x: 58.6, z: 18.0 }, yaw: Math.PI, kind: 'straight' },
    { position: { x: -58.2, z: -26.0 }, yaw: Math.PI, kind: 'straight' },
    { position: { x: -58.2, z: 22.0 }, yaw: 0, kind: 'straight' },
  );

  // Vùng vạch chéo bên trái Bài 10 và sát góc phải ngã tư (theo mô tả mục 6 HUONG_DAN_MAP_SVG.md)
  hatchedZones.push(
    {
      id: 'hatch_left_b10',
      center: { x: -55.2, z: -1.8 },
      yaw: 0,
      width: 2.2,
      length: 6.0,
    },
    {
      id: 'hatch_east_nt',
      center: { x: -4.2, z: -6.4 },
      yaw: 0,
      width: 2.4,
      length: 2.0,
    },
  );

  // Đinh phản quang dẫn hướng dọc tim đường chính (nhẹ gọn, không gây vướng)
  for (let x = -48; x <= 48; x += 12) {
    guideLights.push({ x, z: -42.0 });
  }
  for (let x = 2; x <= 50; x += 12) {
    guideLights.push({ x, z: -9.6 });
  }

  // Bãi xe chờ sát hạch góc Tây Nam khớp đúng `zone11_pad1` của sơ đồ SVG
  const pad11 = map.concretePads.find((p) => p.id === 'zone11_pad1')?.bounds;
  const waitingLot: RectBox = pad11
    ? {
        minX: pad11.minX + 0.4,
        maxX: pad11.maxX - 0.4,
        minZ: pad11.minZ + 6.5,
        maxZ: pad11.maxZ - 6.0,
      }
    : { minX: -45.6, maxX: -31.6, minZ: 25.0, maxZ: 36.0 };

  // 5 vị trí tình huống nguy hiểm đặt hoàn toàn ngoài khung 11 bài, nằm trên mặt đường nối
  const hazardZones: HazardZoneSpec[] = [
    { id: 'hz_1', position: { x: 58.4, z: 39.2 }, yaw: Math.PI, triggerRadius: 4.5 },
    { id: 'hz_2', position: { x: -9.4, z: -27.0 }, yaw: Math.PI, triggerRadius: 4.5 },
    { id: 'hz_3', position: { x: 24.0, z: -9.6 }, yaw: -Math.PI * 0.5, triggerRadius: 4.5 },
    { id: 'hz_4', position: { x: 46.0, z: -9.6 }, yaw: Math.PI * 0.5, triggerRadius: 4.5 },
    { id: 'hz_5', position: { x: -58.2, z: -26.0 }, yaw: 0, triggerRadius: 4.5 },
  ];

  // ===========================================================================
  // 6. BÓ VỈA THEO VIỀN CỎ ĐÃ LÀM MƯỢT & TUYẾN THAM CHIẾU 11 BÀI BÁM ĐÚNG MẶT ĐƯỜNG SVG
  // ===========================================================================
  const curbLines: CurbLine[] = includeCurbsFromGrass
    ? buildCurbsFromGrassPolygons(smoothedGrass, ramp, intersectionBox, curbHeight, curbWidth)
    : [];

  // Dựng tuyến chạy mẫu liên tục 11 bài bám 100% mặt đường & hành lang thực của sơ đồ SVG (không bao giờ cắt chéo cỏ!)
  const p1 = passes[0];
  const p2 = passes[1];
  const p3 = passes[2];
  const p4 = passes[3];
  const b6EntryX = activeCleanS.spawnPose.x;
  const b6ExitX = activeCleanS.exitPose.x;

  const referenceLoop: Vec2[] = [
    // Bài 1 -> Bài 2 -> Bài 3 -> thả dốc dài -> ôm rộng góc Đông Nam (x=60,0) để thẳng hàng hoàn toàn trước cửa vào Bài 4
    ...buildFilletedPolyline(
      [
        { x: st1Spawn.x, z: 44.8 },
        { x: 60.0, z: 44.8 },
        { x: 60.0, z: b4LaneCenterZ },
        { x: st4Entry.x, z: b4LaneCenterZ },
      ],
      3.2,
      8,
    ),
    // Bài 4 (làn hoạt động chữ Z)
    ...b4Path.slice(1),
    // Thoát Bài 4 -> rẽ phải lên đường dọc giữa (x=-9,2) -> Ngã tư Lượt 1 (Nam -> Bắc, đi thẳng)
    ...buildFilletedPolyline(
      [
        { x: st4Exit.x, z: b4StepZ },
        { x: p1.entryPose.x, z: b4StepZ },
        { x: p1.entryPose.x, z: p1.entryPose.z },
      ],
      2.8,
      6,
    ).slice(1),
    ...p1.pathPoints.slice(1),
    // Sau Ngã tư Lượt 1 -> qua mũi zone7_co1, mở rộng vòng cua trên đường biên Bắc (rộng 8 m > 2*Rmin) -> thẳng hướng Nam vào tâm cửa Bài 6
    ...buildFilletedPolyline(
      [
        { x: p1.exitPose.x, z: p1.exitPose.z },
        { x: -10.2, z: -37.2 },
        { x: -12.4, z: -41.2 },
        { x: -9.6, z: -43.0 },
        { x: -5.4, z: -42.2 },
        { x: b6EntryX, z: -38.8 },
        { x: b6EntryX, z: activeCleanS.spawnPose.z },
      ],
      1.6,
      6,
    ).slice(1),
    // Bài 6: đường vòng quanh co chữ S (hành lang vào -> tim chữ S -> hành lang ra)
    ...activeCleanS.drivePath.slice(1),
    // Thoát Bài 6 -> bo rẽ phải sớm về Tây gọn trên làn Bắc đường ngang (z <= -10,45) -> Ngã tư Lượt 2 (Đông -> Tây, đi thẳng)
    ...buildFilletedPolyline(
      [
        { x: b6ExitX, z: activeCleanS.exitPose.z },
        { x: b6ExitX - 0.8, z: -11.4 },
        { x: b6ExitX - 3.0, z: p2.entryPose.z - 0.15 },
        { x: p2.entryPose.x, z: p2.entryPose.z },
      ],
      1.6,
      6,
    ).slice(1),
    ...p2.pathPoints.slice(1),
    // Sau Ngã tư Lượt 2 -> chạy về biên Tây -> lên biên Bắc -> rẽ phải vào bãi Ghép dọc Bài 7
    ...buildFilletedPolyline(
      [
        { x: p2.exitPose.x, z: p2.exitPose.z },
        { x: -58.2, z: p2.exitPose.z },
        { x: -58.2, z: -42.0 },
        { x: b7CorridorX, z: -42.0 },
        { x: b7CorridorX, z: st7Entry.z },
        { x: b7CorridorX, z: b7BayCenterZ },
      ],
      2.8,
      6,
    ).slice(1),
    // Thoát bãi Ghép dọc Bài 7 quay ngược lên biên Bắc -> rẽ phải xuống trục giữa vào Ngã tư Lượt 3
    ...buildFilletedPolyline(
      [
        { x: st7Exit.x, z: b7BayCenterZ },
        { x: st7Exit.x, z: st7Exit.z },
        { x: st7Exit.x, z: -42.0 },
        { x: p3.entryPose.x, z: -42.0 },
        { x: p3.entryPose.x, z: p3.entryPose.z },
      ],
      2.6,
      6,
    ).slice(1),
    // Ngã tư Lượt 3 (Bắc -> Đông, rẽ trái)
    ...p3.pathPoints.slice(1),
    // Sau Ngã tư Lượt 3 -> chạy thẳng Đông trên làn Nam -> rẽ trái lên đường biên phải vào Bài 8 (Đường sắt)
    ...buildFilletedPolyline(
      [
        { x: p3.exitPose.x, z: p3.exitPose.z },
        { x: 60.4, z: p3.exitPose.z },
        { x: 60.4, z: st8Entry.z },
        { x: 60.4, z: st8Exit.z },
        { x: 60.4, z: -42.0 },
        { x: st9Entry.x, z: -42.0 },
      ],
      2.6,
      6,
    ).slice(1),
    // Bài 9 (Đổi số đường bằng, Đông -> Tây) -> rẽ trái xuống biên Tây -> ôm rộng sang làn Bài 10 (Ghép ngang)
    ...buildFilletedPolyline(
      [
        { x: st9Entry.x, z: -42.0 },
        { x: st9Exit.x, z: -42.0 },
        { x: -59.0, z: -42.0 },
        { x: -59.0, z: -10.4 },
        { x: -53.5, z: -8.6 },
        { x: st10Entry.x, z: -8.6 },
        { x: st10Exit.x, z: -8.6 },
        { x: p4.entryPose.x, z: p4.entryPose.z },
      ],
      2.6,
      6,
    ).slice(1),
    // Ngã tư Lượt 4 (Tây -> Nam, rẽ phải) -> giữ làn phải x = -10,85 xuống z = 6,0 rồi rẽ phải đi hướng Tây qua Bài 11 (Kết thúc ở bờ kia Bài 10)
    ...p4.pathPoints.slice(1),
    ...buildFilletedPolyline(
      [
        { x: p4.exitPose.x, z: p4.exitPose.z },
        { x: p4.exitPose.x, z: 6.0 },
        { x: st11Entry.x, z: 6.0 },
        { x: st11Exit.x, z: 6.0 },
        { x: -53.5, z: 6.0 },
      ],
      2.2,
      6,
    ).slice(1),
  ];

  const ground: GroundSampler = new CourseGround(ramp, fenceBounds);
  // Gắn toàn bộ đảo cỏ làm bờ lề cứng để xe không thể chạy xuyên qua bó vỉa lên cỏ
  ground.curbPolygons = smoothedGrass.map((g) => ({
    points: g.outer,
    margin: 0.05,
  }));

  return {
    cls,
    layoutKind: 'svg',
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
    ramp,
    intersection,
    signs,
    roadTexts,
    roadArrows,
    hazardZones,
    grassIslands: [],
    grassPolygons,
    concretePads,
    concretePolygons,
    auxiliaryRoads: [],
    auxiliaryCurbs: [],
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

/**
 * Hàm chọn bố cục sân thống nhất.
 * Mặc định giữ `'qcvn'` (gọi `buildCourse(cls)` nguyên bản trong `builder.ts`).
 * Truyền `{ layout: 'svg' }` để dựng sân theo sơ đồ `so-do-11-bai.svg`.
 */
export function createCourseLayout(
  cls: LicenseClass = 'B',
  options: CreateCourseOptions = {},
): CourseLayout {
  const layoutKind = options.layout ?? 'qcvn';
  if (layoutKind === 'svg') {
    return buildCourseFromSvg(cls, options);
  }
  const qcvn = buildCourse(cls);
  qcvn.layoutKind = 'qcvn';
  return qcvn;
}
