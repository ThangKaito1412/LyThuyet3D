import type { VehicleState } from '../core/types';
import type { CourseLayout, StationBlock, Vec2 } from '../course/types';

export interface SchematicMapActions {
  onFlyToStation(station: StationBlock): void;
  onSpawnAtStation(station: StationBlock): void;
  onClose(): void;
}

const DIM_LABELS: Record<string, string> = {
  chieuRongLan: 'Rộng làn',
  vachDungRong: 'Rộng vạch dừng',
  vachDungA: 'Dung sai dừng A',
  docLenDai: 'Dốc lên',
  doDocPhanTram: 'Độ dốc (%)',
  dinhDocDai: 'Đỉnh dốc phẳng',
  docXuongDai: 'Dốc xuống',
  vachDungCachChanDoc: 'Vạch dừng cách chân dốc',
  caoDinhDoc: 'Cao đỉnh dốc',
  Bvb: 'Rộng vệt bánh (Bvb)',
  Lvb: 'Dài vệt bánh (Lvb)',
  Bv: 'Rộng vuông góc (Bv)',
  Lv: 'Bước vuông góc (Lv)',
  Sv: 'Đoạn ra vuông góc (Sv)',
  rongDuong2Chieu: 'Rộng đường ngã tư',
  banKinhGoc: 'Bán kính bo góc',
  soLuotQua: 'Số lượt qua ngã tư',
  Bqc: 'Rộng quanh co (Bqc)',
  Rn: 'Bán kính ngoài (Rn)',
  Rtr: 'Bán kính trong (Rtr)',
  Sqc: 'Khoảng cách 2 tâm (Sqc)',
  gocNoiTamDo: 'Góc nối 2 tâm (°)',
  Ld: 'Dài ô ghép dọc (Ld)',
  Rd: 'Rộng ô ghép dọc (Rd)',
  Ed: 'Hành lang ghép dọc (Ed)',
  Lg: 'Dài ô ghép ngang (Lg)',
  Rg: 'Rộng ô ghép ngang (Rg)',
  cachRayNgoaiCung: 'Vạch dừng cách ray',
  khoDuongSat: 'Khổ đường sắt',
  duongThangDai: 'Đoạn thẳng đổi số',
  bien1CachDau: 'Biển 1 cách đầu',
  bien1DenBien2: 'Biển 1 → Biển 2',
  bien2DenBien3: 'Biển 2 → Biển 3',
  tocDoBienKmh: 'Biển tốc độ (km/h)',
};

/**
 * Chế độ xem sơ đồ nhìn thẳng từ trên xuống toàn sân (mục 5.3):
 * - Hiện đủ 11 bài, tên bài, đường chạy mẫu, 5 vị trí tình huống nguy hiểm, vị trí xe hiện tại.
 * - Bật/tắt kích thước chuẩn QCVN (mét).
 * - Bấm vào bất kỳ bài nào trên sơ đồ hoặc danh sách để bay camera tới xem hoặc đặt xe luyện riêng.
 */
export class SchematicMapModal {
  readonly root: HTMLDivElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly listEl: HTMLDivElement;
  private readonly detailEl: HTMLDivElement;
  private readonly dimToggleBtn: HTMLButtonElement;

  private layout: CourseLayout;
  private readonly actions: SchematicMapActions;
  private open = false;
  private showDimensions = true;
  private selectedStation: StationBlock;
  private vehicleState: VehicleState | null = null;

  // Thu phóng & kéo sơ đồ
  private zoom = 1;
  private panX = 0;
  private panZ = 0;
  private dragging = false;
  private dragMoved = false;
  private lastMouseX = 0;
  private lastMouseY = 0;

  constructor(parent: HTMLElement, layout: CourseLayout, actions: SchematicMapActions) {
    this.layout = layout;
    this.actions = actions;
    this.selectedStation = layout.stations[0];

    this.root = document.createElement('div');
    this.root.className = 'map-modal hidden';
    this.root.innerHTML = `
      <div class="map-shell">
        <div class="map-head">
          <div class="map-head-title">
            <h2>Sơ đồ toàn sân · Hạng ${layout.cls}</h2>
            <span>${layout.layoutKind === 'svg' ? `${layout.stations.length} bài sát hạch · Bố cục sơ đồ SVG` : `${layout.stations.length} bài sát hạch theo QCVN 15:2026`}</span>
          </div>
          <div class="map-head-actions">
            <button type="button" class="hud-btn active" data-map="dim">Kích thước (m)</button>
            <button type="button" class="hud-btn" data-map="zin">+</button>
            <button type="button" class="hud-btn" data-map="zout">−</button>
            <button type="button" class="hud-btn" data-map="fit">Toàn sân</button>
            <button type="button" class="hud-btn map-close-btn" data-map="close">Đóng (M)</button>
          </div>
        </div>
        <div class="map-body">
          <div class="map-canvas-wrap">
            <canvas class="map-canvas"></canvas>
            <div class="map-legend">
              <span><i class="lg-road"></i>Mặt đường</span>
              <span><i class="lg-path"></i>Đường mẫu</span>
              <span><i class="lg-lim"></i>Vạch giới hạn</span>
              <span><i class="lg-hz"></i>Tình huống nguy hiểm</span>
              <span><i class="lg-car"></i>Vị trí xe</span>
            </div>
          </div>
          <aside class="map-side">
            <div class="map-detail"></div>
            <div class="map-station-list"></div>
          </aside>
        </div>
      </div>
    `;

    this.canvas = this.root.querySelector('.map-canvas') as HTMLCanvasElement;
    this.ctx = this.canvas.getContext('2d')!;
    this.listEl = this.root.querySelector('.map-station-list') as HTMLDivElement;
    this.detailEl = this.root.querySelector('.map-detail') as HTMLDivElement;
    this.dimToggleBtn = this.root.querySelector('[data-map="dim"]') as HTMLButtonElement;

    this.dimToggleBtn.addEventListener('click', () => {
      this.showDimensions = !this.showDimensions;
      this.dimToggleBtn.classList.toggle('active', this.showDimensions);
      this.draw();
    });
    (this.root.querySelector('[data-map="zin"]') as HTMLButtonElement).addEventListener('click', () => {
      this.zoom = Math.min(4.5, this.zoom * 1.28);
      this.draw();
    });
    (this.root.querySelector('[data-map="zout"]') as HTMLButtonElement).addEventListener('click', () => {
      this.zoom = Math.max(0.75, this.zoom / 1.28);
      this.draw();
    });
    (this.root.querySelector('[data-map="fit"]') as HTMLButtonElement).addEventListener('click', () => {
      this.resetView();
      this.draw();
    });
    (this.root.querySelector('[data-map="close"]') as HTMLButtonElement).addEventListener('click', () => {
      this.close();
      this.actions.onClose();
    });

    this.root.addEventListener('click', (e) => {
      if (e.target === this.root) {
        this.close();
        this.actions.onClose();
      }
    });

    this.bindCanvasEvents();
    this.renderStationList();
    this.renderDetail();
    parent.appendChild(this.root);
  }

  get isOpen(): boolean {
    return this.open;
  }

  setLayout(layout: CourseLayout): void {
    this.layout = layout;
    this.selectedStation = layout.stations[0];
    this.resetView();
    this.renderStationList();
    this.renderDetail();
    if (this.open) this.draw();
  }

  openMap(state?: VehicleState): void {
    this.vehicleState = state ?? null;
    this.open = true;
    this.root.classList.remove('hidden');
    this.resetView();
    this.resizeCanvas();
    this.draw();
  }

  close(): void {
    this.open = false;
    this.root.classList.add('hidden');
  }

  toggle(state?: VehicleState): void {
    if (this.open) {
      this.close();
      this.actions.onClose();
    } else {
      this.openMap(state);
    }
  }

  updateVehicle(state: VehicleState): void {
    this.vehicleState = state;
    if (this.open) this.draw();
  }

  private resetView(): void {
    const wb = this.layout.worldBounds;
    this.zoom = 1;
    this.panX = (wb.minX + wb.maxX) * 0.5;
    this.panZ = (wb.minZ + wb.maxZ) * 0.5;
  }

  private resizeCanvas(): void {
    const wrap = this.canvas.parentElement;
    if (!wrap) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(300, wrap.clientWidth);
    const h = Math.max(240, wrap.clientHeight);
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  private getTransform(): { scale: number; cx: number; cy: number; w: number; h: number } {
    const wrap = this.canvas.parentElement;
    const w = wrap ? wrap.clientWidth : 600;
    const h = wrap ? wrap.clientHeight : 420;
    const wb = this.layout.worldBounds;
    const spanX = Math.max(40, wb.maxX - wb.minX);
    const spanZ = Math.max(40, wb.maxZ - wb.minZ);
    const baseScale = Math.min((w - 40) / spanX, (h - 56) / spanZ);
    return { scale: baseScale * this.zoom, cx: w * 0.5, cy: h * 0.5, w, h };
  }

  private worldToScreen(p: Vec2): { x: number; y: number } {
    const t = this.getTransform();
    return {
      x: t.cx + (p.x - this.panX) * t.scale,
      y: t.cy + (p.z - this.panZ) * t.scale,
    };
  }

  private screenToWorld(sx: number, sy: number): Vec2 {
    const t = this.getTransform();
    return {
      x: this.panX + (sx - t.cx) / t.scale,
      z: this.panZ + (sy - t.cy) / t.scale,
    };
  }

  private selectStation(st: StationBlock, focusOnMap = false): void {
    this.selectedStation = st;
    if (focusOnMap) {
      this.panX = (st.bounds.minX + st.bounds.maxX) * 0.5;
      this.panZ = (st.bounds.minZ + st.bounds.maxZ) * 0.5;
      this.zoom = Math.max(this.zoom, 1.9);
    }
    this.renderStationList();
    this.renderDetail();
    this.draw();
  }

  private renderStationList(): void {
    this.listEl.innerHTML = '';
    for (const st of this.layout.stations) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `map-st-item ${st.id === this.selectedStation.id ? 'active' : ''}`;
      btn.innerHTML = `<span class="map-st-num">${st.order}</span><span class="map-st-name">${st.shortName}</span>`;
      btn.addEventListener('click', () => this.selectStation(st, true));
      this.listEl.appendChild(btn);
    }
  }

  private renderDetail(): void {
    const st = this.selectedStation;
    const rows = Object.entries(st.measuredDimensions)
      .map(([k, v]) => {
        const lbl = DIM_LABELS[k] ?? k;
        const unit = k.includes('PhanTram') ? '%' : k.includes('Do') ? '°' : k.includes('Kmh') ? ' km/h' : ' m';
        const val = Number.isInteger(v) ? String(v) : v.toFixed(2).replace('.', ',');
        return `<div class="map-dim-row"><span>${lbl}</span><strong>${val}${unit}</strong></div>`;
      })
      .join('');

    this.detailEl.innerHTML = `
      <div class="map-det-head">
        <span class="map-det-badge">Bài ${st.order}</span>
        <h3>${st.name}</h3>
      </div>
      <div class="map-det-actions">
        <button type="button" class="hud-btn active" data-det="spawn">Đặt xe vào bài</button>
        <button type="button" class="hud-btn" data-det="fly">Bay camera tới xem</button>
      </div>
      <div class="map-dim-list">${rows}</div>
    `;

    (this.detailEl.querySelector('[data-det="spawn"]') as HTMLButtonElement).addEventListener('click', () => {
      this.close();
      this.actions.onSpawnAtStation(st);
    });
    (this.detailEl.querySelector('[data-det="fly"]') as HTMLButtonElement).addEventListener('click', () => {
      this.close();
      this.actions.onFlyToStation(st);
    });
  }

  private bindCanvasEvents(): void {
    window.addEventListener('resize', () => {
      if (this.open) {
        this.resizeCanvas();
        this.draw();
      }
    });

    this.canvas.addEventListener('pointerdown', (e) => {
      this.dragging = true;
      this.dragMoved = false;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
      this.canvas.setPointerCapture(e.pointerId);
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.dragging) return;
      const dx = e.clientX - this.lastMouseX;
      const dy = e.clientY - this.lastMouseY;
      if (Math.hypot(dx, dy) > 3) this.dragMoved = true;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
      const t = this.getTransform();
      this.panX -= dx / t.scale;
      this.panZ -= dy / t.scale;
      this.draw();
    });

    const endDrag = (e: PointerEvent): void => {
      if (!this.dragging) return;
      this.dragging = false;
      if (!this.dragMoved) {
        const rect = this.canvas.getBoundingClientRect();
        const wp = this.screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
        // Tìm bài được bấm trên sơ đồ
        let picked: StationBlock | null = null;
        for (const st of this.layout.stations) {
          if (
            wp.x >= st.bounds.minX - 2 &&
            wp.x <= st.bounds.maxX + 2 &&
            wp.z >= st.bounds.minZ - 2 &&
            wp.z <= st.bounds.maxZ + 2
          ) {
            picked = st;
            break;
          }
        }
        if (picked) this.selectStation(picked, false);
      }
    };

    this.canvas.addEventListener('pointerup', endDrag);
    this.canvas.addEventListener('pointercancel', () => {
      this.dragging = false;
    });

    this.canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
        this.zoom = Math.max(0.75, Math.min(4.8, this.zoom * factor));
        this.draw();
      },
      { passive: false },
    );
  }

  private draw(): void {
    const ctx = this.ctx;
    const t = this.getTransform();

    // Nền ngoài rào tối gọn
    ctx.fillStyle = '#0f1713';
    ctx.fillRect(0, 0, t.w, t.h);

    // Mặt nền trong hàng rào = sân đường lộ bê tông nhựa
    const fb = this.layout.fenceBounds;
    const fMin = this.worldToScreen({ x: fb.minX, z: fb.minZ });
    const fMax = this.worldToScreen({ x: fb.maxX, z: fb.maxZ });
    const isSvgLayout = this.layout.layoutKind === 'svg';
    ctx.fillStyle = '#252c36';
    ctx.fillRect(fMin.x, fMin.y, fMax.x - fMin.x, fMax.y - fMin.y);

    // Các sân nền bê tông chữ nhật (Bài 4, 7, 10, 11)
    ctx.fillStyle = isSvgLayout ? '#5a6575' : '#363f4c';
    for (const pad of this.layout.concretePads) {
      const pMin = this.worldToScreen({ x: pad.bounds.minX, z: pad.bounds.minZ });
      const pMax = this.worldToScreen({ x: pad.bounds.maxX, z: pad.bounds.maxZ });
      ctx.fillRect(pMin.x, pMin.y, pMax.x - pMin.x, pMax.y - pMin.y);
    }

    // Lưới tọa độ 10 m mờ
    ctx.strokeStyle = 'rgba(255,255,255,0.045)';
    ctx.lineWidth = 1;
    const wb = this.layout.worldBounds;
    for (let gx = Math.floor(wb.minX / 10) * 10; gx <= wb.maxX; gx += 10) {
      const p0 = this.worldToScreen({ x: gx, z: wb.minZ });
      const p1 = this.worldToScreen({ x: gx, z: wb.maxZ });
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }
    for (let gz = Math.floor(wb.minZ / 10) * 10; gz <= wb.maxZ; gz += 10) {
      const p0 = this.worldToScreen({ x: wb.minX, z: gz });
      const p1 = this.worldToScreen({ x: wb.maxX, z: gz });
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }

    const strokePoly = (pts: Vec2[], widthPx: number, color: string, dash: number[] = []): void => {
      if (pts.length < 2) return;
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(1, widthPx);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.setLineDash(dash);
      ctx.beginPath();
      pts.forEach((p, idx) => {
        const sp = this.worldToScreen(p);
        if (idx === 0) ctx.moveTo(sp.x, sp.y);
        else ctx.lineTo(sp.x, sp.y);
      });
      ctx.stroke();
      ctx.restore();
    };

    // 1. Mặt đường nhựa chính & các nhánh đa hạng (B/C/D/E)
    for (const r of this.layout.auxiliaryRoads) {
      strokePoly(r.points, r.width * t.scale, '#333b46');
    }
    for (const r of this.layout.roadSurfaces) {
      strokePoly(r.points, r.width * t.scale, '#3b424d');
    }

    // 1b. Nền bê tông dạng đa giác (4 đoạn đường chữ S trên sơ đồ SVG)
    if (this.layout.concretePolygons && this.layout.concretePolygons.length > 0) {
      for (const poly of this.layout.concretePolygons) {
        if (poly.outer.length < 3) continue;
        ctx.beginPath();
        for (const ring of [poly.outer, ...(poly.holes ?? [])]) {
          ring.forEach((p, idx) => {
            const s = this.worldToScreen(p);
            if (idx === 0) ctx.moveTo(s.x, s.y);
            else ctx.lineTo(s.x, s.y);
          });
          ctx.closePath();
        }
        ctx.fillStyle = '#6c7786';
        ctx.fill('evenodd');
      }
    }

    // 1c. Các đảo cỏ nổi viền vàng (vẽ đè trên nền nhựa giống độ cao 3D y=0,14 và sơ đồ SVG)
    for (const isl of this.layout.grassPolygons) {
      ctx.beginPath();
      for (const ring of [isl.outer, ...isl.holes]) {
        ring.forEach((p, idx) => {
          const s = this.worldToScreen(p);
          if (idx === 0) ctx.moveTo(s.x, s.y);
          else ctx.lineTo(s.x, s.y);
        });
        ctx.closePath();
      }
      ctx.fillStyle = '#24452b';
      ctx.fill('evenodd');
      ctx.strokeStyle = '#ca9a2e';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    // Bãi xe chờ góc Tây Nam
    const wl = this.layout.waitingLot;
    const wMin = this.worldToScreen({ x: wl.minX, z: wl.minZ });
    const wMax = this.worldToScreen({ x: wl.maxX, z: wl.maxZ });
    ctx.fillStyle = isSvgLayout ? 'rgba(30, 41, 59, 0.35)' : '#1d242e';
    ctx.fillRect(wMin.x, wMin.y, wMax.x - wMin.x, wMax.y - wMin.y);

    // Viền hàng rào chu vi sân
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.strokeRect(fMin.x, fMin.y, fMax.x - fMin.x, fMax.y - fMin.y);

    // Dốc 10% Bài 3 tô màu nổi nhẹ để dễ nhận diện trên sơ đồ
    const ramp = this.layout.ramp;
    const rampEnd = {
      x: ramp.startCenter.x + ramp.forward.x * (ramp.upLength + ramp.crestLength + ramp.downLength),
      z: ramp.startCenter.z + ramp.forward.z * (ramp.upLength + ramp.crestLength + ramp.downLength),
    };
    strokePoly([ramp.startCenter, rampEnd], ramp.roadWidth * t.scale, '#4b5563');

    // 1d. Vạch đi bộ (Bài 2 & 4 nhánh Ngã tư)
    for (const cw of this.layout.crosswalks) {
      const sp = this.worldToScreen(cw.center);
      const cwW = cw.roadWidth * t.scale;
      const cwD = cw.depth * t.scale;
      ctx.save();
      ctx.translate(sp.x, sp.y);
      ctx.rotate(-cw.yaw);
      const stripes = 5;
      const step = cwW / (stripes * 2 - 1);
      ctx.fillStyle = 'rgba(241, 245, 249, 0.8)';
      for (let i = 0; i < stripes; i++) {
        const sx = -cwW * 0.5 + i * step * 2;
        ctx.fillRect(sx, -cwD * 0.5, step, cwD);
      }
      ctx.restore();
    }

    // 2. Ô đỗ ghép dọc / ghép ngang
    for (const pz of this.layout.parkingZones) {
      ctx.save();
      ctx.fillStyle = 'rgba(56, 189, 248, 0.24)';
      ctx.beginPath();
      pz.corners.forEach((c, i) => {
        const sp = this.worldToScreen(c);
        if (i === 0) ctx.moveTo(sp.x, sp.y);
        else ctx.lineTo(sp.x, sp.y);
      });
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Vùng gạch chéo ngựa vằn phân luồng
    for (const hz of this.layout.hatchedZones) {
      const sp = this.worldToScreen(hz.center);
      const pw = hz.width * t.scale;
      const ph = hz.length * t.scale;
      ctx.save();
      ctx.translate(sp.x, sp.y);
      ctx.rotate(-hz.yaw);
      ctx.fillStyle = 'rgba(226, 232, 240, 0.16)';
      ctx.fillRect(-pw * 0.5, -ph * 0.5, pw, ph);
      ctx.strokeStyle = 'rgba(241, 245, 249, 0.55)';
      ctx.lineWidth = 1;
      ctx.strokeRect(-pw * 0.5, -ph * 0.5, pw, ph);
      ctx.restore();
    }

    // Vạch tim đường đứt khúc
    for (const dl of this.layout.dashedLines) {
      strokePoly(dl, Math.max(1, 0.14 * t.scale), 'rgba(226, 232, 240, 0.62)', [5, 5]);
    }

    // 3. Bó vỉa bê tông nổi & vạch giới hạn (cả nhánh chính + 4 cửa phân hạng B/C/D/E)
    for (const c of this.layout.auxiliaryCurbs) {
      strokePoly(c.points, Math.max(1.3, c.width * t.scale), 'rgba(214, 219, 226, 0.72)');
    }
    for (const c of this.layout.curbLines) {
      strokePoly(c.points, Math.max(1.2, c.width * t.scale), isSvgLayout ? 'rgba(234, 179, 8, 0.85)' : 'rgba(226, 232, 240, 0.85)');
    }
    for (const l of this.layout.auxiliaryMarkings) {
      const col = l.kind === 'wheel_track' ? '#fde047' : 'rgba(248, 250, 252, 0.65)';
      strokePoly(l.points, Math.max(1, l.width * t.scale), col);
    }
    for (const l of this.layout.limitLines) {
      const col = l.kind === 'center_divider' ? '#facc15' : l.kind === 'wheel_track' ? '#fde047' : '#f8fafc';
      strokePoly(l.points, Math.max(1.2, l.width * t.scale), col);
    }

    // Nhãn phân hạng cửa vào (B / C / D / E / 10) trên sơ đồ 2D
    ctx.save();
    ctx.font = '800 10.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const rt of this.layout.roadTexts) {
      if (rt.text.length > 6) continue;
      const sp = this.worldToScreen(rt.position);
      const tw = ctx.measureText(rt.text).width + 6;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
      ctx.fillRect(sp.x - tw * 0.5, sp.y - 7, tw, 14);
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(rt.text, sp.x, sp.y + 0.5);
    }
    ctx.restore();

    // 4. Vạch vàng canh dừng trước Bài 2, Bài 3, Bài 8
    for (const sg of this.layout.stopGuides) {
      const lx = Math.cos(sg.yaw) * sg.roadWidth * 0.48;
      const lz = -Math.sin(sg.yaw) * sg.roadWidth * 0.48;
      strokePoly(
        [
          { x: sg.center.x - lx, z: sg.center.z - lz },
          { x: sg.center.x + lx, z: sg.center.z + lz },
        ],
        Math.max(2, 0.28 * t.scale),
        '#facc15',
      );
    }

    // Vạch dừng trắng & cặp vạch dừng vàng-trắng ở ngã tư Bài 5
    for (const sl of this.layout.stopLines) {
      const lx = Math.cos(sl.yaw) * sl.roadWidth * 0.5;
      const lz = -Math.sin(sl.yaw) * sl.roadWidth * 0.5;
      strokePoly(
        [
          { x: sl.center.x - lx, z: sl.center.z - lz },
          { x: sl.center.x + lx, z: sl.center.z + lz },
        ],
        Math.max(2, sl.lineWidth * t.scale),
        sl.color === 'yellow' ? '#fde047' : '#ffffff',
      );
      if (sl.secondaryWhiteCenter) {
        strokePoly(
          [
            { x: sl.secondaryWhiteCenter.x - lx, z: sl.secondaryWhiteCenter.z - lz },
            { x: sl.secondaryWhiteCenter.x + lx, z: sl.secondaryWhiteCenter.z + lz },
          ],
          Math.max(2, sl.lineWidth * t.scale),
          '#ffffff',
        );
      }
    }
    for (const pole of this.layout.intersection.poles) {
      const sp = this.worldToScreen(pole.position);
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    const rail = this.layout.railCrossing;
    const rLx = Math.cos(rail.yaw) * (rail.roadWidth * 0.5 + 3);
    const rLz = -Math.sin(rail.yaw) * (rail.roadWidth * 0.5 + 3);
    const rFx = Math.sin(rail.yaw) * rail.railGauge * 0.5;
    const rFz = Math.cos(rail.yaw) * rail.railGauge * 0.5;
    for (const s of [-1, 1]) {
      strokePoly(
        [
          { x: rail.center.x + s * rFx - rLx, z: rail.center.z + s * rFz - rLz },
          { x: rail.center.x + s * rFx + rLx, z: rail.center.z + s * rFz + rLz },
        ],
        2,
        '#cbd5e1',
      );
    }

    // 5. Đường chạy mẫu xuyên suốt 11 bài
    strokePoly(this.layout.referenceLoop, 2, 'rgba(56, 189, 248, 0.85)', [6, 5]);

    // 6. Khung chọn bài đang xem
    const sel = this.selectedStation.bounds;
    const sMin = this.worldToScreen({ x: sel.minX, z: sel.minZ });
    const sMax = this.worldToScreen({ x: sel.maxX, z: sel.maxZ });
    ctx.save();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.strokeRect(sMin.x, sMin.y, sMax.x - sMin.x, sMax.y - sMin.y);
    ctx.restore();

    // 7. 5 vị trí tình huống nguy hiểm
    for (const hz of this.layout.hazardZones) {
      const sp = this.worldToScreen(hz.position);
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(sp.x, sp.y - 7);
      ctx.lineTo(sp.x + 7, sp.y + 6);
      ctx.lineTo(sp.x - 7, sp.y + 6);
      ctx.closePath();
      ctx.fill();
    }

    // 8. Kích thước (m) theo công thức QCVN nếu đang bật
    if (this.showDimensions) {
      ctx.save();
      ctx.font = '700 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const st of this.layout.stations) {
        for (const ann of st.annotations) {
          const a = this.worldToScreen(ann.a);
          const b = this.worldToScreen(ann.b);
          ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();

          const mx = (a.x + b.x) * 0.5;
          const my = (a.y + b.y) * 0.5;
          const tw = ctx.measureText(ann.label).width + 8;
          ctx.fillStyle = 'rgba(9, 13, 20, 0.88)';
          ctx.fillRect(mx - tw * 0.5, my - 8, tw, 16);
          ctx.fillStyle = '#fde047';
          ctx.fillText(ann.label, mx, my);
        }
      }
      ctx.restore();
    }

    // 9. Nhãn số & tên 11 bài
    for (const st of this.layout.stations) {
      const center = this.worldToScreen({
        x: (st.bounds.minX + st.bounds.maxX) * 0.5,
        z: (st.bounds.minZ + st.bounds.maxZ) * 0.5,
      });
      const isSel = st.id === this.selectedStation.id;
      ctx.save();
      ctx.beginPath();
      ctx.arc(center.x, center.y, isSel ? 13 : 11, 0, Math.PI * 2);
      ctx.fillStyle = isSel ? '#2563eb' : 'rgba(15, 23, 42, 0.92)';
      ctx.fill();
      ctx.strokeStyle = isSel ? '#93c5fd' : 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = '800 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(st.order), center.x, center.y + 0.5);

      ctx.font = '700 11px system-ui, sans-serif';
      const label = st.shortName;
      const lw = ctx.measureText(label).width + 8;
      ctx.fillStyle = 'rgba(11, 15, 23, 0.84)';
      ctx.fillRect(center.x - lw * 0.5, center.y + 14, lw, 16);
      ctx.fillStyle = isSel ? '#93c5fd' : '#e2e8f0';
      ctx.fillText(label, center.x, center.y + 22);
      ctx.restore();
    }

    // 10. Vị trí xe hiện tại
    if (this.vehicleState) {
      const sp = this.worldToScreen({ x: this.vehicleState.x, z: this.vehicleState.z });
      ctx.save();
      ctx.translate(sp.x, sp.y);
      // yaw=0 hướng +Z (xuống dưới trên màn hình), yaw=+PI/2 hướng +X (sang phải)
      ctx.rotate(-this.vehicleState.yaw);
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.moveTo(0, 10);
      ctx.lineTo(-6, -7);
      ctx.lineTo(6, -7);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
    }
  }
}
