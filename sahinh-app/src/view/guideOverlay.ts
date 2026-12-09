import * as THREE from 'three';
import type { VehicleSpec, VehicleState } from '../core/types';
import type { CourseLayout, StationId, Vec2 } from '../course/types';
import { getStationGuideData } from '../auto/referencePath';

/**
 * Lớp hiển thị dẫn đường 3D (GĐ4 — mục 9.1, 9.2, 9.3):
 * - Dải dẫn đường màu xanh lá mềm trên mặt sân cho bài đang chọn (Xem mẫu & Tập có thầy).
 * - Khung nhấn vạch dừng mục tiêu khi ở chế độ Tập có thầy.
 * - Vệt dự đoán quỹ đạo 4 bánh xe (Ackermann thật, tiến hoặc lùi theo số đang gài) — TỰ ĐỘNG ẨN khi ở Thi thử!
 */
export class GuideOverlayRig {
  readonly root = new THREE.Group();
  private readonly layout: CourseLayout;
  private readonly spec: VehicleSpec;

  private readonly guideGroup = new THREE.Group();
  private readonly guideRibbonMat: THREE.MeshBasicMaterial;
  private readonly stopTargetMat: THREE.MeshBasicMaterial;
  private guideDisposables: THREE.BufferGeometry[] = [];
  private activeGuideKey = '';

  private readonly trajGroup = new THREE.Group();
  private readonly trajLines: THREE.Line[] = [];
  private readonly trajPosAttrs: THREE.BufferAttribute[] = [];
  private readonly trajMatFront: THREE.LineBasicMaterial;
  private readonly trajMatRear: THREE.LineBasicMaterial;
  private readonly trajSampleCount = 22;

  constructor(layout: CourseLayout, spec: VehicleSpec) {
    this.layout = layout;
    this.spec = spec;
    this.root.name = 'guide_overlay_rig';

    this.guideRibbonMat = new THREE.MeshBasicMaterial({
      color: 0x22c55e,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.stopTargetMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    this.trajMatFront = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.85,
    });
    this.trajMatRear = new THREE.LineBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.72,
    });

    // 4 đường quỹ đạo dự đoán cho FL, FR, RL, RR
    for (let i = 0; i < 4; i++) {
      const arr = new Float32Array(this.trajSampleCount * 3);
      const attr = new THREE.BufferAttribute(arr, 3);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', attr);
      const mat = i < 2 ? this.trajMatFront : this.trajMatRear;
      const line = new THREE.Line(geo, mat);
      line.frustumCulled = false;
      this.trajGroup.add(line);
      this.trajLines.push(line);
      this.trajPosAttrs.push(attr);
    }

    this.root.add(this.guideGroup, this.trajGroup);
  }

  private clearGuideMeshes(): void {
    while (this.guideGroup.children.length > 0) {
      this.guideGroup.remove(this.guideGroup.children[0]);
    }
    for (const g of this.guideDisposables) {
      g.dispose();
    }
    this.guideDisposables = [];
  }

  private buildRibbonGeometry(pts: Vec2[], width: number): THREE.BufferGeometry {
    const positions: number[] = [];
    const indices: number[] = [];
    const hw = width * 0.5;
    for (let i = 0; i < pts.length; i++) {
      const pPrev = pts[Math.max(0, i - 1)];
      const pNext = pts[Math.min(pts.length - 1, i + 1)];
      const dx = pNext.x - pPrev.x;
      const dz = pNext.z - pPrev.z;
      const len = Math.hypot(dx, dz) || 1;
      const lx = dz / len;
      const lz = -dx / len;
      const xL = pts[i].x + lx * hw;
      const zL = pts[i].z + lz * hw;
      const xR = pts[i].x - lx * hw;
      const zR = pts[i].z - lz * hw;
      const yL = this.layout.ground.heightAt(xL, zL) + 0.04;
      const yR = this.layout.ground.heightAt(xR, zR) + 0.04;
      positions.push(xL, yL, zL, xR, yR, zR);
      if (i > 0) {
        const a = (i - 1) * 2;
        indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    return geo;
  }

  setGuide(visible: boolean, stationId: StationId, passIndex: 1 | 2 | 3 | 4 = 1): void {
    this.guideGroup.visible = visible;
    if (!visible) return;

    const key = `${stationId}:${passIndex}`;
    if (key === this.activeGuideKey) return;
    this.activeGuideKey = key;

    this.clearGuideMeshes();
    const data = getStationGuideData(this.layout, this.spec, stationId, passIndex);
    if (data.path.length >= 2) {
      const ribbonGeo = this.buildRibbonGeometry(data.path, 0.42);
      const ribbonMesh = new THREE.Mesh(ribbonGeo, this.guideRibbonMat);
      this.guideGroup.add(ribbonMesh);
      this.guideDisposables.push(ribbonGeo);
    }

    if (data.stopTargetCenter) {
      const c = data.stopTargetCenter;
      const gy = this.layout.ground.heightAt(c.x, c.z) + 0.048;
      const targetGeo = new THREE.PlaneGeometry(data.stopTargetWidth, 0.5);
      targetGeo.rotateX(-Math.PI / 2);
      const targetMesh = new THREE.Mesh(targetGeo, this.stopTargetMat);
      targetMesh.position.set(c.x, gy, c.z);
      targetMesh.rotation.y = data.stopTargetYaw;
      this.guideGroup.add(targetMesh);
      this.guideDisposables.push(targetGeo);
    }
  }

  /**
   * Cập nhật 4 vệt dự đoán quỹ đạo bánh xe (FL, FR, RL, RR) theo đúng động học 2 bánh.
   * Tự động đổi chiều tiến/lùi khi cài số R.
   */
  updateTrajectory(visible: boolean, state: VehicleState): void {
    this.trajGroup.visible = visible;
    if (!visible) return;

    const dim = this.spec.dimensions;
    const isRev =
      (state.transmission === 'AT' && state.autoSelector === 'R') ||
      (state.transmission === 'MT' && state.manualGear === -1);
    const dir = isRev ? -1 : 1;

    const arcLen = 4.6;
    const ds = arcLen / (this.trajSampleCount - 1);
    const tanSteer = Math.tan(state.steerRad);
    const dYawStep = (dir * ds * tanSteer) / dim.wheelbase;

    const wheelOffsets: [number, number][] = [
      [dim.wheelbase, dim.frontTrack * 0.5], // FL
      [dim.wheelbase, -dim.frontTrack * 0.5], // FR
      [0, dim.rearTrack * 0.5], // RL
      [0, -dim.rearTrack * 0.5], // RR
    ];

    let rx = state.x;
    let rz = state.z;
    let yaw = state.yaw;

    for (let k = 0; k < this.trajSampleCount; k++) {
      const fx = Math.sin(yaw);
      const fz = Math.cos(yaw);
      const lx = Math.cos(yaw);
      const lz = -Math.sin(yaw);

      for (let w = 0; w < 4; w++) {
        const [uOff, vOff] = wheelOffsets[w];
        const wx = rx + fx * uOff + lx * vOff;
        const wz = rz + fz * uOff + lz * vOff;
        const wy = this.layout.ground.heightAt(wx, wz) + 0.055;
        this.trajPosAttrs[w].setXYZ(k, wx, wy, wz);
      }

      const midYaw = yaw + 0.5 * dYawStep;
      rx += dir * ds * Math.sin(midYaw);
      rz += dir * ds * Math.cos(midYaw);
      yaw += dYawStep;
    }

    for (let w = 0; w < 4; w++) {
      this.trajPosAttrs[w].needsUpdate = true;
    }
  }

  dispose(): void {
    this.clearGuideMeshes();
    for (const l of this.trajLines) {
      l.geometry.dispose();
    }
    this.guideRibbonMat.dispose();
    this.stopTargetMat.dispose();
    this.trajMatFront.dispose();
    this.trajMatRear.dispose();
  }
}
