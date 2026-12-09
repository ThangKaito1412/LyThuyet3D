import type { VoiceCue, VoicePriority } from '../rules/examEngine';

const PRIORITY_RANK: Record<VoicePriority, number> = {
  dinh_chi: 5,
  nguy_hiem: 4,
  loi: 3,
  hieu_lenh: 2,
  thay_day: 1,
};

export interface VoiceQueueCallbacks {
  onCaption(text: string, priority: VoicePriority): void;
}

/**
 * Hàng đợi giọng nói có thứ tự ưu tiên theo mục 13:
 * `đình chỉ > nguy hiểm > lỗi > hiệu lệnh > thầy dạy`.
 * Câu ưu tiên cao hơn sẽ cắt ngang câu thấp hơn; luôn xuất phụ đề lên HUD dù tắt tiếng hoặc trình duyệt không có giọng vi-VN.
 */
export class PriorityVoiceQueue {
  private queue: VoiceCue[] = [];
  private activeCue: VoiceCue | null = null;
  private enabled = true;
  private volume = 1;
  private rate = 1;
  private viVoice: SpeechSynthesisVoice | null = null;
  private fallbackTimer: number | null = null;
  private readonly callbacks: VoiceQueueCallbacks;

  constructor(callbacks: VoiceQueueCallbacks, enabled = true, volume = 1, rate = 1) {
    this.callbacks = callbacks;
    this.enabled = enabled;
    this.volume = Math.max(0, Math.min(1, volume));
    this.rate = Math.max(0.75, Math.min(1.35, rate));
    this.initVoices();
  }

  private initVoices(): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const pick = (): void => {
      const voices = window.speechSynthesis.getVoices();
      this.viVoice =
        voices.find((v) => v.lang.toLowerCase().startsWith('vi')) ??
        voices.find((v) => v.name.toLowerCase().includes('viet')) ??
        null;
    };
    pick();
    window.speechSynthesis.addEventListener?.('voiceschanged', pick);
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.cancelSpeechOnly();
    }
  }

  setVoiceParams(volume: number, rate: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    this.rate = Math.max(0.75, Math.min(1.35, rate));
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  clear(): void {
    this.queue = [];
    this.activeCue = null;
    this.cancelSpeechOnly();
    if (this.fallbackTimer !== null) {
      window.clearTimeout(this.fallbackTimer);
      this.fallbackTimer = null;
    }
  }

  enqueue(cue: VoiceCue): void {
    const newRank = PRIORITY_RANK[cue.priority];

    // Nếu câu mới ưu tiên cao hơn câu đang đọc -> cắt ngang ngay lập tức
    if (this.activeCue && newRank > PRIORITY_RANK[this.activeCue.priority]) {
      this.cancelSpeechOnly();
      if (this.fallbackTimer !== null) {
        window.clearTimeout(this.fallbackTimer);
        this.fallbackTimer = null;
      }
      this.activeCue = null;
      // Bỏ các câu ưu tiên thấp đang xếp hàng nếu sắp bị đình chỉ/nguy hiểm
      if (newRank >= PRIORITY_RANK.nguy_hiem) {
        this.queue = this.queue.filter((q) => PRIORITY_RANK[q.priority] >= newRank);
      }
      this.queue.unshift(cue);
      this.pump();
      return;
    }

    // Chèn theo thứ tự ưu tiên giảm dần, giữ tối đa 4 câu trong hàng đợi để không bị trễ
    let inserted = false;
    for (let i = 0; i < this.queue.length; i++) {
      if (newRank > PRIORITY_RANK[this.queue[i].priority]) {
        this.queue.splice(i, 0, cue);
        inserted = true;
        break;
      }
    }
    if (!inserted) this.queue.push(cue);
    if (this.queue.length > 4) {
      this.queue.length = 4;
    }

    if (!this.activeCue) {
      this.pump();
    }
  }

  private pump(): void {
    if (this.activeCue || this.queue.length === 0) return;
    const next = this.queue.shift()!;
    this.activeCue = next;

    // Luôn hiển thị phụ đề giám khảo trên HUD
    this.callbacks.onCaption(next.text, next.priority);

    const canSpeak =
      this.enabled &&
      this.volume > 0.02 &&
      typeof window !== 'undefined' &&
      'speechSynthesis' in window &&
      typeof SpeechSynthesisUtterance !== 'undefined';

    if (!canSpeak) {
      this.fallbackTimer = window.setTimeout(() => {
        this.fallbackTimer = null;
        this.activeCue = null;
        this.pump();
      }, 2400);
      return;
    }

    try {
      const utter = new SpeechSynthesisUtterance(next.text);
      utter.lang = 'vi-VN';
      if (this.viVoice) utter.voice = this.viVoice;
      utter.volume = this.volume;
      utter.rate =
        next.priority === 'nguy_hiem' || next.priority === 'dinh_chi'
          ? Math.min(1.4, this.rate + 0.08)
          : this.rate;
      utter.pitch = 1.0;

      const finish = (): void => {
        if (this.fallbackTimer !== null) {
          window.clearTimeout(this.fallbackTimer);
          this.fallbackTimer = null;
        }
        if (this.activeCue === next) {
          this.activeCue = null;
          this.pump();
        }
      };

      utter.onend = finish;
      utter.onerror = finish;

      // Bảo vệ trường hợp trình duyệt không bắn sự kiện onend
      this.fallbackTimer = window.setTimeout(finish, Math.max(2800, next.text.length * 85));
      window.speechSynthesis.speak(utter);
    } catch {
      this.activeCue = null;
      this.pump();
    }
  }

  private cancelSpeechOnly(): void {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Bỏ qua lỗi trình duyệt khi hủy đọc
      }
    }
  }
}
