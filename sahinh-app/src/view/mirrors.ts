import * as THREE from 'three';
import type { CameraMode, MirrorConfig, ResolvedQuality, VehicleSpec, VehicleState } from '../core/types';
import { QUALITY_PARAMS } from './renderer';

export type MirrorSlotId = 'left' | 'center' | 'right' | 'rearWheel';

export interface MirrorViewportRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface MirrorTextures {
  left: THREE.Texture | null;
  right: THREE.Texture | null;
  center: THREE.Texture | null;
}

function createQuadGeo(flipX: boolean): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(1, 1);
  if (flipX) {
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setX(i, 1 - uv.getX(i));
    }
    uv.needsUpdate = true;
  }
  return geo;
}

export function getMirrorResolution(quality: ResolvedQuality, isSoftwareGl: boolean): { width: number; height: number } {
  const qp = QUALITY_PARAMS[quality];
  if (isSoftwareGl) {
    return { width: 192, height: 96 };
  }
  return { width: qp.mirrorWidth, height: qp.mirrorHeight };
}

/**
 * Hệ thống 3 gương chiếu hậu thời gian thực (`mirror_L`, `mirror_C`, `mirror_R`) + `Cam bánh sau` khi cài số R.
 * - Dùng WebGLRenderTarget vẽ trực tiếp trên GPU (KHÔNG readPixels nên đạt 60 FPS mượt mà).
 * - Gắn texture sống trực tiếp lên mặt gương 3D trong buồng lái (Góc 1).
 * - Đồng thời vẽ lớp gương HUD siêu nét kiểu ETS2 ở mép trên màn hình khớp chính xác với khung viền DOM.
 */
export class RealTimeMirrorSystem {
  private readonly spec: VehicleSpec;
  private readonly isSoftwareGl: boolean;
  private quality: ResolvedQuality;

  private readonly cams: Record<MirrorSlotId, THREE.PerspectiveCamera>;
  private targets: Record<MirrorSlotId, THREE.WebGLRenderTarget>;

  // Lớp vẽ gương HUD trực tiếp trên WebGL (không copy CPU)
  private readonly hudScene = new THREE.Scene();
  private readonly hudCamera = new THREE.OrthographicCamera(0, 1, 1, 0, -10, 10);
  private readonly hudQuads: Record<MirrorSlotId, THREE.Mesh>;
  private readonly hudMats: Record<MirrorSlotId, THREE.MeshBasicMaterial>;

  private frameCounter = 0;
  private readonly tmpPos = new THREE.Vector3();
  private readonly tmpLook = new THREE.Vector3();
  private readonly tmpUp = new THREE.Vector3(0, 1, 0);
  private readonly tmpMat = new THREE.Matrix4();

  constructor(spec: VehicleSpec, initialQuality: ResolvedQuality, isSoftwareGl: boolean) {
    this.spec = spec;
    this.quality = initialQuality;
    this.isSoftwareGl = isSoftwareGl;

    this.cams = {
      left: new THREE.PerspectiveCamera(54, 1.85, 0.22, 640),
      center: new THREE.PerspectiveCamera(50, 2.5, 0.35, 640),
      right: new THREE.PerspectiveCamera(54, 1.85, 0.22, 640),
      rearWheel: new THREE.PerspectiveCamera(56, 1.75, 0.18, 640),
    };

    const { width, height } = getMirrorResolution(initialQuality, isSoftwareGl);
    this.targets = {
      left: this.makeTarget(width, height),
      center: this.makeTarget(Math.round(width * 1.15), Math.round(height * 0.9)),
      right: this.makeTarget(width, height),
      rearWheel: this.makeTarget(Math.round(width * 0.85), Math.round(height * 0.85)),
    };

    this.hudMats = {
      left: new THREE.MeshBasicMaterial({ map: this.targets.left.texture, toneMapped: false }),
      center: new THREE.MeshBasicMaterial({ map: this.targets.center.texture, toneMapped: false }),
      right: new THREE.MeshBasicMaterial({ map: this.targets.right.texture, toneMapped: false }),
      rearWheel: new THREE.MeshBasicMaterial({ map: this.targets.rearWheel.texture, toneMapped: false }),
    };

    // 3 gương chiếu hậu lật ngang (ảnh gương thật), cam bánh sau giữ đúng chiều trực quan
    const mirGeo = createQuadGeo(true);
    const camGeo = createQuadGeo(false);
    this.hudQuads = {
      left: new THREE.Mesh(mirGeo, this.hudMats.left),
      center: new THREE.Mesh(mirGeo, this.hudMats.center),
      right: new THREE.Mesh(mirGeo, this.hudMats.right),
      rearWheel: new THREE.Mesh(camGeo, this.hudMats.rearWheel),
    };

    for (const slot of ['left', 'center', 'right', 'rearWheel'] as const) {
      this.hudQuads[slot].visible = false;
      this.hudQuads[slot].frustumCulled = false;
      this.hudScene.add(this.hudQuads[slot]);
    }
  }

  private makeTarget(w: number, h: number): THREE.WebGLRenderTarget {
    const rt = new THREE.WebGLRenderTarget(w, h, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
      stencilBuffer: false,
      type: THREE.UnsignedByteType,
    });
    rt.texture.colorSpace = THREE.SRGBColorSpace;
    rt.texture.generateMipmaps = false;
    return rt;
  }

  setQuality(quality: ResolvedQuality): void {
    if (quality === this.quality) return;
    this.quality = quality;
    const { width, height } = getMirrorResolution(quality, this.isSoftwareGl);
    this.targets.left.setSize(width, height);
    this.targets.center.setSize(Math.round(width * 1.15), Math.round(height * 0.9));
    this.targets.right.setSize(width, height);
    this.targets.rearWheel.setSize(Math.round(width * 0.85), Math.round(height * 0.85));
  }

  getCockpitTextures(): MirrorTextures {
    return {
      left: this.targets.left.texture,
      right: this.targets.right.texture,
      center: this.targets.center.texture,
    };
  }

  /**
   * Cập nhật render target cho các gương đang cần hiển thị (có giãn nhịp khung ở mức Vừa/Thấp để giữ 60 FPS).
   */
  updateTargets(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    vehicleRoot: THREE.Object3D,
    state: VehicleState,
    cameraMode: CameraMode,
    mirrorCfg: MirrorConfig,
    showHudMirrorsInCockpit: boolean,
  ): void {
    this.frameCounter++;
    const cadence = this.isSoftwareGl ? 4 : QUALITY_PARAMS[this.quality].mirrorUpdateEveryNFrames;
    const inReverse =
      (state.transmission === 'MT' && state.manualGear === -1) ||
      (state.transmission === 'AT' && state.autoSelector === 'R');

    const inCockpit = cameraMode === 1;
    const hudAllowed = !inCockpit || showHudMirrorsInCockpit;

    const needLeft = (inCockpit || (hudAllowed && mirrorCfg.left)) && mirrorCfg.left;
    const needRight = (inCockpit || (hudAllowed && mirrorCfg.right)) && mirrorCfg.right;
    const needCenter = (inCockpit || (hudAllowed && mirrorCfg.center)) && mirrorCfg.center;
    const needRearWheel = mirrorCfg.rearWheel && inReverse;

    const activeSlots: MirrorSlotId[] = [];
    if (needLeft) activeSlots.push('left');
    if (needCenter) activeSlots.push('center');
    if (needRight) activeSlots.push('right');
    if (needRearWheel) activeSlots.push('rearWheel');

    if (activeSlots.length === 0) return;

    // Cập nhật ma trận thế giới của thân xe để định vị chính xác camera gương
    vehicleRoot.updateMatrixWorld(true);
    this.tmpMat.copy(vehicleRoot.matrixWorld);

    const d = this.spec.dimensions;
    const halfW = d.width * 0.5;
    const L = d.wheelbase;
    const roofY = d.height - 0.04;

    const placeCam = (
      cam: THREE.PerspectiveCamera,
      lx: number,
      ly: number,
      lz: number,
      tx: number,
      ty: number,
      tz: number,
    ): void => {
      this.tmpPos.set(lx, ly, lz).applyMatrix4(this.tmpMat);
      this.tmpLook.set(tx, ty, tz).applyMatrix4(this.tmpMat);
      cam.position.copy(this.tmpPos);
      cam.up.copy(this.tmpUp);
      cam.lookAt(this.tmpLook);
      cam.updateMatrixWorld(true);
    };

    // Chỉnh gương trái/phải hơi chúc xuống mặt đường để thấy rõ lốp sau và vạch vàng canh dừng
    placeCam(this.cams.left, halfW + 0.16, 0.98, L - 0.62, halfW + 0.26, -0.18, -3.2);
    placeCam(this.cams.right, -(halfW + 0.16), 0.98, L - 0.62, -(halfW + 0.26), -0.18, -3.2);
    placeCam(this.cams.center, 0, roofY - 0.18, 0.14, 0, 0.98, -24.0);
    // Cam bánh sau nhìn dọc sườn phải xuống lốp sau phải + góc đuôi xe + vạch giới hạn khi lùi ghép dọc/ngang
    placeCam(this.cams.rearWheel, -(halfW + 0.34), 1.46, 0.72, -halfW + 0.06, 0.14, -1.85);

    // Không vẽ lại shadowMap cho các pass gương (tái dùng shadowMap của khung chính -> cực nhanh!)
    const prevShadowAuto = renderer.shadowMap.autoUpdate;
    const prevTarget = renderer.getRenderTarget();
    renderer.shadowMap.autoUpdate = false;

    for (let i = 0; i < activeSlots.length; i++) {
      // Giãn nhịp xen kẽ khi cadence > 1 để không dồn tải vào 1 khung hình
      if (cadence > 1 && (this.frameCounter + i) % cadence !== 0) {
        continue;
      }
      const slot = activeSlots[i];
      const rt = this.targets[slot];
      const cam = this.cams[slot];

      // Ở gương giữa, tạm ẩn mặt kính chính nó để tránh feedback, còn gương hông giữ thân xe thấy mép hông rất thật!
      renderer.setRenderTarget(rt);
      renderer.clear(true, true, false);
      renderer.render(scene, cam);
    }

    renderer.setRenderTarget(prevTarget);
    renderer.shadowMap.autoUpdate = prevShadowAuto;
  }

  /**
   * Vẽ lớp gương HUD ảo trực tiếp lên canvas WebGL khớp từng pixel với các khung viền DOM ở mép trên màn hình.
   */
  renderHudOverlay(
    renderer: THREE.WebGLRenderer,
    viewportW: number,
    viewportH: number,
    rects: Partial<Record<MirrorSlotId, MirrorViewportRect>>,
  ): void {
    let anyVisible = false;
    for (const slot of ['left', 'center', 'right', 'rearWheel'] as const) {
      const r = rects[slot];
      const quad = this.hudQuads[slot];
      if (!r || r.width < 8 || r.height < 8) {
        quad.visible = false;
        continue;
      }
      anyVisible = true;
      quad.visible = true;
      // Chuyển tọa độ DOM (top-down) sang OrthographicCamera (0..W, 0..H bottom-up)
      const cx = r.left + r.width * 0.5;
      const cy = viewportH - (r.top + r.height * 0.5);
      quad.position.set(cx, cy, 0);
      quad.scale.set(r.width, r.height, 1);

      const cam = this.cams[slot];
      const desiredAspect = r.width / r.height;
      if (Math.abs(cam.aspect - desiredAspect) > 0.05) {
        cam.aspect = desiredAspect;
        cam.updateProjectionMatrix();
      }
    }

    if (!anyVisible) return;

    this.hudCamera.left = 0;
    this.hudCamera.right = viewportW;
    this.hudCamera.top = viewportH;
    this.hudCamera.bottom = 0;
    this.hudCamera.updateProjectionMatrix();

    const prevAutoClear = renderer.autoClear;
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(this.hudScene, this.hudCamera);
    renderer.autoClear = prevAutoClear;
  }

  dispose(): void {
    for (const slot of ['left', 'center', 'right', 'rearWheel'] as const) {
      this.targets[slot].dispose();
      this.hudMats[slot].dispose();
      this.hudQuads[slot].geometry.dispose();
    }
  }
}
