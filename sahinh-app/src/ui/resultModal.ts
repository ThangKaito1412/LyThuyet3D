import type { CourseLayout, StationId, Vec2 } from '../course/types';
import type { ExamSummary, FaultRecord } from '../rules/examEngine';

export interface ResultModalActions {
  onRetryExam(): void;
  onPracticeFaultStations(stationIds: StationId[]): void;
  onFlyToFault(fault: FaultRecord): void;
  onClose(): void;
}

function formatMMSS(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

/**
 * Bảng kết quả sau lượt thi thử / luyện tập (mục 11 & 16 GĐ3):
 * - ĐẠT / KHÔNG ĐẠT / KẾT QUẢ LUYỆN TẬP + điểm còn lại + thời gian + lý do đình chỉ (nếu có).
 * - Sơ đồ 2D đối chiếu đường xe đã đi với đường chạy mẫu toàn sân, đánh dấu vị trí từng lỗi.
 * - Danh sách lỗi bấm vào để bay camera 3D tới đúng vị trí mắc lỗi.
 * - Nút "Thi lại" và "Luyện bài sai".
 */
export class ResultModal {
  readonly root: HTMLDivElement;
  private readonly badgeEl: HTMLSpanElement;
  private readonly titleEl: HTMLHeadingElement;
  private readonly subEl: HTMLParagraphElement;
  private readonly statsEl: HTMLDivElement;
  private readonly faultListEl: HTMLDivElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly practiceWeakBtn: HTMLButtonElement;

  private layout: CourseLayout;
  private summary: ExamSummary | null = null;
  private open = false;
  private readonly actions: ResultModalActions;

  constructor(parent: HTMLElement, layout: CourseLayout, actions: ResultModalActions) {
    this.layout = layout;
    this.actions = actions;

    this.root = document.createElement('div');
    this.root.className = 'result-modal hidden';
    this.root.innerHTML = `
      <div class="result-card">
        <div class="result-head">
          <div>
            <span class="result-badge">ĐẠT</span>
            <h2 class="result-title">Kết quả sát hạch</h2>
            <p class="result-sub"></p>
          </div>
          <button type="button" class="hud-btn result-close">Đóng</button>
        </div>

        <div class="result-stats"></div>

        <div class="result-body">
          <div class="result-map-box">
            <div class="result-box-head">
              <span>Quỹ đạo di chuyển so với đường mẫu</span>
              <span class="result-map-legend">
                <i><b class="lg-ref"></b>Mẫu</i>
                <i><b class="lg-drv"></b>Xe đi</i>
                <i><b class="lg-err"></b>Vị trí lỗi</i>
              </span>
            </div>
            <canvas class="result-canvas"></canvas>
          </div>
          <div class="result-faults-box">
            <div class="result-box-head">
              <span>Nhật ký lỗi (bấm để bay camera tới vị trí lỗi)</span>
            </div>
            <div class="result-fault-list"></div>
          </div>
        </div>

        <div class="result-actions">
          <button type="button" class="hud-btn active" data-res="retry">Thi lại từ Bài 1</button>
          <button type="button" class="hud-btn" data-res="weak">Luyện bài sai</button>
          <button type="button" class="hud-btn" data-res="close">Tiếp tục xem sân</button>
        </div>
      </div>
    `;

    this.badgeEl = this.root.querySelector('.result-badge') as HTMLSpanElement;
    this.titleEl = this.root.querySelector('.result-title') as HTMLHeadingElement;
    this.subEl = this.root.querySelector('.result-sub') as HTMLParagraphElement;
    this.statsEl = this.root.querySelector('.result-stats') as HTMLDivElement;
    this.faultListEl = this.root.querySelector('.result-fault-list') as HTMLDivElement;
    this.canvas = this.root.querySelector('.result-canvas') as HTMLCanvasElement;
    this.ctx = this.canvas.getContext('2d')!;
    this.practiceWeakBtn = this.root.querySelector('[data-res="weak"]') as HTMLButtonElement;

    (this.root.querySelector('.result-close') as HTMLButtonElement).addEventListener('click', () => {
      this.close();
      this.actions.onClose();
    });
    (this.root.querySelector('[data-res="close"]') as HTMLButtonElement).addEventListener('click', () => {
      this.close();
      this.actions.onClose();
    });
    (this.root.querySelector('[data-res="retry"]') as HTMLButtonElement).addEventListener('click', () => {
      this.close();
      this.actions.onRetryExam();
    });
    this.practiceWeakBtn.addEventListener('click', () => {
      const stationIds = this.getFaultStationIds();
      this.close();
      this.actions.onPracticeFaultStations(stationIds);
    });
    this.root.addEventListener('click', (e) => {
      if (e.target === this.root) {
        this.close();
        this.actions.onClose();
      }
    });

    parent.appendChild(this.root);
  }

  get isOpen(): boolean {
    return this.open;
  }

  setLayout(layout: CourseLayout): void {
    this.layout = layout;
  }

  show(summary: ExamSummary, totalHistoryRuns: number): void {
    this.summary = summary;
    this.open = true;
    this.root.classList.remove('hidden');

    const isPractice = summary.mode === 'practice';
    if (isPractice) {
      this.badgeEl.textContent = 'LUYỆN TẬP';
      this.badgeEl.className = 'result-badge badge-practice';
      this.titleEl.textContent = `Kết quả luyện tập · Hạng ${summary.cls}`;
      this.subEl.textContent =
        summary.faults.length === 0
          ? 'Không mắc lỗi nào trong lượt luyện này.'
          : `Đã ghi nhận ${summary.faults.length} lỗi cần rút kinh nghiệm.`;
    } else if (summary.passed) {
      this.badgeEl.textContent = 'ĐẠT';
      this.badgeEl.className = 'result-badge badge-pass';
      this.titleEl.textContent = `Chúc mừng bạn đã thi ĐẠT · Hạng ${summary.cls}`;
      this.subEl.textContent = `Hoàn thành đủ bài sát hạch với ${summary.score}/100 điểm.`;
    } else {
      this.badgeEl.textContent = 'KHÔNG ĐẠT';
      this.badgeEl.className = 'result-badge badge-fail';
      this.titleEl.textContent = `Kết quả: KHÔNG ĐẠT · Hạng ${summary.cls}`;
      this.subEl.textContent = summary.disqualifyReason
        ? `Lý do truất quyền: ${summary.disqualifyReason}`
        : `Điểm còn lại ${summary.score}/100 (cần tối thiểu 80 điểm).`;
    }

    this.statsEl.innerHTML = `
      <div class="res-stat"><span>Điểm số</span><strong>${summary.score} / 100</strong></div>
      <div class="res-stat"><span>Thời gian</span><strong>${formatMMSS(summary.elapsedSec)}</strong></div>
      <div class="res-stat"><span>Số bài qua</span><strong>${summary.completedStations} / ${summary.totalStations}</strong></div>
      <div class="res-stat"><span>Số lỗi</span><strong>${summary.faults.length}</strong></div>
      <div class="res-stat"><span>Lịch sử đã lưu</span><strong>${totalHistoryRuns} lượt</strong></div>
    `;

    // Danh sách lỗi bấm vào để bay camera tới đúng vị trí
    this.faultListEl.innerHTML = '';
    if (summary.faults.length === 0) {
      this.faultListEl.innerHTML =
        '<div class="res-empty">Không có lỗi nào! Bạn xử lý gọn gàng và chuẩn xác.</div>';
    } else {
      for (const f of summary.faults) {
        const row = document.createElement('button');
        row.type = 'button';
        row.className = `res-fault-row ${f.disqualify ? 'is-dq' : ''}`;
        const pen = f.disqualify ? 'TRUẤT QUYỀN' : f.actualDeduct > 0 ? `−${f.actualDeduct}đ` : 'Nhắc lỗi';
        row.innerHTML = `
          <div class="rf-top">
            <span class="rf-time">${formatMMSS(f.elapsedSec)}</span>
            <span class="rf-station">${f.stationName}</span>
            <span class="rf-pen">${pen}</span>
          </div>
          <div class="rf-name">${f.name}${f.detail ? ` — <em>${f.detail}</em>` : ''}</div>
        `;
        row.addEventListener('click', () => {
          this.close();
          this.actions.onFlyToFault(f);
        });
        this.faultListEl.appendChild(row);
      }
    }

    const faultStations = this.getFaultStationIds();
    this.practiceWeakBtn.disabled = faultStations.length === 0;
    this.practiceWeakBtn.textContent =
      faultStations.length > 0 ? `Luyện bài sai (${faultStations.length})` : 'Không có bài sai';

    this.drawTrajectory(summary);
  }

  close(): void {
    this.open = false;
    this.root.classList.add('hidden');
  }

  private getFaultStationIds(): StationId[] {
    if (!this.summary) return [];
    const ids = new Set<StationId>();
    for (const f of this.summary.faults) {
      if (f.stationId !== 'chung' && f.stationId !== 'ngoai_bai') {
        ids.add(f.stationId);
      }
    }
    return Array.from(ids);
  }

  private drawTrajectory(summary: ExamSummary): void {
    const wrap = this.canvas.parentElement;
    const w = Math.max(260, (wrap ? wrap.clientWidth : 380) - 2);
    const h = 240;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    const ctx = this.ctx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = '#111915';
    ctx.fillRect(0, 0, w, h);

    const wb = this.layout.worldBounds;
    const spanX = Math.max(40, wb.maxX - wb.minX);
    const spanZ = Math.max(40, wb.maxZ - wb.minZ);
    const scale = Math.min((w - 28) / spanX, (h - 28) / spanZ);
    const cx = (wb.minX + wb.maxX) * 0.5;
    const cz = (wb.minZ + wb.maxZ) * 0.5;

    const toPx = (p: Vec2): { x: number; y: number } => ({
      x: w * 0.5 + (p.x - cx) * scale,
      y: h * 0.5 + (p.z - cz) * scale,
    });

    const strokePoly = (pts: Vec2[], lw: number, color: string, dash: number[] = []): void => {
      if (pts.length < 2) return;
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = lw;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.setLineDash(dash);
      ctx.beginPath();
      pts.forEach((p, idx) => {
        const sp = toPx(p);
        if (idx === 0) ctx.moveTo(sp.x, sp.y);
        else ctx.lineTo(sp.x, sp.y);
      });
      ctx.stroke();
      ctx.restore();
    };

    // Nền sân nhựa trong hàng rào + các đảo cỏ
    const fb = this.layout.fenceBounds;
    const fMin = toPx({ x: fb.minX, z: fb.minZ });
    const fMax = toPx({ x: fb.maxX, z: fb.maxZ });
    ctx.fillStyle = '#1f2630';
    ctx.fillRect(fMin.x, fMin.y, fMax.x - fMin.x, fMax.y - fMin.y);
    ctx.fillStyle = '#1e3a25';
    for (const isl of this.layout.grassPolygons) {
      ctx.beginPath();
      for (const ring of [isl.outer, ...isl.holes]) {
        ring.forEach((p, idx) => {
          const s = toPx(p);
          if (idx === 0) ctx.moveTo(s.x, s.y);
          else ctx.lineTo(s.x, s.y);
        });
        ctx.closePath();
      }
      ctx.fill('evenodd');
    }
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(fMin.x, fMin.y, fMax.x - fMin.x, fMax.y - fMin.y);

    // Mặt đường nền
    for (const r of this.layout.roadSurfaces) {
      strokePoly(r.points, Math.max(2, r.width * scale), '#303945');
    }

    // Đường chạy mẫu
    strokePoly(this.layout.referenceLoop, 1.8, 'rgba(56, 189, 248, 0.72)', [5, 4]);

    // Đường xe thực tế đã chạy
    strokePoly(summary.drivenPath, 2.4, '#22c55e');

    // Chấm đánh dấu vị trí từng lỗi
    for (const f of summary.faults) {
      const sp = toPx(f.position);
      ctx.fillStyle = f.disqualify ? '#ef4444' : '#f59e0b';
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, f.disqualify ? 5.5 : 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }
}
