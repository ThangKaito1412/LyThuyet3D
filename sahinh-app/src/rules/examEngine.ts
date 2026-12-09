import loiThoaiData from '../../../sahinh/du-lieu/loi-thoai.json';
import luatData from '../../../sahinh/du-lieu/luat-sahinh.json';
import type { LicenseClass, Vec2, VehicleSpec, VehicleState } from '../core/types';
import type { IntersectionLightState } from '../course/trafficLight';
import type {
  CourseLayout,
  IntersectionPassSpec,
  ParkingZoneSpec,
  StationBlock,
  StationId,
} from '../course/types';
import {
  LineTouchTracker,
  checkGateCrossing,
  checkWheelsAgainstLimitLines,
  evaluateParkingZone,
  findCurbMountContact,
  getFrontBumperCenter,
  measureStopLineDistance,
  projectWheelOnTrack,
  wheelToRibbonClearance,
} from './sensors';
import { buildWrongGateZones, findWrongGate, type WrongGateZone } from './wrongGate';

export type ExamMode = 'exam' | 'practice';
export type ExamPhase = 'ready' | 'running' | 'passed' | 'failed' | 'practice_done';
export type StationStatus = 'chua_vao' | 'dang_thi' | 'xong';
export type RoofLampMode = 'idle' | 'ready' | 'testing' | 'hazard';

export interface PracticeSettings {
  noDeduct: boolean;
  noDisqualify: boolean;
  disableHazard: boolean;
  disableTimeLimit: boolean;
  intersectionStopToleranceM: 0.5 | 1.0;
}

export const DEFAULT_PRACTICE_SETTINGS: PracticeSettings = {
  noDeduct: false,
  noDisqualify: false,
  disableHazard: false,
  disableTimeLimit: false,
  intersectionStopToleranceM: 0.5,
};

export interface FaultDefinition {
  id: string;
  section: string;
  name: string;
  deduct: number;
  disqualify: boolean;
  rule: string;
}

export interface FaultRecord {
  seq: number;
  id: string;
  name: string;
  stationId: StationId | 'ngoai_bai' | 'chung';
  stationName: string;
  deduct: number;
  actualDeduct: number;
  disqualify: boolean;
  elapsedSec: number;
  position: Vec2;
  detail?: string;
}

export type VoicePriority = 'dinh_chi' | 'nguy_hiem' | 'loi' | 'hieu_lenh' | 'thay_day';

export interface VoiceCue {
  priority: VoicePriority;
  text: string;
  deduct?: number;
  remainingScore?: number;
}

export type SfxCue = 'fault' | 'disqualify' | 'park_ok' | 'hazard_alarm' | 'hazard_end' | 'pass' | 'station_enter';

export interface StationTaskItem {
  label: string;
  done: boolean;
  warn?: boolean;
}

export interface HazardRuntimeState {
  active: boolean;
  triggered: boolean;
  completed: boolean;
  zoneId: string | null;
  elapsedSec: number;
  durationSec: number;
  stoppedInTime: boolean;
  hazardOnInTime: boolean;
  everStopped: boolean;
  everHazardOn: boolean;
  postEndChecked: boolean;
  stopPosition: Vec2 | null;
  failedStopRecorded: boolean;
  failedHazardOnRecorded: boolean;
}

export interface StopFeedback {
  stationId: StationId;
  distanceM: number;
  status: 'ok' | 'short' | 'over';
  text: string;
}

export interface ExamStepOutput {
  newFaults: FaultRecord[];
  voiceCues: VoiceCue[];
  sfxCues: SfxCue[];
  stopFeedback: StopFeedback | null;
  finishedNow: boolean;
}

export interface ExamSummary {
  id: string;
  timestamp: number;
  cls: LicenseClass;
  mode: ExamMode;
  phase: ExamPhase;
  passed: boolean;
  score: number;
  elapsedSec: number;
  completedStations: number;
  totalStations: number;
  disqualifyReason: string | null;
  faults: FaultRecord[];
  drivenPath: Vec2[];
}

export interface ExamEngineOptions {
  mode?: ExamMode;
  practiceSettings?: Partial<PracticeSettings>;
  /** Dành cho kiểm thử tự động: chọn trước vùng tình huống nguy hiểm (hoặc null để ngẫu nhiên) */
  forcedHazardZoneId?: string | null;
  /** Thời lượng tình huống nguy hiểm (10..12 giây) */
  hazardDurationSec?: number;
  /** Cho phép tắt chọn ngẫu nhiên vị trí nguy hiểm khi test bài khác */
  disableRandomHazard?: boolean;
}

interface RawFaultEntry {
  id: string;
  chu: string;
  tru?: number;
  dinh_chi?: boolean;
  lap?: string;
}

/** Xây bảng tra cứu đầy đủ mọi id lỗi trực tiếp từ sahinh/du-lieu/luat-sahinh.json */
export function buildFaultCatalog(): Map<string, FaultDefinition> {
  const map = new Map<string, FaultDefinition>();
  const loiRoot = luatData.loi as Record<string, unknown>;
  for (const [section, entries] of Object.entries(loiRoot)) {
    if (!Array.isArray(entries)) continue;
    for (const raw of entries as RawFaultEntry[]) {
      if (!raw || typeof raw.id !== 'string') continue;
      const existing = map.get(raw.id);
      const def: FaultDefinition = {
        id: raw.id,
        section,
        name: raw.chu,
        deduct: typeof raw.tru === 'number' ? raw.tru : 0,
        disqualify: Boolean(raw.dinh_chi),
        rule: raw.lap ?? 'mot_lan',
      };
      // Lưu cả theo key đầy đủ "section:id" lẫn "id"
      map.set(`${section}:${raw.id}`, def);
      if (!existing) {
        map.set(raw.id, def);
      }
    }
  }
  return map;
}

const FAULT_CATALOG = buildFaultCatalog();
const VOICE_LOI = loiThoaiData.loi as Record<string, string>;
const VOICE_GK = loiThoaiData.giam_khao as Record<string, string>;

const STATION_NAME_BY_ID: Record<StationId, string> = {
  xuat_phat: 'Bài 1: Xuất phát',
  nguoi_di_bo: 'Bài 2: Nhường người đi bộ',
  doc: 'Bài 3: Dừng & khởi hành ngang dốc',
  vet_banh_vuong_goc: 'Bài 4: Vệt bánh xe & vuông góc',
  nga_tu: 'Bài 5: Ngã tư đèn tín hiệu',
  quanh_co: 'Bài 6: Đường vòng quanh co',
  ghep_doc: 'Bài 7: Ghép xe dọc',
  duong_sat: 'Bài 8: Đường sắt chạy qua',
  doi_so: 'Bài 9: Thay đổi số đường bằng',
  ghep_ngang: 'Bài 10: Ghép xe ngang',
  ket_thuc: 'Bài 11: Kết thúc',
};

const STATION_ENTER_VOICE: Partial<Record<StationId, string>> = {
  nguoi_di_bo: VOICE_GK.bai_nguoi_di_bo,
  doc: VOICE_GK.bai_doc,
  vet_banh_vuong_goc: VOICE_GK.bai_vet_banh_vuong_goc,
  nga_tu: VOICE_GK.bai_nga_tu,
  quanh_co: VOICE_GK.bai_quanh_co,
  ghep_doc: VOICE_GK.bai_ghep_doc,
  duong_sat: VOICE_GK.bai_duong_sat,
  doi_so: VOICE_GK.bai_doi_so,
  ghep_ngang: VOICE_GK.bai_ghep_ngang,
  ket_thuc: VOICE_GK.bai_ket_thuc,
};

function pointInBox(p: Vec2, b: { minX: number; maxX: number; minZ: number; maxZ: number }, margin = 0): boolean {
  return (
    p.x >= b.minX - margin &&
    p.x <= b.maxX + margin &&
    p.z >= b.minZ - margin &&
    p.z <= b.maxZ + margin
  );
}

function normalizeAngle(rad: number): number {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * Bộ máy chấm điểm, giám sát cảm biến và kịch bản thi sát hạch / luyện tập (Giai đoạn 3).
 * Đọc toàn bộ mức trừ điểm, quy tắc lặp và truất quyền trực tiếp từ `sahinh/du-lieu/luat-sahinh.json`.
 * Chạy thuần TypeScript (không phụ thuộc Three.js / DOM) để chạy kiểm thử tự động trong Node.
 */
export class ExamEngine {
  readonly layout: CourseLayout;
  readonly spec: VehicleSpec;
  private mode: ExamMode;
  private practiceSettings: PracticeSettings;

  // Trạng thái tổng thể bài thi
  private phase: ExamPhase = 'ready';
  private score: number = luatData.quy_dinh_chung.thang_diem;
  private elapsedSec = 0;
  private disqualifyReason: string | null = null;
  private faults: FaultRecord[] = [];
  private faultSeq = 0;
  private drivenPath: Vec2[] = [];
  private lastPathPoint: Vec2 | null = null;

  // Cấu hình theo hạng xe từ luat-sahinh.json
  private readonly passMinScore: number = luatData.quy_dinh_chung.diem_dat;
  private readonly speedLimitKmh: number;
  private readonly maxTotalTimeSec: number;
  private readonly maxStationSec: number = luatData.quy_dinh_chung.bai_toi_da_giay;
  private readonly stopThresholdMs: number = luatData.gia_dinh.coi_la_dung_khi.toc_do_duoi_ms;
  private readonly stopMinHoldSec: number = luatData.gia_dinh.coi_la_dung_khi.giu_giay;
  private readonly stopToleranceDefaultM: number = luatData.quy_dinh_chung.dung_xe_A_toi_da_m;
  private readonly maxRpm: number = luatData.quy_dinh_chung.rpm_toi_da;

  // Trạng thái từng bài (chua_vao -> dang_thi -> xong)
  private readonly stationStates = new Map<StationId, StationStatus>();
  private currentStationId: StationId | null = 'xuat_phat';
  private activeStationTimeSec = 0;
  private station2MinCount = 0;
  private expectedOrderIdx = 0;
  private readonly stationOrder: StationId[];
  private completedIntersectionPasses = new Set<number>();

  // Cảm biến chạm vạch có độ trễ nhả 2 cm & giữ 5 giây
  private readonly touchTracker = new LineTouchTracker(0.02, 5.0);

  // Leo vỉa: chỉ báo 1 lần mỗi lượt chạm (đã nhả >= 1,2 s mới báo lại) — tránh hàng trăm thông báo lặp
  private curbMountActive = false;
  private curbClearSec = 0;

  // Vào nhầm cửa của hạng xe khác (Bài 4/6/7/10) -> sai_hinh; chỉ báo 1 lần mỗi lượt vào
  private readonly wrongGateZones: WrongGateZone[];
  private wrongGateActive = false;
  private wrongGateClearSec = 0;

  // Theo dõi toàn cục
  private prevRearPos: Vec2 | null = null;
  private prevFrontPos: Vec2 | null = null;
  private prevYaw: number | null = null;
  private prevEngineRunning = true;
  private rpmHighLatch = false;
  private overSpeedAccumSec = 0;
  private overTotalTimeAccumSec = 0;
  private stationaryHoldSec = 0;
  private faultFlashTimerSec = 0;

  // Theo dõi ngoài bài
  private outsideStopSec = 0;
  private outsideStopCharged = false;
  private outsideTurnAccumRad = 0;
  private outsideTurnBlinkerSeen: -1 | 0 | 1 = 0;
  private outsideTurnCooldownSec = 0;

  // Bài 1: Xuất phát
  private xpWaitSec = 0;
  private xp20sCharged = false;
  private xpCrossedStart = false;
  private xpStartPos: Vec2 | null = null;
  private xpHadLeftAtCross = false;
  private xpTurnedOnLate = false;
  private xpTurnedOffWithin5m = false;
  private xpEvaluated5m = false;

  // Bài 2 & Bài 8: Dừng vạch (Người đi bộ / Đường sắt)
  private stopStationEvaluated = new Set<StationId>();
  private stopStationStopped = new Set<StationId>();

  // Bài 3: Dốc
  private docStopped = false;
  private docStopEvaluated = false;
  private docStopS = 0;
  private docStopElapsedSec = 0;
  private docEntered = false;

  // Bài 4: Vệt bánh xe & vuông góc
  private vetFRPassed = false;
  private vetRRPassed = false;
  private vetFRChecked = false;
  private vetRRChecked = false;
  private vetFRMaxS = -Infinity;
  private vetRRMaxS = -Infinity;

  // Bài 5: Ngã tư (4 lượt)
  private activePassIndex: number | null = null;
  private passCrossedStop = false;
  private passStopEvaluated = false;
  private passRedCharged = false;
  private passGreenWaitSec = 0;
  private pass20sCharged = false;
  private passBlinkerSeen = false;
  private passWrongLaneCharged = false;

  // Bài 7 & 10: Ghép xe dọc / ngang
  private parkConfirmed = new Set<StationId>();
  private parkSettleSec = new Map<StationId, number>();
  private parkMaxCorners = new Map<StationId, number>();
  private parkEnteredStation = new Set<StationId>();

  // Bài 9: Đổi số trên đường bằng
  private doiSoEntryGear = 1;
  private doiSoShiftedUp = false;
  private doiSoShiftedDown = false;
  private doiSoReachedMinSpeed = false;
  private doiSoReducedMaxSpeed = false;
  private doiSoPeakGear = 1;
  private doiSoPassedSign2 = false;
  private doiSoEvaluated = false;

  // Bài 11: Kết thúc
  private ktEntered = false;
  private ktCrossedFinish = false;

  // Tình huống nguy hiểm & Bài tập Dừng khẩn cấp riêng
  private selectedHazardZoneId: string | null = null;
  private hazardDurationSec: number;
  private disableRandomHazard: boolean;
  private hazardState: HazardRuntimeState = this.createEmptyHazardState();
  private emergencyDrillArmed = false;
  private emergencyDrillMoveSec = 0;
  private emergencyDrillTotalSec = 0;

  // Trạng thái đèn trong xe
  private inCarLamp: 'green' | 'red' | 'off' = 'off';

  constructor(layout: CourseLayout, spec: VehicleSpec, options: ExamEngineOptions = {}) {
    this.layout = layout;
    this.spec = spec;
    this.mode = options.mode ?? 'exam';
    this.practiceSettings = { ...DEFAULT_PRACTICE_SETTINGS, ...(options.practiceSettings ?? {}) };
    this.disableRandomHazard = options.disableRandomHazard ?? false;
    this.hazardDurationSec = options.hazardDurationSec ?? 10.5;

    const hangInfo = luatData.hang[layout.cls] as { toc_do_kmh: number; phut: number };
    this.speedLimitKmh = hangInfo.toc_do_kmh;
    this.maxTotalTimeSec = hangInfo.phut * 60;
    this.stationOrder = layout.stations.map((s) => s.id);
    this.wrongGateZones = buildWrongGateZones(layout);

    this.reset(options.forcedHazardZoneId);
  }

  private createEmptyHazardState(): HazardRuntimeState {
    return {
      active: false,
      triggered: false,
      completed: false,
      zoneId: null,
      elapsedSec: 0,
      durationSec: this.hazardDurationSec,
      stoppedInTime: false,
      hazardOnInTime: false,
      everStopped: false,
      everHazardOn: false,
      postEndChecked: false,
      stopPosition: null,
      failedStopRecorded: false,
      failedHazardOnRecorded: false,
    };
  }

  getMode(): ExamMode {
    return this.mode;
  }

  setMode(mode: ExamMode): void {
    this.mode = mode;
  }

  getPracticeSettings(): PracticeSettings {
    return { ...this.practiceSettings };
  }

  updatePracticeSettings(patch: Partial<PracticeSettings>): void {
    this.practiceSettings = { ...this.practiceSettings, ...patch };
  }

  getPhase(): ExamPhase {
    return this.phase;
  }

  getScore(): number {
    return this.score;
  }

  getElapsedSec(): number {
    return this.elapsedSec;
  }

  getMaxTotalTimeSec(): number {
    return this.maxTotalTimeSec;
  }

  getCurrentStationId(): StationId | null {
    return this.currentStationId;
  }

  getActivePassIndex(): number | null {
    return this.activePassIndex;
  }

  getDisqualifyReason(): string | null {
    return this.disqualifyReason;
  }

  getFaults(): readonly FaultRecord[] {
    return this.faults;
  }

  getHazardState(): Readonly<HazardRuntimeState> {
    return this.hazardState;
  }

  getCompletedStationCount(): number {
    let count = 0;
    for (const st of this.stationStates.values()) {
      if (st === 'xong') count++;
    }
    return count;
  }

  getStationStatus(id: StationId): StationStatus {
    return this.stationStates.get(id) ?? 'chua_vao';
  }

  /** Chế độ đèn nóc 3 màu theo QCVN 15:2026 */
  getRoofLampMode(): RoofLampMode {
    if (this.phase === 'ready') return 'ready';
    if (this.hazardState.active || this.phase === 'failed' || this.faultFlashTimerSec > 0) {
      return 'hazard';
    }
    if (this.phase === 'running') return 'testing';
    return 'ready';
  }

  getInCarLamp(): 'green' | 'red' | 'off' {
    return this.inCarLamp;
  }

  /** Đặt lại hoàn toàn trạng thái bài thi */
  reset(forcedHazardZoneId?: string | null): void {
    this.phase = 'ready';
    this.score = luatData.quy_dinh_chung.thang_diem;
    this.elapsedSec = 0;
    this.disqualifyReason = null;
    this.faults = [];
    this.faultSeq = 0;
    this.drivenPath = [];
    this.lastPathPoint = null;

    this.stationStates.clear();
    for (const s of this.layout.stations) {
      this.stationStates.set(s.id, 'chua_vao');
    }
    this.currentStationId = 'xuat_phat';
    this.activeStationTimeSec = 0;
    this.station2MinCount = 0;
    this.expectedOrderIdx = 0;
    this.completedIntersectionPasses.clear();

    this.touchTracker.reset();
    this.curbMountActive = false;
    this.curbClearSec = 0;
    this.wrongGateActive = false;
    this.wrongGateClearSec = 0;
    this.prevRearPos = null;
    this.prevFrontPos = null;
    this.prevYaw = null;
    this.prevEngineRunning = true;
    this.rpmHighLatch = false;
    this.overSpeedAccumSec = 0;
    this.overTotalTimeAccumSec = 0;
    this.stationaryHoldSec = 0;
    this.faultFlashTimerSec = 0;

    this.outsideStopSec = 0;
    this.outsideStopCharged = false;
    this.outsideTurnAccumRad = 0;
    this.outsideTurnBlinkerSeen = 0;
    this.outsideTurnCooldownSec = 0;

    this.xpWaitSec = 0;
    this.xp20sCharged = false;
    this.xpCrossedStart = false;
    this.xpStartPos = null;
    this.xpHadLeftAtCross = false;
    this.xpTurnedOnLate = false;
    this.xpTurnedOffWithin5m = false;
    this.xpEvaluated5m = false;

    this.stopStationEvaluated.clear();
    this.stopStationStopped.clear();

    this.docStopped = false;
    this.docStopEvaluated = false;
    this.docStopS = 0;
    this.docStopElapsedSec = 0;
    this.docEntered = false;

    this.vetFRPassed = false;
    this.vetRRPassed = false;
    this.vetFRChecked = false;
    this.vetRRChecked = false;
    this.vetFRMaxS = -Infinity;
    this.vetRRMaxS = -Infinity;

    this.resetPassState();
    this.parkConfirmed.clear();
    this.parkSettleSec.clear();
    this.parkMaxCorners.clear();
    this.parkEnteredStation.clear();

    this.doiSoEntryGear = 1;
    this.doiSoShiftedUp = false;
    this.doiSoShiftedDown = false;
    this.doiSoReachedMinSpeed = false;
    this.doiSoReducedMaxSpeed = false;
    this.doiSoPeakGear = 1;
    this.doiSoPassedSign2 = false;
    this.doiSoEvaluated = false;

    this.ktEntered = false;
    this.ktCrossedFinish = false;

    this.hazardState = this.createEmptyHazardState();
    this.emergencyDrillArmed = false;
    this.emergencyDrillMoveSec = 0;
    this.emergencyDrillTotalSec = 0;
    if (forcedHazardZoneId !== undefined) {
      this.selectedHazardZoneId = forcedHazardZoneId;
    } else if (this.disableRandomHazard || this.layout.hazardZones.length === 0) {
      this.selectedHazardZoneId = null;
    } else {
      const idx = Math.floor(Math.random() * this.layout.hazardZones.length);
      this.selectedHazardZoneId = this.layout.hazardZones[idx].id;
    }
    this.inCarLamp = 'off';
  }

  private resetPassState(): void {
    this.activePassIndex = null;
    this.passCrossedStop = false;
    this.passStopEvaluated = false;
    this.passRedCharged = false;
    this.passGreenWaitSec = 0;
    this.pass20sCharged = false;
    this.passBlinkerSeen = false;
    this.passWrongLaneCharged = false;
  }

  /** Bắt đầu lượt thi thử từ Bài 1 · Xuất phát */
  startExam(initialState: VehicleState, forcedHazardZoneId?: string | null): ExamStepOutput {
    this.mode = 'exam';
    this.reset(forcedHazardZoneId);
    this.phase = 'running';
    this.currentStationId = 'xuat_phat';
    this.stationStates.set('xuat_phat', 'dang_thi');
    this.seedPrevPose(initialState);

    return {
      newFaults: [],
      voiceCues: [{ priority: 'hieu_lenh', text: `${VOICE_GK.chuan_bi} ${VOICE_GK.xuat_phat}` }],
      sfxCues: ['station_enter'],
      stopFeedback: null,
      finishedNow: false,
    };
  }

  /** Bắt đầu luyện tập tại bất kỳ bài nào */
  startPracticeAtStation(
    stationId: StationId,
    initialState: VehicleState,
    forcedHazardZoneId: string | null = null,
  ): ExamStepOutput {
    this.mode = 'practice';
    this.reset(forcedHazardZoneId);
    this.phase = 'running';
    this.currentStationId = stationId;
    this.stationStates.set(stationId, 'dang_thi');
    this.expectedOrderIdx = Math.max(0, this.stationOrder.indexOf(stationId));
    this.seedPrevPose(initialState);
    if (stationId === 'doc') {
      this.docEntered = true;
    } else if (stationId === 'ket_thuc') {
      this.ktEntered = true;
    } else if (stationId === 'doi_so') {
      this.doiSoEntryGear = initialState.transmission === 'MT' ? Math.max(1, initialState.manualGear) : 1;
      this.doiSoPeakGear = this.doiSoEntryGear;
    } else if (stationId === 'nga_tu') {
      let bestPass = this.layout.intersection.passes[0];
      let bestDist = Infinity;
      for (const p of this.layout.intersection.passes) {
        const d = Math.hypot(initialState.x - p.entryPose.x, initialState.z - p.entryPose.z);
        if (d < bestDist) {
          bestDist = d;
          bestPass = p;
        }
      }
      this.activePassIndex = bestPass ? bestPass.passIndex : 1;
    }

    const voiceText =
      stationId === 'xuat_phat'
        ? `${VOICE_GK.chuan_bi} ${VOICE_GK.xuat_phat}`
        : STATION_ENTER_VOICE[stationId] ?? `Luyện tập ${STATION_NAME_BY_ID[stationId]}`;

    return {
      newFaults: [],
      voiceCues: [{ priority: 'hieu_lenh', text: voiceText }],
      sfxCues: ['station_enter'],
      stopFeedback: null,
      finishedNow: false,
    };
  }

  /** Bắt đầu bài luyện tập chuyên biệt Dừng khẩn cấp (kích hoạt còi hú báo động tự động khi xe chạy hoặc sau vài giây) */
  startEmergencyDrill(initialState: VehicleState, immediate = false): ExamStepOutput {
    this.mode = 'practice';
    this.reset(null);
    this.phase = 'running';
    this.currentStationId = null;
    this.seedPrevPose(initialState);
    if (immediate) {
      return this.triggerHazardNow('emergency_drill', initialState);
    }
    this.emergencyDrillArmed = true;
    this.emergencyDrillMoveSec = 0;
    this.emergencyDrillTotalSec = 0;
    return {
      newFaults: [],
      voiceCues: [
        {
          priority: 'hieu_lenh',
          text: 'Bài tập Dừng khẩn cấp: Hãy cho xe di chuyển bình thường. Khi nghe tiếng còi hú báo động, đạp phanh dừng hẳn trong 3 giây và bấm đèn khẩn cấp phím X trong 5 giây!',
        },
      ],
      sfxCues: ['station_enter'],
      stopFeedback: null,
      finishedNow: false,
    };
  }

  /** Khởi tạo vị trí ban đầu không tạo nhảy vọt delta */
  seedPrevPose(state: VehicleState): void {
    this.prevRearPos = { x: state.x, z: state.z };
    this.prevFrontPos = getFrontBumperCenter(state, this.spec);
    this.prevYaw = state.yaw;
    this.prevEngineRunning = state.engineRunning;
    this.lastPathPoint = { x: state.x, z: state.z };
    this.drivenPath.push({ x: state.x, z: state.z });
  }

  /** Kích hoạt ngay 1 tình huống nguy hiểm (dùng cho nút test hoặc kiểm thử tự động) */
  triggerHazardNow(zoneId = 'manual', state?: VehicleState): ExamStepOutput {
    const out: ExamStepOutput = {
      newFaults: [],
      voiceCues: [],
      sfxCues: [],
      stopFeedback: null,
      finishedNow: false,
    };
    if (this.phase !== 'running' || this.hazardState.active) return out;
    this.hazardState = {
      active: true,
      triggered: true,
      completed: false,
      zoneId,
      elapsedSec: 0,
      durationSec: this.hazardDurationSec,
      stoppedInTime: false,
      hazardOnInTime: false,
      everStopped: false,
      everHazardOn: Boolean(state?.hazard),
      postEndChecked: false,
      stopPosition: null,
      failedStopRecorded: false,
      failedHazardOnRecorded: false,
    };
    out.sfxCues.push('hazard_alarm');
    out.voiceCues.push({ priority: 'nguy_hiem', text: VOICE_GK.nguy_hiem });
    return out;
  }

  /** Báo sự cố va chạm nghiêm trọng (tông cọc, rào đường sắt, xe đang chờ, người đi bộ) */
  triggerCollision(state: VehicleState, detail = 'Va chạm chướng ngại vật mất an toàn'): ExamStepOutput {
    const out: ExamStepOutput = {
      newFaults: [],
      voiceCues: [],
      sfxCues: [],
      stopFeedback: null,
      finishedNow: false,
    };
    if (this.phase !== 'running') return out;
    this.recordFault('chung', 'tai_nan', 'chung', state, out, detail);
    return out;
  }

  /**
   * Bước cập nhật 120 Hz (hoặc bất kỳ dt nhỏ) đồng bộ với vật lý xe & đèn ngã tư.
   */
  step(
    dt: number,
    state: VehicleState,
    trafficLights: IntersectionLightState,
    stepMeta: { stalledThisStep?: boolean } = {},
  ): ExamStepOutput {
    const out: ExamStepOutput = {
      newFaults: [],
      voiceCues: [],
      sfxCues: [],
      stopFeedback: null,
      finishedNow: false,
    };

    if (this.phase !== 'running') {
      return out;
    }

    if (!this.prevRearPos || !this.prevFrontPos || this.prevYaw === null) {
      this.seedPrevPose(state);
    }

    const prevRear = this.prevRearPos!;
    const prevFront = this.prevFrontPos!;
    const currRear: Vec2 = { x: state.x, z: state.z };
    const currFront = getFrontBumperCenter(state, this.spec);

    this.elapsedSec += dt;
    if (this.faultFlashTimerSec > 0) {
      this.faultFlashTimerSec = Math.max(0, this.faultFlashTimerSec - dt);
    }

    // Lưu vết đường xe chạy cho bảng kết quả (cách nhau >= 1,2 m)
    if (
      !this.lastPathPoint ||
      Math.hypot(currRear.x - this.lastPathPoint.x, currRear.z - this.lastPathPoint.z) >= 1.2
    ) {
      this.lastPathPoint = { x: currRear.x, z: currRear.z };
      this.drivenPath.push({ x: currRear.x, z: currRear.z });
    }

    // Đếm thời gian xe đứng yên (|v| < 0,05 m/s)
    const absSpeed = Math.abs(state.speed);
    if (absSpeed < this.stopThresholdMs) {
      this.stationaryHoldSec += dt;
    } else {
      this.stationaryHoldSec = 0;
    }
    const isStoppedConfirmed = this.stationaryHoldSec >= this.stopMinHoldSec;

    // 1. Kiểm tra lỗi chung toàn bài (chết máy, vòng tua, quá tốc độ, quá tổng giờ, leo vỉa, mất an toàn)
    this.checkGlobalRules(dt, state, stepMeta, out);
    if (this.phase !== 'running') {
      this.commitPrevPose(currRear, currFront, state);
      return out;
    }

    // 2. Xác định bài hiện tại & chuyển tiếp cổng vào/ra
    this.updateStationTransitions(prevRear, currRear, prevFront, currFront, state, out);
    if (this.phase !== 'running') {
      this.commitPrevPose(currRear, currFront, state);
      return out;
    }

    // 3. Xử lý tình huống nguy hiểm (nếu đang kích hoạt hoặc vừa đi qua vùng chọn)
    this.updateHazardSituation(dt, state, currRear, isStoppedConfirmed, out);
    if (this.phase !== 'running') {
      this.commitPrevPose(currRear, currFront, state);
      return out;
    }

    // 4. Chấm điểm chi tiết cho bài hiện tại (hoặc ngoài bài)
    if (this.currentStationId) {
      this.activeStationTimeSec += dt;
      this.stepActiveStation(
        dt,
        this.currentStationId,
        prevRear,
        currRear,
        prevFront,
        currFront,
        state,
        trafficLights,
        isStoppedConfirmed,
        out,
      );
    } else {
      this.stepOutsideStations(dt, state, isStoppedConfirmed, out);
    }

    this.commitPrevPose(currRear, currFront, state);
    return out;
  }

  private commitPrevPose(currRear: Vec2, currFront: Vec2, state: VehicleState): void {
    this.prevRearPos = currRear;
    this.prevFrontPos = currFront;
    this.prevYaw = state.yaw;
    this.prevEngineRunning = state.engineRunning;
  }

  private checkGlobalRules(
    dt: number,
    state: VehicleState,
    stepMeta: { stalledThisStep?: boolean },
    out: ExamStepOutput,
  ): void {
    // 1a. Chết máy (-5 mỗi lần)
    const stalledNow =
      Boolean(stepMeta.stalledThisStep) || (this.prevEngineRunning && !state.engineRunning && state.stalled);
    if (stalledNow) {
      this.recordFault('chung', 'chet_may', this.currentStationId ?? 'chung', state, out);
    }

    // 1b. Vòng tua > 4000 v/p (-5 mỗi lần, có trễ nhả dưới 3800 v/p)
    if (state.rpm > this.maxRpm && !this.rpmHighLatch) {
      this.rpmHighLatch = true;
      this.recordFault(
        'chung',
        'vong_tua',
        this.currentStationId ?? 'chung',
        state,
        out,
        `${Math.round(state.rpm)} v/p`,
      );
    } else if (state.rpm < this.maxRpm - 200) {
      this.rpmHighLatch = false;
    }

    // 1c. Quá tốc độ (-1 mỗi 3s, trừ bài Thay đổi số)
    const kmh = Math.abs(state.speed) * 3.6;
    if (this.currentStationId !== 'doi_so' && kmh > this.speedLimitKmh + 0.05) {
      this.overSpeedAccumSec += dt;
      if (this.overSpeedAccumSec >= 3.0) {
        this.overSpeedAccumSec -= 3.0;
        this.recordFault(
          'chung',
          'qua_toc_do',
          this.currentStationId ?? 'chung',
          state,
          out,
          `${kmh.toFixed(1)} km/h > ${this.speedLimitKmh} km/h`,
        );
      }
    } else {
      this.overSpeedAccumSec = Math.max(0, this.overSpeedAccumSec - dt * 0.5);
    }

    // 1d. Quá tổng thời gian (-1 mỗi 3s)
    const ignoreTime = this.mode === 'practice' && this.practiceSettings.disableTimeLimit;
    if (!ignoreTime && this.elapsedSec > this.maxTotalTimeSec) {
      this.overTotalTimeAccumSec += dt;
      if (this.overTotalTimeAccumSec >= 3.0) {
        this.overTotalTimeAccumSec -= 3.0;
        this.recordFault('chung', 'qua_tong_gio', 'chung', state, out);
      }
    }

    // 1d'. Vào nhầm cửa của hạng xe khác (Bài 4 / 6 / 7 / 10) -> đi không đúng hình của hạng xe
    const wrongGate = findWrongGate(this.wrongGateZones, state.wheels);
    if (wrongGate) {
      this.wrongGateClearSec = 0;
      if (!this.wrongGateActive) {
        this.wrongGateActive = true;
        this.recordFault(
          this.faultSectionForStation(wrongGate.stationId),
          'sai_hinh',
          wrongGate.stationId,
          state,
          out,
          'Vào nhầm cửa của hạng xe khác',
        );
        if (this.phase !== 'running') return;
      }
    } else if (this.wrongGateActive) {
      this.wrongGateClearSec += dt;
      if (this.wrongGateClearSec >= 2.0) this.wrongGateActive = false;
    }

    // 1e. Bánh xe leo lên bó vỉa (truất quyền)
    const curbHit = findCurbMountContact(state.wheels, this.layout.curbLines);
    if (curbHit) {
      this.curbClearSec = 0;
      if (!this.curbMountActive) {
        this.curbMountActive = true;
        this.recordFault(
          'chung',
          'len_via',
          this.currentStationId ?? 'chung',
          state,
          out,
          `Bánh ${curbHit.wheelId} leo vỉa`,
        );
      }
      return;
    }
    if (this.curbMountActive) {
      this.curbClearSec += dt;
      if (this.curbClearSec >= 1.2) this.curbMountActive = false;
    }

    // 1f. Chạy lao ra ngoài biên sân (tai nạn / mất an toàn)
    const wb = this.layout.worldBounds;
    if (
      state.x < wb.minX - 6 ||
      state.x > wb.maxX + 6 ||
      state.z < wb.minZ - 6 ||
      state.z > wb.maxZ + 6
    ) {
      this.recordFault('chung', 'tai_nan', 'chung', state, out, 'Xe chạy ra ngoài giới hạn an toàn sân thi');
    }
  }

  private updateStationTransitions(
    prevRear: Vec2,
    currRear: Vec2,
    prevFront: Vec2,
    currFront: Vec2,
    state: VehicleState,
    out: ExamStepOutput,
  ): void {
    // 1. Kiểm tra thoát bài hiện tại (cổng ra hoặc rời khỏi vùng bài)
    if (this.currentStationId && this.currentStationId !== 'nga_tu') {
      const st = this.getStation(this.currentStationId);
      const exitedGate = checkGateCrossing(prevRear, currRear, st.exitGate, 1.8) === 1;
      const leftBounds = !pointInBox(currRear, st.bounds, 2.2) && !pointInBox(currFront, st.bounds, 2.2);

      if (exitedGate || (this.currentStationId !== 'xuat_phat' && leftBounds)) {
        this.onExitStation(st, exitedGate, state, out);
        if (this.phase !== 'running') return;
      }
    }

    // 2. Kiểm tra vào ngã tư (4 lượt riêng biệt)
    if (this.currentStationId !== 'nga_tu') {
      for (const pass of this.layout.intersection.passes) {
        const crossed = checkGateCrossing(prevFront, currFront, pass.entryGate, 1.6);
        if (crossed === 1) {
          this.enterIntersectionPass(pass, state, out);
          return;
        }
        // Đi ngược chiều vào cổng ra của 1 lượt ngã tư -> lỗi đè vạch / sai làn ngã tư
        const wrongWay = checkGateCrossing(prevFront, currFront, pass.exitGate, 0.25);
        if (wrongWay === -1 && !this.passWrongLaneCharged) {
          this.passWrongLaneCharged = true;
          this.recordFault('nga_tu', 'nt_de_vach_ke', 'nga_tu', state, out, 'Đi ngược chiều vào nhánh ngã tư');
          return;
        }
      }
    }

    // 3. Kiểm tra vào 1 trong 10 bài còn lại
    if (!this.currentStationId) {
      for (const st of this.layout.stations) {
        if (st.id === 'nga_tu') continue;
        const alreadyDone = this.stationStates.get(st.id) === 'xong';
        if (alreadyDone && this.mode === 'exam') continue;

        const crossedEntry = checkGateCrossing(prevFront, currFront, st.entryGate, 1.6);
        let insideBox = !alreadyDone && pointInBox(currFront, st.bounds, 0.2) && st.id !== 'xuat_phat';

        // Trên bản đồ SVG, đường biên Bắc (Bài 9), đường ngang Tây (Bài 10) và trục Nam ngã tư (Bài 11) là hành lang dùng chung 2 chiều:
        // chỉ vào bài bằng vùng bao khi xe thực sự đi đúng chiều vào bài và ở đoạn đầu bài.
        const isSvgSharedCorridor =
          this.layout.layoutKind === 'svg' &&
          (st.id === 'doi_so' || st.id === 'ghep_ngang' || st.id === 'ket_thuc');
        if (isSvgSharedCorridor && insideBox) {
          const efx = Math.sin(st.entryPose.yaw);
          const efz = Math.cos(st.entryPose.yaw);
          const headingDot = Math.sin(state.yaw) * efx + Math.cos(state.yaw) * efz;
          const sFromEntry =
            (state.x - st.entryPose.x) * efx + (state.z - st.entryPose.z) * efz;
          if (headingDot < 0.5 || sFromEntry > 18) {
            insideBox = false;
          }
        }

        // Đi ngược chiều vào cổng ra của bài khi chưa thi bài đó -> sai_hinh
        // (trên SVG bỏ qua khi xe đang quá cảnh chiều ngược lại trước khi tới lượt bài đó)
        const skipSharedExitBackCheck =
          (this.layout.layoutKind === 'svg' &&
            st.id === 'doi_so' &&
            this.stationStates.get('duong_sat') !== 'xong') ||
          (this.layout.layoutKind === 'svg' &&
            st.id === 'ghep_ngang' &&
            this.stationStates.get('doi_so') !== 'xong') ||
          (this.layout.layoutKind === 'svg' &&
            st.id === 'ket_thuc' &&
            this.stationStates.get('ghep_ngang') !== 'xong');
        if (
          this.mode === 'exam' &&
          this.stationStates.get(st.id) === 'chua_vao' &&
          !skipSharedExitBackCheck
        ) {
          const wrongBack = checkGateCrossing(prevFront, currFront, st.exitGate, 1.2);
          if (wrongBack === -1) {
            const sec = this.faultSectionForStation(st.id);
            this.recordFault(sec, 'sai_hinh', st.id, state, out, `Đi ngược chiều vào ${st.shortName}`);
            return;
          }
        }

        if (crossedEntry === 1 || insideBox) {
          this.onEnterStation(st, state, out);
          return;
        }
      }
    }
  }

  private enterIntersectionPass(
    pass: IntersectionPassSpec,
    state: VehicleState,
    out: ExamStepOutput,
  ): void {
    this.currentStationId = 'nga_tu';
    this.stationStates.set('nga_tu', 'dang_thi');
    this.activeStationTimeSec = 0;
    this.station2MinCount = 0;
    this.resetPassState();
    this.activePassIndex = pass.passIndex;

    // Kiểm tra đi đúng trình tự lượt ngã tư trong chế độ thi thử
    if (this.mode === 'exam' && this.completedIntersectionPasses.has(pass.passIndex)) {
      this.recordFault(
        'nga_tu',
        'nt_de_vach_ke',
        'nga_tu',
        state,
        out,
        `Lặp sai lượt ngã tư số ${pass.passIndex}`,
      );
      return;
    }

    const dirTxt =
      pass.maneuver === 'left'
        ? 'Rẽ trái (bật xi-nhan trái)'
        : pass.maneuver === 'right'
          ? 'Rẽ phải (bật xi-nhan phải)'
          : 'Đi thẳng';
    out.voiceCues.push({
      priority: 'hieu_lenh',
      text: `${VOICE_GK.bai_nga_tu} Lượt ${pass.passIndex}: ${dirTxt}.`,
    });
    out.sfxCues.push('station_enter');
  }

  private onEnterStation(st: StationBlock, state: VehicleState, out: ExamStepOutput): void {
    // Kiểm tra trình tự bài trong chế độ Thi thử (tránh bỏ bài -> sai_hinh)
    if (this.mode === 'exam' && st.id !== 'xuat_phat') {
      const idx = this.stationOrder.indexOf(st.id);
      if (idx > this.expectedOrderIdx + 1) {
        // Kiểm tra xem có bài bắt buộc nào đứng trước bị bỏ qua không (trừ nga_tu có nhiều lượt)
        const skipped = this.stationOrder
          .slice(this.expectedOrderIdx, idx)
          .filter((sid) => sid !== 'nga_tu' && this.stationStates.get(sid) === 'chua_vao');
        if (skipped.length > 0) {
          const sec = this.faultSectionForStation(st.id);
          this.recordFault(
            sec,
            'sai_hinh',
            st.id,
            state,
            out,
            `Bỏ qua ${STATION_NAME_BY_ID[skipped[0]]}`,
          );
          if (this.phase !== 'running') return;
        }
      }
    }

    this.currentStationId = st.id;
    this.stationStates.set(st.id, 'dang_thi');
    this.activeStationTimeSec = 0;
    this.station2MinCount = 0;
    this.outsideStopSec = 0;
    this.outsideStopCharged = false;
    this.outsideTurnAccumRad = 0;

    if (st.id === 'doc') {
      this.docEntered = true;
      this.docStopped = false;
      this.docStopEvaluated = false;
      this.docStopElapsedSec = 0;
    } else if (st.id === 'vet_banh_vuong_goc') {
      this.vetFRPassed = false;
      this.vetRRPassed = false;
      this.vetFRChecked = false;
      this.vetRRChecked = false;
      this.vetFRMaxS = -Infinity;
      this.vetRRMaxS = -Infinity;
    } else if (st.id === 'ghep_doc' || st.id === 'ghep_ngang') {
      this.parkEnteredStation.add(st.id);
      this.parkSettleSec.set(st.id, 0);
      this.parkMaxCorners.set(st.id, 0);
    } else if (st.id === 'doi_so') {
      this.doiSoEntryGear = state.transmission === 'MT' ? Math.max(1, state.manualGear) : 1;
      this.doiSoPeakGear = this.doiSoEntryGear;
      this.doiSoShiftedUp = false;
      this.doiSoShiftedDown = false;
      this.doiSoReachedMinSpeed = false;
      this.doiSoReducedMaxSpeed = false;
      this.doiSoPassedSign2 = false;
      this.doiSoEvaluated = false;
    } else if (st.id === 'ket_thuc') {
      this.ktEntered = true;
      this.ktCrossedFinish = false;
    }

    const cue = STATION_ENTER_VOICE[st.id];
    if (cue) {
      out.voiceCues.push({ priority: 'hieu_lenh', text: cue });
    }
    out.sfxCues.push('station_enter');
  }

  private onExitStation(
    st: StationBlock,
    exitedThroughGate: boolean,
    state: VehicleState,
    out: ExamStepOutput,
  ): void {
    // Đánh giá kết thúc từng bài khi xe rời bài
    if (st.id === 'nguoi_di_bo' || st.id === 'duong_sat') {
      if (!this.stopStationStopped.has(st.id) && !this.stopStationEvaluated.has(st.id)) {
        this.stopStationEvaluated.add(st.id);
        this.recordFault(st.id, 'khong_dung_vach', st.id, state, out);
      }
    } else if (st.id === 'doc') {
      if (this.docEntered && !this.docStopped) {
        this.recordFault('doc', 'doc_khong_dung', 'doc', state, out);
      }
    } else if (st.id === 'vet_banh_vuong_goc') {
      if (!this.vetFRPassed || !this.vetRRPassed) {
        if (!this.vetFRChecked || !this.vetRRChecked) {
          this.recordFault(
            'vet_banh_vuong_goc',
            'khong_qua_vet',
            'vet_banh_vuong_goc',
            state,
            out,
            'Bánh bên phụ không đi qua vệt bánh xe',
          );
        }
      }
    } else if (st.id === 'ghep_doc' || st.id === 'ghep_ngang') {
      if (!this.parkConfirmed.has(st.id)) {
        const maxCorners = this.parkMaxCorners.get(st.id) ?? 0;
        if (maxCorners >= 2) {
          // Đã đưa xe vào chuồng nhưng chưa hoàn thành đúng vị trí/chưa nhận tín hiệu
          this.recordFault('ghep', 'ghep_sai_vi_tri', st.id, state, out);
        } else {
          // Bỏ qua hoặc không ghép được xe vào ô đỗ -> truất quyền
          this.recordFault('ghep', 'chua_ghep_duoc', st.id, state, out);
        }
      }
    } else if (st.id === 'doi_so') {
      if (!this.doiSoEvaluated) {
        this.evaluateDoiSo(state, out);
      }
    } else if (st.id === 'ket_thuc') {
      if (exitedThroughGate) {
        this.completeFinishLine(state, out);
      } else if (this.ktEntered && !this.ktCrossedFinish) {
        this.recordFault('ket_thuc', 'khong_qua_vach_kt', 'ket_thuc', state, out);
      }
    }

    if (this.phase !== 'running') return;

    this.stationStates.set(st.id, 'xong');
    const idx = this.stationOrder.indexOf(st.id);
    if (idx >= this.expectedOrderIdx) {
      this.expectedOrderIdx = idx + 1;
    }
    this.currentStationId = null;
    this.activeStationTimeSec = 0;
    this.station2MinCount = 0;
  }

  private stepActiveStation(
    dt: number,
    stationId: StationId,
    prevRear: Vec2,
    currRear: Vec2,
    prevFront: Vec2,
    currFront: Vec2,
    state: VehicleState,
    trafficLights: IntersectionLightState,
    isStoppedConfirmed: boolean,
    out: ExamStepOutput,
  ): void {
    // 1. Cảm biến vạch giới hạn (đè vạch -5, giữ 5s -5) cho các bài có vạch hình
    if (
      stationId === 'vet_banh_vuong_goc' ||
      stationId === 'quanh_co' ||
      stationId === 'ghep_doc' ||
      stationId === 'ghep_ngang'
    ) {
      const sec = this.faultSectionForStation(stationId);
      const contacts = checkWheelsAgainstLimitLines(state.wheels, this.layout.limitLines, stationId);
      for (const [key, contact] of contacts) {
        const res = this.touchTracker.update(key, contact.clearanceM, dt);
        if (res.newTouch) {
          this.recordFault(
            sec,
            'de_vach',
            stationId,
            state,
            out,
            `Bánh ${contact.wheelId} đè vạch (${Math.abs(contact.clearanceM * 100).toFixed(1)} cm)`,
          );
        }
        if (res.repeat5s) {
          this.recordFault(
            sec,
            'de_vach_5s',
            stationId,
            state,
            out,
            `Bánh ${contact.wheelId} giữ trên vạch quá 5 giây`,
          );
        }
      }
    }

    // 2. Giới hạn 2 phút/bài (120 s) cho Bài 4, 6, 7, 9, 10
    const ignoreTime = this.mode === 'practice' && this.practiceSettings.disableTimeLimit;
    if (
      !ignoreTime &&
      (stationId === 'vet_banh_vuong_goc' ||
        stationId === 'quanh_co' ||
        stationId === 'ghep_doc' ||
        stationId === 'ghep_ngang' ||
        stationId === 'doi_so')
    ) {
      const expectedBuckets = Math.floor(this.activeStationTimeSec / this.maxStationSec);
      if (expectedBuckets > this.station2MinCount) {
        this.station2MinCount = expectedBuckets;
        const sec = this.faultSectionForStation(stationId);
        this.recordFault(sec, 'bai_qua_2p', stationId, state, out);
      }
    }

    // 3. Quy tắc riêng từng bài
    switch (stationId) {
      case 'xuat_phat':
        this.stepXuatPhat(dt, prevFront, currFront, state, out);
        break;
      case 'nguoi_di_bo':
      case 'duong_sat':
        this.stepStopLineStation(stationId, state, isStoppedConfirmed, out);
        break;
      case 'doc':
        this.stepDoc(dt, state, isStoppedConfirmed, out);
        break;
      case 'vet_banh_vuong_goc':
        this.stepVetBanh(state, out);
        break;
      case 'nga_tu':
        this.stepNgaTu(dt, prevRear, currRear, prevFront, currFront, state, trafficLights, isStoppedConfirmed, out);
        break;
      case 'ghep_doc':
      case 'ghep_ngang':
        this.stepGhepXe(dt, stationId, state, out);
        break;
      case 'doi_so':
        this.stepDoiSo(state, out);
        break;
      case 'ket_thuc':
        this.stepKetThuc(prevRear, currRear, state, out);
        break;
      case 'quanh_co':
        break;
    }
  }

  private stepXuatPhat(
    dt: number,
    prevFront: Vec2,
    currFront: Vec2,
    state: VehicleState,
    out: ExamStepOutput,
  ): void {
    const st = this.getStation('xuat_phat');

    if (!this.xpCrossedStart) {
      this.xpWaitSec += dt;
      if (this.xpWaitSec > 30.0) {
        this.recordFault('xuat_phat', 'xp_qua_30s', 'xuat_phat', state, out);
        return;
      }
      if (this.xpWaitSec > 20.0 && !this.xp20sCharged) {
        this.xp20sCharged = true;
        this.recordFault('xuat_phat', 'xp_qua_20s', 'xuat_phat', state, out);
      }

      // Kiểm tra đầu xe vượt qua vạch xuất phát (stopLine của xuat_phat)
      const startLine = this.layout.stopLines.find((s) => s.stationId === 'xuat_phat');
      let crossed = false;
      if (startLine) {
        const m = measureStopLineDistance(state, this.spec, startLine);
        if (m.distanceM <= 0) crossed = true;
      } else if (checkGateCrossing(prevFront, currFront, st.exitGate, 1.5) === 1) {
        crossed = true;
      }

      if (crossed) {
        this.xpCrossedStart = true;
        this.xpStartPos = { x: state.x, z: state.z };
        this.xpHadLeftAtCross = state.blinker === -1;
        this.xpTurnedOnLate = false;
        this.xpTurnedOffWithin5m = false;

        if (!state.seatbelt) {
          this.recordFault('xuat_phat', 'khong_day_an_toan', 'xuat_phat', state, out);
        }
      }
      return;
    }

    // Sau khi qua vạch xuất phát: theo dõi xi-nhan trái trong 5 m tiếp theo
    if (!this.xpEvaluated5m && this.xpStartPos) {
      if (!this.xpHadLeftAtCross && state.blinker === -1) {
        this.xpTurnedOnLate = true;
      }
      if (this.xpHadLeftAtCross && state.blinker !== -1) {
        this.xpTurnedOffWithin5m = true;
      }

      const distAfterStart = Math.hypot(state.x - this.xpStartPos.x, state.z - this.xpStartPos.z);
      const limitM = 5.0; // Không tắt xi nhan trái trong khoảng 5 mét sau vạch xuất phát
      if (distAfterStart >= limitM) {
        this.xpEvaluated5m = true;
        const stillLeftOn = state.blinker === -1;
        // Quy tắc không cộng dồn trong luat-sahinh.json:
        // - Không bật trước vạch + bật muộn (hoặc vẫn để bật sau 5m) -> xinhan_khong_kip (-5)
        // - Không bật hoàn toàn -> khong_xinhan_trai (-5)
        // - Có bật lúc xuất phát nhưng sau 5m chưa tắt -> khong_tat_xinhan (-5)
        if (!this.xpHadLeftAtCross && (this.xpTurnedOnLate || stillLeftOn)) {
          this.recordFault('xuat_phat', 'xinhan_khong_kip', 'xuat_phat', state, out);
        } else if (!this.xpHadLeftAtCross) {
          this.recordFault('xuat_phat', 'khong_xinhan_trai', 'xuat_phat', state, out);
        } else if (!this.xpTurnedOffWithin5m && stillLeftOn) {
          this.recordFault('xuat_phat', 'khong_tat_xinhan', 'xuat_phat', state, out);
        }

        // Hoàn thành Bài 1
        this.stationStates.set('xuat_phat', 'xong');
        this.expectedOrderIdx = Math.max(this.expectedOrderIdx, 1);
        this.currentStationId = null;
      }
    }
  }

  private stepStopLineStation(
    stationId: 'nguoi_di_bo' | 'duong_sat',
    state: VehicleState,
    isStoppedConfirmed: boolean,
    out: ExamStepOutput,
  ): void {
    if (this.stopStationEvaluated.has(stationId)) return;
    if (!isStoppedConfirmed) return;

    const stopLine = this.layout.stopLines.find((s) => s.stationId === stationId);
    if (!stopLine) return;

    const m = measureStopLineDistance(state, this.spec, stopLine);
    // Chỉ chấm khi xe ở trong khoảng hợp lý gần vạch dừng (-6 m .. +10 m)
    if (Math.abs(m.distanceM) > 10) return;

    this.stopStationStopped.add(stationId);
    this.stopStationEvaluated.add(stationId);

    const tol = this.stopToleranceDefaultM; // 0.50 m
    if (m.distanceM < 0) {
      const cm = Math.round(Math.abs(m.distanceM) * 100);
      out.stopFeedback = {
        stationId,
        distanceM: m.distanceM,
        status: 'over',
        text: `Dừng quá vạch ${cm} cm`,
      };
      this.recordFault(stationId, 'dung_qua', stationId, state, out, `Quá vạch ${cm} cm`);
    } else if (m.distanceM > tol) {
      const cm = Math.round(m.distanceM * 100);
      out.stopFeedback = {
        stationId,
        distanceM: m.distanceM,
        status: 'short',
        text: `Dừng chưa đến vạch: còn cách ${cm} cm (> 50 cm)`,
      };
      this.recordFault(stationId, 'dung_chua_den', stationId, state, out, `Cách vạch ${cm} cm`);
    } else {
      const cm = Math.round(m.distanceM * 100);
      out.stopFeedback = {
        stationId,
        distanceM: m.distanceM,
        status: 'ok',
        text: `Dừng đúng vạch: cách ${cm} cm`,
      };
      out.sfxCues.push('park_ok');
    }
  }

  private stepDoc(
    dt: number,
    state: VehicleState,
    isStoppedConfirmed: boolean,
    out: ExamStepOutput,
  ): void {
    const ramp = this.layout.ramp;
    const stopLine = this.layout.stopLines.find((s) => s.stationId === 'doc');
    if (!stopLine) return;

    const sAlongRamp =
      (state.x - ramp.startCenter.x) * ramp.forward.x +
      (state.z - ramp.startCenter.z) * ramp.forward.z;

    if (!this.docStopped) {
      if (isStoppedConfirmed && sAlongRamp > 1.0 && sAlongRamp < ramp.upLength + ramp.crestLength) {
        this.docStopped = true;
        this.docStopS = sAlongRamp;
        this.docStopElapsedSec = 0;

        if (!this.docStopEvaluated) {
          this.docStopEvaluated = true;
          const m = measureStopLineDistance(state, this.spec, stopLine);
          const tol = this.stopToleranceDefaultM;
          if (m.distanceM < 0) {
            const cm = Math.round(Math.abs(m.distanceM) * 100);
            out.stopFeedback = {
              stationId: 'doc',
              distanceM: m.distanceM,
              status: 'over',
              text: `Dừng quá vạch ngang dốc ${cm} cm`,
            };
            this.recordFault('doc', 'doc_qua_vach', 'doc', state, out, `Quá vạch ${cm} cm`);
            return;
          } else if (m.distanceM > tol) {
            const cm = Math.round(m.distanceM * 100);
            out.stopFeedback = {
              stationId: 'doc',
              distanceM: m.distanceM,
              status: 'short',
              text: `Dừng chưa đến vạch dốc: cách ${cm} cm`,
            };
            this.recordFault('doc', 'doc_chua_den', 'doc', state, out, `Cách vạch ${cm} cm`);
          } else {
            const cm = Math.round(m.distanceM * 100);
            out.stopFeedback = {
              stationId: 'doc',
              distanceM: m.distanceM,
              status: 'ok',
              text: `Dừng ngang dốc đạt: cách ${cm} cm`,
            };
            out.sfxCues.push('park_ok');
          }
        }
      }
      return;
    }

    // Sau khi đã dừng trên dốc: kiểm tra tụt dốc > 500 mm và quá 30 giây khởi hành
    const maxRollbackM = 0.5; // Xe tụt dốc quá 500 mm -> đình chỉ
    const rollbackM = this.docStopS - sAlongRamp;
    if (rollbackM > maxRollbackM) {
      this.recordFault(
        'doc',
        'tut_doc',
        'doc',
        state,
        out,
        `Tụt dốc ${(rollbackM * 100).toFixed(0)} cm (> 50 cm)`,
      );
      return;
    }

    // Nếu xe chưa vượt qua vạch dừng / chưa lên tới đỉnh dốc trong 30 giây -> truất quyền
    const clearedStop = sAlongRamp > this.docStopS + 2.5;
    if (!clearedStop) {
      this.docStopElapsedSec += dt;
      if (this.docStopElapsedSec > 30.0) {
        this.recordFault('doc', 'doc_qua_30s', 'doc', state, out);
      }
    }
  }

  private stepVetBanh(state: VehicleState, out: ExamStepOutput): void {
    const zone = this.layout.wheelTrackZone;
    const fr = state.wheels[1]; // FR
    const rr = state.wheels[3]; // RR

    const pFR = projectWheelOnTrack(fr, zone);
    const pRR = projectWheelOnTrack(rr, zone);

    if (pFR.s > this.vetFRMaxS) this.vetFRMaxS = pFR.s;
    if (pRR.s > this.vetRRMaxS) this.vetRRMaxS = pRR.s;

    if (pFR.insideSpan && pFR.insideWidth) {
      this.vetFRPassed = true;
    }
    if (pRR.insideSpan && pRR.insideWidth) {
      this.vetRRPassed = true;
    }

    // Khi bánh trước phụ hoặc sau phụ đã vượt quá cuối dải vệt bánh xe mà chưa từng đi trong dải
    if (!this.vetFRChecked && this.vetFRMaxS > zone.length + 0.3) {
      this.vetFRChecked = true;
      if (!this.vetFRPassed) {
        this.recordFault(
          'vet_banh_vuong_goc',
          'khong_qua_vet',
          'vet_banh_vuong_goc',
          state,
          out,
          'Bánh trước bên phụ không đi qua vệt bánh xe',
        );
        return;
      }
    }
    if (!this.vetRRChecked && this.vetRRMaxS > zone.length + 0.3) {
      this.vetRRChecked = true;
      if (!this.vetRRPassed) {
        this.recordFault(
          'vet_banh_vuong_goc',
          'khong_qua_vet',
          'vet_banh_vuong_goc',
          state,
          out,
          'Bánh sau bên phụ không đi qua vệt bánh xe',
        );
      }
    }
  }

  private stepNgaTu(
    dt: number,
    prevRear: Vec2,
    currRear: Vec2,
    _prevFront: Vec2,
    _currFront: Vec2,
    state: VehicleState,
    trafficLights: IntersectionLightState,
    isStoppedConfirmed: boolean,
    out: ExamStepOutput,
  ): void {
    const pass = this.layout.intersection.passes.find((p) => p.passIndex === this.activePassIndex);
    if (!pass) {
      this.currentStationId = null;
      return;
    }

    const light = trafficLights[pass.axis];
    const m = measureStopLineDistance(state, this.spec, pass.stopLine);

    // 1. Đè vạch phân làn liền (center_divider) tại ngã tư -> nt_de_vach_ke
    if (!this.passWrongLaneCharged) {
      for (const line of this.layout.limitLines) {
        if (line.stationId !== 'nga_tu' || line.kind !== 'center_divider') continue;
        for (const w of state.wheels) {
          if (wheelToRibbonClearance(w, line.points, line.width) < 0) {
            this.passWrongLaneCharged = true;
            this.recordFault(
              'nga_tu',
              'nt_de_vach_ke',
              'nga_tu',
              state,
              out,
              `Bánh ${w.id} đè vạch chia làn ngã tư`,
            );
            return;
          }
        }
      }
    }

    // 2. Ghi nhận xi-nhan rẽ (lượt rẽ trái / rẽ phải)
    if (pass.maneuver === 'left' && state.blinker === -1) {
      this.passBlinkerSeen = true;
    } else if (pass.maneuver === 'right' && state.blinker === 1) {
      this.passBlinkerSeen = true;
    }

    // 3. Nếu xe dừng trước ngã tư (khi đèn đỏ hoặc đang chờ): đo khoảng cách tới vạch dừng (vạch vàng trên bản đồ SVG)
    const tol = this.practiceSettings.intersectionStopToleranceM;
    const lineLabel = pass.stopLine.color === 'yellow' ? 'vạch vàng ngã tư' : 'vạch ngã tư';
    if (!this.passCrossedStop && isStoppedConfirmed && !this.passStopEvaluated && Math.abs(m.distanceM) < 8) {
      this.passStopEvaluated = true;
      if (m.distanceM < 0) {
        const cm = Math.round(Math.abs(m.distanceM) * 100);
        out.stopFeedback = {
          stationId: 'nga_tu',
          distanceM: m.distanceM,
          status: 'over',
          text: `Dừng lố ${lineLabel} ${cm} cm`,
        };
        this.recordFault('nga_tu', 'dung_qua', 'nga_tu', state, out, `Lố ${lineLabel} ${cm} cm`);
      } else if (m.distanceM > tol) {
        const cm = Math.round(m.distanceM * 100);
        out.stopFeedback = {
          stationId: 'nga_tu',
          distanceM: m.distanceM,
          status: 'short',
          text: `Dừng chưa đến ${lineLabel}: cách ${cm} cm`,
        };
        this.recordFault('nga_tu', 'dung_chua_den', 'nga_tu', state, out, `Cách ${lineLabel} ${cm} cm`);
      } else {
        const cm = Math.round(m.distanceM * 100);
        out.stopFeedback = {
          stationId: 'nga_tu',
          distanceM: m.distanceM,
          status: 'ok',
          text: `Dừng đúng trước ${lineLabel}: cách ${cm} cm`,
        };
      }
    }

    // 4. Vượt qua vạch dừng ngã tư
    if (!this.passCrossedStop && m.distanceM < -0.05) {
      this.passCrossedStop = true;
      if (light.color === 'red' && !this.passRedCharged) {
        this.passRedCharged = true;
        this.recordFault('nga_tu', 'den_do', 'nga_tu', state, out);
      }
    }

    // 5. Đếm 20 giây / 30 giây kể từ khi đèn xanh mà chưa qua khỏi ngã tư
    const isGreen = light.color === 'green';
    if (isGreen || this.passCrossedStop) {
      if (isGreen || this.passGreenWaitSec > 0) {
        this.passGreenWaitSec += dt;
        if (this.passGreenWaitSec > 30.0) {
          this.recordFault('nga_tu', 'nt_qua_30s', 'nga_tu', state, out);
          return;
        }
        if (this.passGreenWaitSec > 20.0 && !this.pass20sCharged) {
          this.pass20sCharged = true;
          this.recordFault('nga_tu', 'nt_qua_20s', 'nga_tu', state, out);
        }
      }
    }

    // 6. Rời khỏi ngã tư qua cổng ra của lượt
    const exited = checkGateCrossing(prevRear, currRear, pass.exitGate, 2.0) === 1;
    if (exited) {
      if ((pass.maneuver === 'left' || pass.maneuver === 'right') && !this.passBlinkerSeen) {
        this.recordFault('nga_tu', 'khong_xinhan_re', 'nga_tu', state, out);
      }
      this.completedIntersectionPasses.add(pass.passIndex);
      if (this.completedIntersectionPasses.size >= this.layout.intersection.passes.length) {
        this.stationStates.set('nga_tu', 'xong');
      }
      this.currentStationId = null;
      this.resetPassState();
    }
  }

  private stepGhepXe(
    dt: number,
    stationId: 'ghep_doc' | 'ghep_ngang',
    state: VehicleState,
    out: ExamStepOutput,
  ): void {
    const zone: ParkingZoneSpec | undefined = this.layout.parkingZones.find((z) => z.stationId === stationId);
    if (!zone) return;

    const evalRes = evaluateParkingZone(state, this.spec, zone);
    const prevMax = this.parkMaxCorners.get(stationId) ?? 0;
    if (evalRes.cornersInside > prevMax) {
      this.parkMaxCorners.set(stationId, evalRes.cornersInside);
    }

    if (this.parkConfirmed.has(stationId)) return;

    // Đánh giá xe đã lọt gọn 4 góc vào ô đỗ, không đè vạch và dừng/ổn định >= 0,35 s
    const contacts = checkWheelsAgainstLimitLines(state.wheels, this.layout.limitLines, stationId);
    let anyTouching = false;
    for (const c of contacts.values()) {
      if (c.clearanceM < 0) {
        anyTouching = true;
        break;
      }
    }

    if (evalRes.allInside && !anyTouching && Math.abs(state.speed) < 0.15) {
      const next = (this.parkSettleSec.get(stationId) ?? 0) + dt;
      this.parkSettleSec.set(stationId, next);
      if (next >= 0.35) {
        this.parkConfirmed.add(stationId);
        out.sfxCues.push('park_ok');
        out.voiceCues.push({
          priority: 'hieu_lenh',
          text: VOICE_GK.ghep_xong,
        });
      }
    } else {
      this.parkSettleSec.set(stationId, 0);
    }
  }

  private stepDoiSo(state: VehicleState, out: ExamStepOutput): void {
    if (this.doiSoEvaluated) return;

    const st = this.getStation('doi_so');
    const fx = Math.sin(st.entryPose.yaw);
    const fz = Math.cos(st.entryPose.yaw);
    const sNow = (state.x - st.entryPose.x) * fx + (state.z - st.entryPose.z) * fz;

    const sign1 = this.layout.signs.find((s) => s.stationId === 'doi_so' && s.kind === 'shift_start');
    const sign2 = this.layout.signs.find((s) => s.stationId === 'doi_so' && s.kind === 'speed_min');
    const sign3 = this.layout.signs.find((s) => s.stationId === 'doi_so' && s.kind === 'speed_max');

    const s1 = sign1 ? (sign1.position.x - st.entryPose.x) * fx + (sign1.position.z - st.entryPose.z) * fz : 20;
    const s2 = sign2 ? (sign2.position.x - st.entryPose.x) * fx + (sign2.position.z - st.entryPose.z) * fz : 45;
    const s3 = sign3 ? (sign3.position.x - st.entryPose.x) * fx + (sign3.position.z - st.entryPose.z) * fz : 70;

    const kmh = Math.abs(state.speed) * 3.6;

    // Trước biển 1: ghi nhận cấp số khởi đầu
    if (sNow < s1 && state.transmission === 'MT' && state.manualGear > 0) {
      this.doiSoEntryGear = state.manualGear;
      this.doiSoPeakGear = state.manualGear;
    }

    // Đoạn tăng tốc: Biển 1 -> Biển 2
    if (sNow >= s1 && sNow <= s2 + 1.0) {
      if (kmh > this.speedLimitKmh) {
        this.doiSoReachedMinSpeed = true;
      }
      if (state.transmission === 'MT' && state.manualGear > this.doiSoEntryGear) {
        this.doiSoShiftedUp = true;
        if (state.manualGear > this.doiSoPeakGear) {
          this.doiSoPeakGear = state.manualGear;
        }
      }
    }

    // Đoạn giảm tốc: Biển 2 -> Biển 3
    if (sNow > s2) {
      this.doiSoPassedSign2 = true;
      if (kmh < this.speedLimitKmh) {
        this.doiSoReducedMaxSpeed = true;
      }
      if (state.transmission === 'MT' && state.manualGear > 0 && state.manualGear < this.doiSoPeakGear) {
        this.doiSoShiftedDown = true;
      }
    }

    // Vượt qua Biển 3: chấm điểm ngay
    if (sNow >= s3 + 1.0) {
      this.evaluateDoiSo(state, out);
    }
  }

  private evaluateDoiSo(state: VehicleState, out: ExamStepOutput): void {
    if (this.doiSoEvaluated) return;
    this.doiSoEvaluated = true;

    const isMT = state.transmission === 'MT';
    const gearFailed = isMT ? !(this.doiSoShiftedUp && this.doiSoShiftedDown) : false;
    const speedFailed = !(this.doiSoReachedMinSpeed && this.doiSoPassedSign2 && this.doiSoReducedMaxSpeed);

    // Quy tắc không cộng dồn trong luat-sahinh.json:
    if (gearFailed && speedFailed) {
      this.recordFault('doi_so', 'sai_so_va_toc_do', 'doi_so', state, out);
    } else if (gearFailed) {
      this.recordFault('doi_so', 'khong_doi_so', 'doi_so', state, out);
    } else if (speedFailed) {
      this.recordFault('doi_so', 'khong_doi_toc_do', 'doi_so', state, out);
    }
  }

  private stepKetThuc(
    prevRear: Vec2,
    currRear: Vec2,
    state: VehicleState,
    out: ExamStepOutput,
  ): void {
    const st = this.getStation('ket_thuc');
    if (checkGateCrossing(prevRear, currRear, st.exitGate, 2.0) === 1) {
      this.completeFinishLine(state, out);
    }
  }

  private completeFinishLine(state: VehicleState, out: ExamStepOutput): void {
    if (this.ktCrossedFinish) return;
    this.ktCrossedFinish = true;

    if (state.blinker !== 1) {
      this.recordFault('ket_thuc', 'khong_xinhan_phai', 'ket_thuc', state, out);
    }

    this.stationStates.set('ket_thuc', 'xong');
    if (this.phase !== 'running') return;

    if (this.mode === 'practice') {
      this.phase = 'practice_done';
      out.finishedNow = true;
      out.sfxCues.push('pass');
      out.voiceCues.push({
        priority: 'hieu_lenh',
        text: `Hoàn thành vòng luyện tập! Điểm còn lại: ${this.score} điểm.`,
      });
      return;
    }

    if (this.score < this.passMinScore) {
      this.recordFault('ket_thuc', 'duoi_80', 'ket_thuc', state, out);
      return;
    }

    this.phase = 'passed';
    out.finishedNow = true;
    out.sfxCues.push('pass');
    out.voiceCues.push({
      priority: 'hieu_lenh',
      text: `${VOICE_GK.dat} Điểm của bạn là ${this.score} điểm.`,
    });
  }

  private stepOutsideStations(
    dt: number,
    state: VehicleState,
    isStoppedConfirmed: boolean,
    out: ExamStepOutput,
  ): void {
    // Không tính dừng sai chỗ hay chuyển hướng khi đang trong tình huống nguy hiểm
    if (this.hazardState.active) {
      this.outsideStopSec = 0;
      this.outsideTurnAccumRad = 0;
      return;
    }

    // 1. Dừng xe không đúng vị trí ngoài bài (dừng >= 3 giây ngoài mọi bài và không ở ngã tư)
    if (isStoppedConfirmed && state.engineRunning) {
      this.outsideStopSec += dt;
      if (this.outsideStopSec >= 3.0 && !this.outsideStopCharged) {
        this.outsideStopCharged = true;
        this.recordFault('ngoai_bai', 'dung_sai_cho', 'ngoai_bai', state, out);
      }
    } else if (Math.abs(state.speed) > 0.3) {
      this.outsideStopSec = 0;
      this.outsideStopCharged = false;
    }

    // 2. Chuyển hướng gắt (>= 35 độ) ngoài bài không bật xi-nhan tương ứng
    if (this.outsideTurnCooldownSec > 0) {
      this.outsideTurnCooldownSec = Math.max(0, this.outsideTurnCooldownSec - dt);
    }

    if (Math.abs(state.speed) > 0.5 && this.prevYaw !== null) {
      const dYaw = normalizeAngle(state.yaw - this.prevYaw);
      if (Math.abs(dYaw) > 0.0005) {
        // Nếu đảo chiều đánh lái, đặt lại tích lũy
        if (this.outsideTurnAccumRad !== 0 && Math.sign(dYaw) !== Math.sign(this.outsideTurnAccumRad)) {
          this.outsideTurnAccumRad = 0;
          this.outsideTurnBlinkerSeen = 0;
        }
        this.outsideTurnAccumRad += dYaw;
        if (state.blinker !== 0) {
          this.outsideTurnBlinkerSeen = state.blinker;
        }

        const thresholdRad = (35 * Math.PI) / 180;
        if (Math.abs(this.outsideTurnAccumRad) >= thresholdRad && this.outsideTurnCooldownSec <= 0) {
          // yaw dương = quay trái (-1), yaw âm = quay phải (+1)
          const neededBlinker: -1 | 1 = this.outsideTurnAccumRad > 0 ? -1 : 1;
          if (this.outsideTurnBlinkerSeen !== neededBlinker && state.blinker !== neededBlinker) {
            this.recordFault('ngoai_bai', 'khong_xinhan_chuyen_huong', 'ngoai_bai', state, out);
          }
          this.outsideTurnAccumRad = 0;
          this.outsideTurnBlinkerSeen = 0;
          this.outsideTurnCooldownSec = 3.0;
        }
      }
    } else {
      this.outsideTurnAccumRad *= Math.max(0, 1 - dt * 2);
    }
  }

  private updateHazardSituation(
    dt: number,
    state: VehicleState,
    currRear: Vec2,
    isStoppedConfirmed: boolean,
    out: ExamStepOutput,
  ): void {
    const hazardStopLimitS = 3.0; // Không phanh dừng xe trong 3 giây
    const hazardLightLimitS = 5.0; // Không bật đèn báo nguy hiểm trong 5 giây

    // 0. Nếu đang chạy bài luyện Dừng khẩn cấp chuyên biệt -> tự hú còi sau 1,8 s chạy (hoặc 4,5 s chờ)
    if (this.emergencyDrillArmed && !this.hazardState.triggered) {
      this.emergencyDrillTotalSec += dt;
      if (Math.abs(state.speed) > 0.6) {
        this.emergencyDrillMoveSec += dt;
      }
      if (this.emergencyDrillMoveSec >= 1.8 || this.emergencyDrillTotalSec >= 5.0) {
        this.emergencyDrillArmed = false;
        const res = this.triggerHazardNow('emergency_drill', state);
        out.voiceCues.push(...res.voiceCues);
        out.sfxCues.push(...res.sfxCues);
      }
    }

    // 1. Kích hoạt khi xe đi qua vùng nguy hiểm đã chọn (ngoài mọi bài)
    const hazardDisabled = this.mode === 'practice' && this.practiceSettings.disableHazard;
    if (
      !hazardDisabled &&
      !this.hazardState.triggered &&
      this.selectedHazardZoneId &&
      !this.currentStationId
    ) {
      const zone = this.layout.hazardZones.find((z) => z.id === this.selectedHazardZoneId);
      if (zone && Math.hypot(currRear.x - zone.position.x, currRear.z - zone.position.z) <= zone.triggerRadius) {
        const res = this.triggerHazardNow(zone.id, state);
        out.voiceCues.push(...res.voiceCues);
        out.sfxCues.push(...res.sfxCues);
      }
    }

    if (!this.hazardState.triggered || this.hazardState.completed) return;

    // 2. Đang trong tình huống nguy hiểm
    if (this.hazardState.active) {
      this.hazardState.elapsedSec += dt;
      const isStill = Math.abs(state.speed) < this.stopThresholdMs;

      if (isStill || isStoppedConfirmed) {
        this.hazardState.everStopped = true;
        if (!this.hazardState.stopPosition) {
          this.hazardState.stopPosition = { x: state.x, z: state.z };
        }
        if (this.hazardState.elapsedSec <= hazardStopLimitS) {
          this.hazardState.stoppedInTime = true;
        }
      }

      if (state.hazard) {
        this.hazardState.everHazardOn = true;
        if (this.hazardState.elapsedSec <= hazardLightLimitS) {
          this.hazardState.hazardOnInTime = true;
        }
      }

      // Hết thời lượng tình huống (10–12 s): đánh giá dừng <= 3s và bật đèn <= 5s
      if (this.hazardState.elapsedSec >= this.hazardState.durationSec) {
        this.hazardState.active = false;
        out.sfxCues.push('hazard_end');
        out.voiceCues.push({
          priority: 'hieu_lenh',
          text: VOICE_GK.het_nguy_hiem,
        });

        // Quy tắc không cộng dồn (ghi_chu trong luat-sahinh.json):
        // Nếu thí sinh không hề dừng VÀ không hề bật đèn -> chỉ trừ 1 lỗi nh_khong_thuc_hien (-10)
        if (!this.hazardState.everStopped && !this.hazardState.everHazardOn) {
          this.recordFault('ngoai_bai', 'nh_khong_thuc_hien', 'ngoai_bai', state, out);
          this.hazardState.completed = true;
          return;
        }

        if (!this.hazardState.stoppedInTime) {
          this.hazardState.failedStopRecorded = true;
          this.recordFault('ngoai_bai', 'nh_khong_phanh', 'ngoai_bai', state, out);
        }
        if (!this.hazardState.hazardOnInTime) {
          this.hazardState.failedHazardOnRecorded = true;
          this.recordFault('ngoai_bai', 'nh_khong_bat_den', 'ngoai_bai', state, out);
        }
        if (!state.hazard) {
          // Đèn đã tắt sẵn rồi thì xong ngay
          this.hazardState.completed = true;
        }
      }
      return;
    }

    // 3. Sau khi hết tình huống: phải tắt đèn khẩn cấp TRƯỚC KHI di chuyển
    if (!this.hazardState.postEndChecked) {
      if (!state.hazard) {
        this.hazardState.postEndChecked = true;
        this.hazardState.completed = true;
        return;
      }
      const movedDist = this.hazardState.stopPosition
        ? Math.hypot(state.x - this.hazardState.stopPosition.x, state.z - this.hazardState.stopPosition.z)
        : 0;
      if (Math.abs(state.speed) > 0.25 || movedDist > 0.35) {
        this.hazardState.postEndChecked = true;
        this.hazardState.completed = true;
        this.recordFault('ngoai_bai', 'nh_khong_tat_den', 'ngoai_bai', state, out);
      }
    }
  }

  private faultSectionForStation(stationId: StationId): string {
    if (stationId === 'ghep_doc' || stationId === 'ghep_ngang') return 'ghep';
    return stationId;
  }

  private getStation(id: StationId): StationBlock {
    const found = this.layout.stations.find((s) => s.id === id);
    if (!found) throw new Error(`Không tìm thấy bài ${id}`);
    return found;
  }

  /** Ghi nhận 1 lỗi trực tiếp từ bảng luat-sahinh.json, cập nhật điểm, đèn và hàng đợi giọng nói */
  private recordFault(
    section: string,
    faultId: string,
    stationId: StationId | 'ngoai_bai' | 'chung',
    state: VehicleState,
    out: ExamStepOutput,
    detail?: string,
  ): void {
    const def = FAULT_CATALOG.get(`${section}:${faultId}`) ?? FAULT_CATALOG.get(faultId);
    if (!def) {
      throw new Error(`Lỗi chưa định nghĩa trong luat-sahinh.json: ${section}:${faultId}`);
    }

    const noDeduct = this.mode === 'practice' && this.practiceSettings.noDeduct;
    const noDisqualify = this.mode === 'practice' && this.practiceSettings.noDisqualify;

    const actualDeduct = noDeduct || def.disqualify ? 0 : def.deduct;
    if (actualDeduct > 0) {
      this.score = Math.max(0, this.score - actualDeduct);
    }

    const stationName =
      stationId === 'chung'
        ? 'Quy tắc chung'
        : stationId === 'ngoai_bai'
          ? 'Ngoài bài'
          : STATION_NAME_BY_ID[stationId];

    const record: FaultRecord = {
      seq: ++this.faultSeq,
      id: def.id,
      name: def.name,
      stationId,
      stationName,
      deduct: def.deduct,
      actualDeduct,
      disqualify: def.disqualify,
      elapsedSec: this.elapsedSec,
      position: { x: state.x, z: state.z },
      detail,
    };

    this.faults.push(record);
    out.newFaults.push(record);
    this.faultFlashTimerSec = 2.4;

    const basePhrase = VOICE_LOI[def.id] ?? def.name;

    if (def.disqualify && !noDisqualify) {
      this.disqualifyReason = def.name;
      this.phase = 'failed';
      this.inCarLamp = 'red';
      out.finishedNow = true;
      out.sfxCues.push('disqualify');
      out.voiceCues.push({
        priority: 'dinh_chi',
        text: `${basePhrase} ${VOICE_GK.dinh_chi}`,
      });
      return;
    }

    out.sfxCues.push('fault');
    const scoreSuffix =
      !noDeduct && def.deduct > 0
        ? ` ${loiThoaiData.diem._mau.replace('{n}', String(this.score))}`
        : '';

    out.voiceCues.push({
      priority: 'loi',
      text: `${basePhrase}${scoreSuffix}`,
      deduct: actualDeduct,
      remainingScore: this.score,
    });

    // Kiểm tra rơi xuống dưới 80 điểm ngay trong lúc thi (quy tắc duoi_80)
    if (this.mode === 'exam' && this.score < this.passMinScore && def.id !== 'duoi_80') {
      const belowDef = FAULT_CATALOG.get('ket_thuc:duoi_80') ?? FAULT_CATALOG.get('duoi_80')!;
      const belowRecord: FaultRecord = {
        seq: ++this.faultSeq,
        id: belowDef.id,
        name: belowDef.name,
        stationId: 'ket_thuc',
        stationName: 'Tổng điểm bài thi',
        deduct: 0,
        actualDeduct: 0,
        disqualify: true,
        elapsedSec: this.elapsedSec,
        position: { x: state.x, z: state.z },
        detail: `Còn ${this.score} điểm (< ${this.passMinScore})`,
      };
      this.faults.push(belowRecord);
      out.newFaults.push(belowRecord);
      this.disqualifyReason = belowDef.name;
      this.phase = 'failed';
      this.inCarLamp = 'red';
      out.finishedNow = true;
      out.sfxCues.push('disqualify');
      out.voiceCues.push({
        priority: 'dinh_chi',
        text: `${VOICE_LOI.duoi_80} ${VOICE_GK.khong_dat}`,
      });
    }
  }

  /** Danh sách nhiệm vụ ngắn cho tab "Nhiệm vụ" trên HUD */
  getCurrentTasks(state: VehicleState): StationTaskItem[] {
    if (this.hazardState.active) {
      return [
        { label: 'Phanh dừng hẳn trong 3 giây', done: this.hazardState.stoppedInTime, warn: !this.hazardState.stoppedInTime },
        { label: 'Bật đèn khẩn cấp (X) trong 5 giây', done: this.hazardState.hazardOnInTime, warn: !this.hazardState.hazardOnInTime },
        { label: 'Chờ hết còi rồi tắt đèn trước khi đi', done: false },
      ];
    }

    switch (this.currentStationId) {
      case 'xuat_phat':
        return [
          { label: 'Thắt dây an toàn (B)', done: state.seatbelt },
          { label: 'Bật xi-nhan trái (Z) trước vạch', done: state.blinker === -1 || this.xpHadLeftAtCross },
          { label: 'Qua vạch trong 20 giây, tắt xi-nhan trong 5 m', done: this.xpCrossedStart },
        ];
      case 'nguoi_di_bo':
        return [
          { label: 'Dừng trước vạch người đi bộ (0–50 cm)', done: this.stopStationStopped.has('nguoi_di_bo') },
          { label: 'Không để cản trước đè quá vạch', done: true },
        ];
      case 'doc':
        return [
          { label: 'Dừng ngang dốc cách vạch 0–50 cm', done: this.docStopped },
          { label: 'Khởi hành trong 30 giây, không tụt quá 50 cm', done: false },
        ];
      case 'vet_banh_vuong_goc':
        return [
          { label: 'Đưa bánh bên phụ đi lọt giữa vệt bánh xe', done: this.vetFRPassed && this.vetRRPassed },
          { label: 'Qua 2 khúc cua vuông góc không đè vạch', done: false },
        ];
      case 'nga_tu': {
        const pass = this.layout.intersection.passes.find((p) => p.passIndex === this.activePassIndex);
        const dirText =
          pass?.maneuver === 'left'
            ? 'Bật xi-nhan trái (Z) khi rẽ trái'
            : pass?.maneuver === 'right'
              ? 'Bật xi-nhan phải (C) khi rẽ phải'
              : 'Đi thẳng qua ngã tư đúng đèn xanh';
        return [
          { label: 'Chấp hành đèn đỏ (không vượt vạch)', done: !this.passRedCharged },
          { label: dirText, done: pass?.maneuver === 'straight' ? this.passCrossedStop : this.passBlinkerSeen },
          { label: 'Qua khỏi ngã tư trong 20 giây khi đèn xanh', done: false },
        ];
      }
      case 'quanh_co':
        return [
          { label: 'Đi chậm bám lưng cua chữ S', done: false },
          { label: 'Không đè vạch giới hạn (2 phút)', done: false },
        ];
      case 'ghep_doc':
      case 'ghep_ngang':
        return [
          { label: 'Đưa toàn bộ 4 góc xe lọt gọn vào ô đỗ', done: this.parkConfirmed.has(this.currentStationId) },
          { label: 'Chờ tiếng bíp nhận bài rồi mới đi ra', done: this.parkConfirmed.has(this.currentStationId) },
        ];
      case 'duong_sat':
        return [
          { label: 'Dừng trước vạch đường sắt (0–50 cm)', done: this.stopStationStopped.has('duong_sat') },
          { label: 'Đi tiếp an toàn qua ray', done: false },
        ];
      case 'doi_so':
        return [
          {
            label:
              state.transmission === 'MT'
                ? `Qua Biển 1→2: lên số & đạt > ${this.speedLimitKmh} km/h`
                : `Qua Biển 1→2: tăng tốc > ${this.speedLimitKmh} km/h`,
            done: this.doiSoReachedMinSpeed && (state.transmission === 'AT' || this.doiSoShiftedUp),
          },
          {
            label:
              state.transmission === 'MT'
                ? `Qua Biển 2→3: về số & giảm < ${this.speedLimitKmh} km/h`
                : `Qua Biển 2→3: giảm tốc < ${this.speedLimitKmh} km/h`,
            done: this.doiSoReducedMaxSpeed && (state.transmission === 'AT' || this.doiSoShiftedDown),
          },
        ];
      case 'ket_thuc':
        return [
          { label: 'Bật xi-nhan phải (C) trước vạch kết thúc', done: state.blinker === 1 },
          { label: 'Đi qua vạch kết thúc với ≥ 80 điểm', done: this.ktCrossedFinish },
        ];
      default:
        return [
          { label: `Giữ tốc độ ≤ ${this.speedLimitKmh} km/h`, done: Math.abs(state.speed) * 3.6 <= this.speedLimitKmh },
          { label: 'Bật xi-nhan khi chuyển hướng ngoài bài', done: true },
          { label: 'Sẵn sàng xử lý tình huống nguy hiểm', done: this.hazardState.completed },
        ];
    }
  }

  /** Xuất báo cáo kết quả tổng hợp sau lượt thi / luyện */
  getSummary(): ExamSummary {
    return {
      id: `run_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      timestamp: Date.now(),
      cls: this.layout.cls,
      mode: this.mode,
      phase: this.phase,
      passed: this.phase === 'passed' || (this.mode === 'practice' && this.score >= this.passMinScore),
      score: this.score,
      elapsedSec: this.elapsedSec,
      completedStations: this.getCompletedStationCount(),
      totalStations: this.layout.stations.length,
      disqualifyReason: this.disqualifyReason,
      faults: [...this.faults],
      drivenPath: [...this.drivenPath],
    };
  }
}
