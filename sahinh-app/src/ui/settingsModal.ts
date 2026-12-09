import type { GraphicsQuality, MirrorConfig, WeatherPreset } from '../core/types';
import type { CourseLayoutKind } from '../course/types';
import type { SahinhSettings } from '../core/storage';
import type { PracticeSettings } from '../rules/examEngine';
import type { RenderStats } from '../view/renderer';

export interface SettingsModalCallbacks {
  onChangeCourseLayout(layout: CourseLayoutKind): void;
  onChangeGraphicsQuality(q: GraphicsQuality): void;
  onChangeWeather(w: WeatherPreset): void;
  onChangeMirrors(patch: Partial<MirrorConfig>): void;
  onChangeHudMirrorsInCockpit(show: boolean): void;
  onChangeAudio(patch: {
    audioEnabled?: boolean;
    voiceVolume?: number;
    engineVolume?: number;
    sfxVolume?: number;
    voiceRate?: number;
  }): void;
  onChangeControls(patch: {
    steerSensitivity?: number;
    autoCenterSteer?: boolean;
    autoCreep?: boolean;
    easyMode?: boolean;
    showTouchOnDesktop?: boolean;
  }): void;
  onChangePractice(patch: Partial<PracticeSettings>): void;
  onTriggerPracticeHazard(): void;
  onOpenCurrentResult(): void;
}

/**
 * Hộp thoại Cài đặt toàn diện (GĐ5 — mục 13):
 * Đồ họa (Thấp/Vừa/Cao/Tự động), Thời tiết (Nắng/Âm u/Chiều tà/Đêm),
 * Gương chiếu hậu (Trái/Giữa/Phải/Cam bánh sau), Âm thanh tách 3 kênh + tốc độ giọng,
 * Điều khiển & Luyện tập.
 */
export class SettingsModal {
  private readonly backdrop: HTMLDivElement;
  private readonly layoutBtns = new Map<CourseLayoutKind, HTMLButtonElement>();
  private readonly qualityBtns = new Map<GraphicsQuality, HTMLButtonElement>();
  private readonly weatherBtns = new Map<WeatherPreset, HTMLButtonElement>();
  private readonly perfNoteEl: HTMLDivElement;

  private readonly cbMirrorL: HTMLInputElement;
  private readonly cbMirrorC: HTMLInputElement;
  private readonly cbMirrorR: HTMLInputElement;
  private readonly cbMirrorRear: HTMLInputElement;
  private readonly cbHudMirrorsCockpit: HTMLInputElement;

  private readonly cbAudioOn: HTMLInputElement;
  private readonly slVoiceVol: HTMLInputElement;
  private readonly slEngineVol: HTMLInputElement;
  private readonly slSfxVol: HTMLInputElement;
  private readonly slVoiceRate: HTMLInputElement;
  private readonly valVoiceVol: HTMLSpanElement;
  private readonly valEngineVol: HTMLSpanElement;
  private readonly valSfxVol: HTMLSpanElement;
  private readonly valVoiceRate: HTMLSpanElement;

  private readonly slSteerSens: HTMLInputElement;
  private readonly valSteerSens: HTMLSpanElement;
  private readonly cbAutoCenter: HTMLInputElement;
  private readonly cbAutoCreep: HTMLInputElement;
  private readonly cbEasyMode: HTMLInputElement;
  private readonly cbTouchDesktop: HTMLInputElement;

  private readonly cbNoDeduct: HTMLInputElement;
  private readonly cbNoDisqualify: HTMLInputElement;
  private readonly cbDisableHazard: HTMLInputElement;
  private readonly cbDisableTime: HTMLInputElement;
  private readonly selStopTol: HTMLSelectElement;
  private readonly btnManualHazard: HTMLButtonElement;

  constructor(container: HTMLElement, callbacks: SettingsModalCallbacks) {
    this.backdrop = document.createElement('div');
    this.backdrop.className = 'help-modal hidden';
    this.backdrop.innerHTML = `
      <div class="help-card settings-card-wide">
        <div class="help-head">
          <h2>Cài đặt mô phỏng &amp; sát hạch</h2>
          <button type="button" class="help-close" data-s="close">Đóng</button>
        </div>

        <div class="settings-grid">
          <section class="set-section">
            <h3>Bố cục sân &amp; Đồ họa</h3>
            <div class="set-field">
              <span>Bố cục sa hình</span>
              <div class="hud-seg set-seg" data-s="layoutSeg"></div>
            </div>
            <div class="set-field">
              <span>Chất lượng hình ảnh</span>
              <div class="hud-seg set-seg" data-s="qualitySeg"></div>
            </div>
            <div class="set-field">
              <span>Thời tiết &amp; Ánh sáng</span>
              <div class="hud-seg set-seg" data-s="weatherSeg"></div>
            </div>
            <div class="set-perf-note" data-s="perfNote">Đang đo hiệu năng...</div>

            <h3 class="set-subhead">Gương chiếu hậu thời gian thực</h3>
            <div class="set-checks-2col">
              <label class="set-check"><input type="checkbox" data-s="mirL" /><span>Gương trái</span></label>
              <label class="set-check"><input type="checkbox" data-s="mirC" /><span>Gương giữa</span></label>
              <label class="set-check"><input type="checkbox" data-s="mirR" /><span>Gương phải</span></label>
              <label class="set-check"><input type="checkbox" data-s="mirRear" /><span>Cam bánh sau khi lùi (R)</span></label>
            </div>
            <label class="set-check"><input type="checkbox" data-s="hudMirCockpit" /><span>Hiện thêm gương HUD khi ở góc Ghế lái (1)</span></label>
          </section>

          <section class="set-section">
            <h3>Âm thanh &amp; Giọng giám khảo</h3>
            <label class="set-check"><input type="checkbox" data-s="audioOn" /><span>Bật âm thanh tổng</span></label>
            <div class="set-slider-row">
              <span>Giọng giám khảo</span>
              <input type="range" min="0" max="100" step="5" data-s="voiceVol" />
              <strong data-s="voiceVolVal">90%</strong>
            </div>
            <div class="set-slider-row">
              <span>Động cơ &amp; lốp</span>
              <input type="range" min="0" max="100" step="5" data-s="engineVol" />
              <strong data-s="engineVolVal">72%</strong>
            </div>
            <div class="set-slider-row">
              <span>Hiệu ứng &amp; còi</span>
              <input type="range" min="0" max="100" step="5" data-s="sfxVol" />
              <strong data-s="sfxVolVal">82%</strong>
            </div>
            <div class="set-slider-row">
              <span>Tốc độ đọc</span>
              <input type="range" min="85" max="130" step="5" data-s="voiceRate" />
              <strong data-s="voiceRateVal">1.04x</strong>
            </div>

            <h3 class="set-subhead">Điều khiển</h3>
            <div class="set-slider-row">
              <span>Độ nhạy vô lăng</span>
              <input type="range" min="60" max="150" step="5" data-s="steerSens" />
              <strong data-s="steerSensVal">1.00x</strong>
            </div>
            <div class="set-checks-2col">
              <label class="set-check"><input type="checkbox" data-s="autoCenter" /><span>Tự trả lái về thẳng</span></label>
              <label class="set-check"><input type="checkbox" data-s="autoCreep" /><span>Xe tự bò khi nhả ga</span></label>
              <label class="set-check"><input type="checkbox" data-s="easyMode" /><span>Chế độ Dễ (4 nút)</span></label>
              <label class="set-check"><input type="checkbox" data-s="touchDesktop" /><span>Nút cảm ứng máy tính</span></label>
            </div>
          </section>
        </div>

        <section class="set-section set-practice-box">
          <h3>Tùy chọn Luyện tập &amp; Chấm điểm</h3>
          <div class="set-checks-2col">
            <label class="set-check"><input type="checkbox" data-s="noDeduct" /><span>Không trừ điểm (chỉ nhắc lỗi)</span></label>
            <label class="set-check"><input type="checkbox" data-s="noDisqualify" /><span>Không truất quyền</span></label>
            <label class="set-check"><input type="checkbox" data-s="disableHazard" /><span>Tắt tình huống nguy hiểm</span></label>
            <label class="set-check"><input type="checkbox" data-s="disableTimeLimit" /><span>Tắt giới hạn thời gian</span></label>
          </div>
          <div class="set-select-row">
            <span>Dung sai dừng trước vạch ngã tư</span>
            <select class="hud-select" data-s="stopTol">
              <option value="0.5">0,5 m (chuẩn nghiêm)</option>
              <option value="1">1,0 m (nới rộng)</option>
            </select>
          </div>
        </section>

        <div class="settings-actions">
          <button type="button" class="hud-btn" data-s="testHazard">Thử tình huống nguy hiểm ngay</button>
          <button type="button" class="hud-btn active" data-s="showResult">Xem bảng kết quả lượt này</button>
        </div>
      </div>
    `;

    const q = <T extends HTMLElement>(key: string): T =>
      this.backdrop.querySelector(`[data-s="${key}"]`) as T;

    const layoutSeg = q<HTMLDivElement>('layoutSeg');
    const layoutDefs: [CourseLayoutKind, string][] = [
      ['qcvn', 'Chuẩn QCVN'],
      ['svg', 'Sơ đồ SVG'],
    ];
    for (const [val, label] of layoutDefs) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'hud-btn';
      btn.textContent = label;
      btn.addEventListener('click', () => callbacks.onChangeCourseLayout(val));
      this.layoutBtns.set(val, btn);
      layoutSeg.appendChild(btn);
    }

    const qualitySeg = q<HTMLDivElement>('qualitySeg');
    const qualityDefs: [GraphicsQuality, string][] = [
      ['low', 'Thấp'],
      ['medium', 'Vừa'],
      ['high', 'Cao'],
      ['auto', 'Tự động'],
    ];
    for (const [val, label] of qualityDefs) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'hud-btn';
      btn.textContent = label;
      btn.addEventListener('click', () => callbacks.onChangeGraphicsQuality(val));
      this.qualityBtns.set(val, btn);
      qualitySeg.appendChild(btn);
    }

    const weatherSeg = q<HTMLDivElement>('weatherSeg');
    const weatherDefs: [WeatherPreset, string][] = [
      ['sunny', 'Nắng'],
      ['overcast', 'Âm u'],
      ['sunset', 'Chiều tà'],
      ['night', 'Đêm'],
    ];
    for (const [val, label] of weatherDefs) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'hud-btn';
      btn.textContent = label;
      btn.addEventListener('click', () => callbacks.onChangeWeather(val));
      this.weatherBtns.set(val, btn);
      weatherSeg.appendChild(btn);
    }

    this.perfNoteEl = q<HTMLDivElement>('perfNote');
    this.cbMirrorL = q<HTMLInputElement>('mirL');
    this.cbMirrorC = q<HTMLInputElement>('mirC');
    this.cbMirrorR = q<HTMLInputElement>('mirR');
    this.cbMirrorRear = q<HTMLInputElement>('mirRear');
    this.cbHudMirrorsCockpit = q<HTMLInputElement>('hudMirCockpit');

    this.cbAudioOn = q<HTMLInputElement>('audioOn');
    this.slVoiceVol = q<HTMLInputElement>('voiceVol');
    this.slEngineVol = q<HTMLInputElement>('engineVol');
    this.slSfxVol = q<HTMLInputElement>('sfxVol');
    this.slVoiceRate = q<HTMLInputElement>('voiceRate');
    this.valVoiceVol = q<HTMLSpanElement>('voiceVolVal');
    this.valEngineVol = q<HTMLSpanElement>('engineVolVal');
    this.valSfxVol = q<HTMLSpanElement>('sfxVolVal');
    this.valVoiceRate = q<HTMLSpanElement>('voiceRateVal');

    this.slSteerSens = q<HTMLInputElement>('steerSens');
    this.valSteerSens = q<HTMLSpanElement>('steerSensVal');
    this.cbAutoCenter = q<HTMLInputElement>('autoCenter');
    this.cbAutoCreep = q<HTMLInputElement>('autoCreep');
    this.cbEasyMode = q<HTMLInputElement>('easyMode');
    this.cbTouchDesktop = q<HTMLInputElement>('touchDesktop');

    this.cbNoDeduct = q<HTMLInputElement>('noDeduct');
    this.cbNoDisqualify = q<HTMLInputElement>('noDisqualify');
    this.cbDisableHazard = q<HTMLInputElement>('disableHazard');
    this.cbDisableTime = q<HTMLInputElement>('disableTimeLimit');
    this.selStopTol = q<HTMLSelectElement>('stopTol');
    this.btnManualHazard = q<HTMLButtonElement>('testHazard');

    this.cbMirrorL.addEventListener('change', () => callbacks.onChangeMirrors({ left: this.cbMirrorL.checked }));
    this.cbMirrorC.addEventListener('change', () => callbacks.onChangeMirrors({ center: this.cbMirrorC.checked }));
    this.cbMirrorR.addEventListener('change', () => callbacks.onChangeMirrors({ right: this.cbMirrorR.checked }));
    this.cbMirrorRear.addEventListener('change', () =>
      callbacks.onChangeMirrors({ rearWheel: this.cbMirrorRear.checked }),
    );
    this.cbHudMirrorsCockpit.addEventListener('change', () =>
      callbacks.onChangeHudMirrorsInCockpit(this.cbHudMirrorsCockpit.checked),
    );

    this.cbAudioOn.addEventListener('change', () => callbacks.onChangeAudio({ audioEnabled: this.cbAudioOn.checked }));
    this.slVoiceVol.addEventListener('input', () => {
      const v = Number(this.slVoiceVol.value) / 100;
      this.valVoiceVol.textContent = `${this.slVoiceVol.value}%`;
      callbacks.onChangeAudio({ voiceVolume: v });
    });
    this.slEngineVol.addEventListener('input', () => {
      const v = Number(this.slEngineVol.value) / 100;
      this.valEngineVol.textContent = `${this.slEngineVol.value}%`;
      callbacks.onChangeAudio({ engineVolume: v });
    });
    this.slSfxVol.addEventListener('input', () => {
      const v = Number(this.slSfxVol.value) / 100;
      this.valSfxVol.textContent = `${this.slSfxVol.value}%`;
      callbacks.onChangeAudio({ sfxVolume: v });
    });
    this.slVoiceRate.addEventListener('input', () => {
      const r = Number(this.slVoiceRate.value) / 100;
      this.valVoiceRate.textContent = `${r.toFixed(2)}x`;
      callbacks.onChangeAudio({ voiceRate: r });
    });

    this.slSteerSens.addEventListener('input', () => {
      const s = Number(this.slSteerSens.value) / 100;
      this.valSteerSens.textContent = `${s.toFixed(2)}x`;
      callbacks.onChangeControls({ steerSensitivity: s });
    });
    this.cbAutoCenter.addEventListener('change', () =>
      callbacks.onChangeControls({ autoCenterSteer: this.cbAutoCenter.checked }),
    );
    this.cbAutoCreep.addEventListener('change', () =>
      callbacks.onChangeControls({ autoCreep: this.cbAutoCreep.checked }),
    );
    this.cbEasyMode.addEventListener('change', () =>
      callbacks.onChangeControls({ easyMode: this.cbEasyMode.checked }),
    );
    this.cbTouchDesktop.addEventListener('change', () =>
      callbacks.onChangeControls({ showTouchOnDesktop: this.cbTouchDesktop.checked }),
    );

    const emitPractice = (): void => {
      callbacks.onChangePractice({
        noDeduct: this.cbNoDeduct.checked,
        noDisqualify: this.cbNoDisqualify.checked,
        disableHazard: this.cbDisableHazard.checked,
        disableTimeLimit: this.cbDisableTime.checked,
        intersectionStopToleranceM: Number(this.selStopTol.value) === 1 ? 1.0 : 0.5,
      });
    };
    this.cbNoDeduct.addEventListener('change', emitPractice);
    this.cbNoDisqualify.addEventListener('change', emitPractice);
    this.cbDisableHazard.addEventListener('change', emitPractice);
    this.cbDisableTime.addEventListener('change', emitPractice);
    this.selStopTol.addEventListener('change', emitPractice);

    this.btnManualHazard.addEventListener('click', () => {
      this.setOpen(false);
      callbacks.onTriggerPracticeHazard();
    });
    q<HTMLButtonElement>('showResult').addEventListener('click', () => {
      this.setOpen(false);
      callbacks.onOpenCurrentResult();
    });
    q<HTMLButtonElement>('close').addEventListener('click', () => this.setOpen(false));
    this.backdrop.addEventListener('click', (e) => {
      if (e.target === this.backdrop) this.setOpen(false);
    });

    container.appendChild(this.backdrop);
  }

  get isOpen(): boolean {
    return !this.backdrop.classList.contains('hidden');
  }

  setOpen(open?: boolean): void {
    const show = open ?? this.backdrop.classList.contains('hidden');
    this.backdrop.classList.toggle('hidden', !show);
  }

  sync(settings: SahinhSettings, canTriggerManualHazard: boolean): void {
    for (const [k, btn] of this.layoutBtns) {
      btn.classList.toggle('active', settings.courseLayout === k);
    }
    for (const [k, btn] of this.qualityBtns) {
      btn.classList.toggle('active', settings.graphicsQuality === k);
    }
    for (const [k, btn] of this.weatherBtns) {
      btn.classList.toggle('active', settings.weather === k);
    }

    this.cbMirrorL.checked = settings.mirrors.left;
    this.cbMirrorC.checked = settings.mirrors.center;
    this.cbMirrorR.checked = settings.mirrors.right;
    this.cbMirrorRear.checked = settings.mirrors.rearWheel;
    this.cbHudMirrorsCockpit.checked = settings.showHudMirrorsInCockpit;

    this.cbAudioOn.checked = settings.audioEnabled;
    const vv = Math.round(settings.voiceVolume * 100);
    const ev = Math.round(settings.engineVolume * 100);
    const sv = Math.round(settings.sfxVolume * 100);
    this.slVoiceVol.value = String(vv);
    this.valVoiceVol.textContent = `${vv}%`;
    this.slEngineVol.value = String(ev);
    this.valEngineVol.textContent = `${ev}%`;
    this.slSfxVol.value = String(sv);
    this.valSfxVol.textContent = `${sv}%`;
    this.slVoiceRate.value = String(Math.round(settings.voiceRate * 100));
    this.valVoiceRate.textContent = `${settings.voiceRate.toFixed(2)}x`;

    this.slSteerSens.value = String(Math.round(settings.steerSensitivity * 100));
    this.valSteerSens.textContent = `${settings.steerSensitivity.toFixed(2)}x`;
    this.cbAutoCenter.checked = settings.autoCenterSteer;
    this.cbAutoCreep.checked = settings.autoCreep;
    this.cbEasyMode.checked = settings.easyMode;
    this.cbTouchDesktop.checked = settings.showTouchOnDesktop;

    this.cbNoDeduct.checked = settings.practice.noDeduct;
    this.cbNoDisqualify.checked = settings.practice.noDisqualify;
    this.cbDisableHazard.checked = settings.practice.disableHazard;
    this.cbDisableTime.checked = settings.practice.disableTimeLimit;
    this.selStopTol.value = String(settings.practice.intersectionStopToleranceM);
    this.btnManualHazard.disabled = !canTriggerManualHazard;
  }

  updatePerfStats(stats: RenderStats): void {
    if (!this.isOpen) return;
    const qLabel = stats.resolvedQuality === 'high' ? 'Cao' : stats.resolvedQuality === 'medium' ? 'Vừa' : 'Thấp';
    this.perfNoteEl.textContent = `Đang chạy mức ${qLabel} · ${stats.fps} FPS · ${stats.drawCalls} lệnh vẽ`;
  }
}
