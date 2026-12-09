import type { CameraMode } from './types';

export interface AppEvents {
  notice: { text: string; tone?: 'info' | 'warn' | 'danger' | 'ok' };
  stalled: { reason: string };
  gearRejected: { reason: string };
  transmissionChanged: { transmission: 'AT' | 'MT' };
  cameraChanged: { mode: CameraMode };
}

type Listener<T> = (payload: T) => void;

export class EventBus {
  private listeners = new Map<keyof AppEvents, Set<Listener<unknown>>>();

  on<K extends keyof AppEvents>(event: K, fn: Listener<AppEvents[K]>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(fn as Listener<unknown>);
    return () => {
      set?.delete(fn as Listener<unknown>);
    };
  }

  emit<K extends keyof AppEvents>(event: K, payload: AppEvents[K]): void {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const fn of set) {
      (fn as Listener<AppEvents[K]>)(payload);
    }
  }
}
