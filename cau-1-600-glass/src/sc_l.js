import * as K from './kit.js';
import { kit, env } from './sc_a.js';
import { road, cross, night, xmark, beam, railCross, train, flash } from './sc_x.js';
import { dashCluster, sceneCockpitTech } from './mech3d.js';

const { THREE, PI, lerp, seg, ss, clamp, M, box, rbox, cyl, sph, car, truck, bus, moto, bike, person, follow, asphalt, mark, dashX, solidX, curb, barrierRail, cone, bas, blink, walk } = K;
export const S = {};
export const dash = dashCluster;
const g3 = () => new THREE.Group();

const R = (o, a, b, x0, x1, z, t) => follow(o, [[a, x0, z], [b, x1, z]], t, 0, false);
const lines = (k, arr) => arr.forEach(a => k.T(...a));

/* Đường đèo dốc nghiêng 3D thật cho các câu lên/xuống dốc */
export function slopeScene({ up = false, vehFn = () => car(0x2563eb), stop = false, explain }) {
  return g => {
    K.ground(g);
    const k = kit(g);
    const ang = up ? 0.16 : -0.16;
    const sl = new THREE.Group(); sl.position.set(0, 2.8, 0); sl.rotation.z = ang; g.add(sl);
    asphalt(sl, 0, 0, 56, 13.6);
    dashX(sl, 0, -26, 26, 0xf2d03a, 5, 2.4);
    barrierRail(sl, -26, 26, 7.1);
    /* Vách núi & thông bên âm */
    [-18, -6, 6, 18].forEach((x, i) => {
      const rk = new THREE.Mesh(new THREE.ConeGeometry(5.5, 8 + (i % 2) * 3, 7), M(0x5c6e58, 0.95));
      rk.position.set(x, 3.5, -11.5); sl.add(rk);
      K.tree(sl, x + 3, -8.8, 0.9);
    });
    const v = vehFn(); sl.add(v);
    k.T(explain, 0, 8.2, 0, 'ok', 14, 0.2, 99);
    return {
      cam: [-4, 9.5, 22, 0, 2.8, 1], zf: 0.78, dur: 11,
      update(t) {
        if (stop) {
          follow(v, [[0, -20, 3.4], [4.5, -2, 5.2], [11, -2, 5.2]], t, 0, true);
          blink(v.userData.br || [], t, t < 5);
        } else {
          follow(v, [[0, -22, 3.4], [11, 20, 3.4]], t, 0, false);
        }
        if (v.userData.brake) v.userData.brake.forEach(b => { b.visible = !up && Math.floor(t * 2.5) % 2 === 0 || (stop && t > 3.5); });
        k.upd(t);
      }
    };
  };
}

/* 201: Ùn tắc giao thông - đi đúng làn vs chen lấn vỉa hè */
S[201] = g => {
  env(g, { theme: 0 }); dashX(g, 0, -60, 60, 0xf2d03a, 5, 2.6);
  const k = kit(g);
  [-10, -4.5, 1, 6.5].forEach((x, i) => { const c = car([0x3b82f6, 0x2a9d4a, 0x64748b, 0x2563eb][i]); c.position.set(x, 0, 3.6); c.rotation.y = PI / 2; g.add(c); });
  const bad = car(0xd23b2f); g.add(bad);
  const xm = xmark(g, 0, 8.0, 3.8);
  lines(k, [
    ['Ùn tắc: bấm còi giục, đi lên vỉa hè, lấn sang trái chen vượt ✘ (thiếu văn hóa)', 0, 7.2, 0, 'no', 14, 0.3, 6],
    ['Tuân thủ hiệu lệnh, kiên nhẫn đi đúng làn đường ✔ → đáp án 1', 0, 7.2, 0, 'ok', 14, 6, 12]
  ]);
  return {
    cam: [-6, 11, 22, 0, 1, 3], zf: 0.76, dur: 12,
    update(t) {
      follow(bad, [[0, -16, 3.6], [3, -10, 7.8], [9, 6, 7.8], [12, 10, 7.8]], t, 0.16, false);
      xm.visible = t > 2.5 && !!window.__REV; xm.position.set(bad.position.x, 3.4, 7.8);
      k.upd(t);
    }
  };
};

/* 202–205: Phòng chống cháy nổ & sơ cứu bỏng */
S[202] = g => {
  env(g, { theme: 3 }); dashX(g, 0, -60, 60, 0xffffff, 5, 2.6);
  const k = kit(g);
  const X1 = -5.6, X2 = 0, X3 = 5.6, Z = -9.5;
  /* 1. Xưởng bảo dưỡng: không độ điện, bảo dưỡng định kỳ */
  box(g, 4.6, 3.4, 0.25, 0xcbd5e1, X1, 1.7, Z - 2.4); box(g, 4.9, 0.25, 4.6, 0x475569, X1, 3.5, Z - 0.3); [-2.3, 2.3].forEach(dx => box(g, 0.25, 3.4, 4.6, 0xcbd5e1, X1 + dx, 1.7, Z - 0.3));
  const c1 = car(0xf59e0b); c1.position.set(X1 - 0.2, 0, Z - 0.2); g.add(c1);
  const hood = box(g, 1.5, 0.07, 1.0, 0xf59e0b, X1 - 0.2, 1.75, Z + 2.0); hood.rotation.x = -0.9;
  const mech = person(0x1d4ed8, { helmet: 0xfacc15 }); mech.position.set(X1 + 1.5, 0, Z + 2.4); mech.rotation.y = -PI / 2; g.add(mech);
  rbox(g, 0.8, 0.5, 0.45, 0xdc2626, X1 - 1.7, 0.25, Z + 2.6, 0.05); box(g, 0.85, 0.07, 0.5, 0x9ca3af, X1 - 1.7, 0.53, Z + 2.6);
  /* 2. Để xe: tắt khóa điện, xa nguồn lửa; không mua xăng trôi nổi */
  const c2 = car(0x2563eb); c2.position.set(X2, 0, Z); g.add(c2);
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.9, 12), M(0xff6a00, 0.4, 0, { emissive: 0xff4500, emissiveIntensity: 0.9 })); flame.position.set(X2 + 1.9, 0.85, Z + 2.7); g.add(flame);
  box(g, 0.8, 0.4, 0.8, 0x57534e, X2 + 1.9, 0.2, Z + 2.7);
  box(g, 1.3, 0.08, 0.7, 0x92400e, X2 - 1.9, 0.85, Z + 2.7); [-0.5, 0.5].forEach(dx => box(g, 0.08, 0.85, 0.08, 0x78350f, X2 - 1.9 + dx, 0.42, Z + 2.7));
  [-0.42, -0.14, 0.14, 0.42].forEach(dx => cyl(g, 0.1, 0.1, 0.4, 0xfacc15, X2 - 1.9 + dx, 1.09, Z + 2.7));
  const xFire = xmark(g, X2 + 1.9, Z + 2.7, 2.3), xBottle = xmark(g, X2 - 1.9, Z + 2.7, 2.3);
  [xFire, xBottle].forEach(b => b.scale.setScalar(0.62));
  /* 3. Sạc xe điện đúng cách, nơi an toàn; không để chất dễ cháy trong xe */
  rbox(g, 0.8, 2.0, 0.55, 0x16a34a, X3 + 1.5, 1.0, Z - 0.6, 0.1); box(g, 0.55, 0.4, 0.05, 0x22d3ee, X3 + 1.5, 1.55, Z - 0.3).material.emissive = new THREE.Color(0x0891b2);
  const mo = moto({ col: 0x10b981 }); mo.position.set(X3, 0, Z + 0.6); g.add(mo);
  const cab = cyl(g, 0.045, 0.045, 1.8, 0x111827, X3 + 0.75, 0.9, Z - 0.05); cab.rotation.z = PI / 2 - 0.35; cab.rotation.y = 0.5;
  const can = rbox(g, 0.5, 0.62, 0.32, 0xdc2626, X3 - 1.4, 0.31, Z + 2.6, 0.05); box(g, 0.12, 0.12, 0.2, 0x111827, X3 - 1.27, 0.68, Z + 2.6);
  const xFuel = xmark(g, X3 - 1.4, Z + 2.6, 1.9); xFuel.scale.setScalar(0.62);
  const rg = [X1, X2, X3].map(x => { const r = K.ring(g, x, Z + 0.8, 2.85, 0xfacc15, 0.07); r.visible = false; return r; });
  k.T('1. Không lắp thêm thiết bị điện sai thiết kế; bảo dưỡng định kỳ', 0, 7.6, Z, 'info', 13, 0.3, 4.4);
  k.T('2. Tắt khóa điện, để xe xa nguồn lửa; không mua xăng trôi nổi', 0, 7.6, Z, 'info', 13, 4.4, 8.6);
  k.T('3. Không để chất dễ cháy trong xe; sạc xe điện đúng cách, nơi an toàn', 0, 7.6, Z, 'info', 13, 8.6, 12.6);
  k.T('Cả ba biện pháp đều đúng → đáp án 4: Cả ba ý trên ✔', 0, 7.6, Z, 'ok', 13, 12.6, 99);
  return { cam: [0, 12, 13, 0, 1, -8.5], zf: 1.0, dur: 15, update(t) {
    const st = t < 4.4 ? 0 : t < 8.6 ? 1 : t < 12.6 ? 2 : 3;
    rg.forEach((r, i) => { r.visible = st === i || st === 3; });
    flame.scale.set(1 + Math.sin(t * 13) * 0.12, 1 + Math.sin(t * 9) * 0.2, 1);
    xFire.visible = xBottle.visible = st === 1 || st === 3; xFuel.visible = st >= 2;
    k.upd(t);
  } };
};

const fire = g => {
  const f = [0, 1, 2, 3, 4].map(i => sph(g, 0.48, [0xff7a1a, 0xffc83a, 0xff4a1a][i % 3], 0, 0, 0, bas(0xff7a1a)));
  return (c, t) => f.forEach((s, i) => { const u = (t * 1.4 + i / 5) % 1; s.position.set(c.position.x + 1.4 + (i - 2) * 0.2, 1.35 + u * 1.5, c.position.z + (i % 2 ? 0.2 : -0.2)); s.scale.setScalar(1.15 - u); });
};
S[203] = g => {
  env(g, { theme: 1 }); dashX(g, 0, -60, 60, 0xffffff, 5, 2.6);
  const k = kit(g), c = car(0xd23b2f), fx = fire(g), p = person(0x2a7bd0); g.add(c, p);
  cyl(p.userData.armR, 0.14, 0.14, 0.55, 0xdc2626, 0, -0.55, 0.15);
  lines(k, [
    ['Xe bị cháy: ① tắt khóa điện, hô hoán, gọi 114 ✔', 0, 7.2, 0, 'warn', 13, 0.3, 5],
    ['② Nhiên liệu chưa trào ra: dùng cát/bình chữa cháy/nước phù hợp dập lửa ✔ → đáp án 3', 0, 7.2, 0, 'ok', 14, 5, 12]
  ]);
  return { cam: [-6, 9.5, 20, 0, 1, 3.6], zf: 0.74, dur: 12, update(t) { c.position.set(0, 0, 3.6); c.rotation.y = PI / 2; fx(c, t); p.position.set(lerp(-7, -2.4, seg(t, 0, 4)), 0, 4.4); p.rotation.y = PI / 2; walk(p, t, t < 4 ? 6 : 0); k.upd(t); } };
};
S[204] = g => {
  env(g, { theme: 5 }); dashX(g, 0, -60, 60, 0xffffff, 5, 2.6);
  const k = kit(g), c = car(0xd23b2f), fx = fire(g); g.add(c);
  lines(k, [
    ['Thấy khói, lửa, nhiệt độ cao bất thường từ xe:', 0, 7.2, 0, 'info', 12, 0.3, 4],
    ['Bình tĩnh đưa xe sát lề xa người & chất dễ cháy, tắt khóa điện rồi chữa cháy ✔ → đáp án 1', 0, 7.2, 0, 'ok', 15, 4, 12]
  ]);
  return { cam: [-6, 10, 21, 0, 1, 4], zf: 0.74, dur: 12, update(t) { follow(c, [[0, -11, 3.6], [4, -3, 5.4], [6.5, 1, 6.8], [12, 1, 6.8]], t, 0, false); fx(c, t); k.upd(t); } };
};
S[205] = g => {
  env(g, { theme: 6 }); dashX(g, 0, -60, 60, 0xffffff, 5, 2.6);
  const k = kit(g), v = person(0xd04a2a); v.rotation.x = -PI / 2; v.position.set(-0.5, 0.28, 6.2); g.add(v);
  const h = person(0x2a7bd0); h.position.set(-0.3, 0, 7.2); h.rotation.y = PI; g.add(h);
  const amb = K.car ? null : null;
  cyl(g, 0.18, 0.18, 0.55, 0x38bdf8, 0.4, 0.28, 6.8); /* Chai nước sạch làm mát vết bỏng */
  k.T('Sơ cứu BỎNG: gọi 115, tách nguồn cháy, làm mát bằng nước sạch, bù nước & đưa đi cấp cứu ✔ → đáp án 4', 0, 7.2, 0, 'ok', 15, 0.3, 12);
  return { cam: [-3.5, 6.5, 14, -0.3, 0.6, 6.4], zf: 0.78, dur: 12, update(t) { h.userData.armL.rotation.x = -1.1 + Math.sin(t * 3) * 0.15; k.upd(t); } };
};

/* 206–226: Kỹ thuật lái xe thực tế */
S[206] = slopeScene({ up: false, vehFn: () => moto({ rider: 0x2563eb }), explain: 'Xe tay ga xuống dốc dài: giữ ga phù hợp, kết hợp CẢ phanh trước & phanh sau, KHÔNG tắt máy ✔ → đáp án 1' });
S[207] = sceneCockpitTech('atStart', 'Khởi hành xe SỐ TỰ ĐỘNG: đạp hết phanh chân → vào số → nhả phanh đỗ → kiểm tra số rồi lăn bánh ✔ → đáp án 1');
S[208] = sceneCockpitTech('handbrake', 'Nhả phanh tay: bóp khóa hãm đẩy cần về phía TRƯỚC; nếu kẹt thì kéo nhẹ về sau đồng thời bóp khóa ✔ → đáp án 2');
S[209] = sceneCockpitTech('mtStart', 'Khởi hành xe SỐ SÀN: đạp hết côn vào số 1 → nhả phanh tay, báo hiệu → nhả côn 1/2 giữ ~3s rồi tăng ga ✔ → đáp án 2');

S[210] = g => {
  env(g, { theme: 2 }); dashX(g, 0, -60, 60, 0xf2d03a, 5, 2.6);
  const k = kit(g); const c = car(0x2563eb); g.add(c);
  K.sign(g, -6, 8.4, 'info', '↶', -PI / 2, 3.2);
  k.T('Quay đầu xe: nơi được phép, tốc độ thấp, báo hiệu; nơi nguy hiểm đưa ĐẦU XE về phía nguy hiểm, đuôi về phía an toàn ✔ → đáp án 1', 0, 7.4, 0, 'ok', 15, 0.3, 11);
  return { cam: [-4, 14, 22, 0, 0.5, 0], zf: 0.8, dur: 11, update(t) { follow(c, [[0, -14, 3.6], [3, -2, 3.6], [5.5, 2.5, 0], [8, -2, -3.6], [11, -16, -3.6]], t, 0, true); blink(c.userData.bl, t, t < 8); k.upd(t); } };
};

S[211] = sceneCockpitTech('posture', 'Tư thế lái chuẩn: chỉnh ghế đạp phanh/ga thoải mái, lưng thẳng; tay trái 9–10 giờ, tay phải 2–4 giờ ✔ → đáp án 1');
S[212] = slopeScene({ up: true, vehFn: () => truck('box', 0xd97706), explain: 'Lên dốc cao: về SỐ THẤP từ chân dốc; gần đỉnh dốc đi chậm sát phải, còi/đèn báo hiệu ✔ → đáp án 2' });
S[213] = slopeScene({ up: false, vehFn: () => truck('box', 0x2563eb), explain: 'Xuống dốc dài: về SỐ THẤP, nhả ga phù hợp kết hợp phanh chân để khống chế tốc độ (không về N) ✔ → đáp án 2' });
S[214] = slopeScene({ up: false, stop: true, vehFn: () => car(0x2563eb), explain: 'Dừng xe khi xuống dốc: xi-nhan phải sát lề, phanh sớm hơn đường bằng, về số 1; dừng hẳn kéo phanh đỗ ✔ → đáp án 1' });

S[215] = g => {
  K.ground(g); const k = kit(g);
  /* Đường cong uốn lượn 3D thật */
  const pts = [];
  for (let i = 0; i <= 24; i++) { const a = -0.3 + (i / 24) * 1.9; pts.push([Math.cos(a) * 18 - 6, Math.sin(a) * 18 - 6]); }
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
    const segM = box(g, L + 0.5, 0.05, 11.2, 0x424750, (a[0] + b[0]) / 2, 0.02, (a[1] + b[1]) / 2);
    segM.rotation.y = -Math.atan2(dz, dx);
    if (i % 2 === 0) { const dm = box(g, L * 0.7, 0.06, 0.16, 0xf2d03a, (a[0] + b[0]) / 2, 0.055, (a[1] + b[1]) / 2); dm.rotation.y = -Math.atan2(dz, dx); }
  }
  [-14, 14].forEach(x => K.tree(g, x, -14, 1.2));
  const c = car(0x2563eb); g.add(c);
  const kpts = pts.map((p, i) => [(i / 24) * 10, p[0] + 2.2, p[1] + 2.2]);
  k.T('Vào đường vòng: quan sát, báo còi/đèn, giảm tốc về SỐ THẤP, giữ tốc độ phù hợp bán kính cong ✔ → đáp án 1', 0, 7.6, 0, 'ok', 15, 0.3, 10);
  return { cam: [6, 18, 24, 2, 0, 2], zf: 0.82, dur: 10, update(t) { follow(c, kpts, t, 0, false); k.upd(t); } };
};

/* 216 (Rẽ phải) & 217 (Rẽ trái) tại ngã tư có vạch dừng, vạch đi bộ & đèn tín hiệu */
function turnTechScene(isLeft, explain) {
  return g => {
    cross(g, { theme: isLeft ? 4 : 0 });
    const tl = K.trafficLight(g, -9.5, 8.4, -PI / 2); tl.userData.set(2);
    const c = car(0x2563eb); g.add(c);
    const k = kit(g);
    k.T(explain, 0, 7.6, 0, 'ok', 14, 0.3, 10);
    const path = isLeft
      ? [[0, -26, 3.6], [3, -12, 1.8], [5.5, 1.8, 1.8], [7.5, 3.6, -6], [10, 3.6, -24]]
      : [[0, -26, 3.6], [3.5, -10, 4.8], [6, -3.6, 6.5], [10, -3.6, 24]];
    return {
      cam: [-14, 16, 22, -2, 0, 2], zf: 0.8, dur: 10,
      update(t) {
        follow(c, path, t, 0, true);
        blink(isLeft ? c.userData.bl : c.userData.br, t, t < 7.5);
        k.upd(t);
      }
    };
  };
}
S[216] = turnTechScene(false, 'Kỹ thuật RẼ PHẢI: bật xi-nhan phải sớm, giảm tốc, quan sát trước/sau/bên phải rồi rẽ từ từ sát phải ✔ → đáp án 2');
S[217] = turnTechScene(true, 'Kỹ thuật RẼ TRÁI: bật xi-nhan trái sớm, chuyển sang làn trái, giảm tốc quan sát kỹ rồi rẽ từ từ ✔ → đáp án 1');

/* 218: Qua rãnh lớn cắt ngang mặt đường - hạ từ từ bánh trước rồi bánh sau */
S[218] = g => {
  env(g, { theme: 3 });
  /* Xẻ rãnh lớn cắt ngang tại x = 0 */
  box(g, 1.8, 0.35, 14.5, 0x1f2228, 0, -0.12, 0);
  box(g, 0.25, 0.12, 14.5, 0x78716c, -0.95, 0.02, 0);
  box(g, 0.25, 0.12, 14.5, 0x78716c, 0.95, 0.02, 0);
  const k = kit(g); const c = car(0x2563eb); g.add(c);
  k.T('Qua rãnh lớn cắt ngang: vào số 1, hạ từ từ 2 bánh TRƯỚC xuống rồi tăng ga lên, tiếp đến 2 bánh SAU ✔ → đáp án 3', 0, 7.4, 0, 'ok', 15, 0.3, 11);
  return {
    cam: [-2, 6.5, 15.5, 0, 0.8, 3.6], zf: 0.78, dur: 11,
    update(t) {
      const x = lerp(-10, 10, t / 11);
      const dip = wx => -0.26 * Math.exp(-((wx / 0.65) ** 2));
      const yf = dip(x + 1.3), yr = dip(x - 1.3);
      c.position.set(x, (yf + yr) / 2, 3.6);
      c.rotation.order = 'YXZ'; c.rotation.y = PI / 2;
      c.rotation.x = -Math.atan2(yf - yr, 2.6);
      k.upd(t);
    }
  };
};

/* 219: Qua đường sắt (thanh chắn hạ ngang khi tàu qua open=0, nâng lên trời open=1 sau khi tàu qua!) */
S[219] = g => {
  env(g, { theme: 1, clearBands: [[-6, 6]] }); dashX(g, 0, -60, 60, 0xffffff, 5, 2.6);
  const rc = railCross(g, 0); const tr = train(g); tr.position.set(0, 0, -80);
  const k = kit(g); const c = car(0x3b82f6); g.add(c);
  lines(k, [
    ['Có chuông, chắn đã hạ: dừng trước vạch an toàn, kéo phanh tay chờ tàu qua ✔', 0, 7.2, 0, 'warn', 14, 0.3, 6.5],
    ['Chắn mở hết, đủ an toàn mới cho xe qua ✔ → đáp án 3', 0, 7.2, 0, 'ok', 13, 6.5, 14]
  ]);
  return {
    cam: [-10, 13, 23, 0, 0.5, 2], zf: 0.76, dur: 14,
    update(t) {
      const open = t < 5.2 ? 0 : seg(t, 5.2, 6.6);
      rc.set(open, t, t < 5.6);
      follow(c, [[0, -32, 3.6], [3.0, -7.2, 3.6], [6.8, -7.2, 3.6], [14, 28, 3.6]], t, 0, false);
      if (c.userData.brake) c.userData.brake.forEach(b => { b.visible = t > 2.2 && t < 6.8; });
      tr.position.z = lerp(-75, 75, seg(t, 1.0, 5.0));
      k.upd(t);
    }
  };
};

/* 220: Xe ô tô tự đổ (xe ben) chạy chậm đường xấu & dừng nền phẳng cứng nâng thùng ben */
S[220] = g => {
  env(g, { theme: 7 }); dashX(g, 0, -60, 60, 0xffffff, 5, 2.6);
  /* Bãi đổ hàng bê tông phẳng bên phải */
  mark(g, 6, 10.5, 14, 6.5, 0x94a3b8, 0.03);
  const dump = truck('flat', 0xd97706); dump.rotation.y = PI / 2; g.add(dump);
  const bed = g3(); bed.position.set(0, 1.05, -3.0); dump.add(bed);
  rbox(bed, 2.4, 1.15, 5.0, 0xf59e0b, 0, 0.58, 2.5, 0.08);
  const pile = new THREE.Mesh(new THREE.ConeGeometry(1.4, 1.3, 14), M(0xb45309, 0.95));
  pile.position.set(1.2, 0.65, 10.5); g.add(pile);
  const k = kit(g);
  k.T('Xe tự đổ (ben): đường xấu đi chậm tránh lệch ben; đổ hàng trên nền cứng phẳng, dừng hẳn kéo phanh đỗ rồi mới nâng thùng ✔ → đáp án 4', 0, 7.5, 0, 'ok', 15, 0.3, 11);
  return {
    cam: [2, 10, 22, 3, 1.2, 6], zf: 0.78, dur: 11,
    update(t) {
      follow(dump, [[0, -14, 3.6], [4.5, 6, 10.5], [11, 6, 10.5]], t, 0, true);
      const tilt = ss(seg(t, 5.2, 7.8)) * (1 - ss(seg(t, 9.2, 10.6)));
      bed.rotation.x = -0.68 * tilt;
      pile.scale.setScalar(0.3 + 0.8 * seg(t, 6.5, 8.5));
      k.upd(t);
    }
  };
};

S[221] = sceneCockpitTech('shiftUp', 'Tăng số xe số sàn: KHÔNG nhìn xuống buồng lái, tăng thứ tự từ thấp đến cao nhịp nhàng chính xác ✔ → đáp án 1');
S[222] = sceneCockpitTech('shiftDown', 'Giảm số xe số sàn: KHÔNG nhìn xuống buồng lái, giảm thứ tự từ cao xuống thấp nhịp nhàng, vù ga phù hợp ✔ → đáp án 2');
S[223] = slopeScene({ up: false, vehFn: () => truck('box', 0xd9622b), explain: 'Xuống dốc dài: về SỐ THẤP phù hợp, nhả ga và kết hợp phanh chân để giảm tốc độ ✔ → đáp án 2' });

S[224] = g => {
  env(g, { theme: 5 }); dashX(g, 0, -60, 60, 0xffffff, 5, 2.6);
  const w = new THREE.Mesh(new THREE.PlaneGeometry(14, 14.2), bas(0x3b82f6, { transparent: true, opacity: 0.62 }));
  w.rotation.x = -PI / 2; w.position.set(0, 0.06, 0); g.add(w);
  const k = kit(g); const c = car(0x2563eb); g.add(c);
  lines(k, [
    ['Qua đường ngập nước: quan sát ước lượng độ ngập mà xe vượt an toàn', 0, 7.2, 0, 'info', 13, 0.3, 5],
    ['Về SỐ THẤP, giữ ĐỀU ga, giữ vững tay lái qua vùng ngập ✔ → đáp án 3', 0, 7.2, 0, 'ok', 14, 5, 12]
  ]);
  return { cam: [-6, 9.5, 21, 0, 1, 3], zf: 0.74, dur: 12, update(t) { follow(c, [[0, -14, 3.6], [12, 14, 3.6]], t, 0, false); k.upd(t); } };
};

S[225] = g => {
  env(g, { theme: 1 }); dashX(g, 0, -60, 60, 0xf2d03a, 5, 2.6); night(g);
  const k = kit(g); const a = car(0x3b82f6), b = car(0xd23b2f); g.add(a, b);
  const hiBeam = beam(a, 11, 2.6, 0xfff3b0, 0.38, 0.75);
  const loBeam = beam(a, 5.2, 1.8, 0xfff3b0, 0.42, 0.55);
  beam(b, 6, 1.9, 0xfff3b0, 0.38, 0.6);
  lines(k, [
    ['Ban đêm xe ngược chiều tới gần: chuyển đèn chiếu XA sang đèn chiếu GẦN ✔', 0, 7.2, 0, 'ok', 14, 0.3, 6],
    ['Không nhìn thẳng vào đèn xe đối diện; nhìn chếch sang phải theo chiều xe chạy ✔ → đáp án 1', 0, 7.2, 0, 'ok', 15, 6, 12]
  ]);
  return {
    cam: [-6, 10, 22, 0, 1, 1], zf: 0.75, dur: 12, night: true,
    update(t) {
      R(a, 0, 12, -14, 14, 3.6, t);
      follow(b, [[0, 14, -3.6], [12, -14, -3.6]], t, 0, false); b.rotation.y = -PI / 2;
      hiBeam.visible = t < 3.5; loBeam.visible = t >= 3.5;
      k.upd(t);
    }
  };
};

S[226] = g => {
  env(g, { theme: 9 });
  /* Vệt bùn trơn + hai vệt bánh xe dẫn hướng */
  mark(g, 0, 3.6, 26, 6.2, 0x6b533b, 0.04);
  [2.7, 4.5].forEach(z => mark(g, 0, z, 26, 0.35, 0x4a3728, 0.05));
  const k = kit(g); const tk = truck('box', 0x2563eb); g.add(tk);
  k.T('Đường trơn lầy: đi chậm SỐ THẤP, đúng vệt bánh xe trước, giữ đều ga; KHÔNG đánh lái ngoặt hay phanh gấp ✔ → đáp án 2', 0, 7.5, 0, 'ok', 15, 0.3, 11);
  return { cam: [-6, 10, 21, 0, 1, 3.6], zf: 0.76, dur: 11, update(t) { R(tk, 0, 11, -13, 13, 3.6, t); k.upd(t); } };
};

/* 227–231: 5 câu nhận diện đèn báo bảng đồng hồ táp-lô (KHÔNG lộ chữ trước khi chọn đáp án!) */
S[227] = dashCluster('brake', 'Đèn cảnh báo ĐANG HÃM PHANH ĐỖ (phanh tay) hoặc thiếu dầu phanh ✔ → đáp án 1');
S[228] = dashCluster('oil', 'Đèn cảnh báo ÁP SUẤT DẦU BÔI TRƠN ở mức thấp ✔ → đáp án 4');
S[229] = dashCluster('door', 'Đèn cảnh báo CỬA XE ĐÓNG CHƯA CHẶT hoặc có cửa chưa đóng ✔ → đáp án 1');
S[230] = dashCluster('belt', 'Đèn nhắc người lái và hành khách ghế trước CHƯA CÀI DÂY ĐAI AN TOÀN ✔ → đáp án 3');
S[231] = dashCluster('fuel', 'Đèn cảnh báo xe SẮP HẾT NHIÊN LIỆU ✔ → đáp án 4');

/* 232–233: Tiết kiệm nhiên liệu & bảo vệ môi trường */
S[232] = g => {
  env(g, { theme: 4, bare: true }); K.ground(g); dashX(g, 0, -60, 60, 0xffffff, 5, 2.6);
  /* Trạm nhiên liệu sinh học xanh lá phía xa (-Z), quay mặt về phía camera */
  box(g, 8.2, 0.35, 4.4, 0x16a34a, 0, 4.1, -10.2);
  K.board(g, 'XĂNG SINH HỌC E5', 0, 4.6, -7.95, 5.8, 0.85, '#15803d', '#ffffff');
  [-3.0, 3.0].forEach(dx => cyl(g, 0.14, 0.14, 4.1, 0xe2e8f0, dx, 2.05, -10.2));
  rbox(g, 1.0, 1.7, 0.65, 0x22c55e, 0, 0.85, -9.6, 0.08);
  const c = car(0x16a34a); g.add(c); const k = kit(g);
  k.T('Giảm ô nhiễm môi trường: dùng xăng SINH HỌC và khí SINH HỌC ✔ → đáp án 2', 0, 7.4, 0, 'ok', 14, 0.3, 10);
  return { cam: [-5, 9.5, 20, 0, 1.4, -3], zf: 0.78, dur: 10, update(t) { follow(c, [[0, 16, -5.6], [3.5, 0, -6.8], [10, 0, -6.8]], t, 0, true); k.upd(t); } };
};

S[233] = g => {
  env(g, { theme: 8 }); dashX(g, 0, -60, 60, 0xffffff, 5, 2.6);
  const c = car(0x2563eb); g.add(c); const k = kit(g);
  k.T('Giảm tiêu hao nhiên liệu: bảo dưỡng định kỳ, lên lộ trình, kiểm tra áp suất lốp & chạy tốc độ phù hợp ✔ → đáp án 3', 0, 7.4, 0, 'ok', 15, 0.3, 10);
  return { cam: [-6, 9.5, 20, 0, 1, 3.6], zf: 0.75, dur: 10, update(t) { R(c, 0, 10, -14, 14, 3.6, t); k.upd(t); } };
};

/* 234: Mở cửa xe an toàn */
S[234] = g => {
  env(g, { theme: 0 }); dashX(g, 0, -60, 60, 0xffffff, 5, 2.6);
  const k = kit(g); const c = car(0x3b82f6); c.position.set(0, 0, 6.1); c.rotation.y = PI / 2; g.add(c);
  const p = person(0x2a7bd0); g.add(p); const b = bike(); g.add(b);
  const door = box(g, 1.2, 0.9, 0.08, 0x2563eb, 0.2, 0.85, 5.15);
  lines(k, [
    ['Mở cửa xuống xe: quan sát kỹ phía trước, sau và bên mở cửa', 0, 7.2, 0, 'info', 13, 0.3, 4],
    ['Đợi xe đang tới đi qua, mở HÉ cửa thấy an toàn mới mở đủ xuống xe ✔ → đáp án 1', 0, 7.2, 0, 'ok', 14, 4, 12]
  ]);
  return {
    cam: [-6, 9.5, 20, 0, 1, 4.5], zf: 0.74, dur: 12,
    update(t) {
      R(b, 0.5, 6.2, -13, 12, 3.8, t);
      const open = ss(seg(t, 6.4, 8.2));
      door.position.set(0.2 + open * 0.35, 0.85, 5.18 - open * 0.48);
      door.rotation.y = -open * 0.85;
      p.visible = t > 8.2; p.position.set(-0.2, 0, 4.4);
      k.upd(t);
    }
  };
};

/* 235–236: Đường sắt không rào chắn, không người gác */
function ungatedRailScene(explain) {
  return g => {
    env(g, { theme: 1, clearBands: [[-6, 8]] }); dashX(g, 0, -60, 60, 0xffffff, 5, 2.6);
    box(g, 3.6, 0.22, 90, 0x8b8782, 2, 0.08, 0);
    [-0.74, 0.74].forEach(dx => box(g, 0.12, 0.2, 90, 0x5c6168, 2 + dx, 0.15, 0));
    for (let z = -42; z < 42; z += 0.95) box(g, 2.4, 0.08, 0.3, 0x5a4330, 2, 0.1, z);
    mark(g, -2.5, 3.6, 0.5, 6.8, 0xffffff, 0.045);
    /* Cọc chữ X cảnh báo đường sắt không rào chắn */
    cyl(g, 0.08, 0.09, 3.0, 0x777d85, -1.5, 1.5, 8.0);
    [PI / 4, -PI / 4].forEach(a => { const cb = box(g, 1.5, 0.2, 0.05, 0xf8f8f8, -1.5, 3.05, 8.0); cb.rotation.y = PI / 2; cb.rotation.x = a; });
    const c = car(0x2563eb); g.add(c);
    const k = kit(g);
    k.T(explain, 0, 7.4, 0, 'ok', 15, 0.3, 12);
    return {
      cam: [-9, 12, 22, 0, 0.6, 2], zf: 0.76, dur: 12,
      update(t) {
        follow(c, [[0, -24, 3.6], [3.2, -5.2, 3.6], [6.5, -5.2, 3.6], [12, 22, 3.6]], t, 0, true);
        c.userData.brake.forEach(b => { b.visible = t > 2.4 && t < 6.5; });
        k.upd(t);
      }
    };
  };
}
S[235] = ungatedRailScene('Đường sắt không rào chắn: dừng trước vạch, quan sát hai phía; không có tàu tăng ga nhẹ qua, có tàu thì chờ ✔ → đáp án 3');
S[236] = ungatedRailScene('Giảm tốc → dừng trước vạch dừng → quan sát cả hai phía → không có tàu mới tăng ga nhẹ vượt qua: ĐÚNG ✔ → đáp án 2');

/* 237–239: Kỹ thuật lái xe số tự động */
S[237] = g => {
  env(g, { theme: 9 });
  mark(g, 0, 3.6, 28, 6.4, 0x5c4732, 0.04);
  const c = car(0x2563eb); g.add(c); const k = kit(g);
  k.T('Xe SỐ TỰ ĐỘNG đi đường trơn lầy: chuyển về SỐ THẤP (L/1/2), kết hợp phanh chân giảm tốc (không về N) ✔ → đáp án 1', 0, 7.4, 0, 'ok', 15, 0.3, 10);
  return { cam: [-6, 9.5, 20, 0, 1, 3.6], zf: 0.76, dur: 10, update(t) { R(c, 0, 10, -13, 13, 3.6, t); k.upd(t); } };
};
S[238] = sceneCockpitTech('atStart', 'Động cơ đã nổ, muốn chỉnh ghế lái: bắt buộc để cần số ở vị trí P hoặc N (số 0) đảm bảo an toàn ✔ → đáp án 1');
S[239] = sceneCockpitTech('rightFoot', 'Lái xe số tự động: KHÔNG dùng chân trái; CHÂN PHẢI điều khiển cả bàn đạp phanh và bàn đạp ga ✔ → đáp án 1');

/* 240–245: Mưa to, sương mù, chói đèn đêm, phanh mô tô, đường ổ gà */
const wx = g => {
  const A = [];
  for (let i = 0; i < 90; i++) A.push(box(g, 0.03, 0.8, 0.03, 0x9bbbe8, 0, 0, 0, bas(0x9bbbe8)));
  return (t, cx) => A.forEach((r, i) => { const u = (t * 1.6 + i * 0.37) % 1; r.position.set(cx - 14 + (i % 30), 9 - u * 9, -5 + (i % 7) * 2.4); });
};

S[240] = g => {
  env(g, { theme: 2 }); dashX(g, 0, -60, 60, 0xf2d03a, 5, 2.6);
  const rn = wx(g), k = kit(g), a = car(0x3b82f6), b = car(0xd23b2f); g.add(a, b);
  beam(b, 5, 1.8, 0xfacc15, 0.38, 0.55);
  k.T('Mưa to / sương mù: giảm tốc, giữ khoảng cách an toàn với xe trước, bật đèn sương mù & đèn chiếu gần ✔ → đáp án 2', 0, 7.4, 0, 'ok', 15, 0.3, 12);
  return { cam: [-6, 10, 22, 0, 1, 3], zf: 0.74, dur: 12, update(t) { R(a, 0, 12, -2, 12, 3.6, t); R(b, 0, 12, -12, 2, 3.6, t); rn(t, b.position.x); k.upd(t); } };
};

S[241] = g => {
  env(g, { theme: 1 }); dashX(g, 0, -60, 60, 0xf2d03a, 5, 2.6); night(g);
  const k = kit(g), a = car(0x3b82f6), b = car(0xd23b2f); g.add(a, b);
  beam(b, 9, 2.8, 0xffffff, 0.48, 0.75);
  beam(a, 5, 1.7, 0xfff3b0, 0.35, 0.55);
  k.T('Bị đèn pha xe ngược chiều gây CHÓI MẮT: giảm tốc độ, giữ vững tay lái, nhìn chếch sang lề đường bên phải ✔ → đáp án 1', 0, 7.4, 0, 'ok', 15, 0.3, 12);
  return { cam: [-6, 10, 22, 0, 1, 2], zf: 0.74, dur: 12, night: true, update(t) { R(a, 0, 12, -12, 12, 3.6, t); follow(b, [[0, 12, -3.6], [12, -12, -3.6]], t, 0, false); b.rotation.y = -PI / 2; k.upd(t); } };
};

S[242] = g => {
  env(g, { theme: 4 }); dashX(g, 0, -60, 60, 0xffffff, 5, 2.6);
  const m = moto({ rider: 0x2563eb }); g.add(m); const k = kit(g);
  cone(g, 5, 3.6);
  k.T('Mô tô giảm tốc phanh hiệu quả nhất: giảm hết ga, sử dụng ĐỒNG THỜI cả phanh sau và phanh trước ✔ → đáp án 3', 0, 7.4, 0, 'ok', 15, 0.3, 10);
  return {
    cam: [-4, 7.5, 16, 0, 1, 3.6], zf: 0.76, dur: 10,
    update(t) {
      follow(m, [[0, -14, 3.6], [4.5, 1.8, 3.6], [10, 1.8, 3.6]], t, 0, true);
      m.userData.brake.forEach(b => { b.visible = t > 2.2; });
      k.upd(t);
    }
  };
};

S[243] = g => {
  env(g, { theme: 3 }); dashX(g, 0, -60, 60, 0xffffff, 5, 2.6);
  [[-5, 3.2], [-1.5, 4.3], [2.2, 3.1], [6.0, 4.1]].forEach(([x, z]) => { cyl(g, 0.75, 0.75, 0.03, 0x1e2229, x, 0.04, z); });
  const c = car(0x2563eb); g.add(c); const k = kit(g);
  k.T('Mặt đường nhiều ổ gà: GIẢM tốc độ, về số thấp và giữ đều ga đi qua (không phóng nhanh hay đánh lái ngoặt) ✔ → đáp án 1', 0, 7.4, 0, 'ok', 15, 0.3, 10);
  return { cam: [-5, 9.5, 20, 0, 1, 3.6], zf: 0.76, dur: 10, update(t) { R(c, 0, 10, -12, 12, 3.6, t); c.position.y = Math.abs(Math.sin(t * 5)) * 0.06; k.upd(t); } };
};

S[244] = g => {
  env(g, { theme: 5 }); dashX(g, 0, -60, 60, 0xffffff, 5, 2.6);
  const rn = wx(g), k = kit(g), a = car(0x3b82f6); g.add(a);
  beam(a, 5, 1.8, 0xfacc15, 0.4, 0.55);
  k.T('Mưa to / sương mù dày không thấy đường: bật đèn gần + đèn vàng, đi chậm tìm chỗ an toàn DỪNG XE & bật đèn khẩn cấp ✔ → đáp án 1', 0, 7.4, 0, 'ok', 15, 0.3, 12);
  return { cam: [-6, 10, 22, 0, 1, 3.6], zf: 0.74, dur: 12, update(t) { follow(a, [[0, -12, 3.6], [5, -2, 4.8], [8, 3, 6.2], [12, 3, 6.2]], t, 0, true); blink(a.userData.bl, t, t > 7); blink(a.userData.br, t, t > 7); rn(t, a.position.x); k.upd(t); } };
};

S[245] = g => {
  env(g, { theme: 8 }); dashX(g, 0, -60, 60, 0xffffff, 5, 2.6);
  const rn = wx(g), k = kit(g), a = car(0x3b82f6); g.add(a);
  beam(a, 5.5, 1.8, 0xfff3b0, 0.38, 0.55);
  k.T('Lái xe trời mưa: giảm tốc tăng quan sát, không phanh gấp/tăng ga đột ngột, bật đèn chiếu gần & gạt nước phù hợp ✔ → đáp án 1', 0, 7.4, 0, 'ok', 15, 0.3, 12);
  return { cam: [-6, 10, 22, 0, 1, 3.6], zf: 0.74, dur: 12, update(t) { R(a, 0, 12, -12, 12, 3.6, t); rn(t, a.position.x); k.upd(t); } };
};

/* 246: Lùi xe quan sát 3 phía */
S[246] = g => {
  env(g, { theme: 0 }); dashX(g, 0, -60, 60, 0xffffff, 5, 2.6);
  const k = kit(g), c = car(0x3b82f6), p = person(0xd04a2a); g.add(c, p);
  k.T('Lùi xe: quan sát bên trái, bên phải và PHÍA SAU, có tín hiệu cần thiết và lùi với tốc độ chậm phù hợp ✔ → đáp án 1', 0, 7.4, 0, 'ok', 15, 0.3, 12);
  return { cam: [-6, 10, 21, 0, 1, 3.6], zf: 0.74, dur: 12, update(t) { follow(c, [[0, 8, 3.6], [3, 8, 3.6], [11, 0, 5.8]], t, 0, true); c.rotation.y = PI / 2; p.position.set(-5, 0, 7.8); walk(p, t, 2); k.upd(t); } };
};

/* 247: Khu đông dân cư nhường người đi bộ, đi đúng làn */
S[247] = g => {
  env(g, { theme: 0 }); dashX(g, 0, -60, 60, 0xf2d03a, 5, 2.6);
  K.zebra(g, 2, -6.8, 6.8, 2.8); mark(g, -0.8, 3.6, 0.45, 6.8, 0xffffff, 0.045);
  const c = car(0x2563eb), p = person(0xd0432a); g.add(c, p);
  const k = kit(g);
  k.T('Trong khu đông dân cư: giảm tốc an toàn, nhường người đi bộ, đi đúng làn & chỉ chuyển làn nơi cho phép ✔ → đáp án 3', 0, 7.4, 0, 'ok', 15, 0.3, 12);
  return {
    cam: [-6, 10, 21, 0, 1, 3], zf: 0.76, dur: 12,
    update(t) {
      follow(c, [[0, -16, 3.6], [3.5, -3.4, 3.6], [7.5, -3.4, 3.6], [12, 14, 3.6]], t, 0, true);
      p.position.set(2, 0, lerp(7.8, -6.5, seg(t, 2.5, 7.2))); p.rotation.y = PI; walk(p, t, t > 2.5 && t < 7.2 ? 6 : 0);
      k.upd(t);
    }
  };
};

/* 248–250: Cao tốc (Nhập làn qua làn tăng tốc, Ra làn giảm tốc, Dừng làn khẩn cấp) */
function expresswayScene(mode, explain) {
  return g => {
    env(g, { z0: -11, z1: 11, sidewalk: false, theme: 1 });
    K.median(g, -60, 60, 0, 1.4);
    dashX(g, 5.2, -60, 60, 0xffffff, 6, 3); dashX(g, -5.2, -60, 60, 0xffffff, 6, 3);
    solidX(g, 8.8, -60, 60, 0xf2d03a, 0.16);
    asphalt(g, 0, 11.2, 70, 4.2); /* Làn tăng tốc / giảm tốc / dừng khẩn cấp */
    barrierRail(g, -60, 60, 13.5); barrierRail(g, -60, 60, -11.2);

    const a = car(0x2563eb), b = car(0x64748b); g.add(a, b);
    if (mode === 'emerg') { cone(g, -3.5, 11.0); cone(g, -6.0, 11.0); }
    if (mode === 'exit') K.board(g, 'LỐI RA ↗', 8, 3.2, 14.2, 3.4, 1.1, '#15803d', '#fff');
    const k = kit(g);
    k.T(explain, 0, 7.6, 0, 'ok', 15, 0.3, 12);

    return {
      cam: [-6, 13, 25, 0, 0.5, 5], zf: 0.78, dur: 12,
      update(t) {
        R(b, 0, 12, -24, 26, 3.2, t);
        if (mode === 'merge') {
          follow(a, [[0, -18, 11.2], [5, -2, 11.2], [8.5, 8, 7.0], [12, 20, 7.0]], t, 0, false);
          blink(a.userData.bl, t, t < 8.5);
        } else if (mode === 'exit') {
          follow(a, [[0, -20, 3.2], [3.5, -8, 7.0], [7, 2, 11.2], [12, 16, 11.2]], t, 0, false);
          blink(a.userData.br, t, t > 2 && t < 8);
        } else {
          follow(a, [[0, 2, 11.0], [12, 2, 11.0]], t, 0, false);
          blink(a.userData.bl, t, true); blink(a.userData.br, t, true);
        }
        k.upd(t);
      }
    };
  };
}
S[248] = expresswayScene('merge', 'Nhập vào đường cao tốc: phát tín hiệu, nhường xe đang chạy trên cao tốc, chạy trên làn tăng tốc trước khi nhập làn ✔ → đáp án 1');
S[249] = expresswayScene('exit', 'Ra khỏi đường cao tốc: quan sát biển lối ra, bật xi-nhan phải chuyển dần sang phải vào làn giảm tốc trước khi ra ✔ → đáp án 1');
S[250] = expresswayScene('emerg', 'Làn dừng khẩn cấp cao tốc: CHỈ dừng khi xe gặp sự cố/khẩn cấp; cấm dừng nghỉ ngơi, chụp ảnh, vệ sinh ✘ → đáp án 1');
