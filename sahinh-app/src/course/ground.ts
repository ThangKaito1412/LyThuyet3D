import luatData from '../../../sahinh/du-lieu/luat-sahinh.json';
import type { GroundSampler } from '../core/types';

export interface TestRampGeometry {
  /** Tâm làn đường của dốc thử theo trục X (mét) */
  centerX: number;
  /** Bề rộng mặt đường dốc (mét) */
  roadWidth: number;
  /** Bề rộng mép chuyển tiếp hai bên dốc (mét) */
  shoulderWidth: number;
  /** Tọa độ Z chân dốc lên (mét) */
  startZ: number;
  /** Chiều dài đoạn dốc lên (mét, đọc từ luat-sahinh.json) */
  upLength: number;
  /** Độ dốc lên dạng thập phân (0.10 = 10%, đọc từ luat-sahinh.json) */
  upGrade: number;
  /** Chiều dài đỉnh dốc phẳng (mét, đọc từ luat-sahinh.json) */
  crestLength: number;
  /** Chiều dài đoạn dốc xuống (mét, đọc từ luat-sahinh.json > gia_dinh) */
  downLength: number;
  /** Độ dốc xuống dạng thập phân */
  downGrade: number;
  /** Chiều cao đỉnh dốc (mét) */
  crestHeight: number;
  /** Tọa độ Z vạch dừng trên dốc (cách chân dốc >= 6 m theo QCVN) */
  stopLineZ: number;
  /** Tọa độ Z cuối dốc xuống */
  endZ: number;
}

const docRule = luatData.hinh_hoc.doc;
const docDownRule = luatData.gia_dinh.doc_xuong;
const minLaneWidth = luatData.hinh_hoc.chung.lan_duong_rong_toi_thieu_m;

/**
 * Nguồn hình học duy nhất cho đoạn dốc thử 10% ở GĐ1.
 * Cả vật lý (groundHeightAt) và phần dựng 3D (view/stage.ts) đều đọc đúng đối tượng này.
 */
export const PHASE1_TEST_RAMP: TestRampGeometry = (() => {
  const startZ = 14;
  const upLength = docRule.doc_len_dai_m;
  const upGrade = docRule.do_doc;
  const crestLength = docRule.dinh_doc_dai_m;
  const downLength = docDownRule.dai_m;
  const downGrade = docDownRule.do_doc_phan_tram / 100;
  const crestHeight = upLength * upGrade;
  // Vạch dừng đặt cách chân dốc 8 m (thỏa mãn tối thiểu 6 m theo QCVN 15:2026)
  const stopLineOffset = Math.max(docRule.vach_dung_cach_chan_doc_toi_thieu_m + 2, 8);
  return {
    centerX: 16,
    roadWidth: Math.max(minLaneWidth + 0.5, 4.0),
    shoulderWidth: 0.4,
    startZ,
    upLength,
    upGrade,
    crestLength,
    downLength,
    downGrade,
    crestHeight,
    stopLineZ: startZ + stopLineOffset,
    endZ: startZ + upLength + crestLength + downLength,
  };
})();

/**
 * Tính độ cao mặt dốc theo tọa độ Z cục bộ trên tim đường dốc.
 */
export function rampProfileHeight(z: number, ramp: TestRampGeometry = PHASE1_TEST_RAMP): number {
  const zCrestStart = ramp.startZ + ramp.upLength;
  const zCrestEnd = zCrestStart + ramp.crestLength;
  const zEnd = zCrestEnd + ramp.downLength;

  if (z <= ramp.startZ || z >= zEnd) return 0;
  if (z < zCrestStart) {
    return (z - ramp.startZ) * ramp.upGrade;
  }
  if (z <= zCrestEnd) {
    return ramp.crestHeight;
  }
  return Math.max(0, ramp.crestHeight - (z - zCrestEnd) * ramp.downGrade);
}

/**
 * Sân thử phẳng GĐ1 có tích hợp đoạn dốc thử 10% đúng chuẩn QCVN.
 */
export class Phase1TestGround implements GroundSampler {
  readonly ramp: TestRampGeometry;

  constructor(ramp: TestRampGeometry = PHASE1_TEST_RAMP) {
    this.ramp = ramp;
  }

  heightAt(x: number, z: number): number {
    const dx = Math.abs(x - this.ramp.centerX);
    const halfFlat = this.ramp.roadWidth * 0.5 + this.ramp.shoulderWidth;
    if (dx > halfFlat) {
      return 0;
    }
    return rampProfileHeight(z, this.ramp);
  }
}

export const FLAT_GROUND: GroundSampler = {
  heightAt: () => 0,
};

/** Tạo một mặt nghiêng vô hạn với độ dốc cố định dọc theo +Z (dùng cho kiểm thử đơn vị). */
export function createUniformSlopeGround(grade: number): GroundSampler {
  return {
    heightAt: (_x: number, z: number) => z * grade,
  };
}
