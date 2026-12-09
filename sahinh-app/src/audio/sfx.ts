import type { VehicleState } from '../core/types';
import type { SfxCue } from '../rules/examEngine';

/**
 * Bộ tổng hợp âm thanh Web Audio thuần GĐ5 (không cần file MP3 ngoài):
 * - Tách riêng âm lượng Động cơ (`engineVolume`) và Hiệu ứng (`sfxVolume`).
 * - Tiếng động cơ 3 hòa âm + tiếng rì rào lốp ma sát mặt đường theo tốc độ.
 * - Tiếng lách cách xi-nhan, rột rẹt phanh tay, lạch cạch gài số, còi xe 2 âm, bíp lỗi, tút ghép bài, còi nguy hiểm.
 */
export class AudioSfxEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;

  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;

  private tireGain: GainNode | null = null;
  private tireFilter: BiquadFilterNode | null = null;

  private enabled = true;
  private engineVolume = 0.72;
  private sfxVolume = 0.82;
  private unlocked = false;
  private lastBlinkPhase = -1;
  private hazardPulseAccum = 0;

  constructor(enabled = true, engineVolume = 0.72, sfxVolume = 0.82) {
    this.enabled = enabled;
    this.engineVolume = engineVolume;
    this.sfxVolume = sfxVolume;
  }

  unlock(): void {
    if (this.unlocked || typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.enabled ? 0.55 : 0;
      this.masterGain.connect(this.ctx.destination);

      this.engineBus = this.ctx.createGain();
      this.engineBus.gain.value = this.engineVolume;
      this.engineBus.connect(this.masterGain);

      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = this.sfxVolume;
      this.sfxBus.connect(this.masterGain);

      // 1. Cụm tiếng động cơ 3 hòa âm ấm (sawtooth + triangle + sub sine)
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;

      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 180;
      this.engineFilter.Q.value = 1.4;

      this.engineOsc1 = this.ctx.createOscillator();
      this.engineOsc1.type = 'sawtooth';
      this.engineOsc1.frequency.value = 42;

      this.engineOsc2 = this.ctx.createOscillator();
      this.engineOsc2.type = 'triangle';
      this.engineOsc2.frequency.value = 84;

      this.engineSubOsc = this.ctx.createOscillator();
      this.engineSubOsc.type = 'sine';
      this.engineSubOsc.frequency.value = 21;

      const osc2Gain = this.ctx.createGain();
      osc2Gain.gain.value = 0.42;
      const subGain = this.ctx.createGain();
      subGain.gain.value = 0.55;

      this.engineOsc1.connect(this.engineFilter);
      this.engineOsc2.connect(osc2Gain);
      osc2Gain.connect(this.engineFilter);
      this.engineSubOsc.connect(subGain);
      subGain.connect(this.engineFilter);

      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.engineBus);

      this.engineOsc1.start();
      this.engineOsc2.start();
      this.engineSubOsc.start();

      // 2. Tiếng lốp lăn trên mặt nhựa đường (filtered noise buffer)
      const bufLen = this.ctx.sampleRate * 2;
      const noiseBuf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufLen; i++) {
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.04 * white) / 1.04;
        data[i] = lastOut * 2.2;
      }
      const noiseSrc = this.ctx.createBufferSource();
      noiseSrc.buffer = noiseBuf;
      noiseSrc.loop = true;

      this.tireFilter = this.ctx.createBiquadFilter();
      this.tireFilter.type = 'bandpass';
      this.tireFilter.frequency.value = 260;
      this.tireFilter.Q.value = 0.9;

      this.tireGain = this.ctx.createGain();
      this.tireGain.gain.value = 0;

      noiseSrc.connect(this.tireFilter);
      this.tireFilter.connect(this.tireGain);
      this.tireGain.connect(this.engineBus);
      noiseSrc.start();

      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      this.unlocked = true;
    } catch {
      this.unlocked = false;
    }
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(enabled ? 0.55 : 0, this.ctx.currentTime, 0.04);
    }
  }

  setVolumes(engineVol: number, sfxVol: number): void {
    this.engineVolume = Math.max(0, Math.min(1, engineVol));
    this.sfxVolume = Math.max(0, Math.min(1, sfxVol));
    if (this.ctx && this.engineBus && this.sfxBus) {
      this.engineBus.gain.setTargetAtTime(this.engineVolume, this.ctx.currentTime, 0.04);
      this.sfxBus.gain.setTargetAtTime(this.sfxVolume, this.ctx.currentTime, 0.04);
    }
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  update(state: VehicleState, elapsedSec: number, dt: number, hazardActive: boolean): void {
    if (!this.unlocked || !this.ctx || !this.enabled) return;
    if (this.ctx.state === 'suspended') return;

    const now = this.ctx.currentTime;

    if (this.engineOsc1 && this.engineOsc2 && this.engineSubOsc && this.engineFilter && this.engineGain) {
      if (state.engineRunning) {
        const rpmNorm = Math.max(0.5, Math.min(5.5, state.rpm / 1000));
        const baseFreq = 25 + rpmNorm * 23;
        this.engineOsc1.frequency.setTargetAtTime(baseFreq, now, 0.05);
        this.engineOsc2.frequency.setTargetAtTime(baseFreq * 2.01, now, 0.05);
        this.engineSubOsc.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.05);
        this.engineFilter.frequency.setTargetAtTime(135 + rpmNorm * 118 + state.throttle * 195, now, 0.06);
        const targetVol = 0.08 + state.throttle * 0.085 + Math.min(0.065, (rpmNorm - 0.8) * 0.022);
        this.engineGain.gain.setTargetAtTime(targetVol, now, 0.06);
      } else {
        this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      }
    }

    if (this.tireGain && this.tireFilter) {
      const speedKmh = Math.abs(state.speed) * 3.6;
      const roadVol = speedKmh > 1.5 ? Math.min(0.11, (speedKmh / 40) * 0.11) : 0;
      this.tireGain.gain.setTargetAtTime(roadVol, now, 0.08);
      this.tireFilter.frequency.setTargetAtTime(210 + speedKmh * 8.5, now, 0.08);
    }

    if (state.blinker !== 0 || state.hazard) {
      const phase = Math.floor(elapsedSec * 3.2) % 2;
      if (phase !== this.lastBlinkPhase) {
        this.lastBlinkPhase = phase;
        this.playClick(phase === 0 ? 1480 : 1040, 0.017, 0.15);
      }
    } else {
      this.lastBlinkPhase = -1;
    }

    if (hazardActive) {
      this.hazardPulseAccum += dt;
      if (this.hazardPulseAccum >= 0.44) {
        this.hazardPulseAccum = 0;
        // Còi hú tình huống nguy hiểm chuẩn xe sát hạch (2 âm cao-thấp dồn dập cực rõ)
        this.playSirenPulse(980, 720, 0.38, 0.28);
      }
    } else {
      this.hazardPulseAccum = 0;
    }
  }

  playHandbrake(engaged: boolean): void {
    if (!this.unlocked || !this.ctx || !this.enabled) return;
    if (engaged) {
      for (let i = 0; i < 4; i++) {
        this.playClick(760 + i * 115, 0.016, 0.18, i * 0.026);
      }
    } else {
      this.playClick(600, 0.026, 0.16, 0);
    }
  }

  playGearShift(): void {
    if (!this.unlocked || !this.ctx || !this.enabled) return;
    this.playClick(340, 0.022, 0.14, 0);
    this.playClick(520, 0.018, 0.11, 0.028);
  }

  playHorn(): void {
    if (!this.unlocked || !this.ctx || !this.enabled) return;
    this.playTone(415, 0.24, 'sawtooth', 0.16, 0);
    this.playTone(520, 0.24, 'sawtooth', 0.15, 0);
  }

  playCue(cue: SfxCue): void {
    if (!this.unlocked) this.unlock();
    if (!this.unlocked || !this.ctx || !this.enabled) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    switch (cue) {
      case 'fault':
        this.playTone(880, 0.13, 'sawtooth', 0.24, 0);
        this.playTone(620, 0.18, 'sawtooth', 0.24, 0.15);
        break;
      case 'disqualify':
        this.playTone(760, 0.18, 'sawtooth', 0.28, 0);
        this.playTone(540, 0.18, 'sawtooth', 0.28, 0.20);
        this.playTone(340, 0.36, 'sawtooth', 0.30, 0.40);
        break;
      case 'park_ok':
        this.playTone(1046, 0.12, 'sine', 0.24, 0);
        this.playTone(1318, 0.20, 'sine', 0.24, 0.13);
        break;
      case 'hazard_alarm':
        this.hazardPulseAccum = 0;
        this.playSirenPulse(1040, 740, 0.34, 0.32, 0);
        this.playSirenPulse(1040, 740, 0.34, 0.32, 0.38);
        break;
      case 'hazard_end':
        this.playTone(880, 0.12, 'sine', 0.24, 0);
        this.playTone(1174, 0.22, 'sine', 0.26, 0.13);
        break;
      case 'pass':
        this.playTone(523, 0.12, 'triangle', 0.24, 0);
        this.playTone(659, 0.12, 'triangle', 0.24, 0.13);
        this.playTone(784, 0.14, 'triangle', 0.26, 0.26);
        this.playTone(1046, 0.28, 'triangle', 0.26, 0.42);
        break;
      case 'station_enter':
        this.playTone(740, 0.08, 'sine', 0.12, 0);
        break;
    }
  }

  private playClick(freq: number, dur: number, vol: number, delay = 0): void {
    this.playTone(freq, dur, 'triangle', vol, delay);
  }

  private playTone(
    freq: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    delaySec = 0,
  ): void {
    if (!this.ctx || !this.sfxBus) return;
    const start = this.ctx.currentTime + delaySec;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(vol, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    osc.connect(gain);
    gain.connect(this.sfxBus);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }

  private playSirenPulse(
    freqHigh: number,
    freqLow: number,
    dur: number,
    vol: number,
    delaySec = 0,
  ): void {
    if (!this.ctx || !this.sfxBus) return;
    const start = this.ctx.currentTime + delaySec;
    const mid = start + dur * 0.5;
    const end = start + dur;

    const osc = this.ctx.createOscillator();
    const harmonic = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    harmonic.type = 'square';
    osc.frequency.setValueAtTime(freqLow, start);
    osc.frequency.linearRampToValueAtTime(freqHigh, mid);
    osc.frequency.linearRampToValueAtTime(freqLow, end);

    harmonic.frequency.setValueAtTime(freqLow * 1.5, start);
    harmonic.frequency.linearRampToValueAtTime(freqHigh * 1.5, mid);
    harmonic.frequency.linearRampToValueAtTime(freqLow * 1.5, end);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1150, start);
    filter.Q.setValueAtTime(1.1, start);

    const harmGain = this.ctx.createGain();
    harmGain.gain.value = 0.25;

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(vol, start + 0.025);
    gain.gain.setValueAtTime(vol * 0.92, end - 0.035);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);

    osc.connect(filter);
    harmonic.connect(harmGain);
    harmGain.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxBus);

    osc.start(start);
    harmonic.start(start);
    osc.stop(end + 0.02);
    harmonic.stop(end + 0.02);
  }
}
