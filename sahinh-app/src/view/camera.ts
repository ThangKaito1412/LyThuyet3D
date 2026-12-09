import * as THREE from 'three';
import type { CameraMode, GroundSampler, QuickLookDirection, VehicleSpec, VehicleState } from '../core/types';

/**
 * Hệ thống 5 góc máy chuẩn ETS2 (GĐ5 — mục 10):
 * - Phím 1: Ghế lái (buồng lái 3D thật, xoay đầu 360° bằng chuột/chạm + liếc nhanh Trái/Phải/Sau)
 * - Phím 2: Sau xe kiểu Euro Truck Simulator 2 (mặc định, bám mềm, tự xoay khi lùi, kéo xoay + lăn thu phóng)
 * - Phím 3: Nhìn thẳng từ trên xuống (nhấn lại phím 3 để đổi Xoay theo xe / Cố định hướng Bắc)
 * - Phím 4: Chéo trên cao (góc nhìn đài giám khảo sân sát hạch)
 * - Phím 5: Tự do 360° quanh xe (không tự trả góc, soi chi tiết thân xe, bánh xe & khoảng cách vạch)
 * Chuyển mượt giữa mọi góc máy trong ~0,3 giây kể cả FOV (62° trong buồng lái <-> 50° ngoài xe).
 */
export class CameraRig {
  private readonly camera: THREE.PerspectiveCamera;
  private mode: CameraMode = 2;
  private topNorthUp = false;

  // Trạng thái góc xoay tự do cho Góc 2 (Sau xe)
  private orbitYawOffset = 0;
  private orbitPitchOffset = 0;
  private chaseZoom = 6.2;
  private topZoom = 24;

  // Trạng thái xoay đầu cho Góc 1 (Ghế lái)
  private headYawOffset = 0;
  private headPitchOffset = -0.05;
  private quickLook: QuickLookDirection = 'center';

  // Trạng thái quỹ đạo tự do cho Góc 5 (Tự do 360°)
  private freeYaw = 0.72;
  private freePitch = 0.30;
  private freeDist = 6.4;

  private userDragging = false;
  private activePointerId: number | null = null;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private idleSinceDrag = 10;

  // Trạng thái làm mượt vị trí/điểm nhìn & góc hướng bám mềm
  private initialized = false;
  private smoothYaw = 0;
  private reverseBlend = 0;
  private currentFov = 50;
  private readonly curPos = new THREE.Vector3();
  private readonly curTarget = new THREE.Vector3();
  private readonly desiredPos = new THREE.Vector3();
  private readonly desiredTarget = new THREE.Vector3();

  // Trạng thái bay camera tới xem một bài từ sơ đồ (mục 5.3)
  private flyTarget: THREE.Vector3 | null = null;
  private flyYaw = 0.65;
  private flyPitch = 0.62;
  private flyDist = 26;

  private readonly domElement: HTMLElement;
  private readonly onModeChange?: (mode: CameraMode) => void;

  constructor(
    camera: THREE.PerspectiveCamera,
    domElement: HTMLElement,
    initialMode: CameraMode = 2,
    onModeChange?: (mode: CameraMode) => void,
  ) {
    this.camera = camera;
    this.domElement = domElement;
    this.mode = initialMode;
    this.currentFov = initialMode === 1 ? 62 : 50;
    this.camera.fov = this.currentFov;
    this.camera.updateProjectionMatrix();
    this.onModeChange = onModeChange;
    this.bindPointerEvents();
  }

  get currentMode(): CameraMode {
    return this.mode;
  }

  get isTopNorthUp(): boolean {
    return this.topNorthUp;
  }

  get isFlyingOverview(): boolean {
    return this.flyTarget !== null;
  }

  get currentQuickLook(): QuickLookDirection {
    return this.quickLook;
  }

  setMode(mode: CameraMode): void {
    const wasFlying = this.flyTarget !== null;
    this.flyTarget = null;
    if (this.mode === mode && !wasFlying) return;
    this.mode = mode;
    this.orbitYawOffset = 0;
    this.orbitPitchOffset = 0;
    this.quickLook = 'center';
    if (mode === 1) {
      this.headYawOffset = 0;
      this.headPitchOffset = -0.05;
    }
    this.onModeChange?.(mode);
  }

  setQuickLook(dir: QuickLookDirection): void {
    if (this.mode !== 1) {
      this.setMode(1);
    }
    this.quickLook = this.quickLook === dir && dir !== 'center' ? 'center' : dir;
    if (this.quickLook === 'center') {
      this.headYawOffset = 0;
      this.headPitchOffset = -0.05;
    } else if (this.quickLook === 'left') {
      this.headYawOffset = 1.12;
      this.headPitchOffset = -0.06;
    } else if (this.quickLook === 'right') {
      this.headYawOffset = -1.12;
      this.headPitchOffset = -0.08;
    } else {
      // Ngoái đầu nhìn qua kính hậu
      this.headYawOffset = -2.65;
      this.headPitchOffset = -0.04;
    }
    this.idleSinceDrag = 0;
  }

  flyToTarget(x: number, y: number, z: number, radius = 14): void {
    this.flyTarget = new THREE.Vector3(x, y, z);
    this.flyYaw = 0.65;
    this.flyPitch = 0.66;
    this.flyDist = Math.max(18, Math.min(54, radius * 1.95));
  }

  clearFlyTarget(): void {
    this.flyTarget = null;
  }

  toggleTopOrientation(): boolean {
    this.topNorthUp = !this.topNorthUp;
    return this.topNorthUp;
  }

  snapToVehicle(state: VehicleState, spec: VehicleSpec, ground: GroundSampler): void {
    this.flyTarget = null;
    this.smoothYaw = state.yaw;
    this.reverseBlend = 0;
    this.computeDesired(state, spec, ground, 1 / 60);
    this.curPos.copy(this.desiredPos);
    this.curTarget.copy(this.desiredTarget);
    this.currentFov = this.mode === 1 ? 62 : 50;
    this.camera.fov = this.currentFov;
    this.camera.updateProjectionMatrix();
    this.camera.position.copy(this.curPos);
    this.camera.lookAt(this.curTarget);
    this.initialized = true;
  }

  update(dt: number, state: VehicleState, spec: VehicleSpec, ground: GroundSampler): void {
    const safeDt = Math.min(Math.max(dt, 0.001), 0.1);
    if (!this.initialized) {
      this.snapToVehicle(state, spec, ground);
      return;
    }

    // Nội suy FOV mượt (~0.3s) giữa buồng lái (62°) và ngoài xe (50°)
    const desiredFov = this.flyTarget ? 48 : this.mode === 1 ? 62 : this.mode === 5 ? 48 : 50;
    if (Math.abs(desiredFov - this.currentFov) > 0.05) {
      this.currentFov += (desiredFov - this.currentFov) * (1 - Math.exp(-10 * safeDt));
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    if (this.flyTarget) {
      const horiz = Math.cos(this.flyPitch) * this.flyDist;
      const elev = Math.sin(this.flyPitch) * this.flyDist;
      this.desiredTarget.copy(this.flyTarget);
      this.desiredPos.set(
        this.flyTarget.x + Math.sin(this.flyYaw) * horiz,
        this.flyTarget.y + Math.max(4, elev),
        this.flyTarget.z + Math.cos(this.flyYaw) * horiz,
      );
      const blend = 1 - Math.exp(-8.5 * safeDt);
      this.curPos.lerp(this.desiredPos, blend);
      this.curTarget.lerp(this.desiredTarget, blend);
      this.camera.position.copy(this.curPos);
      this.camera.lookAt(this.curTarget);
      return;
    }

    if (!this.userDragging) {
      this.idleSinceDrag += safeDt;
      if (this.mode === 2 && this.idleSinceDrag > 1.2 && Math.abs(state.speed) > 0.25) {
        const rec = 1 - Math.exp(-2.4 * safeDt);
        this.orbitYawOffset *= 1 - rec;
        this.orbitPitchOffset *= 1 - rec;
      }
      if (
        this.mode === 1 &&
        this.quickLook === 'center' &&
        this.idleSinceDrag > 2.0 &&
        Math.abs(state.speed) > 0.4
      ) {
        const rec = 1 - Math.exp(-3.0 * safeDt);
        this.headYawOffset *= 1 - rec;
        this.headPitchOffset += (-0.05 - this.headPitchOffset) * rec;
      }
    }

    const yawDiff = wrapAngle(state.yaw - this.smoothYaw);
    this.smoothYaw = wrapAngle(this.smoothYaw + yawDiff * (1 - Math.exp(-7.2 * safeDt)));

    const inReverse =
      (state.transmission === 'MT' && state.manualGear === -1) ||
      (state.transmission === 'AT' && state.autoSelector === 'R');
    const targetRev = inReverse ? 1 : 0;
    this.reverseBlend += (targetRev - this.reverseBlend) * (1 - Math.exp(-4.5 * safeDt));

    this.computeDesired(state, spec, ground, safeDt);

    // Trong buồng lái bám thật chặt vào vị trí mắt xe để không bao giờ giật lùi xuyên vào ghế!
    const posLambda = this.mode === 1 ? 26.0 : 10.5;
    const tgtLambda = this.mode === 1 ? 14.0 : 10.5;
    const posBlend = 1 - Math.exp(-posLambda * safeDt);
    const tgtBlend = 1 - Math.exp(-tgtLambda * safeDt);

    this.curPos.lerp(this.desiredPos, posBlend);
    this.curTarget.lerp(this.desiredTarget, tgtBlend);

    if (this.mode !== 1) {
      const groundY = ground.heightAt(this.curPos.x, this.curPos.z);
      if (this.curPos.y < groundY + 0.55) {
        this.curPos.y = groundY + 0.55;
      }
    }

    this.camera.position.copy(this.curPos);
    this.camera.lookAt(this.curTarget);
  }

  private computeDesired(
    state: VehicleState,
    spec: VehicleSpec,
    ground: GroundSampler,
    _dt: number,
  ): void {
    const dim = spec.dimensions;
    const centerFwd = dim.wheelbase * 0.5;
    const sinY = Math.sin(state.yaw);
    const cosY = Math.cos(state.yaw);
    const carCenterX = state.x + sinY * centerFwd;
    const carCenterZ = state.z + cosY * centerFwd;
    const carY = state.y;

    if (this.mode === 1) {
      // Phím 1: Ghế lái trong buồng lái 3D (mắt đặt đúng ghế trái +X = 0.35m, cao 1.18m, z = L - 1.46m)
      const localEyeX = 0.35;
      const localEyeY = 1.185;
      const localEyeZ = dim.wheelbase - 1.46;

      // Chuyển vị trí mắt cục bộ sang tọa độ thế giới theo yaw & pitch thực tế của thân xe
      const totalPitch = state.pitch + state.visualPitchOffset * 0.65;
      const cosP = Math.cos(totalPitch);
      const sinP = Math.sin(totalPitch);

      const pitchedZ = localEyeZ * cosP - localEyeY * sinP;
      const pitchedY = localEyeZ * sinP + localEyeY * cosP;

      const worldEyeX = state.x + localEyeX * cosY + pitchedZ * sinY;
      const worldEyeZ = state.z - localEyeX * sinY + pitchedZ * cosY;
      const worldEyeY = carY + pitchedY;

      this.desiredPos.set(worldEyeX, worldEyeY, worldEyeZ);

      // Hướng nhìn đầu người lái (xoay ngang ±160° + cúi/ngẩng)
      const lookYaw = state.yaw + this.headYawOffset;
      const lookPitch = totalPitch + this.headPitchOffset;
      const lookDist = 12.0;
      const horiz = Math.cos(lookPitch) * lookDist;
      this.desiredTarget.set(
        worldEyeX + Math.sin(lookYaw) * horiz,
        worldEyeY + Math.sin(lookPitch) * lookDist,
        worldEyeZ + Math.cos(lookYaw) * horiz,
      );
      return;
    }

    if (this.mode === 2) {
      // Phím 2: Sau xe kiểu ETS2 — xe chiếm nửa dưới khung hình, chân trời ~1/4 trên
      const lengthBonus = Math.max(0, (dim.length - 4.5) * 0.85);
      const dist = this.chaseZoom + lengthBonus;
      const baseHeight = dim.height + 0.86 + this.orbitPitchOffset * 2.8;

      const steerBias = -state.steerRad * 0.22;
      const camYaw = this.smoothYaw + Math.PI * this.reverseBlend + this.orbitYawOffset + steerBias;

      const backX = Math.sin(camYaw);
      const backZ = Math.cos(camYaw);

      const px = carCenterX - backX * dist;
      const pz = carCenterZ - backZ * dist;
      const py = Math.max(carY + baseHeight, ground.heightAt(px, pz) + 0.8);

      this.desiredPos.set(px, py, pz);
      const lookAhead = (1 - 2 * this.reverseBlend) * 3.8;
      this.desiredTarget.set(
        carCenterX + Math.sin(this.smoothYaw) * lookAhead,
        carY + dim.height * 0.82,
        carCenterZ + Math.cos(this.smoothYaw) * lookAhead,
      );
      return;
    }

    if (this.mode === 3) {
      // Phím 3: Nhìn thẳng từ trên xuống
      const heading = this.topNorthUp ? 0 : this.smoothYaw;
      this.desiredPos.set(
        carCenterX - Math.sin(heading) * 0.25,
        carY + this.topZoom,
        carCenterZ - Math.cos(heading) * 0.25,
      );
      this.desiredTarget.set(carCenterX, carY, carCenterZ);
      return;
    }

    if (this.mode === 4) {
      // Phím 4: Chéo trên cao như camera quan sát sân sát hạch
      const diagYaw = this.smoothYaw + 0.65;
      this.desiredPos.set(
        carCenterX - Math.sin(diagYaw) * 16.5,
        carY + 13.5,
        carCenterZ - Math.cos(diagYaw) * 16.5,
      );
      this.desiredTarget.set(
        carCenterX + sinY * 2.5,
        carY + 0.6,
        carCenterZ + cosY * 2.5,
      );
      return;
    }

    // Phím 5: Tự do xoay 360° quanh xe (không tự trả góc)
    const worldOrbitYaw = state.yaw + this.freeYaw;
    const horiz = Math.cos(this.freePitch) * this.freeDist;
    const elev = Math.sin(this.freePitch) * this.freeDist;
    this.desiredPos.set(
      carCenterX + Math.sin(worldOrbitYaw) * horiz,
      carY + 0.85 + elev,
      carCenterZ + Math.cos(worldOrbitYaw) * horiz,
    );
    this.desiredTarget.set(carCenterX, carY + 0.82, carCenterZ);
  }

  private bindPointerEvents(): void {
    this.domElement.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
    this.domElement.addEventListener('wheel', this.onWheel, { passive: false });
  }

  dispose(): void {
    this.domElement.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    this.domElement.removeEventListener('wheel', this.onWheel);
  }

  private readonly onPointerDown = (e: PointerEvent): void => {
    if (this.activePointerId !== null) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    this.activePointerId = e.pointerId;
    this.userDragging = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.idleSinceDrag = 0;
  };

  private readonly onPointerMove = (e: PointerEvent): void => {
    if (!this.userDragging || e.pointerId !== this.activePointerId) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.idleSinceDrag = 0;

    if (this.flyTarget) {
      this.flyYaw = wrapAngle(this.flyYaw - dx * 0.006);
      this.flyPitch = Math.max(0.28, Math.min(1.42, this.flyPitch + dy * 0.005));
      return;
    }

    if (this.mode === 1) {
      this.quickLook = 'center';
      this.headYawOffset = Math.max(-2.75, Math.min(2.75, this.headYawOffset - dx * 0.0055));
      this.headPitchOffset = Math.max(-0.48, Math.min(0.42, this.headPitchOffset - dy * 0.0045));
      return;
    }

    if (this.mode === 2) {
      this.orbitYawOffset = wrapAngle(this.orbitYawOffset - dx * 0.006);
      this.orbitPitchOffset = Math.max(-0.35, Math.min(1.1, this.orbitPitchOffset + dy * 0.005));
      return;
    }

    if (this.mode === 5) {
      this.freeYaw = wrapAngle(this.freeYaw - dx * 0.0065);
      this.freePitch = Math.max(0.06, Math.min(1.36, this.freePitch + dy * 0.0055));
    }
  };

  private readonly onPointerUp = (e: PointerEvent): void => {
    if (e.pointerId !== this.activePointerId) return;
    this.userDragging = false;
    this.activePointerId = null;
  };

  private readonly onWheel = (e: WheelEvent): void => {
    e.preventDefault();
    const delta = Math.sign(e.deltaY);
    if (this.flyTarget) {
      this.flyDist = Math.max(12, Math.min(72, this.flyDist + delta * 2.5));
      return;
    }
    if (this.mode === 2) {
      this.chaseZoom = Math.max(4.4, Math.min(13, this.chaseZoom + delta * 0.6));
    } else if (this.mode === 3) {
      this.topZoom = Math.max(12, Math.min(58, this.topZoom + delta * 2.4));
    } else if (this.mode === 5) {
      this.freeDist = Math.max(3.6, Math.min(28, this.freeDist + delta * 0.8));
    }
  };
}

function wrapAngle(a: number): number {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}
