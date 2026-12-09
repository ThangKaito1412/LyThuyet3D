import loiThoaiData from '../../../sahinh/du-lieu/loi-thoai.json';
import type {
  AutomaticGear,
  BlinkerState,
  CoachHintLevel,
  ManualGear,
  TransmissionType,
  VehicleSpec,
  VehicleState,
} from '../core/types';
import type { CourseLayout, StationId } from '../course/types';
import { checkWheelsAgainstLimitLines, evaluateParkingZone, measureStopLineDistance } from '../rules/sensors';
import type { VehiclePhysics } from '../vehicle/physics';
import { worldToLocal } from '../auto/referencePath';

const THAY_DAY = loiThoaiData.thay_day as Record<string, string>;

export interface VehiclePoseSnapshot {
  x: number;
  z: number;
  yaw: number;
  handbrake: boolean;
  seatbelt: boolean;
  blinker: BlinkerState;
  gear: ManualGear;
  autoSelector: AutomaticGear;
}

export interface CoachStepDef {
  id: string;
  title: string;
  phraseKey: string;
  isComplete(state: VehicleState, layout: CourseLayout, spec: VehicleSpec): boolean;
}

export interface CoachUpdateResult {
  /** Câu thoại mới cần đọc (nếu có) */
  voiceText: string | null;
  /** Cảnh báo sắp đè vạch (< 10 cm, KHÔNG tự phanh) */
  nearLineWarning: string | null;
  /** Bài vừa hoàn thành xong tất cả các bước */
  stationJustCompleted: boolean;
}

export interface CoachStatus {
  stationId: StationId;
  stepIndex: number;
  stepCount: number;
  stepTitle: string;
  instructionText: string;
  hintLevel: CoachHintLevel;
  nearLineCm: number | null;
  stationCompleted: boolean;
  demoingStep: boolean;
}

function captureSnapshot(state: VehicleState): VehiclePoseSnapshot {
  return {
    x: state.x,
    z: state.z,
    yaw: state.yaw,
    handbrake: state.handbrake,
    seatbelt: state.seatbelt,
    blinker: state.blinker,
    gear: state.manualGear,
    autoSelector: state.autoSelector,
  };
}

function buildStepsForStation(stationId: StationId, tx: TransmissionType): CoachStepDef[] {
  const isAT = tx === 'AT';
  switch (stationId) {
    case 'xuat_phat':
      return [
        {
          id: 'xp_belt',
          title: 'Thắt dây an toàn',
          phraseKey: 'xuat_phat_1',
          isComplete: (s) => s.seatbelt,
        },
        {
          id: 'xp_gear',
          title: isAT ? 'Vào số D và hạ phanh tay' : 'Vào số 1 và hạ phanh tay',
          phraseKey: isAT ? 'xuat_phat_2_AT' : 'xuat_phat_2_MT',
          isComplete: (s) =>
            !s.handbrake && (s.transmission === 'AT' ? s.autoSelector === 'D' : s.manualGear === 1),
        },
        {
          id: 'xp_blinker',
          title: 'Bật xi-nhan trái',
          phraseKey: 'xuat_phat_3',
          isComplete: (s) => s.blinker === -1,
        },
        {
          id: 'xp_launch',
          title: 'Lăn bánh qua vạch xuất phát',
          phraseKey: isAT ? 'xuat_phat_4_AT' : 'xuat_phat_4_MT',
          isComplete: (s, layout, spec) => {
            const sl = layout.stopLines.find((l) => l.stationId === 'xuat_phat');
            return sl ? measureStopLineDistance(s, spec, sl).distanceM <= 0 : s.speed > 0.8;
          },
        },
        {
          id: 'xp_off',
          title: 'Tắt xi-nhan trái trong 5 m',
          phraseKey: 'xuat_phat_5',
          isComplete: (s) => s.blinker === 0,
        },
      ];

    case 'nguoi_di_bo':
      return [
        {
          id: 'ndb_slow',
          title: 'Giảm tốc giữ thẳng lái',
          phraseKey: 'dung_vach_1',
          isComplete: (s, layout, spec) => {
            const sl = layout.stopLines.find((l) => l.stationId === 'nguoi_di_bo');
            return sl ? measureStopLineDistance(s, spec, sl).distanceM < 4.5 : false;
          },
        },
        {
          id: 'ndb_creep',
          title: 'Đi chậm canh vạch dừng',
          phraseKey: 'dung_vach_2',
          isComplete: (s, layout, spec) => {
            const sl = layout.stopLines.find((l) => l.stationId === 'nguoi_di_bo');
            return sl ? measureStopLineDistance(s, spec, sl).distanceM < 1.2 : false;
          },
        },
        {
          id: 'ndb_stop',
          title: 'Dừng 2 bánh sau vừa chạm vạch vàng',
          phraseKey: 'dung_vach_3',
          isComplete: (s, layout, spec) => {
            const sl = layout.stopLines.find((l) => l.stationId === 'nguoi_di_bo');
            if (!sl) return false;
            const d = measureStopLineDistance(s, spec, sl).distanceM;
            return Math.abs(s.speed) < 0.08 && d >= 0 && d <= 0.55;
          },
        },
      ];

    case 'doc':
      return [
        {
          id: 'doc_climb',
          title: 'Lên dốc giữ ga đều',
          phraseKey: 'doc_1',
          isComplete: (s, layout, spec) => {
            const sl = layout.stopLines.find((l) => l.stationId === 'doc');
            return sl ? measureStopLineDistance(s, spec, sl).distanceM < 3.0 : false;
          },
        },
        {
          id: 'doc_stop',
          title: 'Dừng dốc: 2 bánh sau vừa chạm vạch vàng',
          phraseKey: 'doc_2',
          isComplete: (s, layout, spec) => {
            const sl = layout.stopLines.find((l) => l.stationId === 'doc');
            if (!sl) return false;
            const d = measureStopLineDistance(s, spec, sl).distanceM;
            return Math.abs(s.speed) < 0.08 && d >= 0 && d <= 0.55;
          },
        },
        {
          id: 'doc_launch',
          title: 'Khởi hành vượt đỉnh dốc',
          phraseKey: isAT ? 'doc_3_AT' : 'doc_3_MT',
          isComplete: (s, layout) => {
            const r = layout.ramp;
            const u = (s.x - r.startCenter.x) * r.forward.x + (s.z - r.startCenter.z) * r.forward.z;
            return u >= r.upLength + 1.0;
          },
        },
        {
          id: 'doc_down',
          title: 'Rà phanh xuống dốc chậm',
          phraseKey: 'doc_4',
          isComplete: (s, layout) => {
            const r = layout.ramp;
            const u = (s.x - r.startCenter.x) * r.forward.x + (s.z - r.startCenter.z) * r.forward.z;
            return u >= r.upLength + r.crestLength + r.downLength - 1.0;
          },
        },
      ];

    case 'vet_banh_vuong_goc':
      return [
        {
          id: 'vet_align',
          title: 'Căn bánh bên phụ vào vệt bánh',
          phraseKey: 'vet_1',
          isComplete: (s, layout) => {
            const st = layout.stations.find((x) => x.id === 'vet_banh_vuong_goc')!;
            return worldToLocal(st.entryPose, { x: s.x, z: s.z }).u >= 3.2;
          },
        },
        {
          id: 'vet_straight',
          title: 'Giữ thẳng lái qua hết vệt bánh',
          phraseKey: 'vet_2',
          isComplete: (s, layout) => {
            const st = layout.stations.find((x) => x.id === 'vet_banh_vuong_goc')!;
            return worldToLocal(st.entryPose, { x: s.x, z: s.z }).u >= 7.8;
          },
        },
        {
          id: 'vg_corner1',
          title: 'Đánh lái qua góc vuông thứ nhất',
          phraseKey: 'vuong_goc_2',
          isComplete: (s, layout) => {
            const st = layout.stations.find((x) => x.id === 'vet_banh_vuong_goc')!;
            return worldToLocal(st.entryPose, { x: s.x, z: s.z }).v >= 3.6;
          },
        },
        {
          id: 'vg_corner2',
          title: 'Trả lái rồi cua góc vuông thứ hai',
          phraseKey: 'vuong_goc_3',
          isComplete: (s, layout) => {
            const st = layout.stations.find((x) => x.id === 'vet_banh_vuong_goc')!;
            const exitLoc = worldToLocal(st.entryPose, st.exitPose);
            return worldToLocal(st.entryPose, { x: s.x, z: s.z }).u >= exitLoc.u - 1.5;
          },
        },
      ];

    case 'nga_tu':
      return [
        {
          id: 'nt_watch',
          title: 'Quan sát đèn tín hiệu ngã tư',
          phraseKey: 'nga_tu_1',
          isComplete: (s, layout, spec) => {
            const p = layout.intersection.passes[0];
            return measureStopLineDistance(s, spec, p.stopLine).distanceM < 3.5;
          },
        },
        {
          id: 'nt_go',
          title: 'Qua ngã tư dứt khoát khi đèn xanh',
          phraseKey: 'nga_tu_3',
          isComplete: (s, layout) => {
            const p = layout.intersection.passes[0];
            return Math.hypot(s.x - p.exitPose.x, s.z - p.exitPose.z) < 4.5;
          },
        },
      ];

    case 'quanh_co':
      return [
        {
          id: 'qc_1',
          title: 'Bám lưng cong chữ S thứ nhất',
          phraseKey: 'quanh_co_1',
          isComplete: (s, layout) => {
            const st = layout.stations.find((x) => x.id === 'quanh_co')!;
            const mid = st.referencePath[Math.floor(st.referencePath.length * 0.5)];
            return Math.hypot(s.x - mid.x, s.z - mid.z) < 3.2;
          },
        },
        {
          id: 'qc_2',
          title: 'Đổi chiều cua chữ S thứ hai',
          phraseKey: 'quanh_co_2',
          isComplete: (s, layout) => {
            const st = layout.stations.find((x) => x.id === 'quanh_co')!;
            return Math.hypot(s.x - st.exitPose.x, s.z - st.exitPose.z) < 3.5;
          },
        },
      ];

    case 'ghep_doc':
      return [
        {
          id: 'gd_1',
          title: 'Đi song song cửa chuồng',
          phraseKey: 'ghep_doc_1',
          isComplete: (s, layout) => {
            const st = layout.stations.find((x) => x.id === 'ghep_doc')!;
            return worldToLocal(st.entryPose, { x: s.x, z: s.z }).u >= 5.2;
          },
        },
        {
          id: 'gd_2',
          title: 'Đánh lái phải mở góc chéo',
          phraseKey: 'ghep_doc_2',
          isComplete: (s, layout) => {
            const st = layout.stations.find((x) => x.id === 'ghep_doc')!;
            return worldToLocal(st.entryPose, { x: s.x, z: s.z }).u >= 6.8;
          },
        },
        {
          id: 'gd_3',
          title: 'Vào số lùi đưa đuôi vào cửa chuồng',
          phraseKey: 'ghep_doc_3',
          isComplete: (s) =>
            (s.transmission === 'AT' ? s.autoSelector === 'R' : s.manualGear === -1) && s.speed < -0.1,
        },
        {
          id: 'gd_4',
          title: 'Trả thẳng lái lùi gọn vào chuồng',
          phraseKey: 'ghep_doc_4',
          isComplete: (s, layout, spec) => {
            const z = layout.parkingZones.find((p) => p.stationId === 'ghep_doc');
            return z ? evaluateParkingZone(s, spec, z).allInside && Math.abs(s.speed) < 0.15 : false;
          },
        },
        {
          id: 'gd_5',
          title: 'Tiến ra khỏi chuồng kết thúc bài',
          phraseKey: 'ghep_doc_5',
          isComplete: (s, layout) => {
            const st = layout.stations.find((x) => x.id === 'ghep_doc')!;
            const exitLoc = worldToLocal(st.entryPose, st.exitPose);
            return worldToLocal(st.entryPose, { x: s.x, z: s.z }).u >= exitLoc.u - 1.5;
          },
        },
      ];

    case 'duong_sat':
      return [
        {
          id: 'ds_1',
          title: 'Giảm tốc sắp tới đường sắt',
          phraseKey: 'duong_sat_1',
          isComplete: (s, layout, spec) => {
            const sl = layout.stopLines.find((l) => l.stationId === 'duong_sat');
            return sl ? measureStopLineDistance(s, spec, sl).distanceM < 3.5 : false;
          },
        },
        {
          id: 'ds_2',
          title: 'Dừng đường sắt: 2 bánh sau chạm vạch vàng',
          phraseKey: 'duong_sat_2',
          isComplete: (s, layout, spec) => {
            const sl = layout.stopLines.find((l) => l.stationId === 'duong_sat');
            if (!sl) return false;
            const d = measureStopLineDistance(s, spec, sl).distanceM;
            return Math.abs(s.speed) < 0.08 && d >= 0 && d <= 0.55;
          },
        },
      ];

    case 'doi_so':
      return [
        {
          id: 'dso_1',
          title: 'Tăng số và tăng tốc > 24 km/h',
          phraseKey: 'doi_so_1',
          isComplete: (s) => Math.abs(s.speed) * 3.6 > 24.5,
        },
        {
          id: 'dso_2',
          title: 'Giảm tốc < 24 km/h và về lại số thấp',
          phraseKey: 'doi_so_2',
          isComplete: (s, layout) => {
            const st = layout.stations.find((x) => x.id === 'doi_so')!;
            return worldToLocal(st.entryPose, { x: s.x, z: s.z }).u >= 65 && Math.abs(s.speed) * 3.6 < 23.5;
          },
        },
      ];

    case 'ghep_ngang':
      return [
        {
          id: 'gn_1',
          title: 'Đi song song tiến quá cửa chuồng',
          phraseKey: 'ghep_ngang_1',
          isComplete: (s, layout) => {
            const st = layout.stations.find((x) => x.id === 'ghep_ngang')!;
            return worldToLocal(st.entryPose, { x: s.x, z: s.z }).u >= 13.8;
          },
        },
        {
          id: 'gn_2',
          title: 'Vào số lùi đánh lái phải vào chuồng',
          phraseKey: 'ghep_ngang_2',
          isComplete: (s) =>
            (s.transmission === 'AT' ? s.autoSelector === 'R' : s.manualGear === -1) && s.speed < -0.1,
        },
        {
          id: 'gn_3',
          title: 'Đánh lái trái đưa thân xe song song trong ô',
          phraseKey: 'ghep_ngang_4',
          isComplete: (s, layout, spec) => {
            const z = layout.parkingZones.find((p) => p.stationId === 'ghep_ngang');
            return z ? evaluateParkingZone(s, spec, z).allInside && Math.abs(s.speed) < 0.15 : false;
          },
        },
        {
          id: 'gn_4',
          title: 'Tiến ra khỏi ô đỗ thoát bài',
          phraseKey: 'ghep_ngang_5',
          isComplete: (s, layout) => {
            const st = layout.stations.find((x) => x.id === 'ghep_ngang')!;
            const exitLoc = worldToLocal(st.entryPose, st.exitPose);
            return worldToLocal(st.entryPose, { x: s.x, z: s.z }).u >= exitLoc.u - 1.5;
          },
        },
      ];

    case 'ket_thuc':
      return [
        {
          id: 'kt_1',
          title: 'Bật xi-nhan phải trước vạch kết thúc',
          phraseKey: 'ket_thuc_1',
          isComplete: (s) => s.blinker === 1,
        },
        {
          id: 'kt_2',
          title: 'Chạy thẳng qua vạch kết thúc',
          phraseKey: 'ket_thuc_2',
          isComplete: (s, layout, spec) => {
            const sl = layout.stopLines.find((l) => l.stationId === 'ket_thuc');
            return sl ? measureStopLineDistance(s, spec, sl).distanceM <= -2.0 : false;
          },
        },
      ];
  }
}

/**
 * Bộ điều khiển Tập có thầy (mục 9.2):
 * - Chia từng bài thành các bước rõ ràng, dùng lời thầy dạy từ loi-thoai.json (thay_day.*).
 * - 3 mức gợi ý: 'full' (Đầy đủ), 'medium' (Vừa), 'errors_only' (Chỉ nhắc lỗi).
 * - Nhắc "sap_de_vach" khi bánh xe cách vạch < 10 cm (KHÔNG tự phanh thay người lái).
 * - Lưu snapshot đầu mỗi bước để "Làm lại bước" khôi phục chính xác tư thế xe.
 */
export class CoachController {
  private readonly layout: CourseLayout;
  private readonly spec: VehicleSpec;

  private stationId: StationId = 'xuat_phat';
  private steps: CoachStepDef[] = [];
  private stepIndex = 0;
  private stepSnapshots = new Map<number, VehiclePoseSnapshot>();
  private hintLevel: CoachHintLevel;
  private nearLineCooldownSec = 0;
  private lastNearLineCm: number | null = null;
  private completedStations: Set<StationId>;
  private stationCompleted = false;
  private demoingStep = false;

  constructor(
    layout: CourseLayout,
    spec: VehicleSpec,
    initialHintLevel: CoachHintLevel = 'full',
    completedStations: StationId[] = [],
  ) {
    this.layout = layout;
    this.spec = spec;
    this.hintLevel = initialHintLevel;
    this.completedStations = new Set(completedStations);
  }

  getHintLevel(): CoachHintLevel {
    return this.hintLevel;
  }

  setHintLevel(level: CoachHintLevel): void {
    this.hintLevel = level;
  }

  setDemoingStep(on: boolean): void {
    this.demoingStep = on;
  }

  get isDemoingStep(): boolean {
    return this.demoingStep;
  }

  getCompletedStations(): StationId[] {
    return Array.from(this.completedStations);
  }

  startStation(stationId: StationId, state: VehicleState): string | null {
    this.stationId = stationId;
    this.steps = buildStepsForStation(stationId, state.transmission);
    this.stepIndex = 0;
    this.stationCompleted = false;
    this.demoingStep = false;
    this.nearLineCooldownSec = 0;
    this.lastNearLineCm = null;
    this.stepSnapshots.clear();
    this.stepSnapshots.set(0, captureSnapshot(state));

    if (this.hintLevel === 'errors_only') return null;
    return this.getCurrentPhrase();
  }

  /** Khôi phục đúng vị trí & trạng thái xe ở đầu bước hiện tại ("Làm lại bước") */
  retryCurrentStep(physics: VehiclePhysics): string | null {
    const snap = this.stepSnapshots.get(this.stepIndex) ?? this.stepSnapshots.get(0);
    if (!snap) return null;
    this.demoingStep = false;
    physics.reset(
      {
        x: snap.x,
        z: snap.z,
        yaw: snap.yaw,
        handbrake: snap.handbrake,
        gear: snap.gear,
        autoSelector: snap.autoSelector,
      },
      this.layout.ground,
    );
    if (physics.state.seatbelt !== snap.seatbelt) physics.toggleSeatbelt();
    if (snap.blinker !== 0) physics.setBlinker(snap.blinker);
    return THAY_DAY.lam_lai ?? 'Chưa được rồi. Mình làm lại bước này nhé.';
  }

  getCurrentPhrase(): string {
    if (this.stationCompleted) {
      return THAY_DAY.khen ?? 'Tốt lắm. Mình sang bài tiếp theo.';
    }
    const step = this.steps[this.stepIndex];
    if (!step) return '';
    return THAY_DAY[step.phraseKey] ?? step.title;
  }

  getStatus(): CoachStatus {
    const step = this.steps[Math.min(this.stepIndex, Math.max(0, this.steps.length - 1))];
    return {
      stationId: this.stationId,
      stepIndex: Math.min(this.stepIndex + 1, Math.max(1, this.steps.length)),
      stepCount: Math.max(1, this.steps.length),
      stepTitle: this.stationCompleted ? 'Hoàn thành bài' : step?.title ?? '',
      instructionText:
        this.hintLevel === 'errors_only'
          ? 'Chế độ Chỉ nhắc lỗi: thầy chỉ cảnh báo khi sắp đè vạch hoặc mắc lỗi.'
          : this.getCurrentPhrase(),
      hintLevel: this.hintLevel,
      nearLineCm: this.lastNearLineCm,
      stationCompleted: this.stationCompleted,
      demoingStep: this.demoingStep,
    };
  }

  update(dt: number, state: VehicleState): CoachUpdateResult {
    const res: CoachUpdateResult = {
      voiceText: null,
      nearLineWarning: null,
      stationJustCompleted: false,
    };

    if (this.nearLineCooldownSec > 0) {
      this.nearLineCooldownSec = Math.max(0, this.nearLineCooldownSec - dt);
    }

    // 1. Kiểm tra khoảng cách bánh xe tới vạch giới hạn bài hiện tại (< 10 cm -> cảnh báo, KHÔNG tự phanh)
    this.lastNearLineCm = null;
    if (
      this.stationId === 'vet_banh_vuong_goc' ||
      this.stationId === 'quanh_co' ||
      this.stationId === 'ghep_doc' ||
      this.stationId === 'ghep_ngang'
    ) {
      const contacts = checkWheelsAgainstLimitLines(state.wheels, this.layout.limitLines, this.stationId);
      let minClear = Infinity;
      for (const c of contacts.values()) {
        if (c.clearanceM < minClear) minClear = c.clearanceM;
      }
      if (minClear > 0 && minClear < 0.1) {
        this.lastNearLineCm = Math.round(minClear * 100);
        if (this.nearLineCooldownSec <= 0) {
          this.nearLineCooldownSec = 3.2;
          res.nearLineWarning = THAY_DAY.sap_de_vach ?? 'Cẩn thận, bánh xe sắp đè vạch.';
        }
      }
    }

    // 2. Kiểm tra hoàn thành bước hiện tại và tự động chuyển bước tiếp theo
    if (!this.stationCompleted && this.stepIndex < this.steps.length) {
      const cur = this.steps[this.stepIndex];
      if (cur.isComplete(state, this.layout, this.spec)) {
        this.stepIndex++;
        if (this.stepIndex >= this.steps.length) {
          this.stationCompleted = true;
          this.completedStations.add(this.stationId);
          res.stationJustCompleted = true;
          if (this.hintLevel !== 'errors_only') {
            res.voiceText = THAY_DAY.khen ?? 'Tốt lắm. Mình sang bài tiếp theo.';
          }
        } else {
          this.stepSnapshots.set(this.stepIndex, captureSnapshot(state));
          if (this.hintLevel === 'full' || (this.hintLevel === 'medium' && this.stepIndex % 2 === 0)) {
            res.voiceText = this.getCurrentPhrase();
          }
        }
      }
    }

    return res;
  }
}
