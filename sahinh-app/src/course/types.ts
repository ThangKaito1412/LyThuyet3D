import type { GroundSampler, LicenseClass } from '../core/types';

export interface Vec2 {
  x: number;
  z: number;
}

export interface Pose2D {
  x: number;
  z: number;
  /** Hướng đầu xe theo quy ước physics.ts: 0 = +Z, +PI/2 = +X, PI = -Z, -PI/2 = -X */
  yaw: number;
}

export interface RectBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export type StationId =
  | 'xuat_phat'
  | 'nguoi_di_bo'
  | 'doc'
  | 'vet_banh_vuong_goc'
  | 'nga_tu'
  | 'quanh_co'
  | 'ghep_doc'
  | 'ghep_ngang'
  | 'duong_sat'
  | 'doi_so'
  | 'ket_thuc';

export interface GateLine {
  id: string;
  stationId: StationId;
  passIndex?: number;
  a: Vec2;
  b: Vec2;
  /** Vector pháp tuyến theo chiều xe đi hợp lệ (độ dài 1) */
  normal: Vec2;
}

export interface LimitLine {
  id: string;
  stationId: StationId;
  kind: 'limit' | 'wheel_track' | 'center_divider';
  width: number;
  points: Vec2[];
}

export interface CurbLine {
  id: string;
  stationId: StationId | 'connector';
  height: number;
  width: number;
  points: Vec2[];
}

export interface StopLine {
  id: string;
  stationId: StationId;
  passIndex?: number;
  center: Vec2;
  yaw: number;
  roadWidth: number;
  lineWidth: number;
  /** Hướng xe tiến tới vạch dừng (đơn vị) */
  forward: Vec2;
}

export interface RoadSurface {
  id: string;
  width: number;
  points: Vec2[];
  isRamp?: boolean;
}

export interface CrosswalkSpec {
  id: string;
  stationId: StationId;
  center: Vec2;
  yaw: number;
  roadWidth: number;
  depth: number;
}

export interface WheelTrackZoneSpec {
  stationId: 'vet_banh_vuong_goc';
  /** Điểm bắt đầu và kết thúc dọc tim dải vệt bánh xe */
  start: Vec2;
  end: Vec2;
  forward: Vec2;
  width: number; // Bvb = B1 + 0.2
  length: number; // Lvb = a
}

export interface ParkingZoneSpec {
  id: string;
  stationId: 'ghep_doc' | 'ghep_ngang';
  /** Tâm ô đỗ */
  center: Vec2;
  /** Hướng đầu xe chuẩn khi đỗ gọn trong ô */
  yaw: number;
  /** Chiều dài dọc theo thân xe (Ld cho ghép dọc, Lg cho ghép ngang) */
  length: number;
  /** Chiều rộng ngang thân xe (Rd cho ghép dọc, Rg cho ghép ngang) */
  width: number;
  /** 4 góc ô đỗ theo chiều ngược kim đồng hồ */
  corners: [Vec2, Vec2, Vec2, Vec2];
}

export interface RailCrossingSpec {
  stationId: 'duong_sat';
  center: Vec2;
  yaw: number;
  roadWidth: number;
  railGauge: number;
  stopLineCenter: Vec2;
  distanceStopToOuterRail: number;
}

export interface CourseRampSpec {
  stationId: 'doc';
  /** Điểm chân dốc lên (tâm làn) */
  startCenter: Vec2;
  /** Hướng leo dốc (đơn vị) */
  forward: Vec2;
  yaw: number;
  roadWidth: number;
  shoulderWidth: number;
  upLength: number;
  upGrade: number;
  crestLength: number;
  downLength: number;
  downGrade: number;
  crestHeight: number;
  stopLineOffsetFromFoot: number;
}

export type SignKind =
  | 'stop'
  | 'pedestrian'
  | 'uphill'
  | 'downhill'
  | 'traffic_signal'
  | 'intersection'
  | 'dir_straight'
  | 'dir_left'
  | 'dir_right'
  | 'parking'
  | 'rail_unguarded'
  | 'rail_cross'
  | 'speed_min'
  | 'speed_max'
  | 'shift_start'
  | 'shift_down'
  | 'shift_end'
  | 'station_header';

export interface SignSpec {
  id: string;
  stationId: StationId | 'connector';
  kind: SignKind;
  position: Vec2;
  /** Hướng mặt biển quay về phía người lái (vector nhìn từ người lái tới biển ngược lại) */
  yaw: number;
  label?: string;
  sublabel?: string;
  numericValue?: number;
}

export interface RoadTextSpec {
  text: string;
  position: Vec2;
  yaw: number;
  width: number;
  length: number;
}

export interface RoadArrowSpec {
  position: Vec2;
  yaw: number;
  kind: 'straight' | 'left' | 'right';
}

export interface TrafficLightCycle {
  greenSec: number;
  yellowSec: number;
  redSec: number;
}

export type IntersectionAxis = 'NS' | 'EW';

export interface TrafficLightPoleSpec {
  id: string;
  axis: IntersectionAxis;
  position: Vec2;
  /** Góc quay mặt đèn hướng về làn xe đang tiến tới */
  yaw: number;
  directionLabel: 'Đi thẳng' | 'Rẽ trái' | 'Rẽ phải';
  passIndex?: number;
}

export interface IntersectionPassSpec {
  passIndex: 1 | 2 | 3 | 4;
  orderAfterStation: StationId;
  axis: IntersectionAxis;
  maneuver: 'straight' | 'left' | 'right';
  entryPose: Pose2D;
  exitPose: Pose2D;
  stopLine: StopLine;
  entryGate: GateLine;
  exitGate: GateLine;
  pathPoints: Vec2[];
}

export interface IntersectionSpec {
  center: Vec2;
  armHalfLength: number;
  roadWidth: number; // 2 chiều = 8.0 m
  cornerRadius: number;
  defaultCycle: TrafficLightCycle;
  poles: TrafficLightPoleSpec[];
  passes: IntersectionPassSpec[];
}

export interface HazardZoneSpec {
  id: string;
  position: Vec2;
  yaw: number;
  triggerRadius: number;
}

export interface DimensionAnnotation {
  label: string;
  a: Vec2;
  b: Vec2;
  meters: number;
}

export interface StationBlock {
  order: number;
  id: StationId;
  name: string;
  shortName: string;
  entryPose: Pose2D;
  exitPose: Pose2D;
  spawnPose: Pose2D;
  entryGate: GateLine;
  exitGate: GateLine;
  bounds: RectBox;
  /** Các kích thước đo được theo công thức QCVN để kiểm thử tự động và hiển thị trên sơ đồ */
  measuredDimensions: Record<string, number>;
  annotations: DimensionAnnotation[];
  referencePath: Vec2[];
}

export interface GrassIslandSpec {
  id: string;
  bounds: RectBox;
  cornerRadius: number;
}

export interface ConcretePadSpec {
  id: string;
  bounds: RectBox;
}

export interface StopGuideSpec {
  id: string;
  stationId: 'nguoi_di_bo' | 'doc' | 'duong_sat' | 'nga_tu';
  /** Tâm vạch vàng canh dừng nằm ngay trước vạch dừng trắng */
  center: Vec2;
  /** Vị trí vạch vàng canh vai phụ (cách vạch dừng ~1.65 m) */
  shoulderLineCenter: Vec2;
  /** Vị trí cột tiêu vàng-đen bên lề để canh bằng mắt */
  polePosition: Vec2;
  yaw: number;
  roadWidth: number;
}

export interface HatchedZoneSpec {
  id: string;
  center: Vec2;
  yaw: number;
  width: number;
  length: number;
}

export interface CourseLayout {
  cls: LicenseClass;
  stations: StationBlock[];
  roadSurfaces: RoadSurface[];
  limitLines: LimitLine[];
  curbLines: CurbLine[];
  stopLines: StopLine[];
  /** Vạch vàng canh dừng & cọc tiêu trước Bài 2 (người đi bộ), Bài 3 (dốc cầu), Bài 8 (đường sắt) */
  stopGuides: StopGuideSpec[];
  crosswalks: CrosswalkSpec[];
  wheelTrackZone: WheelTrackZoneSpec;
  parkingZones: ParkingZoneSpec[];
  railCrossing: RailCrossingSpec;
  ramp: CourseRampSpec;
  intersection: IntersectionSpec;
  signs: SignSpec[];
  roadTexts: RoadTextSpec[];
  roadArrows: RoadArrowSpec[];
  hazardZones: HazardZoneSpec[];
  /** Các đảo cỏ nổi có bó vỉa vàng nằm trong các ô trống giữa mạng đường nhựa */
  grassIslands: GrassIslandSpec[];
  /** Đa giác các đảo cỏ kín sinh tự động từ lỗ giữa mạng đường (viền = tim bó vỉa) */
  grassPolygons: { outer: Vec2[]; holes: Vec2[][] }[];
  /** Các sân nền bê tông sáng cho khu vực Bài 4, Bài 7, Bài 10 */
  concretePads: ConcretePadSpec[];
  /** Các tuyến phụ phân hạng B/C/D/E (Bài 4, Bài 6, Bài 7, chuồng đôi Bài 10) giống sân thi thật */
  auxiliaryRoads: RoadSurface[];
  auxiliaryCurbs: CurbLine[];
  auxiliaryMarkings: LimitLine[];
  /** Vạch tim/phân làn nét đứt màu trắng trên các trục chính */
  dashedLines: Vec2[][];
  /** Vạch mắt võng chéo trắng ở các nút giao/mép đường */
  hatchedZones: HatchedZoneSpec[];
  /** Bãi xe chờ sát hạch góc Tây Nam */
  waitingLot: RectBox;
  /** Hàng rào bao quanh toàn sân (ranh giới va chạm cứng không cho xe chạy ra ngoài) */
  fenceBounds: RectBox;
  /** Đèn dẫn đường/đinh phản quang ánh sáng nhẹ trên vạch tim giữa đường (thay thế bó vỉa giữa đường) */
  guideLights: Vec2[];
  /** Toàn bộ đường tim tham chiếu đi qua đủ các bài theo đúng thứ tự hạng */
  referenceLoop: Vec2[];
  worldBounds: RectBox;
  ground: GroundSampler;
}

