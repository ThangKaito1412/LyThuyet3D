import type {
  ConcretePadSpec,
  ConcretePolygonSpec,
  CourseRampSpec,
  Pose2D,
  RailCrossingSpec,
  RectBox,
  RoadSurface,
  StationId,
  Vec2,
} from './types';
import worldJson from '../../../sahinh/thiet-ke-map/map-world.json';

/**
 * Bố cục sân sát hạch sinh từ sơ đồ SVG (`sahinh/thiet-ke-map/so-do-11-bai.svg`).
 * Dữ liệu `map-world.json` do `sahinh/thiet-ke-map/export_world_layout.py` sinh ra (đơn vị mét,
 * +X = Đông, +Z = Nam, yaw 0 = +Z). Mô-đun này chỉ ĐỌC dữ liệu và đổi sang các kiểu của `types.ts`;
 * nó không thay đổi builder.ts nên hệ thống sa hình hiện tại không bị ảnh hưởng.
 */

export interface SvgPolygon {
  id: string;
  zone: string;
  outer: Vec2[];
}

export interface SvgStation {
  order: number;
  id: StationId;
  name: string;
  bounds: RectBox;
  entryPose: Pose2D;
  exitPose: Pose2D;
}

export interface SvgIntersectionPass {
  passIndex: 1 | 2 | 3 | 4;
  orderAfterStation: StationId;
  from: 'N' | 'S' | 'E' | 'W';
  maneuver: 'straight' | 'left' | 'right';
  entryPose: Pose2D;
  exitPose: Pose2D;
}

export interface SvgRoad {
  id: string;
  name: string;
  /** Tim đường (mét) */
  points: Vec2[];
  width: number;
}

export interface SvgWheelTrack {
  lane: 'B' | 'C' | 'D' | 'E';
  a: Vec2;
  b: Vec2;
  /** Khoảng cách giữa 2 vạch đôi (m) */
  pairGap: number;
}

export interface SvgCrosswalk {
  center: Vec2;
  yaw: number;
  roadWidth: number;
  depth: number;
}

export interface SvgMapLayout {
  scaleMetersPerSvgUnit: number;
  fenceBounds: RectBox;
  worldBounds: RectBox;
  /** Đa giác đảo cỏ (viền ngoài = mép vạch vàng) */
  grassPolygons: SvgPolygon[];
  /** Nền bê tông dạng đa giác (đường xám chữ S, bãi đỗ xe…) */
  concretePolygons: SvgPolygon[];
  /** Nền bê tông dạng chữ nhật */
  concretePads: ConcretePadSpec[];
  roads: SvgRoad[];
  /** 4 đoạn đường chữ S bài 6 (tim đường lấy mẫu) */
  sRoads: SvgRoad[];
  stations: SvgStation[];
  intersection: { center: Vec2; roadWidth: number; passes: SvgIntersectionPass[] };
  /** Tuyến tham chiếu đề xuất, mỗi điểm gắn mã bài (null = đoạn nối) */
  referenceRoute: { p: Vec2; bai: number | null }[];
  ramp: Pick<CourseRampSpec, 'startCenter' | 'forward' | 'yaw' | 'roadWidth' | 'upLength' | 'crestLength' | 'downLength'>;
  railCrossing: Pick<RailCrossingSpec, 'center' | 'yaw' | 'roadWidth' | 'railGauge'>;
  /** Vạch đi bộ Bài 2 đọc từ map-world.json (nếu có) */
  crosswalkBai2?: SvgCrosswalk;
  laneLetters: { code: 'B' | 'C' | 'D' | 'E'; position: Vec2 }[];
  wheelTracks: SvgWheelTrack[];
}

type Pt = [number, number];
const v2 = (p: Pt): Vec2 => ({ x: p[0], z: p[1] });
const pose = (p: { x: number; z: number; yaw: number }): Pose2D => ({ x: p.x, z: p.z, yaw: p.yaw });

/* eslint-disable @typescript-eslint/no-explicit-any */
export function loadSvgMap(): SvgMapLayout {
  const j = worldJson as any;
  const road = (r: any): SvgRoad => ({ id: r.id, name: r.ten, points: (r.tim as Pt[]).map(v2), width: r.rong_m });
  return {
    scaleMetersPerSvgUnit: j.scale_m_per_svg_unit,
    fenceBounds: j.fenceBounds,
    worldBounds: j.worldBounds,
    grassPolygons: (j.grassPolygons as any[]).map((g) => ({ id: g.id, zone: g.zone, outer: (g.outer as Pt[]).map(v2) })),
    concretePolygons: (j.concretePolygons as any[]).map((g) => ({ id: g.id, zone: g.zone, outer: (g.outer as Pt[]).map(v2) })),
    concretePads: (j.concretePads as any[]).map((c) => ({ id: c.id, bounds: c.bounds as RectBox })),
    roads: (j.roads as any[]).map(road),
    sRoads: (j.sRoads as any[]).map(road),
    stations: (j.stations as any[]).map((s) => ({
      order: s.order,
      id: s.id as StationId,
      name: s.ten,
      bounds: s.bounds as RectBox,
      entryPose: pose(s.entryPose),
      exitPose: pose(s.exitPose),
    })),
    intersection: {
      center: v2(j.intersection.center as Pt),
      roadWidth: j.intersection.roadWidth,
      passes: (j.intersection.passes as any[]).map((p) => ({
        passIndex: p.passIndex,
        orderAfterStation: p.orderAfterStation as StationId,
        from: p.from,
        maneuver: p.maneuver,
        entryPose: pose(p.entryPose),
        exitPose: pose(p.exitPose),
      })),
    },
    referenceRoute: (j.referenceRoute as any[]).map((r) => ({ p: v2(r.p as Pt), bai: r.bai as number | null })),
    ramp: {
      startCenter: v2(j.ramp.startCenter as Pt),
      forward: { x: j.ramp.forward[0], z: j.ramp.forward[1] },
      yaw: j.ramp.yaw,
      roadWidth: j.ramp.roadWidth,
      upLength: j.ramp.upLength,
      crestLength: j.ramp.crestLength,
      downLength: j.ramp.downLength,
    },
    railCrossing: {
      center: v2(j.railCrossing.center as Pt),
      yaw: j.railCrossing.yaw,
      roadWidth: j.railCrossing.roadWidth,
      railGauge: j.railCrossing.railGauge,
    },
    crosswalkBai2: j.crosswalkBai2
      ? {
          center: v2(j.crosswalkBai2.center as Pt),
          yaw: j.crosswalkBai2.yaw,
          roadWidth: j.crosswalkBai2.roadWidth,
          depth: j.crosswalkBai2.depth,
        }
      : undefined,
    laneLetters: (j.laneLetters as any[]).map((l) => ({ code: l.ma, position: v2(l.p as Pt) })),
    wheelTracks: (j.wheelTracks as any[]).map((w) => ({ lane: w.lan, a: v2(w.a as Pt), b: v2(w.b as Pt), pairGap: w.cach_doi_m })),
  };
}

/** Đổi các đường (tim + bề rộng) sang `RoadSurface[]` dùng trực tiếp trong `CourseLayout.roadSurfaces`. */
export function svgRoadSurfaces(map: SvgMapLayout): RoadSurface[] {
  return [...map.roads, ...map.sRoads].map((r) => ({ id: `svg_${r.id}`, width: r.width, points: r.points }));
}

/** Đa giác cỏ theo định dạng `CourseLayout.grassPolygons`. */
export function svgGrassPolygons(map: SvgMapLayout): { outer: Vec2[]; holes: Vec2[][] }[] {
  return map.grassPolygons.map((g) => ({ outer: g.outer, holes: [] }));
}

/** Đa giác bê tông theo định dạng `CourseLayout.concretePolygons`. */
export function svgConcretePolygons(map: SvgMapLayout): ConcretePolygonSpec[] {
  return map.concretePolygons.map((c) => ({ id: c.id, outer: c.outer, holes: [] }));
}

/** Tuyến tham chiếu (tim) dùng cho `CourseLayout.referenceLoop`. */
export function svgReferenceLoop(map: SvgMapLayout): Vec2[] {
  return map.referenceRoute.map((r) => r.p);
}
