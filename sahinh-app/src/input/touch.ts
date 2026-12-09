import type { AutomaticGear, BlinkerState, TransmissionType, VehicleState } from '../core/types';

export interface TouchActionCallbacks {
  onShiftUp(): void;
  onShiftDown(): void;
  onAutoSelector(gear: AutomaticGear): void;
  onToggleHandbrake(): void;
  onToggleSeatbelt(): void;
  onToggleEngine(): void;
  onBlinker(dir: BlinkerState): void;
  onToggleHazard(): void;
}

export interface TouchSample {
  throttle: number;
  brake: number;
  clutch: number;
  steerAxis: number;
  steerTargetDeg: number | null;
  easyForward: boolean;
  easyBrakeReverse: boolean;
  wheelActive: boolean;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

/**
 * Giao diện điều khiển cảm ứng đa điểm (hỗ trợ điện thoại & máy tính bảng):
 * - Chế độ Chuẩn: vô lăng ảo xoay ±540° (hiện số vòng), nút xi-nhan/khẩn/dây,
 *   3 bàn đạp kéo dọc theo mức (Côn có vạch vùng điểm bám 35–60%, Phanh, Ga), cần số, phanh tay, nổ máy.
 * - Chế độ Dễ: 4 nút lớn (Trái, Phải, Tiến, Phanh/Lùi), tự động số.
 */
export class TouchControls {
  readonly root: HTMLDivElement;
  private readonly standardLayer: HTMLDivElement;
  private readonly easyLayer: HTMLDivElement;
  private readonly wheelEl: HTMLDivElement;
  private readonly wheelGraphic: SVGSVGElement;
  private readonly wheelTurnsEl: HTMLSpanElement;
  private readonly clutchCol: HTMLDivElement;
  private readonly clutchFill: HTMLDivElement;
  private readonly brakeFill: HTMLDivElement;
  private readonly gasFill: HTMLDivElement;
  private readonly mtGearBox: HTMLDivElement;
  private readonly atGearBox: HTMLDivElement;
  private readonly gearReadoutEl: HTMLSpanElement;
  private readonly handbrakeBtn: HTMLButtonElement;
  private readonly engineBtn: HTMLButtonElement;
  private readonly beltBtn: HTMLButtonElement;
  private readonly blinkLBtn: HTMLButtonElement;
  private readonly blinkRBtn: HTMLButtonElement;
  private readonly hazardBtn: HTMLButtonElement;
  private readonly easyBlinkLBtn: HTMLButtonElement;
  private readonly easyBlinkRBtn: HTMLButtonElement;
  private readonly easyHazardBtn: HTMLButtonElement;
  private readonly easyBeltBtn: HTMLButtonElement;
  private readonly easyHandbrakeBtn: HTMLButtonElement;
  private readonly atButtons = new Map<AutomaticGear, HTMLButtonElement>();

  private visible = false;
  private easyMode = false;
  private transmission: TransmissionType = 'MT';

  // Trạng thái đa điểm độc lập theo pointerId
  private wheelPointerId: number | null = null;
  private wheelPrevAngle = 0;
  private wheelDeg = 0;

  private clutchPointerId: number | null = null;
  private brakePointerId: number | null = null;
  private gasPointerId: number | null = null;

  private clutchVal = 0;
  private brakeVal = 0;
  private gasVal = 0;

  // Chế độ Dễ (4 nút)
  private easyLeft = false;
  private easyRight = false;
  private easyFwd = false;
  private easyRev = false;

  constructor(parent: HTMLElement, callbacks: TouchActionCallbacks) {
    this.root = document.createElement('div');
    this.root.className = 'touch-layer hidden';

    // ===== LỚP CHUẨN (vô lăng ảo + bàn đạp kéo theo mức) =====
    this.standardLayer = document.createElement('div');
    this.standardLayer.className = 'touch-standard';
    this.root.appendChild(this.standardLayer);

    // Cụm dưới trái: vô lăng + hàng nút đèn/dây an toàn
    const leftCluster = document.createElement('div');
    leftCluster.className = 'touch-cluster touch-left';
    this.standardLayer.appendChild(leftCluster);

    const signalRow = document.createElement('div');
    signalRow.className = 'touch-signal-row';
    this.blinkLBtn = this.makeBtn('←', 'Xi-nhan trái', () => callbacks.onBlinker(-1));
    this.hazardBtn = this.makeBtn('△', 'Đèn cảnh báo nguy hiểm', () => callbacks.onToggleHazard());
    this.blinkRBtn = this.makeBtn('→', 'Xi-nhan phải', () => callbacks.onBlinker(1));
    this.beltBtn = this.makeBtn('Dây', 'Dây an toàn', () => callbacks.onToggleSeatbelt());
    signalRow.append(this.blinkLBtn, this.hazardBtn, this.blinkRBtn, this.beltBtn);
    leftCluster.appendChild(signalRow);

    this.wheelEl = document.createElement('div');
    this.wheelEl.className = 'virtual-wheel';
    this.wheelEl.setAttribute('aria-label', 'Vô lăng ảo');
    this.wheelEl.innerHTML = `
      <svg class="wheel-svg" viewBox="0 0 120 120" aria-hidden="true">
        <circle cx="60" cy="60" r="48" fill="none" stroke="rgba(226,232,240,0.88)" stroke-width="11"/>
        <circle cx="60" cy="12" r="4.5" fill="#f59e0b"/>
        <path d="M18 60 H102 M60 60 V106" stroke="rgba(148,163,184,0.88)" stroke-width="9" stroke-linecap="round"/>
        <circle cx="60" cy="60" r="14" fill="#1e293b" stroke="rgba(226,232,240,0.6)" stroke-width="3"/>
      </svg>
      <span class="wheel-turns">0,0 vòng</span>
    `;
    this.wheelGraphic = this.wheelEl.querySelector('.wheel-svg') as SVGSVGElement;
    this.wheelTurnsEl = this.wheelEl.querySelector('.wheel-turns') as HTMLSpanElement;
    leftCluster.appendChild(this.wheelEl);

    // Cụm dưới phải: cần số + phanh tay/nổ máy + bàn đạp kéo theo mức
    const rightCluster = document.createElement('div');
    rightCluster.className = 'touch-cluster touch-right';
    this.standardLayer.appendChild(rightCluster);

    const utilityCol = document.createElement('div');
    utilityCol.className = 'touch-utility-col';

    // Cần số MT (+ / số / -)
    this.mtGearBox = document.createElement('div');
    this.mtGearBox.className = 'touch-gear-mt';
    const upBtn = this.makeBtn('+', 'Lên số', () => callbacks.onShiftUp());
    this.gearReadoutEl = document.createElement('span');
    this.gearReadoutEl.className = 'touch-gear-readout';
    this.gearReadoutEl.textContent = 'N';
    const downBtn = this.makeBtn('−', 'Xuống số', () => callbacks.onShiftDown());
    this.mtGearBox.append(upBtn, this.gearReadoutEl, downBtn);
    utilityCol.appendChild(this.mtGearBox);

    // Cần số AT (P R N D)
    this.atGearBox = document.createElement('div');
    this.atGearBox.className = 'touch-gear-at hidden';
    for (const g of ['P', 'R', 'N', 'D'] as AutomaticGear[]) {
      const b = this.makeBtn(g, `Số ${g}`, () => callbacks.onAutoSelector(g));
      this.atButtons.set(g, b);
      this.atGearBox.appendChild(b);
    }
    utilityCol.appendChild(this.atGearBox);

    const auxRow = document.createElement('div');
    auxRow.className = 'touch-aux-row';
    this.handbrakeBtn = this.makeBtn('P', 'Phanh tay', () => callbacks.onToggleHandbrake());
    this.engineBtn = this.makeBtn('Đề', 'Nổ / tắt máy', () => callbacks.onToggleEngine());
    auxRow.append(this.handbrakeBtn, this.engineBtn);
    utilityCol.appendChild(auxRow);

    rightCluster.appendChild(utilityCol);

    const pedalBank = document.createElement('div');
    pedalBank.className = 'pedal-bank';

    const clutchTrack = this.makePedalTrack('Côn', 'pedal-clutch', true);
    this.clutchCol = clutchTrack.col;
    this.clutchFill = clutchTrack.fill;

    const brakeTrack = this.makePedalTrack('Phanh', 'pedal-brake', false);
    this.brakeFill = brakeTrack.fill;

    const gasTrack = this.makePedalTrack('Ga', 'pedal-gas', false);
    this.gasFill = gasTrack.fill;

    pedalBank.append(clutchTrack.col, brakeTrack.col, gasTrack.col);
    rightCluster.appendChild(pedalBank);

    this.bindPedal(clutchTrack.track, (id) => (this.clutchPointerId = id), () => this.clutchPointerId, (v) => {
      this.clutchVal = v;
      this.clutchFill.style.height = `${Math.round(v * 100)}%`;
    });
    this.bindPedal(brakeTrack.track, (id) => (this.brakePointerId = id), () => this.brakePointerId, (v) => {
      this.brakeVal = v;
      this.brakeFill.style.height = `${Math.round(v * 100)}%`;
    });
    this.bindPedal(gasTrack.track, (id) => (this.gasPointerId = id), () => this.gasPointerId, (v) => {
      this.gasVal = v;
      this.gasFill.style.height = `${Math.round(v * 100)}%`;
    });

    this.bindWheel();

    // ===== LỚP CHẾ ĐỘ DỄ (4 nút lớn + hàng nút xi-nhan/khẩn/dây/phanh tay cho người mới trên mobile) =====
    this.easyLayer = document.createElement('div');
    this.easyLayer.className = 'touch-easy hidden';
    this.root.appendChild(this.easyLayer);

    const easyLeftWrap = document.createElement('div');
    easyLeftWrap.className = 'easy-col easy-left';

    const easySignalRow = document.createElement('div');
    easySignalRow.className = 'touch-signal-row easy-signal-row';
    this.easyBlinkLBtn = this.makeBtn('←', 'Xi-nhan trái', () => callbacks.onBlinker(-1));
    this.easyHazardBtn = this.makeBtn('▲', 'Đèn cảnh báo nguy hiểm', () => callbacks.onToggleHazard());
    this.easyBlinkRBtn = this.makeBtn('→', 'Xi-nhan phải', () => callbacks.onBlinker(1));
    this.easyBeltBtn = this.makeBtn('Dây', 'Dây an toàn', () => callbacks.onToggleSeatbelt());
    this.easyHandbrakeBtn = this.makeBtn('P', 'Phanh tay', () => callbacks.onToggleHandbrake());
    easySignalRow.append(
      this.easyBlinkLBtn,
      this.easyHazardBtn,
      this.easyBlinkRBtn,
      this.easyBeltBtn,
      this.easyHandbrakeBtn,
    );

    const easyLeftBox = document.createElement('div');
    easyLeftBox.className = 'easy-group';
    easyLeftBox.append(
      this.makeHoldBtn('◀ Trái', (on) => (this.easyLeft = on)),
      this.makeHoldBtn('Phải ▶', (on) => (this.easyRight = on)),
    );
    easyLeftWrap.append(easySignalRow, easyLeftBox);

    const easyRightBox = document.createElement('div');
    easyRightBox.className = 'easy-group easy-right';
    easyRightBox.append(
      this.makeHoldBtn('Phanh / Lùi', (on) => (this.easyRev = on), 'easy-brake'),
      this.makeHoldBtn('Tiến ▲', (on) => (this.easyFwd = on), 'easy-go'),
    );

    this.easyLayer.append(easyLeftWrap, easyRightBox);
    parent.appendChild(this.root);
  }

  setVisible(on: boolean): void {
    this.visible = on;
    this.root.classList.toggle('hidden', !on);
    if (!on) this.releaseAll();
  }

  setEasyMode(on: boolean): void {
    this.easyMode = on;
    this.standardLayer.classList.toggle('hidden', on);
    this.easyLayer.classList.toggle('hidden', !on);
    this.releaseAll();
  }

  setTransmission(tx: TransmissionType): void {
    this.transmission = tx;
    const isMT = tx === 'MT';
    this.clutchCol.classList.toggle('hidden', !isMT);
    this.mtGearBox.classList.toggle('hidden', !isMT);
    this.atGearBox.classList.toggle('hidden', isMT);
    if (!isMT) {
      this.clutchVal = 0;
      this.clutchFill.style.height = '0%';
    }
  }

  syncVisual(state: VehicleState): void {
    if (!this.visible) return;

    // Đồng bộ góc xoay vô lăng hiển thị với góc thật trong vật lý
    if (this.wheelPointerId === null) {
      this.wheelDeg = state.steeringWheelDeg;
    }
    this.wheelGraphic.style.transform = `rotate(${-state.steeringWheelDeg}deg)`;
    const turns = Math.abs(state.steeringWheelDeg) / 360;
    const dir = state.steeringWheelDeg > 5 ? 'T' : state.steeringWheelDeg < -5 ? 'P' : '';
    this.wheelTurnsEl.textContent = `${turns.toFixed(1).replace('.', ',')} vòng${dir ? ' ' + dir : ''}`;

    if (this.transmission === 'MT') {
      this.gearReadoutEl.textContent =
        state.manualGear === -1 ? 'R' : state.manualGear === 0 ? 'N' : String(state.manualGear);
    } else {
      for (const [g, btn] of this.atButtons) {
        btn.classList.toggle('active', state.autoSelector === g);
      }
    }

    this.handbrakeBtn.classList.toggle('active-warn', state.handbrake);
    this.engineBtn.classList.toggle('active-ok', state.engineRunning);
    this.engineBtn.classList.toggle('active-danger', !state.engineRunning);
    this.beltBtn.classList.toggle('active-ok', state.seatbelt);
    this.blinkLBtn.classList.toggle('active-warn', state.blinker === -1);
    this.blinkRBtn.classList.toggle('active-warn', state.blinker === 1);
    this.hazardBtn.classList.toggle('active-danger', state.hazard);

    this.easyHandbrakeBtn.classList.toggle('active-warn', state.handbrake);
    this.easyBeltBtn.classList.toggle('active-ok', state.seatbelt);
    this.easyBlinkLBtn.classList.toggle('active-warn', state.blinker === -1);
    this.easyBlinkRBtn.classList.toggle('active-warn', state.blinker === 1);
    this.easyHazardBtn.classList.toggle('active-danger', state.hazard);
  }

  sample(): TouchSample {
    if (!this.visible) {
      return {
        throttle: 0,
        brake: 0,
        clutch: 0,
        steerAxis: 0,
        steerTargetDeg: null,
        easyForward: false,
        easyBrakeReverse: false,
        wheelActive: false,
      };
    }

    if (this.easyMode) {
      return {
        throttle: 0,
        brake: 0,
        clutch: 0,
        steerAxis: (this.easyLeft ? 1 : 0) - (this.easyRight ? 1 : 0),
        steerTargetDeg: null,
        easyForward: this.easyFwd,
        easyBrakeReverse: this.easyRev,
        wheelActive: false,
      };
    }

    return {
      throttle: this.gasVal,
      brake: this.brakeVal,
      clutch: this.transmission === 'MT' ? this.clutchVal : 0,
      steerAxis: 0,
      steerTargetDeg: this.wheelPointerId !== null ? this.wheelDeg : null,
      easyForward: false,
      easyBrakeReverse: false,
      wheelActive: this.wheelPointerId !== null,
    };
  }

  private releaseAll(): void {
    this.wheelPointerId = null;
    this.clutchPointerId = null;
    this.brakePointerId = null;
    this.gasPointerId = null;
    this.clutchVal = 0;
    this.brakeVal = 0;
    this.gasVal = 0;
    this.easyLeft = false;
    this.easyRight = false;
    this.easyFwd = false;
    this.easyRev = false;
    this.clutchFill.style.height = '0%';
    this.brakeFill.style.height = '0%';
    this.gasFill.style.height = '0%';
  }

  private makeBtn(label: string, title: string, onClick: () => void): HTMLButtonElement {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'touch-btn';
    b.textContent = label;
    b.title = title;
    b.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
    });
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      onClick();
    });
    return b;
  }

  private makeHoldBtn(
    label: string,
    onChange: (pressed: boolean) => void,
    extraClass = '',
  ): HTMLButtonElement {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `easy-btn ${extraClass}`.trim();
    b.textContent = label;
    let activeId: number | null = null;

    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      activeId = e.pointerId;
      b.setPointerCapture(e.pointerId);
      b.classList.add('pressed');
      onChange(true);
    });
    const end = (e: PointerEvent): void => {
      if (e.pointerId !== activeId) return;
      activeId = null;
      b.classList.remove('pressed');
      onChange(false);
    };
    b.addEventListener('pointerup', end);
    b.addEventListener('pointercancel', end);
    return b;
  }

  private makePedalTrack(
    label: string,
    extraClass: string,
    showBiteMark: boolean,
  ): { col: HTMLDivElement; track: HTMLDivElement; fill: HTMLDivElement } {
    const col = document.createElement('div');
    col.className = `pedal-col ${extraClass}`;

    const track = document.createElement('div');
    track.className = 'pedal-track';
    const fill = document.createElement('div');
    fill.className = 'pedal-fill';
    const grip = document.createElement('div');
    grip.className = 'pedal-grip';
    track.append(fill, grip);

    if (showBiteMark) {
      // Vùng bám côn: hành trình nhả 35–60% tương ứng mức đạp côn 40–65%
      const bite = document.createElement('div');
      bite.className = 'pedal-bite-zone';
      bite.title = 'Điểm bám côn (35–60% nhả)';
      track.appendChild(bite);
    }

    const lbl = document.createElement('span');
    lbl.className = 'pedal-label';
    lbl.textContent = label;

    col.append(track, lbl);
    return { col, track, fill };
  }

  private bindPedal(
    track: HTMLDivElement,
    setId: (id: number | null) => void,
    getId: () => number | null,
    setValue: (v: number) => void,
  ): void {
    const updateFromClientY = (clientY: number): void => {
      const rect = track.getBoundingClientRect();
      // Kéo từ dưới lên trên -> tăng 0..100% (chạm giữa hoặc kéo lên rất trực quan)
      const ratio = 1 - (clientY - rect.top) / Math.max(1, rect.height);
      setValue(clamp(ratio, 0, 1));
    };

    track.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      setId(e.pointerId);
      track.setPointerCapture(e.pointerId);
      updateFromClientY(e.clientY);
    });
    track.addEventListener('pointermove', (e) => {
      if (e.pointerId !== getId()) return;
      updateFromClientY(e.clientY);
    });
    const end = (e: PointerEvent): void => {
      if (e.pointerId !== getId()) return;
      setId(null);
      setValue(0);
    };
    track.addEventListener('pointerup', end);
    track.addEventListener('pointercancel', end);
  }

  private bindWheel(): void {
    const getAngle = (clientX: number, clientY: number): number => {
      const r = this.wheelEl.getBoundingClientRect();
      const cx = r.left + r.width * 0.5;
      const cy = r.top + r.height * 0.5;
      return Math.atan2(clientY - cy, clientX - cx);
    };

    this.wheelEl.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.wheelPointerId = e.pointerId;
      this.wheelEl.setPointerCapture(e.pointerId);
      this.wheelPrevAngle = getAngle(e.clientX, e.clientY);
    });

    this.wheelEl.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.wheelPointerId) return;
      const ang = getAngle(e.clientX, e.clientY);
      let diff = ang - this.wheelPrevAngle;
      if (diff > Math.PI) diff -= Math.PI * 2;
      if (diff < -Math.PI) diff += Math.PI * 2;
      this.wheelPrevAngle = ang;
      // Quay ngược chiều kim đồng hồ (diff < 0 trên màn hình Y xuống) = quay trái (+deg)
      this.wheelDeg = clamp(this.wheelDeg - (diff * 180) / Math.PI, -540, 540);
    });

    const end = (e: PointerEvent): void => {
      if (e.pointerId !== this.wheelPointerId) return;
      this.wheelPointerId = null;
    };
    this.wheelEl.addEventListener('pointerup', end);
    this.wheelEl.addEventListener('pointercancel', end);
  }
}
