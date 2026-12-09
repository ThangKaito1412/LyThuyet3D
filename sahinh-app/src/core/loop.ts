export const FIXED_HZ = 120;
export const FIXED_DT = 1 / FIXED_HZ;
const MAX_FRAME_DT = 0.1; // Chặn bước thời gian tối đa 100ms khi đổi tab
const MAX_SUBSTEPS = 12;

export interface FixedLoopCallbacks {
  onFixedStep(dt: number, stepIndex: number): void;
  onRender(alpha: number, frameDt: number): void;
}

export interface FixedLoopOptions {
  /** Khi chạy Software WebGL, hẹn khung kế tiếp sau khi GPU phần mềm vẽ xong */
  scheduleNext?: (cb: () => void) => () => void;
}

/**
 * Vòng lặp mô phỏng bước cố định 120 Hz, tách hoàn toàn khỏi tốc độ khung hình vẽ.
 * Cùng một chuỗi đầu vào luôn đi qua đúng số bước dt = 1/120 s.
 */
export class FixedStepLoop {
  private running = false;
  private accumulator = 0;
  private lastTimeMs = 0;
  private stepCount = 0;
  private cancelScheduled: (() => void) | null = null;
  private readonly callbacks: FixedLoopCallbacks;
  private readonly scheduleNext: (cb: () => void) => () => void;

  constructor(callbacks: FixedLoopCallbacks, options: FixedLoopOptions = {}) {
    this.callbacks = callbacks;
    this.scheduleNext =
      options.scheduleNext ??
      ((cb: () => void) => {
        const id = requestAnimationFrame(cb);
        return () => cancelAnimationFrame(id);
      });
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTimeMs = performance.now();
    this.accumulator = 0;
    this.schedule();
  }

  stop(): void {
    this.running = false;
    if (this.cancelScheduled) {
      this.cancelScheduled();
      this.cancelScheduled = null;
    }
  }

  resetClock(): void {
    this.lastTimeMs = performance.now();
    this.accumulator = 0;
  }

  get steps(): number {
    return this.stepCount;
  }

  private schedule(): void {
    if (!this.running) return;
    this.cancelScheduled = this.scheduleNext(this.tick);
  }

  private readonly tick = (): void => {
    if (!this.running) return;
    const now = performance.now();
    const rawDt = (now - this.lastTimeMs) / 1000;
    this.lastTimeMs = now;
    const frameDt = Math.min(Math.max(rawDt, 0), MAX_FRAME_DT);

    this.accumulator += frameDt;
    let substeps = 0;
    while (this.accumulator >= FIXED_DT && substeps < MAX_SUBSTEPS) {
      this.callbacks.onFixedStep(FIXED_DT, this.stepCount);
      this.accumulator -= FIXED_DT;
      this.stepCount += 1;
      substeps += 1;
    }
    if (substeps === MAX_SUBSTEPS && this.accumulator > FIXED_DT) {
      // Nếu máy quá chậm, cắt phần dư để tránh vòng xoáy chậm dần
      this.accumulator = 0;
    }

    const alpha = this.accumulator / FIXED_DT;
    this.callbacks.onRender(alpha, frameDt);
    this.schedule();
  };
}
