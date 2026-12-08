import * as K from './kit.js';
import { kit, env } from './sc_a.js';
import { road, road2, driver, xmark, policeCar, flash, ambulance, railCross, train, beam } from './sc_x.js';
import { applyBackdrop } from './themes.js';
import { carPaint, autoGlass, darkTrimMat, matteMetal, lampGlowMat, addContactShadow, addLicensePlate, corrugatedMat } from './pbr.js';
const { THREE, PI, lerp, seg, ss, clamp, M, box, rbox, cyl, sph, car, truck, bus, moto, bike, person, police, walk, follow, tree, building, sign, asphalt, mark, dashX, solidX, curb, median, barrierRail, cone, board, bas, blink, tex, ring } = K;
export const S = {};
const R = (o, a, b, x0, x1, z, t) => follow(o, [[a, x0, z], [b, x1, z]], t, 0, false);
const lines = (k, arr) => arr.forEach(a => k.T(...a));
const C = c => () => car(c), TK = (kd, c = 0xd9622b) => () => truck(kd, c), BS = (c) => () => bus(c), MO = (o = {}) => () => moto(o);

/* Giữ hàm seq tương thích ngược với bối cảnh tự đổi theo số câu */
export const seq = (items, fin, o = {}) => g => {
  if (o.hw) hw(g); else { env(g, { theme: o.theme }); dashX(g, 0, -60, 60, 0xffffff, 5, 2.6); }
  const k = kit(g); const W = o.w || 3.2; const objs = items.map(it => { const v = it.v(); g.add(v); return v; });
  items.forEach((it, i) => {
    k.T(it.t, 0, 6.4, 3.6, it.k || 'info', 12, i * W + 0.2, (i === items.length - 1 && fin) ? i * W + W + 0.3 : i * W + W);
    if (it.b) k.T(it.b, 0, 9.4, 0, 'info', 9, i * W + 0.2, i * W + W);
  });
  const T0 = items.length * W; if (fin) k.T(fin, 0, 10, 0, 'ok', 13, T0 + 0.4, T0 + 2.4);
  return {
    cam: o.cam || [-6, 10, 22, 0, 1, 3], zf: 0.7, dur: T0 + 2.4,
    update(t) {
      objs.forEach((v, i) => {
        const last = i === objs.length - 1;
        v.visible = t >= i * W && (last || t < i * W + W);
        R(v, i * W, i * W + W, -14, last ? 2 : 14, items[i].z || 3.6, t);
        if (items[i].fl) flash(v, t);
      });
      k.upd(t);
    }
  };
};

const hw = g => {
  env(g, { z0: -11, z1: 11, theme: 1 });
  median(g, -60, 60, 0, 1.4);
  solidX(g, 1.0, -60, 60, 0xf2d03a, 0.12); solidX(g, -1.0, -60, 60, 0xf2d03a, 0.12);
  dashX(g, 4.2, -60, 60, 0xffffff, 5, 2.6); dashX(g, -4.2, -60, 60, 0xffffff, 5, 2.6);
  solidX(g, 7.4, -60, 60, 0xf2d03a, 0.14); solidX(g, -7.4, -60, 60, 0xffffff, 0.14);
  box(g, 120, 0.04, 3.0, 0x4b515c, 0, 0.025, 9.1);
  barrierRail(g, -60, 60, 10.9); barrierRail(g, -60, 60, -10.9);
};
const RC = g => { road(g, { clearBands: [[-6, 6]] }); const rc = railCross(g, 0); const tr = train(g); tr.position.set(0, 0, -80); return { rc, tr }; };

/* --- Phương tiện chuyên biệt cho hạng GPLX & vận tải --- */
export function van16(col = 0x2a9d6f) {
  const v = new THREE.Group();
  const paint = carPaint(col);
  const gls = autoGlass(0x16263b, 0.86);
  const trim = darkTrimMat();
  addContactShadow(v, 2.42, 5.85, 0, 0, 0.86);
  rbox(v, 2.02, 1.88, 5.4, col, 0, 1.24, 0, 0.16, paint);
  box(v, 1.86, 0.68, 0.08, 0x16263b, 0, 1.62, 2.68, gls);
  [-1.02, 1.02].forEach(x => {
    box(v, 0.04, 0.62, 4.15, 0x16263b, x, 1.60, -0.28, gls);
    for (let z = -1.6; z <= 1.2; z += 1.35) box(v, 0.05, 0.64, 0.08, 0x1e2228, x, 1.60, z, trim);
  });
  box(v, 1.12, 0.28, 0.06, 0x1e2228, 0, 0.84, 2.71, trim);
  [-0.72, 0.72].forEach(x => box(v, 0.34, 0.16, 0.08, 0xfff8cc, x, 0.84, 2.72, lampGlowMat(0xfff8cc, 1.45)));
  [-0.78, 0.78].forEach(x => box(v, 0.24, 0.36, 0.08, 0xdc2626, x, 0.92, -2.72, lampGlowMat(0xdc2626, 0.95)));
  addLicensePlate(v, '29B-168.88', 0, 0.56, 2.73, 0, 0.48, 0.13, '#facc15', '#0f172a');
  [[-0.96, 1.65], [0.96, 1.65], [-0.96, -1.65], [0.96, -1.65]].forEach(([x, z]) => K.wheel(v, x, 0.38, z, 0.38, 0.25));
  return v;
}
export function carTrailer(col = 0x2563eb) {
  const g = new THREE.Group();
  const c = car(col); c.position.z = 1.8; g.add(c);
  addContactShadow(g, 2.05, 2.95, 0, -2.4, 0.78);
  box(g, 0.12, 0.10, 1.35, 0x334155, 0, 0.45, -0.75, matteMetal(0x334155));
  rbox(g, 1.74, 0.82, 2.52, 0x475569, 0, 0.84, -2.4, 0.05, corrugatedMat(0x475569, 3, 1));
  rbox(g, 1.66, 0.54, 2.40, 0xd97706, 0, 1.36, -2.4, 0.06, carPaint(0xd97706));
  [-0.88, 0.88].forEach(x => K.wheel(g, x, 0.34, -2.4, 0.34, 0.22));
  return g;
}
export function busTrailer(col = 0x7c3aed) {
  const g = new THREE.Group();
  const b = bus(col); b.position.z = 2.2; g.add(b);
  addContactShadow(g, 2.65, 3.65, 0, -5.2, 0.82);
  box(g, 0.18, 0.12, 1.55, 0x334155, 0, 0.52, -3.1, matteMetal(0x334155));
  rbox(g, 2.28, 1.98, 3.25, col, 0, 1.40, -5.2, 0.12, carPaint(col));
  [-1.16, 1.16].forEach(x => box(g, 0.04, 0.56, 2.45, 0x16263b, x, 1.78, -5.2, autoGlass(0x16263b, 0.84)));
  [-1.08, 1.08].forEach(x => K.wheel(g, x, 0.44, -5.2, 0.44, 0.30));
  return g;
}
export function mixerTruck() {
  const t = truck('flat', 0xf59e0b);
  const drumMat = carPaint(0xe2e8f0, { roughness: 0.32, metalness: 0.35 });
  const drm = cyl(t, 0.94, 1.16, 3.65, 0xe2e8f0, 0, 2.08, -0.9, PI / 2 - 0.18, 0, drumMat, 20);
  cyl(t, 0.64, 0.94, 0.72, 0x2563eb, 0, 2.40, -2.75, PI / 2 - 0.18, 0, carPaint(0x2563eb), 20);
  t.userData.drum = drm; return t;
}
export function miniCargo4() {
  const g = new THREE.Group();
  addContactShadow(g, 1.88, 3.95, 0, 0.0, 0.82);
  rbox(g, 1.48, 1.35, 1.32, 0x0ea5e9, 0, 1.04, 1.05, 0.10, carPaint(0x0ea5e9));
  box(g, 1.34, 0.50, 0.06, 0x16263b, 0, 1.28, 1.72, autoGlass(0x16263b, 0.84));
  rbox(g, 1.54, 0.46, 2.12, 0x475569, 0, 0.72, -0.68, 0.04, corrugatedMat(0x475569, 3, 1));
  rbox(g, 1.38, 0.62, 1.82, 0xb45309, 0, 1.16, -0.68, 0.05, carPaint(0xb45309));
  [[-0.74, 1.1], [0.74, 1.1], [-0.74, -1.1], [0.74, -1.1]].forEach(([x, z]) => K.wheel(g, x, 0.30, z, 0.30, 0.22));
  return g;
}

/* --- Sân sát hạch GPLX & Độ tuổi (Câu 118–135) --- */
function examCourtStage(spec) {
  return g => {
    K.ground(g, 0x5c8a47);
    applyBackdrop(g, spec.theme ?? 7, { zFar: 18, noRail: true });
    asphalt(g, 0, 1, 56, 22);
    curb(g, 0, -10.2, 56, 1.0); curb(g, 0, 12.2, 56, 1.0);
    /* Nhà điều hành sát hạch phía sau */
    rbox(g, 16, 4.4, 5.6, 0xf1f5f9, -12, 2.2, -14.2, 0.08);
    box(g, 16.6, 0.4, 6.2, 0x1d4ed8, -12, 4.5, -14.2);
    [-16.5, -12, -7.5].forEach(x => box(g, 3.2, 1.6, 0.08, 0x93c5fd, x, 2.3, -11.36));
    board(g, 'SÁT HẠCH LÁI XE', -12, 5.5, -11.4, 8.2, 1.25, '#1e3a8a', '#ffffff');
    /* Ô chuồng ghép xe & hàng cọc tiêu sân thi */
    [[-16, -5.5], [-9, -5.5], [-2, -5.5]].forEach(([bx, bz]) => {
      mark(g, bx, bz, 4.8, 0.16, 0xfacc15);
      mark(g, bx - 2.4, bz + 2.1, 0.16, 4.2, 0xffffff);
      mark(g, bx + 2.4, bz + 2.1, 0.16, 4.2, 0xffffff);
    });
    [6, 10, 14, 18].forEach((x, i) => cone(g, x, -4.5 + (i % 2) * 1.4));
    dashX(g, 3.6, -26, 26, 0xffffff, 4, 2.2);
    /* Thí sinh & sát hạch viên */
    const exm = person(0x1e3a8a, { cap: 0x1e3a8a }); exm.position.set(4, 0, -8.2); g.add(exm);
    const cand = person(0xf97316); cand.position.set(5.6, 0, -8.2); cand.rotation.y = -0.4; g.add(cand);
    if (spec.cls) board(g, spec.cls, 11, 3.5, -11.0, 4.2, 1.35, '#0f172a', '#38bdf8');

    const k = kit(g);
    const entries = spec.vehs.map((it, idx) => {
      const o = it.v();
      if (it.park) {
        o.position.set(it.x ?? (-14 + idx * 9), 0, it.z ?? -3.2);
        o.rotation.y = it.ry ?? 0.35;
      }
      g.add(o);
      if (it.xMark) {
        const xm = xmark(g, it.x ?? 8, it.z ?? 6.8, 4.4);
        it._xm = xm;
      }
      return { o, it };
    });
    (spec.notes || []).forEach(([txt, kind, a, b, y]) => k.T(txt, 0, y || 7.2, 2.0, kind || 'ok', 13, a, b));
    if (spec.fin) k.T(spec.fin, 0, 9.8, 0, 'ok', 12, spec.finAt ?? 7.5, spec.dur ?? 12);
    const dur = spec.dur || 12;
    return {
      cam: spec.cam || [-6, 11.5, 23, 0, 1.2, 1], zf: 0.76, dur,
      update(t) {
        entries.forEach(({ o, it }, idx) => {
          if (!it.park) {
            const z = it.z ?? (idx === 0 ? 2.4 : 7.2);
            const x0 = it.x0 ?? (-20 - idx * 8), x1 = it.x1 ?? (18 - idx * 4);
            follow(o, [[0, x0, z], [dur * 0.65, lerp(x0, x1, 0.72), z], [dur, x1, z]], t, 0, false);
          }
          if (it._xm) {
            it._xm.visible = !!window.__REV && t > 2.2;
            it._xm.position.set(o.position.x, 4.4, o.position.z);
          }
        });
        exm.userData.armR.rotation.z = -0.5 + Math.sin(t * 2.5) * 0.2;
        k.upd(t);
      }
    };
  };
}

/* --- Tuyến đường tốc độ tối đa trong / ngoài khu đông dân cư (Câu 144–157) --- */
function townGateSign(g, x, z, urban) {
  const p = new THREE.Group(); p.position.set(x, 0, z); p.rotation.y = -PI / 2;
  cyl(p, 0.06, 0.07, 3.2, 0xd1d5db, 0, 1.6, 0);
  const mp = tex(256, 170, (c, W, H) => {
    c.fillStyle = '#1d4ed8'; c.fillRect(0, 0, W, H);
    c.strokeStyle = '#ffffff'; c.lineWidth = 8; c.strokeRect(6, 6, W - 12, H - 12);
    c.fillStyle = '#ffffff';
    /* Hình bóng đô thị chuẩn biển R.420 / R.421 */
    [[28, 70, 34, 78], [68, 44, 40, 104], [114, 60, 36, 88], [156, 36, 44, 112], [204, 76, 28, 72]].forEach(([bx, by, bw, bh]) => c.fillRect(bx, by, bw, bh));
    if (!urban) {
      c.strokeStyle = '#ef4444'; c.lineWidth = 18;
      c.beginPath(); c.moveTo(22, H - 18); c.lineTo(W - 22, 18); c.stroke();
    }
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.15), new THREE.MeshBasicMaterial({ map: mp, side: THREE.DoubleSide }));
  m.position.set(0, 3.25, 0.06); p.add(m); g.add(p);
}

export function speedZoneStage(spec) {
  return g => {
    const { urban, dual } = spec;
    const zLim = dual ? 9.6 : 7.2;
    env(g, {
      z0: -zLim, z1: zLim,
      sidewalk: urban,
      theme: urban ? (dual ? 4 : 0) : (dual ? 1 : 9)
    });
    if (dual) {
      median(g, -60, 60, 0, 1.4);
      solidX(g, 0.95, -60, 60, 0xf2d03a, 0.12); solidX(g, -0.95, -60, 60, 0xf2d03a, 0.12);
      dashX(g, 5.2, -60, 60, 0xffffff, 5, 2.6); dashX(g, -5.2, -60, 60, 0xffffff, 5, 2.6);
    } else {
      dashX(g, 0, -60, 60, 0xffffff, 5, 2.6);
    }
    townGateSign(g, -14, zLim + 1.4, urban);
    if (!urban) {
      /* Cột cây số quốc lộ ngoài khu dân cư */
      box(g, 0.42, 0.95, 0.24, 0xf8fafc, 8, 0.48, zLim + 1.3);
      box(g, 0.44, 0.28, 0.26, 0xdc2626, 8, 0.85, zLim + 1.3);
    }
    const k = kit(g);
    const list = spec.vehs.map((it, i) => {
      const v = it.v(); g.add(v);
      return { v, it, i };
    });
    /* Xe ngược chiều minh họa chiều bên kia */
    const opp = (spec.opp ? spec.opp() : car(0xe2e8f0)); g.add(opp);
    const oppZ = dual ? -3.2 : -3.6;

    (spec.notes || []).forEach(([txt, kind, a, b]) => k.T(txt, 0, 7.2, 2.5, kind || 'ok', 13, a, b));
    if (spec.fin) k.T(spec.fin, 0, 9.8, 0, 'ok', 12, 7.5, 12);
    return {
      cam: [-8, dual ? 13.5 : 11.5, dual ? 26 : 23, 2, 1, 2], zf: 0.74, dur: 12,
      update(t) {
        list.forEach(({ v, it, i }) => {
          const z = it.z ?? (dual ? (i % 2 === 0 ? 3.1 : 7.3) : 3.6);
          const x0 = it.x0 ?? (-22 - i * 12), x1 = it.x1 ?? (22 - i * 8);
          R(v, 0, 12, x0, x1, z, t);
          if (v.userData.drum) v.userData.drum.rotation.y = t * 2.5;
        });
        follow(opp, [[0, 32, oppZ], [12, -32, oppZ]], t, 0, false);
        opp.rotation.y = -PI / 2;
        k.upd(t);
      }
    };
  };
}

/* 101 */ S[101] = g => { const { rc, tr } = RC(g); const k = kit(g); const c = car(0xd23b2f); c.position.set(0, 0, 3.6); c.rotation.y = PI / 2; g.add(c); const p = person(0x2a7bd0); g.add(p);
  lines(k, [['Xe hỏng ngay trên đường ngang, KHÔNG thể dời ngay ⚠', -12, 6, 3.6, 'warn', 12, 0.3, 4], ['Phải NGAY LẬP TỨC báo hiệu để dừng tàu (và đưa người, tài sản ra xa) ✔ → đáp án 1', -8, 6, 0, 'ok', 14, 4, 12]]);
  return { cam: [-10, 14, 24, 0, 0, 2], zf: 0.7, dur: 12, update(t) { rc.set(1, t, t > 2); p.position.set(lerp(2.4, 3.4, seg(t, 2, 3.5)), 0, lerp(5.5, -14, seg(t, 2, 7.5))); p.rotation.y = PI; walk(p, t * 2); p.visible = t > 2; p.userData.armL.rotation.z = 2.5 + Math.sin(t * 8) * 0.4; tr.position.z = lerp(-80, -30, ss(seg(t, 4.5, 10.5))); k.upd(t); } }; };
/* 102 */ S[102] = g => { const { rc, tr } = RC(g); const k = kit(g); const c = car(0x3b82f6); g.add(c);
  lines(k, [['① Hiệu lệnh của nhân viên gác chắn ⚠', -10, 6.4, 3.6, 'warn', 12, 0.3, 4], ['② Đèn đỏ nhấp nháy, chuông kêu ⚠', -10, 6.4, 3.6, 'warn', 12, 4, 8], ['③ Chắn đang dịch chuyển hoặc đã đóng ⚠', -10, 6.4, 3.6, 'warn', 12, 8, 12], ['Cả ba → phải DỪNG bên phải, trước vạch dừng ✔ → đáp án 4', 0, 9, 0, 'ok', 12, 11, 14]]);
  return { cam: [-10, 14, 24, 0, 0, 2], zf: 0.7, dur: 14, update(t) { const open = t < 3.2 ? 1 : t < 4.8 ? 1 - seg(t, 3.2, 4.8) : t < 11.2 ? 0 : seg(t, 11.2, 12.6); rc.set(open, t, t > 2.5 && t < 12.2); follow(c, [[0, -34, 3.6], [3.5, -7.4, 3.6], [12.5, -7.4, 3.6], [14, 18, 3.6]], t, 0, true); tr.position.z = lerp(-80, 80, seg(t, 5.2, 10.8)); k.upd(t); } }; };
/* 103 */ S[103] = g => { road(g); const k = kit(g); box(g, 24, 0.6, 5, 0x6a6e75, 0, 6.2, -9); box(g, 24, 8, 3, 0x6a6e75, 0, 3.4, -11.5); box(g, 1.2, 7, 1.2, 0x6a6e75, -9, 3.5, 9.5); box(g, 1.2, 7, 1.2, 0x6a6e75, 9, 3.5, 9.5); box(g, 20, 1, 1.2, 0x6a6e75, 0, 7, 9.5); [-8, 0, 8].forEach(x => box(g, 0.6, 0.2, 4, 0xfff3b0, x, 5.8, -9, bas(0xfff3b0)));
  const a = car(0x3b82f6); g.add(a); beam(a, 7, 2.2, 0xfff3b0, 0.35, 0.7);
  lines(k, [['Trong HẦM: xe cơ giới bật đèn CHIẾU GẦN ✔', 0, 8, 3.6, 'ok', 11, 0.3, 4], ['KHÔNG dừng, đỗ, quay đầu; đi một làn, chỉ chuyển làn nơi cho phép ✔', 0, 8, 3.6, 'ok', 13, 4, 12], ['→ đáp án 1', 12, 11, 0, 'ok', 4, 9, 12]]);
  return { cam: [-12, 11, 24, 0, 1, 2], zf: 0.7, dur: 12, update(t) { R(a, 0, 12, -14, 14, 3.6, t); k.upd(t); } }; };
/* 104 */ S[104] = g => { road(g); const k = kit(g); const a = car(0x3b82f6), b = car(0xd23b2f); g.add(a, b); const bar = box(g, 2.6, 0.12, 0.12, 0xf59e0b, 0, 0.58, 3.6);
  lines(k, [['Xe ĐƯỢC kéo bị MẤT hệ thống phanh ⚠', -8, 6.4, 3.6, 'warn', 11, 0.3, 4], ['Phải nối bằng THANH NỐI CỨNG, KHÔNG dùng dây cáp ✔ → đáp án 3', -4, 6.4, 3.6, 'ok', 13, 4, 12]]);
  return { cam: [-6, 10, 22, 0, 1, 3], zf: 0.7, dur: 12, update(t) { R(a, 0, 12, -6, 13, 3.6, t); R(b, 0, 12, -12.6, 6.4, 3.6, t); bar.position.set(a.position.x - 3.3, 0.58, 3.6); k.upd(t); } }; };
/* 105 */ S[105] = g => { road(g); const k = kit(g); const t = truck('semi', 0x2f6fb0); g.add(t);
  lines(k, [['Xe kéo rơ moóc / đầu kéo sơ mi rơ moóc ⚠', -6, 6.8, 3.6, 'info', 11, 0.3, 4], ['Chỉ kéo rơ moóc PHÙ HỢP thiết kế của xe; việc kéo phải đúng quy định ✔ → đáp án 1', 0, 6.8, 3.6, 'ok', 14, 4, 12]]);
  return { cam: [-6, 10, 22, 0, 1, 3], zf: 0.7, dur: 12, update(t2) { R(t, 0, 12, -14, 14, 3.6, t2); k.upd(t2); } }; };
/* 106 */ S[106] = g => { road(g); const k = kit(g); const a = car(0x3b82f6, { cutaway: true }), b = car(0xd23b2f, { cutaway: true }); g.add(a, b); driver(a, 0x2563eb, 0.42); driver(b, 0xd04a2a, 0.42); const bar = box(g, 2.6, 0.12, 0.12, 0x444, 0, 0.58, 3.6);
  lines(k, [['① Kéo nhiều xe cùng lúc ✘', -8, 6.4, 3.6, 'no', 9, 0.3, 4], ['② Xe ĐƯỢC kéo phải có NGƯỜI LÁI và hệ thống lái còn hiệu lực ✔', -4, 6.4, 3.6, 'ok', 13, 4, 12], ['→ đáp án 2', 12, 9, 0, 'ok', 4, 9, 12]]);
  return { cam: [-6, 9, 20, 0, 1, 3], zf: 0.7, dur: 12, update(t) { R(a, 0, 12, -6, 13, 3.6, t); R(b, 0, 12, -12.6, 6.4, 3.6, t); bar.position.set(a.position.x - 3.3, 0.58, 3.6); k.upd(t); } }; };
/* 107 */ S[107] = g => {
  env(g, { theme: 6 }); dashX(g, 0, -60, 60, 0xffffff, 5, 2.6);
  sign(g, -18, 8.6, 'warn', '!', -PI / 2, 3.2);
  K.zebra(g, -6, -7.0, 7.0, 2.6);
  const p = person(0xd0432a); p.position.set(-6, 0, 8.2); p.rotation.y = PI; g.add(p);
  /* Nhà chờ xe buýt phía trước */
  box(g, 5.2, 2.5, 0.14, 0x93c5fd, 14, 1.25, 9.8);
  box(g, 5.6, 0.18, 2.2, 0x1d4ed8, 14, 2.55, 9.0);
  const bs = bus(0x2563eb); bs.position.set(14, 0, 5.4); bs.rotation.y = PI / 2; g.add(bs);
  const c = car(0x3b82f6); g.add(c);
  const k = kit(g);
  lines(k, [
    ['① Biển cảnh báo, người đi bộ qua đường: quan sát, GIẢM tốc ✔', -10, 6.4, 3.6, 'ok', 12, 0.3, 4.2],
    ['② Cầu, cống hẹp, đập tràn, hầm chui: GIẢM tốc ✔', 0, 6.4, 3.6, 'ok', 11, 4.2, 8.2],
    ['③ Điểm đỗ xe buýt có khách lên xuống: GIẢM tốc / dừng ✔ → đáp án 4', 8, 6.8, 3.6, 'ok', 13, 8.2, 12]
  ]);
  return {
    cam: [-10, 12, 25, 2, 1, 3], zf: 0.76, dur: 12,
    update(t) {
      follow(c, [[0, -32, 3.6], [3.5, -10.5, 3.6], [5.8, -10.5, 3.6], [9.5, 6, 3.2], [12, 22, 3.2]], t, 0, true);
      p.position.set(-6, 0, lerp(8.4, -7.8, seg(t, 1.5, 6.0))); walk(p, t, t > 1.5 && t < 6.0 ? 5 : 0);
      k.upd(t);
    }
  };
};
/* 108 */ S[108] = g => { road(g); const k = kit(g); const a = car(0x3b82f6), b = truck('box', 0xd9622b); g.add(a, b); cone(g, 8, 4.2); cone(g, 10, 4.6); const no = xmark(g, 0, 3.6, 5);
  lines(k, [['Mỗi chiều chỉ có MỘT làn cơ giới ⚠', -10, 6.4, 3.6, 'info', 10, 0.3, 4], ['Có chướng ngại vật phía trước / xe trước đang vượt: KHÔNG được vượt ✘ → đáp án 1', -4, 6.4, 3.6, 'no', 14, 4, 12]]);
  return { cam: [-6, 10, 22, 0, 1, 3], zf: 0.7, dur: 12, update(t) { follow(b, [[0, -8, 3.6], [4, 1, 3.6], [6.5, 6, 0.8], [9.5, 14, 0.8], [12, 20, 3.6]], t, 0, true); follow(a, [[0, -20, 3.6], [12, 2, 3.6]], t, 0, false); blink(b.userData.bl, t, t > 2.8 && t < 9); no.visible = !!window.__REV && t > 4; no.position.set(a.position.x, 5, 3.6); k.upd(t); } }; };
/* 109 */ S[109] = g => { road(g); const k = kit(g); const a = car(0xd23b2f), b = car(0x3b82f6); g.add(a, b);
  lines(k, [['Xe phía trước báo / đang RẼ TRÁI (hoặc xe chuyên dùng đang làm việc) ⚠', -4, 6.4, 3.6, 'info', 13, 0.3, 5], ['ĐƯỢC phép vượt về bên PHẢI ✔ → đáp án 1', -2, 6.4, 5.6, 'ok', 11, 5, 12]]);
  return { cam: [-6, 11, 24, 0, 1, 3], zf: 0.7, dur: 12, update(t) { follow(a, [[0, -4, 3.6], [5, 0, 3.6], [8, 6, 2.0], [12, 11, -1.0]], t, 0, true); blink(a.userData.bl, t, true); follow(b, [[0, -18, 3.6], [4, -9, 3.6], [6, -4, 5.6], [9, 8, 5.6], [12, 16, 3.6]], t, 0, true); k.upd(t); } }; };
/* 110 */ S[110] = g => { road(g); const k = kit(g); const a = moto({ rider: 0xd0432a }), b = car(0xd23b2f); g.add(a, b);
  lines(k, [['Có xe xin vượt, ĐỦ điều kiện an toàn ⚠', -4, 6.4, 3.6, 'info', 10, 0.3, 4], ['Giảm tốc độ, báo xi nhan PHẢI, đi sát bên phải cho xe sau vượt ✔ → đáp án 1', -4, 6.4, 3.6, 'ok', 14, 4, 12]]);
  return { cam: [-6, 10, 22, 0, 1, 3], zf: 0.7, dur: 12, update(t) { follow(a, [[0, -8, 3.6], [4, -3, 3.6], [6, 2, 5.4], [12, 11, 5.4]], t, 0, true); blink(a.userData.br, t, t > 3); follow(b, [[0, -20, 3.6], [5, -10, 3.6], [7, -3, 1.8], [10, 10, 1.8], [12, 18, 3.6]], t, 0, true); k.upd(t); } }; };
/* 111 */ S[111] = g => {
  hw(g);
  sign(g, -10, 11.4, 'cmd', '60', -PI / 2, 3.4);
  const slow = truck('flat', 0xd97706);
  box(slow, 0.5, 2.1, 0.5, 0x333, 0, 2.0, 1.0); box(slow, 0.4, 0.4, 2.2, 0x333, 0, 3.0, 1.8);
  const fast = car(0x2563eb); g.add(slow, fast);
  const xm = xmark(g, -14, 5.8, 4.8);
  const k = kit(g);
  lines(k, [
    ['Xe máy chuyên dùng có tốc độ thiết kế NHỎ hơn tốc độ tối thiểu quy định ✘', -6, 7.2, 5.8, 'no', 13, 0.3, 6],
    ['KHÔNG được đi vào đường cao tốc ✔ → đáp án 1', 2, 8.6, 0, 'ok', 12, 6, 12]
  ]);
  return {
    cam: [-8, 12, 25, 0, 1, 3], zf: 0.74, dur: 12,
    update(t) {
      follow(slow, [[0, -26, 9.1], [5, -13, 9.1], [12, -13, 9.1]], t, 0, true);
      R(fast, 0, 12, -26, 26, 2.6, t);
      xm.visible = !!window.__REV && t > 4; xm.position.set(slow.position.x, 4.8, 9.1);
      k.upd(t);
    }
  };
};
/* 112 */ S[112] = g => { hw(g); const k = kit(g); const am = ambulance(); g.add(am); const c = car(0x3b82f6); g.add(c);
  lines(k, [['Xe ưu tiên làm nhiệm vụ khẩn cấp trên cao tốc ⚠', 0, 7, 0, 'info', 11, 0.3, 4], ['CHỈ ĐƯỢC đi ngược chiều trên LÀN DỪNG XE KHẨN CẤP ✔ → đáp án 2', 0, 7, 9.1, 'ok', 13, 4, 12]]);
  return { cam: [-6, 12, 24, 0, 0, 3], zf: 0.7, dur: 12, update(t) { follow(am, [[0, 16, 9.1], [12, -16, 9.1]], t, 0, false); flash(am, t); R(c, 0, 12, -16, 16, 5.6, t); k.upd(t); } }; };
/* 113 */ S[113] = g => { hw(g); const k = kit(g); const a = car(0x3b82f6), b = car(0xd23b2f); g.add(a, b);
  lines(k, [['Dừng, đỗ trên phần đường xe chạy ✘', 0, 7, 5.4, 'no', 11, 0.3, 4.5], ['Lùi xe, quay đầu xe trên cao tốc ✘', 0, 7, 5.4, 'no', 9, 4.7, 9], ['Cả hai ý đều bị cấm ✔ → đáp án 3', 0, 10, 0, 'ok', 11, 9, 12.5]]);
  return { cam: [-6, 12, 24, 0, 0, 3], zf: 0.7, dur: 12.5, update(t) { a.visible = t < 4.6; b.visible = t >= 4.7; follow(a, [[0, -14, 5.6], [2.5, 0, 5.6], [4.5, 0, 5.6]], t, 0, true); follow(b, [[4.7, -14, 5.6], [6.5, 0, 5.6], [8.5, -6, 5.6], [12.5, -6, 5.6]], t, 0, false); b.rotation.y = PI / 2; k.upd(t); } }; };
/* 114 */ S[114] = g => { hw(g); const k = kit(g); const a = car(0x3b82f6); g.add(a); cone(g, -9, 9.1); cone(g, -11, 9.1);
  lines(k, [['Xe gặp sự cố trên cao tốc ⚠', 0, 7, 5.4, 'warn', 9, 0.3, 3.5], ['Đưa vào LÀN DỪNG KHẨN CẤP cùng chiều, bật đèn khẩn cấp, đặt biển cảnh báo phía sau ✔ → đáp án 3', 0, 7, 9.1, 'ok', 14, 3.5, 12]]);
  return { cam: [-6, 12, 24, 0, 0, 3], zf: 0.7, dur: 12, update(t) { follow(a, [[0, -14, 5.6], [3, -4, 5.6], [5.5, 2, 9.1], [12, 2, 9.1]], t, 0, true); blink(a.userData.bl, t, t > 2); blink(a.userData.br, t, t > 2); k.upd(t); } }; };
/* 115 */ S[115] = g => { hw(g); const k = kit(g); const a = car(0x3b82f6); g.add(a); sign(g, -2, 11.5, 'info', 'LỐI RA', -PI / 2, 3.4);
  lines(k, [['Đã chạy QUA lối ra cần rẽ ⚠', -6, 7, 5.4, 'warn', 10, 0.3, 4], ['KHÔNG quay đầu, KHÔNG lùi; tiếp tục chạy, ra ở lối ra TIẾP THEO ✔ → đáp án 3', 0, 7, 5.4, 'ok', 14, 4, 12]]);
  return { cam: [-6, 12, 24, 0, 0, 3], zf: 0.7, dur: 12, update(t) { R(a, 0, 12, -16, 18, 5.6, t); k.upd(t); } }; };
/* 116 */ S[116] = g => { hw(g); const k = kit(g); [-12, -6, 0, 6, 12].forEach((x, i) => { const c = car([0x3b82f6, 0xd23b2f, 0xf2b01e, 0x2a9d4a][i % 4]); c.position.set(x, 0, 5.6); c.rotation.y = PI / 2; g.add(c); }); const e = car(0x7a4bd0); g.add(e); const no = xmark(g, 0, 9.1, 4);
  lines(k, [['Ùn tắc trên cao tốc có làn dừng khẩn cấp ⚠', 0, 7, 5.4, 'warn', 11, 0.3, 4], ['KHÔNG được chạy vào làn dừng khẩn cấp để thoát ùn tắc ✘ → đáp án 2', 0, 7, 9.1, 'no', 14, 4, 12]]);
  return { cam: [-6, 12, 24, 0, 0, 3], zf: 0.7, dur: 12, update(t) { follow(e, [[0, -18, 5.6], [1.4, -15, 9.1], [12, 8, 9.1]], t, 0, true); no.visible = !!window.__REV && t > 4; no.position.set(e.position.x, 4.4, 9.1); k.upd(t); } }; };
/* 117 */ S[117] = g => { hw(g); mark(g, -6, 10.6, 36, 2.8, 0x4b515c, 0.03); const k = kit(g); const a = car(0x3b82f6), b = car(0xd23b2f); g.add(a, b);
  lines(k, [['① Bật tín hiệu xin vào, nhường xe đang chạy trên đường ✔', -8, 7, 9, 'ok', 13, 0.3, 4], ['② Quan sát xe sau; ③ có làn tăng tốc thì chạy trên đó trước ✔', -2, 7, 9, 'ok', 13, 4, 8.5], ['Cả ba ý ✔ → đáp án 4', 0, 10, 0, 'ok', 10, 8.5, 12.5]]);
  return { cam: [-6, 12, 24, 0, 0, 3], zf: 0.7, dur: 12.5, update(t) { follow(a, [[0, -18, 10.6], [5.5, -2, 10.6], [9, 6, 6.2], [12.5, 16, 5.6]], t, 0, true); blink(a.userData.bl, t, t < 8.5); R(b, 0, 12.5, -24, 20, 2.6, t); k.upd(t); } }; };

/* --- 118–123 Độ tuổi cấp GPLX --- */
S[118] = examCourtStage({
  cls: 'HẠNG C1', vehs: [{ v: TK('box', 0xd9622b), z: 2.6 }],
  notes: [['Ô tô tải, chuyên dùng trên 3.500 kg đến 7.500 kg (hạng C1): từ đủ 18 tuổi ✔', 'ok', 0.5, 12]],
  fin: 'Đáp án 1: 18 tuổi ✔'
});
S[119] = examCourtStage({
  cls: 'A1 / B', vehs: [{ v: MO({ rider: 0x2563eb }), z: 1.8 }, { v: C(0x3b82f6), z: 6.8 }],
  notes: [['Mô tô hai bánh đến 125 cm³ & ô tô đến 8 chỗ: từ đủ 18 tuổi ✔', 'ok', 0.5, 12]],
  fin: 'Đáp án 3: 18 tuổi ✔'
});
S[120] = examCourtStage({
  cls: 'HẠNG D', vehs: [{ v: BS(0x1d4ed8), z: 3.2 }],
  notes: [['Ô tô chở người trên 29 chỗ, xe giường nằm: từ đủ 27 tuổi ✔', 'ok', 0.5, 12]],
  fin: 'Đáp án 3: 27 tuổi ✔'
});
S[121] = examCourtStage({
  cls: 'TUỔI TỐI ĐA', vehs: [{ v: BS(0x0f766e), z: 3.2 }],
  notes: [['Tuổi tối đa lái xe khách trên 29 chỗ: nam đủ 57 tuổi, nữ đủ 55 tuổi ✔', 'ok', 0.5, 12]],
  fin: 'Đáp án 3: nam 57 tuổi, nữ 55 tuổi ✔'
});
S[122] = examCourtStage({
  cls: 'HẠNG D2', vehs: [{ v: BS(0x2563eb), z: 3.2 }],
  notes: [['Ô tô chở người trên 16 chỗ đến 29 chỗ: từ đủ 24 tuổi ✔', 'ok', 0.5, 12]],
  fin: 'Đáp án 2: 24 tuổi ✔'
});
S[123] = examCourtStage({
  cls: '16 – <18 TUỔI',
  vehs: [{ v: () => K.moped({ col: 0x0ea5e9, rider: 0x16a34a }), z: 2.0 }, { v: C(0xd23b2f), park: true, x: -6, z: -3.2, xMark: true }],
  notes: [['Đủ 16 đến dưới 18 tuổi: CHỈ ĐƯỢC lái xe gắn máy ✔', 'ok', 0.5, 6], ['Ô tô / mô tô phân khối lớn: chưa đủ tuổi ✘', 'no', 6, 12]],
  fin: 'Đáp án 2: xe gắn máy ✔'
});

/* --- 124–135 Hạng Giấy phép lái xe --- */
S[124] = examCourtStage({
  cls: 'HẠNG A1',
  vehs: [{ v: MO({ col: 0x2563eb }), z: 2.0 }, { v: () => K.moto3({ col: 0xd97706 }), z: 7.0, xMark: true }],
  notes: [['Hạng A1: lái mô tô 2 bánh đến 125 cm³ ✔', 'ok', 0.5, 6], ['KHÔNG được điều khiển xe mô tô ba bánh ✘', 'no', 6, 12]],
  fin: 'Đáp án 2: xe mô tô ba bánh ✔'
});
S[125] = examCourtStage({
  cls: 'A1 (MỚI)',
  vehs: [{ v: MO({ col: 0x16a34a }), z: 2.2 }, { v: () => K.moto3({ col: 0x64748b }), park: true, x: -6, z: -3.2, xMark: true }],
  notes: [['GPLX hạng A1 (sau 01/01/2025): mô tô 2 bánh đến 125 cm³ hoặc điện đến 11 kW ✔', 'ok', 0.5, 12]],
  fin: 'Đáp án 1: mô tô hai bánh đến 125 cm³ ✔'
});
S[126] = examCourtStage({
  cls: 'HẠNG A',
  vehs: [{ v: MO({ col: 0x2563eb }), z: 1.8 }, { v: MO({ col: 0xdc2626, rider: 0x111827 }), z: 6.8 }],
  notes: [['GPLX hạng A: mô tô 2 bánh đến 125 cm³ VÀ trên 125 cm³ ✔', 'ok', 0.5, 12]],
  fin: 'Đáp án 3: cả hai loại ✔'
});
S[127] = examCourtStage({
  cls: 'HẠNG B',
  vehs: [{ v: C(0x2563eb), z: 2.0 }, { v: TK('box', 0x0d9488), z: 7.2 }],
  notes: [['Hạng B: ô tô chở người đến 8 chỗ VÀ ô tô tải đến 3.500 kg ✔', 'ok', 0.5, 12]],
  fin: 'Đáp án 3: cả hai ý ✔'
});
S[128] = examCourtStage({
  cls: 'HẠNG C1',
  vehs: [{ v: TK('box', 0xd97706), z: 2.6 }, { v: TK('dump', 0x64748b), park: true, x: -6, z: -3.2, xMark: true }],
  notes: [['Hạng C1: ô tô tải, chuyên dùng trên 3.500 kg đến 7.500 kg ✔', 'ok', 0.5, 12]],
  fin: 'Đáp án 2: trên 3.500 kg đến 7.500 kg ✔'
});
S[129] = examCourtStage({
  cls: 'HẠNG C',
  vehs: [{ v: TK('dump', 0xd9622b), z: 2.2 }, { v: TK('box', 0x2563eb), z: 7.4 }],
  notes: [['Hạng C: ô tô tải trên 7.500 kg VÀ các loại xe hạng B, C1 ✔', 'ok', 0.5, 12]],
  fin: 'Đáp án 3: cả hai ý ✔'
});
S[130] = examCourtStage({
  cls: 'HẠNG D1',
  vehs: [{ v: () => van16(0x0d9488), z: 2.6 }, { v: BS(0x64748b), park: true, x: -6, z: -3.2, xMark: true }],
  notes: [['Hạng D1: ô tô chở người trên 8 chỗ đến 16 chỗ ✔', 'ok', 0.5, 12]],
  fin: 'Đáp án 2: trên 8 đến 16 chỗ ✔'
});
S[131] = examCourtStage({
  cls: 'HẠNG D2',
  vehs: [{ v: BS(0x0284c7), z: 2.4 }, { v: () => van16(0x16a34a), z: 7.6 }],
  notes: [['Hạng D2: ô tô chở người trên 16 đến 29 chỗ + xe hạng B, C1, C, D1 ✔', 'ok', 0.5, 12]],
  fin: 'Đáp án 3: cả hai ý ✔'
});
S[132] = examCourtStage({
  cls: 'HẠNG D',
  vehs: [{ v: BS(0x1d4ed8), z: 2.4 }, { v: BS(0x7c3aed), z: 7.6 }],
  notes: [['Hạng D: ô tô chở người trên 29 chỗ + các loại xe hạng B, C1, C, D1, D2 ✔', 'ok', 0.5, 12]],
  fin: 'Đáp án 4: ý 1 và ý 2 ✔'
});
S[133] = examCourtStage({
  cls: 'HẠNG BE',
  vehs: [{ v: () => carTrailer(0x2563eb), z: 3.4 }],
  notes: [['Hạng BE: xe ô tô hạng B kéo rơ moóc trên 750 kg ✔', 'ok', 0.5, 12]],
  fin: 'Đáp án 2: xe hạng B kéo rơ moóc ✔'
});
S[134] = examCourtStage({
  cls: 'HẠNG CE',
  vehs: [{ v: TK('semi', 0xd9622b), z: 3.4 }],
  notes: [['Hạng CE: xe hạng C kéo rơ moóc, ô tô đầu kéo kéo sơ mi rơ moóc ✔', 'ok', 0.5, 12]],
  fin: 'Đáp án 1: xe hạng C kéo rơ moóc ✔'
});
S[135] = examCourtStage({
  cls: 'HẠNG DE',
  vehs: [{ v: () => busTrailer(0x7c3aed), z: 3.4 }],
  notes: [['Hạng DE: xe ô tô hạng D kéo rơ moóc, xe khách nối toa ✔', 'ok', 0.5, 12]],
  fin: 'Đáp án 1: xe hạng D kéo rơ moóc ✔'
});

/* --- 136: Xe tập lái trên tuyến tập lái --- */
S[136] = g => {
  env(g, { theme: 7 }); dashX(g, 0, -60, 60, 0xffffff, 5, 2.6);
  [-12, -4, 4, 12].forEach(x => cone(g, x, 6.2));
  const c = car(0xfacc15, { cutaway: true }); g.add(c);
  driver(c, 0x2563eb, 0.42); /* Học viên cầm lái */
  const ins = driver(c, 0x0f766e, -0.42); /* Giáo viên ngồi ghế phụ */
  ins.userData.armL.rotation.x = -0.8;
  /* Biển nóc TẬP LÁI màu xanh */
  box(c, 0.96, 0.28, 0.22, 0x1d4ed8, 0, 1.56, -0.1);
  const k = kit(g);
  lines(k, [
    ['Người tập lái: thực hành trên XE TẬP LÁI, đúng tuyến, có GIÁO VIÊN bảo trợ tay lái ✔', 0, 6.8, 3.6, 'ok', 14, 0.3, 12],
    ['→ đáp án 1 ✔', 8, 9.4, 0, 'ok', 5, 8, 12]
  ]);
  return {
    cam: [-7, 9, 19, 0, 1.1, 3.6], zf: 0.72, dur: 12,
    update(t) { R(c, 0, 12, -22, 20, 3.4, t); k.upd(t); }
  };
};

/* --- 137–142: Trạm kiểm tra giấy tờ, VNeID, điểm GPLX & trách nhiệm chủ xe --- */
function checkpointStage(spec) {
  return g => {
    env(g, { theme: spec.theme ?? 4 }); dashX(g, 0, -60, 60, 0xffffff, 5, 2.6);
    /* Chốt kiểm tra bên phải đường */
    mark(g, 4, 6.2, 16, 2.2, 0x4b5563, 0.03);
    [-3, 0, 11].forEach(x => cone(g, x, 5.2));
    const pc = policeCar(); pc.position.set(11, 0, 6.2); pc.rotation.y = PI / 2; g.add(pc);
    const po = police(); po.position.set(4.8, 0, 7.8); po.rotation.y = -PI / 2; g.add(po);
    const c = car(spec.col || 0x3b82f6); g.add(c);
    /* Mô hình thẻ GPLX / điện thoại VNeID / bảng 12 điểm */
    const card = new THREE.Group(); card.position.set(3.2, 2.6, 6.6); g.add(card);
    rbox(card, 1.55, 1.05, 0.08, 0x1e293b, 0, 0, 0, 0.04);
    const scr = board(card, spec.cardTxt || 'GPLX • VNeID', 0, 0, 0.06, 1.42, 0.92, spec.cardBg || '#dbeafe', spec.cardFg || '#1e3a8a');
    scr.position.z = 0.06;
    const k = kit(g);
    (spec.notes || []).forEach(([txt, kind, a, b]) => k.T(txt, 0, 7.2, 3.6, kind || 'ok', 13, a, b));
    if (spec.fin) k.T(spec.fin, 0, 9.8, 0, 'ok', 11, 7.5, 12);
    return {
      cam: [-6, 9.5, 20, 2, 1.2, 4.5], zf: 0.74, dur: 12,
      update(t) {
        follow(c, [[0, -28, 3.6], [3.5, 1.5, 5.8], [12, 1.5, 5.8]], t, 0, true);
        flash(pc, t);
        po.userData.armR.rotation.z = t > 3 ? -0.9 : 0;
        card.visible = spec.spoilCard ? (!!window.__REV && t > 3.2) : (t > 3.2);
        card.rotation.y = Math.sin(t * 1.6) * 0.18;
        k.upd(t);
      }
    };
  };
}
S[137] = checkpointStage({
  theme: 0, cardTxt: 'GPLX + SỨC KHỎE', spoilCard: true,
  notes: [['Đủ tuổi, sức khỏe, có GPLX phù hợp; KHÔNG bắt buộc đứng tên đăng ký xe ✔', 'ok', 0.4, 12]],
  fin: 'Đáp án 1 ✔'
});
S[138] = checkpointStage({
  theme: 4, cardTxt: 'VNeID • GIẤY TỜ XE',
  notes: [['Mang theo Đăng ký xe, GPLX, Kiểm định, Bảo hiểm TNDS (hoặc tích hợp VNeID) ✔', 'ok', 0.4, 12]],
  fin: 'Đáp án 4: cả ba ý ✔'
});
S[139] = checkpointStage({
  theme: 6, col: 0xd97706, cardTxt: 'THU HỒI GPLX', cardBg: '#fee2e2', cardFg: '#991b1b', spoilCard: true,
  notes: [['Thu hồi GPLX khi: mất sức khỏe, cấp sai quy định, quá hạn tạm giữ ✔', 'warn', 0.4, 12]],
  fin: 'Đáp án 4: cả ba ý ✔'
});
S[140] = checkpointStage({
  theme: 5, cardTxt: '12 / 12 ĐIỂM', cardBg: '#dcfce7', cardFg: '#166534', spoilCard: true,
  notes: [['Chưa bị trừ hết điểm & không vi phạm trong 12 tháng → phục hồi đủ 12 điểm ✔', 'ok', 0.4, 12]],
  fin: 'Đáp án 2 ✔'
});
S[141] = checkpointStage({
  theme: 7, col: 0x0284c7, cardTxt: '0 → 12 ĐIỂM (≥6 THÁNG)', cardBg: '#fef3c7', cardFg: '#92400e', spoilCard: true,
  notes: [['Bị trừ hết điểm: sau ít nhất 6 tháng + kiểm tra kiến thức đạt yêu cầu ✔', 'ok', 0.4, 12]],
  fin: 'Đáp án 2 ✔'
});
S[142] = checkpointStage({
  theme: 3, col: 0xd23b2f, cardTxt: 'ĐĂNG KÝ + BIỂN SỐ',
  notes: [['Khi chưa thu hồi chứng nhận đăng ký, biển số → tiếp tục chịu trách nhiệm chủ xe ✔', 'ok', 0.4, 12]],
  fin: 'Đáp án 1 ✔'
});

/* --- 143: Thiết bị giám sát hành trình (GPS) --- */
S[143] = g => {
  env(g, { theme: 8 }); dashX(g, 0, -60, 60, 0xffffff, 5, 2.6);
  const tk = truck('box', 0xd9622b), bs = bus(0x2563eb); g.add(tk, bs);
  /* Anten vòm GPS trắng trên nóc + vòng sóng vệ tinh */
  const d1 = sph(tk, 0.22, 0x38bdf8, 0, 2.75, 2.1, bas(0x38bdf8));
  const d2 = sph(bs, 0.22, 0x38bdf8, 0, 2.95, 2.4, bas(0x38bdf8));
  const r1 = ring(g, 0, 0, 0.9, 0x38bdf8, 3.0), r2 = ring(g, 0, 0, 0.9, 0x38bdf8, 3.2);
  const k = kit(g);
  lines(k, [
    ['Xe ô tô kinh doanh vận tải & ô tô chở người từ 8 chỗ trở lên: phải lắp GIÁM SÁT HÀNH TRÌNH ✔', 0, 7.4, 2, 'ok', 14, 0.3, 12],
    ['→ đáp án 3: cả hai ý ✔', 0, 9.8, 0, 'ok', 9, 7.5, 12]
  ]);
  return {
    cam: [-8, 11.5, 24, 0, 1.5, 1], zf: 0.74, dur: 12,
    update(t) {
      R(tk, 0, 12, -22, 16, 3.6, t);
      follow(bs, [[0, 20, -3.6], [12, -20, -3.6]], t, 0, false); bs.rotation.y = -PI / 2;
      const s = 0.6 + ((t * 1.4) % 1) * 1.8;
      r1.position.set(tk.position.x + 2.1, 2.85, 3.6); r1.scale.setScalar(s);
      r2.position.set(bs.position.x - 2.4, 3.05, -3.6); r2.scale.setScalar(s);
      d1.visible = d2.visible = true;
      k.upd(t);
    }
  };
};

/* --- 144–150: Tốc độ tối đa theo khu vực & loại đường --- */
S[144] = speedZoneStage({
  urban: true, dual: false,
  vehs: [
    { v: () => K.moped({ col: 0x0ea5e9, rider: 0x16a34a }), z: 4.8, x0: -18, x1: 14 },
    { v: () => { const e = truck('flat', 0xf59e0b); box(e, 0.45, 2.0, 0.45, 0x333, 0, 2.0, 1.1); return e; }, z: 3.0, x0: -30, x1: 4 }
  ],
  notes: [['Xe gắn máy, xe máy chuyên dùng (trừ cao tốc): tối đa 40 km/h ✔', 'ok', 0.4, 12]],
  fin: 'Đáp án 2: 40 km/h ✔'
});
S[145] = speedZoneStage({
  urban: true, dual: true,
  vehs: [{ v: C(0x2563eb), z: 3.1 }, { v: MO({ rider: 0xd97706 }), z: 7.3 }],
  notes: [['Khu đông dân cư, ĐƯỜNG ĐÔI: mô tô, ô tô đến 28 chỗ chạy tối đa 60 km/h ✔', 'ok', 0.4, 12]],
  fin: 'Đáp án 1: 60 km/h ✔'
});
S[146] = speedZoneStage({
  urban: true, dual: false,
  vehs: [{ v: C(0x2563eb), z: 3.4, x0: -20, x1: 18 }, { v: MO({ rider: 0x16a34a }), z: 5.2, x0: -12, x1: 22 }],
  notes: [['Khu đông dân cư, ĐƯỜNG HAI CHIỀU: mô tô, ô tô đến 28 chỗ chạy tối đa 50 km/h ✔', 'ok', 0.4, 12]],
  fin: 'Đáp án 2: 50 km/h ✔'
});
S[147] = speedZoneStage({
  urban: true, dual: false,
  vehs: [{ v: TK('box', 0xd9622b), z: 3.6, x0: -18, x1: 16 }, { v: BS(0x2563eb), z: 3.6, x0: -34, x1: 2 }],
  notes: [['Khu đông dân cư, đường hai chiều — tối đa 50 km/h: ô tô tải, ô tô trên 28 chỗ ✔', 'ok', 0.4, 12]],
  fin: 'Đáp án 1: ô tô tải, ô tô trên 28 chỗ ✔'
});
S[148] = speedZoneStage({
  urban: true, dual: true,
  vehs: [{ v: TK('box', 0xd9622b), z: 3.1 }, { v: BS(0x2563eb), z: 7.3 }],
  notes: [['Khu đông dân cư, ĐƯỜNG ĐÔI — tối đa 60 km/h: ô tô tải, ô tô trên 28 chỗ ✔', 'ok', 0.4, 12]],
  fin: 'Đáp án 1 ✔'
});
S[149] = speedZoneStage({
  urban: false, dual: true,
  vehs: [{ v: C(0x2563eb), z: 3.1, x0: -24, x1: 24 }, { v: () => van16(0x0d9488), z: 7.3, x0: -18, x1: 18 }],
  notes: [['Ngoài khu đông dân cư, ĐƯỜNG ĐÔI — 90 km/h: ô tô đến 28 chỗ (trừ buýt), tải ≤ 3,5 tấn ✔', 'ok', 0.4, 12]],
  fin: 'Đáp án 1 ✔'
});
S[150] = speedZoneStage({
  urban: false, dual: true,
  vehs: [{ v: BS(0x7c3aed), z: 3.1 }, { v: TK('box', 0xd9622b), z: 7.3 }],
  notes: [['Ngoài khu đông dân cư, ĐƯỜNG ĐÔI — 80 km/h: ô tô trên 28 chỗ (trừ buýt), tải > 3,5 tấn ✔', 'ok', 0.4, 12]],
  fin: 'Đáp án 2 ✔'
});
