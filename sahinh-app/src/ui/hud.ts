import type {
  AppMode,
  CameraMode,
  CoachHintLevel,
  MirrorConfig,
  QuickLookDirection,
  TransmissionType,
  VehicleState,
  WeatherPreset,
} from '../core/types';
import type { AutopilotSnapshot, DemoSpeedMultiplier } from '../auto/autopilot';
import type { CoachStatus } from '../coach/coachController';
import type { IntersectionLightState } from '../course/trafficLight';
import type { CourseLayout, StationBlock, StationId } from '../course/types';
import type {
  ExamPhase,
  FaultRecord,
  HazardRuntimeState,
  StationTaskItem,
  VoicePriority,
} from '../rules/examEngine';
import type { MirrorSlotId, MirrorViewportRect } from '../view/mirrors';
import { getClassSpeedLimitKmh } from '../vehicle/specs';

export interface HudActions {
  onExitToTheory(): void;
  onOpenMap(): void;
  onOpenSettings(): void;
  onSelectStation(stationId: StationId): void;
  onStartEmergencyDrill(): void;
  onEmergencyQuickButton(): void;
  onResetStation(): void;
  onSelectMode(mode: AppMode): void;
  onSelectTransmission(tx: TransmissionType): void;
  onSelectCamera(mode: CameraMode): void;
  onQuickLook(dir: QuickLookDirection): void;
  onCycleWeather(): void;
  onToggleMirrorSlot(slot: MirrorSlotId): void;
  onToggleAllMirrors(): void;
  onToggleTrajectory(): void;
  onToggleAudio(): void;
  onToggleCollapse(): void;
  onRequestLandscape(): void;
  onFlyToFault(fault: FaultRecord): void;
  // Nút điều khiển nhanh trên bảng đồng hồ góc dưới phải
  onBlinker(dir: -1 | 0 | 1): void;
  onToggleHazard(): void;
  onToggleHandbrake(): void;
  onToggleSeatbelt(): void;
  onToggleEngine(): void;
  // Chế độ Xem mẫu (GĐ4)
  onDemoTogglePause(): void;
  onDemoSetSpeed(mult: DemoSpeedMultiplier): void;
  onDemoToggleLoop(): void;
  onDemoFullCourse(): void;
  onDemoTakeOver(): void;
  // Chế độ Tập có thầy (GĐ4)
  onCoachSetHintLevel(level: CoachHintLevel): void;
  onCoachRetryStep(): void;
  onCoachToggleDemoStep(): void;
}

type AdvisorTab = 'map' | 'tasks' | 'faults';

const WEATHER_LABELS: Record<WeatherPreset, string> = {
  sunny: 'Nắng',
  overcast: 'Âm u',
  sunset: 'Chiều tà',
  night: 'Đêm',
};

type IconKey =
  | 'back'
  | 'play'
  | 'coach'
  | 'wheel'
  | 'flag'
  | 'reset'
  | 'hazard'
  | 'camera'
  | 'mirror'
  | 'sun'
  | 'cloud'
  | 'sunset'
  | 'moon'
  | 'track'
  | 'map'
  | 'volOn'
  | 'volOff'
  | 'gear'
  | 'keys'
  | 'chevUp';

const WEATHER_ICONS: Record<WeatherPreset, IconKey> = {
  sunny: 'sun',
  overcast: 'cloud',
  sunset: 'sunset',
  night: 'moon',
};

const MODE_META: Record<AppMode, { label: string; desc: string; icon: IconKey }> = {
  demo: { label: 'Xem mẫu', desc: 'Xe tự lái chuẩn 100đ từng bài', icon: 'play' },
  coach: { label: 'Tập có thầy', desc: 'Gợi ý từng bước & góc đánh lái', icon: 'coach' },
  practice: { label: 'Luyện tự do', desc: 'Tự lái thoải mái bất kỳ bài nào', icon: 'wheel' },
  exam: { label: 'Thi thử', desc: 'Chấm điểm sát hạch chuẩn QCVN', icon: 'flag' },
};

const CAM_LABELS: Record<CameraMode, string> = {
  1: '1·Trong xe',
  2: '2·Sau xe',
  3: '3·Trên cao',
  4: '4·Góc chéo',
  5: '5·Tự do',
};

const HUD_ICONS: Record<IconKey, string> = {
  back: '<path d="M10 3.5L5.5 8 10 12.5M6 8h6.5"/>',
  play: '<path d="M5.5 3.8l7 4.2-7 4.2z" fill="currentColor" stroke="none"/>',
  coach: '<path d="M2 6.5L8 3.5l6 3-6 3-6-3z"/><path d="M4.5 8v3.2c0 1 1.6 1.8 3.5 1.8s3.5-.8 3.5-1.8V8"/>',
  wheel: '<circle cx="8" cy="8" r="5.5"/><circle cx="8" cy="8" r="1.4"/><path d="M2.8 7.5h3.8M9.4 7.5h3.8M8 9.4v4"/>',
  flag: '<path d="M4 2.5v11M4 3.5h8l-1.6 2.8L12 9H4"/>',
  reset: '<path d="M12.8 8a4.8 4.8 0 1 1-1.4-3.4"/><path d="M12.8 2.8v2.8H10"/>',
  hazard: '<path d="M8 2.4L14 13H2L8 2.4z"/><path d="M8 6.4v2.8M8 11.1h.01"/>',
  camera: '<path d="M2.4 5.2h2.2l1-1.5h4.8l1 1.5h2.2v7.4H2.4z"/><circle cx="8" cy="8.9" r="2.1"/>',
  mirror: '<rect x="2.2" y="4.2" width="11.6" height="7.6" rx="2"/><path d="M5.5 9.8l3.5-3.6M8.2 10l2.4-2.4"/>',
  sun: '<circle cx="8" cy="8" r="2.7"/><path d="M8 2v1.6M8 12.4V14M2 8h1.6M12.4 8H14M3.8 3.8l1.1 1.1M11.1 11.1l1.1 1.1M12.2 3.8l-1.1 1.1M4.9 11.1l-1.1 1.1"/>',
  cloud: '<path d="M4.6 12h7a2.6 2.6 0 0 0 .4-5.1A3.6 3.6 0 0 0 5 6.4 2.8 2.8 0 0 0 4.6 12z"/>',
  sunset: '<path d="M2 11.5h12M4.5 11.5a3.5 3.5 0 0 1 7 0M8 4v2M4 6.5l1.2 1.2M12 6.5l-1.2 1.2"/>',
  moon: '<path d="M12.4 9.8A4.8 4.8 0 0 1 6.2 3.6a5 5 0 1 0 6.2 6.2z"/>',
  track: '<path d="M4.5 13.5c0-4 2-5.5 3.5-11M11.5 13.5c0-4-2-5.5-3.5-11" stroke-dasharray="2.4 1.8"/>',
  map: '<path d="M2.2 4.2l3.8-1.4 4 1.4 3.8-1.4v9l-3.8 1.4-4-1.4-3.8 1.4zM6 2.8v9M10 4.2v9"/>',
  volOn: '<path d="M3 6.4h2.6L9 3.6v8.8L5.6 9.6H3z"/><path d="M11.2 5.6a3.5 3.5 0 0 1 0 4.8M12.8 4a5.6 5.6 0 0 1 0 8"/>',
  volOff: '<path d="M3 6.4h2.6L9 3.6v8.8L5.6 9.6H3z"/><path d="M11.2 6l3 4M14.2 6l-3 4"/>',
  gear: '<circle cx="8" cy="8" r="2.2"/><path d="M8 2.2v1.6M8 12.2v1.6M2.2 8h1.6M12.2 8h1.6M3.9 3.9l1.1 1.1M11 11l1.1 1.1M12.1 3.9L11 5M5 11l-1.1 1.1"/>',
  keys: '<rect x="2" y="4" width="12" height="8" rx="1.6"/><path d="M4.5 7h1.2M7.4 7h1.2M10.3 7h1.2M5.2 9.6h5.6"/>',
  chevUp: '<path d="M4.5 9.8L8 6.2l3.5 3.6"/>',
};

function renderIconSvg(key: IconKey): string {
  return `<svg class="hud-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${HUD_ICONS[key]}</svg>`;
}

function formatMMSS(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

/**
 * HUD chuẩn Euro Truck Simulator 2 (GĐ5):
 * - Dải gương chiếu hậu thời gian thực ở mép trên (Gương trái / Gương giữa / Gương phải + Cam bánh sau khi lùi).
 * - Góc trên trái gọn nhẹ: tên bài + đèn tín hiệu ngã tư + nút thoát 600 câu (không che tầm nhìn).
 * - Đáy giữa: thanh điều khiển gọn 2 tầng (4 chế độ, chọn bài, AT/MT, 5 góc máy + liếc nhanh, Gương, Thời tiết, Cài đặt).
 * - Góc dưới phải: Route Advisor ETS2 (điểm/giờ/tiến độ + 3 tab chuyển bằng Tab: Bản đồ GPS xoay theo xe / Nhiệm vụ / Lỗi).
 * - Không backdrop-filter trên WebGL, không chấm nhấp nháy trang trí, không viền màu quanh thẻ.
 */
export class Phase1Hud {
  private readonly layout: CourseLayout;
  private readonly stationLabelEl: HTMLSpanElement;
  private readonly tlNsEl: HTMLSpanElement;
  private readonly tlEwEl: HTMLSpanElement;
  private readonly stationSelectEl: HTMLSelectElement;
  private readonly topNoticeEl: HTMLDivElement;
  private readonly hazardBannerEl: HTMLDivElement;
  private readonly hazardDetailEl: HTMLDivElement;

  // Khung viền gương HUD (khớp từng pixel với WebGL RealTimeMirrorSystem!)
  private readonly mirrorShells: Record<MirrorSlotId, HTMLDivElement>;
  private readonly mirrorViewports: Record<MirrorSlotId, HTMLDivElement>;

  // Thanh điều khiển đáy giữa 1 hàng gọn gàng + 3 nhóm menu bật lên thông minh
  private readonly dockWrapEl: HTMLDivElement;
  private readonly modeMenuBtn: HTMLButtonElement;
  private readonly camMenuBtn: HTMLButtonElement;
  private readonly emergencyBtn: HTMLButtonElement;
  private readonly dockPopovers = new Map<string, HTMLDivElement>();
  private readonly dockTriggers = new Map<string, HTMLButtonElement>();
  private openPopoverId: string | null = null;
  private readonly quickLookWrapEl: HTMLDivElement;
  private readonly quickLookBtns = new Map<QuickLookDirection, HTMLButtonElement>();
  private readonly cockpitTooltipEl: HTMLDivElement;

  // Route Advisor ETS2 góc dưới phải
  private readonly advisorEl: HTMLDivElement;
  private readonly scoreValEl: HTMLSpanElement;
  private readonly timerValEl: HTMLSpanElement;
  private readonly progressValEl: HTMLSpanElement;
  private readonly tabBtns = new Map<AdvisorTab, HTMLButtonElement>();
  private readonly paneMapEl: HTMLDivElement;
  private readonly paneTasksEl: HTMLDivElement;
  private readonly paneFaultsEl: HTMLDivElement;
  private readonly tabTasksEl: HTMLDivElement;
  private readonly tabFaultsEl: HTMLDivElement;
  private readonly gpsCanvas: HTMLCanvasElement;
  private readonly gpsCtx: CanvasRenderingContext2D;
  private activeTab: AdvisorTab = 'map';

  private readonly speedValEl: HTMLSpanElement;
  private readonly speedLimitEl: HTMLSpanElement;
  private readonly gearValEl: HTMLSpanElement;
  private readonly rpmFillEl: HTMLDivElement;
  private readonly rpmTextEl: HTMLSpanElement;
  private readonly steerTextEl: HTMLSpanElement;
  private readonly slopeTextEl: HTMLSpanElement;
  private readonly barClutchEl: HTMLDivElement;
  private readonly barBrakeEl: HTMLDivElement;
  private readonly barGasEl: HTMLDivElement;
  private readonly clutchRowEl: HTMLDivElement;
  private readonly lampBlinkL: HTMLButtonElement;
  private readonly lampBlinkR: HTMLButtonElement;
  private readonly lampHazard: HTMLButtonElement;
  private readonly lampHandbrake: HTMLButtonElement;
  private readonly lampBelt: HTMLButtonElement;
  private readonly lampEngine: HTMLButtonElement;

  private readonly helpModal: HTMLDivElement;
  private readonly portraitLockOverlay: HTMLDivElement;
  private readonly mobileScoreEl: HTMLSpanElement;
  private readonly mobileTimerEl: HTMLSpanElement;
  private readonly mobileSpeedEl: HTMLSpanElement;
  private readonly mobileGearEl: HTMLSpanElement;

  private readonly mapBtn: HTMLButtonElement;
  private readonly modeBtns = new Map<AppMode, HTMLButtonElement>();
  private readonly trajBtn: HTMLButtonElement;
  private readonly mirrorQuickBtn: HTMLButtonElement;
  private readonly mirrorToggleBtn: HTMLButtonElement;
  private readonly weatherBtn: HTMLButtonElement;
  private readonly txBtnMT: HTMLButtonElement;
  private readonly txBtnAT: HTMLButtonElement;
  private readonly camBtns = new Map<CameraMode, HTMLButtonElement>();
  private readonly audioBtn: HTMLButtonElement;
  private readonly collapseBtn: HTMLButtonElement;

  // Thanh Xem mẫu (GĐ4)
  private readonly demoBarEl: HTMLDivElement;
  private readonly demoTextEl: HTMLDivElement;
  private readonly demoPauseBtn: HTMLButtonElement;
  private readonly demoSpeedBtns = new Map<DemoSpeedMultiplier, HTMLButtonElement>();
  private readonly demoLoopBtn: HTMLButtonElement;
  private readonly demoFullBtn: HTMLButtonElement;

  // Thẻ Tập có thầy + Vô lăng mờ gợi ý (GĐ4)
  private readonly coachCardEl: HTMLDivElement;
  private readonly coachStepBadgeEl: HTMLSpanElement;
  private readonly coachProgressEl: HTMLSpanElement;
  private readonly coachTitleEl: HTMLDivElement;
  private readonly coachTextEl: HTMLDivElement;
  private readonly coachNearEl: HTMLDivElement;
  private readonly coachHintBtns = new Map<CoachHintLevel, HTMLButtonElement>();
  private readonly coachDemoBtn: HTMLButtonElement;
  private readonly ghostNeedleEl: HTMLDivElement;
  private readonly actualNeedleEl: HTMLDivElement;
  private readonly ghostTextEl: HTMLSpanElement;

  private readonly actions: HudActions;
  private noticeTimer = 0;
  private lastFaultCount = -1;
  private lastTaskHash = '';
  private currentStationId: StationId;

  constructor(container: HTMLElement, layout: CourseLayout, actions: HudActions) {
    this.layout = layout;
    this.actions = actions;
    const stations = layout.stations;
    this.currentStationId = stations[0].id;

    const hud = document.createElement('div');
    hud.className = 'hud-root';

    // ===== 0. Lớp khung viền gương chiếu hậu thời gian thực (ETS2 Virtual Mirrors) =====
    const makeMirrorShell = (slot: MirrorSlotId, label: string, extraClass: string): { shell: HTMLDivElement; vp: HTMLDivElement } => {
      const shell = document.createElement('div');
      shell.className = `mirror-shell ${extraClass} hidden`;
      shell.innerHTML = `
        <div class="mirror-bar">
          <span>${label}</span>
          <button type="button" class="mirror-close" title="Ẩn ${label}">×</button>
        </div>
        <div class="mirror-viewport"></div>
      `;
      (shell.querySelector('.mirror-close') as HTMLButtonElement).addEventListener('click', (e) => {
        e.stopPropagation();
        actions.onToggleMirrorSlot(slot);
      });
      hud.appendChild(shell);
      return {
        shell,
        vp: shell.querySelector('.mirror-viewport') as HTMLDivElement,
      };
    };

    const mL = makeMirrorShell('left', 'Gương trái', 'mirror-pos-left');
    const mC = makeMirrorShell('center', 'Gương giữa', 'mirror-pos-center');
    const mR = makeMirrorShell('right', 'Gương phải', 'mirror-pos-right');
    const mRear = makeMirrorShell('rearWheel', 'Cam bánh sau (R)', 'mirror-pos-rear');
    this.mirrorShells = { left: mL.shell, center: mC.shell, right: mR.shell, rearWheel: mRear.shell };
    this.mirrorViewports = { left: mL.vp, center: mC.vp, right: mR.vp, rearWheel: mRear.vp };

    // ===== 1. Góc trên trái: Thanh thông tin bài + đèn ngã tư gọn nhẹ =====
    const topLeft = document.createElement('div');
    topLeft.className = 'hud-top-left';

    const titleRow = document.createElement('div');
    titleRow.className = 'hud-title-row';

    const backBtn = this.makeBtn('600 câu', actions.onExitToTheory, 'back');
    backBtn.classList.add('hud-btn-compact', 'hud-btn-back');

    const titleLine = document.createElement('div');
    titleLine.className = 'hud-title-bar';
    const firstSt = stations[0];
    titleLine.innerHTML = `<span class="hud-title">Hạng B</span><span class="hud-sep">·</span><span class="hud-sub">Bài ${firstSt.order}: ${firstSt.shortName}</span>`;
    this.stationLabelEl = titleLine.querySelector('.hud-sub') as HTMLSpanElement;

    const tlPill = document.createElement('div');
    tlPill.className = 'hud-tl-pill';
    tlPill.title = 'Đèn tín hiệu ngã tư Bài 5 (Bắc–Nam / Đông–Tây)';
    tlPill.innerHTML = `
      <span class="tl-label">Ngã tư</span>
      <span class="tl-axis tl-ns">B-N 18s</span>
      <span class="tl-axis tl-ew">Đ-T 21s</span>
    `;
    this.tlNsEl = tlPill.querySelector('.tl-ns') as HTMLSpanElement;
    this.tlEwEl = tlPill.querySelector('.tl-ew') as HTMLSpanElement;

    const mobileTele = document.createElement('div');
    mobileTele.className = 'hud-mobile-tele';
    mobileTele.innerHTML = `
      <span class="mtele-score score-ok">100đ</span>
      <span class="mtele-sep">·</span>
      <span class="mtele-time">00:00</span>
      <span class="mtele-sep">·</span>
      <span class="mtele-speed">0 km/h</span>
      <span class="mtele-gear">P</span>
    `;
    this.mobileScoreEl = mobileTele.querySelector('.mtele-score') as HTMLSpanElement;
    this.mobileTimerEl = mobileTele.querySelector('.mtele-time') as HTMLSpanElement;
    this.mobileSpeedEl = mobileTele.querySelector('.mtele-speed') as HTMLSpanElement;
    this.mobileGearEl = mobileTele.querySelector('.mtele-gear') as HTMLSpanElement;

    titleRow.append(backBtn, titleLine, mobileTele, tlPill);
    topLeft.appendChild(titleRow);

    // Thanh Xem mẫu (GĐ4)
    this.demoBarEl = document.createElement('div');
    this.demoBarEl.className = 'demo-bar hidden';
    this.demoTextEl = document.createElement('div');
    this.demoTextEl.className = 'demo-step-text';
    this.demoTextEl.textContent = 'Đang chạy mẫu...';

    const demoCtrlRow = document.createElement('div');
    demoCtrlRow.className = 'demo-ctrl-row';
    this.demoPauseBtn = this.makeBtn('Tạm dừng', actions.onDemoTogglePause);
    const speedSeg = document.createElement('div');
    speedSeg.className = 'hud-seg';
    for (const mult of [0.5, 1, 2] as const) {
      const sb = this.makeBtn(mult === 0.5 ? '0,5x' : `${mult}x`, () => actions.onDemoSetSpeed(mult));
      this.demoSpeedBtns.set(mult, sb);
      speedSeg.appendChild(sb);
    }
    this.demoLoopBtn = this.makeBtn('Lặp bài', actions.onDemoToggleLoop);
    this.demoFullBtn = this.makeBtn('Chạy cả 11 bài', actions.onDemoFullCourse);
    const takeOverBtn = this.makeBtn('Lái tiếp từ đây', actions.onDemoTakeOver);
    takeOverBtn.classList.add('btn-takeover');
    demoCtrlRow.append(this.demoPauseBtn, speedSeg, this.demoLoopBtn, this.demoFullBtn, takeOverBtn);
    this.demoBarEl.append(this.demoTextEl, demoCtrlRow);
    topLeft.appendChild(this.demoBarEl);

    // Thẻ Tập có thầy (GĐ4)
    this.coachCardEl = document.createElement('div');
    this.coachCardEl.className = 'coach-card hidden';
    this.coachCardEl.innerHTML = `
      <div class="coach-head">
        <span class="coach-badge">Bước 1/1</span>
        <span class="coach-prog">Đã tập: 0/11 bài</span>
      </div>
      <div class="coach-title"></div>
      <div class="coach-text"></div>
      <div class="coach-near hidden"></div>
      <div class="coach-ghost-wrap">
        <div class="coach-ghost-head">
          <span>Góc lái gợi ý</span>
          <span class="coach-ghost-val">Thẳng lái</span>
        </div>
        <div class="coach-ghost-bar">
          <div class="coach-ghost-center"></div>
          <div class="coach-needle-ghost" title="Góc lái gợi ý"></div>
          <div class="coach-needle-actual" title="Góc lái hiện tại"></div>
        </div>
      </div>
      <div class="coach-actions">
        <div class="hud-seg coach-hints"></div>
        <div class="coach-btns"></div>
      </div>
    `;
    this.coachStepBadgeEl = this.coachCardEl.querySelector('.coach-badge') as HTMLSpanElement;
    this.coachProgressEl = this.coachCardEl.querySelector('.coach-prog') as HTMLSpanElement;
    this.coachTitleEl = this.coachCardEl.querySelector('.coach-title') as HTMLDivElement;
    this.coachTextEl = this.coachCardEl.querySelector('.coach-text') as HTMLDivElement;
    this.coachNearEl = this.coachCardEl.querySelector('.coach-near') as HTMLDivElement;
    this.ghostNeedleEl = this.coachCardEl.querySelector('.coach-needle-ghost') as HTMLDivElement;
    this.actualNeedleEl = this.coachCardEl.querySelector('.coach-needle-actual') as HTMLDivElement;
    this.ghostTextEl = this.coachCardEl.querySelector('.coach-ghost-val') as HTMLSpanElement;

    const hintHost = this.coachCardEl.querySelector('.coach-hints') as HTMLDivElement;
    const hintDefs: [CoachHintLevel, string][] = [
      ['full', 'Đầy đủ'],
      ['medium', 'Vừa'],
      ['errors_only', 'Chỉ nhắc lỗi'],
    ];
    for (const [lvl, label] of hintDefs) {
      const hb = this.makeBtn(label, () => actions.onCoachSetHintLevel(lvl));
      this.coachHintBtns.set(lvl, hb);
      hintHost.appendChild(hb);
    }

    const coachBtnHost = this.coachCardEl.querySelector('.coach-btns') as HTMLDivElement;
    const retryStepBtn = this.makeBtn('Làm lại bước', actions.onCoachRetryStep);
    this.coachDemoBtn = this.makeBtn('Thầy làm mẫu', actions.onCoachToggleDemoStep);
    coachBtnHost.append(retryStepBtn, this.coachDemoBtn);
    topLeft.appendChild(this.coachCardEl);

    hud.appendChild(topLeft);

    // ===== 2. Giữa trên (dưới gương giữa): Cảnh báo tình huống nguy hiểm + Lời giám khảo =====
    const centerStack = document.createElement('div');
    centerStack.className = 'hud-center-stack';

    this.hazardBannerEl = document.createElement('div');
    this.hazardBannerEl.className = 'hazard-banner hidden';
    this.hazardBannerEl.innerHTML = `
      <div class="hz-title">TÌNH HUỐNG NGUY HIỂM!</div>
      <div class="hz-detail">Phanh dừng hẳn trong 3 giây · Bật đèn khẩn cấp (X) trong 5 giây</div>
    `;
    this.hazardDetailEl = this.hazardBannerEl.querySelector('.hz-detail') as HTMLDivElement;

    this.topNoticeEl = document.createElement('div');
    this.topNoticeEl.className = 'hud-notice hidden';

    centerStack.append(this.hazardBannerEl, this.topNoticeEl);
    hud.appendChild(centerStack);

    // ===== 3. Đáy giữa: Thanh chức năng 1 hàng gọn gàng chia theo nhóm thông minh =====
    this.cockpitTooltipEl = document.createElement('div');
    this.cockpitTooltipEl.className = 'cockpit-tooltip hidden';
    hud.appendChild(this.cockpitTooltipEl);

    this.dockWrapEl = document.createElement('div');
    this.dockWrapEl.className = 'hud-bottom-dock';

    const makeDiv = (): HTMLSpanElement => {
      const sp = document.createElement('span');
      sp.className = 'dock-divider';
      return sp;
    };

    const makeGroupPopover = (
      id: string,
      triggerLabel: string,
      triggerIcon: IconKey,
      align: 'left' | 'center' | 'right' = 'center',
    ): { wrap: HTMLDivElement; trigger: HTMLButtonElement; panel: HTMLDivElement } => {
      const wrap = document.createElement('div');
      wrap.className = 'dock-group-wrap';

      const trigger = document.createElement('button');
      trigger.type = 'button';
      trigger.className = 'hud-btn dock-trigger';
      trigger.innerHTML = `${renderIconSvg(triggerIcon)}<span class="dock-trig-label">${triggerLabel}</span>${renderIconSvg('chevUp')}`;
      trigger.addEventListener('click', (e) => {
        e.stopPropagation();
        this.togglePopover(id);
      });

      const panel = document.createElement('div');
      panel.className = `dock-popover dock-pop-${align} hidden`;
      panel.addEventListener('click', (e) => e.stopPropagation());

      this.dockPopovers.set(id, panel);
      this.dockTriggers.set(id, trigger);
      wrap.append(trigger, panel);
      return { wrap, trigger, panel };
    };

    const primaryBar = document.createElement('div');
    primaryBar.className = 'dock-primary-row';

    // Nhóm 1: Chế độ học / thi (Menu bật lên có mô tả rõ cho người mới)
    const modePop = makeGroupPopover('mode', 'Thi thử', 'flag', 'left');
    this.modeMenuBtn = modePop.trigger;
    modePop.panel.innerHTML = '<div class="dock-pop-title">Chọn chế độ luyện / thi</div>';
    const modeList = document.createElement('div');
    modeList.className = 'dock-mode-list';
    for (const m of ['demo', 'coach', 'practice', 'exam'] as AppMode[]) {
      const meta = MODE_META[m];
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'dock-mode-item';
      item.innerHTML = `
        <span class="dmi-ico">${renderIconSvg(meta.icon)}</span>
        <span class="dmi-body"><strong>${meta.label}</strong><small>${meta.desc}</small></span>
      `;
      item.addEventListener('click', () => {
        this.closePopovers();
        actions.onSelectMode(m);
      });
      this.modeBtns.set(m, item);
      modeList.appendChild(item);
    }
    modePop.panel.appendChild(modeList);

    // Nhóm 2: Chọn bài thi (+ mục chuyên biệt Bài Dừng khẩn cấp có còi hú!)
    this.stationSelectEl = document.createElement('select');
    this.stationSelectEl.className = 'hud-select dock-station-select';
    this.stationSelectEl.setAttribute('aria-label', 'Chọn bài tập');
    for (const st of stations) {
      const opt = document.createElement('option');
      opt.value = st.id;
      opt.textContent = `Bài ${st.order}: ${st.shortName}`;
      this.stationSelectEl.appendChild(opt);
    }
    const emOpt = document.createElement('option');
    emOpt.value = '__emergency_drill__';
    emOpt.textContent = '⚠ Tình huống: Dừng khẩn cấp (Còi hú)';
    this.stationSelectEl.appendChild(emOpt);
    this.stationSelectEl.addEventListener('change', () => {
      this.closePopovers();
      if (this.stationSelectEl.value === '__emergency_drill__') {
        actions.onStartEmergencyDrill();
      } else {
        actions.onSelectStation(this.stationSelectEl.value as StationId);
      }
      this.stationSelectEl.blur();
    });

    const resetBtn = this.makeBtn('Đặt lại', () => {
      this.closePopovers();
      actions.onResetStation();
    }, 'reset');
    resetBtn.title = 'Đặt lại xe về đầu bài hiện tại (Backspace)';

    // Nhóm 3: Nút Khẩn cấp nổi bật (kích hoạt bài dừng khẩn cấp có còi hú hoặc bật/tắt đèn ▲ khi đang hú!)
    this.emergencyBtn = this.makeBtn('Khẩn cấp', () => {
      this.closePopovers();
      actions.onEmergencyQuickButton();
    }, 'hazard');
    this.emergencyBtn.classList.add('hud-btn-emergency');
    this.emergencyBtn.title = 'Tập bài Dừng khẩn cấp có còi hú (hoặc bật/tắt đèn khẩn cấp phím X khi đang báo động)';

    // Nhóm 4: Góc nhìn & Gương chiếu hậu
    const camPop = makeGroupPopover('camera', '2·Sau xe', 'camera', 'center');
    this.camMenuBtn = camPop.trigger;
    const camSecTitle = document.createElement('div');
    camSecTitle.className = 'dock-pop-title';
    camSecTitle.textContent = 'Góc máy quan sát (phím 1–5)';
    const camGrid = document.createElement('div');
    camGrid.className = 'dock-pop-grid';
    for (const mode of [1, 2, 3, 4, 5] as CameraMode[]) {
      const b = this.makeBtn(CAM_LABELS[mode], () => {
        actions.onSelectCamera(mode);
        this.closePopovers();
      });
      this.camBtns.set(mode, b);
      camGrid.appendChild(b);
    }

    this.quickLookWrapEl = document.createElement('div');
    this.quickLookWrapEl.className = 'dock-pop-section hidden';
    const qlTitle = document.createElement('div');
    qlTitle.className = 'dock-pop-title';
    qlTitle.textContent = 'Liếc nhanh trong buồng lái (J / I / L / K)';
    const qlGrid = document.createElement('div');
    qlGrid.className = 'dock-pop-grid dock-pop-grid-4';
    const qlDefs: [QuickLookDirection, string, string][] = [
      ['left', '◄ Trái', 'Liếc gương trái (J)'],
      ['center', '● Thẳng', 'Nhìn thẳng (I)'],
      ['right', 'Phải ►', 'Liếc gương phải (L)'],
      ['rear', '↺ Sau', 'Ngoái nhìn sau (K)'],
    ];
    for (const [dir, label, tip] of qlDefs) {
      const b = this.makeBtn(label, () => actions.onQuickLook(dir));
      b.title = tip;
      this.quickLookBtns.set(dir, b);
      qlGrid.appendChild(b);
    }
    this.quickLookWrapEl.append(qlTitle, qlGrid);

    const mirTitle = document.createElement('div');
    mirTitle.className = 'dock-pop-title';
    mirTitle.textContent = 'Gương chiếu hậu';
    this.mirrorToggleBtn = this.makeBtn('Gương chiếu hậu (N)', actions.onToggleAllMirrors, 'mirror');
    this.mirrorToggleBtn.classList.add('dock-pop-fullbtn');

    camPop.panel.append(camSecTitle, camGrid, this.quickLookWrapEl, mirTitle, this.mirrorToggleBtn);

    // Nhóm 5: Tiện ích & Cài đặt (gom 3 mục rõ ràng cho người mới!)
    const toolsPop = makeGroupPopover('tools', 'Tiện ích', 'gear', 'right');

    const secCarTitle = document.createElement('div');
    secCarTitle.className = 'dock-pop-title';
    secCarTitle.textContent = 'Xe & Lái';
    const txGroup = document.createElement('div');
    txGroup.className = 'hud-seg dock-pop-seg';
    this.txBtnMT = this.makeBtn('Số sàn (MT)', () => actions.onSelectTransmission('MT'));
    this.txBtnAT = this.makeBtn('Tự động (AT)', () => actions.onSelectTransmission('AT'));
    txGroup.append(this.txBtnMT, this.txBtnAT);

    this.trajBtn = this.makeBtn('Vệt bánh xe', actions.onToggleTrajectory, 'track');
    this.trajBtn.classList.add('dock-pop-fullbtn');

    const secEnvTitle = document.createElement('div');
    secEnvTitle.className = 'dock-pop-title';
    secEnvTitle.textContent = 'Môi trường & Bản đồ';
    const envRow = document.createElement('div');
    envRow.className = 'dock-pop-grid dock-pop-grid-2';
    this.weatherBtn = this.makeBtn('Nắng', actions.onCycleWeather, 'sun');
    this.weatherBtn.title = 'Đổi thời tiết: Nắng / Âm u / Chiều tà / Đêm';
    this.mapBtn = this.makeBtn('Sơ đồ 2D (M)', () => {
      this.closePopovers();
      actions.onOpenMap();
    }, 'map');
    envRow.append(this.weatherBtn, this.mapBtn);

    const secSysTitle = document.createElement('div');
    secSysTitle.className = 'dock-pop-title';
    secSysTitle.textContent = 'Hệ thống';
    const sysRow = document.createElement('div');
    sysRow.className = 'dock-pop-grid dock-pop-grid-2';
    this.audioBtn = this.makeBtn('Loa: Bật', actions.onToggleAudio, 'volOn');
    const helpBtn = this.makeBtn('Phím tắt', () => {
      this.closePopovers();
      this.toggleHelp(true);
    }, 'keys');
    sysRow.append(this.audioBtn, helpBtn);

    const fullscreenBtn = this.makeBtn('Toàn màn ngang', () => {
      this.closePopovers();
      actions.onRequestLandscape();
    }, 'camera');
    fullscreenBtn.classList.add('dock-pop-fullbtn');

    const settingsBtn = this.makeBtn('Cài đặt nâng cao...', () => {
      this.closePopovers();
      actions.onOpenSettings();
    }, 'gear');
    settingsBtn.classList.add('dock-pop-fullbtn');

    toolsPop.panel.append(
      secCarTitle,
      txGroup,
      this.trajBtn,
      secEnvTitle,
      envRow,
      secSysTitle,
      sysRow,
      fullscreenBtn,
      settingsBtn,
    );

    this.mirrorQuickBtn = this.makeBtn(
      'Gương',
      () => {
        this.closePopovers();
        actions.onToggleAllMirrors();
      },
      'mirror',
    );
    this.mirrorQuickBtn.classList.add('hud-btn-mirror-quick');
    this.mirrorQuickBtn.title = 'Bật / tắt nhanh gương chiếu hậu (phím N)';

    primaryBar.append(
      modePop.wrap,
      makeDiv(),
      this.stationSelectEl,
      resetBtn,
      this.emergencyBtn,
      makeDiv(),
      this.mirrorQuickBtn,
      camPop.wrap,
      toolsPop.wrap,
    );
    this.dockWrapEl.appendChild(primaryBar);
    hud.appendChild(this.dockWrapEl);

    document.addEventListener('click', () => this.closePopovers());

    // ===== 4. Góc dưới phải: Route Advisor ETS2 (GPS Minimap + Đồng hồ + Tab Nhiệm vụ & Lỗi) =====
    const advisorWrap = document.createElement('div');
    advisorWrap.className = 'advisor-wrap';

    this.collapseBtn = document.createElement('button');
    this.collapseBtn.type = 'button';
    this.collapseBtn.className = 'advisor-toggle';
    this.collapseBtn.textContent = 'Thu gọn (H)';
    this.collapseBtn.addEventListener('click', actions.onToggleCollapse);
    advisorWrap.appendChild(this.collapseBtn);

    this.advisorEl = document.createElement('div');
    this.advisorEl.className = 'advisor-panel';
    const maxKmh = getClassSpeedLimitKmh('B');
    this.advisorEl.innerHTML = `
      <div class="adv-exam-bar">
        <span class="adv-score"><strong>100</strong> đ</span>
        <span class="adv-timer">00:00 / 18:00</span>
        <span class="adv-prog">0/11 bài</span>
      </div>

      <div class="adv-tabs">
        <button type="button" class="adv-tab active" data-tab="map">Bản đồ</button>
        <button type="button" class="adv-tab" data-tab="tasks">Nhiệm vụ</button>
        <button type="button" class="adv-tab" data-tab="faults">Lỗi (0)</button>
      </div>

      <div class="adv-pane" data-pane="map">
        <div class="adv-gps-wrap">
          <canvas class="adv-gps-canvas" width="248" height="118"></canvas>
        </div>

        <div class="adv-top">
          <div class="adv-speed-block">
            <span class="adv-speed-val">0</span>
            <span class="adv-speed-unit">km/h</span>
          </div>
          <div class="adv-meta-col">
            <div class="adv-limit" title="Tốc độ tối đa hạng B">${maxKmh}</div>
            <div class="adv-gear-box">
              <span class="adv-gear-val">N</span>
            </div>
          </div>
        </div>

        <div class="adv-rpm-wrap">
          <div class="adv-rpm-head">
            <span>Vòng tua</span>
            <span class="adv-rpm-text">800 v/p</span>
          </div>
          <div class="adv-rpm-track">
            <div class="adv-rpm-redline" title="Ngưỡng 4000 vòng/phút"></div>
            <div class="adv-rpm-fill"></div>
          </div>
        </div>

        <div class="adv-lamps">
          <button type="button" class="lamp" data-k="bl" title="Bật / tắt xi-nhan trái (phím Z)">← Trái</button>
          <button type="button" class="lamp" data-k="hz" title="Bật / tắt đèn cảnh báo nguy hiểm (phím X)">Khẩn</button>
          <button type="button" class="lamp" data-k="br" title="Bật / tắt xi-nhan phải (phím C)">Phải →</button>
          <button type="button" class="lamp" data-k="hb" title="Kéo / hạ phanh tay (phím Space)">Phanh tay</button>
          <button type="button" class="lamp" data-k="sb" title="Thắt / tháo dây an toàn (phím B)">Dây AT</button>
          <button type="button" class="lamp" data-k="en" title="Khởi động / tắt động cơ (phím F)">Máy nổ</button>
        </div>
      </div>

      <div class="adv-pane hidden" data-pane="tasks">
        <div class="adv-stats">
          <div class="adv-stat"><span>Vô lăng</span><strong class="adv-steer-text">0°</strong></div>
          <div class="adv-stat"><span>Độ dốc</span><strong class="adv-slope-text">0,0%</strong></div>
        </div>
        <div class="adv-pedals">
          <div class="adv-pedal-row adv-clutch-row">
            <span>Côn</span>
            <div class="adv-bar"><div class="adv-bar-fill fill-clutch"></div></div>
          </div>
          <div class="adv-pedal-row">
            <span>Phanh</span>
            <div class="adv-bar"><div class="adv-bar-fill fill-brake"></div></div>
          </div>
          <div class="adv-pedal-row">
            <span>Ga</span>
            <div class="adv-bar"><div class="adv-bar-fill fill-gas"></div></div>
          </div>
        </div>
        <div class="adv-task-list"></div>
      </div>

      <div class="adv-pane hidden" data-pane="faults">
        <div class="adv-fault-list"></div>
      </div>
    `;
    advisorWrap.appendChild(this.advisorEl);
    hud.appendChild(advisorWrap);

    this.scoreValEl = this.advisorEl.querySelector('.adv-score') as HTMLSpanElement;
    this.timerValEl = this.advisorEl.querySelector('.adv-timer') as HTMLSpanElement;
    this.progressValEl = this.advisorEl.querySelector('.adv-prog') as HTMLSpanElement;
    this.paneMapEl = this.advisorEl.querySelector('[data-pane="map"]') as HTMLDivElement;
    this.paneTasksEl = this.advisorEl.querySelector('[data-pane="tasks"]') as HTMLDivElement;
    this.paneFaultsEl = this.advisorEl.querySelector('[data-pane="faults"]') as HTMLDivElement;
    this.tabTasksEl = this.advisorEl.querySelector('.adv-task-list') as HTMLDivElement;
    this.tabFaultsEl = this.advisorEl.querySelector('.adv-fault-list') as HTMLDivElement;
    this.gpsCanvas = this.advisorEl.querySelector('.adv-gps-canvas') as HTMLCanvasElement;
    this.gpsCtx = this.gpsCanvas.getContext('2d')!;
    // Bấm vào khung bản đồ nhỏ -> mở sơ đồ lớn
    this.gpsCanvas.style.cursor = 'zoom-in';
    this.gpsCanvas.title = 'Bấm để mở bản đồ lớn';
    this.gpsCanvas.addEventListener('click', () => {
      this.closePopovers();
      actions.onOpenMap();
    });

    for (const tab of ['map', 'tasks', 'faults'] as const) {
      const btn = this.advisorEl.querySelector(`[data-tab="${tab}"]`) as HTMLButtonElement;
      this.tabBtns.set(tab, btn);
      btn.addEventListener('click', () => this.selectAdvisorTab(tab));
    }

    this.speedValEl = this.advisorEl.querySelector('.adv-speed-val') as HTMLSpanElement;
    this.speedLimitEl = this.advisorEl.querySelector('.adv-limit') as HTMLSpanElement;
    this.gearValEl = this.advisorEl.querySelector('.adv-gear-val') as HTMLSpanElement;
    this.rpmFillEl = this.advisorEl.querySelector('.adv-rpm-fill') as HTMLDivElement;
    this.rpmTextEl = this.advisorEl.querySelector('.adv-rpm-text') as HTMLSpanElement;
    this.steerTextEl = this.advisorEl.querySelector('.adv-steer-text') as HTMLSpanElement;
    this.slopeTextEl = this.advisorEl.querySelector('.adv-slope-text') as HTMLSpanElement;
    this.clutchRowEl = this.advisorEl.querySelector('.adv-clutch-row') as HTMLDivElement;
    this.barClutchEl = this.advisorEl.querySelector('.fill-clutch') as HTMLDivElement;
    this.barBrakeEl = this.advisorEl.querySelector('.fill-brake') as HTMLDivElement;
    this.barGasEl = this.advisorEl.querySelector('.fill-gas') as HTMLDivElement;
    this.lampBlinkL = this.advisorEl.querySelector('[data-k="bl"]') as HTMLButtonElement;
    this.lampHazard = this.advisorEl.querySelector('[data-k="hz"]') as HTMLButtonElement;
    this.lampBlinkR = this.advisorEl.querySelector('[data-k="br"]') as HTMLButtonElement;
    this.lampHandbrake = this.advisorEl.querySelector('[data-k="hb"]') as HTMLButtonElement;
    this.lampBelt = this.advisorEl.querySelector('[data-k="sb"]') as HTMLButtonElement;
    this.lampEngine = this.advisorEl.querySelector('[data-k="en"]') as HTMLButtonElement;

    // Nối sự kiện bấm trực tiếp cho 6 nút điều khiển trên cụm đồng hồ
    this.lampBlinkL.addEventListener('click', (e) => {
      e.stopPropagation();
      actions.onBlinker(-1);
      this.lampBlinkL.blur();
    });
    this.lampHazard.addEventListener('click', (e) => {
      e.stopPropagation();
      actions.onToggleHazard();
      this.lampHazard.blur();
    });
    this.lampBlinkR.addEventListener('click', (e) => {
      e.stopPropagation();
      actions.onBlinker(1);
      this.lampBlinkR.blur();
    });
    this.lampHandbrake.addEventListener('click', (e) => {
      e.stopPropagation();
      actions.onToggleHandbrake();
      this.lampHandbrake.blur();
    });
    this.lampBelt.addEventListener('click', (e) => {
      e.stopPropagation();
      actions.onToggleSeatbelt();
      this.lampBelt.blur();
    });
    this.lampEngine.addEventListener('click', (e) => {
      e.stopPropagation();
      actions.onToggleEngine();
      this.lampEngine.blur();
    });

    // ===== 5. Màn hình bắt buộc xoay ngang khi vào sa hình trên điện thoại dọc =====
    this.portraitLockOverlay = document.createElement('div');
    this.portraitLockOverlay.className = 'portrait-lock-overlay';
    this.portraitLockOverlay.setAttribute('role', 'dialog');
    this.portraitLockOverlay.setAttribute('aria-modal', 'true');
    this.portraitLockOverlay.setAttribute('aria-label', 'Yêu cầu xoay ngang màn hình');
    this.portraitLockOverlay.innerHTML = `
      <div class="portrait-lock-card">
        <div class="portrait-phone-wrap" aria-hidden="true">
          <svg class="portrait-phone-svg" viewBox="0 0 96 96" fill="none">
            <rect x="28" y="14" width="40" height="68" rx="9" stroke="#38bdf8" stroke-width="3.5" fill="rgba(15,23,42,0.92)"/>
            <rect x="33" y="22" width="30" height="48" rx="3" fill="rgba(56,189,248,0.16)"/>
            <circle cx="48" cy="76" r="2.6" fill="#94a3b8"/>
            <path d="M76 34a28 28 0 0 1 0 28" stroke="#facc15" stroke-width="3.2" stroke-linecap="round"/>
            <path d="M72 57l4 7 7-4" stroke="#facc15" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </div>
        <h2>Vui lòng xoay ngang điện thoại</h2>
        <p>Sa hình 3D tối ưu riêng cho màn hình ngang để bạn nhìn rõ gương chiếu hậu, vạch vàng canh bánh sau và thao tác vô lăng, ga, phanh chính xác.</p>
        <div class="portrait-lock-actions">
          <button type="button" class="hud-btn active portrait-rotate-btn">Xoay ngang &amp; Toàn màn hình</button>
          <button type="button" class="hud-btn portrait-back-btn">← Quay lại 600 câu</button>
        </div>
      </div>
    `;
    (this.portraitLockOverlay.querySelector('.portrait-rotate-btn') as HTMLButtonElement).addEventListener('click', () => {
      actions.onRequestLandscape();
    });
    (this.portraitLockOverlay.querySelector('.portrait-back-btn') as HTMLButtonElement).addEventListener('click', () => {
      actions.onExitToTheory();
    });
    hud.appendChild(this.portraitLockOverlay);

    // ===== 6. Hộp thoại phím tắt đầy đủ GĐ5 =====
    this.helpModal = document.createElement('div');
    this.helpModal.className = 'help-modal hidden';
    this.helpModal.innerHTML = `
      <div class="help-card">
        <div class="help-head">
          <h2>Phím điều khiển</h2>
          <button type="button" class="help-close">Đóng</button>
        </div>
        <div class="help-grid">
          <div><kbd>W</kbd> / <kbd>↑</kbd><span>Đạp ga</span></div>
          <div><kbd>S</kbd> / <kbd>↓</kbd><span>Đạp phanh chân</span></div>
          <div><kbd>A</kbd> <kbd>D</kbd> / <kbd>←</kbd> <kbd>→</kbd><span>Đánh lái trái / phải</span></div>
          <div><kbd>Shift</kbd> / <kbd>V</kbd><span>Đạp côn / Điểm bám côn</span></div>
          <div><kbd>E</kbd> / <kbd>Q</kbd> / <kbd>R</kbd><span>Lên số / Xuống số / Số lùi</span></div>
          <div><kbd>Space</kbd><span>Kéo / hạ phanh tay</span></div>
          <div><kbd>Z</kbd> / <kbd>C</kbd> / <kbd>X</kbd><span>Xi-nhan trái / phải / Khẩn cấp</span></div>
          <div><kbd>B</kbd> / <kbd>F</kbd> / <kbd>G</kbd><span>Dây AT / Nổ máy / Còi xe</span></div>
          <div><kbd>1</kbd>–<kbd>5</kbd><span>Đổi 5 góc nhìn (1: Ghế lái)</span></div>
          <div><kbd>J</kbd> <kbd>I</kbd> <kbd>L</kbd> <kbd>K</kbd><span>Liếc Trái / Thẳng / Phải / Sau</span></div>
          <div><kbd>N</kbd> / <kbd>Tab</kbd><span>Bật-tắt gương / Chuyển tab</span></div>
          <div><kbd>M</kbd> / <kbd>H</kbd> / <kbd>⌫</kbd><span>Sơ đồ / Ẩn HUD / Đặt lại bài</span></div>
        </div>
        <p class="help-note">Mẹo góc 1 (Ghế lái): kéo chuột để nhìn xung quanh 360°, nhấn <strong>J / L / K</strong> để liếc nhanh gương trái, gương phải và kính hậu. Khi vào số lùi <strong>R</strong>, Camera bánh sau tự mở giúp canh vạch ghép dọc/ghép ngang chính xác.</p>
      </div>
    `;
    (this.helpModal.querySelector('.help-close') as HTMLButtonElement).addEventListener('click', () =>
      this.toggleHelp(false),
    );
    this.helpModal.addEventListener('click', (e) => {
      if (e.target === this.helpModal) this.toggleHelp(false);
    });
    hud.appendChild(this.helpModal);

    container.appendChild(hud);
  }

  get isHelpOpen(): boolean {
    return !this.helpModal.classList.contains('hidden');
  }

  cycleAdvisorTab(): void {
    const order: AdvisorTab[] = ['map', 'tasks', 'faults'];
    const next = order[(order.indexOf(this.activeTab) + 1) % order.length];
    this.selectAdvisorTab(next);
  }

  private selectAdvisorTab(tab: AdvisorTab): void {
    this.activeTab = tab;
    for (const [k, btn] of this.tabBtns) {
      btn.classList.toggle('active', k === tab);
    }
    this.paneMapEl.classList.toggle('hidden', tab !== 'map');
    this.paneTasksEl.classList.toggle('hidden', tab !== 'tasks');
    this.paneFaultsEl.classList.toggle('hidden', tab !== 'faults');
  }

  showNotice(text: string, tone: 'info' | 'warn' | 'danger' | 'ok' = 'info', durationMs = 3400): void {
    this.topNoticeEl.textContent = text;
    this.topNoticeEl.className = `hud-notice tone-${tone}`;
    window.clearTimeout(this.noticeTimer);
    this.noticeTimer = window.setTimeout(() => {
      this.topNoticeEl.classList.add('hidden');
    }, durationMs);
  }

  showVoiceCaption(text: string, priority: VoicePriority): void {
    const tone: 'info' | 'warn' | 'danger' | 'ok' =
      priority === 'dinh_chi' || priority === 'nguy_hiem'
        ? 'danger'
        : priority === 'loi'
          ? 'warn'
          : 'info';
    this.showNotice(text, tone, priority === 'dinh_chi' ? 5200 : 3800);
  }

  toggleHelp(open?: boolean): void {
    const show = open ?? this.helpModal.classList.contains('hidden');
    this.helpModal.classList.toggle('hidden', !show);
  }

  private togglePopover(id: string): void {
    const next = this.openPopoverId === id ? null : id;
    this.openPopoverId = next;
    for (const [k, panel] of this.dockPopovers) {
      panel.classList.toggle('hidden', k !== next);
    }
    for (const [k, trig] of this.dockTriggers) {
      trig.classList.toggle('is-open', k === next);
    }
  }

  closePopovers(): void {
    if (!this.openPopoverId) return;
    this.openPopoverId = null;
    for (const panel of this.dockPopovers.values()) {
      panel.classList.add('hidden');
    }
    for (const trig of this.dockTriggers.values()) {
      trig.classList.remove('is-open');
    }
  }

  setCockpitTooltip(text: string | null): void {
    if (!text) {
      this.cockpitTooltipEl.classList.add('hidden');
      return;
    }
    this.cockpitTooltipEl.textContent = text;
    this.cockpitTooltipEl.classList.remove('hidden');
  }

  setCollapsed(collapsed: boolean, mobileCompact = false): void {
    this.closePopovers();
    this.advisorEl.classList.toggle('hidden', collapsed);
    // Trên mobile ngang luôn giữ thanh nút trên cùng, chỉ đóng mở bảng GPS/Lỗi để không đè lên bàn đạp ga/phanh
    this.dockWrapEl.classList.toggle('hidden', !mobileCompact && collapsed);
    this.collapseBtn.textContent = mobileCompact
      ? collapsed
        ? 'GPS / Lỗi'
        : 'Đóng GPS'
      : collapsed
        ? 'Hiện giao diện (H)'
        : 'Thu gọn (H)';
  }

  setCurrentStation(station: StationBlock): void {
    this.currentStationId = station.id;
    this.stationLabelEl.textContent = `Bài ${station.order}: ${station.shortName}`;
    if (this.stationSelectEl.value !== station.id) {
      this.stationSelectEl.value = station.id;
    }
  }

  setEmergencyDrillSelected(): void {
    this.stationLabelEl.textContent = 'Tình huống: Dừng khẩn cấp (Còi hú)';
    this.stationSelectEl.value = '__emergency_drill__';
  }

  updateTrafficLight(tl: IntersectionLightState): void {
    this.tlNsEl.textContent = `B-N ${tl.NS.remainingSec}s`;
    this.tlNsEl.className = `tl-axis tl-ns tl-${tl.NS.color}`;
    this.tlEwEl.textContent = `Đ-T ${tl.EW.remainingSec}s`;
    this.tlEwEl.className = `tl-axis tl-ew tl-${tl.EW.color}`;
  }

  /**
   * Đồng bộ ẩn/hiện các khung gương HUD và trả về tọa độ DOM để WebGL RealTimeMirrorSystem vẽ chính xác bên trong.
   */
  syncMirrorFrames(
    cameraMode: CameraMode,
    mirrors: MirrorConfig,
    showHudMirrorsInCockpit: boolean,
    inReverse: boolean,
  ): Partial<Record<MirrorSlotId, MirrorViewportRect>> {
    const allowStdHud = cameraMode !== 1 || showHudMirrorsInCockpit;
    const vis: Record<MirrorSlotId, boolean> = {
      left: allowStdHud && mirrors.left,
      center: allowStdHud && mirrors.center,
      right: allowStdHud && mirrors.right,
      rearWheel: mirrors.rearWheel && inReverse,
    };

    const rects: Partial<Record<MirrorSlotId, MirrorViewportRect>> = {};
    for (const slot of ['left', 'center', 'right', 'rearWheel'] as const) {
      const shell = this.mirrorShells[slot];
      const show = vis[slot];
      shell.classList.toggle('hidden', !show);
      if (show) {
        const b = this.mirrorViewports[slot].getBoundingClientRect();
        if (b.width > 4 && b.height > 4) {
          rects[slot] = { left: b.left, top: b.top, width: b.width, height: b.height };
        }
      }
    }
    return rects;
  }

  syncButtons(opts: {
    mode: AppMode;
    transmission: TransmissionType;
    cameraMode: CameraMode;
    quickLook: QuickLookDirection;
    weather: WeatherPreset;
    mirrorsAnyOn: boolean;
    showTrajectory: boolean;
    audioEnabled: boolean;
    mapOpen?: boolean;
    coachHintLevel: CoachHintLevel;
  }): void {
    for (const [m, b] of this.modeBtns) {
      b.classList.toggle('active', opts.mode === m);
    }
    const modeMeta = MODE_META[opts.mode];
    this.modeMenuBtn.innerHTML = `${renderIconSvg(modeMeta.icon)}<span class="dock-trig-label">${modeMeta.label}</span>${renderIconSvg('chevUp')}`;

    this.txBtnMT.classList.toggle('active', opts.transmission === 'MT');
    this.txBtnAT.classList.toggle('active', opts.transmission === 'AT');
    for (const [m, b] of this.camBtns) {
      b.classList.toggle('active', opts.cameraMode === m);
    }
    this.camMenuBtn.innerHTML = `${renderIconSvg('camera')}<span class="dock-trig-label">${CAM_LABELS[opts.cameraMode]}</span>${renderIconSvg('chevUp')}`;

    this.quickLookWrapEl.classList.toggle('hidden', opts.cameraMode !== 1);
    for (const [dir, b] of this.quickLookBtns) {
      b.classList.toggle('active', opts.quickLook === dir);
    }

    this.mirrorToggleBtn.classList.toggle('active', opts.mirrorsAnyOn);
    this.mirrorQuickBtn.classList.toggle('active', opts.mirrorsAnyOn);
    this.setBtnContent(this.mirrorQuickBtn, opts.mirrorsAnyOn ? 'Gương: Bật' : 'Gương: Tắt', 'mirror');
    this.setBtnContent(this.weatherBtn, WEATHER_LABELS[opts.weather], WEATHER_ICONS[opts.weather]);

    const isExam = opts.mode === 'exam';
    this.trajBtn.disabled = isExam;
    this.trajBtn.classList.toggle('active', !isExam && opts.showTrajectory);
    this.trajBtn.title = isExam
      ? 'Tự động ẩn vệt dự đoán quỹ đạo bánh khi đang Thi thử'
      : 'Bật/tắt vệt dự đoán quỹ đạo 4 bánh xe';

    this.audioBtn.classList.toggle('active', opts.audioEnabled);
    this.setBtnContent(this.audioBtn, opts.audioEnabled ? 'Loa: Bật' : 'Loa: Tắt', opts.audioEnabled ? 'volOn' : 'volOff');
    this.mapBtn.classList.toggle('active', Boolean(opts.mapOpen));
    this.clutchRowEl.classList.toggle('hidden', opts.transmission !== 'MT');

    this.demoBarEl.classList.toggle('hidden', opts.mode !== 'demo');
    this.coachCardEl.classList.toggle('hidden', opts.mode !== 'coach');
    for (const [lvl, b] of this.coachHintBtns) {
      b.classList.toggle('active', opts.coachHintLevel === lvl);
    }
  }

  updateDemoBar(snap: AutopilotSnapshot): void {
    this.demoTextEl.textContent = snap.stepText;
    this.demoPauseBtn.textContent = snap.paused ? 'Phát tiếp' : 'Tạm dừng';
    this.demoPauseBtn.classList.toggle('active', snap.paused);
    for (const [m, b] of this.demoSpeedBtns) {
      b.classList.toggle('active', snap.speedMultiplier === m);
    }
    this.demoLoopBtn.classList.toggle('active', snap.loopStation);
    this.demoFullBtn.classList.toggle('active', snap.fullCourse);
  }

  updateCoachCard(
    status: CoachStatus,
    completedCount: number,
    totalStations: number,
    recommendedSteerDeg: number,
    actualSteerDeg: number,
  ): void {
    this.coachStepBadgeEl.textContent = `Bước ${status.stepIndex}/${status.stepCount}`;
    this.coachProgressEl.textContent = `Đã tập: ${completedCount}/${totalStations} bài`;
    this.coachTitleEl.textContent = status.stepTitle;
    this.coachTextEl.textContent = status.instructionText;
    this.coachDemoBtn.textContent = status.demoingStep ? 'Dừng làm mẫu' : 'Thầy làm mẫu';
    this.coachDemoBtn.classList.toggle('active', status.demoingStep);

    if (status.nearLineCm !== null) {
      this.coachNearEl.classList.remove('hidden');
      this.coachNearEl.textContent = `Sắp đè vạch giới hạn (còn ${status.nearLineCm} cm)`;
    } else {
      this.coachNearEl.classList.add('hidden');
    }

    const showGhost = status.hintLevel !== 'errors_only';
    const ghostPct = 50 - Math.max(-540, Math.min(540, recommendedSteerDeg)) / 10.8;
    const actualPct = 50 - Math.max(-540, Math.min(540, actualSteerDeg)) / 10.8;
    this.ghostNeedleEl.style.left = `${ghostPct.toFixed(1)}%`;
    this.ghostNeedleEl.style.opacity = showGhost ? '1' : '0';
    this.actualNeedleEl.style.left = `${actualPct.toFixed(1)}%`;

    if (!showGhost) {
      this.ghostTextEl.textContent = 'Đang ẩn';
    } else {
      const rounded = Math.round(recommendedSteerDeg);
      this.ghostTextEl.textContent =
        Math.abs(rounded) < 12 ? 'Giữ thẳng lái' : rounded > 0 ? `Lái trái ${rounded}°` : `Lái phải ${Math.abs(rounded)}°`;
    }
  }

  updateExam(opts: {
    score: number;
    elapsedSec: number;
    maxTimeSec: number;
    completedStations: number;
    totalStations: number;
    phase: ExamPhase;
    tasks: StationTaskItem[];
    faults: readonly FaultRecord[];
    hazard: Readonly<HazardRuntimeState>;
  }): void {
    const scoreClass = opts.score < 80 ? 'score-low' : opts.score < 90 ? 'score-warn' : 'score-ok';
    this.scoreValEl.className = `adv-score ${scoreClass}`;
    this.scoreValEl.innerHTML = `<strong>${opts.score}</strong> đ`;
    this.mobileScoreEl.className = `mtele-score ${scoreClass}`;
    this.mobileScoreEl.textContent = `${opts.score}đ`;

    const overTime = opts.elapsedSec > opts.maxTimeSec;
    this.timerValEl.className = `adv-timer ${overTime ? 'over' : ''}`;
    this.timerValEl.textContent = `${formatMMSS(opts.elapsedSec)} / ${formatMMSS(opts.maxTimeSec)}`;
    this.mobileTimerEl.textContent = formatMMSS(opts.elapsedSec);
    this.mobileTimerEl.classList.toggle('over', overTime);
    this.progressValEl.textContent = `${opts.completedStations}/${opts.totalStations} bài`;

    if (opts.hazard.active) {
      this.hazardBannerEl.classList.remove('hidden');
      const rem = Math.max(0, opts.hazard.durationSec - opts.hazard.elapsedSec);
      const stopTxt = opts.hazard.stoppedInTime ? '✓ Đã phanh dừng' : 'Phanh dừng hẳn ≤ 3s';
      const lightTxt = opts.hazard.hazardOnInTime ? '✓ Đã bật đèn (X)' : 'Bật đèn khẩn (X) ≤ 5s';
      this.hazardDetailEl.textContent = `${stopTxt} · ${lightTxt} · Còn ${rem.toFixed(1)}s`;
      this.emergencyBtn.classList.add('is-alarm');
      this.setBtnContent(this.emergencyBtn, 'Đèn ▲ (X)', 'hazard');
    } else if (opts.hazard.triggered && !opts.hazard.completed) {
      this.hazardBannerEl.classList.remove('hidden');
      this.hazardDetailEl.textContent = 'Đã hết tình huống — hãy TẮT đèn khẩn cấp (X) trước khi đi tiếp!';
      this.emergencyBtn.classList.add('is-alarm');
      this.setBtnContent(this.emergencyBtn, 'Tắt ▲ (X)', 'hazard');
    } else {
      this.hazardBannerEl.classList.add('hidden');
      this.emergencyBtn.classList.remove('is-alarm');
      this.setBtnContent(this.emergencyBtn, 'Khẩn cấp', 'hazard');
    }

    const faultBtn = this.tabBtns.get('faults');
    if (faultBtn) {
      faultBtn.textContent = `Lỗi (${opts.faults.length})`;
    }
    if (opts.faults.length !== this.lastFaultCount) {
      this.lastFaultCount = opts.faults.length;
      this.tabFaultsEl.innerHTML = '';
      if (opts.faults.length === 0) {
        this.tabFaultsEl.innerHTML = '<div class="adv-empty">Chưa có lỗi nào.</div>';
      } else {
        for (let i = opts.faults.length - 1; i >= 0; i--) {
          const f = opts.faults[i];
          const item = document.createElement('button');
          item.type = 'button';
          item.className = `adv-fault-item ${f.disqualify ? 'is-dq' : ''}`;
          const pen = f.disqualify ? 'TRUẤT QUYỀN' : f.actualDeduct > 0 ? `−${f.actualDeduct}đ` : 'Nhắc';
          item.innerHTML = `
            <div class="afi-head"><span>${formatMMSS(f.elapsedSec)} · ${f.stationName}</span><b>${pen}</b></div>
            <div class="afi-name">${f.name}</div>
          `;
          item.addEventListener('click', () => this.actions.onFlyToFault(f));
          this.tabFaultsEl.appendChild(item);
        }
      }
    }

    const hash = opts.tasks.map((t) => `${t.label}:${t.done ? 1 : 0}:${t.warn ? 1 : 0}`).join('|');
    if (hash !== this.lastTaskHash) {
      this.lastTaskHash = hash;
      this.tabTasksEl.innerHTML = opts.tasks
        .map(
          (t) =>
            `<div class="adv-task-item ${t.done ? 'done' : t.warn ? 'warn' : ''}"><span>${t.done ? '✓' : '•'}</span><p>${t.label}</p></div>`,
        )
        .join('');
    }
  }

  /**
   * Vẽ bản đồ GPS xoay theo mũi xe (kiểu ETS2 Route Advisor) trên tab Bản đồ.
   */
  private drawGpsMinimap(state: VehicleState): void {
    const ctx = this.gpsCtx;
    const w = this.gpsCanvas.width;
    const h = this.gpsCanvas.height;

    ctx.fillStyle = '#0d1522';
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    // Đặt xe ở nửa dưới giữa bản đồ, xoay bản đồ theo hướng mũi xe hướng lên trên
    const cx = w * 0.5;
    const cy = h * 0.68;
    const scale = 2.65; // px per meter
    ctx.translate(cx, cy);
    // Hệ thế giới: +Z là hướng mũi khi yaw=0, +X là bên trái xe -> vẽ sao cho mũi xe hướng lên (-Y canvas), trái xe là -X canvas
    const sinY = Math.sin(state.yaw);
    const cosY = Math.cos(state.yaw);

    const toLocal = (wx: number, wz: number): [number, number] => {
      const dx = wx - state.x;
      const dz = wz - state.z;
      const fwd = dx * sinY + dz * cosY;
      const left = dx * cosY - dz * sinY;
      return [-left * scale, -fwd * scale];
    };

    // 1. Nền đường nhựa (nhánh phụ đa hạng + đường chính)
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#253244';
    for (const rs of this.layout.auxiliaryRoads) {
      if (rs.points.length < 2) continue;
      ctx.lineWidth = Math.max(3, rs.width * scale);
      ctx.beginPath();
      rs.points.forEach((p, idx) => {
        const [px, py] = toLocal(p.x, p.z);
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
    }

    ctx.strokeStyle = '#334155';
    for (const rs of this.layout.roadSurfaces) {
      if (rs.points.length < 2) continue;
      ctx.lineWidth = Math.max(4, rs.width * scale);
      ctx.beginPath();
      rs.points.forEach((p, idx) => {
        const [px, py] = toLocal(p.x, p.z);
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
    }

    // 1b. Đa giác bê tông (đường chữ S trên bố cục SVG) & đảo cỏ giúp nhận diện hình học sân trên GPS
    if (this.layout.concretePolygons && this.layout.concretePolygons.length > 0) {
      ctx.fillStyle = '#475569';
      for (const poly of this.layout.concretePolygons) {
        if (poly.outer.length < 3) continue;
        ctx.beginPath();
        poly.outer.forEach((p, idx) => {
          const [px, py] = toLocal(p.x, p.z);
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.closePath();
        ctx.fill();
      }
    }
    if (this.layout.layoutKind === 'svg') {
      for (const isl of this.layout.grassPolygons) {
        if (isl.outer.length < 3) continue;
        ctx.beginPath();
        isl.outer.forEach((p, idx) => {
          const [px, py] = toLocal(p.x, p.z);
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.closePath();
        ctx.fillStyle = 'rgba(30, 64, 38, 0.85)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(202, 154, 46, 0.7)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }

    // Vạch vàng canh dừng (Bài 2, Bài 3, Bài 8) trên GPS minimap
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2.4;
    for (const sg of this.layout.stopGuides) {
      const lx = Math.cos(sg.yaw) * sg.roadWidth * 0.48;
      const lz = -Math.sin(sg.yaw) * sg.roadWidth * 0.48;
      const [x0, y0] = toLocal(sg.center.x - lx, sg.center.z - lz);
      const [x1, y1] = toLocal(sg.center.x + lx, sg.center.z + lz);
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }

    // 2. Tuyến dẫn đường chuẩn xanh dương nổi bật
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    this.layout.referenceLoop.forEach((p, idx) => {
      const [px, py] = toLocal(p.x, p.z);
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();

    // 3. Điểm đánh dấu bài đang thực hiện
    const curSt = this.layout.stations.find((s) => s.id === this.currentStationId);
    if (curSt) {
      const [sx, sy] = toLocal(
        (curSt.bounds.minX + curSt.bounds.maxX) * 0.5,
        (curSt.bounds.minZ + curSt.bounds.maxZ) * 0.5,
      );
      ctx.fillStyle = 'rgba(250, 204, 21, 0.25)';
      ctx.beginPath();
      ctx.arc(sx, sy, 12, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. Mũi tên vị trí xe (xanh lá sáng, luôn hướng thẳng lên)
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.lineTo(6.5, 7);
    ctx.lineTo(0, 3.5);
    ctx.lineTo(-6.5, 7);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.restore();
  }

  update(state: VehicleState, elapsedSec: number): void {
    const kmh = Math.abs(state.speed) * 3.6;
    const kmhRound = Math.round(kmh);
    this.speedValEl.textContent = String(kmhRound);
    this.mobileSpeedEl.textContent = `${kmhRound} km/h`;
    const maxKmh = getClassSpeedLimitKmh(state.cls);
    const overSpd = kmh > maxKmh + 0.3;
    this.speedLimitEl.classList.toggle('over', overSpd);
    this.mobileSpeedEl.classList.toggle('over', overSpd);

    let gearText: string;
    if (state.transmission === 'AT') {
      gearText =
        state.autoSelector === 'D' && state.autoActiveGear > 0 ? `D${state.autoActiveGear}` : state.autoSelector;
    } else {
      gearText = state.manualGear === -1 ? 'R' : state.manualGear === 0 ? 'N' : String(state.manualGear);
    }
    this.gearValEl.textContent = gearText;
    this.mobileGearEl.textContent = gearText;

    const rpm = Math.round(state.rpm);
    const rpmPct = Math.min(100, (rpm / 6000) * 100);
    this.rpmFillEl.style.width = `${rpmPct.toFixed(1)}%`;
    this.rpmFillEl.classList.toggle('warn', rpm >= 3200 && rpm < 4000);
    this.rpmFillEl.classList.toggle('red', rpm >= 4000);
    this.rpmTextEl.textContent = `${rpm} v/p`;

    const deg = Math.round(state.steeringWheelDeg);
    const dir = deg > 2 ? ' Trái' : deg < -2 ? ' Phải' : '';
    this.steerTextEl.textContent = `${Math.abs(deg)}°${dir}`;

    const gradePct = state.slopeGrade * 100;
    this.slopeTextEl.textContent = `${gradePct >= 0 ? '+' : ''}${gradePct.toFixed(1).replace('.', ',')}%`;
    this.slopeTextEl.classList.toggle('warn-txt', state.rollingBack);

    this.barClutchEl.style.width = `${Math.round(state.clutch * 100)}%`;
    this.barBrakeEl.style.width = `${Math.round(state.brake * 100)}%`;
    this.barGasEl.style.width = `${Math.round(state.throttle * 100)}%`;

    const blinkOn = Math.floor(elapsedSec * 3.2) % 2 === 0;
    this.lampBlinkL.classList.toggle('on-amber', (state.blinker === -1 || state.hazard) && blinkOn);
    this.lampBlinkR.classList.toggle('on-amber', (state.blinker === 1 || state.hazard) && blinkOn);
    this.lampHazard.classList.toggle('on-red', state.hazard && blinkOn);
    this.lampHandbrake.classList.toggle('on-red', state.handbrake);
    this.lampBelt.classList.toggle('on-green', state.seatbelt);

    this.lampEngine.textContent = state.engineRunning ? 'Máy nổ' : state.stalled ? 'Chết máy' : 'Tắt máy';
    this.lampEngine.classList.toggle('on-green', state.engineRunning);
    this.lampEngine.classList.toggle('on-red', !state.engineRunning);

    if (this.activeTab === 'map' && !this.advisorEl.classList.contains('hidden')) {
      this.drawGpsMinimap(state);
    }
  }

  private setBtnContent(btn: HTMLButtonElement, text: string, icon?: IconKey): void {
    if (icon) {
      btn.innerHTML = `${renderIconSvg(icon)}<span>${text}</span>`;
    } else {
      btn.textContent = text;
    }
  }

  private makeBtn(text: string, onClick: () => void, icon?: IconKey): HTMLButtonElement {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'hud-btn';
    this.setBtnContent(b, text, icon);
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      onClick();
    });
    return b;
  }
}
