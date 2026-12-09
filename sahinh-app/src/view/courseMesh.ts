import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { IntersectionLightState, SignalColor } from '../course/trafficLight';
import type {
  CourseLayout,
  CourseRampSpec,
  CrosswalkSpec,
  CurbLine,
  HatchedZoneSpec,
  LimitLine,
  RailCrossingSpec,
  RoadArrowSpec,
  RoadSurface,
  RoadTextSpec,
  SignSpec,
  StopGuideSpec,
  StopLine,
  Vec2,
} from '../course/types';

import type { WeatherPreset } from '../core/types';
import { mergeStaticMeshesByMaterial } from './meshBatcher';

export interface CourseVisualRig {
  root: THREE.Group;
  updateTrafficLights(state: IntersectionLightState): void;
  setWeatherVisuals(weather: WeatherPreset, wetReflections: boolean): void;
  dispose(): void;
}

interface PoleVisual {
  axis: 'NS' | 'EW';
  redMat: THREE.MeshStandardMaterial;
  yellowMat: THREE.MeshStandardMaterial;
  greenMat: THREE.MeshStandardMaterial;
  countdownCtx: CanvasRenderingContext2D;
  countdownTex: THREE.CanvasTexture;
  lastKey: string;
}

function createAsphaltTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#383d45';
  ctx.fillRect(0, 0, size, size);

  let seed = 1337;
  const rand = (): number => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 18000; i++) {
    const x = Math.floor(rand() * size);
    const y = Math.floor(rand() * size);
    const v = 42 + Math.floor(rand() * 38);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(x, y, rand() > 0.72 ? 2 : 1, rand() > 0.72 ? 2 : 1);
  }
  // Vết bánh xe mòn bóng dọc làn (tạo cảm giác lộ thực tế)
  const gL = ctx.createLinearGradient(72, 0, 178, 0);
  gL.addColorStop(0, 'rgba(22, 26, 32, 0)');
  gL.addColorStop(0.5, 'rgba(22, 26, 32, 0.28)');
  gL.addColorStop(1, 'rgba(22, 26, 32, 0)');
  ctx.fillStyle = gL;
  ctx.fillRect(72, 0, 106, size);

  const gR = ctx.createLinearGradient(334, 0, 440, 0);
  gR.addColorStop(0, 'rgba(22, 26, 32, 0)');
  gR.addColorStop(0.5, 'rgba(22, 26, 32, 0.28)');
  gR.addColorStop(1, 'rgba(22, 26, 32, 0)');
  ctx.fillStyle = gR;
  ctx.fillRect(334, 0, 106, size);

  // Vết nứt nhựa mảnh nhẹ tạo độ thật
  ctx.strokeStyle = 'rgba(24, 27, 33, 0.28)';
  ctx.lineWidth = 1.2;
  for (let k = 0; k < 6; k++) {
    let cx = rand() * size;
    let cy = rand() * size;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += (rand() - 0.5) * 34;
      cy += (rand() - 0.5) * 34;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createGrassTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#5d7c49';
  ctx.fillRect(0, 0, size, size);

  let seed = 4242;
  const rand = (): number => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 5200; i++) {
    const x = Math.floor(rand() * size);
    const y = Math.floor(rand() * size);
    const g = 104 + Math.floor(rand() * 36);
    const r = Math.floor(g * 0.75);
    const b = Math.floor(g * 0.52);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(x, y, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(90, 90);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createCurbStripeTexture(maxAnisotropy: number): THREE.CanvasTexture {
  // Bờ bó vỉa bê tông đúc sẵn sơn luân phiên đỏ - trắng (mỗi khối 1 m, sắc độ đồng nhất giữa thành đứng và mặt đỉnh, khe vữa đối xứng 2 bên)
  const w = 512;
  const h = 128;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  // Khối 1 (0..256): Sơn đỏ giao thông đồng màu ổn định ở nửa trên & đỉnh, chỉ tối nhẹ sát chân vỉa
  const redGrad = ctx.createLinearGradient(0, h, 0, 0);
  redGrad.addColorStop(0, '#a62020');
  redGrad.addColorStop(0.18, '#cf2929');
  redGrad.addColorStop(0.75, '#d72f2f');
  redGrad.addColorStop(1, '#d72f2f');
  ctx.fillStyle = redGrad;
  ctx.fillRect(0, 0, w * 0.5, h);

  // Khối 2 (256..512): Sơn trắng bê tông đồng màu ổn định, không bị loang xám trên mặt đỉnh
  const whiteGrad = ctx.createLinearGradient(0, h, 0, 0);
  whiteGrad.addColorStop(0, '#c3cad3');
  whiteGrad.addColorStop(0.18, '#e6ebf0');
  whiteGrad.addColorStop(0.75, '#f1f5f9');
  whiteGrad.addColorStop(1, '#f1f5f9');
  ctx.fillStyle = whiteGrad;
  ctx.fillRect(w * 0.5, 0, w * 0.5, h);

  // Hạt cát bê tông đúc mịn phủ đều tạo chất liệu thật nhưng không làm lệch màu giữa các mặt
  let seed = 7919;
  const rand = (): number => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 4200; i++) {
    const x = Math.floor(rand() * w);
    const y = Math.floor(rand() * h);
    const bright = rand() > 0.5;
    const alpha = 0.04 + rand() * 0.08;
    ctx.fillStyle = bright ? `rgba(255,255,255,${alpha.toFixed(2)})` : `rgba(22,26,34,${alpha.toFixed(2)})`;
    ctx.fillRect(x, y, rand() > 0.7 ? 2 : 1, rand() > 0.7 ? 2 : 1);
  }

  // Khe vữa mảnh đặt ĐỐI XỨNG quanh đúng ranh giới x = 0 (510..512 và 0..2) và x = 256 (254..258)
  // giúp ranh giới đỏ-trắng thẳng tắp tuyệt đối trên cả mặt đứng, mép vát lẫn mặt đỉnh ở mọi góc nhìn
  ctx.fillStyle = 'rgba(26, 30, 38, 0.58)';
  ctx.fillRect(0, 0, 2, h);
  ctx.fillRect(w - 2, 0, 2, h);
  ctx.fillRect(w * 0.5 - 2, 0, 4, h);

  // Dải bóng tiếp đất rất mảnh chỉ nằm ở chân vỉa (v = 0..0.12), không bao giờ lan lên mặt đỉnh
  const footGrad = ctx.createLinearGradient(0, h, 0, h - 16);
  footGrad.addColorStop(0, 'rgba(18, 22, 30, 0.42)');
  footGrad.addColorStop(1, 'rgba(18, 22, 30, 0)');
  ctx.fillStyle = footGrad;
  ctx.fillRect(0, h - 16, w, 16);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createRoadTextTexture(text: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.fillStyle = 'rgba(244, 247, 251, 0.94)';
  ctx.font = '900 72px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, c.width * 0.5, c.height * 0.52);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createArrowTexture(kind: 'straight' | 'left' | 'right'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);
  ctx.fillStyle = 'rgba(244, 247, 251, 0.85)';
  ctx.strokeStyle = 'rgba(244, 247, 251, 0.85)';
  ctx.lineWidth = 28;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (kind === 'straight') {
    ctx.beginPath();
    ctx.moveTo(128, 224);
    ctx.lineTo(128, 64);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(128, 22);
    ctx.lineTo(74, 92);
    ctx.lineTo(182, 92);
    ctx.closePath();
    ctx.fill();
  } else {
    const dir = kind === 'left' ? -1 : 1;
    ctx.beginPath();
    ctx.moveTo(128, 226);
    ctx.lineTo(128, 120);
    ctx.quadraticCurveTo(128, 80, 128 + dir * 48, 80);
    ctx.stroke();
    const tipX = 128 + dir * 92;
    ctx.beginPath();
    ctx.moveTo(tipX, 80);
    ctx.lineTo(tipX - dir * 52, 42);
    ctx.lineTo(tipX - dir * 52, 118);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Xây lưới dải phẳng (ribbon) gộp từ nhiều polyline để giảm số lệnh vẽ (draw calls).
 */
function buildMergedRibbonGeometry(
  polylines: { points: Vec2[]; width: number }[],
  y: number,
  uvScaleU: number,
  uvScaleV: number,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  let vBase = 0;

  for (const line of polylines) {
    const pts = line.points;
    if (pts.length < 2) continue;
    const hw = line.width * 0.5;
    let dist = 0;

    for (let i = 0; i < pts.length; i++) {
      if (i > 0) {
        dist += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
      }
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

      positions.push(xL, y, zL, xR, y, zR);
      normals.push(0, 1, 0, 0, 1, 0);
      uvs.push(0, dist * uvScaleV, line.width * uvScaleU, dist * uvScaleV);

      if (i > 0) {
        const a = vBase + (i - 1) * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, c, b, b, c, d);
      }
    }
    vBase += pts.length * 2;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Xây lưới 3D cho toàn bộ bó vỉa bậc bê tông cao >= 0,22 m (có mép vát trên, ghép góc miter liền mạch,
 * tọa độ UV u đồng bộ tuyệt đối 100% giữa mặt đứng trái, mép vát trái, mặt đỉnh, mép vát phải và mặt đứng phải).
 */
export function buildMergedCurbsGeometry(curbs: CurbLine[], minWidth = 0.6): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  let vBase = 0;

  const pushQuad = (
    p0: [number, number, number],
    p1: [number, number, number],
    p2: [number, number, number],
    p3: [number, number, number],
    n: [number, number, number],
    u0: number,
    u1: number,
    v0 = 0,
    v1 = 1,
  ): void => {
    positions.push(...p0, ...p1, ...p2, ...p3);
    normals.push(...n, ...n, ...n, ...n);
    uvs.push(u0, v0, u1, v0, u1, v1, u0, v1);
    // Thứ tự đỉnh ngược chiều kim đồng hồ khi nhìn từ ngoài vào để pháp tuyến luôn hướng ra ngoài
    indices.push(vBase, vBase + 2, vBase + 1, vBase, vBase + 3, vBase + 2);
    vBase += 4;
  };

  const computeMiter = (l1: Vec2, l2: Vec2): { dir: Vec2; scale: number } => {
    const bx = l1.x + l2.x;
    const bz = l1.z + l2.z;
    const bLen = Math.hypot(bx, bz);
    if (bLen < 1e-4) {
      return { dir: l1, scale: 1 };
    }
    const ux = bx / bLen;
    const uz = bz / bLen;
    const cosH = Math.max(0.42, ux * l1.x + uz * l1.z);
    return { dir: { x: ux, z: uz }, scale: Math.min(1.85, 1 / cosH) };
  };

  for (const curb of curbs) {
    const rawPts = curb.points;
    if (rawPts.length < 2) continue;

    // Lọc các điểm trùng lặp quá gần để pháp tuyến góc nối luôn chuẩn xác và không bị gập lưới
    const pts: Vec2[] = [rawPts[0]];
    for (let i = 1; i < rawPts.length; i++) {
      const prev = pts[pts.length - 1];
      const isLast = i === rawPts.length - 1;
      const dist = Math.hypot(rawPts[i].x - prev.x, rawPts[i].z - prev.z);
      if (dist > 0.14 || (isLast && dist > 0.03)) {
        pts.push(rawPts[i]);
      }
    }
    if (pts.length < 2) continue;

    const hwBase = Math.max(curb.width, minWidth) * 0.5;
    const hwTop = hwBase * 0.78;
    const hTop = Math.max(curb.height, 0.22);
    const hVert = hTop * 0.74;

    const n = pts.length;
    const isClosed = n >= 4 && Math.hypot(pts[n - 1].x - pts[0].x, pts[n - 1].z - pts[0].z) < 0.08;

    const segLeft: Vec2[] = [];
    const segLen: number[] = [];
    const cumDist: number[] = [0];
    for (let i = 0; i < n - 1; i++) {
      const dx = pts[i + 1].x - pts[i].x;
      const dz = pts[i + 1].z - pts[i].z;
      const len = Math.hypot(dx, dz) || 1;
      segLeft.push({ x: dz / len, z: -dx / len });
      segLen.push(len);
      cumDist.push(cumDist[i] + len);
    }

    // Giới hạn miter an toàn theo chiều dài 2 đoạn kề nhau để góc cong hẹp không bao giờ bị gập lồi/lõm
    const safeMiter = (l1: Vec2, l2: Vec2, len1: number, len2: number): { dir: Vec2; scale: number } => {
      const m = computeMiter(l1, l2);
      const minSeg = Math.min(len1, len2);
      const maxBySeg = Math.max(1.0, (minSeg * 0.48) / Math.max(hwBase, 0.05));
      return { dir: m.dir, scale: Math.min(m.scale, maxBySeg) };
    };

    // Tính vector dịch ngang (miter) tại từng đỉnh để góc vuông, đường cong và vòng khép kín liền khít 100%
    const miterDir: Vec2[] = [];
    const miterScale: number[] = [];
    const closingMiter = isClosed ? safeMiter(segLeft[n - 2], segLeft[0], segLen[n - 2], segLen[0]) : null;
    for (let i = 0; i < n; i++) {
      if (i === 0) {
        if (closingMiter) {
          miterDir.push(closingMiter.dir);
          miterScale.push(closingMiter.scale);
        } else {
          miterDir.push(segLeft[0]);
          miterScale.push(1);
        }
      } else if (i === n - 1) {
        if (closingMiter) {
          miterDir.push(closingMiter.dir);
          miterScale.push(closingMiter.scale);
        } else {
          miterDir.push(segLeft[n - 2]);
          miterScale.push(1);
        }
      } else {
        const m = safeMiter(segLeft[i - 1], segLeft[i], segLen[i - 1], segLen[i]);
        miterDir.push(m.dir);
        miterScale.push(m.scale);
      }
    }

    const ptAt = (idx: number, offset: number, y: number): [number, number, number] => {
      const m = miterDir[idx];
      const sc = miterScale[idx] * offset;
      return [pts[idx].x + m.x * sc, y, pts[idx].z + m.z * sc];
    };

    // Với vòng bó vỉa khép kín (viền đảo cỏ), làm tròn tổng số chu kỳ đỏ-trắng về số nguyên gần nhất
    // để điểm nối đầu-cuối khớp màu liền mạch, không bị nhảy màu tại góc ghép.
    const totalLen = cumDist[n - 1];
    const uScale =
      isClosed && totalLen > 1.5
        ? Math.max(1, Math.round(totalLen * 0.5)) / totalLen
        : 0.5; // Mỗi khối sơn đỏ/trắng dài chuẩn 1,0 m (1 chu kỳ = 2,0 m)

    for (let i = 0; i < n - 1; i++) {
      const u0 = cumDist[i] * uScale;
      const u1 = cumDist[i + 1] * uScale;
      const lx = segLeft[i].x;
      const lz = segLeft[i].z;

      const aLB = ptAt(i, hwBase, 0);
      const bLB = ptAt(i + 1, hwBase, 0);
      const aLM = ptAt(i, hwBase, hVert);
      const bLM = ptAt(i + 1, hwBase, hVert);
      const aLT = ptAt(i, hwTop, hTop);
      const bLT = ptAt(i + 1, hwTop, hTop);

      const aRT = ptAt(i, -hwTop, hTop);
      const bRT = ptAt(i + 1, -hwTop, hTop);
      const aRM = ptAt(i, -hwBase, hVert);
      const bRM = ptAt(i + 1, -hwBase, hVert);
      const aRB = ptAt(i, -hwBase, 0);
      const bRB = ptAt(i + 1, -hwBase, 0);

      // Mọi đỉnh tại trạm i đều nhận u0, mọi đỉnh tại trạm i+1 đều nhận u1 -> thẳng hàng tuyệt đối mọi góc nhìn
      // 1. Mặt đứng bên trái (a -> u0, b -> u1)
      pushQuad(aLB, bLB, bLM, aLM, [lx, 0, lz], u0, u1, 0, 0.75);
      // 2. Mép vát nghiêng bên trái (a -> u0, b -> u1; giữa v=0.75 lên đỉnh v=0.92)
      pushQuad(aLM, bLM, bLT, aLT, [lx * 0.65, 0.76, lz * 0.65], u0, u1, 0.75, 0.92);
      // 3. Mặt đỉnh phẳng trên cùng (dùng dải sơn đỉnh đồng nhất v=0.84..0.96, không bị bóng chân vỉa loang lên đỉnh)
      pushQuad(aLT, bLT, bRT, aRT, [0, 1, 0], u0, u1, 0.84, 0.96);
      // 4. Mép vát nghiêng bên phải (đỉnh aRT/bRT lấy v=0.92, giữa bRM/aRM lấy v=0.75 đồng bộ với bên trái)
      pushQuad(aRT, bRT, bRM, aRM, [-lx * 0.65, 0.76, -lz * 0.65], u0, u1, 0.92, 0.75);
      // 5. Mặt đứng bên phải (do đảo thứ tự b -> a để giữ pháp tuyến ngoài nên truyền u1, u0 để b nhận u1, a nhận u0!)
      pushQuad(bRB, aRB, aRM, bRM, [-lx, 0, -lz], u1, u0, 0, 0.75);
    }

    // Nắp bịt đầu & cuối chỉ tạo cho đoạn bó vỉa hở (vòng kín không cần nắp trong góc)
    // Chọn màu nắp khớp đúng khối đỏ hoặc trắng ngay tại đầu mút
    if (!isClosed) {
      const f0x = -segLeft[0].z;
      const f0z = segLeft[0].x;
      pushQuad(
        ptAt(0, -hwBase, 0),
        ptAt(0, hwBase, 0),
        ptAt(0, hwTop, hTop),
        ptAt(0, -hwTop, hTop),
        [-f0x, 0, -f0z],
        0.2,
        0.3,
        0,
        0.92,
      );
      const endFrac = ((totalLen * uScale) % 1 + 1) % 1;
      const endU0 = endFrac < 0.5 ? 0.2 : 0.7;
      const f1x = -segLeft[n - 2].z;
      const f1z = segLeft[n - 2].x;
      pushQuad(
        ptAt(n - 1, hwBase, 0),
        ptAt(n - 1, -hwBase, 0),
        ptAt(n - 1, -hwTop, hTop),
        ptAt(n - 1, hwTop, hTop),
        [f1x, 0, f1z],
        endU0,
        endU0 + 0.1,
        0,
        0.92,
      );
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Tạo 1 đoạn bó vỉa thẳng cục bộ dọc trục Z (dùng cho 2 bên cầu dốc Bài 3) với mặt cắt vát cạnh
 * và tọa độ UV đồng nhất tuyệt đối giữa thành trái, thành phải và mặt đỉnh (không dùng BoxGeometry bị xoay/lệch sọc).
 */
function buildStraightRampCurbGeometry(width: number, height: number, len: number, uStart: number): THREE.BufferGeometry {
  const hwBase = width * 0.5;
  const hwTop = hwBase * 0.78;
  const hVert = height * 0.74;
  const z0 = -len * 0.5;
  const z1 = len * 0.5;
  const u0 = uStart;
  const u1 = uStart + len * 0.5;

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  let vBase = 0;

  const pushQuad = (
    p0: [number, number, number],
    p1: [number, number, number],
    p2: [number, number, number],
    p3: [number, number, number],
    n: [number, number, number],
    qa: number,
    qb: number,
    v0: number,
    v1: number,
  ): void => {
    positions.push(...p0, ...p1, ...p2, ...p3);
    normals.push(...n, ...n, ...n, ...n);
    uvs.push(qa, v0, qb, v0, qb, v1, qa, v1);
    indices.push(vBase, vBase + 2, vBase + 1, vBase, vBase + 3, vBase + 2);
    vBase += 4;
  };

  // Trục +Z là chiều tiến: bên trái là +X, bên phải là -X
  const aLB: [number, number, number] = [hwBase, 0, z0];
  const bLB: [number, number, number] = [hwBase, 0, z1];
  const aLM: [number, number, number] = [hwBase, hVert, z0];
  const bLM: [number, number, number] = [hwBase, hVert, z1];
  const aLT: [number, number, number] = [hwTop, height, z0];
  const bLT: [number, number, number] = [hwTop, height, z1];

  const aRT: [number, number, number] = [-hwTop, height, z0];
  const bRT: [number, number, number] = [-hwTop, height, z1];
  const aRM: [number, number, number] = [-hwBase, hVert, z0];
  const bRM: [number, number, number] = [-hwBase, hVert, z1];
  const aRB: [number, number, number] = [-hwBase, 0, z0];
  const bRB: [number, number, number] = [-hwBase, 0, z1];

  pushQuad(aLB, bLB, bLM, aLM, [1, 0, 0], u0, u1, 0, 0.75);
  pushQuad(aLM, bLM, bLT, aLT, [0.65, 0.76, 0], u0, u1, 0.75, 0.92);
  pushQuad(aLT, bLT, bRT, aRT, [0, 1, 0], u0, u1, 0.84, 0.96);
  pushQuad(aRT, bRT, bRM, aRM, [-0.65, 0.76, 0], u0, u1, 0.92, 0.75);
  pushQuad(bRB, aRB, aRM, bRM, [-1, 0, 0], u1, u0, 0, 0.75);

  const startU = ((u0 % 1) + 1) % 1 < 0.5 ? 0.2 : 0.7;
  const endU = ((u1 % 1) + 1) % 1 < 0.5 ? 0.2 : 0.7;
  pushQuad(aRB, aLB, aLT, aRT, [0, 0, -1], startU, startU + 0.1, 0, 0.92);
  pushQuad(bLB, bRB, bRT, bLT, [0, 0, 1], endU, endU + 0.1, 0, 0.92);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Dựng cầu dốc 10% Bài 3 (đọc đúng CourseRampSpec từ CourseLayout).
 */
function buildRamp3D(
  ramp: CourseRampSpec,
  asphaltMat: THREE.Material,
  curbMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'station_doc_ramp';
  g.position.set(ramp.startCenter.x, 0, ramp.startCenter.z);
  g.rotation.y = ramp.yaw;

  const z0 = 0;
  const z1 = ramp.upLength;
  const z2 = z1 + ramp.crestLength;
  const z3 = z2 + ramp.downLength;
  const h = ramp.crestHeight;
  const totalW = ramp.roadWidth + ramp.shoulderWidth * 2;

  const sideShape = new THREE.Shape();
  sideShape.moveTo(z0, 0);
  sideShape.lineTo(z1, h);
  sideShape.lineTo(z2, h);
  sideShape.lineTo(z3, 0);
  sideShape.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(sideShape, { depth: totalW, bevelEnabled: false });
  bodyGeo.translate(0, 0, -totalW * 0.5);
  bodyGeo.rotateY(-Math.PI / 2);

  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x8e959d, roughness: 0.9 });
  const body = new THREE.Mesh(bodyGeo, concreteMat);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const makeStrip = (za: number, zb: number, ya: number, yb: number): THREE.Mesh => {
    const dz = zb - za;
    const dy = yb - ya;
    const len = Math.hypot(dz, dy);
    const pitch = Math.atan2(dy, dz);
    const geo = new THREE.PlaneGeometry(ramp.roadWidth, len);
    geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, asphaltMat);
    m.position.set(0, (ya + yb) * 0.5 + 0.014, (za + zb) * 0.5);
    m.rotation.x = -pitch;
    m.receiveShadow = true;
    return m;
  };
  g.add(makeStrip(z0, z1, 0, h), makeStrip(z1, z2, h, h), makeStrip(z2, z3, h, 0));

  // Lan can thép ống 2 tầng bảo vệ hai bên cầu dốc (InstancedMesh cho toàn bộ trụ -> chỉ 1 draw call!)
  const railMat = new THREE.MeshStandardMaterial({ color: 0xd9e1ea, metalness: 0.68, roughness: 0.32 });
  const postMat = new THREE.MeshStandardMaterial({ color: 0x3b4452, metalness: 0.55, roughness: 0.45 });
  const postGeo = new THREE.BoxGeometry(0.075, 1.0, 0.075);
  const railX = ramp.roadWidth * 0.5 + 0.5;

  const heightAtLocalZ = (z: number): number => {
    if (z <= 0 || z >= z3) return 0;
    if (z < z1) return z * ramp.upGrade;
    if (z <= z2) return h;
    return Math.max(0, h - (z - z2) * ramp.downGrade);
  };

  const postPositions: [number, number, number][] = [];
  for (const side of [-1, 1]) {
    const x = side * railX;
    for (let z = 1.5; z <= z3 - 1.5; z += 3.0) {
      postPositions.push([x, heightAtLocalZ(z) + 0.5, z]);
    }
    const railSegments: [number, number, number, number][] = [
      [z0 + 0.5, z1, heightAtLocalZ(z0 + 0.5), h],
      [z1, z2, h, h],
      [z2, z3 - 0.5, h, heightAtLocalZ(z3 - 0.5)],
    ];
    let curbU = 0;
    for (const [za, zb, ya, yb] of railSegments) {
      const len = Math.hypot(zb - za, yb - ya);
      const pitch = Math.atan2(yb - ya, zb - za);
      for (const railH of [0.92, 0.62]) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.065, len), railMat);
        bar.position.set(x, (ya + yb) * 0.5 + railH, (za + zb) * 0.5);
        bar.rotation.x = -pitch;
        g.add(bar);
      }

      const curbGeo = buildStraightRampCurbGeometry(0.42, 0.22, len, curbU);
      curbU += len * 0.5;
      const curb = new THREE.Mesh(curbGeo, curbMat);
      curb.position.set(side * (ramp.roadWidth * 0.5 + 0.42), (ya + yb) * 0.5, (za + zb) * 0.5);
      curb.rotation.x = -pitch;
      g.add(curb);
    }
  }

  const rampPosts = new THREE.InstancedMesh(postGeo, postMat, postPositions.length);
  const tmpDummy = new THREE.Object3D();
  postPositions.forEach(([px, py, pz], idx) => {
    tmpDummy.position.set(px, py, pz);
    tmpDummy.rotation.set(0, 0, 0);
    tmpDummy.scale.set(1, 1, 1);
    tmpDummy.updateMatrix();
    rampPosts.setMatrixAt(idx, tmpDummy.matrix);
  });
  rampPosts.computeBoundingSphere();
  g.add(rampPosts);

  return g;
}

/**
 * Dựng giao cắt đường sắt Bài 8: nền đá dăm + tà vẹt gỗ InstancedMesh + 2 thanh ray thép chuẩn khổ 1,435 m.
 */
function buildRailCrossing3D(rail: RailCrossingSpec): THREE.Group {
  const g = new THREE.Group();
  g.name = 'station_duong_sat';
  g.position.set(rail.center.x, 0, rail.center.z);
  g.rotation.y = rail.yaw;

  const spanX = rail.roadWidth + 14;
  const ballastMat = new THREE.MeshStandardMaterial({ color: 0x6b6862, roughness: 0.96 });
  const ballast = new THREE.Mesh(new THREE.BoxGeometry(spanX, 0.04, rail.railGauge + 1.4), ballastMat);
  ballast.position.y = 0.015;
  ballast.receiveShadow = true;
  g.add(ballast);

  const sleeperMat = new THREE.MeshStandardMaterial({ color: 0x5c4331, roughness: 0.92 });
  const sleeperGeo = new THREE.BoxGeometry(0.24, 0.05, rail.railGauge + 0.9);
  const sleeperXs: number[] = [];
  for (let x = -spanX * 0.46; x <= spanX * 0.46; x += 0.65) {
    sleeperXs.push(x);
  }
  const sleepers = new THREE.InstancedMesh(sleeperGeo, sleeperMat, sleeperXs.length);
  const sDummy = new THREE.Object3D();
  sleeperXs.forEach((sx, idx) => {
    sDummy.position.set(sx, 0.025, 0);
    sDummy.updateMatrix();
    sleepers.setMatrixAt(idx, sDummy.matrix);
  });
  sleepers.computeBoundingSphere();
  g.add(sleepers);

  const steelMat = new THREE.MeshStandardMaterial({ color: 0xb2bcc8, metalness: 0.88, roughness: 0.25 });
  const railGeo = new THREE.BoxGeometry(spanX, 0.045, 0.08);
  for (const side of [-1, 1]) {
    const r = new THREE.Mesh(railGeo, steelMat);
    r.position.set(0, 0.045, side * rail.railGauge * 0.5);
    g.add(r);
  }

  return g;
}

/**
 * Sinh mặt biển báo theo quy chuẩn Việt Nam (QCVN 41 & QCVN 15).
 */
function createSignFaceTexture(sign: SignSpec): { tex: THREE.CanvasTexture; w: number; h: number } {
  const c = document.createElement('canvas');
  let w = 0.72;
  let h = 0.72;

  if (sign.kind === 'station_header') {
    c.width = 512;
    c.height = 224;
    w = 1.65;
    h = 0.72;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#1452a6';
    ctx.fillRect(0, 0, 512, 224);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 12;
    ctx.strokeRect(12, 12, 488, 200);
    ctx.fillStyle = '#fde047';
    ctx.font = '800 50px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(sign.label ?? '', 256, 76);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 40px system-ui, sans-serif';
    ctx.fillText(sign.sublabel ?? '', 256, 152);
  } else if (sign.kind === 'class_lane') {
    c.width = 384;
    c.height = 256;
    w = 1.18;
    h = 0.78;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(0, 0, 384, 256);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 14;
    ctx.strokeRect(12, 12, 360, 232);
    ctx.fillStyle = '#fde047';
    ctx.font = '900 78px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(sign.label ?? 'HẠNG B', 192, 98);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 42px system-ui, sans-serif';
    ctx.fillText(sign.sublabel ?? '', 192, 182);
  } else if (sign.kind === 'shift_start' || sign.kind === 'shift_down' || sign.kind === 'shift_end') {
    c.width = 512;
    c.height = 192;
    w = 1.45;
    h = 0.54;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 512, 192);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 10;
    ctx.strokeRect(10, 10, 492, 172);
    ctx.fillStyle = '#0f172a';
    ctx.font = '800 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const text = sign.label ?? '';
    const mid = text.indexOf(',');
    if (mid > 0) {
      ctx.fillText(text.slice(0, mid + 1), 256, 68);
      ctx.fillText(text.slice(mid + 1).trim(), 256, 128);
    } else {
      ctx.fillText(text, 256, 96);
    }
  } else {
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, 256, 256);

    const drawTriangle = (): void => {
      ctx.beginPath();
      ctx.moveTo(128, 16);
      ctx.lineTo(240, 224);
      ctx.lineTo(16, 224);
      ctx.closePath();
      ctx.fillStyle = '#facc15';
      ctx.fill();
      ctx.lineWidth = 22;
      ctx.strokeStyle = '#dc2626';
      ctx.lineJoin = 'round';
      ctx.stroke();
    };

    const drawCircle = (bg: string, border: string): void => {
      ctx.beginPath();
      ctx.arc(128, 128, 112, 0, Math.PI * 2);
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.lineWidth = 16;
      ctx.strokeStyle = border;
      ctx.stroke();
    };

    switch (sign.kind) {
      case 'stop': {
        const oct = (r: number, color: string): void => {
          ctx.beginPath();
          for (let i = 0; i < 8; i++) {
            const a = (i * Math.PI) / 4 + Math.PI / 8;
            const px = 128 + Math.cos(a) * r;
            const py = 128 + Math.sin(a) * r;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fillStyle = color;
          ctx.fill();
        };
        oct(120, '#ffffff');
        oct(108, '#c81e1e');
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 72px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('STOP', 128, 134);
        break;
      }
      case 'pedestrian': {
        drawTriangle();
        ctx.fillStyle = '#111827';
        ctx.beginPath();
        ctx.arc(128, 96, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#111827';
        ctx.lineWidth = 14;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(128, 112);
        ctx.lineTo(124, 158);
        ctx.moveTo(124, 158);
        ctx.lineTo(100, 198);
        ctx.moveTo(124, 158);
        ctx.lineTo(154, 198);
        ctx.moveTo(100, 136);
        ctx.lineTo(156, 130);
        ctx.stroke();
        break;
      }
      case 'uphill':
      case 'downhill': {
        drawTriangle();
        ctx.fillStyle = '#111827';
        ctx.beginPath();
        if (sign.kind === 'uphill') {
          ctx.moveTo(64, 198);
          ctx.lineTo(192, 198);
          ctx.lineTo(192, 134);
        } else {
          ctx.moveTo(64, 198);
          ctx.lineTo(192, 198);
          ctx.lineTo(64, 134);
        }
        ctx.closePath();
        ctx.fill();
        ctx.font = '900 38px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('10%', 128, 128);
        break;
      }
      case 'traffic_signal': {
        drawTriangle();
        ctx.fillStyle = '#111827';
        ctx.fillRect(108, 86, 40, 108);
        const cols = ['#ef4444', '#facc15', '#22c55e'];
        cols.forEach((col, i) => {
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(128, 106 + i * 34, 12, 0, Math.PI * 2);
          ctx.fill();
        });
        break;
      }
      case 'intersection': {
        drawTriangle();
        ctx.strokeStyle = '#111827';
        ctx.lineWidth = 22;
        ctx.beginPath();
        ctx.moveTo(128, 92);
        ctx.lineTo(128, 196);
        ctx.moveTo(76, 144);
        ctx.lineTo(180, 144);
        ctx.stroke();
        break;
      }
      case 'rail_unguarded': {
        drawTriangle();
        ctx.fillStyle = '#111827';
        ctx.fillRect(84, 140, 88, 38);
        ctx.fillRect(142, 114, 24, 30);
        ctx.beginPath();
        ctx.arc(104, 186, 12, 0, Math.PI * 2);
        ctx.arc(152, 186, 12, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'rail_cross': {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 42;
        ctx.beginPath();
        ctx.moveTo(32, 32);
        ctx.lineTo(224, 224);
        ctx.moveTo(224, 32);
        ctx.lineTo(32, 224);
        ctx.stroke();
        ctx.strokeStyle = '#dc2626';
        ctx.lineWidth = 22;
        ctx.beginPath();
        ctx.moveTo(32, 32);
        ctx.lineTo(224, 224);
        ctx.moveTo(224, 32);
        ctx.lineTo(32, 224);
        ctx.stroke();
        break;
      }
      case 'dir_straight':
      case 'dir_left':
      case 'dir_right': {
        drawCircle('#1d4ed8', '#ffffff');
        ctx.strokeStyle = '#ffffff';
        ctx.fillStyle = '#ffffff';
        ctx.lineWidth = 22;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        if (sign.kind === 'dir_straight') {
          ctx.beginPath();
          ctx.moveTo(128, 196);
          ctx.lineTo(128, 84);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(128, 44);
          ctx.lineTo(84, 102);
          ctx.lineTo(172, 102);
          ctx.closePath();
          ctx.fill();
        } else {
          const dir = sign.kind === 'dir_left' ? -1 : 1;
          ctx.beginPath();
          ctx.moveTo(128, 196);
          ctx.lineTo(128, 124);
          ctx.quadraticCurveTo(128, 96, 128 + dir * 32, 96);
          ctx.stroke();
          const tipX = 128 + dir * 74;
          ctx.beginPath();
          ctx.moveTo(tipX, 96);
          ctx.lineTo(tipX - dir * 44, 62);
          ctx.lineTo(tipX - dir * 44, 130);
          ctx.closePath();
          ctx.fill();
        }
        break;
      }
      case 'parking': {
        ctx.fillStyle = '#1d4ed8';
        ctx.fillRect(14, 14, 228, 228);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 14;
        ctx.strokeRect(24, 24, 208, 208);
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 154px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('P', 128, 136);
        break;
      }
      case 'speed_min': {
        drawCircle('#1d4ed8', '#ffffff');
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 108px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(sign.numericValue ?? 24), 128, 134);
        break;
      }
      case 'speed_max': {
        drawCircle('#ffffff', '#dc2626');
        ctx.fillStyle = '#111827';
        ctx.font = '900 108px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(sign.numericValue ?? 24), 128, 134);
        break;
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return { tex, w, h };
}

interface SharedSignMats {
  poleMat: THREE.MeshStandardMaterial;
  plinthMat: THREE.MeshStandardMaterial;
  backMat: THREE.MeshStandardMaterial;
  bandMat: THREE.MeshStandardMaterial;
}

function buildSignMesh(
  sign: SignSpec,
  groundY: number,
  maxAnisotropy: number,
  shared: SharedSignMats,
  omitPole = false,
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(sign.position.x, groundY, sign.position.z);
  g.rotation.y = sign.yaw;

  const poleH = sign.kind === 'station_header' ? 2.55 : sign.kind === 'class_lane' ? 2.3 : 2.4;
  if (!omitPole) {
    // Chân đế bê tông đúc chuẩn biển báo Việt Nam
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.28), shared.plinthMat);
    plinth.position.y = 0.11;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    g.add(plinth);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, poleH, 8), shared.poleMat);
    pole.position.y = poleH * 0.5;
    pole.castShadow = true;
    g.add(pole);

    // Vòng phản quang đỏ trên thân cột biển báo
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.22, 8), shared.bandMat);
    band.position.y = 1.15;
    g.add(band);
  }

  const { tex, w, h } = createSignFaceTexture(sign);
  tex.anisotropy = maxAnisotropy;
  const faceMat = new THREE.MeshStandardMaterial({
    map: tex,
    transparent: true,
    alphaTest: 0.25,
    side: THREE.DoubleSide,
    roughness: 0.36,
  });
  // Mặt sau tấm tôn biển báo (tạo độ dày thật khi nhìn từ sau lưng)
  const backPlate = new THREE.Mesh(new THREE.BoxGeometry(w * 0.92, h * 0.92, 0.024), shared.backMat);
  backPlate.position.set(0, poleH - 0.15, 0.028);
  g.add(backPlate);

  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), faceMat);
  face.position.set(0, poleH - 0.15, 0.046);
  g.add(face);

  // Đối với biển tốc độ ở bài đổi số (mốc 2 và 3), gắn thêm biển phụ chữ ngay bên dưới như Hình 17
  if ((sign.kind === 'speed_min' || sign.kind === 'speed_max') && sign.label) {
    const sub = createSignFaceTexture({
      ...sign,
      kind: 'shift_start',
      label: sign.label,
    });
    sub.tex.anisotropy = maxAnisotropy;
    const subFace = new THREE.Mesh(
      new THREE.PlaneGeometry(sub.w * 0.85, sub.h * 0.85),
      new THREE.MeshStandardMaterial({ map: sub.tex, roughness: 0.42, side: THREE.DoubleSide }),
    );
    subFace.position.set(0, poleH - 0.84, 0.046);
    g.add(subFace);
  }

  return g;
}

function buildTrafficLightPole(
  poleSpec: CourseLayout['intersection']['poles'][number],
): { group: THREE.Group; visual: PoleVisual } {
  const g = new THREE.Group();
  g.position.set(poleSpec.position.x, 0, poleSpec.position.z);
  g.rotation.y = poleSpec.yaw;

  const metalMat = new THREE.MeshStandardMaterial({ color: 0x374151, metalness: 0.65, roughness: 0.4 });
  const housingMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.55 });

  // Cột đứng + cần vươn ngắn
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.10, 4.3, 10), metalMat);
  mast.position.y = 2.15;
  mast.castShadow = true;
  g.add(mast);

  const housing = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.18, 0.28), housingMat);
  housing.position.set(0, 3.65, 0.12);
  housing.castShadow = true;
  g.add(housing);

  const redMat = new THREE.MeshStandardMaterial({ color: 0x450a0a, emissive: 0xef4444, emissiveIntensity: 0.1 });
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0x422006, emissive: 0xfacc15, emissiveIntensity: 0.1 });
  const greenMat = new THREE.MeshStandardMaterial({ color: 0x052e16, emissive: 0x22c55e, emissiveIntensity: 0.1 });

  const lensGeo = new THREE.CircleGeometry(0.13, 18);
  const redLens = new THREE.Mesh(lensGeo, redMat);
  redLens.position.set(0, 4.02, 0.27);
  const yellowLens = new THREE.Mesh(lensGeo, yellowMat);
  yellowLens.position.set(0, 3.66, 0.27);
  const greenLens = new THREE.Mesh(lensGeo, greenMat);
  greenLens.position.set(0, 3.30, 0.27);
  g.add(redLens, yellowLens, greenLens);

  // Hộp đếm ngược điện tử ngay cạnh hộp đèn
  const cdCanvas = document.createElement('canvas');
  cdCanvas.width = 128;
  cdCanvas.height = 128;
  const cdCtx = cdCanvas.getContext('2d')!;
  const cdTex = new THREE.CanvasTexture(cdCanvas);
  cdTex.colorSpace = THREE.SRGBColorSpace;

  const cdBox = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.20), housingMat);
  cdBox.position.set(0.44, 3.82, 0.12);
  g.add(cdBox);

  const cdScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.36, 0.36),
    new THREE.MeshBasicMaterial({ map: cdTex }),
  );
  cdScreen.position.set(0.44, 3.82, 0.23);
  g.add(cdScreen);

  // Bảng phụ ghi rõ hướng đi của lượt này (Đi thẳng / Rẽ trái / Rẽ phải)
  const dirTex = createSignFaceTexture({
    id: `tl_lbl_${poleSpec.id}`,
    stationId: 'nga_tu',
    kind: 'station_header',
    position: poleSpec.position,
    yaw: poleSpec.yaw,
    label: poleSpec.passIndex ? `Lượt ${poleSpec.passIndex}` : 'Ngã tư',
    sublabel: poleSpec.directionLabel,
  });
  const dirPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 0.48),
    new THREE.MeshStandardMaterial({ map: dirTex.tex, roughness: 0.4, side: THREE.DoubleSide }),
  );
  dirPlate.position.set(0, 2.55, 0.14);
  g.add(dirPlate);

  return {
    group: g,
    visual: {
      axis: poleSpec.axis,
      redMat,
      yellowMat,
      greenMat,
      countdownCtx: cdCtx,
      countdownTex: cdTex,
      lastKey: '',
    },
  };
}

function paintCountdown(ctx: CanvasRenderingContext2D, color: SignalColor, sec: number): void {
  ctx.fillStyle = '#090d14';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = color === 'green' ? '#4ade80' : color === 'yellow' ? '#facc15' : '#f87171';
  ctx.font = '900 74px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(sec).padStart(2, '0'), 64, 68);
}

/**
 * Dựng toàn bộ sân sát hạch 3D 11 bài từ CourseLayout (một nguồn hình học duy nhất).
 */
export function buildCourse3D(layout: CourseLayout, maxAnisotropy: number): CourseVisualRig {
  const root = new THREE.Group();
  root.name = `course_3d_${layout.cls}`;
  const disposables: { dispose(): void }[] = [];

  const fb = layout.fenceBounds;
  const fcx = (fb.minX + fb.maxX) * 0.5;
  const fcz = (fb.minZ + fb.maxZ) * 0.5;
  const fSpanX = fb.maxX - fb.minX;
  const fSpanZ = fb.maxZ - fb.minZ;

  // 1a. Nền cảnh quan ngoài rào (cỏ đồng quê ở bên ngoài hàng rào sân)
  const grassTex = createGrassTexture(maxAnisotropy);
  const grassMat = new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.95, metalness: 0.0 });
  const grassGeo = new THREE.PlaneGeometry(920, 920);
  grassGeo.rotateX(-Math.PI / 2);
  const grass = new THREE.Mesh(grassGeo, grassMat);
  grass.position.set(fcx, -0.06, fcz);
  grass.receiveShadow = true;
  root.add(grass);
  disposables.push(grassTex, grassMat, grassGeo);

  // 1b. Nền sân trong hàng rào = LỘ NHỰA BÊ TÔNG (KHÔNG phải bãi cỏ!)
  const yardTex = createAsphaltTexture(maxAnisotropy);
  yardTex.repeat.set(Math.max(12, Math.round(fSpanX / 9)), Math.max(12, Math.round(fSpanZ / 9)));
  const yardMat = new THREE.MeshStandardMaterial({
    map: yardTex,
    color: 0xbac2cc,
    roughness: 0.92,
    metalness: 0.03,
  });
  const yardGeo = new THREE.PlaneGeometry(fSpanX, fSpanZ);
  yardGeo.rotateX(-Math.PI / 2);
  const yardMesh = new THREE.Mesh(yardGeo, yardMat);
  yardMesh.position.set(fcx, -0.016, fcz);
  yardMesh.receiveShadow = true;
  root.add(yardMesh);
  disposables.push(yardTex, yardMat, yardGeo);

  // 1c. Nền bê tông sáng hơn cho các khu Bài 4, Bài 7, Bài 10 (sát ảnh thực tế)
  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0x7b838e,
    roughness: 0.9,
    metalness: 0.02,
  });
  for (const pad of layout.concretePads) {
    const pw = pad.bounds.maxX - pad.bounds.minX;
    const pl = pad.bounds.maxZ - pad.bounds.minZ;
    const pGeo = new THREE.PlaneGeometry(pw, pl);
    pGeo.rotateX(-Math.PI / 2);
    const pMesh = new THREE.Mesh(pGeo, concreteMat);
    pMesh.position.set(
      (pad.bounds.minX + pad.bounds.maxX) * 0.5,
      -0.009,
      (pad.bounds.minZ + pad.bounds.maxZ) * 0.5,
    );
    pMesh.receiveShadow = true;
    root.add(pMesh);
    disposables.push(pGeo);
  }
  disposables.push(concreteMat);

  // 1c-bis. Nền bê tông dạng đa giác bất kỳ (4 dải đường chữ S đã làm mượt ôm sát mép cỏ trong sơ đồ SVG)
  if (layout.concretePolygons && layout.concretePolygons.length > 0) {
    const concretePolyMat = new THREE.MeshStandardMaterial({
      color: 0x737c88,
      roughness: 0.9,
      metalness: 0.02,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -0.5,
    });
    for (const poly of layout.concretePolygons) {
      if (poly.outer.length < 3) continue;
      const shape = new THREE.Shape(poly.outer.map((p) => new THREE.Vector2(p.x, p.z)));
      for (const h of poly.holes ?? []) {
        shape.holes.push(new THREE.Path(h.map((p) => new THREE.Vector2(p.x, p.z))));
      }
      const polyGeo = new THREE.ShapeGeometry(shape, 1);
      polyGeo.rotateX(Math.PI / 2);
      const polyMesh = new THREE.Mesh(polyGeo, concretePolyMat);
      polyMesh.position.set(0, 0.002, 0);
      polyMesh.receiveShadow = true;
      root.add(polyMesh);
      disposables.push(polyGeo);
    }
    disposables.push(concretePolyMat);
  }

  // 1d. Đảo cỏ: sinh tự động từ các lỗ kín giữa mạng đường (viền = tim bó vỉa nên cỏ nằm gọn trong tường vỉa)
  const islandGrassTex = createGrassTexture(maxAnisotropy);
  islandGrassTex.repeat.set(0.22, 0.22);
  const islandGrassMat = new THREE.MeshStandardMaterial({ map: islandGrassTex, roughness: 0.94, side: THREE.DoubleSide });
  for (const isl of layout.grassPolygons) {
    const shape = new THREE.Shape(isl.outer.map((p) => new THREE.Vector2(p.x, p.z)));
    for (const h of isl.holes) {
      shape.holes.push(new THREE.Path(h.map((p) => new THREE.Vector2(p.x, p.z))));
    }
    const lawnGeo = new THREE.ShapeGeometry(shape, 1);
    lawnGeo.rotateX(Math.PI / 2);
    const lawnMesh = new THREE.Mesh(lawnGeo, islandGrassMat);
    lawnMesh.position.set(0, 0.14, 0);
    lawnMesh.receiveShadow = true;
    root.add(lawnMesh);
    disposables.push(lawnGeo);
  }
  disposables.push(islandGrassTex, islandGrassMat);

  // 2. Mặt đường bê tông nhựa chính + toàn bộ các làn phụ phân hạng B/C/D/E (gộp 1 mesh!)
  const asphaltTex = createAsphaltTexture(maxAnisotropy);
  const asphaltMat = new THREE.MeshStandardMaterial({
    map: asphaltTex,
    roughness: 0.86,
    metalness: 0.04,
  });
  const allRoadRibbons = [...layout.roadSurfaces, ...layout.auxiliaryRoads].map((r: RoadSurface) => ({
    points: r.points,
    width: r.width + 0.55,
  }));
  const roadGeo = buildMergedRibbonGeometry(allRoadRibbons, 0.0, 0.25, 0.16);
  const roadsMesh = new THREE.Mesh(roadGeo, asphaltMat);
  roadsMesh.receiveShadow = true;
  root.add(roadsMesh);
  disposables.push(asphaltTex, asphaltMat, roadGeo);

  // 3. Vạch giới hạn trắng 0,1 m + vạch vệt bánh xe (cả tuyến chính và các làn/chuồng phụ B/C/D/E)
  const whiteLimitLines = [...layout.limitLines, ...layout.auxiliaryMarkings].filter(
    (l: LimitLine) => l.kind !== 'center_divider' && l.kind !== 'wheel_track',
  );
  const whiteMat = new THREE.MeshStandardMaterial({
    color: 0xf4f7fb,
    roughness: 0.72,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const whiteGeo = buildMergedRibbonGeometry(
    whiteLimitLines.map((l) => ({ points: l.points, width: l.width })),
    0.015,
    1,
    1,
  );
  root.add(new THREE.Mesh(whiteGeo, whiteMat));
  disposables.push(whiteMat, whiteGeo);

  // 3b. Vạch chia làn nét đứt màu trắng trên các trục chính (gộp 1 mesh)
  const dashSegments: { points: Vec2[]; width: number }[] = [];
  for (const poly of layout.dashedLines) {
    if (poly.length < 2) continue;
    for (let i = 0; i < poly.length - 1; i++) {
      const a = poly[i];
      const b = poly[i + 1];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      const step = 4.4;
      const dashLen = 2.2;
      for (let d = 0.5; d + dashLen < len; d += step) {
        const t0 = d / len;
        const t1 = Math.min(1, (d + dashLen) / len);
        dashSegments.push({
          width: 0.13,
          points: [
            { x: a.x + (b.x - a.x) * t0, z: a.z + (b.z - a.z) * t0 },
            { x: a.x + (b.x - a.x) * t1, z: a.z + (b.z - a.z) * t1 },
          ],
        });
      }
    }
  }
  if (dashSegments.length > 0) {
    const dashGeo = buildMergedRibbonGeometry(dashSegments, 0.016, 1, 1);
    root.add(new THREE.Mesh(dashGeo, whiteMat));
    disposables.push(dashGeo);
  }

  // 3c. Vạch mắt võng chéo trắng (gore markings) tại các nút chuyển làn
  const hatchRibbons: { points: Vec2[]; width: number }[] = [];
  for (const hz of layout.hatchedZones as HatchedZoneSpec[]) {
    const fx = Math.sin(hz.yaw);
    const fz = Math.cos(hz.yaw);
    const lx = Math.cos(hz.yaw);
    const lz = -Math.sin(hz.yaw);
    const hw = hz.width * 0.5;
    const hl = hz.length * 0.5;
    const toW = (u: number, v: number): Vec2 => ({
      x: hz.center.x + fx * u + lx * v,
      z: hz.center.z + fz * u + lz * v,
    });
    // Khung bao ngoài
    hatchRibbons.push({
      width: 0.11,
      points: [toW(-hl, -hw), toW(hl, -hw), toW(hl, hw), toW(-hl, hw), toW(-hl, -hw)],
    });
    // Các sọc chéo 45° bên trong
    for (let s = -hl + 0.5; s < hl; s += 0.82) {
      hatchRibbons.push({
        width: 0.18,
        points: [toW(Math.max(-hl, s - 0.5), -hw + 0.12), toW(Math.min(hl, s + 0.5), hw - 0.12)],
      });
    }
  }
  if (hatchRibbons.length > 0) {
    const hatchGeo = buildMergedRibbonGeometry(hatchRibbons, 0.017, 1, 1);
    root.add(new THREE.Mesh(hatchGeo, whiteMat));
    disposables.push(hatchGeo);
  }

  // 4. Vạch vàng chia tim đường tại ngã tư
  const yellowLines = layout.limitLines.filter((l: LimitLine) => l.kind === 'center_divider');
  const yellowMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.62,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  if (yellowLines.length > 0) {
    const yellowGeo = buildMergedRibbonGeometry(
      yellowLines.map((l) => ({ points: l.points, width: l.width })),
      0.019,
      1,
      1,
    );
    root.add(new THREE.Mesh(yellowGeo, yellowMat));
    disposables.push(yellowGeo);
  }
  disposables.push(yellowMat);

  // 4b. Vệt vàng bánh xe Bài 4 (tách riêng với màu vàng sáng nổi bật + chiều cao y=0,028 để luôn thấy rõ trên cả nhựa lẫn bê tông!)
  const wheelTrackYellow = [...layout.limitLines, ...layout.auxiliaryMarkings].filter(
    (l: LimitLine) => l.kind === 'wheel_track',
  );
  if (wheelTrackYellow.length > 0) {
    const wtYellowMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xca8a04,
      emissiveIntensity: 0.24,
      roughness: 0.48,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const wtYellowGeo = buildMergedRibbonGeometry(
      wheelTrackYellow.map((l) => ({ points: l.points, width: Math.max(l.width, 0.22) })),
      0.028,
      1,
      1,
    );
    root.add(new THREE.Mesh(wtYellowGeo, wtYellowMat));
    disposables.push(wtYellowMat, wtYellowGeo);
  }

  // 5. Vạch dừng chuẩn 0,2 m (hỗ trợ cả vạch dừng trắng thông thường lẫn cặp vạch vàng + vạch trắng tách biệt tại Ngã tư Bài 5)
  for (const sl of layout.stopLines as StopLine[]) {
    const y = layout.ground.heightAt(sl.center.x, sl.center.z);
    const geo = new THREE.PlaneGeometry(sl.roadWidth, sl.color === 'yellow' ? Math.max(sl.lineWidth, 0.26) : sl.lineWidth);
    geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, sl.color === 'yellow' ? yellowMat : whiteMat);
    m.position.set(sl.center.x, y + 0.024, sl.center.z);
    m.rotation.order = 'YXZ';
    m.rotation.y = sl.yaw;
    if (sl.stationId === 'doc') {
      m.rotation.x = -Math.atan(layout.ramp.upGrade);
    }
    root.add(m);
    disposables.push(geo);

    // Nếu là Bài 5 Ngã tư có cặp vạch trắng + vạch vàng cách nhau 1 đoạn -> vẽ thêm vạch trắng phía sát vạch đi bộ
    if (sl.secondaryWhiteCenter) {
      const yW = layout.ground.heightAt(sl.secondaryWhiteCenter.x, sl.secondaryWhiteCenter.z);
      const wGeo = new THREE.PlaneGeometry(sl.roadWidth, sl.lineWidth);
      wGeo.rotateX(-Math.PI / 2);
      const wm = new THREE.Mesh(wGeo, whiteMat);
      wm.position.set(sl.secondaryWhiteCenter.x, yW + 0.023, sl.secondaryWhiteCenter.z);
      wm.rotation.order = 'YXZ';
      wm.rotation.y = sl.yaw;
      root.add(wm);
      disposables.push(wGeo);
    }
  }

  // 5b. Vạch vàng canh 2 bánh xe sau + cọc tiêu ngắm đỏ-vàng tại Bài 2 (người đi bộ), Bài 3 (dốc cầu), Bài 8 (đường sắt)
  const guidePoleBlackMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });
  const guideDiscRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 });
  for (const sg of layout.stopGuides as StopGuideSpec[]) {
    const pitch = sg.stationId === 'doc' ? -Math.atan(layout.ramp.upGrade) : 0;

    // Vạch vàng canh 2 bánh xe sau bản 0,24 m: khi 2 bánh sau vừa chạm vạch vàng này -> đầu xe dừng đúng vùng đạt 0..50 cm trước vạch trắng
    const yMain = layout.ground.heightAt(sg.center.x, sg.center.z);
    const mainGeo = new THREE.PlaneGeometry(sg.roadWidth + 0.28, 0.24);
    mainGeo.rotateX(-Math.PI / 2);
    const mainBar = new THREE.Mesh(mainGeo, yellowMat);
    mainBar.position.set(sg.center.x, yMain + 0.022, sg.center.z);
    mainBar.rotation.order = 'YXZ';
    mainBar.rotation.y = sg.yaw;
    mainBar.rotation.x = pitch;
    root.add(mainBar);
    disposables.push(mainGeo);

    // Hai dấu vạch vàng nhỏ dọc mép ngoài 2 bên (giúp nhìn từ gương chiếu hậu 2 bên dễ thấy đúng điểm chạm bánh sau)
    const tickGeo = new THREE.PlaneGeometry(0.16, 0.54);
    tickGeo.rotateX(-Math.PI / 2);
    const cosY = Math.cos(sg.yaw);
    const sinY = Math.sin(sg.yaw);
    for (const side of [-1, 1]) {
      const off = side * (sg.roadWidth * 0.5 + 0.06);
      const tx = sg.center.x + cosY * off;
      const tz = sg.center.z - sinY * off;
      const ty = layout.ground.heightAt(tx, tz);
      const tick = new THREE.Mesh(tickGeo, yellowMat);
      tick.position.set(tx, ty + 0.023, tz);
      tick.rotation.order = 'YXZ';
      tick.rotation.y = sg.yaw;
      tick.rotation.x = pitch;
      root.add(tick);
    }
    disposables.push(tickGeo);

    // Cọc tiêu canh dừng sơn vàng-đen & đĩa ngắm đỏ bên lề phải (ngang vai người lái khi 2 bánh sau chạm vạch vàng)
    const yPole = layout.ground.heightAt(sg.polePosition.x, sg.polePosition.z);
    const poleLower = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 0.65, 8), guidePoleBlackMat);
    poleLower.position.set(sg.polePosition.x, yPole + 0.325, sg.polePosition.z);
    const poleUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.55, 8), yellowMat);
    poleUpper.position.set(sg.polePosition.x, yPole + 0.925, sg.polePosition.z);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.03, 12), guideDiscRedMat);
    disc.position.set(sg.polePosition.x, yPole + 1.24, sg.polePosition.z);
    disc.rotation.z = Math.PI / 2;
    disc.rotation.y = sg.yaw;
    root.add(poleLower, poleUpper, disc);
  }
  disposables.push(guidePoleBlackMat, guideDiscRedMat);

  // 6. Vạch đi bộ qua đường (InstancedMesh -> chỉ 1 draw call cho toàn bộ 5 vạch đi bộ!)
  const cwMatrices: THREE.Matrix4[] = [];
  const cwDummy = new THREE.Object3D();
  for (const cw of layout.crosswalks as CrosswalkSpec[]) {
    const step = 0.84;
    const count = Math.max(3, Math.floor(cw.roadWidth / step));
    const startX = -((count - 1) * step) * 0.5;
    const cosY = Math.cos(cw.yaw);
    const sinY = Math.sin(cw.yaw);
    for (let i = 0; i < count; i++) {
      const lx = startX + i * step;
      cwDummy.position.set(cw.center.x + lx * cosY, 0.017, cw.center.z - lx * sinY);
      cwDummy.rotation.set(0, cw.yaw, 0);
      cwDummy.scale.set(0.42, 1, cw.depth);
      cwDummy.updateMatrix();
      cwMatrices.push(cwDummy.matrix.clone());
    }
  }
  if (cwMatrices.length > 0) {
    const unitStripeGeo = new THREE.PlaneGeometry(1, 1);
    unitStripeGeo.rotateX(-Math.PI / 2);
    const cwInst = new THREE.InstancedMesh(unitStripeGeo, whiteMat, cwMatrices.length);
    cwMatrices.forEach((m, i) => cwInst.setMatrixAt(i, m));
    cwInst.computeBoundingSphere();
    root.add(cwInst);
    disposables.push(unitStripeGeo);
  }

  // 6b. Dải ống hơi cảm biến cao su màu đen nổi trên 2 thanh vệt bánh xe Bài 4 (Hàng đinh, cả 4 làn B/C/D/E)
  const wheelTrackRails = wheelTrackYellow.filter((l) => !l.id.includes('_guide_'));
  if (wheelTrackRails.length > 0) {
    const sensorMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.7,
      metalness: 0.18,
    });
    const sensorGeo = buildMergedRibbonGeometry(
      wheelTrackRails.map((l) => ({ points: l.points, width: 0.08 })),
      0.036,
      1,
      1,
    );
    root.add(new THREE.Mesh(sensorGeo, sensorMat));
    disposables.push(sensorMat, sensorGeo);
  }

  // 7. Ô đỗ ghép dọc / ghép ngang: phủ sắc nền nhạt giúp người mới nhận rõ lòng ô đỗ
  const bayTintMat = new THREE.MeshStandardMaterial({
    color: 0x32465c,
    roughness: 0.88,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  for (const pz of layout.parkingZones) {
    const geo = new THREE.PlaneGeometry(pz.width - 0.12, pz.length - 0.12);
    geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, bayTintMat);
    m.position.set(pz.center.x, 0.01, pz.center.z);
    m.rotation.y = pz.yaw;
    root.add(m);
    disposables.push(geo);
  }
  disposables.push(bayTintMat);

  // 8. Chữ sơn trên mặt đường (XUẤT PHÁT, KẾT THÚC, B/C/D/E, 10) & mũi tên chỉ hướng (tái sử dụng material để gộp draw-call!)
  const textMatCache = new Map<string, THREE.MeshStandardMaterial>();
  for (const rt of layout.roadTexts as RoadTextSpec[]) {
    let mat = textMatCache.get(rt.text);
    if (!mat) {
      const tex = createRoadTextTexture(rt.text);
      tex.anisotropy = maxAnisotropy;
      mat = new THREE.MeshStandardMaterial({
        map: tex,
        transparent: true,
        roughness: 0.75,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      });
      textMatCache.set(rt.text, mat);
      disposables.push(tex, mat);
    }
    const geo = new THREE.PlaneGeometry(rt.width, rt.length);
    geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(rt.position.x, 0.02, rt.position.z);
    m.rotation.y = rt.yaw + Math.PI;
    root.add(m);
    disposables.push(geo);
  }

  const arrowMatCache = new Map<string, THREE.MeshStandardMaterial>();
  const getArrowMat = (k: 'straight' | 'left' | 'right'): THREE.MeshStandardMaterial => {
    let mat = arrowMatCache.get(k);
    if (!mat) {
      const t = createArrowTexture(k);
      t.anisotropy = maxAnisotropy;
      mat = new THREE.MeshStandardMaterial({
        map: t,
        transparent: true,
        roughness: 0.78,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      });
      arrowMatCache.set(k, mat);
      disposables.push(t, mat);
    }
    return mat;
  };
  const arrowGeo = new THREE.PlaneGeometry(1.6, 2.6);
  arrowGeo.rotateX(-Math.PI / 2);
  disposables.push(arrowGeo);

  for (const ar of layout.roadArrows as RoadArrowSpec[]) {
    const m = new THREE.Mesh(arrowGeo, getArrowMat(ar.kind));
    m.position.set(ar.position.x, 0.017, ar.position.z);
    m.rotation.y = ar.yaw + Math.PI;
    root.add(m);
  }

  // 9. Toàn bộ bờ bó vỉa xi măng đúc nổi cao 0,22 m (gộp tuyến chính & các lối phụ thành 1 mesh duy nhất!)
  const curbTex = createCurbStripeTexture(maxAnisotropy);
  const curbMat = new THREE.MeshStandardMaterial({
    map: curbTex,
    roughness: 0.84,
    metalness: 0.04,
  });
  const allCurbs = [...layout.curbLines, ...layout.auxiliaryCurbs];
  const minCurbWidth = layout.layoutKind === 'svg' ? 0.34 : 0.6;
  const curbsGeo = buildMergedCurbsGeometry(allCurbs, minCurbWidth);
  const curbsMesh = new THREE.Mesh(curbsGeo, curbMat);
  curbsMesh.castShadow = true;
  curbsMesh.receiveShadow = true;
  root.add(curbsMesh);
  // Nền bê tông chân bó vỉa (dải rãnh thoát nước tạo bậc chân vỉa chắc chắn, chân thực)
  const curbGutterMat = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.92 });
  const curbGutterGeo = buildMergedRibbonGeometry(
    allCurbs.map((c) => ({ points: c.points, width: Math.max(c.width, 0.34) + 0.18 })),
    0.011,
    0.5,
    1,
  );
  const curbGutterMesh = new THREE.Mesh(curbGutterGeo, curbGutterMat);

  // 9b. Đèn đinh phản quang / ánh sáng nhẹ chiếu lên từ mặt đường tại các trục phân làn giữa đường (2 draw calls!)
  let guideLightGlowMat: THREE.MeshStandardMaterial | null = null;
  if (layout.guideLights && layout.guideLights.length > 0) {
    const studBaseGeo = new THREE.CylinderGeometry(0.11, 0.13, 0.022, 10);
    studBaseGeo.translate(0, 0.011, 0);
    const studBaseMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      metalness: 0.55,
      roughness: 0.42,
    });
    const studGlowGeo = new THREE.CylinderGeometry(0.082, 0.092, 0.014, 10);
    studGlowGeo.translate(0, 0.024, 0);
    guideLightGlowMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x7dd3fc,
      emissiveIntensity: 0.75,
      roughness: 0.2,
      metalness: 0.1,
    });
    const studBases = new THREE.InstancedMesh(studBaseGeo, studBaseMat, layout.guideLights.length);
    const studGlows = new THREE.InstancedMesh(studGlowGeo, guideLightGlowMat, layout.guideLights.length);
    const gDummy = new THREE.Object3D();
    layout.guideLights.forEach((pt, i) => {
      const yG = layout.ground.heightAt(pt.x, pt.z);
      gDummy.position.set(pt.x, yG, pt.z);
      gDummy.rotation.set(0, 0, 0);
      gDummy.scale.set(1, 1, 1);
      gDummy.updateMatrix();
      studBases.setMatrixAt(i, gDummy.matrix);
      studGlows.setMatrixAt(i, gDummy.matrix);
    });
    studBases.computeBoundingSphere();
    studGlows.computeBoundingSphere();
    root.add(studBases, studGlows);
    disposables.push(studBaseGeo, studBaseMat, studGlowGeo, guideLightGlowMat);
  }
  curbGutterMesh.receiveShadow = true;
  root.add(curbGutterMesh);
  disposables.push(curbTex, curbMat, curbsGeo, curbGutterMat, curbGutterGeo);

  // 10. Cầu dốc 10% Bài 3 + giao cắt đường sắt Bài 8
  root.add(buildRamp3D(layout.ramp, asphaltMat, curbMat));
  root.add(buildRailCrossing3D(layout.railCrossing));

  // 11. Đèn tín hiệu 3 màu có đếm ngược tại Ngã tư (Bài 5)
  const poleVisuals: PoleVisual[] = [];
  for (const p of layout.intersection.poles) {
    const { group, visual } = buildTrafficLightPole(p);
    root.add(group);
    poleVisuals.push(visual);
    disposables.push(visual.countdownTex, visual.redMat, visual.yellowMat, visual.greenMat);
  }

  // 12. Toàn bộ biển báo, biển tên bài & biển phân hạng B/C/D/E (gộp chân đế/cột/vòng đỏ bằng InstancedMesh -> siêu nhẹ!)
  const sharedSignMats: SharedSignMats = {
    poleMat: new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.62, roughness: 0.35 }),
    plinthMat: new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.9 }),
    backMat: new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.45, roughness: 0.55 }),
    bandMat: new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 }),
  };
  disposables.push(sharedSignMats.poleMat, sharedSignMats.plinthMat, sharedSignMats.backMat, sharedSignMats.bandMat);

  if (layout.signs.length > 0) {
    const signCount = layout.signs.length;
    const plinthGeo = new THREE.BoxGeometry(0.28, 0.22, 0.28);
    const poleGeo = new THREE.CylinderGeometry(0.042, 0.048, 1.0, 8);
    const bandGeo = new THREE.CylinderGeometry(0.048, 0.048, 0.22, 8);
    const plinthInst = new THREE.InstancedMesh(plinthGeo, sharedSignMats.plinthMat, signCount);
    const poleInst = new THREE.InstancedMesh(poleGeo, sharedSignMats.poleMat, signCount);
    const bandInst = new THREE.InstancedMesh(bandGeo, sharedSignMats.bandMat, signCount);
    plinthInst.receiveShadow = true;
    poleInst.castShadow = true;

    const sDummy = new THREE.Object3D();
    layout.signs.forEach((sign, idx) => {
      const gy = layout.ground.heightAt(sign.position.x, sign.position.z);
      const poleH = sign.kind === 'station_header' ? 2.55 : sign.kind === 'class_lane' ? 2.3 : 2.4;

      sDummy.position.set(sign.position.x, gy + 0.11, sign.position.z);
      sDummy.rotation.set(0, sign.yaw, 0);
      sDummy.scale.set(1, 1, 1);
      sDummy.updateMatrix();
      plinthInst.setMatrixAt(idx, sDummy.matrix);

      sDummy.position.set(sign.position.x, gy + poleH * 0.5, sign.position.z);
      sDummy.scale.set(1, poleH, 1);
      sDummy.updateMatrix();
      poleInst.setMatrixAt(idx, sDummy.matrix);

      sDummy.position.set(sign.position.x, gy + 1.15, sign.position.z);
      sDummy.scale.set(1, 1, 1);
      sDummy.updateMatrix();
      bandInst.setMatrixAt(idx, sDummy.matrix);

      root.add(buildSignMesh(sign, gy, maxAnisotropy, sharedSignMats, true));
    });
    plinthInst.computeBoundingSphere();
    poleInst.computeBoundingSphere();
    bandInst.computeBoundingSphere();
    root.add(plinthInst, poleInst, bandInst);
    disposables.push(plinthGeo, poleGeo, bandGeo);
  }

  // 13. Bối cảnh sân sát hạch Việt Nam: nhà điều hành 2 tầng ngoài hàng rào + bãi xe chờ góc Tây Nam + người đi bộ
  const building = new THREE.Group();
  building.position.set(fb.maxX - 18, 0, fb.minZ - 9);
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xe8e5dc, roughness: 0.85 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x2d435b, roughness: 0.6 });
  const winMat = new THREE.MeshStandardMaterial({ color: 0x20354b, roughness: 0.2, metalness: 0.4 });
  const bBody = new THREE.Mesh(new THREE.BoxGeometry(22, 8.0, 11), wallMat);
  bBody.position.y = 4.0;
  bBody.castShadow = true;
  bBody.receiveShadow = true;
  building.add(bBody);
  const bRoof = new THREE.Mesh(new THREE.BoxGeometry(23.5, 0.7, 12.4), roofMat);
  bRoof.position.y = 8.35;
  building.add(bRoof);
  for (let row = 0; row < 2; row++) {
    const ws = new THREE.Mesh(new THREE.BoxGeometry(18.5, 1.6, 0.25), winMat);
    ws.position.set(0, 2.3 + row * 3.5, 5.55);
    building.add(ws);
  }
  const bannerTex = createRoadTextTexture('TRUNG TÂM SÁT HẠCH LÁI XE');
  const bannerBack = new THREE.Mesh(
    new THREE.BoxGeometry(14, 1.6, 0.25),
    new THREE.MeshStandardMaterial({ color: 0x164a96, roughness: 0.45 }),
  );
  bannerBack.position.set(0, 9.4, 5.6);
  building.add(bannerBack);
  const bannerFront = new THREE.Mesh(
    new THREE.PlaneGeometry(13.2, 1.35),
    new THREE.MeshStandardMaterial({ map: bannerTex, transparent: true, roughness: 0.4 }),
  );
  bannerFront.position.set(0, 9.4, 5.75);
  building.add(bannerFront);
  root.add(building);
  disposables.push(wallMat, roofMat, winMat, bannerTex);

  // Bãi xe chờ góc Tây Nam (dùng đúng layout.waitingLot với 4 xe đỗ nhiều màu)
  const wl = layout.waitingLot;
  const lotW = wl.maxX - wl.minX;
  const lotL = wl.maxZ - wl.minZ;
  const lotX = (wl.minX + wl.maxX) * 0.5;
  const lotZ = (wl.minZ + wl.maxZ) * 0.5;
  const lotPadMat = new THREE.MeshStandardMaterial({ color: 0x2c333c, roughness: 0.92 });
  const lotPadGeo = new THREE.PlaneGeometry(lotW, lotL);
  lotPadGeo.rotateX(-Math.PI / 2);
  const lotPad = new THREE.Mesh(lotPadGeo, lotPadMat);
  lotPad.position.set(lotX, 0.008, lotZ);
  lotPad.receiveShadow = true;
  root.add(lotPad);
  disposables.push(lotPadMat, lotPadGeo);

  // Đội xe đỗ chờ sát hạch đa chủng loại (sedan vàng, hatchback đen, sedan đỏ, xe khách/tải trắng giống ảnh mẫu!)
  const parkedConfigs: { color: number; w: number; l: number; bodyH: number; cabL: number; cabH: number; cabZ: number }[] = [
    { color: 0xeab308, w: 1.72, l: 4.35, bodyH: 0.62, cabL: 2.05, cabH: 0.56, cabZ: -0.15 },
    { color: 0x263140, w: 1.76, l: 4.15, bodyH: 0.66, cabL: 2.35, cabH: 0.60, cabZ: -0.25 },
    { color: 0xb91c1c, w: 1.78, l: 4.45, bodyH: 0.64, cabL: 2.15, cabH: 0.56, cabZ: -0.10 },
    { color: 0xf1f5f9, w: 2.02, l: 5.85, bodyH: 0.88, cabL: 4.85, cabH: 1.05, cabZ: -0.20 },
  ];
  const parkedGlassMat = new THREE.MeshStandardMaterial({ color: 0x162231, roughness: 0.14, metalness: 0.58 });
  const parkedWheelMat = new THREE.MeshStandardMaterial({ color: 0x181a1f, roughness: 0.88 });
  const parkedRimMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.85 });
  const parkedLampMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xfff4cc, emissiveIntensity: 0.35 });
  const parkedWheelGeo = new THREE.CylinderGeometry(0.30, 0.30, 0.21, 12);
  parkedWheelGeo.rotateZ(Math.PI / 2);
  const stallGeo = new THREE.PlaneGeometry(0.12, Math.min(6.4, lotL - 1.5));
  stallGeo.rotateX(-Math.PI / 2);

  parkedConfigs.forEach((cfg, i) => {
    const carBodyMat = new THREE.MeshPhysicalMaterial({
      color: cfg.color,
      roughness: 0.24,
      metalness: 0.18,
      clearcoat: 0.9,
      clearcoatRoughness: 0.1,
    });
    const px = lotX - 5.6 + i * 3.7;
    const carG = new THREE.Group();
    carG.position.set(px, 0, lotZ);

    const lower = new THREE.Mesh(new THREE.BoxGeometry(cfg.w, cfg.bodyH, cfg.l), carBodyMat);
    lower.position.y = 0.26 + cfg.bodyH * 0.5;
    lower.castShadow = true;
    lower.receiveShadow = true;

    const cab = new THREE.Mesh(new THREE.BoxGeometry(cfg.w * 0.86, cfg.cabH, cfg.cabL), carBodyMat);
    cab.position.set(0, 0.26 + cfg.bodyH + cfg.cabH * 0.48, cfg.cabZ);
    cab.castShadow = true;

    const winBand = new THREE.Mesh(new THREE.BoxGeometry(cfg.w * 0.88, cfg.cabH * 0.66, cfg.cabL * 0.94), parkedGlassMat);
    winBand.position.set(0, 0.26 + cfg.bodyH + cfg.cabH * 0.48, cfg.cabZ);

    const hl = new THREE.Mesh(new THREE.BoxGeometry(cfg.w * 0.82, 0.13, 0.06), parkedLampMat);
    hl.position.set(0, 0.26 + cfg.bodyH * 0.65, cfg.l * 0.5 + 0.01);

    carG.add(lower, cab, winBand, hl);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const wh = new THREE.Mesh(parkedWheelGeo, parkedWheelMat);
        wh.position.set(sx * (cfg.w * 0.47), 0.30, sz * (cfg.l * 0.31));
        carG.add(wh);
      }
    }
    root.add(carG);
    disposables.push(carBodyMat);

    const line = new THREE.Mesh(stallGeo, whiteMat);
    line.position.set(px - 1.85, 0.015, lotZ);
    root.add(line);
  });
  disposables.push(parkedGlassMat, parkedWheelMat, parkedRimMat, parkedLampMat, parkedWheelGeo, stallGeo);

  // Người đi bộ đứng chờ bên vạch đi bộ Bài 2 để học viên nhận diện trực quan
  const pedCw = layout.crosswalks.find((c) => c.stationId === 'nguoi_di_bo');
  if (pedCw) {
    const pedG = new THREE.Group();
    const lX = Math.cos(pedCw.yaw);
    const lZ = -Math.sin(pedCw.yaw);
    const sideOff = pedCw.roadWidth * 0.5 + 1.05;
    pedG.position.set(pedCw.center.x + lX * sideOff, 0, pedCw.center.z + lZ * sideOff);
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.85 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.8 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c29b, roughness: 0.75 });
    const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.17, 0.85, 8), pantsMat);
    legs.position.y = 0.425;
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.17, 0.62, 8), shirtMat);
    torso.position.y = 1.15;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 10), skinMat);
    head.position.y = 1.62;
    legs.castShadow = true;
    torso.castShadow = true;
    head.castShadow = true;
    pedG.add(legs, torso, head);
    root.add(pedG);
    disposables.push(pantsMat, shirtMat, skinMat);
  }

  // 13b. Cổng chào xanh lớn ngang khu vực Xuất phát ("CHÚC CÁC BẠN THI TỐT · THƯỢNG LỘ BÌNH AN") giống sân thật!
  const startSt = layout.stations[0];
  if (startSt) {
    const gantry = new THREE.Group();
    const gx = startSt.spawnPose.x + Math.sin(startSt.spawnPose.yaw) * 7.2;
    const gz = startSt.spawnPose.z + Math.cos(startSt.spawnPose.yaw) * 7.2;
    gantry.position.set(gx, 0, gz);
    gantry.rotation.y = startSt.spawnPose.yaw;

    const gSteelMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.72, roughness: 0.32 });
    const gSpan = 8.4;
    const gHeight = 5.4;
    const gPillarGeo = new THREE.CylinderGeometry(0.14, 0.17, gHeight, 10);
    for (const side of [-1, 1]) {
      const gp = new THREE.Mesh(gPillarGeo, gSteelMat);
      gp.position.set(side * (gSpan * 0.5), gHeight * 0.5, 0);
      gp.castShadow = true;
      gantry.add(gp);
    }
    const gBoard = new THREE.Mesh(
      new THREE.BoxGeometry(gSpan + 0.6, 1.35, 0.24),
      new THREE.MeshStandardMaterial({ color: 0x134a9e, roughness: 0.4 }),
    );
    gBoard.position.set(0, gHeight - 0.55, 0);
    gBoard.castShadow = true;
    gantry.add(gBoard);

    const gCanvas = document.createElement('canvas');
    gCanvas.width = 1024;
    gCanvas.height = 192;
    const gCtx = gCanvas.getContext('2d')!;
    gCtx.fillStyle = '#134a9e';
    gCtx.fillRect(0, 0, 1024, 192);
    gCtx.strokeStyle = '#ffffff';
    gCtx.lineWidth = 8;
    gCtx.strokeRect(10, 10, 1004, 172);
    gCtx.fillStyle = '#fde047';
    gCtx.font = '900 54px system-ui, sans-serif';
    gCtx.textAlign = 'center';
    gCtx.textBaseline = 'middle';
    gCtx.fillText('CHÚC CÁC BẠN THI TỐT', 512, 72);
    gCtx.fillStyle = '#ffffff';
    gCtx.font = '700 34px system-ui, sans-serif';
    gCtx.fillText('TRUNG TÂM SÁT HẠCH LÁI XE · THƯỢNG LỘ BÌNH AN', 512, 136);
    const gTex = new THREE.CanvasTexture(gCanvas);
    gTex.colorSpace = THREE.SRGBColorSpace;
    gTex.anisotropy = maxAnisotropy;
    const gFaceMat = new THREE.MeshStandardMaterial({ map: gTex, roughness: 0.35 });
    const gFaceGeo = new THREE.PlaneGeometry(gSpan + 0.3, 1.24);
    const gFront = new THREE.Mesh(gFaceGeo, gFaceMat);
    gFront.position.set(0, gHeight - 0.55, -0.13);
    gFront.rotation.y = Math.PI;
    const gBack = new THREE.Mesh(gFaceGeo, gFaceMat);
    gBack.position.set(0, gHeight - 0.55, 0.13);
    gantry.add(gFront, gBack);
    root.add(gantry);
    disposables.push(gSteelMat, gPillarGeo, gTex, gFaceMat, gFaceGeo);
  }

  // 14. Cảnh quan cây xanh, hàng cau/dừa nhiệt đới, bụi hoa giấy & dãy nhà tầng quanh sân (InstancedMesh -> cực ít draw calls!)
  const treeCoords: [number, number][] = [];
  const palmCoords: [number, number][] = [];
  const treeOut = 7.5;
  let treeIdx = 0;
  for (let x = fb.minX - treeOut; x <= fb.maxX + treeOut; x += 13) {
    if (!(x > fb.maxX - 32 && x < fb.maxX - 4)) {
      if (treeIdx % 3 === 0) palmCoords.push([x, fb.minZ - treeOut]);
      else treeCoords.push([x, fb.minZ - treeOut]);
    }
    if (treeIdx % 2 === 0) palmCoords.push([x, fb.maxZ + treeOut]);
    else treeCoords.push([x, fb.maxZ + treeOut]);
    treeIdx++;
  }
  for (let z = fb.minZ; z <= fb.maxZ; z += 13) {
    if (treeIdx % 3 === 0) {
      palmCoords.push([fb.minX - treeOut, z], [fb.maxX + treeOut, z]);
    } else {
      treeCoords.push([fb.minX - treeOut, z], [fb.maxX + treeOut, z]);
    }
    treeIdx++;
  }

  // Đặt thêm bụi hoa & cây cau nhỏ ở lõi an toàn của các đảo cỏ lớn (cách mép vỉa >= 3.2 m, không che tầm nhìn!)
  const bushCoords: [number, number][] = [];
  {
    const inRing = (px: number, pz: number, ring: Vec2[]): boolean => {
      let inside = false;
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const a = ring[i];
        const b = ring[j];
        if (a.z > pz !== b.z > pz && px < ((b.x - a.x) * (pz - a.z)) / (b.z - a.z) + a.x) inside = !inside;
      }
      return inside;
    };
    const distRing = (px: number, pz: number, ring: Vec2[]): number => {
      let best = Infinity;
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i];
        const b = ring[(i + 1) % ring.length];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const l2 = dx * dx + dz * dz;
        const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - a.x) * dx + (pz - a.z) * dz) / l2));
        best = Math.min(best, Math.hypot(px - a.x - t * dx, pz - a.z - t * dz));
      }
      return best;
    };
    for (const isl of layout.grassPolygons) {
      let minX = Infinity;
      let maxX = -Infinity;
      let minZ = Infinity;
      let maxZ = -Infinity;
      for (const p of isl.outer) {
        minX = Math.min(minX, p.x);
        maxX = Math.max(maxX, p.x);
        minZ = Math.min(minZ, p.z);
        maxZ = Math.max(maxZ, p.z);
      }
      if (maxX - minX < 9 || maxZ - minZ < 9) continue;
      let placed = 0;
      for (let gx = minX + 6; gx < maxX && placed < 14; gx += 13) {
        for (let gz = minZ + 6; gz < maxZ && placed < 14; gz += 13) {
          if (!inRing(gx, gz, isl.outer)) continue;
          if (isl.holes.some((h) => inRing(gx, gz, h))) continue;
          if (distRing(gx, gz, isl.outer) < 3.2) continue;
          if (isl.holes.some((h) => distRing(gx, gz, h) < 3.2)) continue;
          if ((placed + Math.round(gx + gz)) % 3 === 0) palmCoords.push([gx, gz]);
          else bushCoords.push([gx, gz]);
          placed++;
        }
      }
    }
  }

  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();

  // 14a. Cây xanh tán rộng nhiều tầng (thân rễ chia cành + 2 tầng cụm lá tạo khối tự nhiên — chỉ 3 draw calls!)
  const makeMultiTrunkGeo = (): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    const mainT = new THREE.CylinderGeometry(0.18, 0.34, 3.2, 8).toNonIndexed();
    mainT.translate(0, 1.6, 0);
    parts.push(mainT);
    const rootFlare = new THREE.CylinderGeometry(0.30, 0.50, 0.55, 7).toNonIndexed();
    rootFlare.translate(0, 0.27, 0);
    parts.push(rootFlare);
    const branchSpecs: [number, number, number, number, number][] = [
      [0.10, 1.6, 0.48, 0.3, 2.85],
      [0.09, 1.5, -0.52, 2.2, 2.75],
      [0.08, 1.4, 0.44, 4.2, 2.95],
    ];
    for (const [r, len, tilt, rotY, yBase] of branchSpecs) {
      const b = new THREE.CylinderGeometry(r * 0.65, r, len, 6).toNonIndexed();
      b.translate(0, len * 0.5, 0);
      b.rotateZ(tilt);
      b.rotateY(rotY);
      b.translate(0, yBase, 0);
      parts.push(b);
    }
    const merged = mergeGeometries(parts, false)!;
    parts.forEach((p) => p.dispose());
    return merged;
  };

  const makeFoliageClusterGeo = (blobs: [number, number, number, number, number][]): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    for (const [x, y, z, rad, sy] of blobs) {
      const g = new THREE.IcosahedronGeometry(rad, 1).toNonIndexed();
      const pos = g.getAttribute('position');
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vy = pos.getY(i);
        const vz = pos.getZ(i);
        const wobble = 1 + 0.14 * Math.sin(vx * 3.1 + vy * 2.7) * Math.cos(vz * 2.9);
        pos.setXYZ(i, vx * wobble, vy * sy * wobble, vz * wobble);
      }
      g.computeVertexNormals();
      g.translate(x, y, z);
      parts.push(g);
    }
    const merged = mergeGeometries(parts, false)!;
    parts.forEach((p) => p.dispose());
    return merged;
  };

  const trunkGeo = makeMultiTrunkGeo();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5d4330, roughness: 0.94 });
  const darkCrownGeo = makeFoliageClusterGeo([
    [-1.15, 4.1, 0.75, 1.65, 0.78],
    [1.25, 4.0, -0.65, 1.72, 0.76],
    [0.15, 3.9, 1.2, 1.55, 0.74],
    [-0.35, 4.0, -1.15, 1.6, 0.76],
  ]);
  const brightCrownGeo = makeFoliageClusterGeo([
    [0, 5.35, 0, 1.85, 0.82],
    [-1.0, 4.85, -0.55, 1.38, 0.8],
    [1.05, 4.9, 0.6, 1.42, 0.82],
    [-0.25, 4.75, 1.05, 1.25, 0.78],
    [0.55, 5.1, -0.85, 1.3, 0.8],
  ]);
  const darkCrownMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88 });
  const brightCrownMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.84 });

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
  const darkCrowns = new THREE.InstancedMesh(darkCrownGeo, darkCrownMat, treeCoords.length);
  const brightCrowns = new THREE.InstancedMesh(brightCrownGeo, brightCrownMat, treeCoords.length);
  trunks.castShadow = true;
  darkCrowns.castShadow = true;
  brightCrowns.castShadow = true;
  treeCoords.forEach(([tx, tz], i) => {
    const sc = 0.82 + ((i * 29) % 36) / 100;
    dummy.position.set(tx, -0.06, tz);
    dummy.rotation.set(0, (i * 1.37) % (Math.PI * 2), 0);
    dummy.scale.set(sc, sc * (0.94 + (i % 4) * 0.06), sc);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    darkCrowns.setMatrixAt(i, dummy.matrix);
    brightCrowns.setMatrixAt(i, dummy.matrix);
    const hue = 0.28 + ((i % 7) - 3) * 0.011;
    tint.setHSL(hue, 0.44, 0.25 + (i % 3) * 0.02);
    darkCrowns.setColorAt(i, tint);
    tint.setHSL(hue + 0.015, 0.48, 0.36 + (i % 4) * 0.025);
    brightCrowns.setColorAt(i, tint);
  });
  trunks.computeBoundingSphere();
  darkCrowns.computeBoundingSphere();
  brightCrowns.computeBoundingSphere();
  root.add(trunks, darkCrowns, brightCrowns);
  disposables.push(trunkGeo, trunkMat, darkCrownGeo, brightCrownGeo, darkCrownMat, brightCrownMat);

  // 14b. Hàng dừa / cau nhiệt đới Việt Nam lá cong 3D rủ tự nhiên (không còn hình chóp nón — 3 draw calls!)
  if (palmCoords.length > 0) {
    const makePalmTrunkGeo = (): THREE.BufferGeometry => {
      const segs = 10;
      const parts: THREE.BufferGeometry[] = [];
      for (let s = 0; s < segs; s++) {
        const t0 = s / segs;
        const t1 = (s + 1) / segs;
        const rBot = 0.24 * (1 - t0 * 0.48);
        const rTop = 0.24 * (1 - t1 * 0.48) * 1.04; // Khấc đốt thân dừa
        const segH = 5.6 / segs;
        const g = new THREE.CylinderGeometry(rTop, rBot, segH + 0.03, 7).toNonIndexed();
        const bend = Math.sin(t0 * Math.PI * 0.85) * 0.32;
        g.translate(bend, t0 * 5.6 + segH * 0.5, 0);
        parts.push(g);
      }
      const merged = mergeGeometries(parts, false)!;
      parts.forEach((p) => p.dispose());
      return merged;
    };

    const makePalmFrondsGeo = (): THREE.BufferGeometry => {
      const parts: THREE.BufferGeometry[] = [];
      const frondCount = 9;
      for (let f = 0; f < frondCount; f++) {
        const azim = (f / frondCount) * Math.PI * 2 + (f % 2) * 0.14;
        const tierLift = f % 2 === 0 ? 0.28 : -0.08;
        const frondLen = f % 2 === 0 ? 2.85 : 2.55;
        const segs = 5;
        for (let s = 0; s < segs; s++) {
          const t0 = s / segs;
          const t1 = (s + 1) / segs;
          const tm = (t0 + t1) * 0.5;
          const segL = frondLen / segs;
          const wBlade = 0.52 * Math.sin(Math.min(1, tm * 1.15) * Math.PI) + 0.08;
          const blade = new THREE.BoxGeometry(wBlade, 0.035, segL * 1.08).toNonIndexed();
          // Nghiêng cung rủ dần theo chiều dài tàu lá dừa
          const droopPitch = -0.35 + tm * 1.15 - tierLift;
          const yArc = 5.62 + Math.sin(tm * Math.PI * 0.72) * (0.72 + tierLift) - tm * tm * 1.15;
          const rDist = tm * frondLen;
          blade.rotateX(droopPitch);
          blade.translate(0, 0, rDist);
          blade.rotateY(azim);
          blade.translate(0.16, yArc, 0);
          parts.push(blade);
        }
      }
      const merged = mergeGeometries(parts, false)!;
      parts.forEach((p) => p.dispose());
      return merged;
    };

    const palmTrunkGeo = makePalmTrunkGeo();
    const palmTrunkMat = new THREE.MeshStandardMaterial({ color: 0x7a6855, roughness: 0.93 });
    const palmFrondsGeo = makePalmFrondsGeo();
    const palmFrondsMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78 });
    const coconutGeo = new THREE.IcosahedronGeometry(0.24, 0);
    coconutGeo.translate(0.16, 5.42, 0);
    const coconutMat = new THREE.MeshStandardMaterial({ color: 0x5c3d22, roughness: 0.82 });

    const pTrunks = new THREE.InstancedMesh(palmTrunkGeo, palmTrunkMat, palmCoords.length);
    const pFronds = new THREE.InstancedMesh(palmFrondsGeo, palmFrondsMat, palmCoords.length);
    const pCoconuts = new THREE.InstancedMesh(coconutGeo, coconutMat, palmCoords.length);
    pTrunks.castShadow = true;
    pFronds.castShadow = true;
    palmCoords.forEach(([px, pz], i) => {
      const sc = 0.84 + ((i * 17) % 30) / 100;
      dummy.position.set(px, 0, pz);
      dummy.rotation.set(0, (i * 1.9) % (Math.PI * 2), 0);
      dummy.scale.set(sc, sc * (0.94 + (i % 3) * 0.11), sc);
      dummy.updateMatrix();
      pTrunks.setMatrixAt(i, dummy.matrix);
      pFronds.setMatrixAt(i, dummy.matrix);
      pCoconuts.setMatrixAt(i, dummy.matrix);
      tint.setHSL(0.29 + (i % 4) * 0.01, 0.48, 0.30 + (i % 3) * 0.03);
      pFronds.setColorAt(i, tint);
    });
    pTrunks.computeBoundingSphere();
    pFronds.computeBoundingSphere();
    pCoconuts.computeBoundingSphere();
    root.add(pTrunks, pFronds, pCoconuts);
    disposables.push(palmTrunkGeo, palmTrunkMat, palmFrondsGeo, palmFrondsMat, coconutGeo, coconutMat);
  }

  // 14c. Bụi cây hoa giấy / trúc đào đa cụm trên các đảo cỏ rộng (2 draw calls)
  if (bushCoords.length > 0) {
    const bushGeo = makeFoliageClusterGeo([
      [0, 0.55, 0, 1.05, 0.65],
      [-0.75, 0.45, 0.45, 0.72, 0.68],
      [0.72, 0.48, -0.4, 0.78, 0.64],
    ]);
    const bushMat = new THREE.MeshStandardMaterial({ color: 0x366832, roughness: 0.9 });
    const flowerGeo = makeFoliageClusterGeo([
      [0, 1.02, 0, 0.34, 0.7],
      [-0.65, 0.82, 0.42, 0.28, 0.7],
      [0.64, 0.85, -0.35, 0.26, 0.7],
    ]);
    const flowerMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 });

    const bushes = new THREE.InstancedMesh(bushGeo, bushMat, bushCoords.length);
    const flowers = new THREE.InstancedMesh(flowerGeo, flowerMat, bushCoords.length);
    const bloomColors = [0xe11d48, 0xf43f5e, 0xd946ef, 0xf59e0b];
    bushCoords.forEach(([bx, bz], i) => {
      const sc = 0.82 + (i % 4) * 0.13;
      dummy.position.set(bx, 0.22, bz);
      dummy.rotation.set(0, i * 1.1, 0);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      bushes.setMatrixAt(i, dummy.matrix);
      flowers.setMatrixAt(i, dummy.matrix);
      tint.setHex(bloomColors[i % bloomColors.length]);
      flowers.setColorAt(i, tint);
    });
    bushes.computeBoundingSphere();
    flowers.computeBoundingSphere();
    root.add(bushes, flowers);
    disposables.push(bushGeo, bushMat, flowerGeo, flowerMat);
  }

  // 14d. Hệ thống đèn đường cao áp cần đôi dọc chu vi sân (tự bật sáng rực vào Chiều tà & Đêm — 3 draw calls!)
  // Trên bố cục SVG đường biên áp sát hàng rào nên đặt trụ đèn ra mép ngoài rào để tay đèn vươn vào lòng đường, không cản xe.
  const lampInset = layout.layoutKind === 'svg' ? -0.85 : 1.4;
  const lampCoords: [number, number, number][] = [];
  for (let x = fb.minX + 16; x <= fb.maxX - 16; x += 28) {
    lampCoords.push([x, fb.minZ + lampInset, 0], [x, fb.maxZ - lampInset, Math.PI]);
  }
  for (let z = fb.minZ + 22; z <= fb.maxZ - 22; z += 28) {
    lampCoords.push([fb.minX + lampInset, z, Math.PI / 2], [fb.maxX - lampInset, z, -Math.PI / 2]);
  }
  const slPoleGeo = new THREE.CylinderGeometry(0.075, 0.12, 7.6, 8);
  slPoleGeo.translate(0, 3.8, 0);
  const slArmGeo = new THREE.BoxGeometry(0.10, 0.10, 2.2);
  slArmGeo.translate(0, 7.45, 0.9);
  const slHeadGeo = new THREE.BoxGeometry(0.32, 0.12, 0.62);
  slHeadGeo.translate(0, 7.38, 1.85);
  const slMetalMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.72, roughness: 0.38 });
  const slHeadMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    emissive: 0xffefc2,
    emissiveIntensity: 0.15,
    roughness: 0.25,
  });

  const slPoles = new THREE.InstancedMesh(slPoleGeo, slMetalMat, lampCoords.length);
  const slArms = new THREE.InstancedMesh(slArmGeo, slMetalMat, lampCoords.length);
  const slHeads = new THREE.InstancedMesh(slHeadGeo, slHeadMat, lampCoords.length);
  lampCoords.forEach(([lx, lz, lyaw], i) => {
    dummy.position.set(lx, 0, lz);
    dummy.rotation.set(0, lyaw, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    slPoles.setMatrixAt(i, dummy.matrix);
    slArms.setMatrixAt(i, dummy.matrix);
    slHeads.setMatrixAt(i, dummy.matrix);
  });
  slPoles.computeBoundingSphere();
  slArms.computeBoundingSphere();
  slHeads.computeBoundingSphere();
  root.add(slPoles, slArms, slHeads);
  disposables.push(slPoleGeo, slArmGeo, slHeadGeo, slMetalMat, slHeadMat);

  // 14e. Cụm nhà tầng khu đô thị / trung tâm đào tạo xung quanh sân (ngoài rào, 3 draw calls!)
  const bgBuildings: [number, number, number, number, number, number][] = [
    [fb.minX - 24, fb.minZ + 18, 16, 13, 24, 0xdbe2ea],
    [fb.minX - 28, fb.maxZ - 26, 18, 16, 26, 0xe7dfd1],
    [fb.maxX + 26, fb.minZ + 28, 16, 14, 28, 0xe2e8f0],
    [fb.maxX + 24, fb.maxZ - 24, 18, 11, 22, 0xd8e0e8],
    [fcx - 36, fb.minZ - 24, 24, 12, 14, 0xe8e2d5],
    [fcx + 12, fb.maxZ + 26, 28, 14, 16, 0xdce4ed],
  ];
  const bgBodyGeo = new THREE.BoxGeometry(1, 1, 1);
  const bgBodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.84 });
  const bgRoofGeo = new THREE.BoxGeometry(1.04, 0.08, 1.04);
  const bgRoofMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65 });
  const bgWinMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    emissive: 0xffdf99,
    emissiveIntensity: 0.05,
    roughness: 0.25,
    metalness: 0.45,
  });
  const bgWinGeo = new THREE.BoxGeometry(1.01, 0.52, 1.01);

  const bgBodies = new THREE.InstancedMesh(bgBodyGeo, bgBodyMat, bgBuildings.length);
  const bgRoofs = new THREE.InstancedMesh(bgRoofGeo, bgRoofMat, bgBuildings.length);
  const bgWins = new THREE.InstancedMesh(bgWinGeo, bgWinMat, bgBuildings.length);
  bgBuildings.forEach(([bx, bz, bw, bh, bl, col], i) => {
    dummy.position.set(bx, bh * 0.5, bz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(bw, bh, bl);
    dummy.updateMatrix();
    bgBodies.setMatrixAt(i, dummy.matrix);
    tint.setHex(col);
    bgBodies.setColorAt(i, tint);

    dummy.position.set(bx, bh + 0.4, bz);
    dummy.scale.set(bw, bh * 0.14, bl);
    dummy.updateMatrix();
    bgRoofs.setMatrixAt(i, dummy.matrix);

    dummy.position.set(bx, bh * 0.56, bz);
    dummy.scale.set(bw, bh * 0.56, bl);
    dummy.updateMatrix();
    bgWins.setMatrixAt(i, dummy.matrix);
  });
  bgBodies.computeBoundingSphere();
  bgRoofs.computeBoundingSphere();
  bgWins.computeBoundingSphere();
  root.add(bgBodies, bgRoofs, bgWins);
  disposables.push(bgBodyGeo, bgBodyMat, bgRoofGeo, bgRoofMat, bgWinGeo, bgWinMat);

  // 15. Hàng rào chu vi 3D bao kín đúng layout.fenceBounds (bệ bê tông + lưới thép + thanh ngang + trụ thép)
  const plinthMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.88 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.48, metalness: 0.55 });
  const meshMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.6,
    metalness: 0.4,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
  });

  const sides: [number, number, number, number][] = [
    [fcx, fb.minZ, fSpanX, 0.24],
    [fcx, fb.maxZ, fSpanX, 0.24],
    [fb.minX, fcz, 0.24, fSpanZ],
    [fb.maxX, fcz, 0.24, fSpanZ],
  ];
  for (const [fx, fz, fw, fl] of sides) {
    const plinthGeo = new THREE.BoxGeometry(fw, 0.48, fl);
    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.set(fx, 0.24, fz);
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    root.add(plinth);
    disposables.push(plinthGeo);

    const isHorizontal = fw > fl;
    const screenGeo = new THREE.BoxGeometry(isHorizontal ? fw : 0.05, 1.42, isHorizontal ? 0.05 : fl);
    const screen = new THREE.Mesh(screenGeo, meshMat);
    screen.position.set(fx, 0.48 + 0.71, fz);
    root.add(screen);
    disposables.push(screenGeo);

    for (const ry of [1.18, 1.9]) {
      const railGeo = new THREE.BoxGeometry(isHorizontal ? fw : 0.08, 0.07, isHorizontal ? 0.08 : fl);
      const rail = new THREE.Mesh(railGeo, railMat);
      rail.position.set(fx, ry, fz);
      root.add(rail);
      disposables.push(railGeo);
    }
  }

  const postCoords: [number, number][] = [];
  const postStep = 4.5;
  for (let x = fb.minX; x <= fb.maxX; x += postStep) {
    postCoords.push([x, fb.minZ], [x, fb.maxZ]);
  }
  for (let z = fb.minZ + postStep; z < fb.maxZ; z += postStep) {
    postCoords.push([fb.minX, z], [fb.maxX, z]);
  }
  const postGeo = new THREE.BoxGeometry(0.11, 2.02, 0.11);
  postGeo.translate(0, 1.01, 0);
  const posts = new THREE.InstancedMesh(postGeo, railMat, postCoords.length);
  posts.castShadow = true;
  postCoords.forEach(([px, pz], i) => {
    dummy.position.set(px, 0, pz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    posts.setMatrixAt(i, dummy.matrix);
  });
  posts.computeBoundingSphere();
  root.add(posts);
  disposables.push(plinthMat, railMat, meshMat, postGeo);

  // Gộp toàn bộ mesh tĩnh dùng chung vật liệu (vạch sơn, bó vỉa, cột biển báo, nền đường, nhà, xe chờ)
  mergeStaticMeshesByMaterial(root);

  const updateTrafficLights = (state: IntersectionLightState): void => {
    for (const p of poleVisuals) {
      const axisSt = state[p.axis];
      const key = `${axisSt.color}:${axisSt.remainingSec}`;
      if (key === p.lastKey) continue;
      p.lastKey = key;

      p.redMat.emissiveIntensity = axisSt.color === 'red' ? 2.6 : 0.06;
      p.yellowMat.emissiveIntensity = axisSt.color === 'yellow' ? 2.6 : 0.06;
      p.greenMat.emissiveIntensity = axisSt.color === 'green' ? 2.6 : 0.06;
      paintCountdown(p.countdownCtx, axisSt.color, axisSt.remainingSec);
      p.countdownTex.needsUpdate = true;
    }
  };

  const setWeatherVisuals = (weather: WeatherPreset, wetReflections: boolean): void => {
    const wet = weather === 'overcast' && wetReflections;
    asphaltMat.roughness = wet ? 0.25 : 0.86;
    asphaltMat.metalness = wet ? 0.22 : 0.04;
    asphaltMat.envMapIntensity = wet ? 1.45 : 0.85;
    asphaltMat.needsUpdate = true;

    yardMat.roughness = wet ? 0.34 : 0.92;
    yardMat.metalness = wet ? 0.16 : 0.03;
    yardMat.envMapIntensity = wet ? 1.25 : 0.75;
    yardMat.needsUpdate = true;

    const lampGlow = weather === 'night' ? 3.2 : weather === 'sunset' ? 1.4 : 0.12;
    slHeadMat.emissiveIntensity = lampGlow;
    bgWinMat.emissiveIntensity = weather === 'night' ? 0.95 : weather === 'sunset' ? 0.35 : 0.04;
    if (guideLightGlowMat) {
      guideLightGlowMat.emissiveIntensity = weather === 'night' ? 2.2 : weather === 'sunset' ? 1.45 : 0.72;
    }
  };

  const dispose = (): void => {
    for (const d of disposables) {
      d.dispose();
    }
  };

  return { root, updateTrafficLights, setWeatherVisuals, dispose };
}
