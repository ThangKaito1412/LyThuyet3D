import * as K from './kit.js';
import { applyBackdrop } from './themes.js';
const { THREE, PI, lerp, seg, ss, clamp, M, box, rbox, cyl, sph, lab, show, car, truck, bus, moto, bike, person, police, walk, follow, tree, building, lamp, sign, asphalt, ground, mark, dashX, solidX, solidZ, curb, roadX, glow, ring, median, barrierRail, blink, xichlo, wheelchair, cow, zebra, cone } = K;
export function kit(g) { const tl = []; return { tl, T(text, x, y, z, kind, w, a, b) { const s = lab(g, text, x, y, z, kind, w); tl.push([s, a, b]); return s; }, upd(t) { tl.forEach(([s, a, b]) => show(s, t, a, b)); } }; }
export function env(g, o = {}) {
  roadX(g, o);
  if (o.bare) return;
  const zFar = Math.max(Math.abs(o.z0 ?? -7.2), Math.abs(o.z1 ?? 7.2)) + 1.4;
  const idx = (window.__QNUM || 1) * 7 + 2;
  applyBackdrop(g, idx, { zFar, theme: o.theme, oneSide: o.oneSide, noRail: o.noRail, clearBands: o.clearBands });
}
const lane = (x, z, v = 8, per = 90) => t => ((x + v * t + 60) % per) - 60;
export const S = {};
const lanes = (g) => { dashX(g, 0, -60, 60, 0xffffff, 5, 2.6); };

/* 1 */ S[1] = g => { env(g, { z0: -7.2, z1: 7.2, sidewalk: false, theme: 1 }); const k = kit(g);
  box(g, 120, 0.05, 3.2, 0xb59d78, 0, 0.02, 8.8); box(g, 120, 0.05, 3.2, 0xb59d78, 0, 0.02, -8.8); mark(g, 0, 0, 120, 0.2, 0xf2d03a);
  const gl = glow(g, 120, 14.4, 0, 0, 0x2ee59d, 0.07); const g1 = glow(g, 120, 3.1, 0, 8.8, 0xff4d4d, 0.07), g2 = glow(g, 120, 3.1, 0, -8.8, 0xff4d4d, 0.07);
  const c1 = car(0x3b82f6), c2 = truck('box', 0xd9622b), c3 = car(0xf2b01e); g.add(c1, c2, c3);
  k.T('PHẦN ĐƯỜNG XE CHẠY ✔', 0, 4.8, 0, 'ok', 8, 0.5, 9); k.T('Lề đường ✘\n(không phải)', 0, 3.2, 9.2, 'no', 5, 3.5, 9); k.T('Lề đường ✘\n(không phải)', 0, 3.2, -9.2, 'no', 5, 3.5, 9);
  k.T('Mặt đường + lề đường ≠ phần đường xe chạy ⚠', 0, 9, 0, 'warn', 9, 6, 9);
  return { cam: [-6, 15, 30, 0, 0, 1], dur: 9, update(t) { gl.material.opacity = 0.25 + 0.15 * Math.sin(t * 3); g1.visible = g2.visible = t > 3.5; follow(c1, [[0, -40, 3.6], [9, 45, 3.6]], t, 0, false); follow(c2, [[0, 50, -3.6], [9, -40, -3.6]], t, 0, false); follow(c3, [[0, -55, 3.6], [9, 30, 3.6]], t, 0, false); k.upd(t); } }; };

/* 2 */ S[2] = g => { env(g, { z0: -10.8, z1: 10.8, theme: 4 }); const k = kit(g); dashX(g, 3.6, -60, 60, 0xffffff, 5, 2.6); dashX(g, -3.6, -60, 60, 0xffffff, 5, 2.6); solidX(g, 7.2, -60, 60); solidX(g, -7.2, -60, 60);
  const gs = [glow(g, 120, 3.6, 0, 5.4, 0x2ee59d, 0.07), glow(g, 120, 3.6, 0, 0, 0x4da3ff, 0.07), glow(g, 120, 3.6, 0, -5.4, 0xffb020, 0.07)];
  const c = car(0xd23b2f), c2 = car(0x3b82f6); g.add(c, c2); const ar = box(g, 0.1, 0.1, 3.6, 0xffffff, -2.5, 0.6, 5.4); ar.visible = false;
  k.T('Làn đường = một phần của phần đường xe chạy ✔', 0, 6.6, 0, 'info', 9, 0.3, 4); k.T('Chia theo CHIỀU DỌC ✔', 8, 3.2, 5.4, 'warn', 6, 3, 7); k.T('Đủ chiều rộng để xe chạy an toàn ✔', -6, 3.2, 5.4, 'ok', 7, 6, 10);
  return { cam: [0, 20, 26, 0, 0, 1], dur: 10, update(t) { gs.forEach((m, i) => { m.material.opacity = 0.15 + 0.35 * (Math.floor(t / 1.2) % 3 === i ? 1 : 0); }); follow(c, [[0, -40, 5.4], [10, 40, 5.4]], t, 0, false); follow(c2, [[0, 42, -5.4], [10, -42, -5.4]], t, 0, false); ar.visible = t > 6; ar.position.set(c.position.x + 3, 0.5, 5.4); k.upd(t); } }; };

/* 3 */ S[3] = g => { env(g, {}); const k = kit(g);
  // tunnel/bridge gauge: arch frame
  const fr = new THREE.Group(); fr.position.x = 0; g.add(fr); const mt = M(0xe6e6e6, 0.7);
  [-7.4, 7.4].forEach(z => box(fr, 1.0, 7, 1.4, 0xbdb7ad, 0, 3.5, z)); box(fr, 1.4, 1.4, 16, 0xbdb7ad, 0, 7.4, 0);
  const ol = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(0.2, 4.4, 8.6)), new THREE.LineBasicMaterial({ color: 0x00d26a })); ol.position.set(0, 2.2, 0); fr.add(ol);
  const win = glow(g, 0.1, 8.6, 0, 0, 0x00d26a); win.visible = false; const wall = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 4.4), K.bas(0x00d26a, { transparent: true, opacity: 0.18, side: THREE.DoubleSide })); wall.rotation.y = PI / 2; wall.position.set(0, 2.2, 0); g.add(wall);
  sign(g, -14, 8.2, 'ban', '4.2', 0, 3.4);
  const tr = truck('box', 0x2f9d6f); g.add(tr); const tall = truck('box', 0xc94a2a); tall.children.forEach(c => { if (c.position.y > 1.9 && c.geometry) c.position.y += 0.9; }); g.add(tall);
  k.T('KHỔ GIỚI HẠN = khoảng trống rộng × cao\n(gồm cả hàng hóa trên xe)', 0, 10.5, 0, 'info', 10, 0.3, 5); k.T('Vừa khổ → qua an toàn ✔', 0, 6.4, 0, 'ok', 7, 3.2, 6.5); k.T('Chiều cao', 0, 4.8, -5.4, 'warn', 3.2, 0.5, 9); k.T('Chiều rộng', 0, -0.6, 5.2, 'warn', 3.2, 0.5, 9); k.T('Xếp hàng quá cao ✘ không qua được', -3, 5, 0, 'no', 8, 7.5, 12);
  return { cam: [-26, 12, 24, 0, 3, 0], dur: 12, update(t) { follow(tr, [[0, -50, 3.6], [6.4, 50, 3.6]], t, 0, false); tall.visible = t > 6.6; follow(tall, [[6.6, -60, 3.6], [8.2, -10, 3.6], [12, -10, 3.6]], t, 0, true); ol.material.color.setHex(t > 6.6 ? 0xff3b3b : 0x00d26a); wall.material.color.setHex(t > 6.6 ? 0xff3b3b : 0x00d26a); k.upd(t); } }; };

/* 4 */ S[4] = g => { env(g, { z0: -9, z1: 9, theme: 4 }); const k = kit(g);
  median(g, -60, 60, 0, 1.6); solidX(g, 8.9, -60, 60); solidX(g, -8.9, -60, 60);
  box(g, 120, 0.6, 0.35, 0xcfcfcf, 0, 0.3, 5.3); mark(g, 0, 7.1, 120, 3.4, 0x8f5a2a, 0.04);
  const c1 = car(0x3b82f6), c2 = car(0xf2b01e), b = bike(); g.add(c1, c2, b); b.scale.setScalar(1);
  k.T('Dải phân cách ①: chia hai chiều xe chạy ✔', 0, 3.6, 0, 'info', 8, 0.3, 5); k.T('Dải phân cách ②: tách xe cơ giới | xe thô sơ ✔', 0, 3.6, 5.3, 'warn', 9, 5, 10); k.T('Làn xe thô sơ ✔', -14, 3, 7, 'ok', 4, 5, 10); k.T('→ Đáp án: ý 2 (đủ cả hai chức năng)', 10, 6, 0, 'ok', 8, 7, 10);
  return { cam: [-4, 18, 26, 0, 0, 1], dur: 10, update(t) { follow(c1, [[0, -50, 3.2], [10, 50, 3.2]], t, 0, false); follow(c2, [[0, 50, -3.2], [10, -50, -3.2]], t, 0, false); follow(b, [[0, -50, 7.1], [10, 20, 7.1]], t, 0, false); k.upd(t); } }; };

/* 5 */ S[5] = g => { env(g, { z0: -7.2, z1: 7.2, theme: 0 }); const k = kit(g);
  dashX(g, 0, -60, 12, 0xffffff, 5, 2.6); solidX(g, 0, 12, 60, 0xf2d03a); mark(g, 8, 3.6, 0.5, 7.2, 0xffffff, 0.035); solidX(g, 7.2, -60, 60); solidX(g, -7.2, -60, 60);
  zebra(g, 11, -7.0, 7.0, 2.8);
  const tl = K.trafficLight(g, 9.2, 8.4, -PI / 2); tl.userData.set(0);
  [-30, -16, -2].forEach(x => { mark(g, x, 3.6, 3, 0.55, 0xffffff, 0.04); mark(g, x + 1.9, 3.6, 0.9, 1.4, 0xffffff, 0.04).rotation.z = PI / 4; });
  const c = car(0x3b82f6); g.add(c); sign(g, 13, 8.5, 'cmd', '↑', -PI / 2, 3.4);
  k.T('Vạch phân chia làn đường ✔', -30, 2.8, 0, 'info', 5.5, 0.3, 3.5); k.T('Mũi tên: chỉ hướng đi ✔', -16, 2.8, 3.6, 'info', 5.5, 3.5, 6.5); k.T('Vạch dừng: chỉ vị trí dừng lại ✔', 6, 3.2, 3.6, 'ok', 6.5, 6.5, 10);
  return { cam: [-6, 16, 26, -4, 0, 2], dur: 10, update(t) { follow(c, [[0, -50, 3.6], [7, 4.6, 3.6], [10, 4.6, 3.6]], t, 0, true); c.userData.brake.forEach(b => { b.visible = t > 5.8; }); k.upd(t); } }; };

/* 6 */ S[6] = g => { env(g, { z0: -7.2, z1: 7.2, theme: 6 }); const k = kit(g); dashX(g, 0, -60, 60, 0xffffff, 5, 2.6);
  const c = car(0xd23b2f), m = moto({ rider: 0x2a7bd0 }), b = bike(), ex = truck('flat', 0xf0b429), po = police(); g.add(c, m, b, ex); po.position.set(14, 0, 9); po.rotation.y = PI; g.add(po);
  [c, m, b, ex].forEach((o, i) => o.userData.i = i);
  k.T('Xe cơ giới ✔', -30, 3.4, 3.6, 'ok', 4, 0.5, 9); k.T('Xe thô sơ ✔', -24, 3, -3.6, 'ok', 4, 1.5, 9); k.T('Xe máy chuyên dùng ✔', 0, 4.2, -3.6, 'ok', 5, 3, 9); k.T('Người ĐIỀU KHIỂN GIAO THÔNG ✘ (không phải)', 14, 4, 9, 'no', 8, 5, 9); k.T('Người điều khiển phương tiện = lái xe cơ giới + thô sơ + máy chuyên dùng ✔', 0, 8.6, 0, 'info', 11, 0.3, 4);
  return { cam: [-4, 14, 26, 0, 0, 2], dur: 9, update(t) { follow(c, [[0, -50, 3.6], [9, 40, 3.6]], t, 0, false); follow(m, [[0, -58, 3.6], [9, 32, 3.6]], t, 0, false); follow(b, [[0, -48, -5.4], [9, 18, -5.4]], t, 0, false); follow(ex, [[0, -26, -3.6], [9, 36, -3.6]], t, 0, false); po.userData.armL.rotation.z = PI / 2; po.userData.armR.rotation.z = -PI / 2; k.upd(t); } }; };

/* 7 */ S[7] = g => { env(g, { z0: -7.2, z1: 7.2, theme: 5 }); const k = kit(g); dashX(g, 0, -60, 60, 0xffffff, 5, 2.6);
  const c = car(0xd23b2f), m = moto({}), b = bike(), t2 = truck('box', 0x2f6fb0); g.add(c, m, b, t2);
  k.T('Người LÁI XE = người điều khiển xe cơ giới ✔', 0, 8, 0, 'ok', 11, 0.3, 9); k.T('✔ lái xe', -24, 3.6, 3.6, 'ok', 3, 0.6, 9); k.T('✘ không gọi là "lái xe"', -10, 3.4, -3.6, 'no', 5, 1.5, 9);
  return { cam: [-4, 14, 26, 0, 0, 2], dur: 9, update(t) { follow(c, [[0, -50, 3.6], [9, 40, 3.6]], t, 0, false); follow(m, [[0, -62, 3.6], [9, 28, 3.6]], t, 0, false); follow(t2, [[0, 40, -3.6], [9, -50, -3.6]], t, 0, false); follow(b, [[0, 22, -5.8], [9, -42, -5.8]], t, 0, false); k.upd(t); } }; };

/* 8 */ S[8] = g => { env(g, { z0: -7.2, z1: 7.2, theme: 7 }); const k = kit(g); dashX(g, 0, -60, 60, 0xffffff, 5, 2.6);
  const c = car(0xd23b2f), tr = truck('semi', 0x2f6fb0), m = moto({}), gm = K.moped({ col: 0x2b78c5, rider: 0x2a9d4a }), b = bike(), eb = bike(0xd04a2a), cyc = xichlo(); g.add(c, tr, m, gm, b, eb, cyc);
  k.T('XE CƠ GIỚI: ô tô, rơ moóc/sơ mi rơ moóc, xe 4 bánh gắn động cơ, mô tô, xe gắn máy ✔', 0, 9, 0, 'ok', 12, 0.3, 5); k.T('Xe đạp / xe đạp điện / xích lô = THÔ SƠ ✘', 0, 6, -3.6, 'no', 9, 4.5, 10); k.T('→ Ý 1 sai vì lẫn xe đạp ✘', 14, 3.5, 3.6, 'warn', 6, 7, 10);
  return { cam: [-6, 14, 28, 2, 0, 2], dur: 10, update(t) { follow(c, [[0, -50, 3.6], [10, 40, 3.6]], t, 0, false); follow(tr, [[0, -66, 3.6], [10, 24, 3.6]], t, 0, false); follow(m, [[0, -38, 1.8], [10, 46, 1.8]], t, 0, false); follow(gm, [[0, -46, 5.6], [10, 42, 5.6]], t, 0, false);
    follow(b, [[0, -40, -3.6], [10, 30, -3.6]], t, 0, false); follow(eb, [[0, -48, -3.6], [10, 24, -3.6]], t, 0, false); follow(cyc, [[0, -56, -3.6], [10, 20, -3.6]], t, 0, false); k.upd(t); } }; };

/* 9 */ S[9] = g => { env(g, { z0: -7.2, z1: 7.2 }); const k = kit(g); dashX(g, 0, -60, 60, 0xffffff, 5, 2.6);
  const b = bike(), eb = bike(0xd04a2a), cyc = xichlo(), wc = wheelchair(), cart = new THREE.Group(), cw = cow(); g.add(b, eb, cyc, wc, cart); rbox(cart, 1.6, 0.2, 2.4, 0x8a5a2c, 0, 0.9, -1.4, 0.05); [-0.9, 0.9].forEach(x => cyl(cart, 0.5, 0.5, 0.12, 0x5b3d1c, x, 0.5, -1.4, 0, PI / 2)); cw.position.z = 0.8; cw.scale.setScalar(0.9); cart.add(cw);
  const mo = moto({}); g.add(mo);
  k.T('XE THÔ SƠ: xe đạp (kể cả đạp máy, đạp điện), xích lô, xe lăn người khuyết tật, xe vật nuôi kéo ✔', 0, 9, 0, 'ok', 12, 0.3, 6); k.T('Xe gắn máy / máy chuyên dùng ✘ = cơ giới', 6, 4, 3.6, 'no', 7, 5, 10);
  return { cam: [-6, 14, 28, 2, 0, 2], dur: 10, update(t) { follow(b, [[0, -40, -3.6], [10, 30, -3.6]], t, 0, false); follow(eb, [[0, -46, -3.6], [10, 24, -3.6]], t, 0, false); follow(cyc, [[0, -54, -3.6], [10, 20, -3.6]], t, 0, false); follow(wc, [[0, -34, -6], [10, 4, -6]], t, 0, false); follow(cart, [[0, -62, -3.6], [10, 8, -3.6]], t, 0, false); follow(mo, [[0, -60, 3.6], [10, 40, 3.6]], t, 0, false); k.upd(t); } }; };

/* 10 */ S[10] = g => { env(g, { z0: -7.2, z1: 7.2 }); const k = kit(g); dashX(g, 0, -60, 60, 0xffffff, 5, 2.6);
  const A = [car(0xd23b2f), truck('box', 0x2f6fb0), moto({})], B = [bike(), xichlo(), truck('flat', 0xf0b429)]; [...A, ...B].forEach(o => g.add(o));
  k.T('① Phương tiện CƠ GIỚI đường bộ ✔', -20, 4.8, 3.6, 'info', 7, 0.5, 10); k.T('② THÔ SƠ + xe máy chuyên dùng + xe tương tự ✔', -20, 4.4, -3.6, 'info', 9, 3, 10); k.T('Cả hai ý ✔ → đáp án 3', 8, 7, 0, 'ok', 7, 6, 10);
  return { cam: [-6, 14, 28, 0, 0, 1], dur: 10, update(t) { A.forEach((o, i) => follow(o, [[0, -60 + i * -12, 3.6], [10, 40 + i * -12, 3.6]], t, 0, false)); B.forEach((o, i) => follow(o, [[0, -48 + i * -12, -3.6], [10, 30 + i * -12, -3.6]], t, 0, false)); k.upd(t); } }; };
