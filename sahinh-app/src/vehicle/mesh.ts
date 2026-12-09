import * as THREE from 'three';
import type { VehicleSpec, VehicleState } from '../core/types';
import { buildCockpitMesh, type CockpitExamTelemetry } from './cockpitMesh';
import { mergeStaticMeshesByMaterial } from '../view/meshBatcher';

export interface VehicleRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  steeringWheel: THREE.Object3D;
  mirrorLGlass: THREE.Mesh;
  mirrorRGlass: THREE.Mesh;
  mirrorCGlass: THREE.Mesh;
  cockpitInteractables: THREE.Object3D[];
  wheels: {
    FL: { pivot: THREE.Group; spin: THREE.Group };
    FR: { pivot: THREE.Group; spin: THREE.Group };
    RL: { pivot: THREE.Group; spin: THREE.Group };
    RR: { pivot: THREE.Group; spin: THREE.Group };
  };
  setCockpitMode(isCockpit: boolean): void;
  setHeadlightsActive(active: boolean): void;
  setMirrorTextures(left: THREE.Texture | null, right: THREE.Texture | null, center: THREE.Texture | null): void;
  setRoofLamp(mode: 'idle' | 'ready' | 'testing' | 'hazard'): void;
  update(
    state: VehicleState,
    elapsedSec: number,
    roofLampMode?: 'idle' | 'ready' | 'testing' | 'hazard',
    examInfo?: CockpitExamTelemetry,
  ): void;
  dispose(): void;
}

function makeTextPlateTexture(
  text: string,
  bg: string,
  fg: string,
  subtext?: string,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, c.width - 16, c.height - 16);
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = subtext ? 'bold 44px system-ui, sans-serif' : 'bold 56px system-ui, sans-serif';
  ctx.fillText(text, c.width / 2, subtext ? 46 : 66);
  if (subtext) {
    ctx.font = '700 28px system-ui, sans-serif';
    ctx.fillText(subtext, c.width / 2, 95);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 128, 16, 64, 128, 120);
  grad.addColorStop(0.0, 'rgba(6, 10, 16, 0.78)');
  grad.addColorStop(0.55, 'rgba(6, 10, 16, 0.48)');
  grad.addColorStop(1.0, 'rgba(6, 10, 16, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 256);
  const tex = new THREE.CanvasTexture(c);
  return tex;
}

function createMirroredPlaneGeometry(w: number, h: number): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(w, h);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setX(i, 1 - uv.getX(i));
  }
  uv.needsUpdate = true;
  return geo;
}

/**
 * Mâm hợp kim 10 nan phay bóng + đĩa phanh + kẹp phanh + lốp cao su chuẩn tỉ lệ.
 */
function createWheelAssembly(
  name: string,
  radius: number,
  width: number,
  tireMat: THREE.Material,
  rimMat: THREE.Material,
  hubMat: THREE.Material,
  discMat: THREE.Material,
  caliperMat: THREE.Material,
  isLeftSide: boolean,
): { pivot: THREE.Group; spin: THREE.Group } {
  const pivot = new THREE.Group();
  pivot.name = name;

  const spin = new THREE.Group();
  pivot.add(spin);

  const sideSign = isLeftSide ? 1 : -1;

  // Lốp: vành cao su rỗng (lathe) có hông bo tròn, để lộ mâm bên trong (không còn đĩa đặc che mâm)
  const rimRadius = radius * 0.64;
  const hw = width * 0.5;
  const tirePts: THREE.Vector2[] = [
    new THREE.Vector2(rimRadius, -hw * 0.86),
    new THREE.Vector2(rimRadius + (radius - rimRadius) * 0.30, -hw),
    new THREE.Vector2(radius * 0.965, -hw * 0.95),
    new THREE.Vector2(radius, -hw * 0.55),
    new THREE.Vector2(radius, hw * 0.55),
    new THREE.Vector2(radius * 0.965, hw * 0.95),
    new THREE.Vector2(rimRadius + (radius - rimRadius) * 0.30, hw),
    new THREE.Vector2(rimRadius, hw * 0.86),
    new THREE.Vector2(rimRadius * 0.985, 0),
  ];
  const tireGeo = new THREE.LatheGeometry(tirePts, 32);
  tireGeo.rotateZ(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  tire.receiveShadow = true;
  spin.add(tire);

  // Lòng mâm (thùng) tối màu nằm trong lốp
  const barrelGeo = new THREE.CylinderGeometry(rimRadius * 0.99, rimRadius * 0.99, width * 0.80, 24, 1, true);
  barrelGeo.rotateZ(Math.PI / 2);
  spin.add(new THREE.Mesh(barrelGeo, hubMat));

  // Mặt mâm: đĩa bạc phay bóng đặt thụt vào một chút so với hông lốp
  const faceX = sideSign * (width * 0.40);
  const faceGeo = new THREE.CylinderGeometry(rimRadius * 0.97, rimRadius * 0.97, 0.014, 26);
  faceGeo.rotateZ(Math.PI / 2);
  const face = new THREE.Mesh(faceGeo, rimMat);
  face.position.x = faceX;
  spin.add(face);

  // 5 khe thoát gió tối màu giữa các nan (đủ tương phản để thấy mâm quay)
  const slotGeo = new THREE.BoxGeometry(0.010, rimRadius * 0.52, rimRadius * 0.34);
  for (let i = 0; i < 5; i++) {
    const ang = (i * Math.PI * 2) / 5 + Math.PI / 5;
    const slot = new THREE.Mesh(slotGeo, hubMat);
    slot.position.set(sideSign * (width * 0.40 + 0.009), Math.sin(ang) * rimRadius * 0.58, Math.cos(ang) * rimRadius * 0.58);
    slot.rotation.x = Math.PI / 2 - ang;
    spin.add(slot);
  }

  // Viền vành phay bóng
  const lipGeo = new THREE.TorusGeometry(rimRadius * 0.97, 0.012, 8, 28);
  lipGeo.rotateY(Math.PI / 2);
  const lip = new THREE.Mesh(lipGeo, rimMat);
  lip.position.x = faceX;
  spin.add(lip);

  // Nắp chụp trục bánh
  const capGeo = new THREE.CylinderGeometry(radius * 0.13, radius * 0.13, 0.03, 16);
  capGeo.rotateZ(Math.PI / 2);
  const cap = new THREE.Mesh(capGeo, hubMat);
  cap.position.x = sideSign * (width * 0.40 + 0.014);
  spin.add(cap);

  // Đĩa phanh & kẹp phanh đứng yên theo trục pivot (không quay theo lốp)
  const discGeo = new THREE.CylinderGeometry(radius * 0.48, radius * 0.48, 0.022, 18);
  discGeo.rotateZ(Math.PI / 2);
  const disc = new THREE.Mesh(discGeo, discMat);
  disc.position.x = sideSign * (width * 0.22);
  pivot.add(disc);

  const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.11, 0.065), caliperMat);
  caliper.position.set(sideSign * (width * 0.25), 0.04, -radius * 0.34);
  pivot.add(caliper);

  return { pivot, spin };
}

/**
 * Dựng mô hình sedan hạng B trắng ngọc trai siêu chi tiết + nội thất buồng lái 3D (GĐ5).
 * Gốc root = giữa trục sau trên mặt đường (y = 0, z = 0), đầu xe hướng +Z, ghế lái bên trái (+X).
 * Giữ đủ tên nút chuẩn GLB: body, wheel_FL/FR/RL/RR, steering_wheel, mirror_L/R/C, lamp_roof_green/yellow/red.
 */
export function buildSedanMesh(spec: VehicleSpec): VehicleRig {
  const d = spec.dimensions;
  const rW = spec.drivetrain.wheelRadiusM;
  const L = d.wheelbase; // 2.55 m
  const zFront = L + d.frontOverhang; // +3.44 m
  const zRear = -d.rearOverhang; // -0.99 m
  const zCenter = (zFront + zRear) * 0.5;
  const halfW = d.width * 0.5;
  const roofY = d.height - 0.04;
  const cabinHalfW = halfW * 0.78;

  const root = new THREE.Group();
  root.name = 'vehicle_root';

  // Bóng tiếp đất mềm ngay dưới gầm xe
  const shadowGeo = new THREE.PlaneGeometry(d.width * 1.28, d.length * 1.14);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: createContactShadowTexture(),
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.position.set(0, 0.018, zCenter);
  root.add(contactShadow);

  // Thân xe (nhận pitch/roll/rung côn trực quan)
  const bodyGroup = new THREE.Group();
  bodyGroup.name = 'body';
  root.add(bodyGroup);

  // === Vật liệu PBR cao cấp (sơn trắng ngọc trai clearcoat phản chiếu mây trời) ===
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4f6fa,
    metalness: 0.14,
    roughness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.18,
  });
  const extGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0a1626,
    metalness: 0.0,
    roughness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    side: THREE.DoubleSide,
    envMapIntensity: 1.1,
  });
  const cockpitGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6f4ff,
    metalness: 0.04,
    roughness: 0.04,
    clearcoat: 0.8,
    transparent: true,
    opacity: 0.06,
    depthWrite: false,
    envMapIntensity: 0.65,
  });
  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x171b21,
    roughness: 0.72,
    metalness: 0.1,
  });
  const glossBlackMat = new THREE.MeshPhysicalMaterial({
    color: 0x0e1117,
    roughness: 0.18,
    metalness: 0.18,
    clearcoat: 0.9,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.14,
    metalness: 0.94,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x17191d,
    roughness: 0.9,
    metalness: 0.02,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xdbe2ea,
    roughness: 0.2,
    metalness: 0.9,
  });
  const hubMat = new THREE.MeshStandardMaterial({
    color: 0x2d333d,
    roughness: 0.42,
    metalness: 0.68,
  });
  const discMat = new THREE.MeshStandardMaterial({
    color: 0x9aa4b2,
    roughness: 0.32,
    metalness: 0.85,
  });
  const caliperMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.35,
    metalness: 0.6,
  });

  // === 1. Thân vỏ điêu khắc 3D dạng loft nhiều mặt cắt (bo mũi/đuôi, hông vồng khí động, nắp ca-pô gân nổi) ===
  const groundClearance = 0.19;
  const beltY = 0.88;
  const hoodY = 0.80;
  const noseY = 0.60;
  const trunkY = 0.895;

  // Hàm dựng vỏ xe loft mượt theo trục Z (xử lý đồng thời bề rộng thuôn mũi/đuôi + tumblehome hông + độ vồng nắp ca-pô)
  const buildLoftedShell = (
    stations: Array<{
      z: number;
      yBot: number;
      yMid: number;
      yTop: number;
      wBot: number;
      wMid: number;
      wTop: number;
      crown: number;
    }>,
    profileSegs = 14,
    skipQuad?: (si: number, cx: number, cy: number, cz: number) => boolean,
  ): THREE.BufferGeometry => {
    const ringPts = profileSegs * 2 + 1;
    const positions: number[] = [];
    const indices: number[] = [];

    const evalRing = (s: (typeof stations)[number]): Array<[number, number, number]> => {
      // Tạo đường bao mặt cắt khép kín theo chiều kim đồng hồ quanh mặt cắt (từ đáy giữa -> sườn phải -> mui -> sườn trái -> đáy giữa)
      const rightHalf: Array<[number, number]> = [
        [0, s.yBot],
        [s.wBot * 0.72, s.yBot + 0.005],
        [s.wBot, s.yBot + 0.04],
        [s.wMid * 0.985, s.yBot + (s.yMid - s.yBot) * 0.45],
        [s.wMid, s.yMid],
        [s.wMid * 0.992, s.yMid + (s.yTop - s.yMid) * 0.55],
        [s.wTop, s.yTop - 0.035],
        [s.wTop * 0.86, s.yTop + s.crown * 0.35],
        [s.wTop * 0.48, s.yTop + s.crown * 0.86],
        [0, s.yTop + s.crown],
      ];
      // Lấy mẫu đều theo profileSegs trên nửa phải, sau đó đối xứng sang nửa trái
      const sampleHalf = (pts: Array<[number, number]>, n: number): Array<[number, number]> => {
        const out: Array<[number, number]> = [];
        for (let i = 0; i <= n; i++) {
          const u = (i / n) * (pts.length - 1);
          const idx = Math.min(pts.length - 2, Math.floor(u));
          const f = u - idx;
          out.push([
            pts[idx][0] + (pts[idx + 1][0] - pts[idx][0]) * f,
            pts[idx][1] + (pts[idx + 1][1] - pts[idx][1]) * f,
          ]);
        }
        return out;
      };
      const r = sampleHalf(rightHalf, profileSegs);
      const ring: Array<[number, number, number]> = [];
      for (let i = 0; i <= profileSegs; i++) {
        ring.push([r[i][0], r[i][1], s.z]);
      }
      for (let i = profileSegs - 1; i >= 0; i--) {
        ring.push([-r[i][0], r[i][1], s.z]);
      }
      return ring;
    };

    for (const st of stations) {
      const ring = evalRing(st);
      for (const [x, y, z] of ring) positions.push(x, y, z);
    }

    for (let si = 0; si < stations.length - 1; si++) {
      const a0 = si * ringPts;
      const b0 = (si + 1) * ringPts;
      for (let j = 0; j < ringPts - 1; j++) {
        const i0 = a0 + j;
        const i1 = a0 + j + 1;
        const i2 = b0 + j;
        const i3 = b0 + j + 1;
        if (skipQuad) {
          const cx = (positions[i0 * 3] + positions[i1 * 3] + positions[i2 * 3] + positions[i3 * 3]) * 0.25;
          const cy = (positions[i0 * 3 + 1] + positions[i1 * 3 + 1] + positions[i2 * 3 + 1] + positions[i3 * 3 + 1]) * 0.25;
          const cz = (positions[i0 * 3 + 2] + positions[i1 * 3 + 2] + positions[i2 * 3 + 2] + positions[i3 * 3 + 2]) * 0.25;
          if (skipQuad(si, cx, cy, cz)) continue;
        }
        indices.push(i0, i1, i2);
        indices.push(i1, i3, i2);
      }
    }

    // Nắp bịt kín đầu sau & đầu trước (tránh hở mặt khi nhìn cận cản)
    const addCap = (ringStart: number, flip: boolean): void => {
      let cx = 0;
      let cy = 0;
      let cz = 0;
      for (let j = 0; j < ringPts - 1; j++) {
        cx += positions[(ringStart + j) * 3];
        cy += positions[(ringStart + j) * 3 + 1];
        cz += positions[(ringStart + j) * 3 + 2];
      }
      const n = ringPts - 1;
      const cIdx = positions.length / 3;
      positions.push(cx / n, cy / n, cz / n);
      for (let j = 0; j < n; j++) {
        const a = ringStart + j;
        const b = ringStart + ((j + 1) % n);
        if (flip) indices.push(cIdx, b, a);
        else indices.push(cIdx, a, b);
      }
    };
    addCap(0, true);
    addCap((stations.length - 1) * ringPts, false);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  };

  // Mặt cắt dọc thân dưới sedan: đuôi thuôn -> hông phồng thể thao -> mũi vuốt khí động
  const lowerStations = [
    { z: zRear,          yBot: groundClearance + 0.14, yMid: 0.56, yTop: trunkY - 0.09, wBot: halfW * 0.68, wMid: halfW * 0.78, wTop: halfW * 0.72, crown: 0.015 },
    { z: zRear + 0.08,   yBot: groundClearance + 0.06, yMid: 0.57, yTop: trunkY + 0.005, wBot: halfW * 0.84, wMid: halfW * 0.93, wTop: halfW * 0.86, crown: 0.025 },
    { z: zRear + 0.24,   yBot: groundClearance + 0.01, yMid: 0.58, yTop: trunkY + 0.018, wBot: halfW * 0.91, wMid: halfW * 0.985, wTop: halfW * 0.92, crown: 0.028 },
    { z: 0.0,            yBot: groundClearance,        yMid: 0.58, yTop: beltY + 0.015,  wBot: halfW * 0.94, wMid: halfW * 1.005, wTop: halfW * 0.94, crown: 0.025 },
    { z: 0.48,           yBot: groundClearance,        yMid: 0.57, yTop: beltY + 0.01,   wBot: halfW * 0.94, wMid: halfW * 0.995, wTop: halfW * 0.94, crown: 0.022 },
    { z: L - 0.34,       yBot: groundClearance,        yMid: 0.57, yTop: beltY,          wBot: halfW * 0.94, wMid: halfW * 1.005, wTop: halfW * 0.94, crown: 0.024 },
    { z: L + 0.02,       yBot: groundClearance,        yMid: 0.56, yTop: hoodY + 0.048,  wBot: halfW * 0.93, wMid: halfW * 1.00,  wTop: halfW * 0.93, crown: 0.032 },
    { z: zFront - 0.36,  yBot: groundClearance + 0.01, yMid: 0.53, yTop: hoodY + 0.022,  wBot: halfW * 0.89, wMid: halfW * 0.96,  wTop: halfW * 0.88, crown: 0.030 },
    { z: zFront - 0.14,  yBot: groundClearance + 0.03, yMid: 0.49, yTop: noseY + 0.11,   wBot: halfW * 0.82, wMid: halfW * 0.89,  wTop: halfW * 0.80, crown: 0.024 },
    { z: zFront - 0.03,  yBot: groundClearance + 0.07, yMid: 0.44, yTop: noseY + 0.02,   wBot: halfW * 0.72, wMid: halfW * 0.79,  wTop: halfW * 0.70, crown: 0.016 },
    { z: zFront + 0.03,  yBot: groundClearance + 0.13, yMid: 0.40, yTop: noseY - 0.08,   wBot: halfW * 0.58, wMid: halfW * 0.65,  wTop: halfW * 0.56, crown: 0.010 },
  ];
  const lowerGeo = buildLoftedShell(lowerStations, 14);
  const lowerBody = new THREE.Mesh(lowerGeo, paintMat);
  lowerBody.castShadow = true;
  lowerBody.receiveShadow = true;
  bodyGroup.add(lowerBody);

  // Vật liệu khe rãnh thân xe (shutlines cửa/ca-pô/cốp)
  const seamMat = new THREE.MeshStandardMaterial({
    color: 0x1e242e,
    roughness: 0.85,
    metalness: 0.05,
  });

  // Gân dập nổi nắp ca-pô, đường gân thân, ốp bậc lên xuống, khe cửa & vòm hốc bánh
  const hoodRidgeGeo = new THREE.BoxGeometry(0.055, 0.016, 1.02);
  for (const side of [1, -1]) {
    // Gân thể thao chữ V trên nắp ca-pô (rất dễ nhận khi lái ở góc 1 & góc 2)
    const ridge = new THREE.Mesh(hoodRidgeGeo, paintMat);
    ridge.position.set(side * 0.46, hoodY + 0.052, L + 0.18);
    ridge.rotation.x = 0.058;
    ridge.rotation.y = side * -0.065;
    bodyGroup.add(ridge);

    // Đường nẹp crôm chân kính sáng bóng
    const beltTrim = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.022, 1.92), chromeMat);
    beltTrim.position.set(side * (halfW * 0.945), beltY + 0.008, 0.96);
    bodyGroup.add(beltTrim);

    // Ốp lườn hông (side rocker skirt) tối màu + chỉ crôm mảnh
    const rocker = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.085, L - 0.72), darkTrimMat);
    rocker.position.set(side * (halfW * 0.945), groundClearance + 0.035, L * 0.5);
    bodyGroup.add(rocker);

    const rockerChrome = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.014, L - 0.86), chromeMat);
    rockerChrome.position.set(side * (halfW * 0.985), groundClearance + 0.065, L * 0.5);
    bodyGroup.add(rockerChrome);

    // Khe rãnh cửa trước / giữa / sau tạo cảm giác các mảng tôn dập thật
    for (const sz of [1.86, 0.95, 0.14]) {
      const seam = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.62, 0.008), seamMat);
      seam.position.set(side * (halfW * 0.996), 0.56, sz);
      bodyGroup.add(seam);
    }

    // Tay nắm cửa cùng màu thân xe + hốc lõm tối + viền crôm tinh tế
    for (const hz of [1.22, 0.46]) {
      const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.052, 0.17), seamMat);
      pocket.position.set(side * (halfW * 0.992), 0.77, hz);
      bodyGroup.add(pocket);

      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.026, 0.165), paintMat);
      handle.position.set(side * (halfW * 1.005), 0.775, hz);
      bodyGroup.add(handle);

      const handleAccent = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.009, 0.15), chromeMat);
      handleAccent.position.set(side * (halfW * 1.022), 0.78, hz);
      bodyGroup.add(handleAccent);
    }

    // Vòm bánh xe 3D lõm tối + viền cua lốp nổi
    for (const wz of [L, 0]) {
      const archInner = new THREE.Mesh(
        new THREE.CylinderGeometry(rW + 0.055, rW + 0.055, 0.27, 20, 1, false, 0, Math.PI),
        darkTrimMat,
      );
      archInner.rotation.z = Math.PI / 2;
      archInner.rotation.x = Math.PI / 2;
      archInner.position.set(side * (halfW - 0.11), rW + 0.015, wz);
      bodyGroup.add(archInner);

      // Viền cua lốp đúc nổi theo vòng cung bánh
      const flare = new THREE.Mesh(
        new THREE.TorusGeometry(rW + 0.068, 0.026, 8, 22, Math.PI),
        paintMat,
      );
      flare.rotation.y = Math.PI / 2;
      flare.position.set(side * (halfW * 0.985), rW + 0.015, wz);
      bodyGroup.add(flare);
    }
  }

  // Nắp bình xăng bên hông sau trái
  const fuelFlap = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.14, 0.16), seamMat);
  fuelFlap.position.set(halfW * 0.99, 0.72, -0.34);
  bodyGroup.add(fuelFlap);

  // Cần gạt nước đôi chân kính lái
  for (const wx of [0.24, -0.28]) {
    const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.016, 0.02), darkTrimMat);
    wiper.position.set(wx, beltY + 0.032, L - 0.29);
    wiper.rotation.y = 0.08;
    bodyGroup.add(wiper);
  }

  // === 2. Phần vỏ cabin ngoài dạng loft thuôn nóc (tumblehome chuẩn sedan hiện đại, ẩn ở góc 1) ===
  const exteriorCabinGroup = new THREE.Group();
  exteriorCabinGroup.name = 'exterior_cabin_shell';
  bodyGroup.add(exteriorCabinGroup);

  const roofHalfW = halfW * 0.66;
  const cabinStations = [
    { z: zRear + 0.48, yBot: beltY - 0.03, yMid: beltY + 0.06, yTop: beltY + 0.10, wBot: halfW * 0.87, wMid: halfW * 0.83, wTop: halfW * 0.78, crown: 0.015 },
    { z: -0.02,        yBot: beltY - 0.03, yMid: beltY + 0.25, yTop: roofY - 0.09, wBot: halfW * 0.89, wMid: halfW * 0.79, wTop: roofHalfW * 1.03, crown: 0.025 },
    { z: 0.26,         yBot: beltY - 0.03, yMid: beltY + 0.30, yTop: roofY,        wBot: halfW * 0.90, wMid: halfW * 0.80, wTop: roofHalfW,      crown: 0.032 },
    { z: 0.96,         yBot: beltY - 0.03, yMid: beltY + 0.31, yTop: roofY + 0.012, wBot: halfW * 0.90, wMid: halfW * 0.80, wTop: roofHalfW,     crown: 0.034 },
    { z: L - 0.90,     yBot: beltY - 0.03, yMid: beltY + 0.29, yTop: roofY - 0.01, wBot: halfW * 0.90, wMid: halfW * 0.80, wTop: roofHalfW * 0.99, crown: 0.028 },
    { z: L - 0.56,     yBot: beltY - 0.03, yMid: beltY + 0.17, yTop: beltY + 0.30, wBot: halfW * 0.89, wMid: halfW * 0.81, wTop: halfW * 0.72,   crown: 0.020 },
    { z: L - 0.26,     yBot: beltY - 0.03, yMid: beltY + 0.02, yTop: beltY + 0.04, wBot: halfW * 0.87, wMid: halfW * 0.84, wTop: halfW * 0.78,   crown: 0.014 },
  ];
  // Khoét ô cửa kính thật: hông (cửa sau/trước), kính lái (trước) và kính hậu để nhìn xuyên vào nội thất
  const sideGlassTop = roofY - 0.085;
  const cabinOpening = (si: number, cx: number, cy: number): boolean => {
    const ax = Math.abs(cx);
    // Cửa kính hông: từ gờ cửa (beltY + 0.06) lên đến mép mui, giữa trụ C (z≈-0.02) và trụ A (z≈L-0.90)
    if (si >= 1 && si <= 3 && ax > roofHalfW * 0.80 && cy > beltY + 0.07 && cy < sideGlassTop) return true;
    // Kính chắn gió: phần dốc phía trước mui
    if ((si === 4 || si === 5) && ax < roofHalfW * 0.93 && cy < roofY - 0.015 && cy > beltY + 0.10) return true;
    // Kính hậu
    if (si === 0 && ax < roofHalfW * 0.90 && cy > beltY + 0.10) return true;
    return false;
  };
  const cabinGeo = buildLoftedShell(cabinStations, 10, (si, cx, cy) => cabinOpening(si, cx, cy));
  const cabinMesh = new THREE.Mesh(cabinGeo, paintMat);
  cabinMesh.castShadow = true;
  cabinMesh.receiveShadow = true;
  exteriorCabinGroup.add(cabinMesh);

  // Kính lái cong nghiêng, kính hậu nghiêng, cửa kính hông vát theo tumblehome & trụ B đen bóng
  // Mọi tấm kính được TÍNH từ chính các mặt cắt của vỏ cabin (cabinStations) để khít đúng ô khoét, không lệch
  const topPt = (s: (typeof cabinStations)[number]): { z: number; y: number } => ({ z: s.z, y: s.yTop + s.crown });
  // Kính lái: nối mép trên (trụ A, mặt cắt 4) tới chân kính (mặt cắt 6), dốc xuống phía trước
  const wsA = topPt(cabinStations[4]);
  const wsB = topPt(cabinStations[6]);
  const wsLen = Math.hypot(wsA.y - wsB.y, wsB.z - wsA.z);
  const wsSlope = Math.atan2(wsA.y - wsB.y, wsB.z - wsA.z); // góc dốc so với mặt ngang
  const wsW = roofHalfW * 0.93 * 2 + 0.03;
  const windshield = new THREE.Mesh(new THREE.PlaneGeometry(wsW, wsLen + 0.02), extGlassMat);
  windshield.position.set(0, (wsA.y + wsB.y) * 0.5 + 0.004, (wsA.z + wsB.z) * 0.5);
  windshield.rotation.x = -(Math.PI / 2 - wsSlope); // pháp tuyến hướng lên & ra trước
  bodyGroup.add(windshield);

  // Kính hậu: từ mép cốp (mặt cắt 0) lên tới mép mui (mặt cắt 1), dốc lên phía trước; pháp tuyến hướng lên & ra sau
  const rgA = topPt(cabinStations[0]);
  const rgB = topPt(cabinStations[1]);
  const rgLen = Math.hypot(rgB.y - rgA.y, rgB.z - rgA.z);
  const rgSlope = Math.atan2(rgB.y - rgA.y, rgB.z - rgA.z);
  const rgW = roofHalfW * 0.9 * 2 + 0.03;
  const rearGlass = new THREE.Mesh(new THREE.PlaneGeometry(rgW, rgLen + 0.02), extGlassMat);
  rearGlass.position.set(0, (rgA.y + rgB.y) * 0.5 + 0.004, (rgA.z + rgB.z) * 0.5);
  rearGlass.rotation.y = Math.PI;
  rearGlass.rotation.x = Math.PI / 2 - rgSlope;
  exteriorCabinGroup.add(rearGlass);

  // Kính hông: bám đúng đường bao hông của vỏ (tumblehome) giữa trụ C (mặt cắt 1) và trụ A (mặt cắt 4)
  const sideSt = cabinStations[3];
  const sideProfile: Array<[number, number]> = [
    [sideSt.yBot + 0.04, sideSt.wBot],
    [sideSt.yBot + (sideSt.yMid - sideSt.yBot) * 0.45, sideSt.wMid * 0.985],
    [sideSt.yMid, sideSt.wMid],
    [sideSt.yMid + (sideSt.yTop - sideSt.yMid) * 0.55, sideSt.wMid * 0.992],
    [sideSt.yTop - 0.035, sideSt.wTop],
  ];
  const outlineX = (y: number): number => {
    if (y <= sideProfile[0][0]) return sideProfile[0][1];
    for (let i = 0; i < sideProfile.length - 1; i++) {
      const [y0, x0] = sideProfile[i];
      const [y1, x1] = sideProfile[i + 1];
      if (y <= y1) return x0 + ((x1 - x0) * (y - y0)) / (y1 - y0);
    }
    return sideProfile[sideProfile.length - 1][1];
  };
  const swBot = beltY + 0.07;
  const swTop = sideGlassTop;
  const swInset = 0.012; // kính nằm sát trong vỏ, không nhô ra ngoài
  const swXb = outlineX(swBot) - swInset;
  const swXt = outlineX(swTop) - swInset;
  const swTilt = Math.atan2(swXb - swXt, swTop - swBot);
  const swH = Math.hypot(swXb - swXt, swTop - swBot);
  const swZ0 = cabinStations[1].z + 0.01;
  const swZ1 = cabinStations[4].z - 0.01;
  const swZc = (swZ0 + swZ1) * 0.5;

  // Kính hông trái/phải nghiêng đúng dáng cửa sổ sedan + trụ B đen bóng + viền crôm nóc
  for (const side of [1, -1]) {
    const winPanel = new THREE.Mesh(new THREE.BoxGeometry(0.024, swH, swZ1 - swZ0), extGlassMat);
    winPanel.position.set(side * (swXb + swXt) * 0.5, (swBot + swTop) * 0.5, swZc);
    winPanel.rotation.z = side * swTilt;
    exteriorCabinGroup.add(winPanel);

    const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.034, swH + 0.02, 0.095), glossBlackMat);
    bPillar.position.set(side * ((swXb + swXt) * 0.5 + 0.004), (swBot + swTop) * 0.5, swZc + 0.1);
    bPillar.rotation.z = side * swTilt;
    exteriorCabinGroup.add(bPillar);

    // Viền crôm vòng cung nóc cửa kính
    const topChrome = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.016, 1.48), chromeMat);
    topChrome.position.set(side * (roofHalfW + 0.03), roofY - 0.03, 0.94);
    exteriorCabinGroup.add(topChrome);
  }

  // Cánh lướt gió mép cốp sau tinh tế & vây cá mập ăng-ten khí động học
  const lipSpoiler = new THREE.Mesh(new THREE.BoxGeometry(d.width * 0.78, 0.032, 0.09), paintMat);
  lipSpoiler.position.set(0, trunkY + 0.036, zRear + 0.16);
  lipSpoiler.rotation.x = 0.22;
  bodyGroup.add(lipSpoiler);

  const sharkFin = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.068, 0.15), glossBlackMat);
  sharkFin.position.set(0, roofY + 0.055, 0.34);
  sharkFin.rotation.x = -0.28;
  bodyGroup.add(sharkFin);

  // === 3. Lưới tản nhiệt lục giác viền crôm, hốc đèn sương mù, cản trước/sau thể thao, ống xả kép & biển số ===
  const grilleBezel = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.255, 0.048), chromeMat);
  grilleBezel.position.set(0, 0.495, zFront - 0.01);
  bodyGroup.add(grilleBezel);

  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.22, 0.056), glossBlackMat);
  grille.position.set(0, 0.495, zFront - 0.004);
  bodyGroup.add(grille);

  for (const gy of [0.56, 0.515, 0.47, 0.425]) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.90, 0.014, 0.064), chromeMat);
    slat.position.set(0, gy, zFront - 0.002);
    bodyGroup.add(slat);
  }
  // Biểu trưng hình học trung lập mạ crôm giữa mặt ca-lăng (không logo hãng)
  const frontEmblem = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.0085, 8, 20), chromeMat);
  frontEmblem.position.set(0, 0.515, zFront + 0.032);
  bodyGroup.add(frontEmblem);

  // Hốc gió dưới cản trước + 2 hốc đèn sương mù LED hai bên
  const lowerIntake = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.11, 0.06), darkTrimMat);
  lowerIntake.position.set(0, groundClearance + 0.095, zFront - 0.02);
  bodyGroup.add(lowerIntake);

  const frontLip = new THREE.Mesh(new THREE.BoxGeometry(d.width * 0.78, 0.045, 0.14), darkTrimMat);
  frontLip.position.set(0, groundClearance + 0.038, zFront - 0.07);
  bodyGroup.add(frontLip);

  const fogLightMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xe0f2fe,
    emissiveIntensity: 0.7,
    roughness: 0.12,
  });
  for (const side of [1, -1]) {
    const fogPocket = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.11, 0.065), glossBlackMat);
    fogPocket.position.set(side * (halfW * 0.64), groundClearance + 0.15, zFront - 0.055);
    fogPocket.rotation.y = side * 0.24;
    bodyGroup.add(fogPocket);

    const fogChrome = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.016, 0.07), chromeMat);
    fogChrome.position.set(side * (halfW * 0.64), groundClearance + 0.20, zFront - 0.052);
    fogChrome.rotation.y = side * 0.24;
    bodyGroup.add(fogChrome);

    const fogLens = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.03, 12), fogLightMat);
    fogLens.rotation.x = Math.PI / 2;
    fogLens.position.set(side * (halfW * 0.65), groundClearance + 0.15, zFront - 0.028);
    bodyGroup.add(fogLens);
  }

  // Bộ khuếch tán cản sau + 2 phản quang đỏ + nẹp crôm cốp + ống xả kép mạ crôm
  const rearDiffuser = new THREE.Mesh(new THREE.BoxGeometry(d.width * 0.80, 0.135, 0.12), darkTrimMat);
  rearDiffuser.position.set(0, groundClearance + 0.085, zRear + 0.05);
  bodyGroup.add(rearDiffuser);

  const trunkChrome = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.022, 0.026), chromeMat);
  trunkChrome.position.set(0, 0.705, zRear + 0.002);
  bodyGroup.add(trunkChrome);

  const platePocket = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.16, 0.025), seamMat);
  platePocket.position.set(0, 0.555, zRear + 0.008);
  bodyGroup.add(platePocket);

  const reflectorMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0x991b1b,
    emissiveIntensity: 0.45,
    roughness: 0.22,
  });
  const exhaustGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.09, 14);
  exhaustGeo.rotateX(Math.PI / 2);
  for (const side of [1, -1]) {
    const ex = new THREE.Mesh(exhaustGeo, chromeMat);
    ex.position.set(side * 0.48, groundClearance + 0.072, zRear + 0.008);
    bodyGroup.add(ex);

    const refl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.028, 0.02), reflectorMat);
    refl.position.set(side * 0.54, groundClearance + 0.22, zRear + 0.006);
    refl.rotation.y = side * -0.15;
    bodyGroup.add(refl);
  }

  // Biển số "XE SÁT HẠCH" trước & sau
  const plateTex = makeTextPlateTexture('XE SÁT HẠCH', '#f8fafc', '#111827');
  const plateMat = new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.36, metalness: 0.1 });
  const plateGeo = new THREE.PlaneGeometry(0.46, 0.11);
  const frontPlate = new THREE.Mesh(plateGeo, plateMat);
  frontPlate.position.set(0, 0.34, zFront + 0.036);
  bodyGroup.add(frontPlate);

  const rearPlate = new THREE.Mesh(plateGeo, plateMat);
  rearPlate.position.set(0, 0.555, zRear - 0.008);
  rearPlate.rotation.y = Math.PI;
  bodyGroup.add(rearPlate);

  // Đề-can cửa xe tập lái chuẩn Việt Nam
  const sideDecalTex = makeTextPlateTexture('XE SÁT HẠCH', '#184b9e', '#ffffff', 'HẠNG B');
  const sideDecalMat = new THREE.MeshStandardMaterial({ map: sideDecalTex, roughness: 0.32 });
  const sideDecalGeo = new THREE.PlaneGeometry(0.92, 0.22);
  for (const side of [1, -1]) {
    const decal = new THREE.Mesh(sideDecalGeo, sideDecalMat);
    decal.position.set(side * (halfW * 1.005), 0.59, 1.32);
    decal.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    bodyGroup.add(decal);
  }

  // === 4. Cụm đèn pha bi-LED projector, dải DRL chữ L, đèn hậu 3D khói, đèn phanh, lùi, xi-nhan & SpotLight ===
  const headLightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfff8e6,
    emissiveIntensity: 0.95,
    roughness: 0.08,
  });
  const drlMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe0f2fe,
    emissiveIntensity: 1.4,
    roughness: 0.1,
  });
  const brakeLightMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    emissive: 0xff1e2a,
    emissiveIntensity: 0.42,
    roughness: 0.14,
  });
  const reverseLightMat = new THREE.MeshStandardMaterial({
    color: 0xdce4ec,
    emissive: 0xffffff,
    emissiveIntensity: 0.0,
    roughness: 0.16,
  });
  const blinkerLeftMat = new THREE.MeshStandardMaterial({
    color: 0xc27a18,
    emissive: 0xff9f0a,
    emissiveIntensity: 0.0,
    roughness: 0.18,
  });
  const blinkerRightMat = new THREE.MeshStandardMaterial({
    color: 0xc27a18,
    emissive: 0xff9f0a,
    emissiveIntensity: 0.0,
    roughness: 0.18,
  });

  const headSpotLights: THREE.SpotLight[] = [];

  for (const side of [1, -1]) {
    const xPos = side * (halfW * 0.68);
    // Hốc đèn pha tối màu bo góc sắc nét
    const hlHousing = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.115, 0.10), glossBlackMat);
    hlHousing.position.set(xPos, 0.59, zFront - 0.085);
    hlHousing.rotation.y = side * 0.22;
    bodyGroup.add(hlHousing);

    // Hai thấu kính bi-LED tròn sáng trong hốc đèn pha
    for (const dx of [-0.075, 0.055]) {
      const proj = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.04, 14), headLightMat);
      proj.rotation.x = Math.PI / 2;
      proj.position.set(xPos + side * dx, 0.595, zFront - 0.032 - Math.abs(dx) * 0.18);
      bodyGroup.add(proj);
    }

    // Dải LED định vị ban ngày (DRL) sắc nét viền dưới cụm đèn pha
    const drl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.018, 0.04), drlMat);
    drl.position.set(xPos, 0.542, zFront - 0.042);
    drl.rotation.y = side * 0.22;
    bodyGroup.add(drl);

    // Đèn chiếu pha thực tế (bật khi Chiều tà / Đêm)
    const spot = new THREE.SpotLight(0xfff4d8, 0, 48, Math.PI * 0.24, 0.45, 1.35);
    spot.position.set(xPos, 0.61, zFront + 0.04);
    spot.target.position.set(xPos * 0.85, 0.0, zFront + 22);
    spot.castShadow = false;
    bodyGroup.add(spot);
    bodyGroup.add(spot.target);
    headSpotLights.push(spot);

    // Cụm đèn hậu LED 3D bo hông khói thể thao
    const tlHousing = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.135, 0.09), glossBlackMat);
    tlHousing.position.set(side * (halfW * 0.66), 0.725, zRear + 0.042);
    tlHousing.rotation.y = side * -0.16;
    bodyGroup.add(tlHousing);

    const tlBarTop = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.034, 0.036), brakeLightMat);
    tlBarTop.position.set(side * (halfW * 0.66), 0.765, zRear + 0.008);
    tlBarTop.rotation.y = side * -0.16;
    bodyGroup.add(tlBarTop);

    const tlBarBot = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.034, 0.036), brakeLightMat);
    tlBarBot.position.set(side * (halfW * 0.66), 0.688, zRear + 0.008);
    tlBarBot.rotation.y = side * -0.16;
    bodyGroup.add(tlBarBot);

    // Đèn lùi trắng gọn trong cụm hậu
    const rev = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.038, 0.04), reverseLightMat);
    rev.position.set(side * (halfW * 0.54), 0.725, zRear + 0.002);
    rev.rotation.y = side * -0.14;
    bodyGroup.add(rev);

    // Xi-nhan trước & sau
    const bMat = side > 0 ? blinkerLeftMat : blinkerRightMat;
    const fBlink = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.075, 0.065), bMat);
    fBlink.position.set(side * (halfW * 0.82), 0.59, zFront - 0.13);
    fBlink.rotation.y = side * 0.36;
    bodyGroup.add(fBlink);

    const rBlink = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.044, 0.055), bMat);
    rBlink.position.set(side * (halfW * 0.78), 0.725, zRear + 0.035);
    rBlink.rotation.y = side * -0.32;
    bodyGroup.add(rBlink);
  }

  // Đèn phanh thứ 3 trên cao
  const highBrake = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.034, 0.034), brakeLightMat);
  highBrake.position.set(0, roofY - 0.045, 0.14);
  bodyGroup.add(highBrake);

  // === 5. Gương chiếu hậu khí động học 2 tông màu (`mirror_L`, `mirror_R`) có mặt kính phản chiếu thật! ===
  const mirrorLGlassMat = new THREE.MeshBasicMaterial({ color: 0xb8cde0, toneMapped: false });
  const mirrorRGlassMat = new THREE.MeshBasicMaterial({ color: 0xb8cde0, toneMapped: false });

  const buildSideMirror = (
    name: string,
    side: 1 | -1,
    glassMat: THREE.MeshBasicMaterial,
    blinkerMat: THREE.MeshStandardMaterial,
  ): { group: THREE.Group; glass: THREE.Mesh } => {
    const g = new THREE.Group();
    g.name = name;
    g.position.set(side * (halfW + 0.068), 0.945, L - 0.64);
    g.rotation.y = side > 0 ? -0.14 : 0.18;

    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.042, 0.062), darkTrimMat);
    stalk.position.set(-side * 0.065, -0.026, 0.01);
    g.add(stalk);

    // Ốp trên trắng ngọc trai + đế dưới đen nhám thể thao
    const upperCap = new THREE.Mesh(new THREE.BoxGeometry(0.195, 0.072, 0.092), paintMat);
    upperCap.position.y = 0.024;
    upperCap.castShadow = true;
    g.add(upperCap);

    const lowerBase = new THREE.Mesh(new THREE.BoxGeometry(0.188, 0.048, 0.088), darkTrimMat);
    lowerBase.position.y = -0.036;
    g.add(lowerBase);

    const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.214, 0.132, 0.022), darkTrimMat);
    bezel.position.z = -0.042;
    g.add(bezel);

    // Dải đèn xi-nhan LED mảnh trên ốp gương
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.015, 0.015), blinkerMat);
    strip.position.set(side * 0.01, -0.008, 0.048);
    g.add(strip);

    const glass = new THREE.Mesh(createMirroredPlaneGeometry(0.192, 0.112), glassMat);
    glass.position.z = -0.0545;
    glass.rotation.y = Math.PI;
    g.add(glass);

    bodyGroup.add(g);
    return { group: g, glass };
  };

  const sideMirrorL = buildSideMirror('mirror_L', 1, mirrorLGlassMat, blinkerLeftMat);
  const sideMirrorR = buildSideMirror('mirror_R', -1, mirrorRGlassMat, blinkerRightMat);

  // === 6. Buồng lái nội thất 3D chi tiết (`cockpitMesh.ts`) ===
  const cockpit = buildCockpitMesh(spec);
  bodyGroup.add(cockpit.group);

  // === 7. Hộp đèn sát hạch 3 màu trên nóc (`lamp_roof_green`, `lamp_roof_yellow`, `lamp_roof_red`) ===
  const roofBox = new THREE.Group();
  roofBox.position.set(0, roofY + 0.085, 1.05);
  bodyGroup.add(roofBox);

  const roofSignMesh = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.135, 0.24), darkTrimMat);
  roofSignMesh.castShadow = true;
  roofBox.add(roofSignMesh);

  const roofLabelGeo = new THREE.PlaneGeometry(0.68, 0.108);
  const roofLabelMat = new THREE.MeshStandardMaterial({
    map: makeTextPlateTexture('XE SÁT HẠCH', '#ffffff', '#103c85'),
    roughness: 0.35,
  });
  const roofFrontLbl = new THREE.Mesh(roofLabelGeo, roofLabelMat);
  roofFrontLbl.position.z = 0.122;
  roofBox.add(roofFrontLbl);
  const roofBackLbl = new THREE.Mesh(roofLabelGeo, roofLabelMat);
  roofBackLbl.position.z = -0.122;
  roofBackLbl.rotation.y = Math.PI;
  roofBox.add(roofBackLbl);

  const roofGreenMat = new THREE.MeshStandardMaterial({
    color: 0x165e32,
    emissive: 0x1ee66c,
    emissiveIntensity: 0.15,
    roughness: 0.2,
  });
  const roofYellowMat = new THREE.MeshStandardMaterial({
    color: 0x7a5c0d,
    emissive: 0xffc414,
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });
  const roofRedMat = new THREE.MeshStandardMaterial({
    color: 0x6e141a,
    emissive: 0xff2b38,
    emissiveIntensity: 0.15,
    roughness: 0.2,
  });

  const lampGeo = new THREE.CylinderGeometry(0.055, 0.062, 0.08, 14);
  const lampGreen = new THREE.Mesh(lampGeo, roofGreenMat);
  lampGreen.name = 'lamp_roof_green';
  lampGreen.position.set(0.24, 0.10, 0);
  roofBox.add(lampGreen);

  const lampYellow = new THREE.Mesh(lampGeo, roofYellowMat);
  lampYellow.name = 'lamp_roof_yellow';
  lampYellow.position.set(0, 0.10, 0);
  roofBox.add(lampYellow);

  const lampRed = new THREE.Mesh(lampGeo, roofRedMat);
  lampRed.name = 'lamp_roof_red';
  lampRed.position.set(-0.24, 0.10, 0);
  roofBox.add(lampRed);

  // === 8. Bốn bánh xe mâm 10 nan chuẩn vết bánh ===
  // Đẩy bánh ra ngoài 0,05 m (chỉ hình ảnh) để mâm lộ ra khỏi vòm bánh, không bị thân xe che mất
  const halfFT = d.frontTrack * 0.5 + 0.05;
  const halfRT = d.rearTrack * 0.5 + 0.05;
  const wheelFL = createWheelAssembly('wheel_FL', rW, d.rearTireWidth, tireMat, rimMat, hubMat, discMat, caliperMat, true);
  wheelFL.pivot.position.set(halfFT, rW, L);
  root.add(wheelFL.pivot);

  const wheelFR = createWheelAssembly('wheel_FR', rW, d.rearTireWidth, tireMat, rimMat, hubMat, discMat, caliperMat, false);
  wheelFR.pivot.position.set(-halfFT, rW, L);
  root.add(wheelFR.pivot);

  const wheelRL = createWheelAssembly('wheel_RL', rW, d.rearTireWidth, tireMat, rimMat, hubMat, discMat, caliperMat, true);
  wheelRL.pivot.position.set(halfRT, rW, 0);
  root.add(wheelRL.pivot);

  const wheelRR = createWheelAssembly('wheel_RR', rW, d.rearTireWidth, tireMat, rimMat, hubMat, discMat, caliperMat, false);
  wheelRR.pivot.position.set(-halfRT, rW, 0);
  root.add(wheelRR.pivot);

  // Gộp nan hoa, ốc bánh & phần thân vỏ tĩnh dùng chung vật liệu (giữ nguyên tên node GLB & kính/đèn/gương)
  mergeStaticMeshesByMaterial(wheelFL.spin);
  mergeStaticMeshesByMaterial(wheelFR.spin);
  mergeStaticMeshesByMaterial(wheelRL.spin);
  mergeStaticMeshesByMaterial(wheelRR.spin);
  mergeStaticMeshesByMaterial(exteriorCabinGroup);
  mergeStaticMeshesByMaterial(bodyGroup, {
    skipObjects: new Set<THREE.Object3D>([
      cockpit.group,
      exteriorCabinGroup,
      windshield,
      sideMirrorL.group,
      sideMirrorR.group,
    ]),
  });

  let isCockpitMode = false;
  let headlightsOn = false;

  const setCockpitMode = (active: boolean): void => {
    isCockpitMode = active;
    // Nội thất luôn hiện để nhìn xuyên qua kính khi xem xe từ ngoài (góc 2-5)
    cockpit.group.visible = true;
    exteriorCabinGroup.visible = !active;
    windshield.material = active ? cockpitGlassMat : extGlassMat;
  };
  setCockpitMode(false);

  const setHeadlightsActive = (active: boolean): void => {
    headlightsOn = active;
    headLightMat.emissiveIntensity = active ? 2.6 : 0.85;
    for (const sp of headSpotLights) {
      sp.intensity = active ? 26 : 0;
    }
  };

  const setMirrorTextures = (
    left: THREE.Texture | null,
    right: THREE.Texture | null,
    center: THREE.Texture | null,
  ): void => {
    mirrorLGlassMat.map = left;
    mirrorLGlassMat.color.setHex(left ? 0xffffff : 0x9eb4c8);
    mirrorLGlassMat.needsUpdate = true;

    mirrorRGlassMat.map = right;
    mirrorRGlassMat.color.setHex(right ? 0xffffff : 0x9eb4c8);
    mirrorRGlassMat.needsUpdate = true;

    cockpit.setMirrorCTexture(center);
  };

  const setRoofLamp = (mode: 'idle' | 'ready' | 'testing' | 'hazard'): void => {
    roofGreenMat.emissiveIntensity = mode === 'ready' ? 1.8 : 0.1;
    roofYellowMat.emissiveIntensity = mode === 'testing' || mode === 'hazard' ? 1.6 : 0.1;
    roofRedMat.emissiveIntensity = mode === 'hazard' ? 2.0 : 0.1;
  };
  setRoofLamp('testing');

  const defaultExamInfo: CockpitExamTelemetry = {
    stationLabel: 'Bài 1 · Xuất phát',
    score: 100,
    elapsedSec: 0,
    statusText: 'Sẵn sàng',
    lampState: 'ok',
  };

  const update = (
    state: VehicleState,
    elapsedSec: number,
    roofLampMode?: 'idle' | 'ready' | 'testing' | 'hazard',
    examInfo?: CockpitExamTelemetry,
  ): void => {
    root.position.set(state.x, state.y, state.z);
    root.rotation.order = 'YXZ';
    root.rotation.set(-state.pitch, state.yaw, 0);

    const vib =
      state.clutchVibration > 0.02
        ? Math.sin(elapsedSec * 92) * 0.0045 * state.clutchVibration
        : 0;
    bodyGroup.position.set(0, vib, 0);
    bodyGroup.rotation.set(-state.visualPitchOffset, 0, state.visualRoll);

    wheelFL.pivot.rotation.y = state.steerFL;
    wheelFR.pivot.rotation.y = state.steerFR;

    wheelFL.spin.rotation.x = state.wheelSpinRad;
    wheelFR.spin.rotation.x = state.wheelSpinRad;
    wheelRL.spin.rotation.x = state.wheelSpinRad;
    wheelRR.spin.rotation.x = state.wheelSpinRad;

    cockpit.update(state, elapsedSec, examInfo ?? defaultExamInfo, isCockpitMode);

    brakeLightMat.emissiveIntensity = state.braking || state.handbrake ? 2.5 : headlightsOn ? 0.75 : 0.35;
    const isRev =
      (state.transmission === 'MT' && state.manualGear === -1) ||
      (state.transmission === 'AT' && state.autoSelector === 'R');
    reverseLightMat.emissiveIntensity = isRev && state.engineRunning ? 2.2 : 0.0;

    const blinkOn = Math.floor(elapsedSec * 3.2) % 2 === 0;
    const leftBlink = (state.blinker === -1 || state.hazard) && blinkOn;
    const rightBlink = (state.blinker === 1 || state.hazard) && blinkOn;
    blinkerLeftMat.emissiveIntensity = leftBlink ? 2.8 : 0.0;
    blinkerRightMat.emissiveIntensity = rightBlink ? 2.8 : 0.0;

    const effectiveRoofMode =
      roofLampMode ?? (state.hazard || state.stalled ? 'hazard' : 'testing');
    if (effectiveRoofMode === 'hazard') {
      setRoofLamp(blinkOn ? 'hazard' : 'testing');
    } else {
      setRoofLamp(effectiveRoofMode);
    }
  };

  const dispose = (): void => {
    cockpit.dispose();
  };

  return {
    root,
    bodyGroup,
    steeringWheel: cockpit.steeringWheel,
    mirrorLGlass: sideMirrorL.glass,
    mirrorRGlass: sideMirrorR.glass,
    mirrorCGlass: cockpit.mirrorCGlass,
    cockpitInteractables: cockpit.interactables,
    wheels: { FL: wheelFL, FR: wheelFR, RL: wheelRL, RR: wheelRR },
    setCockpitMode,
    setHeadlightsActive,
    setMirrorTextures,
    setRoofLamp,
    update,
    dispose,
  };
}
