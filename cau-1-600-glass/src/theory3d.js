import * as K from './kit.js';
import { kit } from './sc_a.js';
import { fireTruck, ambulance, policeCar, flash } from './sc_x.js';
import { applyBackdrop, junctionDecor } from './themes.js';
import { plantRealSign } from './realsign.js';
import { carPaint, autoGlass, chromeMat, rubberMat, darkTrimMat, matteMetal, lampGlowMat, addContactShadow, corrugatedMat } from './pbr.js';

const { THREE, PI, clamp, ss, lerp, box, rbox, cyl, sph, mark, dashX, dashZ, asphalt, ground, car, truck, bus, moto, moped, moto3, xelam, xeloimay, bike, xichlo, wheelchair, tree, building, lamp, ring, glow, follow, blink, M, bas } = K;

const G = () => new THREE.Group();

/* --- Hỗ trợ nhãn 3D: phân tách rõ nhãn ghim trên đầu đối tượng (pin) & bảng chữ mép trên/dưới (hud) --- */
function mkTheoryKit(g) {
  const k = kit(g);
  const items = [];
  const baseT = k.T;

  /* Nhãn ghim sát trên đầu đối tượng 3D (biển báo, xe, làn đường): TUYỆT ĐỐI không bị kéo về giữa màn hình */
  k.pin = (txt, x, y, z, kind = 'info', t0 = 0.2, t1 = 99, opts = {}) => {
    const sp = baseT(txt, x, y, z, kind, 5.2, t0, t1);
    sp.userData.hud = false;
    const sc = opts.scale ?? 0.68;
    const sx = sp.scale.x * sc, sy = sp.scale.y * sc;
    sp.scale.set(sx, sy, 1);
    items.push({
      sp, t0, t1, sx, sy, isHud: false,
      follow: opts.follow || null,
      yOff: opts.yOff ?? 3.1,
      xOff: opts.xOff ?? 0,
      zOff: opts.zOff ?? 0
    });
    return sp;
  };

  /* Nhãn giải thích cố định mép trên (top) hoặc mép dưới (bot), chỉ hiện từng câu một theo nhịp thời gian */
  k.hud = (txt, pos = 'bot', kind = 'info', t0 = 0.2, t1 = 99) => {
    const y = pos === 'top' ? 12.0 : -4.0;
    const sp = baseT(txt, 0, y, 0, kind, 8.6, t0, t1);
    sp.userData.hud = true;
    const sc = pos === 'top' ? 0.86 : 0.84;
    const sx = sp.scale.x * sc, sy = sp.scale.y * sc;
    sp.scale.set(sx, sy, 1);
    items.push({ sp, t0, t1, sx, sy, isHud: true, pos });
    return sp;
  };

  const baseUpd = k.upd;
  k.upd = t => {
    baseUpd(t);
    items.forEach(it => {
      if (it.follow) {
        it.sp.userData.p0.set(
          it.follow.position.x + it.xOff,
          it.follow.position.y + it.yOff,
          it.follow.position.z + it.zOff
        );
      }
      if (it.sp.visible) {
        const p = ss(clamp((t - it.t0) / 0.55, 0, 1));
        const ksc = 0.78 + 0.22 * p;
        it.sp.scale.set(it.sx * ksc, it.sy * ksc, 1);
      }
    });
  };
  return k;
}

/* --- Chiều dài mũi xe (+Z) chuẩn cho từng loại phương tiện để căn dừng sát vạch tuyệt đối --- */
const FRONT_Z = {
  car: 2.15,
  bus: 4.85,
  truck: 3.72,
  tractor: 1.95,
  semi: 3.65,
  carTrailer: 3.18,
  moto: 1.18,
  moped: 1.12,
  moto3: 1.55,
  tanker: 3.72,
  excavator: 2.85
};

/* Tính tâm X của xe đi theo +X sao cho MŨI XE dừng khớp chính xác tại lineX - gap */
const alignFrontX = (lineX, frontZ, sc = 1, gap = 0.32) => lineX - gap - frontZ * sc;

/* --- Các mẫu phương tiện chuẩn tỉ lệ thực tế (mặt trước hướng +Z) --- */
/* Máy kéo nông nghiệp cỡ lớn chuẩn mẫu: bánh sau rất to vành vàng, đầu máy dài xanh lá bóng, cabin kính cao, ống khói đứng */
function makeTractor() {
  const g = G();
  const green = carPaint(0x15803d);
  const darkG = carPaint(0x14532d);
  const yellow = carPaint(0xfacc15);
  const trim = darkTrimMat();
  const rub = rubberMat();
  const steel = matteMetal(0x374151);

  addContactShadow(g, 2.75, 4.15, 0, 0.12, 0.85);
  const trWheel = (x, y, z, r, w) => {
    const wl = G(); wl.position.set(x, y, z); g.add(wl);
    cyl(wl, r, r, w, 0x16181c, 0, 0, 0, 0, PI / 2, rub, 22);
    cyl(wl, r * 0.54, r * 0.54, w + 0.03, 0xfacc15, 0, 0, 0, 0, PI / 2, yellow, 18);
    cyl(wl, r * 0.22, r * 0.22, w + 0.05, 0x374151, 0, 0, 0, 0, PI / 2, steel, 12);
  };
  trWheel(-1.05, 0.82, -0.88, 0.82, 0.48);
  trWheel(1.05, 0.82, -0.88, 0.82, 0.48);
  trWheel(-0.90, 0.48, 1.24, 0.48, 0.32);
  trWheel(0.90, 0.48, 1.24, 0.48, 0.32);

  box(g, 1.15, 0.34, 2.75, 0x262a30, 0, 0.62, 0.22, steel);
  rbox(g, 1.28, 0.96, 2.05, 0x15803d, 0, 1.28, 0.68, 0.12, green);
  box(g, 1.06, 0.62, 0.08, 0x1e293b, 0, 1.28, 1.72, trim);
  rbox(g, 0.95, 0.36, 0.26, 0x475569, 0, 0.78, 1.80, 0.04, steel);
  [-0.56, 0.56].forEach(x => sph(g, 0.12, 0xfff6c2, x, 1.32, 1.74, lampGlowMat(0xfff6c2, 1.5)));
  [-1.05, 1.05].forEach(x => rbox(g, 0.56, 0.18, 1.65, 0x166534, x, 1.72, -0.88, 0.06, darkG));
  rbox(g, 1.68, 1.38, 1.48, 0x14532d, 0, 2.18, -0.68, 0.08, darkG);
  box(g, 1.54, 0.92, 1.36, 0x16263b, 0, 2.26, -0.68, autoGlass(0x16263b, 0.82));
  rbox(g, 1.82, 0.16, 1.62, 0x15803d, 0, 2.94, -0.68, 0.05, green);
  cyl(g, 0.075, 0.085, 1.55, 0x1e293b, 0.68, 2.25, 1.08, 0, 0, trim, 12);
  box(g, 0.09, 0.09, 0.24, 0x1e293b, 0.68, 3.02, 1.0, trim);
  [-0.45, 0.45].forEach(x => box(g, 0.1, 0.1, 0.65, 0x475569, x, 0.75, -1.78, steel));
  return g;
}

/* Xe đầu kéo kéo rơ moóc chuẩn mẫu: sử dụng đầu kéo đỏ + container xanh gân sóng PBR sắc nét */
function makeSemiTrailer() {
  const g = G();
  const red = carPaint(0xc81e1e);
  const darkRed = carPaint(0x991b1b);
  const chrome = chromeMat();
  const steel = matteMetal(0x2b313a);
  const gls = autoGlass(0x16263b, 0.86);

  addContactShadow(g, 2.8, 4.6, 0, 1.4, 0.86);
  addContactShadow(g, 2.9, 6.8, 0, -3.75, 0.86);
  rbox(g, 2.25, 2.05, 2.15, 0xc81e1e, 0, 1.62, 2.52, 0.18, red);
  rbox(g, 2.08, 0.56, 1.25, 0x991b1b, 0, 2.86, 2.15, 0.12, darkRed);
  box(g, 2.0, 0.78, 0.08, 0x16263b, 0, 2.12, 3.60, gls);
  box(g, 1.5, 0.52, 0.08, 0xd1d5db, 0, 1.15, 3.60, chrome);
  [-0.78, 0.78].forEach(x => box(g, 0.34, 0.18, 0.08, 0xfff6c2, x, 0.96, 3.61, lampGlowMat(0xfff6c2, 1.5)));
  [-1.12, 1.12].forEach(x => cyl(g, 0.075, 0.075, 2.25, 0xe2e8f0, x, 2.18, 1.32, 0, 0, chrome, 12));
  rbox(g, 2.1, 0.30, 4.15, 0x1f2937, 0, 0.68, 1.25, 0.05, steel);
  cyl(g, 0.65, 0.7, 0.16, 0x374151, 0, 0.92, -0.15, 0, 0, steel, 16);
  [[-1.08, 2.75], [1.08, 2.75], [-1.08, 0.35], [1.08, 0.35], [-1.08, -0.68], [1.08, -0.68]].forEach(([x, z]) => K.wheel(g, x, 0.5, z, 0.5, 0.34));

  box(g, 0.55, 0.20, 1.45, 0x334155, 0, 0.96, -0.82, steel);
  rbox(g, 2.42, 0.24, 6.2, 0x334155, 0, 1.12, -3.75, 0.04, steel);
  [-0.95, 0.95].forEach(x => box(g, 0.14, 0.72, 0.14, 0x475569, x, 0.72, -1.65, steel));
  const ctn = new THREE.Mesh(new THREE.BoxGeometry(2.46, 2.45, 6.0), corrugatedMat(0x1d4ed8, 7, 1));
  ctn.position.set(0, 2.44, -3.75); ctn.castShadow = true; ctn.receiveShadow = true; g.add(ctn);
  [-1.25, 1.25].forEach(x => box(g, 0.03, 0.14, 5.75, 0xfacc15, x, 1.38, -3.75, lampGlowMat(0xfacc15, 0.5)));
  box(g, 2.32, 2.25, 0.06, 0xe2e8f0, 0, 2.44, -6.77, carPaint(0xe2e8f0, { roughness: 0.4 }));
  [-0.85, 0.85].forEach(x => box(g, 0.32, 0.16, 0.06, 0xdc2626, x, 1.12, -6.86, lampGlowMat(0xdc2626, 0.95)));
  [[-1.08, -5.05], [1.08, -5.05], [-1.08, -6.15], [1.08, -6.15]].forEach(([x, z]) => K.wheel(g, x, 0.5, z, 0.5, 0.34));
  return g;
}

function makeExcavator() {
  const g = G();
  const catY = carPaint(0xf59e0b, { roughness: 0.34, metalness: 0.24, clearcoat: 0.65 });
  const steel = matteMetal(0x374151);
  const rub = rubberMat();
  addContactShadow(g, 2.55, 3.65, 0, 0.1, 0.84);
  [-0.85, 0.85].forEach(x => {
    rbox(g, 0.46, 0.52, 2.75, 0x242830, x, 0.28, 0, 0.14, rub);
    for (let z = -1.0; z <= 1.0; z += 0.5) cyl(g, 0.2, 0.2, 0.48, 0x454b54, x, 0.28, z, 0, PI / 2, steel, 14);
  });
  box(g, 1.55, 0.28, 1.6, 0x3b4048, 0, 0.62, 0, steel);
  rbox(g, 1.95, 1.0, 2.25, 0xf59e0b, 0, 1.25, -0.25, 0.1, catY);
  rbox(g, 0.92, 1.25, 1.12, 0xfbbf24, -0.46, 1.95, 0.14, 0.06, catY);
  box(g, 0.82, 0.74, 1.0, 0x16263b, -0.46, 2.02, 0.18, autoGlass(0x16263b, 0.82));
  const b1 = box(g, 0.30, 0.36, 2.35, 0xd97706, 0.42, 2.05, 1.2, catY); b1.rotation.x = -0.58;
  const b2 = box(g, 0.26, 0.28, 1.55, 0xd97706, 0.42, 2.05, 2.48, catY); b2.rotation.x = 0.85;
  /* Hydraulic piston cylinder */
  cyl(g, 0.055, 0.055, 1.4, 0xdbe2ea, 0.42, 1.72, 1.15, -0.42, 0, chromeMat(), 10);
  rbox(g, 0.72, 0.52, 0.58, 0x374151, 0.42, 1.28, 2.95, 0.06, steel);
  return g;
}

function makeCarTrailer() {
  const g = G();
  const c = car(0x2563eb);
  c.position.z = 1.05;
  g.add(c);
  addContactShadow(g, 2.15, 3.1, 0, -3.1, 0.78);
  box(g, 0.12, 0.12, 1.35, 0x334155, 0, 0.45, -1.35, matteMetal(0x334155));
  rbox(g, 1.82, 1.22, 2.7, 0xf8fafc, 0, 1.12, -3.1, 0.08, corrugatedMat(0xf1f5f9, 3, 1));
  box(g, 1.78, 0.22, 2.65, 0x475569, 0, 0.48, -3.1, matteMetal(0x475569));
  [[-0.88, -3.1], [0.88, -3.1]].forEach(([x, z]) => K.wheel(g, x, 0.36, z, 0.36, 0.22));
  return g;
}

function makeTanker() {
  return truck('tank', 0xd97706);
}

/* Xe quân sự (xanh rêu quân đội, thùng bạt có khung gân, phù hiệu sao đỏ-vàng, đèn còi ưu tiên đỏ/xanh nhấp nháy) */
function makeMilitary() {
  const g = truck('mil', 0x4b5d34);
  const trim = darkTrimMat();
  /* Thanh đèn còi ưu tiên trên nóc cabin */
  rbox(g, 1.38, 0.08, 0.28, 0x1f242d, 0, 2.72, 2.86, 0.03, trim);
  const r = rbox(g, 0.54, 0.18, 0.26, 0xff2020, -0.38, 2.82, 2.86, 0.04, lampGlowMat(0xff2020, 2.5));
  const b = rbox(g, 0.54, 0.18, 0.26, 0x2068ff, 0.38, 2.82, 2.86, 0.04, lampGlowMat(0x2068ff, 2.5));
  g.userData.lights = [r, b];
  return g;
}

/* Tăng độ nổi bật cho đèn còi ưu tiên để nhìn rõ từ góc nhìn tổng quan ngã tư */
function boostSiren(v) {
  if (!v || !v.userData.lights) return;
  const cols = [0xff3b3b, 0x3b82f6];
  v.userData.lights = v.userData.lights.map((l, i) => {
    const grp = G();
    grp.position.copy(l.position);
    l.position.set(0, 0, 0);
    grp.add(l);
    sph(grp, 0.36, cols[i % 2], 0, 0.05, 0, bas(cols[i % 2], { transparent: true, opacity: 0.45 }));
    v.add(grp);
    return grp;
  });
}

/* Tăng độ rõ đèn xi-nhan (vàng cam nhấp nháy) trên xe rẽ trái/phải */
function boostBlinkers(v, side) {
  const arr = side === 'L' ? v.userData.bl : v.userData.br;
  if (!arr || !arr.length) return;
  arr.forEach(b => {
    const h = sph(v, 0.26, 0xffa500, b.position.x, b.position.y + 0.04, b.position.z, bas(0xffb703, { transparent: true, opacity: 0.62 }));
    h.visible = false;
    arr.push(h);
  });
}

/* Tính góc hướng đi ban đầu theo đoạn dịch chuyển đầu tiên (khắc phục lỗi mọi xe quay cùng 1 hướng khi đứng chờ) */
function initialHeading(keys) {
  for (let i = 0; i < keys.length - 1; i++) {
    const dx = keys[i + 1][1] - keys[i][1];
    const dz = keys[i + 1][2] - keys[i][2];
    if (Math.abs(dx) + Math.abs(dz) > 1e-4) return Math.atan2(dx, dz);
  }
  return 0;
}

/* --- Dựng mặt đường & bối cảnh Việt Nam phong phú, rộng thoáng --- */
function richRoad(g, seed = 10, opts = {}) {
  const w = opts.w || 14.8;
  const len = opts.len || 168;
  ground(g);
  asphalt(g, 0, 0, len, w);
  mark(g, 0, w / 2 - 0.18, len, 0.16, 0xffffff, 0.044);
  mark(g, 0, -(w / 2 - 0.18), len, 0.16, 0xffffff, 0.044);
  box(g, len, 0.16, 3.0, 0xc7ccd3, 0, 0.08, w / 2 + 1.5);
  box(g, len, 0.16, 3.0, 0xc7ccd3, 0, 0.08, -(w / 2 + 1.5));
  if (!opts.noDash) dashX(g, 0, -len / 2 + 6, len / 2 - 6, opts.yellowCenter ? 0xf2c94c : 0xffffff, 5.2, 2.6);
  if (!opts.noBackdrop) {
    const bdOpts = { zFar: w / 2 + 3.6, noRail: true, oneSide: true };
    if (opts.theme !== undefined) bdOpts.theme = opts.theme;
    applyBackdrop(g, seed, bdOpts);
  }
}

function showcaseEnv(g, seed = 1) {
  richRoad(g, seed, { w: 15.6, noDash: true });
  dashX(g, 0, -76, 76, 0xffffff, 6, 2.8);
}

/* Ngã tư 4 nhánh chuẩn có vạch dừng rõ nét cho từng hướng */
function makeCrossRoad(g, hw = 4.8, seed = 55) {
  ground(g);
  asphalt(g, 0, 0, 150, 2 * hw);
  asphalt(g, 0, 0, 2 * hw, 150);
  [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([sx, sz]) => {
    box(g, 62, 0.14, 2.6, 0xc7ccd3, sx * (hw + 31), 0.07, sz * (hw + 1.3));
    box(g, 2.6, 0.14, 62, 0xc7ccd3, sx * (hw + 1.3), 0.07, sz * (hw + 31));
  });
  dashX(g, 0, -72, -(hw + 5.8), 0xf2d03a, 4.8, 2.4);
  dashX(g, 0, hw + 5.8, 72, 0xf2d03a, 4.8, 2.4);
  dashZ(g, 0, -72, -(hw + 5.8), 0xf2d03a, 4.8, 2.4);
  dashZ(g, 0, hw + 5.8, 72, 0xf2d03a, 4.8, 2.4);
  /* Vạch người đi bộ + vạch dừng trắng ở cả 4 nhánh */
  for (let i = -hw + 0.7; i <= hw - 0.7; i += 1.05) {
    mark(g, -(hw + 1.8), i, 2.1, 0.50, 0xffffff, 0.05);
    mark(g, hw + 1.8, i, 2.1, 0.50, 0xffffff, 0.05);
    mark(g, i, -(hw + 1.8), 0.50, 2.1, 0xffffff, 0.05);
    mark(g, i, hw + 1.8, 0.50, 2.1, 0xffffff, 0.05);
  }
  /* Vạch dừng (stop line) tại ±(hw + 3.4) = ±8.2 */
  mark(g, -(hw + 3.4), hw / 2, 0.35, hw - 0.4, 0xffffff, 0.052);
  mark(g, hw + 3.4, -hw / 2, 0.35, hw - 0.4, 0xffffff, 0.052);
  mark(g, -hw / 2, -(hw + 3.4), hw - 0.4, 0.35, 0xffffff, 0.052);
  mark(g, hw / 2, hw + 3.4, hw - 0.4, 0.35, 0xffffff, 0.052);
  junctionDecor(g, hw, seed, ['SW', 'NW', 'NE', 'SE']);
}

function flatArrow(g, pts, col = 0x22c55e, y = 0.09) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1];
    const L = Math.hypot(x1 - x0, z1 - z0);
    if (L < 0.05) continue;
    const m = box(g, L + 0.08, 0.04, 0.36, col, (x0 + x1) / 2, y, (z0 + z1) / 2, bas(col));
    m.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
  }
  const [ax, az] = pts[pts.length - 2], [bx, bz] = pts[pts.length - 1];
  const cn = new THREE.Mesh(new THREE.ConeGeometry(0.66, 1.35, 12), bas(col));
  cn.position.set(bx, y + 0.08, bz);
  cn.rotation.x = PI / 2; cn.rotation.order = 'YXZ';
  cn.rotation.y = Math.atan2(bx - ax, bz - az);
  g.add(cn);
}

/* ==========================================================================
   11 CHUYÊN ĐỀ LÝ THUYẾT 3D (GÓC NHÌN TỔNG QUAN · NHÃN GHIM ĐỐI TƯỢNG · TỪ TỪ)
   ========================================================================== */
export const THEORY_TOPICS = [
  /* 01. CÁC HẠNG GIẤY PHÉP & MẸO */
  {
    id: 'hang-gplx',
    no: '01',
    title: 'Các hạng giấy phép & mẹo nhớ',
    short: 'Mốc tuổi và mẹo nhớ hạng bằng.',
    accent: '#6366f1',
    catLink: 'cat1',
    modes: [
      { id: '16', label: '16 tuổi (<50cc)' },
      { id: '18', label: '18 tuổi (A1, A, B, C1)' },
      { id: '21', label: '21 tuổi (C, BE)' },
      { id: '24', label: '24 tuổi (D1, D2, CE)' },
      { id: '27', label: '27 tuổi (D, DE)' }
    ],
    summary: [
      { k: '16 tuổi', v: 'Xe gắn máy dưới 50 cm³ (hoặc xe máy điện ≤ 4 kW) — không cần giấy phép lái xe.' },
      { k: '18 tuổi', v: 'A1 (mô tô ≤ 125 cm³ / ≤ 11 kW), A (mô tô > 125 cm³), B1 (mô tô 3 bánh), B (ô tô ≤ 8 chỗ không kể lái, tải ≤ 3,5 tấn), C1 (tải > 3,5 đến 7,5 tấn).' },
      { k: '21 tuổi', v: 'C (ô tô tải / chuyên dùng > 7,5 tấn), BE và C1E (lái hạng B/C1 kéo rơ moóc > 750 kg).' },
      { k: '24 tuổi', v: 'D1 (chở > 8 đến 16 chỗ), D2 (chở > 16 đến 29 chỗ), CE (đầu kéo kéo sơ mi rơ moóc / tải kéo rơ moóc).' },
      { k: '27 tuổi', v: 'D (chở > 29 chỗ, giường nằm), DE (kéo rơ moóc / xe khách nối toa). Tuổi tối đa lái xe hạng D, D2: Nam 57, Nữ 55.' },
      { k: 'Mẹo chữ E ở cuối (Kéo rơ moóc)', v: 'Thấy hạng có đuôi E (BE, C1E, CE, D1E, D2E, DE) → được phép kéo thêm rơ moóc trên 750 kg (riêng CE lái đầu kéo kéo sơ mi rơ moóc, DE lái thêm xe khách nối toa).' }
    ],
    tips: [
      'Mẹo đuôi E cực dễ nhớ: Thấy hạng nào có thêm chữ E ở cuối (BE, C1E, CE, D1E, D2E, DE) = lái hạng gốc phía trước + được kéo thêm rơ moóc trên 750 kg (riêng CE lái đầu kéo kéo sơ mi rơ moóc, DE lái thêm xe khách nối toa).',
      'Cứ lên 1 bậc hạng nặng thì cộng thêm 3 tuổi: 18 (B, C1) → 21 (C, BE) → 24 (D1, D2, CE) → 27 (D, DE).',
      'Phân biệt số chỗ (không kể người lái): B ≤ 8 chỗ · D1 > 8–16 chỗ · D2 > 16–29 chỗ · D > 29 chỗ.',
      'Ô tô tải phân mốc 3,5 tấn và 7,5 tấn: B ≤ 3,5t · C1 > 3,5–7,5t · C > 7,5t.'
    ],
    quiz: [56, 61, 63, 65, 67, 68],
    build(g, mode) {
      showcaseEnv(g, 11);
      const k = mkTheoryKit(g);
      const pad = (x, z, r, col) => {
        cyl(g, r, r + 0.16, 0.24, 0xe2e8f0, x, 0.12, z);
        ring(g, x, z, r - 0.16, col, 0.26);
      };
      const spinners = [];

      if (mode === '16') {
        pad(0, 0.6, 3.0, 0x10b981);
        const v = moped({ col: 0x0ea5e9 }); v.position.set(0, 0.24, 0.6); g.add(v); spinners.push(v);
        k.hud('Mốc 16 tuổi: Xe gắn máy < 50 cm³ (điện ≤ 4 kW)', 'top', 'info', 0.4, 99);
        k.pin('Xe gắn máy (< 50cc)', 0, 2.7, 0.6, 'info', 1.2, 99);
        k.hud('Không yêu cầu giấy phép lái xe', 'bot', 'ok', 2.8, 99);
      } else if (mode === '18') {
        k.hud('Mốc 18 tuổi: Học thẳng A1, A, B1, B và C1', 'top', 'info', 0.4, 99);
        [
          [-8.8, moto({ col: 0xef4444 }), 2.3, 0x6366f1, 'A1 / A (Mô tô)', 2.8, 1.0],
          [0, car(0x2563eb), 3.2, 0x22c55e, 'Hạng B (≤ 8 chỗ · ≤ 3,5t)', 2.9, 2.6],
          [9.0, truck('box', 0x0d9488), 3.9, 0x0ea5e9, 'Hạng C1 (Tải 3,5–7,5t)', 4.2, 4.2]
        ].forEach(([x, v, r, col, lb, yh, t0]) => {
          pad(x, 0.6, r, col); v.position.set(x, 0.24, 0.6); g.add(v); spinners.push(v);
          k.pin(lb, x, yh, 0.6, 'info', t0, 99);
        });
        k.hud('Mẹo mốc tải: B ≤ 3,5 tấn · C1 từ > 3,5 đến 7,5 tấn', 'bot', 'ok', 5.8, 99);
      } else if (mode === '21') {
        k.hud('Mốc 21 tuổi (18 + 3): Hạng C, BE, C1E', 'top', 'info', 0.4, 99);
        pad(-6.2, 0.6, 4.0, 0xf59e0b);
        const t = truck('box', 0xd97706); t.position.set(-6.2, 0.24, 0.6); g.add(t); spinners.push(t);
        pad(6.2, 0.6, 4.6, 0x6366f1);
        const ct = makeCarTrailer(); ct.position.set(6.2, 0.24, 0.6); g.add(ct); spinners.push(ct);
        k.pin('Hạng C (Tải > 7,5t)', -6.2, 4.3, 0.6, 'info', 1.2, 99);
        k.pin('BE / C1E (+ Rơ moóc)', 6.2, 3.3, 0.6, 'warn', 3.0, 99);
        k.hud('Tăng 1 bậc hạng nặng cộng thêm 3 tuổi: 18 → 21 tuổi', 'bot', 'ok', 4.8, 99);
      } else if (mode === '24') {
        k.hud('Mốc 24 tuổi (21 + 3): D1, D2 và Đầu kéo CE', 'top', 'info', 0.4, 99);
        pad(-7.0, 0.6, 4.6, 0x2563eb);
        const b = bus(0x2563eb); b.scale.setScalar(0.82); b.position.set(-7.0, 0.24, 0.6); g.add(b); spinners.push(b);
        pad(7.0, 0.6, 5.4, 0xef4444);
        const s = makeSemiTrailer(); s.scale.setScalar(0.76); s.position.set(7.0, 0.24, 0.6); g.add(s); spinners.push(s);
        k.pin('D1 (>8–16) · D2 (>16–29 chỗ)', -7.0, 4.0, 0.6, 'info', 1.2, 99);
        k.pin('CE (Đầu kéo sơ mi rơ moóc)', 7.0, 4.2, 0.6, 'warn', 3.0, 99);
        k.hud('Mốc 24 tuổi lái xe khách đến 29 chỗ và đầu kéo CE', 'bot', 'ok', 4.8, 99);
      } else {
        k.hud('Mốc 27 tuổi (24 + 3): Hạng D (> 29 chỗ) & DE', 'top', 'info', 0.4, 99);
        pad(0, 0.6, 5.4, 0x9333ea);
        const b = bus(0x7c3aed); b.position.set(0, 0.24, 0.6); g.add(b); spinners.push(b);
        k.pin('Hạng D (> 29 chỗ / Giường nằm)', 0, 4.4, 0.6, 'info', 1.2, 99);
        k.hud('Tuổi tối đa lái xe khách hạng D, D2: Nam 57 tuổi · Nữ 55 tuổi', 'bot', 'warn', 3.2, 99);
      }
      return {
        cam: [0, 10.8, 25.8, 0, 2.0, 0], zf: 0.98, dur: 14,
        update(t) {
          /* Dừng 2.2s đầu để người học nhìn tổng quan trước khi bệ xoay chậm */
          const spinT = Math.max(0, t - 2.2);
          spinners.forEach((v, i) => { v.rotation.y = 0.55 + spinT * 0.26 + i * 0.35; });
          k.upd(t);
        }
      };
    }
  },

  /* 02. 3 LOẠI PHƯƠNG TIỆN */
  {
    id: '3-loai-phuong-tien',
    no: '02',
    title: '3 loại phương tiện giao thông',
    short: 'Xe cơ giới, thô sơ, máy chuyên dùng.',
    accent: '#0ea5e9',
    catLink: 'cat1',
    modes: [
      { id: 'all', label: 'Cả 3 nhóm' },
      { id: 'cogioi', label: '1. Xe cơ giới' },
      { id: 'thoso', label: '2. Xe thô sơ' },
      { id: 'chuyendung', label: '3. Xe máy chuyên dùng' }
    ],
    summary: [
      { k: '1. Phương tiện giao thông cơ giới', v: 'Gồm xe ô tô, máy kéo, rơ moóc / sơ mi rơ moóc được kéo, xe mô tô 2-3 bánh, xe gắn máy (kể cả xe máy điện) và các loại xe tương tự.' },
      { k: '2. Phương tiện giao thông thô sơ', v: 'Gồm xe đạp (kể cả xe đạp máy, xe đạp điện), xe xích lô, xe lăn dùng cho người khuyết tật, xe súc vật kéo và các loại xe tương tự.' },
      { k: '3. Xe máy chuyên dùng', v: 'Gồm xe máy thi công (máy xúc, xe lu, cần cẩu), xe máy nông nghiệp / lâm nghiệp và xe đặc chủng quốc phòng – an ninh có tham gia giao thông.' }
    ],
    tips: [
      'Cẩn thận bẫy cực hay sai: XE GẮN MÁY (kể cả xe máy điện) thuộc XE CƠ GIỚI; còn XE ĐẠP ĐIỆN / XE ĐẠP MÁY thuộc XE THÔ SƠ.',
      'Xe máy chuyên dùng KHÔNG thuộc nhóm xe cơ giới — tốc độ tối đa chỉ 40 km/h và cần chứng chỉ bồi dưỡng kiến thức pháp luật giao thông.'
    ],
    quiz: [1, 2, 3, 4],
    build(g, mode) {
      richRoad(g, 22, { w: 17.4, noDash: true });
      const k = mkTheoryKit(g);
      const movers = [];
      const addLane = (z, col, items) => {
        glow(g, 58, 4.5, 0, z, col, 0.05);
        items.forEach(([v, x0, sp, tag, yOff, t0, kind, xOff = 0]) => {
          v.rotation.y = PI / 2;
          v.position.set(x0, 0, z);
          g.add(v);
          movers.push({ v, x0, sp, z });
          k.pin(tag, x0 + xOff, yOff, z, kind, t0, 99, { follow: v, xOff, yOff });
        });
      };

      if (mode === 'all') {
        k.hud('3 nhóm phương tiện: Cơ giới · Thô sơ · Xe máy chuyên dùng', 'top', 'info', 0.3, 99);
        addLane(-5.7, 0x2563eb, [
          [car(0x2563eb), -12.5, 0.72, 'Ô tô (Cơ giới)', 2.05, 0.9, 'info', 0],
          [moped({ col: 0x0ea5e9 }), 0.2, 0.72, 'Xe gắn máy (Cơ giới)', 1.95, 1.7, 'info', 0]
        ]);
        addLane(0, 0x10b981, [
          [bike(0x16a34a), -6.4, 0.68, 'Xe đạp (Thô sơ)', 1.95, 2.9, 'ok', 0],
          [xichlo(), 9.2, 0.68, 'Xích lô (Thô sơ)', 1.95, 3.7, 'ok', 0.2]
        ]);
        addLane(5.7, 0xf59e0b, [
          [makeExcavator(), -13.0, 0.65, 'Máy xúc (Chuyên dùng)', 2.55, 4.9, 'warn', 0.35],
          [makeTractor(), 4.2, 0.65, 'Máy kéo (Nông nghiệp)', 2.65, 5.7, 'warn', -0.20]
        ]);
        k.hud('Quan sát tổng quan 3 làn phương tiện từ xa…', 'bot', 'dark', 0.4, 3.6);
        k.hud('Làn trên (Xanh): Xe cơ giới gồm ô tô, mô tô và cả XE GẮN MÁY', 'bot', 'info', 3.7, 7.6);
        k.hud('Làn giữa (Lục): Xe thô sơ gồm xe đạp, đạp điện, xích lô, xe lăn', 'bot', 'ok', 7.7, 11.6);
        k.hud('Bẫy hay sai: Xe gắn máy = Cơ giới · Xe đạp điện = Thô sơ!', 'bot', 'warn', 11.7, 99);
      } else if (mode === 'cogioi') {
        k.hud('Nhóm 1: Phương tiện giao thông CƠ GIỚI', 'top', 'info', 0.3, 99);
        addLane(0, 0x2563eb, [
          [car(0x2563eb), -11.0, 0.68, 'Ô tô', 2.25, 0.8, 'info', 0],
          [moto({ col: 0xef4444 }), -2.5, 0.68, 'Mô tô 2 bánh', 2.25, 1.8, 'info', 0],
          [moped({ col: 0x0ea5e9 }), 5.0, 0.68, 'Xe gắn máy / Điện', 2.15, 2.8, 'ok', 0]
        ]);
        k.hud('Xe gắn máy & xe máy điện thuộc XE CƠ GIỚI (không phải xe thô sơ)', 'bot', 'ok', 3.6, 99);
      } else if (mode === 'thoso') {
        k.hud('Nhóm 2: Phương tiện giao thông THÔ SƠ', 'top', 'ok', 0.3, 99);
        addLane(0, 0x10b981, [
          [bike(0x16a34a), -10.5, 0.62, 'Xe đạp / Đạp điện', 2.20, 0.8, 'ok', 0],
          [xichlo(), -2.0, 0.62, 'Xe xích lô', 2.20, 1.8, 'ok', 0.2],
          [wheelchair(), 5.5, 0.62, 'Xe lăn', 2.15, 2.8, 'ok', 0]
        ]);
        k.hud('Xe đạp điện / xe đạp máy xếp vào nhóm XE THÔ SƠ', 'bot', 'ok', 3.6, 99);
      } else {
        k.hud('Nhóm 3: XE MÁY CHUYÊN DÙNG (Thi công · Nông nghiệp)', 'top', 'warn', 0.3, 99);
        addLane(0, 0xf59e0b, [
          [makeExcavator(), -7.8, 0.68, 'Máy xúc thi công', 2.95, 0.8, 'warn', 0.45],
          [makeTractor(), 2.6, 0.68, 'Máy kéo nông nghiệp', 3.25, 2.0, 'warn', -0.25]
        ]);
        k.hud('Xe máy chuyên dùng KHÔNG phải xe cơ giới · Tối đa 40 km/h', 'bot', 'warn', 3.6, 99);
      }

      return {
        cam: [0, 14.2, 28.5, 0, 1.3, 0], zf: 0.98, dur: 16,
        update(t) {
          const mvT = Math.max(0, t - 2.6);
          movers.forEach(m => {
            m.v.position.x = m.x0 + mvT * m.sp;
          });
          k.upd(t);
        }
      };
    }
  },

  /* 03. 5 NHÓM BIỂN BÁO — NHÃN GỌN GHIM NGAY TRÊN ĐẦU TỪNG BIỂN THẬT, KHÔNG CHE BIỂN */
  {
    id: '5-nhom-bien-bao',
    no: '03',
    title: '5 nhóm biển báo đường bộ',
    short: 'Vàng nguy · Đỏ cấm · Xanh lệnh.',
    accent: '#ef4444',
    catLink: 'cat5',
    modes: [
      { id: 'all', label: 'Cả 5 nhóm' },
      { id: 'nguyhiem', label: '1. Vàng nguy' },
      { id: 'cam', label: '2. Đỏ cấm' },
      { id: 'hieulenh', label: '3. Xanh lệnh' },
      { id: 'chidan', label: '4. Vuông chỉ' },
      { id: 'phu', label: '5. Biển phụ' }
    ],
    summary: [
      { k: '1. Biển nguy hiểm (Vàng nguy)', v: 'Hình tam giác đều, nền vàng, viền đỏ, hình vẽ đen — cảnh báo nguy hiểm phía trước để giảm tốc, phòng tránh.' },
      { k: '2. Biển báo cấm (Đỏ cấm)', v: 'Hình tròn, viền đỏ, nền trắng (hoặc xanh với cấm đỗ/dừng), gạch chéo đỏ — biểu thị điều cấm bắt buộc.' },
      { k: '3. Biển hiệu lệnh (Xanh lệnh)', v: 'Hình tròn, nền xanh lam, hình vẽ trắng — bắt buộc người lái phải thi hành (hướng đi, tốc độ tối thiểu, vòng xuyến…).' },
      { k: '4. Biển chỉ dẫn (Vuông chỉ)', v: 'Hình vuông hoặc chữ nhật, nền xanh lam — hướng dẫn làn đường, địa danh, vị trí đỗ xe, đường ưu tiên.' },
      { k: '5. Biển phụ (Trắng đen)', v: 'Hình vuông / chữ nhật nền trắng viền đen đặt dưới biển chính: có 2 mũi tên ↑800m↑ = chiều dài đoạn tác dụng; không mũi tên 200m = khoảng cách tới nơi tác dụng.' }
    ],
    tips: [
      'Khẩu quyết 5 từ: “Vàng nguy – Đỏ cấm – Xanh lệnh – Vuông chỉ – Phụ trắng đen”.',
      'Tròn nền XANH = Hiệu lệnh (bắt buộc thi hành); Vuông/Chữ nhật nền XANH = Chỉ dẫn (hướng dẫn).'
    ],
    quiz: [325, 352, 365, 432],
    build(g, mode) {
      richRoad(g, 33, { w: 14.4 });
      const k = mkTheoryKit(g);
      const specs = [
        { id: 'nguyhiem', sign: 'warnGen', x: -12.0, col: 0xeab308, pin: '1. Nguy hiểm', desc: '1. Biển nguy hiểm: Tam giác đều nền vàng, viền đỏ — cảnh báo nguy hiểm', kind: 'warn' },
        { id: 'cam', sign: 'noCar', x: -6.0, col: 0xdc2626, pin: '2. Biển cấm', desc: '2. Biển báo cấm: Hình tròn viền đỏ — biểu thị điều cấm bắt buộc', kind: 'no' },
        { id: 'hieulenh', sign: 'dirS', x: 0, col: 0x2563eb, pin: '3. Hiệu lệnh', desc: '3. Biển hiệu lệnh: Hình tròn nền xanh lam — bắt buộc phải thi hành', kind: 'info' },
        { id: 'chidan', sign: 'parkInfo', x: 6.0, col: 0x0284c7, pin: '4. Chỉ dẫn', desc: '4. Biển chỉ dẫn: Hình vuông / chữ nhật nền xanh — hướng dẫn người lái', kind: 'info' },
        { id: 'phu', sign: 'gap800', x: 12.0, col: 0x64748b, pin: '5. Biển phụ', desc: '5. Biển phụ (trắng đen): ↑800m↑ là phạm vi · 200m không mũi tên là khoảng cách', kind: 'ok' }
      ];
      const shown = mode === 'all' ? specs : specs.filter(s => s.id === mode);
      const objs = [];

      if (mode === 'all') {
        k.hud('5 nhóm biển báo QCVN 41: Vàng nguy · Đỏ cấm · Xanh lệnh · Vuông chỉ · Phụ', 'top', 'info', 0.3, 99);
        shown.forEach((s, i) => {
          const p = plantRealSign(g, s.sign, s.x, -4.6, { maxW: 2.35, maxH: 2.75, poleH: 2.05, scale: 1.05 });
          ring(g, s.x, -4.6, 1.25, s.col, 0.06);
          objs.push(p);
          const topY = (p && p.userData.topY ? p.userData.topY : 4.8) + 0.95;
          k.pin(s.pin, s.x, topY, -4.6, s.kind, 1.0 + i * 1.4, 99, { scale: 0.64 });
          k.hud(s.desc, 'bot', s.kind, 1.0 + i * 2.5, 3.4 + i * 2.5);
        });
        k.hud('Ghi nhớ: Tròn xanh = Hiệu lệnh · Vuông xanh = Chỉ dẫn · Trắng đen = Biển phụ', 'bot', 'ok', 13.6, 99);
      } else {
        const s = shown[0];
        const p = plantRealSign(g, s.sign, mode === 'phu' ? -4.2 : 0, -4.6, { maxW: 2.5, maxH: 2.85, poleH: 2.1, scale: 1.45 });
        ring(g, mode === 'phu' ? -4.2 : 0, -4.6, 1.65, s.col, 0.06);
        objs.push(p);
        const topY = (p && p.userData.topY ? p.userData.topY : 5.2) + 1.0;
        k.hud(s.desc, 'top', s.kind, 0.3, 99);
        k.pin(mode === 'phu' ? '↑800m↑ Phạm vi tác dụng' : s.pin, mode === 'phu' ? -4.2 : 0, topY, -4.6, s.kind, 1.2, 99, { scale: 0.72 });
        if (mode === 'phu') {
          const p2 = plantRealSign(g, 'gap200', 4.6, -4.6, { maxW: 2.5, maxH: 2.85, poleH: 2.1, scale: 1.45 });
          ring(g, 4.6, -4.6, 1.65, 0x3b82f6, 0.06);
          objs.push(p2);
          k.pin('200m Khoảng cách tới nơi', 4.6, topY, -4.6, 'info', 2.8, 99, { scale: 0.72 });
          k.hud('Có 2 mũi tên ↑800m↑ = Chiều dài đoạn · Không mũi tên 200m = Khoảng cách', 'bot', 'ok', 4.2, 99);
        }
      }

      const c = car(0x2563eb); c.rotation.y = PI / 2; c.position.set(-16, 0, 3.4); g.add(c);
      return {
        cam: mode === 'all' ? [0, 9.2, 26.8, 0, 2.8, -2.5] : [0, 8.2, 18.2, 0, 3.0, -3.5],
        zf: 0.98,
        dur: mode === 'all' ? 17 : 11,
        update(t) {
          const mvT = Math.max(0, t - 2.2);
          c.position.x = ((mvT * 2.8 + 4) % 40) - 20;
          objs.forEach((p, i) => { if (p) p.rotation.y = Math.sin(t * 0.9 + i) * 0.05; });
          k.upd(t);
        }
      };
    }
  },

  /* 04. QUY LUẬT CẤM NHỎ – CẤM LỚN (XE CHUẨN MẪU · DỪNG SÁT VẠCH ĐỎ · NHÃN THEO ĐẦU TỪNG XE) */
  {
    id: 'cam-lon-cam-nho',
    no: '04',
    title: 'Quy luật Cấm nhỏ – Cấm lớn',
    short: 'Cấm nhỏ cấm luôn lớn.',
    accent: '#f97316',
    catLink: 'cat5',
    diagram: {
      src: 'assets/cam-nho-lon-v2.png',
      caption: 'Sơ đồ 5 bậc quy luật Cấm nhỏ → Cấm lớn: Ô tô (con) → Ô tô khách → Ô tô tải → Máy kéo → Đầu kéo kéo rơ moóc.'
    },
    modes: [
      { id: 'thang', label: 'Sơ đồ 5 bậc' },
      { id: 'cam-oto', label: 'P.103a Cấm ô tô' },
      { id: 'cam-khach', label: 'P.107a Cấm khách' },
      { id: 'cam-tai', label: 'P.106a Cấm tải' },
      { id: 'cam-maykeo', label: 'P.109 Cấm máy kéo' },
      { id: 'cam-romooc', label: 'P.108 Cấm rơ moóc' }
    ],
    summary: [
      { k: 'Thứ tự 5 bậc từ NHỎ → LỚN', v: 'Bậc 1: Ô tô con → Bậc 2: Ô tô khách → Bậc 3: Ô tô tải → Bậc 4: Máy kéo → Bậc 5: Ô tô kéo rơ moóc / đầu kéo.' },
      { k: 'Quy tắc vàng', v: 'Biển CẤM XE NHỎ → cấm luôn tất cả các xe LỚN HƠN phía sau. Ngược lại, biển CẤM XE LỚN → KHÔNG cấm xe nhỏ hơn phía trước.' },
      { k: 'Ví dụ 1 — Gặp P.103a (Cấm ô tô)', v: 'Ô tô con là bậc 1 nhỏ nhất → Cấm luôn cả Ô tô khách, Ô tô tải, Máy kéo và Xe kéo rơ moóc (chỉ xe mô tô 2 bánh / gắn máy đi được).' },
      { k: 'Ví dụ 2 — Gặp P.106a (Cấm ô tô tải)', v: 'Tải ở bậc 3 → Cấm Tải (3), Máy kéo (4), Kéo rơ moóc (5). KHÔNG cấm Ô tô con (1) và Ô tô khách (2)!' },
      { k: 'Ví dụ 3 — Gặp P.109 (Cấm máy kéo) & P.108 (Cấm rơ moóc)', v: 'P.109 cấm Máy kéo (4) + Kéo rơ moóc (5), KHÔNG cấm xe tải không kéo moóc. P.108 là bậc 5 lớn nhất → chỉ cấm kéo rơ moóc (xe tải không kéo moóc vẫn đi bình thường).' }
    ],
    tips: [
      'Đọc thuộc chuỗi 5 bậc: “Con → Khách → Tải → Máy kéo → Kéo rơ moóc”. Gặp biển ở bậc nào thì gạch bỏ từ bậc đó trở về sau!',
      'Ngoại lệ 1 (Câu 302): P.107a (Cấm khách) KHÔNG cấm xe tải; muốn cấm cả 2 phải là biển P.107 (vẽ cả xe khách & xe tải).',
      'Ngoại lệ 2: Biển cấm ô tô tải theo trọng tải (vd P.106b ghi 2,5t) chỉ cấm xe tải có khối lượng chuyên chở vượt mốc ghi trên biển.',
      'Xe mô tô 2 bánh nằm NGOÀI chuỗi 5 bậc ô tô — gặp P.103a Cấm ô tô, xe mô tô 2 bánh vẫn được đi vào (Câu 307).'
    ],
    quiz: [301, 302, 303, 341, 342, 358],
    build(g, mode) {
      const k = mkTheoryKit(g);

      if (mode === 'thang') {
        richRoad(g, 44, { w: 16, noDash: true });
        k.hud('Quy luật 5 bậc: Cấm xe NHỎ → Cấm luôn xe LỚN phía sau', 'top', 'info', 0.3, 99);
        const steps = [
          { sign: 'noCar', name: '1. Ô tô con', x: -12.2, h: 0.35 },
          { sign: 'noBus', name: '2. Ô tô khách', x: -6.1, h: 0.72 },
          { sign: 'noTruck', name: '3. Ô tô tải', x: 0, h: 1.09 },
          { sign: 'noTractor', name: '4. Máy kéo', x: 6.1, h: 1.46 },
          { sign: 'noTrailer', name: '5. Đầu kéo moóc', x: 12.2, h: 1.83 }
        ];
        steps.forEach((s, i) => {
          rbox(g, 4.4, s.h, 3.6, 0x334155, s.x, s.h / 2, -2.6, 0.08);
          const sp = plantRealSign(g, s.sign, s.x, -2.6, { maxW: 2.3, maxH: 2.3, poleH: 1.6 + s.h });
          const topY = (sp && sp.userData.topY ? sp.userData.topY : 4.2 + s.h) + 0.85;
          /* Ghim chính xác trên đầu từng biển — KHÔNG bao giờ nhảy về giữa màn hình */
          k.pin(s.name, s.x, topY, -2.6, i === 0 ? 'no' : 'info', 0.9 + i * 1.25, 99, { scale: 0.64 });
          if (i < steps.length - 1) {
            flatArrow(g, [[s.x + 1.6, 2.6], [steps[i + 1].x - 1.6, 2.6]], 0xf97316, 0.12);
          }
        });
        k.hud('Bậc 1 (Nhỏ nhất) → Bậc 5 (Lớn nhất): Cấm bậc trước cấm luôn bậc sau!', 'bot', 'warn', 7.2, 99);
        return {
          cam: [0, 10.2, 27.5, 0, 3.0, -1.8], zf: 0.98, dur: 15,
          update(t) { k.upd(t); }
        };
      }

      /* Đường trưng bày siêu rộng 21m, 6 làn đều tăm tắp + vạch dừng đỏ tại x = 1.0 */
      richRoad(g, 45, { w: 21.0, noDash: true });
      const stopX = 1.0;
      const mapCfg = {
        'cam-oto': { sign: 'noCar', title: 'P.103a: Cấm ô tô (Bậc 1)', banIdx: 0, note: 'Cấm từ Ô tô con → Khách → Tải → Máy kéo → Đầu kéo · Chỉ Mô tô 2 bánh ĐƯỢC đi ✔' },
        'cam-khach': { sign: 'noBus', title: 'P.107a: Cấm ô tô khách (Bậc 2)', banIdx: 1, note: 'Chỉ cấm Ô tô khách (Bậc 2) · Ô tô con, tải, máy kéo không bị cấm bởi P.107a' },
        'cam-tai': { sign: 'noTruck', title: 'P.106a: Cấm ô tô tải (Bậc 3)', banIdx: 2, note: 'Ô tô con & Khách ĐƯỢC đi ✔ · Cấm Tải (3), Máy kéo (4) và Đầu kéo rơ moóc (5) ✘' },
        'cam-maykeo': { sign: 'noTractor', title: 'P.109: Cấm máy kéo (Bậc 4)', banIdx: 3, note: 'Con, Khách, Tải ĐƯỢC đi ✔ · Cấm Máy kéo (4) và Đầu kéo rơ moóc (5) ✘' },
        'cam-romooc': { sign: 'noTrailer', title: 'P.108: Cấm kéo rơ moóc (Bậc 5)', banIdx: 4, note: 'Tất cả xe không kéo moóc ĐƯỢC đi ✔ · Chỉ cấm Đầu kéo kéo rơ moóc (5) ✘' }
      };
      const cfg = mapCfg[mode] || mapCfg['cam-oto'];

      /* Vạch dừng đỏ kẻ ngang mặt đường + biển báo thật đặt sát lề trên */
      mark(g, stopX, 0, 0.36, 20.4, 0xef4444, 0.055);
      const sObj = plantRealSign(g, cfg.sign, stopX, -11.4, { maxW: 2.7, maxH: 2.7, poleH: 2.3 });
      const sTopY = (sObj && sObj.userData.topY ? sObj.userData.topY : 5.2) + 0.85;
      k.hud(cfg.title, 'top', 'no', 0.3, 99);
      k.pin('Vạch dừng', stopX, sTopY, -11.4, 'no', 0.8, 99, { scale: 0.62 });

      const fleet = [
        ...(mode === 'cam-oto' ? [{ name: 'Mô tô 2 bánh', fn: () => moto({ col: 0x22c55e }), frontZ: FRONT_Z.moto, sc: 1.0, z: -8.6, rank: -1, yOff: 2.05, xOff: 0.4 }] : []),
        { name: 'Ô tô con', fn: () => car(0x2563eb), frontZ: FRONT_Z.car, sc: 0.84, z: -5.6, rank: 0, yOff: 1.95, xOff: 1.1 },
        { name: 'Ô tô khách', fn: () => bus(0xd97706), frontZ: FRONT_Z.bus, sc: 0.72, z: -2.2, rank: 1, yOff: 2.55, xOff: -2.4 },
        { name: 'Ô tô tải', fn: () => truck('box', 0x0d9488), frontZ: FRONT_Z.truck, sc: 0.76, z: 1.3, rank: 2, yOff: 2.75, xOff: 1.5 },
        { name: 'Máy kéo', fn: () => makeTractor(), frontZ: FRONT_Z.tractor, sc: 0.86, z: 4.8, rank: 3, yOff: 2.75, xOff: -1.6 },
        { name: 'Đầu kéo moóc', fn: () => makeSemiTrailer(), frontZ: FRONT_Z.semi, sc: 0.74, z: 8.3, rank: 4, yOff: 2.90, xOff: -2.6 }
      ];

      /* Căn MŨI XE thẳng hàng tuyệt đối ở vạch xuất phát (-10.8) và vạch dừng đỏ (stopX - 0.35) */
      const startFrontX = -10.8;
      const passFrontX = 16.5;

      const anims = fleet.map((f, idx) => {
        const v = f.fn();
        v.scale.setScalar(f.sc);
        v.rotation.y = PI / 2;
        const xStart = alignFrontX(startFrontX, f.frontZ, f.sc, 0);
        const banned = f.rank < 0 ? false : (mode === 'cam-khach' ? (f.rank === 1) : (f.rank >= cfg.banIdx));
        const xEnd = banned ? alignFrontX(stopX, f.frontZ, f.sc, 0.35) : alignFrontX(passFrontX, f.frontZ, f.sc, 0);
        v.position.set(xStart, 0, f.z);
        g.add(v);
        /* Vạch kẻ làn mảnh giữa các xe */
        if (idx > 0) dashX(g, (f.z + fleet[idx - 1].z) / 2, -26, 26, 0x94a3b8, 5, 2.2, 0.1);
        /* Nhãn ghim gọn trên đầu từng xe, so le theo xOff để Ô tô khách / Ô tô tải không bao giờ đè nhau hay chớp */
        const xo = f.xOff || 0;
        k.pin(f.name, xStart + xo, f.yOff, f.z, 'dark', 0.5 + idx * 0.32, 8.6, { follow: v, xOff: xo, yOff: f.yOff, scale: 0.60 });
        k.pin(banned ? f.name + ' ✘' : f.name + ' ✔', xEnd + xo, f.yOff, f.z, banned ? 'no' : 'ok', 8.6, 99, { follow: v, xOff: xo, yOff: f.yOff, scale: 0.62 });
        return { v, z: f.z, xStart, xEnd, banned };
      });

      /* Dừng tổng quan 2.8s rồi mới cho các xe di chuyển TỪ TỪ (6.0s) */
      k.hud('Quan sát biển báo và đội hình các loại xe trước khi di chuyển…', 'bot', 'dark', 0.4, 3.0);
      k.hud('Các xe di chuyển từ từ tới vạch kiểm tra trước biển…', 'bot', 'info', 3.1, 8.6);
      k.hud(cfg.note, 'bot', 'ok', 8.7, 99);

      return {
        cam: [-2.0, 17.5, 32.5, -0.5, 1.4, 0.5], zf: 0.98, dur: 16,
        update(t) {
          const u = ss(clamp((t - 2.8) / 6.0, 0, 1));
          anims.forEach(a => {
            a.v.position.set(lerp(a.xStart, a.xEnd, u), 0, a.z);
          });
          k.upd(t);
        }
      };
    }
  },

  /* 05. NHẤT – NHÌ – TAM – TỨ – NGŨ (TỔNG QUAN 3s TRƯỚC KHI XE CHẠY TỪ TỪ TỪNG CHIẾC) */
  {
    id: 'nhat-nhi-tam-tu-ngu',
    no: '05',
    title: 'Quy tắc Nhất – Nhì – Tam – Tứ – Ngũ',
    short: 'Nhất chớm · Nhì ưu · Tam đường.',
    accent: '#8b5cf6',
    catLink: 'cat6',
    modes: [
      { id: '1-chom', label: '1. Nhất chớm' },
      { id: '2-uu', label: '2. Nhì ưu' },
      { id: '3-duong', label: '3. Tam đường' },
      { id: '4-huong', label: '4. Tứ hướng' },
      { id: '5-re', label: '5. Ngũ rẽ' }
    ],
    summary: [
      { k: '1. Nhất chớm (vào giao lộ)', v: 'Xe nào đã đi vào trong phạm vi ngã tư (đầu xe vượt qua vạch dừng / vạch người đi bộ) được đi trước tất cả.' },
      { k: '2. Nhì ưu (xe ưu tiên)', v: 'Thứ tự bất di bất dịch: Hỏa (Chữa cháy) → Quân (Quân sự) → Công (Công an) → Thương (Cứu thương đang làm nhiệm vụ).' },
      { k: '3. Tam đường (đường ưu tiên)', v: 'Xe trên đường ưu tiên (gặp biển I.401 hình thoi vàng hoặc W.207a) đi trước xe trên đường không ưu tiên (biển W.208 tam giác ngược / STOP).' },
      { k: '4. Tứ hướng (bên phải không vướng)', v: 'Đường cùng cấp, không có vòng xuyến: xe nào có nhánh đường bên PHẢI trống không có xe sẽ được đi trước.' },
      { k: '5. Ngũ rẽ (hướng rẽ)', v: 'Cùng cấp và đối diện nhau: Rẽ phải → Đi thẳng → Rẽ trái / Quay đầu.' }
    ],
    tips: [
      'Gặp xe ưu tiên thì đọc ngay 4 chữ: “Hỏa – Quân – Công – Thương” (Chữa cháy luôn đi số 1).',
      'Khi không có biển ưu tiên, luôn đứng vào vị trí tài xế từng xe nhìn sang tay PHẢI: ai trống bên phải đi trước.'
    ],
    quiz: [487, 488, 490, 494],
    build(g, mode) {
      makeCrossRoad(g, 4.8, 55);
      const k = mkTheoryKit(g);
      const anims = [];
      const sirens = [];
      const turnSignals = [];
      const regAnim = (o, keys) => {
        const initHd = initialHeading(keys);
        o.position.set(keys[0][1], 0, keys[0][2]);
        o.rotation.y = initHd;
        o.userData.hd = initHd;
        anims.push({ o, k: keys, initHd });
      };
      let dur = 16;

      /* Vạch dừng các nhánh nằm ở ±8.2. Mọi xe đều quay đúng hướng làn đường ngay từ giây 0 và dừng sát vạch! */
      if (mode === '1-chom') {
        k.hud('Bước 1 · NHẤT CHỚM: Xe đã vào giao lộ được đi trước tất cả', 'top', 'info', 0.3, 99);
        const a = car(0x2563eb), b = truck('box', 0xd97706);
        g.add(a, b);
        ring(g, -1.2, 2.3, 2.4, 0x22c55e, 0.06);
        regAnim(a, [[0, -1.2, 2.3], [3.2, -1.2, 2.3], [7.6, 19, 2.3]]);
        regAnim(b, [[0, -2.3, -12.3], [7.2, -2.3, -12.3], [12.5, -2.3, 19]]);
        k.pin('1. Xe con (đã chớm)', -1.2, 2.4, 2.3, 'ok', 0.8, 99, { follow: a, yOff: 2.5 });
        k.pin('2. Xe tải (ngoài vạch)', -2.3, 3.8, -12.3, 'warn', 1.6, 99, { follow: b, yOff: 3.9 });
        k.hud('Quan sát tổng quan: Xe con đã chớm vào giữa ngã tư, xe tải còn sau vạch dừng', 'bot', 'dark', 0.4, 3.3);
        k.hud('1. Xe con đã vào giao lộ → Được ưu tiên đi trước ✔', 'bot', 'ok', 3.4, 7.6);
        k.hud('2. Khi xe con đã qua, xe tải mới tiến vào ngã tư', 'bot', 'info', 7.7, 99);
        dur = 14.5;
      } else if (mode === '2-uu') {
        k.hud('Bước 2 · NHÌ ƯU: Thứ tự Hỏa → Quân → Công → Thương', 'top', 'warn', 0.3, 99);
        const f = fireTruck(), mil = makeMilitary(), p = policeCar(), a = ambulance();
        [f, mil, p, a].forEach(v => { boostSiren(v); sirens.push(v); });
        g.add(f, mil, p, a);
        /* Đứng yên tổng quan 3.2s sát vạch dừng đúng hướng đi + nháy đèn còi ưu tiên, rồi đi lần lượt Hỏa → Quân → Công → Thương */
        regAnim(f, [[0, -12.2, 2.3], [3.2, -12.2, 2.3], [7.2, 20, 2.3]]);
        regAnim(mil, [[0, -2.3, -12.1], [7.0, -2.3, -12.1], [11.0, -2.3, 20]]);
        regAnim(p, [[0, 10.8, -2.3], [10.8, 10.8, -2.3], [14.8, -20, -2.3]]);
        regAnim(a, [[0, 2.3, 10.9], [14.6, 2.3, 10.9], [18.6, 2.3, -20]]);
        k.pin('1. Chữa cháy (HỎA)', -12.2, 3.7, 2.3, 'no', 0.6, 99, { follow: f, yOff: 3.7, scale: 0.62 });
        k.pin('2. Quân sự (QUÂN)', -2.3, 3.7, -12.1, 'warn', 1.2, 99, { follow: mil, yOff: 3.7, scale: 0.62 });
        k.pin('3. Công an (CÔNG)', 10.8, 2.8, -2.3, 'info', 1.8, 99, { follow: p, yOff: 2.8, scale: 0.62 });
        k.pin('4. Cứu thương (THƯƠNG)', 2.3, 3.2, 10.9, 'ok', 2.4, 99, { follow: a, yOff: 3.2, scale: 0.62 });
        k.hud('Quan sát tổng quan 4 xe ưu tiên bật đèn còi dừng đúng hướng tại ngã tư…', 'bot', 'dark', 0.4, 3.2);
        k.hud('1. Xe Chữa cháy (HỎA) đi trước tiên ✔', 'bot', 'no', 3.3, 7.0);
        k.hud('2. Tiếp theo là xe Quân sự (QUÂN) ✔', 'bot', 'warn', 7.1, 10.8);
        k.hud('3. Kế tiếp là xe Công an (CÔNG) ✔', 'bot', 'info', 10.9, 14.6);
        k.hud('4. Sau cùng là xe Cứu thương (THƯƠNG) ✔', 'bot', 'ok', 14.7, 99);
        dur = 19.6;
      } else if (mode === '3-duong') {
        k.hud('Bước 3 · TAM ĐƯỜNG: Xe trên đường ưu tiên đi trước', 'top', 'info', 0.3, 99);
        const s1 = plantRealSign(g, 'prioRoad', -6.8, 6.4, { rotY: 0.45, maxW: 2.1, maxH: 2.1, poleH: 2.2 });
        const s2 = plantRealSign(g, 'give', -6.4, -6.8, { rotY: 0.45, maxW: 2.1, maxH: 2.1, poleH: 2.2 });
        const a = car(0x2563eb), b = car(0xd97706);
        g.add(a, b);
        regAnim(a, [[0, -10.8, 2.3], [3.2, -10.8, 2.3], [7.8, 20, 2.3]]);
        regAnim(b, [[0, -2.3, -10.8], [7.5, -2.3, -10.8], [12.5, -2.3, 20]]);
        k.pin('Biển I.401 (Ưu tiên)', -6.8, (s1?.userData.topY || 4.4) + 0.8, 6.4, 'ok', 0.6, 99, { scale: 0.62 });
        k.pin('Biển W.208 (Nhường)', -6.4, (s2?.userData.topY || 4.4) + 0.8, -6.8, 'no', 1.4, 99, { scale: 0.62 });
        k.pin('1. Xe xanh (Đường ưu tiên)', -10.8, 2.5, 2.3, 'ok', 2.0, 99, { follow: a, yOff: 2.5, scale: 0.62 });
        k.pin('2. Xe vàng (Nhường đường)', -2.3, 2.5, -10.8, 'warn', 2.4, 99, { follow: b, yOff: 2.5, scale: 0.62 });
        k.hud('Quan sát tổng quan 2 biển báo I.401 và W.208 ở 2 nhánh đường…', 'bot', 'dark', 0.4, 3.2);
        k.hud('1. Xe xanh gặp biển I.401 (đường ưu tiên) → Đi trước ✔', 'bot', 'ok', 3.3, 7.6);
        k.hud('2. Xe vàng gặp biển W.208 → Dừng nhường rồi mới đi', 'bot', 'warn', 7.7, 99);
        dur = 14.5;
      } else if (mode === '4-huong') {
        k.hud('Bước 4 · TỨ HƯỚNG: Đường cùng cấp — Bên phải trống đi trước', 'top', 'info', 0.3, 99);
        const a = moto({ col: 0x22c55e }), b = car(0x2563eb), c = truck('box', 0xf59e0b);
        g.add(a, b, c);
        ring(g, 2.3, 9.8, 1.8, 0x22c55e, 0.06);
        regAnim(a, [[0, 2.3, 9.8], [3.2, 2.3, 9.8], [7.2, 2.3, -20]]);
        regAnim(b, [[0, -10.8, 2.3], [7.0, -10.8, 2.3], [11.2, 20, 2.3]]);
        regAnim(c, [[0, -2.3, -12.3], [11.0, -2.3, -12.3], [15.6, -2.3, 20]]);
        k.pin('1. Mô tô (Phải trống)', 2.3, 2.5, 9.8, 'ok', 0.7, 99, { follow: a, yOff: 2.5, scale: 0.64 });
        k.pin('2. Xe con', -10.8, 2.5, 2.3, 'info', 1.4, 99, { follow: b, yOff: 2.5, scale: 0.64 });
        k.pin('3. Xe tải', -2.3, 3.9, -12.3, 'warn', 2.1, 99, { follow: c, yOff: 3.9, scale: 0.64 });
        k.hud('Quan sát tổng quan: Ngã tư cùng cấp, không có biển báo — nhìn bên PHẢI từng xe!', 'bot', 'dark', 0.4, 3.2);
        k.hud('1. Mô tô có nhánh bên PHẢI hoàn toàn trống → Đi trước ✔', 'bot', 'ok', 3.3, 7.0);
        k.hud('2. Mô tô đi qua → Bên phải Xe con trống → Xe con đi thứ 2 ✔', 'bot', 'info', 7.1, 11.0);
        k.hud('3. Cuối cùng Xe tải đi thứ 3', 'bot', 'warn', 11.1, 99);
        dur = 17.5;
      } else {
        k.hud('Bước 5 · NGŨ RẼ: Rẽ phải → Đi thẳng → Rẽ trái', 'top', 'info', 0.3, 99);
        const rCar = car(0x16a34a), sCar = car(0x2563eb), lCar = car(0xef4444);
        boostBlinkers(rCar, 'R');
        boostBlinkers(lCar, 'L');
        turnSignals.push({ arr: rCar.userData.br, tEnd: 8.2 }, { arr: lCar.userData.bl, tEnd: 17.2 });
        g.add(rCar, sCar, lCar);
        flatArrow(g, [[2.3, 9.2], [2.3, 3.6], [4.6, 2.3], [12, 2.3]], 0x22c55e);
        flatArrow(g, [[-9.2, 2.3], [12, 2.3]], 0x3b82f6);
        flatArrow(g, [[9.2, -2.3], [0, -2.3], [-2.3, 2.2], [-2.3, 12]], 0xef4444);
        regAnim(rCar, [[0, 2.3, 10.8], [3.2, 2.3, 10.8], [5.0, 2.3, 3.8], [6.0, 4.6, 2.3], [8.2, 19, 2.3]]);
        regAnim(sCar, [[0, -10.8, 2.3], [7.2, -10.8, 2.3], [11.6, 19, 2.3]]);
        regAnim(lCar, [[0, 10.8, -2.3], [11.2, 10.8, -2.3], [13.4, 0, -2.3], [14.5, -2.3, 2.3], [17.2, -2.3, 19]]);
        k.pin('1. Rẽ phải (xi-nhan phải)', 2.3, 2.5, 10.8, 'ok', 0.7, 99, { follow: rCar, yOff: 2.5, scale: 0.64 });
        k.pin('2. Đi thẳng', -10.8, 2.5, 2.3, 'info', 1.4, 99, { follow: sCar, yOff: 2.5, scale: 0.64 });
        k.pin('3. Rẽ trái (xi-nhan trái)', 10.8, 2.5, -2.3, 'no', 2.1, 99, { follow: lCar, yOff: 2.5, scale: 0.64 });
        k.hud('Quan sát tổng quan hướng đi & đèn xi-nhan của 3 xe trên ngã tư cùng cấp…', 'bot', 'dark', 0.4, 3.2);
        k.hud('1. Xe xanh lá bật xi-nhan RẼ PHẢI đi trước ✔', 'bot', 'ok', 3.3, 7.4);
        k.hud('2. Xe xanh dương ĐI THẲNG đi thứ 2 ✔', 'bot', 'info', 7.5, 11.4);
        k.hud('3. Xe đỏ bật xi-nhan RẼ TRÁI nhường cuối cùng', 'bot', 'no', 11.5, 99);
        dur = 18.5;
      }
      return {
        cam: [21, 23.5, 25.5, 0, 1.0, 0], zf: 0.98, dur,
        update(t) {
          anims.forEach(a => {
            if (t <= a.k[1][0] + 0.01) {
              a.o.userData.hd = a.initHd;
              a.o.rotation.y = a.initHd;
            }
            follow(a.o, a.k, t, 0, false);
          });
          sirens.forEach(v => flash(v, t));
          turnSignals.forEach(ts => blink(ts.arr, t, t < ts.tEnd));
          k.upd(t);
        }
      };
    }
  },

  /* 06. TỐC ĐỘ TỐI ĐA — 2 TẦNG CHỌN + BIỂN R.420/R.421 THẬT + BẢNG CHI TIẾT */
  {
    id: 'toc-do-toi-da',
    no: '06',
    title: 'Tốc độ tối đa theo làn, xe & khu vực',
    short: 'Trong và ngoài khu dân cư.',
    accent: '#10b981',
    catLink: 'cat1',
    modes: [
      { id: 'bien-dc', label: '1. Biển đông dân cư' },
      {
        id: 'trong-dc',
        label: '2. Trong đông dân cư',
        subModes: [
          { id: 'doi', label: 'Đường đôi / ≥2 làn (60 km/h)' },
          { id: '2chieu', label: 'Đường 2 chiều / 1 làn (50 km/h)' }
        ]
      },
      {
        id: 'ngoai-dc',
        label: '3. Ngoài đông dân cư',
        subModes: [
          { id: 'n1', label: 'Nhóm 1: Con / ≤30 chỗ (90·80)' },
          { id: 'n2', label: 'Nhóm 2: >30 chỗ / Tải >3,5t (80·70)' },
          { id: 'n3', label: 'Nhóm 3: Buýt / Đầu kéo / Mô tô (70·60)' },
          { id: 'n4', label: 'Nhóm 4: Kéo moóc / Xi téc (60·50)' }
        ]
      },
      {
        id: 'cao-toc',
        label: '4. Cao tốc & Gắn máy',
        subModes: [
          { id: 'ct', label: 'Đường cao tốc (120 / 60)' },
          { id: 'gm', label: 'Xe gắn máy & chuyên dùng (40)' }
        ]
      }
    ],
    table: {
      caption: 'Bảng tra cứu tốc độ tối đa cho phép (km/h) theo Thông tư 38/2024/TT-BGTVT',
      headers: ['Khu vực & Nhóm phương tiện', 'Đường đôi / 1 chiều ≥2 làn', 'Đường 2 chiều / 1 làn'],
      rows: [
        ['Biển nhận diện khu vực', 'R.420 (Bắt đầu đông dân cư)', 'R.421 (Hết đông dân cư)'],
        ['TRONG KĐDC — Mọi xe cơ giới (trừ gắn máy)', '60 km/h', '50 km/h'],
        ['NGOÀI KĐDC — Nhóm 1: Ô tô con, ≤30 chỗ (trừ buýt), tải ≤3,5 tấn', '90 km/h', '80 km/h'],
        ['NGOÀI KĐDC — Nhóm 2: Khách >30 chỗ (trừ buýt), tải >3,5 tấn (trừ xi téc)', '80 km/h', '70 km/h'],
        ['NGOÀI KĐDC — Nhóm 3: Xe buýt, đầu kéo sơ mi rơ moóc, xe chuyên dùng, mô tô', '70 km/h', '60 km/h'],
        ['NGOÀI KĐDC — Nhóm 4: Ô tô kéo rơ moóc, kéo xe khác, trộn vữa/bê tông, xi téc', '60 km/h', '50 km/h'],
        ['Xe gắn máy, xe máy điện, xe máy chuyên dùng (mọi đường trừ cao tốc)', '40 km/h', '40 km/h'],
        ['Đường cao tốc (không vượt tốc độ ghi trên biển)', 'Tối đa 120 km/h', 'Tối thiểu 60 km/h']
      ]
    },
    summary: [
      { k: 'Bước 1 — Nhận diện biển R.420 & R.421', v: 'Gặp biển R.420 (nền trắng vẽ phố nhà đen) = Bắt đầu khu đông dân cư (áp dụng mốc 60 / 50). Gặp biển R.421 (gạch chéo đỏ) = Hết khu đông dân cư (áp dụng mốc 90→50 tùy nhóm xe).' },
      { k: 'Bước 2 — Trong khu đông dân cư', v: 'Chỉ cần nhớ ĐÚNG 2 SỐ cho tất cả xe cơ giới (trừ xe gắn máy): Đường đôi / 1 chiều ≥ 2 làn = 60 km/h; Đường 2 chiều / 1 chiều 1 làn = 50 km/h.' },
      { k: 'Bước 3 — Ngoài khu đông dân cư (trừ dần 10 km/h)', v: 'Đường đôi giảm dần 90 → 80 → 70 → 60 theo 4 nhóm xe. Đường 2 chiều (không dải phân cách) cứ lấy Đường đôi trừ 10: 80 → 70 → 60 → 50.' },
      { k: 'Bước 4 — Hai ngoại lệ đặc biệt', v: 'Xe gắn máy & xe máy chuyên dùng luôn tối đa 40 km/h. Đường cao tốc tối đa không quá 120 km/h (tuân theo biển báo thực tế).' }
    ],
    tips: [
      'Mẹo chọn nhanh câu hỏi Tốc độ ngoài khu đông dân cư: Thấy “xe trộn bê tông / xi téc / kéo rơ moóc” → nhóm chậm nhất (60 đường đôi · 50 hai chiều).',
      'Thấy “xe buýt / đầu kéo sơ mi rơ moóc / mô tô” → nhóm 3 (70 đường đôi · 60 hai chiều).',
      'Thấy “ô tô con / ≤ 30 chỗ / tải ≤ 3,5 tấn” → nhóm nhanh nhất (90 đường đôi · 80 hai chiều).',
      'Nhớ công thức: Đường 2 chiều = Đường đôi − 10 km/h (áp dụng cho CẢ trong và ngoài khu đông dân cư!).'
    ],
    quiz: [361, 144, 145, 146, 149, 151, 154, 156],
    build(g, mode, subMode) {
      const k = mkTheoryKit(g);
      const movers = [];

      if (mode === 'bien-dc') {
        richRoad(g, 61, { w: 14.0, noBackdrop: true });
        /* Khu dân cư nằm GỌN hoàn toàn giữa biển R.420 (-7.2) và biển R.421 (+11.4), không lố ra ngoài */
        [-2.8, 2.1, 7.0].forEach((x, i) => {
          building(g, x, -13.5, 4.0, 5.2 + (i % 2) * 2.2, 4.4, [0xebd4b0, 0xd9b8a6, 0xcad9e8][i]);
          lamp(g, x, -9.0, PI / 2);
        });
        /* Ngoài 2 biển chỉ có cây xanh thoáng đãng, không có nhà phố */
        [-22, -16, -11.2, 15.8, 21.5].forEach(x => tree(g, x, -11.4, 1.12));
        const s1 = plantRealSign(g, 'urbanStart', -7.2, -8.2, { maxW: 2.5, maxH: 2.2, poleH: 2.2 });
        const s2 = plantRealSign(g, 'urbanEnd', 11.4, -8.2, { maxW: 2.5, maxH: 2.2, poleH: 2.2 });
        mark(g, -7.2, 0, 0.25, 13.8, 0x3b82f6, 0.05);
        mark(g, 11.4, 0, 0.25, 13.8, 0x10b981, 0.05);

        const c = car(0x2563eb); c.rotation.y = PI / 2; c.position.set(-16, 0, 3.2); g.add(c);
        k.hud('Nhận diện 2 biển báo khu đông dân cư: R.420 & R.421', 'top', 'info', 0.3, 99);
        k.pin('R.420 Bắt đầu KĐDC', -7.2, (s1?.userData.topY || 4.6) + 0.85, -8.2, 'warn', 0.9, 99, { scale: 0.66 });
        k.pin('R.421 Hết KĐDC', 11.4, (s2?.userData.topY || 4.6) + 0.85, -8.2, 'ok', 2.2, 99, { scale: 0.66 });
        k.pin('Xe con', -16, 2.3, 3.2, 'info', 1.2, 99, { follow: c, yOff: 2.3, scale: 0.6 });
        k.hud('Gặp biển R.420 (vào phố): Giảm còn tối đa 50–60 km/h', 'bot', 'warn', 2.5, 7.4);
        k.hud('Qua biển R.421 (gạch chéo đỏ): Ra ngoài KĐDC, áp dụng mốc 50–90 km/h', 'bot', 'ok', 7.5, 99);
        return {
          cam: [2.0, 11.2, 26.8, 2.0, 2.0, -1.0], zf: 0.98, dur: 15,
          update(t) {
            const mvT = Math.max(0, t - 2.4);
            const u = (mvT % 11) / 11;
            c.position.set(lerp(-18, 20, u), 0, 3.2);
            k.upd(t);
          }
        };
      }

      if (mode === 'trong-dc') {
        const isDoi = (subMode || 'doi') === 'doi';
        richRoad(g, 62, { w: 14.8, noDash: true, noBackdrop: true });
        [-14, -7, 0, 7, 14].forEach((x, i) => {
          building(g, x, -13.6, 5.0, 5.8 + (i % 3) * 2.0, 4.8, [0xebd4b0, 0xd9b8a6, 0xcad9e8][i % 3]);
          lamp(g, x, -9.0, PI / 2);
        });
        const s1 = plantRealSign(g, 'urbanStart', -12.5, -8.2, { maxW: 2.3, maxH: 2.0, poleH: 2.2 });
        if (isDoi) {
          box(g, 150, 0.34, 0.9, 0x94a3b8, 0, 0.17, 0);
          for (let x = -30; x <= 30; x += 5) sph(g, 0.38, 0x2d6a36, x, 0.48, 0);
          dashX(g, 3.7, -70, 70, 0xffffff, 5, 2.4);
          dashX(g, -3.7, -70, 70, 0xffffff, 5, 2.4);
        } else {
          dashX(g, 0, -70, 70, 0xf2c94c, 5, 2.5);
        }
        const c = car(0x2563eb), m = moto({ col: 0xf97316 }), opp = car(0x64748b);
        c.rotation.y = PI / 2; m.rotation.y = PI / 2; opp.rotation.y = -PI / 2;
        c.position.set(-10, 0, isDoi ? 2.1 : 2.6); m.position.set(2, 0, 5.2);
        opp.position.set(12, 0, isDoi ? -3.6 : -3.4);
        g.add(c, m, opp);
        movers.push({ o: c, z: isDoi ? 2.1 : 2.6, x0: -10, sp: isDoi ? 3.2 : 2.6, dir: 1 });
        movers.push({ o: m, z: 5.2, x0: 2, sp: isDoi ? 3.2 : 2.6, dir: 1 });
        movers.push({ o: opp, z: isDoi ? -3.6 : -3.4, x0: 12, sp: 2.8, dir: -1 });

        k.hud(isDoi ? 'TRONG KĐDC · Đường đôi (có dải phân cách giữa): Tối đa 60 km/h' : 'TRONG KĐDC · Đường 2 chiều (vạch tim vàng, không phân cách): Tối đa 50 km/h', 'top', 'ok', 0.3, 99);
        k.pin('R.420 KĐDC', -12.5, (s1?.userData.topY || 4.4) + 0.85, -8.2, 'warn', 0.9, 99, { scale: 0.62 });
        k.pin(isDoi ? 'Ô tô: ≤ 60 km/h' : 'Ô tô: ≤ 50 km/h', -10, 2.3, isDoi ? 2.1 : 2.6, 'ok', 1.4, 99, { follow: c, yOff: 2.3, scale: 0.64 });
        k.pin(isDoi ? 'Mô tô: ≤ 60 km/h' : 'Mô tô: ≤ 50 km/h', 2, 2.3, 5.2, 'info', 2.2, 99, { follow: m, yOff: 2.3, scale: 0.64 });
        k.hud('Áp dụng chung cho mọi xe cơ giới trong khu đông dân cư (trừ xe gắn máy 40 km/h)', 'bot', 'info', 3.4, 99);
        return {
          cam: [0, 11.4, 25.8, 0, 1.8, -1], zf: 0.98, dur: 14,
          update(t) {
            const mvT = Math.max(0, t - 2.4);
            movers.forEach(mv => {
              const raw = mv.dir > 0
                ? (((mv.x0 + mvT * mv.sp + 22) % 44) - 22)
                : (22 - (((22 - mv.x0 + mvT * mv.sp) % 44)));
              mv.o.position.set(raw, 0, mv.z);
            });
            k.upd(t);
          }
        };
      }

      if (mode === 'ngoai-dc') {
        const grp = subMode || 'n1';
        ground(g);
        /* ĐƯỜNG TRÊN: ĐƯỜNG ĐÔI thực thụ — 2 phần đường ngược chiều tách biệt bởi DẢI PHÂN CÁCH CỨNG + CÂY XANH ở giữa (z = -6.7) */
        asphalt(g, 0, -9.2, 160, 4.2);
        asphalt(g, 0, -4.1, 160, 4.4);
        mark(g, 0, -11.15, 160, 0.14, 0xffffff, 0.045);
        mark(g, 0, -2.05, 160, 0.14, 0xffffff, 0.045);
        box(g, 160, 0.36, 0.92, 0x94a3b8, 0, 0.18, -6.7);
        for (let x = -34; x <= 34; x += 4.2) sph(g, 0.36, 0x2d6a36, x, 0.48, -6.7);
        /* Dải cỏ ngăn cách giữa 2 tuyến đường mô phỏng */
        box(g, 160, 0.12, 3.6, 0x4c7b35, 0, 0.06, -0.1);
        /* ĐƯỜNG DƯỚI: ĐƯỜNG 2 CHIỀU KHÔNG CÓ DẢI PHÂN CÁCH — 1 mặt đường chung, vạch tim vàng nét đứt ở giữa (z = 5.4) */
        asphalt(g, 0, 5.4, 160, 7.6);
        mark(g, 0, 1.75, 160, 0.14, 0xffffff, 0.045);
        mark(g, 0, 9.05, 160, 0.14, 0xffffff, 0.045);
        dashX(g, 5.4, -70, 70, 0xf2c94c, 5, 2.4);
        /* Bối cảnh NGOÀI khu đông dân cư: đồng quê thoáng đãng (theme 1), TUYỆT ĐỐI không có nhà cao tầng */
        applyBackdrop(g, 63, { zFar: 13.8, noRail: true, oneSide: true, theme: 1 });
        const sEnd = plantRealSign(g, 'urbanEnd', -15.5, -12.4, { maxW: 2.3, maxH: 2.0, poleH: 2.2 });

        const specs = {
          n1: { title: 'Ngoài KĐDC · Nhóm 1 (Ô tô con · ≤ 30 chỗ · Tải ≤ 3,5t)', vDoi: 90, v2c: 80, makeA: () => car(0x2563eb), makeB: () => car(0x0ea5e9), yA: 2.3, yB: 2.3 },
          n2: { title: 'Ngoài KĐDC · Nhóm 2 (Khách > 30 chỗ · Tải > 3,5t)', vDoi: 80, v2c: 70, makeA: () => bus(0xd97706), makeB: () => truck('box', 0x0d9488), yA: 3.1, yB: 3.2 },
          n3: { title: 'Ngoài KĐDC · Nhóm 3 (Buýt · Đầu kéo SMRM · Mô tô)', vDoi: 70, v2c: 60, makeA: () => makeSemiTrailer(), makeB: () => moto({ col: 0xef4444 }), yA: 3.3, yB: 2.3 },
          n4: { title: 'Ngoài KĐDC · Nhóm 4 (Kéo rơ moóc · Trộn bê tông · Xi téc)', vDoi: 60, v2c: 50, makeA: () => makeSemiTrailer(), makeB: () => makeTanker(), yA: 3.3, yB: 3.2 }
        };
        const sp = specs[grp] || specs.n1;
        const vTop = sp.makeA(), vBot = sp.makeB();
        vTop.scale.setScalar(0.76); vBot.scale.setScalar(0.80);
        vTop.rotation.y = PI / 2; vBot.rotation.y = PI / 2;
        vTop.position.set(-8, 0, -4.1); vBot.position.set(-10, 0, 7.2);
        /* Xe đi ngược chiều ở cả 2 đường để thấy rõ: đường trên có dải phân cách cứng chắn giữa, đường dưới chỉ có vạch vàng */
        const oppTop = car(0x64748b), oppBot = car(0x475569);
        oppTop.scale.setScalar(0.76); oppBot.scale.setScalar(0.78);
        oppTop.rotation.y = -PI / 2; oppBot.rotation.y = -PI / 2;
        oppTop.position.set(11, 0, -9.2); oppBot.position.set(14, 0, 3.5);
        g.add(vTop, vBot, oppTop, oppBot);

        k.hud(sp.title, 'top', 'info', 0.3, 99);
        k.pin('R.421 Hết KĐDC', -15.5, (sEnd?.userData.topY || 4.4) + 0.85, -12.4, 'ok', 0.8, 99, { scale: 0.6 });
        k.pin(`Đường đôi (có phân cách): ${sp.vDoi} km/h`, -8, sp.yA, -4.1, 'ok', 1.2, 99, { follow: vTop, yOff: sp.yA, scale: 0.64 });
        k.pin(`Đường 2 chiều (vạch vàng): ${sp.v2c} km/h`, -10, sp.yB, 7.2, 'warn', 2.4, 99, { follow: vBot, yOff: sp.yB, scale: 0.64 });
        k.hud(`Mẹo: Đường đôi (${sp.vDoi}) − 10 km/h = Đường 2 chiều (${sp.v2c} km/h)`, 'bot', 'ok', 3.6, 99);

        return {
          cam: [0, 15.8, 30.8, 0, 1.2, -0.6], zf: 0.98, dur: 15,
          update(t) {
            const mvT = Math.max(0, t - 2.4);
            vTop.position.set(((-8 + mvT * (sp.vDoi / 20) + 22) % 44) - 22, 0, -4.1);
            vBot.position.set(((-10 + mvT * (sp.v2c / 20) + 22) % 44) - 22, 0, 7.2);
            oppTop.position.set(22 - (((11 + mvT * 3.4) % 44)), 0, -9.2);
            oppBot.position.set(22 - (((8 + mvT * 3.0) % 44)), 0, 3.5);
            k.upd(t);
          }
        };
      }

      const isCT = (subMode || 'ct') === 'ct';
      /* Cao tốc / quốc lộ ngoài phố: dùng bối cảnh đồi núi thoáng (theme 9), không có nhà đô thị */
      richRoad(g, 64, { w: 15.2, noDash: true, theme: 9 });
      if (isCT) {
        box(g, 150, 0.52, 0.68, 0xa8b0ba, 0, 0.26, 0);
        dashX(g, 3.8, -70, 70, 0xffffff, 5, 2.5);
        dashX(g, -3.8, -70, 70, 0xffffff, 5, 2.5);
        const sHw = plantRealSign(g, 'hwLanes', -11.0, -8.8, { maxW: 2.8, maxH: 2.5, poleH: 2.3 });
        const c1 = car(0x2563eb), c2 = car(0x10b981), oppHw = car(0x64748b);
        c1.rotation.y = PI / 2; c2.rotation.y = PI / 2; oppHw.rotation.y = -PI / 2;
        c1.position.set(-10, 0, 2.0); c2.position.set(-4, 0, 5.4); oppHw.position.set(12, 0, -3.8);
        g.add(c1, c2, oppHw);
        k.hud('ĐƯỜNG CAO TỐC: Tối đa 120 km/h · Tối thiểu 60 km/h', 'top', 'ok', 0.3, 99);
        k.pin('Biển cao tốc', -11.0, (sHw?.userData.topY || 4.8) + 0.85, -8.8, 'info', 0.9, 99, { scale: 0.62 });
        k.pin('Làn nhanh ≤ 120', -10, 2.3, 2.0, 'ok', 1.4, 99, { follow: c1, yOff: 2.3, scale: 0.64 });
        k.pin('Làn ngoài ≥ 60', -4, 2.3, 5.4, 'info', 2.2, 99, { follow: c2, yOff: 2.3, scale: 0.64 });
        k.hud('Không vượt tốc độ tối đa ghi trên biển báo (≤ 120) và không đi chậm hơn 60 km/h', 'bot', 'info', 3.4, 99);
        return {
          cam: [0, 11.8, 26.0, 0, 1.8, -1], zf: 0.98, dur: 14,
          update(t) {
            const mvT = Math.max(0, t - 2.4);
            c1.position.set(((-10 + mvT * 5.2 + 22) % 44) - 22, 0, 2.0);
            c2.position.set(((-4 + mvT * 3.4 + 22) % 44) - 22, 0, 5.4);
            oppHw.position.set(22 - (((10 + mvT * 4.4) % 44)), 0, -3.8);
            k.upd(t);
          }
        };
      } else {
        dashX(g, 0, -70, 70, 0xf2c94c, 5, 2.5);
        const mp = moped({ col: 0x0ea5e9 }), ex = makeExcavator();
        mp.rotation.y = PI / 2; ex.rotation.y = PI / 2; ex.scale.setScalar(0.84);
        mp.position.set(-8, 0, 4.6); ex.position.set(2, 0, 1.4);
        g.add(mp, ex);
        k.hud('Xe gắn máy (< 50cc / ≤ 4 kW) & Xe máy chuyên dùng: Tối đa 40 km/h', 'top', 'warn', 0.3, 99);
        k.pin('Xe gắn máy: ≤ 40 km/h', -8, 2.4, 4.6, 'warn', 1.2, 99, { follow: mp, yOff: 2.4, scale: 0.64 });
        k.pin('Xe chuyên dùng: ≤ 40 km/h', 2, 3.6, 1.4, 'info', 2.4, 99, { follow: ex, yOff: 3.6, scale: 0.64 });
        k.hud('Dù ở trong hay ngoài khu đông dân cư, nhóm này luôn tối đa 40 km/h', 'bot', 'warn', 3.6, 99);
        return {
          cam: [0, 11.4, 25.5, 0, 1.8, -1], zf: 0.98, dur: 14,
          update(t) {
            const mvT = Math.max(0, t - 2.4);
            mp.position.set(((-8 + mvT * 2.3 + 22) % 44) - 22, 0, 4.6);
            ex.position.set(((2 + mvT * 1.8 + 22) % 44) - 22, 0, 1.4);
            k.upd(t);
          }
        };
      }
    }
  },

  /* 07. PHÂN BIỆT BIỂN BÁO TRƯỚC / SAU NGÃ 3, 4 */
  {
    id: 'truoc-sau-nga-3-4',
    no: '07',
    title: 'Biển báo trước & sau ngã 3, ngã 4',
    short: 'Biển đặt trước hay sau ngã tư.',
    accent: '#2563eb',
    catLink: 'cat5',
    modes: [
      { id: 'truoc-r301a', label: 'Đặt TRƯỚC: R.301a (Đi thẳng)' },
      { id: 'truoc-r301f', label: 'Đặt TRƯỚC: R.301f (Thẳng/Trái)' },
      { id: 'sau-r301h', label: 'Đặt SAU: R.301h (Trái/Phải)' }
    ],
    summary: [
      { k: 'Đặt TRƯỚC ngã 3, ngã 4 (R.301a, b, c, f, g)', v: 'Hiệu lực nằm ở PHÍA SAU mặt biển — bắt buộc áp dụng ngay tại ngã 3, ngã 4 phía trước (ví dụ R.301a đặt trước ngã tư → chỉ được đi thẳng qua ngã tư).' },
      { k: 'Đặt SAU ngã 3, ngã 4 (R.301d, e, h — mũi tên gập ngang)', v: 'Hiệu lực nằm ở PHÍA TRƯỚC mặt biển — cấm đi thẳng vào đoạn đường sau biển; tại ngã tư ngay trước biển chỉ được rẽ theo hướng mũi tên (trái / phải).' },
      { k: 'Nhận diện hình vẽ cực nhanh', v: 'Mũi tên thẳng đứng / chéo thẳng = đặt TRƯỚC ngã 3, 4. Mũi tên gập vuông góc ngang ↰ ↱ ⇄ = đặt SAU ngã 3, 4 (riêng R.301d/e có thể gặp ở cả 2 vị trí tùy đề).' }
    ],
    tips: [
      'Đặt TRƯỚC ngã tư → hiệu lực SAU mặt biển (áp dụng ngay tại giao lộ phía trước).',
      'Đặt SAU ngã tư (câu 440, 441, 442 hay hỏi biển 2: R.301h) → hiệu lực TRƯỚC mặt biển (xe chỉ được rẽ trái hoặc rẽ phải trước biển, KHÔNG đi thẳng).'
    ],
    quiz: [432, 440, 441, 442],
    build(g, mode) {
      makeCrossRoad(g, 4.8, 77);
      const k = mkTheoryKit(g);
      const c = car(0x2563eb); g.add(c);
      let keys = [[0, 2.3, 13.5], [3.0, 2.3, 13.5], [10.5, 2.3, -18]];

      if (mode === 'truoc-r301a') {
        const s = plantRealSign(g, 'dirS', 6.6, 8.2, { rotY: 0.4, maxW: 2.3, maxH: 2.3, poleH: 2.3 });
        ring(g, 6.6, 8.2, 1.55, 0x2563eb, 0.06);
        glow(g, 5.4, 4.2, 2.3, 8.2, 0x38bdf8, 0.05);
        flatArrow(g, [[2.3, 10], [2.3, -12]], 0x22c55e);
        k.hud('Biển R.301a đặt TRƯỚC ngã tư → Hiệu lực ở giao lộ phía SAU biển', 'top', 'info', 0.3, 99);
        k.pin('R.301a (Đặt TRƯỚC)', 6.6, (s?.userData.topY || 4.7) + 0.85, 8.2, 'info', 0.9, 99, { scale: 0.64 });
        k.pin('Xe đi thẳng ✔', 2.3, 2.5, 13.5, 'ok', 2.2, 99, { follow: c, yOff: 2.5, scale: 0.64 });
        k.hud('Tại ngã tư phía trước, xe CHỈ ĐƯỢC đi thẳng ✔', 'bot', 'ok', 3.4, 99);
      } else if (mode === 'truoc-r301f') {
        const s = plantRealSign(g, 'dirSL', 6.6, 8.2, { rotY: 0.4, maxW: 2.3, maxH: 2.3, poleH: 2.3 });
        ring(g, 6.6, 8.2, 1.55, 0x2563eb, 0.06);
        glow(g, 5.4, 4.2, 2.3, 8.2, 0x38bdf8, 0.05);
        flatArrow(g, [[2.3, 10], [2.3, -12]], 0x22c55e);
        flatArrow(g, [[2.3, 10], [2.3, 1.2], [-2.0, -2.3], [-12, -2.3]], 0x22c55e);
        flatArrow(g, [[2.3, 7.2], [2.3, 1.5], [0, -0.4], [-2.3, 1.5], [-2.3, 8.8]], 0x38bdf8);
        keys = [[0, 2.3, 13.5], [3.0, 2.3, 13.5], [6.2, 2.3, 1.2], [7.6, -1.8, -2.3], [11.5, -18, -2.3]];
        k.hud('Biển R.301f đặt TRƯỚC ngã tư → Được đi thẳng, rẽ trái và quay đầu', 'top', 'info', 0.3, 99);
        k.pin('R.301f (Đặt TRƯỚC)', 6.6, (s?.userData.topY || 4.7) + 0.85, 8.2, 'info', 0.9, 99, { scale: 0.64 });
        k.pin('Thẳng / Rẽ trái / Quay đầu ✔', 2.3, 2.5, 13.5, 'ok', 2.2, 99, { follow: c, yOff: 2.5, scale: 0.64 });
        k.hud('Đặt TRƯỚC ngã tư nên áp dụng ngay tại ngã tư phía trước (cấm rẽ phải)', 'bot', 'ok', 3.4, 99);
      } else {
        const s = plantRealSign(g, 'dirLR', 6.6, -8.2, { rotY: 0.35, maxW: 2.3, maxH: 2.45, poleH: 2.3 });
        ring(g, 6.6, -8.2, 1.6, 0xf59e0b, 0.06);
        glow(g, 5.4, 4.2, 2.3, -8.2, 0xf59e0b, 0.05);
        flatArrow(g, [[2.3, 10], [2.3, 1.2], [-2.0, -2.3], [-12, -2.3]], 0x22c55e);
        flatArrow(g, [[2.3, 10], [2.3, 3.8], [4.6, 2.3], [12, 2.3]], 0x22c55e);
        flatArrow(g, [[2.3, 3.5], [2.3, -6]], 0xef4444);
        keys = [[0, 2.3, 13.5], [3.0, 2.3, 13.5], [6.0, 2.3, 3.8], [7.4, 4.6, 2.3], [11.2, 18, 2.3]];
        k.hud('Biển R.301h đặt SAU ngã tư → Hiệu lực ở ngã tư phía TRƯỚC biển', 'top', 'warn', 0.3, 99);
        k.pin('R.301h (Đặt SAU ngã tư)', 6.6, (s?.userData.topY || 4.8) + 0.85, -8.2, 'warn', 0.9, 99, { scale: 0.64 });
        k.pin('Cấm đi thẳng ✘', 2.3, 1.8, -3.5, 'no', 2.0, 99, { scale: 0.62 });
        k.pin('Chỉ rẽ Trái / Phải ✔', 2.3, 2.5, 13.5, 'ok', 2.6, 99, { follow: c, yOff: 2.5, scale: 0.64 });
        k.hud('Quan sát vị trí biển nằm SAU ngã tư: Xe chỉ được rẽ Trái/Phải trước biển ✔', 'bot', 'ok', 3.4, 99);
      }
      return {
        cam: [18.8, 21.0, 25.5, 0.4, 1.4, 0], zf: 0.98, dur: 14,
        update(t) {
          follow(c, keys, t, 0, false);
          k.upd(t);
        }
      };
    }
  },

  /* 08. PHÂN BIỆT Ô TÔ VÀ XE CON */
  {
    id: 'oto-va-xe-con',
    no: '08',
    title: 'Phân biệt Ô tô và Xe con',
    short: 'Đường ô tô khác đường xe con.',
    accent: '#06b6d4',
    catLink: 'cat5',
    modes: [
      { id: 'bien-oto', label: 'Đường dành cho Ô TÔ' },
      { id: 'bien-xecon', label: 'Đường dành cho Ô TÔ CON' },
      { id: 'lan-rieng', label: 'Phân làn R.412 (3 làn)' }
    ],
    summary: [
      { k: 'Đường dành cho Ô TÔ (vẽ ĐẦU xe nhìn thẳng)', v: 'Áp dụng cho TẤT CẢ các loại ô tô (ô tô con, ô tô khách, ô tô tải, đầu kéo…). Chỉ cấm mô tô, xe thô sơ.' },
      { k: 'Đường / Làn dành cho Ô TÔ CON (vẽ THÂN xe nhìn ngang)', v: 'CHỈ dành riêng cho ô tô con. Ô tô tải, ô tô khách KHÔNG được đi vào làn này.' },
      { k: 'Phân làn R.412 trên đường nhiều làn', v: 'Mỗi làn treo biển riêng: R.412b (xe con), R.412c (xe tải), R.412a (xe khách), R.412d (mô tô) — xe nào đi đúng làn đó.' }
    ],
    tips: [
      'Mẹo nhìn hình cực nhanh: Thấy ĐẦU xe nhìn thẳng = mọi loại Ô TÔ; thấy THÂN xe nhìn ngang = chỉ Ô TÔ CON.',
      'Ô tô tải & ô tô khách được đi vào biển “Đường dành cho ô tô” (Câu 428, 462), nhưng KHÔNG được đi vào làn riêng “Ô tô con” (Câu 461, 463).'
    ],
    quiz: [428, 447, 461, 462, 463],
    build(g, mode) {
      richRoad(g, 88, { w: 16.4, noDash: true });
      const k = mkTheoryKit(g);
      dashX(g, 2.7, -76, 76, 0xffffff, 5, 2.4);
      dashX(g, -2.7, -76, 76, 0xffffff, 5, 2.4);
      const movers = [];
      const stopX = -4.5;

      if (mode === 'bien-oto') {
        const s = plantRealSign(g, 'carRoad', stopX, -9.8, { maxW: 2.3, maxH: 2.9, poleH: 2.2 });
        mark(g, stopX, 0, 0.3, 16.0, 0x3b82f6, 0.05);
        const v1 = car(0x2563eb), v2 = truck('box', 0x0d9488), v3 = bus(0xd97706), v4 = moto({ col: 0xef4444 });
        [v1, v2, v3].forEach(v => { v.scale.setScalar(0.78); v.rotation.y = PI / 2; g.add(v); });
        v4.rotation.y = PI / 2; g.add(v4);
        const xMoto = alignFrontX(stopX, FRONT_Z.moto, 1, 0.35);
        v4.position.set(xMoto, 0, 6.4);
        ring(g, xMoto, 6.4, 1.35, 0xef4444, 0.05);
        movers.push(
          { o: v1, z: -5.4, x0: -12, sp: 3.4 },
          { o: v2, z: -0.6, x0: -10, sp: 2.9 },
          { o: v3, z: 3.4, x0: -14, sp: 2.7 }
        );
        movers.forEach(m => m.o.position.set(m.x0, 0, m.z));
        k.hud('Biển ĐƯỜNG DÀNH CHO Ô TÔ (hình ĐẦU xe nhìn thẳng)', 'top', 'info', 0.3, 99);
        k.pin('Đường dành cho Ô TÔ', stopX, (s?.userData.topY || 5.2) + 0.85, -9.8, 'info', 0.8, 99, { scale: 0.64 });
        k.pin('Ô tô con ✔', -12, 2.3, -5.4, 'ok', 1.4, 99, { follow: v1, yOff: 2.3, scale: 0.6 });
        k.pin('Ô tô tải ✔', -10, 3.4, -0.6, 'ok', 2.0, 99, { follow: v2, yOff: 3.4, scale: 0.6 });
        k.pin('Ô tô khách ✔', -14, 3.2, 3.4, 'ok', 2.6, 99, { follow: v3, yOff: 3.2, scale: 0.6 });
        k.pin('Mô tô ✘', xMoto, 2.3, 6.4, 'no', 3.2, 99, { scale: 0.6 });
        k.hud('Mọi loại Ô TÔ (con, tải, khách) đều ĐƯỢC đi ✔ · Mô tô bị cấm ✘', 'bot', 'ok', 3.8, 99);
      } else if (mode === 'bien-xecon') {
        const s = plantRealSign(g, 'carOnlyRoad', stopX, -9.8, { maxW: 2.3, maxH: 2.9, poleH: 2.2 });
        mark(g, stopX, 0, 0.3, 16.0, 0xef4444, 0.05);
        const v1 = car(0x2563eb), v2 = truck('box', 0xef4444), v3 = bus(0xd97706);
        v1.scale.setScalar(0.8); v2.scale.setScalar(0.76); v3.scale.setScalar(0.72);
        [v1, v2, v3].forEach(v => { v.rotation.y = PI / 2; g.add(v); });
        movers.push({ o: v1, z: -5.2, x0: -12, sp: 3.6 });
        v1.position.set(-12, 0, -5.2);
        const xTruck = alignFrontX(stopX, FRONT_Z.truck, 0.76, 0.35);
        const xBus = alignFrontX(stopX, FRONT_Z.bus, 0.72, 0.35);
        v2.position.set(xTruck, 0, 0.6); v3.position.set(xBus, 0, 5.2);
        k.hud('Biển ĐƯỜNG / LÀN DÀNH CHO Ô TÔ CON (hình THÂN xe nhìn ngang)', 'top', 'warn', 0.3, 99);
        k.pin('Chỉ dành cho Ô TÔ CON', stopX, (s?.userData.topY || 5.2) + 0.85, -9.8, 'warn', 0.8, 99, { scale: 0.64 });
        k.pin('Ô tô con ✔', -12, 2.4, -5.2, 'ok', 1.4, 99, { follow: v1, yOff: 2.4, scale: 0.62 });
        k.pin('Ô tô tải ✘', xTruck, 3.5, 0.6, 'no', 2.2, 99, { scale: 0.62 });
        k.pin('Ô tô khách ✘', xBus, 3.3, 5.2, 'no', 2.8, 99, { scale: 0.62 });
        k.hud('CHỈ Ô TÔ CON được đi ✔ · Xe tải & xe khách dừng sát vạch (không được vào) ✘', 'bot', 'no', 3.6, 99);
      } else {
        const s1 = plantRealSign(g, 'laneCar', -8.4, -9.8, { maxW: 2.1, maxH: 2.7, poleH: 2.2 });
        const s2 = plantRealSign(g, 'laneTruck', 0, -9.8, { maxW: 2.1, maxH: 2.7, poleH: 2.2 });
        const s3 = plantRealSign(g, 'laneMoto', 8.4, -9.8, { maxW: 2.1, maxH: 2.7, poleH: 2.2 });
        const v1 = car(0x2563eb), v2 = truck('box', 0x0d9488), v3 = moto({ col: 0x10b981 });
        [v1, v2, v3].forEach(v => { v.scale.setScalar(0.8); v.rotation.y = PI / 2; g.add(v); });
        movers.push({ o: v1, z: -5.4, x0: -12, sp: 3.4 }, { o: v2, z: 0, x0: -8, sp: 2.8 }, { o: v3, z: 5.4, x0: -4, sp: 2.6 });
        movers.forEach(m => m.o.position.set(m.x0, 0, m.z));
        k.hud('Biển phân làn R.412: Mỗi loại xe đi đúng làn có biểu tượng của mình', 'top', 'info', 0.3, 99);
        k.pin('R.412b Xe con', -8.4, (s1?.userData.topY || 5.0) + 0.85, -9.8, 'info', 0.8, 99, { scale: 0.62 });
        k.pin('R.412c Xe tải', 0, (s2?.userData.topY || 5.0) + 0.85, -9.8, 'warn', 1.8, 99, { scale: 0.62 });
        k.pin('R.412d Mô tô', 8.4, (s3?.userData.topY || 5.0) + 0.85, -9.8, 'ok', 2.8, 99, { scale: 0.62 });
        k.hud('Xe con làn trong · Xe tải làn giữa · Mô tô làn ngoài ✔', 'bot', 'ok', 3.8, 99);
      }
      return {
        cam: [0, 13.5, 28.0, 0, 1.8, -0.8], zf: 0.98, dur: 15,
        update(t) {
          const mvT = Math.max(0, t - 2.6);
          movers.forEach(m => { m.o.position.set(((m.x0 + mvT * m.sp + 22) % 44) - 22, 0, m.z); });
          k.upd(t);
        }
      };
    }
  },

  /* 09. VẠCH KẺ ĐƯỜNG */
  {
    id: 'vach-ke-duong',
    no: '09',
    title: 'Vạch kẻ đường chuẩn QCVN 41',
    short: 'Vàng, trắng · Nét đứt, nét liền.',
    accent: '#eab308',
    catLink: 'cat5',
    modes: [
      { id: 'vang-trang', label: 'Vàng vs Trắng' },
      { id: 'dut-lien', label: 'Đứt vs Liền (1.4)' },
      { id: 'mat-vong', label: 'Vạch mắt võng' }
    ],
    summary: [
      { k: 'Vạch màu VÀNG (phân chia 2 chiều ngược nhau)', v: 'Nét đứt (1.1): được lấn làn, vượt khi an toàn. Nét liền đơn (1.2) / liền đôi (1.3): CẤM đè vạch, cấm lấn làn.' },
      { k: 'Vạch màu TRẮNG (phân chia các làn CÙNG chiều)', v: 'Nét đứt (2.1): được chuyển làn. Nét liền (2.2): CẤM chuyển làn, cấm đè vạch.' },
      { k: 'Vạch đôi 1 nét liền + 1 nét đứt (1.4)', v: 'Xe ở phía nét ĐỨT được phép cắt qua vượt; xe ở phía nét LIỀN CẤM cắt qua.' },
      { k: 'Vạch mắt võng (vàng đan chéo)', v: 'Báo hiệu người lái KHÔNG được dừng xe trong phạm vi phần mặt đường có bố trí vạch để tránh ùn tắc giao lộ.' }
    ],
    tips: [
      'Nhớ nhanh 4 chữ: “Vàng ngược – Trắng cùng · Đứt đè – Liền cấm”.',
      'Vạch đôi 1 liền 1 đứt: nhìn sát bên bánh xe của mình là nét gì thì làm đúng theo nét đó!'
    ],
    quiz: [478, 480, 482, 485],
    build(g, mode) {
      richRoad(g, 99, { w: 14.8, noDash: true });
      const k = mkTheoryKit(g);

      if (mode === 'vang-trang') {
        mark(g, 0, 0.22, 150, 0.16, 0xf2c94c, 0.05);
        mark(g, 0, -0.22, 150, 0.16, 0xf2c94c, 0.05);
        dashX(g, 3.7, -72, 72, 0xffffff, 5, 2.5);
        dashX(g, -3.7, -72, 72, 0xffffff, 5, 2.5);
        const c1 = car(0x2563eb), c2 = car(0x10b981), c3 = car(0xef4444);
        c1.rotation.y = PI / 2; c2.rotation.y = PI / 2; c3.rotation.y = -PI / 2;
        c1.position.set(-10, 0, 5.4); c2.position.set(-2, 0, 2.0); c3.position.set(10, 0, -3.7);
        g.add(c1, c2, c3);
        k.hud('Quy tắc màu vạch: VÀNG ngược chiều · TRẮNG cùng chiều', 'top', 'warn', 0.3, 99);
        k.pin('Vạch VÀNG (ngược chiều)', 0, 1.4, 0, 'warn', 1.0, 99, { scale: 0.66 });
        k.pin('Vạch TRẮNG (cùng chiều)', 5, 1.4, 3.7, 'info', 2.4, 99, { scale: 0.66 });
        k.hud('Khẩu quyết 4 từ: Vàng ngược – Trắng cùng · Đứt đè – Liền cấm', 'bot', 'ok', 3.8, 99);
        return {
          cam: [0, 13.5, 26.0, 0, 1.4, 0], zf: 0.98, dur: 14,
          update(t) {
            const mvT = Math.max(0, t - 2.4);
            c1.position.set(((-10 + mvT * 3.0 + 22) % 44) - 22, 0, 5.4);
            c2.position.set(((-2 + mvT * 3.6 + 22) % 44) - 22, 0, 2.0);
            c3.position.set(22 - ((mvT * 3.2 + 12) % 44), 0, -3.7);
            k.upd(t);
          }
        };
      } else if (mode === 'dut-lien') {
        mark(g, 0, -0.22, 150, 0.16, 0xf2c94c, 0.05);
        dashX(g, 0.22, -72, 72, 0xf2c94c, 4.8, 2.4);
        const slow = truck('box', 0x64748b), okC = car(0x16a34a), badC = car(0xef4444);
        slow.rotation.y = PI / 2; okC.rotation.y = PI / 2; badC.rotation.y = -PI / 2;
        slow.position.set(-4, 0, 3.8); okC.position.set(-14, 0, 3.8); badC.position.set(12, 0, -4.4);
        g.add(slow, okC, badC);
        k.hud('Vạch 1.4 (1 nét liền + 1 nét đứt): Nhìn nét sát bên bánh xe mình', 'top', 'info', 0.3, 99);
        k.pin('Phía NÉT ĐỨT → Được vượt ✔', -14, 2.5, 3.8, 'ok', 1.2, 99, { follow: okC, yOff: 2.5, scale: 0.64 });
        k.pin('Phía NÉT LIỀN → Cấm đè ✘', 12, 2.5, -4.4, 'no', 2.4, 99, { follow: badC, yOff: 2.5, scale: 0.64 });
        k.hud('Xe xanh nằm phía nét ĐỨT được cắt qua vượt · Xe đỏ phía nét LIỀN cấm đè vạch', 'bot', 'ok', 3.6, 99);
        return {
          cam: [0, 14.0, 26.8, 0, 1.4, 0], zf: 0.98, dur: 15,
          update(t) {
            const mvT = Math.max(0, t - 2.6);
            const u = clamp(mvT / 10.5, 0, 1);
            slow.position.set(lerp(-4, 12, u), 0, 3.8);
            follow(okC, [[0, -14, 3.8], [2.6, -14, 3.8], [4.8, -8, 3.8], [6.6, -2, -1.8], [9.4, 8, -1.8], [11.2, 14, 3.8], [13.5, 20, 3.8]], t, 0, false);
            badC.position.set(lerp(12, -16, u), 0, -4.4);
            k.upd(t);
          }
        };
      } else {
        const bx = 0, bz = 0, bw = 12, bd = 12;
        mark(g, bx, bz - bd / 2, bw, 0.28, 0xfacc15, 0.055);
        mark(g, bx, bz + bd / 2, bw, 0.28, 0xfacc15, 0.055);
        mark(g, bx - bw / 2, bz, 0.28, bd, 0xfacc15, 0.055);
        mark(g, bx + bw / 2, bz, 0.28, bd, 0xfacc15, 0.055);
        for (let d = -8; d <= 8; d += 2.2) {
          const L = 12 - Math.abs(d) * 0.72;
          const m1 = box(g, L, 0.03, 0.22, 0xfacc15, d * 0.45, 0.056, -d * 0.45, bas(0xfacc15)); m1.rotation.y = PI / 4;
          const m2 = box(g, L, 0.03, 0.22, 0xfacc15, d * 0.45, 0.056, d * 0.45, bas(0xfacc15)); m2.rotation.y = -PI / 4;
        }
        const bad = car(0xef4444), okC = car(0x22c55e);
        bad.rotation.y = PI / 2; bad.position.set(0, 0, 3.0);
        okC.rotation.y = PI / 2; okC.position.set(-14, 0, -3.2);
        g.add(bad, okC);
        ring(g, 0, 3.0, 2.3, 0xef4444, 0.065);
        k.hud('VẠCH MẮT VÕNG: Cấm dừng xe trong phạm vi khung vàng đan chéo', 'top', 'warn', 0.3, 99);
        k.pin('Dừng trên mắt võng ✘', 0, 2.5, 3.0, 'no', 1.2, 99, { scale: 0.64 });
        k.pin('Đi thẳng qua không dừng ✔', -14, 2.5, -3.2, 'ok', 2.4, 99, { follow: okC, yOff: 2.5, scale: 0.64 });
        k.hud('Xe xanh đi thẳng qua không dừng đỗ trong vùng vạch mắt võng ✔', 'bot', 'ok', 3.6, 99);
        return {
          cam: [0, 15.0, 25.5, 0, 1.2, 0], zf: 0.98, dur: 14,
          update(t) {
            const mvT = Math.max(0, t - 2.4);
            okC.position.set(((-14 + mvT * 3.4 + 20) % 40) - 20, 0, -3.2);
            k.upd(t);
          }
        };
      }
    }
  },

  /* 10. CẤM XE 3 BÁNH */
  {
    id: 'cam-xe-3-banh',
    no: '10',
    title: 'Quy tắc Cấm xe 3 bánh & xích lô',
    short: 'Biển nào cấm xe ba bánh.',
    accent: '#ec4899',
    catLink: 'cat5',
    modes: [
      { id: 'cam-moto-oto', label: 'P.104 & P.103a (Cấm 3 bánh)' },
      { id: 'cam-tai', label: 'P.106a (3 bánh ĐƯỢC đi)' },
      { id: 'lam-xichlo', label: 'Xe lam · Xích lô máy · Xích lô' }
    ],
    summary: [
      { k: 'Biển P.104 (Cấm mô tô) & P.103a (Cấm ô tô)', v: 'CẢ HAI biển này đều CẤM xe mô tô 3 bánh (xe ba gác máy / chở hàng) đi vào.' },
      { k: 'Biển P.106a (Cấm ô tô tải)', v: 'KHÔNG cấm xe mô tô 3 bánh — vì mô tô 3 bánh không phải là ô tô tải (Câu 304).' },
      { k: 'Nhóm biển riêng xe lam & xích lô (Câu 333)', v: 'Cấm xe lam, Cấm xích lô máy, Cấm xích lô đạp là 3 biển riêng biệt — nhìn đúng hình trên biển để phân biệt.' }
    ],
    tips: [
      'Gặp câu hỏi “Biển nào cấm xe mô tô 3 bánh đi qua?” (Câu 304): chọn cả biển Cấm mô tô (P.104) VÀ biển Cấm ô tô (P.103a), LOẠI biển Cấm ô tô tải!',
      'Phân biệt xích lô máy vs xích lô đạp: có thùng ghế trước + động cơ/tay lái mô tô = xích lô máy; bàn đạp = xích lô thô sơ.'
    ],
    quiz: [304, 333, 344, 345],
    build(g, mode) {
      richRoad(g, 101, { w: 14.8 });
      const k = mkTheoryKit(g);

      if (mode === 'cam-moto-oto') {
        const stopX = -0.5;
        const s1 = plantRealSign(g, 'noMoto', -3.6, -8.8, { maxW: 2.35, maxH: 2.35, poleH: 2.3 });
        const s2 = plantRealSign(g, 'noCar', 2.4, -8.8, { maxW: 2.35, maxH: 2.35, poleH: 2.3 });
        mark(g, stopX, 0, 0.34, 14.4, 0xef4444, 0.055);
        const m3 = moto3(); m3.rotation.y = PI / 2;
        const xStart = alignFrontX(-11.5, FRONT_Z.moto3, 1, 0);
        const xStop = alignFrontX(stopX, FRONT_Z.moto3, 1, 0.35);
        m3.position.set(xStart, 0, 3.2);
        g.add(m3);
        k.hud('Xe mô tô 3 bánh bị CẤM bởi cả P.104 (Cấm mô tô) & P.103a (Cấm ô tô)', 'top', 'no', 0.3, 99);
        k.pin('P.104 Cấm mô tô', -3.6, (s1?.userData.topY || 4.7) + 0.85, -8.8, 'no', 0.8, 99, { scale: 0.62 });
        k.pin('P.103a Cấm ô tô', 2.4, (s2?.userData.topY || 4.7) + 0.85, -8.8, 'no', 1.6, 99, { scale: 0.62 });
        k.pin('Mô tô 3 bánh ✘', xStart, 2.6, 3.2, 'no', 2.2, 99, { follow: m3, yOff: 2.6, scale: 0.64 });
        k.hud('Xe mô tô 3 bánh dừng sát vạch đỏ — KHÔNG được đi vào ✘', 'bot', 'no', 3.6, 99);
        return {
          cam: [0, 11.8, 26.2, 0, 2.0, -1], zf: 0.98, dur: 14,
          update(t) {
            const u = ss(clamp((t - 2.6) / 5.2, 0, 1));
            m3.position.set(lerp(xStart, xStop, u), 0, 3.2);
            k.upd(t);
          }
        };
      } else if (mode === 'cam-tai') {
        const stopX = -0.5;
        const s1 = plantRealSign(g, 'noTruck', stopX, -8.8, { maxW: 2.45, maxH: 2.45, poleH: 2.3 });
        mark(g, stopX, 0, 0.34, 14.4, 0xf59e0b, 0.055);
        const m3 = moto3(), tr = truck('box', 0xef4444);
        tr.scale.setScalar(0.8);
        m3.rotation.y = PI / 2; tr.rotation.y = PI / 2;
        const mStart = alignFrontX(-11.5, FRONT_Z.moto3, 1, 0);
        const tStart = alignFrontX(-11.5, FRONT_Z.truck, 0.8, 0);
        const tStop = alignFrontX(stopX, FRONT_Z.truck, 0.8, 0.35);
        m3.position.set(mStart, 0, 4.0); tr.position.set(tStart, 0, -2.8);
        g.add(m3, tr);
        k.hud('Biển P.106a (Cấm ô tô tải): KHÔNG cấm xe mô tô 3 bánh', 'top', 'warn', 0.3, 99);
        k.pin('P.106a Cấm xe tải', stopX, (s1?.userData.topY || 4.8) + 0.85, -8.8, 'warn', 0.8, 99, { scale: 0.64 });
        k.pin('Mô tô 3 bánh ✔', mStart, 2.6, 4.0, 'ok', 1.6, 99, { follow: m3, yOff: 2.6, scale: 0.64 });
        k.pin('Ô tô tải ✘', tStart, 3.6, -2.8, 'no', 2.2, 99, { follow: tr, yOff: 3.6, scale: 0.64 });
        k.hud('Ô tô tải dừng sát vạch ✘ · Mô tô 3 bánh vẫn ĐƯỢC đi qua ✔ (Câu 304)', 'bot', 'ok', 3.6, 99);
        return {
          cam: [0, 12.0, 26.5, 0, 2.0, -1], zf: 0.98, dur: 14,
          update(t) {
            const u = ss(clamp((t - 2.6) / 5.6, 0, 1));
            m3.position.set(lerp(mStart, 14.5, u), 0, 4.0);
            tr.position.set(lerp(tStart, tStop, u), 0, -2.8);
            k.upd(t);
          }
        };
      } else {
        const s1 = plantRealSign(g, 'noLam', -8.0, -8.6, { maxW: 2.3, maxH: 2.3, poleH: 2.2 });
        const s2 = plantRealSign(g, 'noXichLoMay', 0, -8.6, { maxW: 2.3, maxH: 2.3, poleH: 2.2 });
        const s3 = plantRealSign(g, 'noXichLo', 8.0, -8.6, { maxW: 2.3, maxH: 2.3, poleH: 2.2 });
        const vLam = xelam(), vXlm = xeloimay(), vXl = xichlo();
        [vLam, vXlm, vXl].forEach(v => { v.rotation.y = PI / 2; g.add(v); });
        vLam.position.set(-8.0, 0, 3.2);
        vXlm.position.set(0.0, 0, 3.2);
        vXl.position.set(8.0, 0, 3.2);
        k.hud('3 biển cấm riêng biệt: Xe lam · Xích lô máy · Xích lô đạp (Câu 333)', 'top', 'info', 0.3, 99);
        k.pin('1. Cấm xe lam', -8.0, (s1?.userData.topY || 4.6) + 0.85, -8.6, 'no', 0.8, 99, { scale: 0.62 });
        k.pin('2. Cấm xích lô máy', 0, (s2?.userData.topY || 4.6) + 0.85, -8.6, 'warn', 1.8, 99, { scale: 0.62 });
        k.pin('3. Cấm xích lô đạp', 8.0, (s3?.userData.topY || 4.6) + 0.85, -8.6, 'info', 2.8, 99, { scale: 0.62 });
        k.pin('Xe lam', -8.0, 2.75, 3.2, 'no', 1.1, 99, { follow: vLam, yOff: 2.75, scale: 0.60 });
        k.pin('Xích lô máy', 0.0, 2.55, 3.2, 'warn', 2.1, 99, { follow: vXlm, yOff: 2.55, scale: 0.60 });
        k.pin('Xích lô đạp', 8.0, 2.55, 3.2, 'info', 3.1, 99, { follow: vXl, yOff: 2.55, scale: 0.60 });
        k.hud('Nhìn đúng hình phương tiện vẽ trên mặt biển để chọn đáp án chính xác', 'bot', 'ok', 4.2, 99);
        return {
          cam: [0, 11.6, 27.2, 0, 2.1, -1.4], zf: 0.98, dur: 14,
          update(t) {
            const mvT = Math.max(0, t - 2.4);
            vLam.position.x = -8.0 + Math.sin(mvT * 0.85) * 1.1;
            vXlm.position.x = 0.0 + Math.sin(mvT * 0.85 + 1.0) * 1.1;
            vXl.position.x = 8.0 + Math.sin(mvT * 0.85 + 2.0) * 1.1;
            k.upd(t);
          }
        };
      }
    }
  },

  /* 11. QUY TẮC NHƯỜNG Ở VÒNG XOAY */
  {
    id: 'vong-xoay',
    no: '11',
    title: 'Quy tắc nhường đường ở Vòng xoay',
    short: 'Có biển nhường trái, không biển nhường phải.',
    accent: '#14b8a6',
    catLink: 'cat6',
    modes: [
      { id: 'co-bien', label: 'CÓ biển R.303 (Nhường TRÁI)' },
      { id: 'khong-bien', label: 'KHÔNG biển (Nhường PHẢI)' }
    ],
    summary: [
      { k: 'Trường hợp 1 — CÓ biển báo đi theo vòng xuyến (R.303)', v: 'Phải nhường đường cho xe đi đến từ bên TRÁI (xe đang lưu thông trong vòng xoay được ưu tiên đi trước).' },
      { k: 'Trường hợp 2 — KHÔNG có biển báo vòng xuyến', v: 'Áp dụng quy tắc giao nhau đồng cấp thông thường: phải nhường đường cho xe đi đến từ bên PHẢI.' }
    ],
    tips: [
      'Khẩu quyết bất hủ: “Có vòng nhường TRÁI – Không vòng nhường PHẢI”.',
      'Khi vào vòng xoay có biển R.303: đi ngược chiều kim đồng hồ quanh đảo trung tâm và nhường xe đang chạy từ tay trái tới.'
    ],
    quiz: [491, 504, 511],
    build(g, mode) {
      const k = mkTheoryKit(g);
      ground(g);
      const RO = 10.5, RI = 4.6;
      asphalt(g, 0, 0, 130, 7.6);
      asphalt(g, 0, 0, 7.6, 130);
      const disk = new THREE.Mesh(new THREE.CylinderGeometry(RO, RO, 0.06, 52), M(0x3f434a, 0.95));
      disk.position.y = 0.03; g.add(disk);
      const isl = new THREE.Mesh(new THREE.CylinderGeometry(RI, RI, 0.32, 40), M(0x52a346));
      isl.position.y = 0.16; g.add(isl);
      sph(g, 1.4, 0x2f8a3a, 0, 1.0, 0).scale.set(1.3, 0.72, 1.3);
      const curb = new THREE.Mesh(new THREE.RingGeometry(RI, RI + 0.36, 40), M(0xcbd5e1, 0.85, 0, { side: THREE.DoubleSide }));
      curb.rotation.x = -PI / 2; curb.position.y = 0.34; g.add(curb);
      junctionDecor(g, RO + 4.8, 111, ['SW', 'NW', 'NE', 'SE']);

      const cMe = car(0x2563eb), cLeft = truck('box', 0x16a34a), cRight = car(0xf59e0b);
      cLeft.scale.setScalar(0.8);
      g.add(cMe, cLeft, cRight);

      if (mode === 'co-bien') {
        [[5.4, 12.2], [-5.4, -12.2], [12.2, -5.4], [-12.2, 5.4]].forEach(([x, z], idx) => {
          const s = plantRealSign(g, 'round', x, z, { rotY: Math.atan2(16 - x, 20 - z), maxW: 2.1, maxH: 2.1, poleH: 2.2 });
          if (idx === 0) k.pin('Biển R.303', x, (s?.userData.topY || 4.4) + 0.8, z, 'info', 0.8, 99, { scale: 0.62 });
        });
        k.hud('CÓ biển R.303 (Vòng xuyến) → Nhường xe đi đến từ bên TRÁI', 'top', 'ok', 0.3, 99);
        k.pin('1. Xe tải (bên TRÁI) ✔', -5.4, 3.6, 5.4, 'ok', 1.2, 99, { follow: cLeft, yOff: 3.6, scale: 0.64 });
        k.pin('2. Xe bạn (chờ nhường)', 2.0, 2.5, 13.8, 'warn', 2.0, 99, { follow: cMe, yOff: 2.5, scale: 0.64 });
        k.hud('Quan sát tổng quan vòng xoay có biển R.303 trước khi xe chạy…', 'bot', 'dark', 0.4, 3.0);
        k.hud('Xe tải đang trong vòng (từ bên TRÁI) đi trước ✔ · Xe bạn nhường rồi nhập vòng', 'bot', 'ok', 3.1, 99);
        return {
          cam: [17, 22.5, 27, 0, 1.0, 0], zf: 0.98, dur: 15,
          update(t) {
            const mvT = Math.max(0, t - 2.8);
            const ang = (PI * 0.78) - (mvT * 0.38);
            cLeft.position.set(Math.cos(ang) * 7.6, 0, Math.sin(ang) * 7.6);
            cLeft.rotation.y = Math.atan2(-Math.sin(ang), Math.cos(ang)) + PI;
            const u = ss(clamp((t - 7.0) / 4.2, 0, 1));
            cMe.position.set(2.0, 0, lerp(13.8, 9.6, u)); cMe.rotation.y = PI;
            cRight.position.set(13.8, 0, -2.0); cRight.rotation.y = -PI / 2;
            k.upd(t);
          }
        };
      } else {
        k.hud('KHÔNG có biển R.303 → Nhường xe đi đến từ bên PHẢI', 'top', 'warn', 0.3, 99);
        k.pin('1. Xe vàng (bên PHẢI) ✔', 13.8, 2.5, -2.0, 'ok', 1.2, 99, { follow: cRight, yOff: 2.5, scale: 0.64 });
        k.pin('2. Xe bạn (dừng nhường)', 2.0, 2.5, 13.8, 'no', 2.0, 99, { follow: cMe, yOff: 2.5, scale: 0.64 });
        k.hud('Quan sát tổng quan: Không có biển báo vòng xuyến — áp dụng nhường bên PHẢI!', 'bot', 'dark', 0.4, 3.0);
        k.hud('Xe vàng từ bên PHẢI đi trước ✔ · Xe bạn dừng nhường rồi mới đi', 'bot', 'warn', 3.1, 99);
        return {
          cam: [17, 22.5, 27, 0, 1.0, 0], zf: 0.98, dur: 15,
          update(t) {
            const u1 = ss(clamp((t - 2.8) / 5.2, 0, 1));
            cRight.position.set(lerp(13.8, -14, u1), 0, -7.6); cRight.rotation.y = -PI / 2;
            const u2 = ss(clamp((t - 8.2) / 4.2, 0, 1));
            cMe.position.set(2.0, 0, lerp(13.8, 9.0, u2)); cMe.rotation.y = PI;
            cLeft.position.set(-14.5, 0, 2.0); cLeft.rotation.y = PI / 2;
            k.upd(t);
          }
        };
      }
    }
  }
];
