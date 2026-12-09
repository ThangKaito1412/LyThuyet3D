import type { Vec2, VehicleState } from '../core/types';
import type { CourseLayout, StationId } from '../course/types';

/**
 * "Cửa vào sai" — sân thật có nhiều cửa (B, C, D, E) cho từng hạng xe. Thí sinh vào nhầm cửa của hạng khác
 * (các đường phụ `auxiliaryRoads`) là đi không đúng hình của hạng xe → lỗi `sai_hinh`.
 *
 * Mỗi cửa sai được mô hình hóa là một hình chữ nhật có hướng (đoạn tim + nửa bề rộng). Vùng kích hoạt bỏ qua
 * `entryOffset` mét đầu (phần dính vào đường trục chung nơi xe hợp lệ vẫn đi qua) và thu hẹp 0,3 m mỗi bên.
 */
export interface WrongGateZone {
  id: string;
  stationId: StationId;
  label: string;
  a: Vec2;
  /** vector đơn vị dọc tim, đi từ điểm đầu → điểm cuối */
  ux: number;
  uz: number;
  length: number;
  halfWidth: number;
  entryOffset: number;
}

interface GateRule {
  re: RegExp;
  stationId: StationId;
  entryOffset: number;
}

const GATE_RULES: GateRule[] = [
  // Bài 4 — các "ngón" vệt bánh của hạng khác: đoạn vào bắt đầu ngay tim đường trục phía Đông
  { re: /^aux_b4_[A-Z]_1$/, stationId: 'vet_banh_vuong_goc', entryOffset: 3.3 },
  { re: /^aux_b4_[A-Z]_[23]$/, stationId: 'vet_banh_vuong_goc', entryOffset: 0 },
  // Bài 6 — các chữ S của hạng khác
  { re: /^aux_b6_[A-Z]_in$/, stationId: 'quanh_co', entryOffset: 3.0 },
  { re: /^aux_b6_[A-Z]_(S|out)$/, stationId: 'quanh_co', entryOffset: 0 },
  // Bài 7 — hành lang & chuồng của hạng khác
  { re: /^road_aux_b7_[A-Z]_corridor$/, stationId: 'ghep_doc', entryOffset: 3.4 },
  { re: /^road_aux_b7_[A-Z]$/, stationId: 'ghep_doc', entryOffset: 0 },
  // Bài 10 — chuồng ghép ngang của hạng khác
  { re: /^road_aux_b10_/, stationId: 'ghep_ngang', entryOffset: 0 },
];

export function buildWrongGateZones(layout: CourseLayout): WrongGateZone[] {
  const out: WrongGateZone[] = [];
  for (const road of layout.auxiliaryRoads) {
    const rule = GATE_RULES.find((r) => r.re.test(road.id));
    if (!rule) continue;
    const pts = road.points;
    // Đường nhiều đỉnh (chữ S) -> tách thành từng đoạn thẳng
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const len = Math.hypot(dx, dz);
      if (len < 0.3) continue;
      out.push({
        id: pts.length > 2 ? `${road.id}#${i}` : road.id,
        stationId: rule.stationId,
        label: road.id,
        a,
        ux: dx / len,
        uz: dz / len,
        length: len,
        halfWidth: road.width * 0.5,
        entryOffset: i === 0 ? rule.entryOffset : 0,
      });
    }
  }
  return out;
}

/** Trả về cửa sai mà một bánh xe đang đi sâu vào (hoặc null) */
export function findWrongGate(zones: WrongGateZone[], wheels: VehicleState['wheels']): WrongGateZone | null {
  for (const z of zones) {
    const across = z.halfWidth - 0.3;
    if (across <= 0.2) continue;
    for (const w of wheels) {
      const rx = w.x - z.a.x;
      const rz = w.z - z.a.z;
      const along = rx * z.ux + rz * z.uz;
      const side = rx * -z.uz + rz * z.ux;
      if (along >= z.entryOffset && along <= z.length - 0.2 && Math.abs(side) <= across) return z;
    }
  }
  return null;
}
