import type { ControlInput, ManualGear, VehicleSpec, VehicleState } from '../core/types';
import type { IntersectionLightState } from '../course/trafficLight';
import type { CourseLayout, Pose2D, StationId, Vec2 } from '../course/types';
import { measureStopLineDistance } from '../rules/sensors';
import type { VehiclePhysics } from '../vehicle/physics';
import {
  buildStationReferencePath,
  localToWorld,
  normalizeAngle,
  resamplePolyline,
  sampleLookahead,
  worldToLocal,
  type ResampledPath,
} from './referencePath';

export type DemoSpeedMultiplier = 0.5 | 1 | 2;

export interface AutopilotSnapshot {
  active: boolean;
  paused: boolean;
  finished: boolean;
  speedMultiplier: DemoSpeedMultiplier;
  loopStation: boolean;
  stationId: StationId;
  fullCourse: boolean;
  stepText: string;
  recommendedSteerDeg: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/**
 * Tính góc vô lăng mục tiêu (độ, -540..+540) bằng Pure Pursuit chuẩn theo trục sau.
 * Dùng chung cho cả chế độ Xem mẫu (Autopilot) và mũi tên vô lăng mờ (Tập có thầy).
 */
export function computePurePursuitSteerDeg(
  state: VehicleState,
  spec: VehicleSpec,
  target: Vec2,
  reverse = false,
): number {
  const dx = target.x - state.x;
  const dz = target.z - state.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.05) return 0;

  const heading = reverse ? normalizeAngle(state.yaw + Math.PI) : state.yaw;
  const targetYaw = Math.atan2(dx, dz);
  const alpha = normalizeAngle(targetYaw - heading);
  // Khi tiến: alpha > 0 (mục tiêu bên trái) -> steerRad > 0 (quay trái)
  // Khi lùi: heading ngược 180°, cần steerRad < 0 để đuôi bẻ về hướng mục tiêu bên trái của chiều lùi
  const curvature = (2 * Math.sin(alpha)) / Math.max(dist, 0.8);
  const steerRad = Math.atan(spec.dimensions.wheelbase * curvature) * (reverse ? -1 : 1);
  const ratio = clamp(steerRad / spec.maxSteerRad, -1, 1);
  return ratio * spec.maxSteeringWheelDeg;
}

type GhepDocPhase = 'approach' | 'swing_left' | 'stop_before_rev' | 'rev_in' | 'hold_park' | 'exit_straight' | 'exit_turn' | 'exit_done';
type GhepNgangPhase = 'approach' | 'stop_before_rev' | 'rev_arc1' | 'stop_mid_rev' | 'rev_arc2' | 'rev_trim' | 'hold_park' | 'exit_left' | 'exit_align' | 'exit_done';
type StopStationPhase = 'approach' | 'braking' | 'hold' | 'hill_launch' | 'exit';

/**
 * Bộ lái mẫu vật lý thuần (GĐ4 — mục 9.5):
 * - KHÔNG bao giờ ghi trực tiếp tọa độ state.x / state.z / state.yaw.
 * - Chỉ xuất ControlInput (ga, phanh, côn, góc vô lăng) và gọi lệnh số/phanh tay/xi-nhan/dây an toàn trên VehiclePhysics.
 * - Hỗ trợ đủ 11 bài Hạng B (AT và MT), đạt 100/100 điểm qua ExamEngine.
 */
export class AutopilotController {
  private readonly layout: CourseLayout;
  private readonly spec: VehicleSpec;

  private active = false;
  private paused = false;
  private finished = false;
  private speedMultiplier: DemoSpeedMultiplier = 1;
  private loopStation = false;
  private fullCourse = false;
  private stationId: StationId = 'xuat_phat';
  private intersectionPassIdx: 1 | 2 | 3 | 4 = 1;

  private activePath: ResampledPath = { points: [], cumDist: [], totalLength: 0 };
  private pathHintIdx = 0;
  private stepText = 'Sẵn sàng chạy mẫu';
  private recommendedSteerDeg = 0;

  // Trạng thái nội bộ cho từng kiểu bài
  private phaseTimer = 0;
  private mtClutchVal = 1.0;
  private stopPhase: StopStationPhase = 'approach';
  private xpCrossedStart = false;
  private xpStartPos: Vec2 | null = null;
  private xpBlinkerOff = false;

  // Bài 7: Ghép dọc
  private gdPhase: GhepDocPhase = 'approach';
  // Bài 10: Ghép ngang
  private gnPhase: GhepNgangPhase = 'approach';
  private gnAlphaRad = 0.72;
  private gnTargetRearU = 0;
  private gnTargetRearV = 0;
  private gnStartU = 0;
  // Bài 9: Đổi số
  private doiSoShiftedUp = false;
  private doiSoShiftedDown = false;
  // Bài 5: Ngã tư
  private ntStopped = false;
  private ntCrossed = false;

  // Chế độ chạy toàn sân 11 bài
  private denseLoop: Vec2[] | null = null;
  private fullCourseIdx = 0;
  private fullCourseSegments: {
    kind: 'station' | 'connector';
    stationId: StationId;
    passIndex?: 1 | 2 | 3 | 4;
    path: ResampledPath;
  }[] = [];

  constructor(layout: CourseLayout, spec: VehicleSpec) {
    this.layout = layout;
    this.spec = spec;
    this.prepareStation('xuat_phat', 1);
  }

  getSnapshot(): AutopilotSnapshot {
    return {
      active: this.active,
      paused: this.paused,
      finished: this.finished,
      speedMultiplier: this.speedMultiplier,
      loopStation: this.loopStation,
      stationId: this.stationId,
      fullCourse: this.fullCourse,
      stepText: this.stepText,
      recommendedSteerDeg: this.recommendedSteerDeg,
    };
  }

  get isActive(): boolean {
    return this.active;
  }

  get isPaused(): boolean {
    return this.paused;
  }

  get isFinished(): boolean {
    return this.finished;
  }

  get currentSpeedMultiplier(): DemoSpeedMultiplier {
    return this.speedMultiplier;
  }

  get isLooping(): boolean {
    return this.loopStation;
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
  }

  togglePaused(): boolean {
    this.paused = !this.paused;
    return this.paused;
  }

  setSpeedMultiplier(mult: DemoSpeedMultiplier): void {
    this.speedMultiplier = mult;
  }

  setLoopStation(loop: boolean): void {
    this.loopStation = loop;
  }

  stop(): void {
    this.active = false;
    this.paused = false;
  }

  /** Bắt đầu chạy mẫu cho 1 bài cụ thể (hoặc 1 lượt ngã tư) */
  startStation(stationId: StationId, passIndex: 1 | 2 | 3 | 4 = 1): void {
    this.fullCourse = false;
    this.active = true;
    this.paused = false;
    this.finished = false;
    this.prepareStation(stationId, passIndex);
  }

  /** Bắt đầu chạy mẫu xuyên suốt cả 11 bài (đủ 4 lượt ngã tư) */
  startFullCourse(): void {
    this.fullCourse = true;
    this.active = true;
    this.paused = false;
    this.finished = false;
    this.buildFullCoursePlan();
    this.fullCourseIdx = 0;
    const first = this.fullCourseSegments[0];
    this.prepareStation(first.stationId, first.passIndex ?? 1);
  }

  private buildFullCoursePlan(): void {
    const seq: { stationId: StationId; passIndex?: 1 | 2 | 3 | 4 }[] = [
      { stationId: 'xuat_phat' },
      { stationId: 'nguoi_di_bo' },
      { stationId: 'doc' },
      { stationId: 'vet_banh_vuong_goc' },
      { stationId: 'nga_tu', passIndex: 1 },
      { stationId: 'quanh_co' },
      { stationId: 'nga_tu', passIndex: 2 },
      { stationId: 'ghep_doc' },
      { stationId: 'nga_tu', passIndex: 3 },
      { stationId: 'duong_sat' },
      { stationId: 'doi_so' },
      { stationId: 'ghep_ngang' },
      { stationId: 'nga_tu', passIndex: 4 },
      { stationId: 'ket_thuc' },
    ];
    this.fullCourseSegments = [];
    let loopCursor = 0;
    for (let i = 0; i < seq.length; i++) {
      const item = seq[i];
      const stPts = buildStationReferencePath(this.layout, this.spec, item.stationId, item.passIndex ?? 1);
      this.fullCourseSegments.push({
        kind: 'station',
        stationId: item.stationId,
        passIndex: item.passIndex,
        path: resamplePolyline(stPts, 0.5),
      });
      if (i < seq.length - 1) {
        const nextItem = seq[i + 1];
        const nextPts = buildStationReferencePath(
          this.layout,
          this.spec,
          nextItem.stationId,
          nextItem.passIndex ?? 1,
        );
        const extracted = this.extractLoopSlice(stPts[stPts.length - 1], nextPts[0], loopCursor);
        loopCursor = extracted.nextCursor;
        if (extracted.points.length >= 2) {
          this.fullCourseSegments.push({
            kind: 'connector',
            stationId: nextItem.stationId,
            passIndex: nextItem.passIndex,
            path: resamplePolyline(extracted.points, 0.6),
          });
        }
      }
    }
  }

  private extractLoopSlice(
    fromPt: Vec2,
    toPt: Vec2,
    minStartIdx = 0,
  ): { points: Vec2[]; nextCursor: number } {
    // Đường tim tham chiếu có đoạn thẳng rất dài chỉ 2 đỉnh -> phải chia nhỏ 0,5 m trước khi tìm điểm gần nhất,
    // đồng thời dùng con trỏ đơn điệu minStartIdx để không nhảy nhầm khi 1 trục đường được đi qua 2 lượt ngược chiều.
    if (!this.denseLoop) {
      this.denseLoop = resamplePolyline(this.layout.referenceLoop, 0.5).points;
    }
    const loop = this.denseLoop;
    if (loop.length < 2) return { points: [fromPt, toPt], nextCursor: minStartIdx };
    const startSearch = clamp(minStartIdx, 0, loop.length - 1);
    let i0 = startSearch;
    let d0 = Infinity;
    for (let i = startSearch; i < loop.length; i++) {
      const d = Math.hypot(loop[i].x - fromPt.x, loop[i].z - fromPt.z);
      if (d < d0) {
        d0 = d;
        i0 = i;
      }
    }
    let i1 = i0;
    let d1 = Infinity;
    for (let i = i0; i < loop.length; i++) {
      const d = Math.hypot(loop[i].x - toPt.x, loop[i].z - toPt.z);
      if (d < d1) {
        d1 = d;
        i1 = i;
      }
    }
    // Nếu đích toPt đã nằm phía sau hoặc sát ngay fromPt (ví dụ cuối Bài 2 đã vượt quá đầu Bài 3) -> bỏ qua đoạn nối để không đi ngược
    if (i1 <= i0 + 1 && d1 > 1.2) {
      return { points: [], nextCursor: i0 };
    }
    const slice = loop.slice(i0, Math.max(i0 + 1, i1 + 1));
    // Bỏ các điểm sát hai đầu để không bị quay lùi (điểm gần nhất có thể nằm quá đích vài chục cm)
    while (slice.length > 0 && Math.hypot(slice[slice.length - 1].x - toPt.x, slice[slice.length - 1].z - toPt.z) < 0.9) slice.pop();
    while (slice.length > 0 && Math.hypot(slice[0].x - fromPt.x, slice[0].z - fromPt.z) < 0.9) slice.shift();
    if (slice.length === 0 && Math.hypot(toPt.x - fromPt.x, toPt.z - fromPt.z) < 1.5) {
      return { points: [], nextCursor: i1 };
    }
    return { points: [fromPt, ...slice, toPt], nextCursor: i1 };
  }

  private prepareStation(stationId: StationId, passIndex: 1 | 2 | 3 | 4): void {
    this.stationId = stationId;
    this.intersectionPassIdx = passIndex;
    const raw = buildStationReferencePath(this.layout, this.spec, stationId, passIndex);
    this.activePath = resamplePolyline(raw, 0.45);
    this.pathHintIdx = 0;
    this.phaseTimer = 0;
    this.mtClutchVal = 1.0;
    this.stopPhase = 'approach';
    this.xpCrossedStart = false;
    this.xpStartPos = null;
    this.xpBlinkerOff = false;
    this.gdPhase = 'approach';
    this.gnPhase = 'approach';
    this.doiSoShiftedUp = false;
    this.doiSoShiftedDown = false;
    this.ntStopped = false;
    this.ntCrossed = false;

    if (stationId === 'ghep_ngang') {
      this.computeGhepNgangParams();
    }
    this.stepText = `Chạy mẫu · ${this.layout.stations.find((s) => s.id === stationId)?.shortName ?? stationId}`;
  }

  private computeGhepNgangParams(): void {
    const st10 = this.layout.stations.find((s) => s.id === 'ghep_ngang');
    const zone = this.layout.parkingZones.find((z) => z.stationId === 'ghep_ngang');
    if (!st10 || !zone) return;
    const origin = st10.entryPose;
    const bayLoc = worldToLocal(origin, zone.center);
    const dim = this.spec.dimensions;
    const bodyCenterAhead = (dim.wheelbase + dim.frontOverhang - dim.rearOverhang) * 0.5;
    // Đặt mục tiêu trục sau hơi lùi 0.28 m về sau tâm ô (vẫn dư > 75 cm tới vạch sau) để mũi xe thoát thoáng góc trước khi vào & ra
    this.gnTargetRearU = bayLoc.u - bodyCenterAhead - 0.28;
    this.gnTargetRearV = bayLoc.v + 0.08;

    const halfLane = 2.0;
    const vSide = -halfLane + dim.width * 0.5 + 0.54;
    const deltaV = vSide - this.gnTargetRearV;
    const R = dim.wheelbase / Math.tan(this.spec.maxSteerRad);
    const cosA = clamp(1 - deltaV / (2 * R), 0.55, 0.93);
    this.gnAlphaRad = Math.acos(cosA);
    const deltaU = 2 * R * Math.sin(this.gnAlphaRad);
    // Bù quãng đường phanh ~0.25 m khi dừng từ approach
    this.gnStartU = this.gnTargetRearU + deltaU - 0.25;
  }

  /**
   * Tính góc lái gợi ý (độ) cho chế độ Tập có thầy ngay cả khi người dùng đang tự lái.
   */
  computeAdvisorySteerDeg(state: VehicleState, stationId: StationId, passIndex: 1 | 2 | 3 | 4 = 1): number {
    const raw = buildStationReferencePath(this.layout, this.spec, stationId, passIndex);
    const path = resamplePolyline(raw, 0.5);
    const lookM = stationId === 'quanh_co' || stationId === 'vet_banh_vuong_goc' ? 2.8 : 4.2;
    const sample = sampleLookahead(path, state.x, state.z, lookM);
    const rev =
      (state.transmission === 'AT' && state.autoSelector === 'R') ||
      (state.transmission === 'MT' && state.manualGear === -1);
    return computePurePursuitSteerDeg(state, this.spec, sample.target, rev);
  }

  /**
   * Bước điều khiển vật lý 120 Hz. Luôn trả về ControlInput hợp lệ, không bao giờ teleport xe.
   */
  step(dt: number, physics: VehiclePhysics, trafficLights: IntersectionLightState): ControlInput {
    const s = physics.state;
    const holdInput: ControlInput = {
      throttle: 0,
      brake: 0.75,
      clutch: s.transmission === 'MT' ? 1 : 0,
      steerAxis: 0,
      steerTargetDeg: s.steeringWheelDeg,
      autoCenterSteer: false,
    };

    if (!this.active || this.paused || this.finished) {
      return holdInput;
    }

    // Luôn đảm bảo động cơ nổ và thắt dây an toàn
    if (!s.engineRunning) {
      physics.toggleEngine();
    }
    if (!s.seatbelt) {
      physics.toggleSeatbelt();
    }

    if (this.fullCourse) {
      const seg = this.fullCourseSegments[this.fullCourseIdx];
      if (!seg) {
        this.finished = true;
        this.stepText = 'Hoàn thành chạy mẫu toàn sân 11 bài!';
        return holdInput;
      }
      if (seg.kind === 'connector') {
        return this.stepConnector(dt, physics, seg.path, seg.stationId, seg.passIndex, trafficLights);
      }
    }

    switch (this.stationId) {
      case 'xuat_phat':
        return this.stepXuatPhat(dt, physics);
      case 'nguoi_di_bo':
        return this.stepStopLine(dt, physics, 'nguoi_di_bo');
      case 'doc':
        return this.stepDoc(dt, physics);
      case 'vet_banh_vuong_goc':
        return this.stepPathFollowStation(dt, physics, 'vet_banh_vuong_goc', 1.75, 2.05);
      case 'nga_tu':
        return this.stepNgaTu(dt, physics, trafficLights);
      case 'quanh_co':
        return this.stepPathFollowStation(
          dt,
          physics,
          'quanh_co',
          this.layout.layoutKind === 'svg' ? 1.85 : 2.2,
          this.layout.layoutKind === 'svg' ? 1.95 : 2.6,
        );
      case 'ghep_doc':
        return this.stepGhepDoc(dt, physics);
      case 'duong_sat':
        return this.stepStopLine(dt, physics, 'duong_sat');
      case 'doi_so':
        return this.stepDoiSo(dt, physics);
      case 'ghep_ngang':
        return this.stepGhepNgang(dt, physics);
      case 'ket_thuc':
        return this.stepKetThuc(dt, physics);
    }
  }

  private advanceSegmentOrFinish(physics: VehiclePhysics): void {
    // Tắt xi-nhan khi sang đoạn mới
    if (physics.state.blinker !== 0) {
      physics.setBlinker(physics.state.blinker);
    }
    if (this.fullCourse) {
      this.fullCourseIdx++;
      if (this.fullCourseIdx >= this.fullCourseSegments.length) {
        this.finished = true;
        this.stepText = 'Hoàn thành toàn bộ 11 bài sát hạch!';
        return;
      }
      const next = this.fullCourseSegments[this.fullCourseIdx];
      this.pathHintIdx = 0;
      if (next.kind === 'station') {
        this.prepareStation(next.stationId, next.passIndex ?? 1);
      } else {
        this.activePath = next.path;
        this.stepText = `Chuyển sang ${this.layout.stations.find((st) => st.id === next.stationId)?.shortName ?? next.stationId}`;
      }
    } else {
      this.finished = true;
      this.stepText = 'Hoàn thành bài mẫu!';
    }
  }

  private stepConnector(
    dt: number,
    physics: VehiclePhysics,
    path: ResampledPath,
    nextStationId: StationId,
    nextPassIndex: 1 | 2 | 3 | 4 | undefined,
    trafficLights: IntersectionLightState,
  ): ControlInput {
    const s = physics.state;
    // Khúc cua gắt phía trước (đổi hướng > 0,6 rad trong ~9 m) -> giảm tốc & nhìn gần để bám sát góc, tránh quét ra vỉa
    const turnAhead = sampleLookahead(path, s.x, s.z, 9, this.pathHintIdx);
    const sharpAhead = Math.abs(normalizeAngle(turnAhead.tangentYaw - s.yaw)) > 0.6 && turnAhead.remainingM > 1.5;
    const sample = sampleLookahead(path, s.x, s.z, sharpAhead ? 3.2 : 4.4, this.pathHintIdx);
    this.pathHintIdx = sample.nearestIndex;

    const steerDeg = computePurePursuitSteerDeg(s, this.spec, sample.target, false);
    this.recommendedSteerDeg = steerDeg;

    // Bật xi-nhan ngoài bài nếu đường nối sắp cua gắt (> 24°)
    // Nhìn xa hơn (11 m) để xi-nhan luôn bật TRƯỚC khi vào khúc cua gắt, không bị báo lỗi thiếu xi-nhan
    const preview = sampleLookahead(path, s.x, s.z, 11, this.pathHintIdx);
    const yawNear = normalizeAngle(sample.tangentYaw - s.yaw);
    const yawFar = normalizeAngle(preview.tangentYaw - s.yaw);
    const yawDiff = Math.abs(yawFar) > Math.abs(yawNear) ? yawFar : yawNear;
    if (yawDiff > 0.35 && s.blinker !== -1) {
      if (s.blinker !== 0) physics.setBlinker(s.blinker);
      physics.setBlinker(-1);
    } else if (yawDiff < -0.35 && s.blinker !== 1) {
      if (s.blinker !== 0) physics.setBlinker(s.blinker);
      physics.setBlinker(1);
    } else if (Math.abs(yawDiff) < 0.14 && s.blinker !== 0) {
      physics.setBlinker(s.blinker);
    }

    if (sample.remainingM < 1.2) {
      this.advanceSegmentOrFinish(physics);
    }

    let targetMs =
      Math.abs(steerDeg) > 350 ? 1.55 : sharpAhead ? 2.2 : Math.abs(steerDeg) > 200 ? 2.8 : 4.2;

    // Nếu đoạn nối sắp đi vào Ngã tư Bài 5: chủ động rà tốc độ từ xa để tuyệt đối không lố vạch vàng khi đèn chuyển đỏ/vàng
    if (nextStationId === 'nga_tu' && sample.remainingM < 10.0) {
      const nextPass =
        this.layout.intersection.passes.find((p) => p.passIndex === (nextPassIndex ?? 1)) ??
        this.layout.intersection.passes[0];
      const light = trafficLights[nextPass.axis];
      const riskyLight = light.color !== 'green' || light.remainingSec <= 5;
      if (riskyLight) {
        targetMs = Math.min(targetMs, sample.remainingM > 4.5 ? 2.0 : 1.05);
      } else if (sample.remainingM < 5.0) {
        targetMs = Math.min(targetMs, 3.0);
      }
    }

    return this.driveForward(dt, physics, targetMs, steerDeg, 1);
  }

  /** Điều khiển tiến (cả AT & MT) mượt, chống chết máy và giữ RPM < 3800 */
  private driveForward(
    dt: number,
    physics: VehiclePhysics,
    targetSpeedMs: number,
    steerTargetDeg: number,
    desiredMtGear: ManualGear = 1,
  ): ControlInput {
    const s = physics.state;
    this.recommendedSteerDeg = steerTargetDeg;

    if (s.handbrake) {
      physics.setHandbrake(false);
    }

    // Hộp số tự động (AT)
    if (s.transmission === 'AT') {
      if (s.autoSelector !== 'D') {
        if (s.speed < -0.1) {
          return { throttle: 0, brake: 0.85, clutch: 0, steerAxis: 0, steerTargetDeg, autoCenterSteer: false };
        }
        physics.setAutoSelector('D', 0.6);
        return { throttle: 0, brake: 0.6, clutch: 0, steerAxis: 0, steerTargetDeg, autoCenterSteer: false };
      }

      const err = targetSpeedMs - s.speed;
      let throttle = 0;
      let brake = 0;
      if (err > 0.08) {
        throttle = clamp(err * 0.28 + (s.slopeGrade > 0.02 ? 0.25 : 0.04), 0.06, 0.72);
        if (s.rpm > 3500) throttle = Math.min(throttle, 0.22);
      } else if (err < -0.25) {
        brake = clamp(-err * 0.35, 0.08, 0.75);
      }
      return { throttle, brake, clutch: 0, steerAxis: 0, steerTargetDeg, autoCenterSteer: false };
    }

    // Hộp số sàn (MT)
    if (s.manualGear !== desiredMtGear) {
      if (s.speed < -0.15) {
        return { throttle: 0, brake: 0.85, clutch: 1, steerAxis: 0, steerTargetDeg, autoCenterSteer: false };
      }
      this.mtClutchVal = 1.0;
      const res = physics.setManualGear(desiredMtGear, 1.0);
      return {
        throttle: res.ok ? 0.14 : 0,
        brake: 0,
        clutch: 1.0,
        steerAxis: 0,
        steerTargetDeg,
        autoCenterSteer: false,
      };
    }

    // Nhả côn mượt khi khởi hành từ dừng / tốc độ thấp để không bao giờ chết máy
    if (targetSpeedMs <= 0.05) {
      this.mtClutchVal = 1.0;
      return { throttle: 0, brake: 0.8, clutch: 1.0, steerAxis: 0, steerTargetDeg, autoCenterSteer: false };
    }

    const releaseRate = s.speed < 1.2 ? 0.75 : 2.2;
    this.mtClutchVal = Math.max(0, this.mtClutchVal - releaseRate * dt);
    if (s.speed < 0.7 && s.rpm < 1200) {
      this.mtClutchVal = Math.max(this.mtClutchVal, 0.62);
    } else if (s.rpm < 1080 && s.speed < 1.5) {
      this.mtClutchVal = Math.max(this.mtClutchVal, 0.5);
    }

    const err = targetSpeedMs - s.speed;
    let throttle = 0;
    let brake = 0;
    if (this.mtClutchVal > 0.25 && s.speed < 1.5) {
      throttle = clamp(0.24 + (s.slopeGrade > 0.02 ? 0.2 : 0), 0.2, 0.55);
    } else if (err > 0.06) {
      throttle = clamp(err * 0.28 + 0.08 + (s.slopeGrade > 0.02 ? 0.22 : 0), 0.08, 0.74);
    } else if (err < -0.25) {
      brake = clamp(-err * 0.35, 0.08, 0.72);
    }
    if (s.rpm > 3500) {
      throttle = Math.min(throttle, 0.18);
    }

    return {
      throttle,
      brake,
      clutch: this.mtClutchVal,
      steerAxis: 0,
      steerTargetDeg,
      autoCenterSteer: false,
    };
  }

  /** Điều khiển lùi (AT & MT) ở tốc độ chậm ổn định */
  private driveReverse(
    dt: number,
    physics: VehiclePhysics,
    targetRevSpeedMs: number,
    steerTargetDeg: number,
  ): ControlInput {
    const s = physics.state;
    this.recommendedSteerDeg = steerTargetDeg;

    if (s.handbrake) {
      physics.setHandbrake(false);
    }

    if (s.transmission === 'AT') {
      if (s.autoSelector !== 'R') {
        if (s.speed > 0.08) {
          return { throttle: 0, brake: 0.9, clutch: 0, steerAxis: 0, steerTargetDeg, autoCenterSteer: false };
        }
        physics.setAutoSelector('R', 0.6);
        return { throttle: 0, brake: 0.6, clutch: 0, steerAxis: 0, steerTargetDeg, autoCenterSteer: false };
      }
      const revSpd = -s.speed;
      const err = targetRevSpeedMs - revSpd;
      let throttle = 0;
      let brake = 0;
      if (err > 0.08) {
        throttle = clamp(err * 0.22 + 0.03, 0.04, 0.36);
      } else if (err < -0.18) {
        brake = clamp(-err * 0.45, 0.1, 0.75);
      }
      return { throttle, brake, clutch: 0, steerAxis: 0, steerTargetDeg, autoCenterSteer: false };
    }

    // MT lùi
    if (s.manualGear !== -1) {
      if (s.speed > 0.08) {
        return { throttle: 0, brake: 0.9, clutch: 1.0, steerAxis: 0, steerTargetDeg, autoCenterSteer: false };
      }
      this.mtClutchVal = 1.0;
      physics.setManualGear(-1, 1.0);
      return { throttle: 0.1, brake: 0.2, clutch: 1.0, steerAxis: 0, steerTargetDeg, autoCenterSteer: false };
    }

    this.mtClutchVal = Math.max(0.32, this.mtClutchVal - 0.7 * dt);
    if (s.rpm < 1050) this.mtClutchVal = Math.max(this.mtClutchVal, 0.5);
    const revSpd = -s.speed;
    const err = targetRevSpeedMs - revSpd;
    let throttle = 0.18;
    let brake = 0;
    if (err > 0.1) {
      throttle = clamp(0.18 + err * 0.22, 0.16, 0.38);
    } else if (err < -0.15) {
      throttle = 0.04;
      brake = clamp(-err * 0.45, 0.1, 0.65);
    }
    return { throttle, brake, clutch: this.mtClutchVal, steerAxis: 0, steerTargetDeg, autoCenterSteer: false };
  }

  private brakeToStop(physics: VehiclePhysics, steerTargetDeg: number): ControlInput {
    const s = physics.state;
    this.recommendedSteerDeg = steerTargetDeg;
    if (s.transmission === 'MT') this.mtClutchVal = 1.0;
    return {
      throttle: 0,
      brake: 0.85,
      clutch: s.transmission === 'MT' ? 1.0 : 0,
      steerAxis: 0,
      steerTargetDeg,
      autoCenterSteer: false,
    };
  }

  // =========================================================================
  // BÀI 1: XUẤT PHÁT
  // =========================================================================
  private stepXuatPhat(dt: number, physics: VehiclePhysics): ControlInput {
    const s = physics.state;
    const startLine = this.layout.stopLines.find((l) => l.stationId === 'xuat_phat');
    if (!this.xpCrossedStart && s.blinker !== -1) {
      if (s.blinker !== 0) physics.setBlinker(s.blinker);
      physics.setBlinker(-1);
    }

    const sample = sampleLookahead(this.activePath, s.x, s.z, 4.5, this.pathHintIdx);
    this.pathHintIdx = sample.nearestIndex;
    const steerDeg = computePurePursuitSteerDeg(s, this.spec, sample.target, false);

    if (startLine && !this.xpCrossedStart) {
      const m = measureStopLineDistance(s, this.spec, startLine);
      if (m.distanceM <= 0) {
        this.xpCrossedStart = true;
        this.xpStartPos = { x: s.x, z: s.z };
      }
      this.stepText = 'Bài 1: Bật xi-nhan trái, hạ phanh tay và lăn bánh qua vạch xuất phát';
    } else if (this.xpCrossedStart && this.xpStartPos) {
      const distAfter = Math.hypot(s.x - this.xpStartPos.x, s.z - this.xpStartPos.z);
      if (distAfter >= 2.2 && !this.xpBlinkerOff) {
        this.xpBlinkerOff = true;
        if (s.blinker === -1) physics.setBlinker(-1); // Tắt xi-nhan trong 5 m
      }
      this.stepText = 'Bài 1: Đã qua vạch xuất phát — tắt xi-nhan trái trong 5 m';
      if (distAfter >= 6.5) {
        this.advanceSegmentOrFinish(physics);
      }
    }

    return this.driveForward(dt, physics, 3.2, steerDeg, 1);
  }

  // =========================================================================
  // BÀI 2 (NGƯỜI ĐI BỘ) & BÀI 8 (ĐƯỜNG SẮT)
  // =========================================================================
  private stepStopLine(dt: number, physics: VehiclePhysics, stationId: 'nguoi_di_bo' | 'duong_sat'): ControlInput {
    const s = physics.state;
    const stopLine = this.layout.stopLines.find((l) => l.stationId === stationId);
    const sample = sampleLookahead(this.activePath, s.x, s.z, 4.2, this.pathHintIdx);
    this.pathHintIdx = sample.nearestIndex;
    const steerDeg = computePurePursuitSteerDeg(s, this.spec, sample.target, false);

    if (stopLine && this.stopPhase !== 'exit') {
      const m = measureStopLineDistance(s, this.spec, stopLine);
      const targetGap = 0.22; // Nhắm cản trước cách vạch 22 cm (nằm giữa 0..50 cm)
      const distToStop = m.distanceM - targetGap;

      if (this.stopPhase === 'approach') {
        this.stepText =
          stationId === 'nguoi_di_bo'
            ? 'Bài 2: Giảm tốc, canh cản trước cách vạch người đi bộ 20 cm'
            : 'Bài 8: Giảm tốc, canh dừng trước vạch đường sắt 20 cm';
        const vMax = distToStop > 4.0 ? 3.2 : distToStop > 1.2 ? 1.6 : 0.65;
        if (distToStop <= 0.14) {
          this.stopPhase = 'braking';
        }
        return this.driveForward(dt, physics, vMax, steerDeg, 1);
      }

      if (this.stopPhase === 'braking') {
        if (Math.abs(s.speed) < 0.03) {
          this.stopPhase = 'hold';
          this.phaseTimer = 0;
        }
        return this.brakeToStop(physics, steerDeg);
      }

      if (this.stopPhase === 'hold') {
        this.phaseTimer += dt;
        this.stepText = 'Giữ dừng hẳn xác nhận cảm biến vạch dừng';
        if (this.phaseTimer >= 1.25) {
          this.stopPhase = 'exit';
        }
        return this.brakeToStop(physics, steerDeg);
      }
    }

    this.stepText = 'Đã dừng đạt chuẩn — tiếp tục di chuyển qua bài';
    if (sample.remainingM < 1.2) {
      this.advanceSegmentOrFinish(physics);
    }
    return this.driveForward(dt, physics, 3.6, steerDeg, 1);
  }

  // =========================================================================
  // BÀI 3: DỪNG VÀ KHỞI HÀNH NGANG DỐC 10% (Hỗ trợ chuẩn cả AT & MT)
  // =========================================================================
  private stepDoc(dt: number, physics: VehiclePhysics): ControlInput {
    const s = physics.state;
    const stopLine = this.layout.stopLines.find((l) => l.stationId === 'doc');
    const sample = sampleLookahead(this.activePath, s.x, s.z, 4.0, this.pathHintIdx);
    this.pathHintIdx = sample.nearestIndex;
    const steerDeg = computePurePursuitSteerDeg(s, this.spec, sample.target, false);

    if (stopLine && this.stopPhase !== 'exit') {
      const m = measureStopLineDistance(s, this.spec, stopLine);
      const targetGap = 0.24;
      const distToStop = m.distanceM - targetGap;

      const upGradePct = Math.round(this.layout.ramp.upGrade * 100);
      if (this.stopPhase === 'approach') {
        this.stepText = `Bài 3: Lên dốc ${upGradePct}%, canh dừng 2 bánh sau cán vạch vàng`;
        const vMax = distToStop > 3.5 ? 2.8 : distToStop > 1.0 ? 1.4 : 0.6;
        if (distToStop <= 0.12) {
          this.stopPhase = 'braking';
        }
        return this.driveForward(dt, physics, vMax, steerDeg, 1);
      }

      if (this.stopPhase === 'braking') {
        if (Math.abs(s.speed) < 0.03) {
          this.stopPhase = 'hold';
          this.phaseTimer = 0;
          physics.setHandbrake(true);
        }
        return this.brakeToStop(physics, steerDeg);
      }

      if (this.stopPhase === 'hold') {
        this.phaseTimer += dt;
        this.stepText = 'Bài 3: Kéo phanh tay giữ xe dừng hẳn trên dốc';
        if (this.phaseTimer >= 1.25) {
          this.stopPhase = 'hill_launch';
          this.phaseTimer = 0;
          this.mtClutchVal = 1.0;
        }
        return this.brakeToStop(physics, steerDeg);
      }

      if (this.stopPhase === 'hill_launch') {
        this.phaseTimer += dt;
        const steepHill = this.layout.ramp.upGrade > 0.12;
        this.stepText =
          s.transmission === 'MT'
            ? `Bài 3 (MT): Mớm ga, nhả côn điểm bám rồi hạ phanh tay vượt dốc ${upGradePct}%`
            : `Bài 3 (AT): Nhả phanh chân, đạp ga đều rồi hạ phanh tay vượt dốc ${upGradePct}%`;

        if (s.transmission === 'AT') {
          if (s.autoSelector !== 'D') physics.setAutoSelector('D', 0.6);
          if (this.phaseTimer > 0.18 && s.handbrake) {
            physics.setHandbrake(false);
          }
          if (s.speed > 1.2) {
            this.stopPhase = 'exit';
          }
          return {
            throttle: steepHill ? 0.62 : 0.48,
            brake: 0,
            clutch: 0,
            steerAxis: 0,
            steerTargetDeg: steerDeg,
            autoCenterSteer: false,
          };
        }

        // MT đề-pa chuẩn (hỗ trợ cả dốc 10% và dốc > 15%): giữ phanh tay nâng tua ~2200 v/p ở điểm bám rồi hạ phanh tay
        if (s.manualGear !== 1) {
          physics.setManualGear(1, 1.0);
        }
        if (this.phaseTimer < 0.38) {
          const targetClutch = steepHill ? 0.56 : 0.62;
          this.mtClutchVal = Math.max(targetClutch, this.mtClutchVal - 1.3 * dt);
          return {
            throttle: s.rpm > 2600 ? 0.36 : steepHill ? 0.64 : 0.52,
            brake: 0,
            clutch: this.mtClutchVal,
            steerAxis: 0,
            steerTargetDeg: steerDeg,
            autoCenterSteer: false,
          };
        }
        if (s.handbrake) {
          physics.setHandbrake(false);
        }
        const releaseRate = s.speed < 0.6 ? 0.34 : 0.68;
        this.mtClutchVal = Math.max(0, this.mtClutchVal - releaseRate * dt);
        if (s.rpm < 1300 && s.speed < 1.2) {
          this.mtClutchVal = Math.max(this.mtClutchVal, 0.5);
        }
        if (s.speed > 1.5 && this.mtClutchVal <= 0.05) {
          this.stopPhase = 'exit';
        }
        return {
          throttle: s.rpm > 3200 ? 0.28 : steepHill ? 0.72 : 0.6,
          brake: 0,
          clutch: this.mtClutchVal,
          steerAxis: 0,
          steerTargetDeg: steerDeg,
          autoCenterSteer: false,
        };
      }
    }

    this.stepText = 'Bài 3: Đã vượt đỉnh dốc — rà phanh thả dốc đều xuống đường bằng';
    if (sample.remainingM < 1.2) {
      this.advanceSegmentOrFinish(physics);
    }
    const downSpeed = s.slopeGrade < -0.02 ? 2.5 : 3.4;
    return this.driveForward(dt, physics, downSpeed, steerDeg, 1);
  }

  // =========================================================================
  // BÀI 4 (VỆT BÁNH & VUÔNG GÓC) & BÀI 6 (QUANH CO CHỮ S)
  // =========================================================================
  private stepPathFollowStation(
    dt: number,
    physics: VehiclePhysics,
    stationId: 'vet_banh_vuong_goc' | 'quanh_co',
    targetSpeedMs: number,
    lookaheadM: number,
  ): ControlInput {
    const s = physics.state;
    const sample = sampleLookahead(this.activePath, s.x, s.z, lookaheadM, this.pathHintIdx);
    this.pathHintIdx = sample.nearestIndex;

    let steerDeg = computePurePursuitSteerDeg(s, this.spec, sample.target, false);

    // Ở Bài 4 đoạn căn vào và đi qua vệt bánh xe: dùng luật điều khiển trục trước bậc 1
    // (dvFront/du = k*(vTarget - vFront) không vọt lố) giữ cả bánh FR và RR lọt gọn giữa dải 39 cm
    if (stationId === 'vet_banh_vuong_goc') {
      const st4 = this.layout.stations.find((st) => st.id === 'vet_banh_vuong_goc');
      if (st4) {
        const origin = st4.entryPose;
        const loc = worldToLocal(origin, { x: s.x, z: s.z });
        const wtStart = worldToLocal(origin, this.layout.wheelTrackZone.start);
        const wtEnd = worldToLocal(origin, this.layout.wheelTrackZone.end);
        const vAlign = wtStart.v + this.spec.dimensions.rearTrack * 0.5;
        if (loc.u < wtEnd.u - 0.15) {
          const yawErr = normalizeAngle(s.yaw - origin.yaw);
          const vFront = loc.v + this.spec.dimensions.wheelbase * Math.sin(yawErr);
          // Trước khi bánh sau tới vệt, giữ trục trước lệch phải nhẹ 5.5 cm (vẫn cách vạch ngoài > 4 cm) để kéo đuôi vào giữa kịp lúc
          const vFrontTarget = loc.u < wtStart.u - 0.1 ? vAlign - 0.055 : vAlign;
          const steerRad = clamp(1.65 * (vFrontTarget - vFront) - yawErr, -this.spec.maxSteerRad, this.spec.maxSteerRad);
          steerDeg = (steerRad / this.spec.maxSteerRad) * this.spec.maxSteeringWheelDeg;
        }
      }
    }

    this.stepText =
      stationId === 'vet_banh_vuong_goc'
        ? 'Bài 4: Căn bánh bên phụ qua vệt bánh xe rồi bo 2 góc vuông'
        : 'Bài 6: Bám đường cong chữ S chậm rãi, không để bánh chạm vạch';

    if (sample.remainingM < 1.0) {
      this.advanceSegmentOrFinish(physics);
    }

    // Giảm tốc thêm khi đang đánh lái sâu
    const spd = Math.abs(steerDeg) > 260 ? Math.min(targetSpeedMs, 1.55) : targetSpeedMs;
    return this.driveForward(dt, physics, spd, steerDeg, 1);
  }

  // =========================================================================
  // BÀI 5: NGÃ TƯ CÓ TÍN HIỆU ĐÈN (4 LƯỢT)
  // =========================================================================
  private stepNgaTu(
    dt: number,
    physics: VehiclePhysics,
    trafficLights: IntersectionLightState,
  ): ControlInput {
    const s = physics.state;
    const pass =
      this.layout.intersection.passes.find((p) => p.passIndex === this.intersectionPassIdx) ??
      this.layout.intersection.passes[0];
    const light = trafficLights[pass.axis];
    const m = measureStopLineDistance(s, this.spec, pass.stopLine);

    // Bật xi-nhan rẽ trái/phải trước khi vào ngã tư
    if (pass.maneuver === 'left' && s.blinker !== -1) {
      if (s.blinker !== 0) physics.setBlinker(s.blinker);
      physics.setBlinker(-1);
    } else if (pass.maneuver === 'right' && s.blinker !== 1) {
      if (s.blinker !== 0) physics.setBlinker(s.blinker);
      physics.setBlinker(1);
    } else if (pass.maneuver === 'straight' && s.blinker !== 0) {
      physics.setBlinker(s.blinker);
    }

    const sample = sampleLookahead(this.activePath, s.x, s.z, 3.6, this.pathHintIdx);
    this.pathHintIdx = sample.nearestIndex;
    const steerDeg = computePurePursuitSteerDeg(s, this.spec, sample.target, false);

    if (m.distanceM < -0.04) {
      this.ntCrossed = true;
    }

    const mustWaitLight =
      !this.ntCrossed &&
      (light.color === 'red' ||
        light.color === 'yellow' ||
        (light.color === 'green' && light.remainingSec <= 4 && m.distanceM > 0.35));

    if (mustWaitLight && m.distanceM > -0.04) {
      const distToStop = m.distanceM - 0.25;
      if (distToStop <= 0.14) {
        this.ntStopped = true;
        this.stepText = `Bài 5 (Lượt ${pass.passIndex}): Dừng trước vạch vàng chờ đèn xanh (${light.remainingSec}s)`;
        return this.brakeToStop(physics, steerDeg);
      }
      this.stepText = `Bài 5 (Lượt ${pass.passIndex}): Giảm tốc dừng trước vạch vàng đèn đỏ`;
      const vMax = distToStop > 3.5 ? 2.4 : distToStop > 1.2 ? 1.2 : 0.55;
      return this.driveForward(dt, physics, vMax, steerDeg, 1);
    }

    // Nếu trước đó đã dừng trước vạch và đèn chưa chuyển xanh -> giữ phanh đứng yên
    if (this.ntStopped && light.color !== 'green') {
      return this.brakeToStop(physics, steerDeg);
    }

    this.stepText = `Bài 5 (Lượt ${pass.passIndex}): Đèn xanh — qua ngã tư (${pass.maneuver === 'left' ? 'rẽ trái' : pass.maneuver === 'right' ? 'rẽ phải' : 'đi thẳng'})`;
    if (sample.remainingM < 1.2) {
      if (s.blinker !== 0) physics.setBlinker(s.blinker);
      this.advanceSegmentOrFinish(physics);
    }
    const spd = pass.maneuver === 'straight' ? 3.8 : 2.5;
    return this.driveForward(dt, physics, spd, steerDeg, 1);
  }

  // =========================================================================
  // BÀI 7: GHÉP XE DỌC VÀO NƠI ĐỖ (Số lùi R thật, chuồng bên TRÁI chuẩn hạng B)
  // =========================================================================
  private stepGhepDoc(dt: number, physics: VehiclePhysics): ControlInput {
    const s = physics.state;
    const st7 = this.layout.stations.find((st) => st.id === 'ghep_doc')!;
    const zone = this.layout.parkingZones.find((z) => z.stationId === 'ghep_doc')!;
    const origin: Pose2D = st7.entryPose; // southYaw = 0 (vào từ phía Bắc xuống Nam, chuồng bên TRÁI +v)
    const dim = this.spec.dimensions;
    const Ed = st7.measuredDimensions.Ed ?? 1.2 * dim.length;
    const Ld = st7.measuredDimensions.Ld ?? dim.length + 1.0;
    const halfEd = Ed * 0.5;

    const loc = worldToLocal(origin, { x: s.x, z: s.z });
    const bayCenterLoc = worldToLocal(origin, zone.center);
    const exitLoc = worldToLocal(origin, st7.exitPose);

    const bayCenterU = bayCenterLoc.u;
    // Chuồng mở về phía bên TRÁI (+v = +X) hay PHẢI (-v) tùy bố cục
    const baySign = bayCenterLoc.v >= 0 ? 1 : -1;
    // Tính tọa độ miệng chuồng thực từ tâm ô đỗ (trùng khớp tuyệt đối với baySign*halfEd trên QCVN và chính xác cho SVG)
    const bayMouthV = bayCenterLoc.v - baySign * (Ld * 0.5);
    const bodyCenterAhead = (dim.wheelbase + dim.frontOverhang - dim.rearOverhang) * 0.5;
    // Điểm dừng trục sau trong chuồng sao cho 4 góc xe lọt gọn chính giữa chuồng
    const targetRearV = bayMouthV + baySign * (Ld * 0.5 + bodyCenterAhead);
    const approachV = bayMouthV - baySign * (dim.width * 0.5 + 0.34);
    const maxDeg = this.spec.maxSteeringWheelDeg;
    const bayYaw = zone.yaw; // westYaw (-PI/2) khi đầu xe hướng ra cửa chuồng (-X)

    // Trên bản đồ SVG, bãi ghép dọc mở cửa về hướng Bắc -> sau khi đỗ xong xe thoát ra ngược hướng vào (rẽ phải quay lên Bắc)
    const isReverseExit = Math.cos(st7.exitPose.yaw - origin.yaw) < -0.5;
    const exitYawTarget = isReverseExit ? st7.exitPose.yaw : origin.yaw;

    // Nếu chuồng bên trái (+1): mở góc đánh lái PHẢI (-maxDeg), lùi vào đánh lái TRÁI (+maxDeg)
    const swingSteer = -baySign * maxDeg;
    const revLockSteer = baySign * maxDeg;
    const exitTurnSteer = (isReverseExit ? -baySign : baySign) * maxDeg;

    if (this.gdPhase === 'approach') {
      this.stepText = 'Bài 7 (Bước 1/5): Bám song song sát cửa chuồng bên trái';
      const targetPt = localToWorld(origin, Math.min(loc.u + 3.0, bayCenterU + 1.8), approachV);
      const steerDeg = computePurePursuitSteerDeg(s, this.spec, targetPt, false);
      const swingLeadU = this.layout.layoutKind === 'svg' ? 1.72 : 2.35;
      if (loc.u >= bayCenterU - swingLeadU) {
        this.gdPhase = 'swing_left';
      }
      return this.driveForward(dt, physics, 1.55, steerDeg, 1);
    }

    if (this.gdPhase === 'swing_left') {
      this.stepText = 'Bài 7 (Bước 2/5): Vai ngang giữa chuồng — đánh hết lái phải tiến lên mở góc 45°';
      const yawTurned = normalizeAngle(s.yaw - origin.yaw) * -baySign;
      const outerWheel = baySign > 0 ? s.wheels[1] : s.wheels[0]; // FR nếu đánh phải, FL nếu đánh trái
      const owLoc = worldToLocal(origin, { x: outerWheel.x, z: outerWheel.z });
      const outerClear = halfEd - (-baySign * owLoc.v);
      if (yawTurned >= (38 * Math.PI) / 180 || outerClear <= 0.52) {
        this.gdPhase = 'stop_before_rev';
        this.phaseTimer = 0;
        return this.brakeToStop(physics, revLockSteer);
      }
      return this.driveForward(dt, physics, 1.15, swingSteer, 1);
    }

    if (this.gdPhase === 'stop_before_rev') {
      this.stepText = 'Bài 7 (Bước 3/5): Dừng hẳn, đánh hết lái trái và cài số lùi (R)';
      const steerReady =
        baySign > 0 ? s.steeringWheelDeg >= maxDeg - 15 : s.steeringWheelDeg <= -maxDeg + 15;
      if (Math.abs(s.speed) < 0.04 && steerReady) {
        this.phaseTimer += dt;
        if (this.phaseTimer >= 0.16) {
          this.gdPhase = 'rev_in';
        }
      }
      return this.brakeToStop(physics, revLockSteer);
    }

    if (this.gdPhase === 'rev_in') {
      this.stepText = 'Bài 7 (Bước 4/5): Lùi vào chuồng, trả thẳng lái khi thân xe song song';
      const yawErr = normalizeAngle(s.yaw - bayYaw);
      const latErr = loc.u - bayCenterU;
      const depthIntoBay = (loc.v - bayMouthV) * baySign;

      let steerDeg: number;
      if (baySign * yawErr > 0.12 && depthIntoBay < 0.6) {
        steerDeg = revLockSteer;
        if (latErr < -0.15) {
          steerDeg = clamp(revLockSteer * 0.72, -maxDeg, maxDeg);
        }
      } else {
        const aimV = baySign > 0
          ? Math.max(loc.v + 2.6, targetRearV + 1.5)
          : Math.min(loc.v - 2.6, targetRearV - 1.5);
        const targetPt = localToWorld(origin, bayCenterU, aimV);
        steerDeg = computePurePursuitSteerDeg(s, this.spec, targetPt, true);
        steerDeg = clamp(steerDeg + yawErr * 280 + baySign * latErr * 95, -maxDeg, maxDeg);
      }

      const distToStop = (targetRearV - loc.v) * baySign;
      if (distToStop <= 0.08) {
        this.gdPhase = 'hold_park';
        this.phaseTimer = 0;
        return this.brakeToStop(physics, 0);
      }
      const revSpd = distToStop < 1.1 ? 0.62 : 1.05;
      return this.driveReverse(dt, physics, revSpd, steerDeg);
    }

    if (this.gdPhase === 'hold_park') {
      this.phaseTimer += dt;
      this.stepText = 'Bài 7 (Bước 5/5): Dừng gọn trong chuồng chờ tín hiệu báo đạt';
      if (this.phaseTimer >= 0.7) {
        this.gdPhase = 'exit_straight';
      }
      return this.brakeToStop(physics, 0);
    }

    if (this.gdPhase === 'exit_straight') {
      this.stepText = 'Bài 7: Tiến thẳng ra tới cửa chuồng rồi đánh hết lái thoát ra';
      const remainingToMouth = (loc.v - bayMouthV) * baySign;
      if (remainingToMouth <= 0.7) {
        const steerReady =
          exitTurnSteer > 0 ? s.steeringWheelDeg >= maxDeg - 15 : s.steeringWheelDeg <= -maxDeg + 15;
        if (Math.abs(s.speed) < 0.08 && steerReady) {
          this.gdPhase = 'exit_turn';
        }
        return this.brakeToStop(physics, exitTurnSteer);
      }
      return this.driveForward(dt, physics, 1.25, 0, 1);
    }

    if (this.gdPhase === 'exit_turn') {
      const yawDiff = normalizeAngle(exitYawTarget - s.yaw);
      if (Math.abs(yawDiff) < 0.14) {
        this.gdPhase = 'exit_done';
      }
      return this.driveForward(dt, physics, 1.4, exitTurnSteer, 1);
    }

    // exit_done: chạy thẳng ra khỏi cổng kết thúc Bài 7
    if (isReverseExit) {
      const exLoc = worldToLocal(st7.exitPose, { x: s.x, z: s.z });
      const outTarget = localToWorld(st7.exitPose, Math.max(exLoc.u + 3.5, 4.0), 0);
      const steerDeg = computePurePursuitSteerDeg(s, this.spec, outTarget, false);
      if (exLoc.u >= 1.8) {
        this.advanceSegmentOrFinish(physics);
      }
      return this.driveForward(dt, physics, 3.0, steerDeg, 1);
    }
    const outTarget = localToWorld(origin, exitLoc.u + 4.5, 0);
    const steerDeg = computePurePursuitSteerDeg(s, this.spec, outTarget, false);
    if (loc.u >= exitLoc.u + 1.8) {
      this.advanceSegmentOrFinish(physics);
    }
    return this.driveForward(dt, physics, 3.0, steerDeg, 1);
  }

  // =========================================================================
  // BÀI 9: THAY ĐỔI SỐ TRÊN ĐƯỜNG BẰNG (Hỗ trợ chuẩn AT & MT)
  // =========================================================================
  private stepDoiSo(dt: number, physics: VehiclePhysics): ControlInput {
    const s = physics.state;
    const st9 = this.layout.stations.find((st) => st.id === 'doi_so')!;
    const loc = worldToLocal(st9.entryPose, { x: s.x, z: s.z });

    const sign1 = this.layout.signs.find((sg) => sg.stationId === 'doi_so' && sg.kind === 'shift_start');
    const sign2 = this.layout.signs.find((sg) => sg.stationId === 'doi_so' && sg.kind === 'speed_min');
    const sign3 = this.layout.signs.find((sg) => sg.stationId === 'doi_so' && sg.kind === 'speed_max');

    const s1 = sign1 ? worldToLocal(st9.entryPose, sign1.position).u : 22;
    const s2 = sign2 ? worldToLocal(st9.entryPose, sign2.position).u : 47;
    const s3 = sign3 ? worldToLocal(st9.entryPose, sign3.position).u : 72;

    const sample = sampleLookahead(this.activePath, s.x, s.z, 6.0, this.pathHintIdx);
    this.pathHintIdx = sample.nearestIndex;
    const steerDeg = computePurePursuitSteerDeg(s, this.spec, sample.target, false);

    if (sample.remainingM < 1.5) {
      this.advanceSegmentOrFinish(physics);
    }

    if (loc.u < s1) {
      this.stepText = 'Bài 9: Giữ số 1 tốc độ ~16 km/h chuẩn bị qua biển Tăng số';
      return this.driveForward(dt, physics, 4.4, steerDeg, 1);
    }

    if (loc.u <= s2 + 0.5) {
      this.doiSoShiftedUp = true;
      this.stepText = 'Bài 9: Qua biển 1 — tăng lên số 2 và tăng tốc trên 24 km/h';
      return this.driveForward(dt, physics, 8.2, steerDeg, 2); // ~29.5 km/h (> 24 km/h, RPM < 3400)
    }

    if (loc.u <= s3 + 3.0) {
      this.doiSoShiftedDown = true;
      this.stepText = 'Bài 9: Qua biển 2 — giảm tốc dưới 24 km/h và về lại số 1';
      // Giảm tốc trước rồi về số 1 an toàn tránh vượt 4000 rpm
      const kmh = s.speed * 3.6;
      const desiredGear: ManualGear = kmh < 21 ? 1 : 2;
      return this.driveForward(dt, physics, 4.4, steerDeg, desiredGear); // ~15.8 km/h (< 24 km/h)
    }

    this.stepText = 'Bài 9: Đã hoàn thành tăng giảm số — tiếp tục thoát bài';
    const finalGear: ManualGear = this.doiSoShiftedUp && this.doiSoShiftedDown ? 1 : 1;
    return this.driveForward(dt, physics, 4.5, steerDeg, finalGear);
  }

  // =========================================================================
  // BÀI 10: GHÉP XE NGANG VÀO NƠI ĐỖ (Chữ S lùi chuẩn hình học)
  // =========================================================================
  private stepGhepNgang(dt: number, physics: VehiclePhysics): ControlInput {
    const s = physics.state;
    const st10 = this.layout.stations.find((st) => st.id === 'ghep_ngang')!;
    const origin = st10.entryPose; // eastYaw = +PI/2
    const dim = this.spec.dimensions;
    const halfLane = 2.0;
    const vSide = -halfLane + dim.width * 0.5 + 0.54;
    const exitLoc = worldToLocal(origin, st10.exitPose);
    const loc = worldToLocal(origin, { x: s.x, z: s.z });
    const maxDeg = this.spec.maxSteeringWheelDeg;
    const yawOffset = normalizeAngle(s.yaw - origin.yaw);

    if (this.gnPhase === 'approach') {
      this.stepText = 'Bài 10 (Bước 1/5): Tiến song song cửa chuồng tới điểm dừng lùi';
      const targetPt = localToWorld(origin, Math.min(loc.u + 3.0, this.gnStartU + 1.5), vSide);
      const steerDeg = computePurePursuitSteerDeg(s, this.spec, targetPt, false);
      if (loc.u >= this.gnStartU - 0.14) {
        this.gnPhase = 'stop_before_rev';
        this.phaseTimer = 0;
        return this.brakeToStop(physics, -maxDeg);
      }
      const spd = this.gnStartU - loc.u < 2.2 ? 0.95 : 2.0;
      return this.driveForward(dt, physics, spd, steerDeg, 1);
    }

    if (this.gnPhase === 'stop_before_rev') {
      this.stepText = 'Bài 10 (Bước 2/5): Dừng hẳn, đánh hết lái phải và vào số lùi (R)';
      if (Math.abs(s.speed) < 0.04 && s.steeringWheelDeg <= -maxDeg + 12) {
        this.phaseTimer += dt;
        if (this.phaseTimer >= 0.14) {
          this.gnPhase = 'rev_arc1';
        }
      }
      return this.brakeToStop(physics, -maxDeg);
    }

    if (this.gnPhase === 'rev_arc1') {
      this.stepText = 'Bài 10 (Bước 3/5): Giữ hết lái phải lùi đưa đuôi chéo vào ô đỗ';
      if (yawOffset >= this.gnAlphaRad - 0.015) {
        this.gnPhase = 'stop_mid_rev';
        this.phaseTimer = 0;
        return this.brakeToStop(physics, maxDeg);
      }
      return this.driveReverse(dt, physics, 0.9, -maxDeg);
    }

    if (this.gnPhase === 'stop_mid_rev') {
      this.stepText = 'Bài 10 (Bước 4/5): Dừng đánh hết lái trái trước khi lùi thẳng vào ô';
      if (Math.abs(s.speed) < 0.04 && s.steeringWheelDeg >= maxDeg - 12) {
        this.phaseTimer += dt;
        if (this.phaseTimer >= 0.12) {
          this.gnPhase = 'rev_arc2';
        }
      }
      return this.brakeToStop(physics, maxDeg);
    }

    if (this.gnPhase === 'rev_arc2') {
      this.stepText = 'Bài 10 (Bước 4/5): Giữ hết lái trái lùi đưa thân xe song song trong ô';
      if (yawOffset <= 0.025) {
        this.gnPhase = 'rev_trim';
      }
      return this.driveReverse(dt, physics, 0.85, maxDeg);
    }

    if (this.gnPhase === 'rev_trim') {
      const uErr = loc.u - this.gnTargetRearU;
      if (Math.abs(uErr) < 0.18) {
        this.gnPhase = 'hold_park';
        this.phaseTimer = 0;
        return this.brakeToStop(physics, 0);
      }
      if (uErr > 0) {
        return this.driveReverse(dt, physics, 0.55, clamp(yawOffset * 240, -180, 180));
      }
      return this.driveForward(dt, physics, 0.55, clamp(-yawOffset * 240, -180, 180), 1);
    }

    if (this.gnPhase === 'hold_park') {
      this.phaseTimer += dt;
      this.stepText = 'Bài 10 (Bước 5/5): Dừng gọn trong chuồng chờ tín hiệu báo đạt';
      // Đánh sẵn hết lái trái khi chờ kết thúc để ra chuồng thoáng góc trước ngay lập tức
      const holdSteer = this.phaseTimer >= 0.45 ? maxDeg : 0;
      if (this.phaseTimer >= 0.85 && s.steeringWheelDeg >= maxDeg - 15) {
        this.gnPhase = 'exit_left';
      }
      return this.brakeToStop(physics, holdSteer);
    }

    if (this.gnPhase === 'exit_left') {
      this.stepText = 'Bài 10: Đánh hết lái trái tiến ra khỏi ô đỗ';
      if (loc.v >= -1.0 || yawOffset >= 0.52) {
        this.gnPhase = 'exit_align';
      }
      return this.driveForward(dt, physics, 1.35, maxDeg, 1);
    }

    if (this.gnPhase === 'exit_align') {
      const targetPt = localToWorld(origin, Math.max(loc.u + 3.5, exitLoc.u), 0);
      const steerDeg = computePurePursuitSteerDeg(s, this.spec, targetPt, false);
      if (Math.abs(loc.v) < 0.35 && Math.abs(yawOffset) < 0.12) {
        this.gnPhase = 'exit_done';
      }
      return this.driveForward(dt, physics, 2.2, steerDeg, 1);
    }

    const outTarget = localToWorld(origin, exitLoc.u + 4.5, 0);
    const steerDeg = computePurePursuitSteerDeg(s, this.spec, outTarget, false);
    if (loc.u >= exitLoc.u + 0.6) {
      this.advanceSegmentOrFinish(physics);
    }
    return this.driveForward(dt, physics, this.fullCourse ? 2.4 : 3.2, steerDeg, 1);
  }

  // =========================================================================
  // BÀI 11: KẾT THÚC
  // =========================================================================
  private stepKetThuc(dt: number, physics: VehiclePhysics): ControlInput {
    const s = physics.state;
    if (s.blinker !== 1) {
      if (s.blinker !== 0) physics.setBlinker(s.blinker);
      physics.setBlinker(1);
    }

    const sample = sampleLookahead(this.activePath, s.x, s.z, 4.5, this.pathHintIdx);
    this.pathHintIdx = sample.nearestIndex;
    const steerDeg = computePurePursuitSteerDeg(s, this.spec, sample.target, false);
    this.stepText = 'Bài 11: Bật xi-nhan phải và đi thẳng qua vạch kết thúc';

    if (sample.remainingM < 1.2) {
      this.advanceSegmentOrFinish(physics);
    }
    return this.driveForward(dt, physics, 3.2, steerDeg, 1);
  }
}
