import type { IntersectionAxis, TrafficLightCycle } from './types';

export type SignalColor = 'green' | 'yellow' | 'red';

export interface AxisSignalState {
  color: SignalColor;
  remainingSec: number;
}

export interface IntersectionLightState {
  NS: AxisSignalState;
  EW: AxisSignalState;
}

export const DEFAULT_TRAFFIC_LIGHT_CYCLE: TrafficLightCycle = {
  greenSec: 18,
  yellowSec: 3,
  redSec: 21,
};

/**
 * Bộ điều khiển đèn tín hiệu 3 màu có đếm ngược cho ngã tư (Bài 5).
 * Chu kỳ cấu hình được; hai hướng trực giao (NS và EW) luân phiên lệch pha an toàn
 * với khoảng toàn đỏ 1 giây chuyển giao.
 */
export class TrafficLightController {
  private cycle: TrafficLightCycle;
  private elapsedSec = 0;

  constructor(cycle: TrafficLightCycle = DEFAULT_TRAFFIC_LIGHT_CYCLE, initialOffsetSec = 0) {
    this.cycle = { ...cycle };
    this.elapsedSec = initialOffsetSec;
  }

  get config(): TrafficLightCycle {
    return { ...this.cycle };
  }

  setCycle(cycle: Partial<TrafficLightCycle>): void {
    this.cycle = {
      greenSec: Math.max(5, cycle.greenSec ?? this.cycle.greenSec),
      yellowSec: Math.max(2, cycle.yellowSec ?? this.cycle.yellowSec),
      redSec: Math.max(5, cycle.redSec ?? this.cycle.redSec),
    };
  }

  reset(offsetSec = 0): void {
    this.elapsedSec = offsetSec;
  }

  step(dt: number): void {
    this.elapsedSec += dt;
  }

  getState(): IntersectionLightState {
    const g = this.cycle.greenSec;
    const y = this.cycle.yellowSec;
    const allRed = 1;
    const halfPeriod = g + y + allRed;
    const period = halfPeriod * 2;
    const t = ((this.elapsedSec % period) + period) % period;

    const evalPhase = (phaseT: number): AxisSignalState => {
      if (phaseT < g) {
        return { color: 'green', remainingSec: Math.ceil(g - phaseT) };
      }
      if (phaseT < g + y) {
        return { color: 'yellow', remainingSec: Math.ceil(g + y - phaseT) };
      }
      return { color: 'red', remainingSec: Math.ceil(period - phaseT) };
    };

    return {
      NS: evalPhase(t),
      EW: evalPhase((t + halfPeriod) % period),
    };
  }

  getAxisState(axis: IntersectionAxis): AxisSignalState {
    return this.getState()[axis];
  }
}
