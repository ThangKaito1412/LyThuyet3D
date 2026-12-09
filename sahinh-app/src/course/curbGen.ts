import type { RectBox, Vec2 } from './types';

/**
 * Sinh bó vỉa tự động từ MẶT ĐƯỜNG: mọi mép đường (kể cả đảo cỏ, ô đỗ, lối vào/ra các bài) đều có vỉa liền mạch,
 * không bao giờ thiếu lề hay lệch góc. Đường viền được trích bằng marching squares trên trường khoảng cách
 * có dấu tới đường tim các dải đường rồi bo tròn các góc lõm.
 */

export interface RibbonSrc {
  points: Vec2[];
  /** Nửa bề rộng lòng đường (m) — mép trong vạch giới hạn */
  halfWidth: number;
}

export interface CurbGenOptions {
  bounds: RectBox;
  /** Khoảng cách từ mép lòng đường tới tim bó vỉa (m) */
  offset: number;
  cell?: number;
  /** Bán kính bo góc lõm (m) */
  cornerRadius?: number;
  /** Lỗ kín nhỏ hơn diện tích này (m²) bị lấp thành mặt đường thay vì dựng đảo + vỉa */
  minHoleArea?: number;
  /** Điểm nằm trong vùng loại trừ (ví dụ cầu dốc có lan can riêng) sẽ bị cắt bỏ khỏi bó vỉa */
  exclude?: (p: Vec2) => boolean;
}

export interface CurbContour {
  points: Vec2[];
  closed: boolean;
}

export interface CurbGenResult {
  curbs: CurbContour[];
  /** Đa giác các đảo kín (lỗ giữa mạng đường) — dùng phủ cỏ */
  islands: { outer: Vec2[]; holes: Vec2[][] }[];
}

function distPointSeg(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax;
  const dz = bz - az;
  const l2 = dx * dx + dz * dz;
  let t = l2 < 1e-12 ? 0 : ((px - ax) * dx + (pz - az) * dz) / l2;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const qx = ax + dx * t - px;
  const qz = az + dz * t - pz;
  return Math.hypot(qx, qz);
}

function rdp(pts: Vec2[], tol: number): Vec2[] {
  const n = pts.length;
  if (n < 3) return pts.slice();
  const keep = new Uint8Array(n);
  keep[0] = 1;
  keep[n - 1] = 1;
  const stack: [number, number][] = [[0, n - 1]];
  while (stack.length > 0) {
    const [s, e] = stack.pop()!;
    let maxD = 0;
    let idx = -1;
    for (let i = s + 1; i < e; i++) {
      const d = distPointSeg(pts[i].x, pts[i].z, pts[s].x, pts[s].z, pts[e].x, pts[e].z);
      if (d > maxD) {
        maxD = d;
        idx = i;
      }
    }
    if (idx >= 0 && maxD > tol) {
      keep[idx] = 1;
      stack.push([s, idx], [idx, e]);
    }
  }
  const out: Vec2[] = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(pts[i]);
  return out;
}

/** Bo tròn các đỉnh gấp khúc (góc lõm/lồi sắc) bằng cung tròn; đỉnh cong nhẹ giữ nguyên */
function roundSharpCorners(pts: Vec2[], closed: boolean, radius: number, minTurnRad: number): Vec2[] {
  const n = pts.length;
  if (n < 3 || radius <= 0.05) return pts.slice();
  const out: Vec2[] = [];
  const first = closed ? 0 : 1;
  const last = closed ? n - 1 : n - 2;
  if (!closed) out.push({ ...pts[0] });

  for (let i = first; i <= last; i++) {
    const prev = pts[(i - 1 + n) % n];
    const curr = pts[i];
    const next = pts[(i + 1) % n];
    const v1x = prev.x - curr.x;
    const v1z = prev.z - curr.z;
    const v2x = next.x - curr.x;
    const v2z = next.z - curr.z;
    const len1 = Math.hypot(v1x, v1z);
    const len2 = Math.hypot(v2x, v2z);
    if (len1 < 1e-4 || len2 < 1e-4) {
      out.push({ ...curr });
      continue;
    }
    const u1x = v1x / len1;
    const u1z = v1z / len1;
    const u2x = v2x / len2;
    const u2z = v2z / len2;
    const dot = Math.max(-1, Math.min(1, u1x * u2x + u1z * u2z));
    const angle = Math.acos(dot); // góc trong giữa 2 cạnh
    const turn = Math.PI - angle; // góc quay thực của đường
    if (turn < minTurnRad || angle < 0.05) {
      out.push({ ...curr });
      continue;
    }
    const halfAngle = angle * 0.5;
    const tanHalf = Math.tan(halfAngle);
    const maxCut = Math.min(len1, len2) * 0.45;
    const cut = Math.min(radius / tanHalf, maxCut);
    const effR = cut * tanHalf;
    const t1 = { x: curr.x + u1x * cut, z: curr.z + u1z * cut };
    const t2 = { x: curr.x + u2x * cut, z: curr.z + u2z * cut };
    const bx = u1x + u2x;
    const bz = u1z + u2z;
    const bl = Math.hypot(bx, bz);
    if (bl < 1e-4) {
      out.push({ ...curr });
      continue;
    }
    const cd = effR / Math.sin(halfAngle);
    const cx = curr.x + (bx / bl) * cd;
    const cz = curr.z + (bz / bl) * cd;
    const a1 = Math.atan2(t1.z - cz, t1.x - cx);
    const a2 = Math.atan2(t2.z - cz, t2.x - cx);
    let diff = a2 - a1;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const segs = Math.max(3, Math.ceil(Math.abs(diff) / 0.22));
    for (let s = 0; s <= segs; s++) {
      const ang = a1 + diff * (s / segs);
      out.push({ x: cx + Math.cos(ang) * effR, z: cz + Math.sin(ang) * effR });
    }
  }
  if (!closed) out.push({ ...pts[n - 1] });
  return out;
}

function polygonArea(pts: Vec2[]): number {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % pts.length];
    a += p.x * q.z - q.x * p.z;
  }
  return a * 0.5;
}

export function generateCurbContours(ribbons: RibbonSrc[], opts: CurbGenOptions): CurbGenResult {
  const cell = opts.cell ?? 0.2;
  const pad = 3;
  const x0 = opts.bounds.minX - pad;
  const z0 = opts.bounds.minZ - pad;
  const nx = Math.ceil((opts.bounds.maxX - opts.bounds.minX + pad * 2) / cell) + 2;
  const nz = Math.ceil((opts.bounds.maxZ - opts.bounds.minZ + pad * 2) / cell) + 2;
  const BIG = 60;
  const f = new Float32Array(nx * nz).fill(BIG);

  // 1. Trường khoảng cách có dấu: f < 0 = trong vùng đường (tính tới tim bó vỉa)
  for (const rb of ribbons) {
    const r = rb.halfWidth + opts.offset;
    const reach = r + 1.2;
    const pts = rb.points;
    const lastSeg = pts.length - 2;
    for (let s = 0; s < pts.length - 1; s++) {
      const flatStart = s === 0;
      const flatEnd = s === lastSeg;
      const rawA = pts[s];
      const rawB = pts[s + 1];
      const rdx = rawB.x - rawA.x;
      const rdz = rawB.z - rawA.z;
      const rlen = Math.hypot(rdx, rdz);
      const sdx = rlen > 1e-9 ? rdx / rlen : 1;
      const sdz = rlen > 1e-9 ? rdz / rlen : 0;
      // Đầu mút dải đường cắt phẳng, kéo dài thêm một chút để các dải nối đầu-đầu luôn chồng khít, không hở khe
      const ext = 0.4;
      const a = flatStart ? { x: rawA.x - sdx * ext, z: rawA.z - sdz * ext } : rawA;
      const b = flatEnd ? { x: rawB.x + sdx * ext, z: rawB.z + sdz * ext } : rawB;
      const segLen = Math.hypot(b.x - a.x, b.z - a.z);
      const iMin = Math.max(0, Math.floor((Math.min(a.x, b.x) - reach - x0) / cell));
      const iMax = Math.min(nx - 1, Math.ceil((Math.max(a.x, b.x) + reach - x0) / cell));
      const jMin = Math.max(0, Math.floor((Math.min(a.z, b.z) - reach - z0) / cell));
      const jMax = Math.min(nz - 1, Math.ceil((Math.max(a.z, b.z) + reach - z0) / cell));
      for (let j = jMin; j <= jMax; j++) {
        const pz = z0 + j * cell;
        for (let i = iMin; i <= iMax; i++) {
          const px = x0 + i * cell;
          let v = distPointSeg(px, pz, a.x, a.z, b.x, b.z) - r;
          if (flatStart || flatEnd) {
            const along = (px - a.x) * sdx + (pz - a.z) * sdz;
            if (flatStart && -along > 0) v = Math.max(v, -along);
            if (flatEnd && along - segLen > 0) v = Math.max(v, along - segLen);
          }
          const idx = j * nx + i;
          if (v < f[idx]) f[idx] = v;
        }
      }
    }
  }

  // 2. Lấp các lỗ kín quá nhỏ (không đáng dựng đảo cỏ)
  const minHole = opts.minHoleArea ?? 14;
  const visited = new Uint8Array(nx * nz);
  const queue: number[] = [];
  for (let start = 0; start < nx * nz; start++) {
    if (visited[start] || f[start] < 0) continue;
    queue.length = 0;
    queue.push(start);
    visited[start] = 1;
    let touchesBorder = false;
    let head = 0;
    while (head < queue.length) {
      const cur = queue[head++];
      const ci = cur % nx;
      const cj = (cur - ci) / nx;
      if (ci === 0 || cj === 0 || ci === nx - 1 || cj === nz - 1) touchesBorder = true;
      const nb = [cur - 1, cur + 1, cur - nx, cur + nx];
      for (let k = 0; k < 4; k++) {
        const q = nb[k];
        if (q < 0 || q >= nx * nz) continue;
        if (k === 0 && ci === 0) continue;
        if (k === 1 && ci === nx - 1) continue;
        if (visited[q] || f[q] < 0) continue;
        visited[q] = 1;
        queue.push(q);
      }
    }
    if (!touchesBorder && queue.length * cell * cell < minHole) {
      for (const q of queue) f[q] = -0.0001;
    }
  }

  // 3. Marching squares -> các đoạn thẳng nối theo khóa cạnh
  const edgePts = new Map<number, Vec2>();
  const adj = new Map<number, number[]>();
  const hKey = (i: number, j: number): number => (j * nx + i) * 2;
  const vKey = (i: number, j: number): number => (j * nx + i) * 2 + 1;
  const edgePoint = (key: number): Vec2 => {
    let p = edgePts.get(key);
    if (p) return p;
    const isV = (key & 1) === 1;
    const cellIdx = (key - (isV ? 1 : 0)) / 2;
    const i = cellIdx % nx;
    const j = (cellIdx - i) / nx;
    const va = f[j * nx + i];
    const vb = isV ? f[(j + 1) * nx + i] : f[j * nx + i + 1];
    const t = Math.abs(va - vb) < 1e-9 ? 0.5 : va / (va - vb);
    p = isV
      ? { x: x0 + i * cell, z: z0 + (j + Math.max(0, Math.min(1, t))) * cell }
      : { x: x0 + (i + Math.max(0, Math.min(1, t))) * cell, z: z0 + j * cell };
    edgePts.set(key, p);
    return p;
  };
  const addSeg = (k1: number, k2: number): void => {
    if (k1 === k2) return;
    let l1 = adj.get(k1);
    if (!l1) adj.set(k1, (l1 = []));
    let l2 = adj.get(k2);
    if (!l2) adj.set(k2, (l2 = []));
    l1.push(k2);
    l2.push(k1);
  };

  for (let j = 0; j < nz - 1; j++) {
    for (let i = 0; i < nx - 1; i++) {
      const va = f[j * nx + i];
      const vb = f[j * nx + i + 1];
      const vc = f[(j + 1) * nx + i + 1];
      const vd = f[(j + 1) * nx + i];
      const ca = va < 0 ? 1 : 0;
      const cb = vb < 0 ? 1 : 0;
      const cc = vc < 0 ? 1 : 0;
      const cd = vd < 0 ? 1 : 0;
      const code = ca | (cb << 1) | (cc << 2) | (cd << 3);
      if (code === 0 || code === 15) continue;
      const e0 = hKey(i, j);
      const e1 = vKey(i + 1, j);
      const e2 = hKey(i, j + 1);
      const e3 = vKey(i, j);
      switch (code) {
        case 1:
        case 14:
          addSeg(e3, e0);
          break;
        case 2:
        case 13:
          addSeg(e0, e1);
          break;
        case 3:
        case 12:
          addSeg(e3, e1);
          break;
        case 4:
        case 11:
          addSeg(e1, e2);
          break;
        case 6:
        case 9:
          addSeg(e0, e2);
          break;
        case 7:
        case 8:
          addSeg(e3, e2);
          break;
        case 5: {
          const centerInside = (va + vb + vc + vd) * 0.25 < 0;
          if (centerInside) {
            addSeg(e0, e1);
            addSeg(e2, e3);
          } else {
            addSeg(e3, e0);
            addSeg(e1, e2);
          }
          break;
        }
        case 10: {
          const centerInside = (va + vb + vc + vd) * 0.25 < 0;
          if (centerInside) {
            addSeg(e3, e0);
            addSeg(e1, e2);
          } else {
            addSeg(e0, e1);
            addSeg(e2, e3);
          }
          break;
        }
      }
    }
  }

  // 4. Nối chuỗi đoạn thành polyline
  const usedKey = new Set<number>();
  const chains: { keys: number[]; closed: boolean }[] = [];
  const walk = (startKey: number): { keys: number[]; closed: boolean } => {
    const keys: number[] = [startKey];
    usedKey.add(startKey);
    let prev = -1;
    let cur = startKey;
    let closed = false;
    for (;;) {
      const nbs = adj.get(cur) ?? [];
      let next = -1;
      for (const k of nbs) {
        if (k === prev) continue;
        if (k === startKey && keys.length > 2) {
          closed = true;
          next = -2;
          break;
        }
        if (!usedKey.has(k)) {
          next = k;
          break;
        }
      }
      if (next < 0) break;
      keys.push(next);
      usedKey.add(next);
      prev = cur;
      cur = next;
    }
    return { keys, closed };
  };
  // Ưu tiên các đầu mút hở trước, sau đó tới các vòng kín
  for (const [k, nbs] of adj) {
    if (nbs.length === 1 && !usedKey.has(k)) chains.push(walk(k));
  }
  for (const k of adj.keys()) {
    if (!usedKey.has(k)) chains.push(walk(k));
  }

  const sampleF = (x: number, z: number): number => {
    const fx = (x - x0) / cell;
    const fz = (z - z0) / cell;
    const i = Math.floor(fx);
    const j = Math.floor(fz);
    if (i < 0 || j < 0 || i >= nx - 1 || j >= nz - 1) return BIG;
    const tx = fx - i;
    const tz = fz - j;
    const a = f[j * nx + i] * (1 - tx) + f[j * nx + i + 1] * tx;
    const b = f[(j + 1) * nx + i] * (1 - tx) + f[(j + 1) * nx + i + 1] * tx;
    return a * (1 - tz) + b * tz;
  };

  const curbs: CurbContour[] = [];
  const islands: { outer: Vec2[]; holes: Vec2[][] }[] = [];
  const patchLoops: Vec2[][] = [];
  const cornerR = opts.cornerRadius ?? 1.8;

  for (const ch of chains) {
    if (ch.keys.length < 3) continue;
    let pts = ch.keys.map((k) => edgePoint(k));
    if (ch.closed) pts = [...pts, pts[0]];
    pts = rdp(pts, 0.035);
    const closed = ch.closed;
    let loop = closed ? pts.slice(0, pts.length - 1) : pts;
    if (loop.length < 3) continue;
    loop = roundSharpCorners(loop, closed, cornerR, 0.6);

    if (closed) {
      // Đảo kín: điểm ngay bên trái điểm trái nhất nằm trong vùng đường -> đường viền này là lỗ (đảo)
      let li = 0;
      for (let i = 1; i < loop.length; i++) if (loop[i].x < loop[li].x) li = i;
      const isHole = sampleF(loop[li].x - 0.7, loop[li].z) < 0;
      if (isHole && Math.abs(polygonArea(loop)) > minHole) islands.push({ outer: loop.map((p) => ({ ...p })), holes: [] });
      else if (!isHole) patchLoops.push(loop);

      // Đặt điểm bắt đầu giữa cạnh dài nhất để mối nối rơi vào đoạn thẳng
      let bestLen = -1;
      let bestIdx = 0;
      for (let i = 0; i < loop.length; i++) {
        const q = loop[(i + 1) % loop.length];
        const d = Math.hypot(q.x - loop[i].x, q.z - loop[i].z);
        if (d > bestLen) {
          bestLen = d;
          bestIdx = i;
        }
      }
      const a = loop[bestIdx];
      const b = loop[(bestIdx + 1) % loop.length];
      const mid = { x: (a.x + b.x) * 0.5, z: (a.z + b.z) * 0.5 };
      const rotated: Vec2[] = [mid];
      for (let k = 1; k <= loop.length; k++) rotated.push(loop[(bestIdx + k) % loop.length]);
      rotated.push({ ...mid });
      loop = rotated;
    }

    // Cắt bỏ phần nằm trong vùng loại trừ (cầu dốc…)
    if (opts.exclude) {
      let run: Vec2[] = [];
      const flush = (): void => {
        if (run.length >= 2) curbs.push({ points: run, closed: false });
        run = [];
      };
      for (const p of loop) {
        if (opts.exclude(p)) flush();
        else run.push(p);
      }
      flush();
    } else {
      curbs.push({ points: loop, closed });
    }
  }

  // Mảng nền rời nằm trong đảo (ví dụ bãi xe chờ) = lỗ của đảo đó
  const pointInPoly = (p: Vec2, poly: Vec2[]): boolean => {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[i];
      const b = poly[j];
      if (a.z > p.z !== b.z > p.z && p.x < ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
    }
    return inside;
  };
  for (const patch of patchLoops) {
    let best: { outer: Vec2[]; holes: Vec2[][] } | null = null;
    let bestArea = Infinity;
    for (const isl of islands) {
      if (pointInPoly(patch[0], isl.outer)) {
        const ar = Math.abs(polygonArea(isl.outer));
        if (ar < bestArea) {
          bestArea = ar;
          best = isl;
        }
      }
    }
    if (best) best.holes.push(patch);
  }
  return { curbs, islands };
}

export type { RectBox };
