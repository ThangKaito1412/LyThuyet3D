import * as K from './kit.js';
import { kit, env } from './sc_a.js';
import { policeCar } from './sc_c.js';
import { cross } from './sc_x.js';
const { THREE, PI, lerp, seg, ss, clamp, M, box, rbox, cyl, sph, car, truck, bus, moto, bike, person, police, walk, follow, tree, building, lamp, sign, asphalt, mark, dashX, dashZ, solidX, curb, glow, ring, median, barrierRail, xichlo, wheelchair, cow, zebra, cone, board, trafficLight, bas, tex } = K;
export const S = {};
const road = g => { env(g, {}); dashX(g, 0, -60, 60, 0xffffff, 5, 2.6); };
const plateT = (txt, bg = '#fff') => tex(256, 128, (c, W, H) => { c.fillStyle = bg; c.fillRect(0, 0, W, H); c.strokeStyle = '#111'; c.lineWidth = 8; c.strokeRect(6, 6, W - 12, H - 12); c.fillStyle = '#111'; c.font = 'bold 50px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; const l = txt.split('\n'); l.forEach((s, i) => c.fillText(s, W / 2, H / 2 + (i - (l.length - 1) / 2) * 56)); });
function podium(g, x = 0, z = 0) {
  const pd = new THREE.Group(); pd.position.set(x, 0, z);
  cyl(pd, 0.92, 0.96, 0.48, 0xf2f4f7, 0, 0.24, 0);
  cyl(pd, 0.95, 0.95, 0.08, 0xc93b2b, 0, 0.46, 0);
  for (let i = 0; i < 4; i++) {
    const a = i * PI / 2 + PI / 4;
    const ar = box(pd, 0.48, 0.16, 0.04, 0x2a7b46, Math.sin(a) * 0.93, 0.24, Math.cos(a) * 0.93);
    ar.rotation.y = a;
  }
  g.add(pd); return pd;
}
function addBaton(po) {
  if (po.userData.baton) return;
  cyl(po.userData.armR, 0.028, 0.028, 0.54, 0xf8fafc, 0, -0.82, 0);
  cyl(po.userData.armR, 0.031, 0.031, 0.14, 0x111827, 0, -0.74, 0);
  cyl(po.userData.armR, 0.031, 0.031, 0.12, 0x111827, 0, -0.98, 0);
}

/* 31 */ S[31] = g => { road(g); const k = kit(g); const tb = box(g, 7, 0.9, 3, 0x6b4a2b, 0, 0.45, 9); const ps = [0, 1, 2, 3].map(i => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.8), new THREE.MeshBasicMaterial({ map: plateT('29A-' + (123 + i) + '.45', i % 2 ? '#fff' : '#ffe9a8'), side: THREE.DoubleSide })); m.rotation.x = -PI / 2; m.position.set(-2.4 + i * 1.6, 0.95, 9); g.add(m); return m; });
  const c = car(0x3b82f6); g.add(c); const pl = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.55), new THREE.MeshBasicMaterial({ map: plateT('29A-999.99'), side: THREE.DoubleSide })); pl.position.set(0, 0.7, -2.16); pl.rotation.y = PI; c.add(pl); const po = police(); po.position.set(12, 0, 8.5); po.rotation.y = PI; g.add(po);
  k.T('SẢN XUẤT biển số trái phép ✘', 0, 4.4, 9, 'no', 7, 0.5, 6); k.T('SỬ DỤNG – MUA – BÁN biển số trái phép ✘', -6, 6.2, 3.6, 'no', 10, 3.5, 12); k.T('Bị NGHIÊM CẤM (không có "tùy trường hợp") → đáp án 2', 4, 9, 6, 'ok', 11, 8, 12);
  return { cam: [-8, 11, 24, 2, 1, 5], dur: 12, update(t) { follow(c, [[0, -50, 3.6], [5, -4, 3.6], [7, -4, 3.6], [12, -4, 3.6]], t, 0, true); po.userData.armL.rotation.z = t > 6 ? 2.2 : 0; ps.forEach((p, i) => p.rotation.z = Math.sin(t * 2 + i) * 0.03); k.upd(t); } }; };

/* 32 */ S[32] = g => { road(g); const k = kit(g); const a = car(0xd23b2f), b = car(0x3b82f6), c = car(0xf2b01e); g.add(a, b, c); const sm = []; for (let i = 0; i < 5; i++) { const s = sph(g, 0.3, 0x666666); s.material.transparent = true; sm.push(s); }
  const moon = sph(g, 1.2, 0xfff2b0, 0, 0, 0, bas(0xfff2b0)); moon.position.set(22, 9, -8);
  k.T('LẠNG LÁCH, ĐÁNH VÕNG, RÚ GA LIÊN TỤC ✘ BỊ CẤM', -10, 6.2, 3.6, 'no', 11, 0.3, 12); k.T('Đổi tốc độ nhiều lần: không bị cấm', 14, 4.4, -3.6, 'info', 9, 3, 12); k.T('Đi sau 23 giờ: không bị cấm', 22, 11.4, -8, 'info', 8, 6, 12);
  return { cam: [-4, 13, 28, 4, 0, 1], dur: 12, update(t) { const x = -40 + (t * 6) % 80; a.position.set(x, 0, 3.6 + Math.sin(t * 2.8) * 2.4); a.rotation.y = Math.atan2(6, Math.cos(t * 2.8) * 6.7); a.rotation.z = Math.sin(t * 2.8) * 0.06; follow(b, [[0, -50, -3.6], [12, 50, -3.6]], t, 0, false); follow(c, [[0, 50, -7], [3, 10, -7], [6, 30, -7], [12, -50, -7]], t, 0, false); sm.forEach((s, i) => { const u = (t * 1.5 + i / 5) % 1; s.position.set(a.position.x - 2.4 - u * 2, 0.5 + u, a.position.z); s.scale.setScalar(0.5 + u); s.material.opacity = 0.5 * (1 - u); }); moon.visible = true; k.upd(t); } }; };

/* 33 */ S[33] = g => { K.ground(g); const k = kit(g); asphalt(g, 0, 6, 70, 8); const kinds = [['ban', '', 'BIỂN BÁO CẤM ✔'], ['warn', '', 'BIỂN BÁO NGUY HIỂM ✔'], ['cmd', '', 'BIỂN HIỆU LỆNH ✔'], ['info', 'P.123', 'BIỂN CHỈ DẪN ✔'], ['sub', '200m', 'BIỂN PHỤ ✔']]; const ps = kinds.map(([kd, tx, nm], i) => { const p = sign(g, -13 + i * 6.5, 0, kd, tx, 0, 3.6, 1.35); p.userData.i = i; k.T(`${i + 1}. ${nm}`, -13 + i * 6.5, 7.6, 0, i === 4 ? 'ok' : 'info', 6, i * 1.6 + 0.2, 14); return p; });
  const ring2 = ring(g, 0, 0, 3.4, 0xffd23c, 0.1);
  k.T('CÓ 5 NHÓM BIỂN BÁO HIỆU ĐƯỜNG BỘ → đáp án 3', 0, 12.5, 0, 'ok', 12, 9, 14);
  return { cam: [0, 6, 30, 0, 3.4, 0], zf: 0.95, dur: 14, update(t) { const i = Math.min(4, Math.floor(t / 1.6)); ring2.position.set(-13 + i * 6.5, 0.1, 0); ring2.visible = t < 8.5; ps.forEach((p, j) => { p.rotation.y = Math.sin(t * 1.2 + j) * 0.25; p.scale.setScalar(j === i && t < 8.5 ? 1.12 : 1); }); k.upd(t); } }; };

/* 34 */ S[34] = g => { env(g, {}); const k = kit(g); dashX(g, 0, -60, 60, 0xffffff, 5, 2.6); zebra(g, 0, -7.2, 7.2, 4); sign(g, -5, 8.4, 'info', '', 0, 3.4); sign(g, 5, -8.4, 'info', '', 0, 3.4);
  const c = car(0x3b82f6); g.add(c); const p = person(0xd0432a), w = wheelchair(); g.add(p, w); const ey = sph(g, 0.3, 0xffffff, 0, 2.4, 3.6);
  k.T('Quan sát', -12, 3.6, 3.6, 'info', 4, 0.5, 4); k.T('Giảm tốc độ hoặc dừng lại cho người đi bộ, xe lăn ✔', -4, 6.2, 3.6, 'ok', 11, 3.5, 12); k.T('Tăng tốc phóng nhanh qua ✘', 14, 4, 3.6, 'no', 7, 10, 12);
  return { cam: [-12, 12, 26, 0, 0, 1], zf: 0.85, dur: 12, update(t) { follow(c, [[0, -50, 3.6], [4, -9, 3.6], [5.5, -6.5, 3.6], [10, -6.5, 3.6], [12, 20, 3.6]], t, 0, true); follow(p, [[0, 0.6, 10], [10, 0.6, -10]], t, 0, false); p.rotation.y = PI; walk(p, t); follow(w, [[0, -0.8, 10], [10, -0.8, -10]], t, 0, false); ey.visible = false; k.upd(t); } }; };

/* 35 */ S[35] = g => { env(g, {}); const k = kit(g); dashX(g, 0, -60, 60, 0xffffff, 5, 2.6); const m = moto({}); g.add(m);
  [-30, -27, -24, -21].forEach((x, i) => cone(g, x, 6 + (i % 2))); sign(g, -26, 8.8, 'warn', '', 0, 3.4);
  barrierRail(g, -7, 7, 5.8); barrierRail(g, -7, 7, -5.8); sign(g, -8, 8.8, 'warn', '', 0, 3.4);
  const rain = []; for (let i = 0; i < 90; i++) { const r = box(g, 0.03, 0.7, 0.03, 0x9bbbe8, 0, 0, 0, bas(0x9bbbe8)); r.visible = false; rain.push(r); }
  k.T('Đường hẹp, vòng, quanh co, đèo dốc → GIẢM TỐC ✔', -26, 5.6, 5, 'warn', 9, 0.3, 4.5); k.T('Cầu, cống hẹp, hầm chui → GIẢM TỐC ✔', 0, 7, 6, 'warn', 9, 4.5, 8.5); k.T('Mưa, gió, đường trơn → GIẢM TỐC ✔', 22, 8, 0, 'warn', 10, 8.5, 12.5); k.T('Cả ba ý ✔ → đáp án 4', 0, 11, 0, 'ok', 7, 11.5, 14);
  return { cam: [0, 14, 30, 0, 0, 2], zf: 0.8, dur: 14, update(t) { follow(m, [[0, -40, 3.6], [4.5, -22, 3.6], [5, -10, 3.6], [8.5, 10, 3.6], [9, 14, 3.6], [14, 36, 3.6]], t, 0, false); rain.forEach((r, i) => { r.visible = t > 8; const u = (t * 1.8 + i * 0.37) % 1; r.position.set(12 + (i % 30) * 0.7, 8 - u * 8, -6 + (i % 7) * 2); r.rotation.z = 0.2; }); k.upd(t); } }; };

/* 36 & 37 */ const csgt = (g, mode) => { cross(g, { theme: mode === 36 ? 0 : 4 }); const k = kit(g); podium(g, 0, 0); const po = police(); po.position.set(0, 0.48, 0); addBaton(po); g.add(po);
  const vs = { n: car(0xd23b2f), s: car(0x3b82f6), w: car(0xf2b01e), e: truck('box', 0x2f9d6f) }; Object.values(vs).forEach(v => g.add(v)); return { k, po, vs }; };
S[36] = g => { const { k, po, vs } = csgt(g, 36); k.T('Hai tay GIANG NGANG ⚠', 0, 5.4, 0, 'info', 6, 0.3, 12); k.T('Trước & sau CSGT: DỪNG ✘', 0, 4, 18, 'no', 7, 1, 12); k.T('Phải & trái CSGT: ĐƯỢC ĐI ✔', -20, 4, 0, 'ok', 7, 1, 12); k.T('→ đáp án 4', 14, 8, 0, 'ok', 5, 8, 12);
  return { cam: [-22, 18, 28, 0, 1, 0], dur: 12, update(t) { const sway = Math.sin(t * 2.2) * 0.04; po.rotation.y = 0; po.userData.armL.rotation.z = PI / 2 + sway; po.userData.armR.rotation.z = -PI / 2 - sway; if (po.userData.headG) po.userData.headG.rotation.y = Math.sin(t * 1.1) * 0.35; follow(vs.n, [[0, -3.6, 56], [4.5, -3.6, 14.8], [12, -3.6, 14.8]], t, 0, true); follow(vs.s, [[0, 3.6, -56], [5.2, 3.6, -14.8], [12, 3.6, -14.8]], t, 0, true); follow(vs.w, [[0, -56, 3.6], [12, 50, 3.6]], t, 0, false); follow(vs.e, [[0, 56, -3.6], [12, -50, -3.6]], t, 0, false); k.upd(t); } }; };
S[37] = g => { const { k, po, vs } = csgt(g, 37); k.T('Tay phải GIƠ THẲNG ĐỨNG ⚠', 0, 6.2, 0, 'info', 7, 0.3, 12); k.T('TẤT CẢ các hướng phải DỪNG ✘', -14, 5, 14, 'no', 8, 1, 12); k.T('Trừ xe đã ở trong khu vực giao nhau → ĐƯỢC đi tiếp ✔', 8, 5, 0, 'warn', 10, 5, 12); k.T('→ đáp án 3', 18, 9, 0, 'ok', 5, 9, 12);
  return { cam: [-22, 18, 28, 0, 1, 0], dur: 12, update(t) { po.rotation.y = 0; po.userData.armR.rotation.z = PI + Math.sin(t * 2.6) * 0.04; po.userData.armL.rotation.z = 0.08; if (po.userData.headG) po.userData.headG.rotation.y = Math.sin(t * 1.3) * 0.42; follow(vs.n, [[0, -3.6, 56], [4.5, -3.6, 14.8], [12, -3.6, 14.8]], t, 0, true); follow(vs.w, [[0, -56, 3.6], [4.5, -14.8, 3.6], [12, -14.8, 3.6]], t, 0, true); follow(vs.e, [[0, 56, -3.6], [4.5, 16.0, -3.6], [12, 16.0, -3.6]], t, 0, true); follow(vs.s, [[0, 3.6, 5.5], [4.5, 3.6, -18], [12, 3.6, -54]], t, 0, true); k.upd(t); } }; };

/* 38 */ S[38] = g => { road(g); const k = kit(g); const tl = trafficLight(g, 3.2, 8.5, -PI / 2); mark(g, 1.8, 3.6, 0.5, 7.2, 0xffffff, 0.04); podium(g, 7.5, 8.6); const po = police(); po.position.set(7.5, 0.48, 8.6); po.rotation.y = -PI / 2; addBaton(po); g.add(po); const c = car(0x3b82f6); g.add(c); sign(g, -6, 8.4, 'ban', '', -PI / 2, 3.4);
  k.T('Đèn ĐỎ ✘', 3.2, 7.4, 8.5, 'no', 3.5, 0.3, 12); k.T('Hiệu lệnh CSGT: ĐƯỢC ĐI ✔', 10, 6.2, 8.6, 'ok', 6, 3, 12); k.T('Ưu tiên: ① Hiệu lệnh người điều khiển > ② đèn > ③ biển báo → đáp án 1', 0, 10, 0, 'warn', 12, 6, 12);
  return { cam: [-10, 11, 24, 2, 1, 4], dur: 12, update(t) { tl.userData.set(0); const go = t > 3.2; po.userData.armL.rotation.z = go ? PI / 2 : 0.06; po.userData.armR.rotation.z = go ? (-PI / 2 + Math.sin(t * 5) * 0.14) : PI; po.userData.armL.rotation.x = 0; if (po.userData.headG) po.userData.headG.rotation.y = go ? 0.25 : -0.15; follow(c, [[0, -42, 3.6], [2.8, -1.2, 3.6], [3.6, -1.2, 3.6], [9.5, 38, 3.6]], t, 0, true); k.upd(t); } }; };

/* 39 */ S[39] = g => { road(g); const k = kit(g); const c = car(0x3b82f6); g.add(c); sign(g, -16, 8.6, 'ban', '60', -PI / 2, 3.4); sign(g, -8, 8.6, 'ban', '30', -PI / 2, 2.6);
  [-6, -3, 0, 3, 6, 9].forEach(x => cone(g, x, 6.6)); box(g, 14, 0.12, 0.6, 0xff8c1a, 2, 0.8, 7.2); const wk = person(0xff8c1a, { helmet: 0xffd23c }); wk.position.set(4, 0, 9.6); g.add(wk);
  k.T('Biển CỐ ĐỊNH: 60 ⚠', -18, 5.6, 8.6, 'info', 4.5, 0.3, 12); k.T('Biển TẠM THỜI (thi công): 30 ✔', -6, 6.4, 8.6, 'warn', 7, 1.5, 12); k.T('Hai biển khác nhau → chấp hành BIỂN TẠM THỜI → đáp án 2', 8, 9, 3, 'ok', 11, 6, 12);
  return { cam: [-14, 10, 22, -2, 1, 5], dur: 12, update(t) { follow(c, [[0, -46, 3.6], [3.5, -18, 3.6], [6, -6, 3.6], [12, 10, 3.6]], t, 0, true); k.upd(t); } }; };

/* 40 */ S[40] = g => { road(g); const k = kit(g); const tl = trafficLight(g, 1.4, 8.4, -PI / 2); mark(g, 0, 3.6, 0.5, 7.2, 0xffffff, 0.04); zebra(g, 3.0, -7.0, 7.0, 2.6); const a = car(0xd23b2f), b = car(0x3b82f6); g.add(a, b); const p = person(0x2a9d4a); g.add(p); const bl = car(0xf2b01e); g.add(bl);
  k.T('ĐÈN VÀNG ⚠', 1.4, 7.6, 8.4, 'warn', 4.5, 3, 7); k.T('Chưa tới vạch dừng → phải DỪNG trước vạch ✔', -12, 4.6, 3.6, 'ok', 8, 4, 8); k.T('Đã qua vạch → ĐƯỢC đi tiếp ✔', 10, 4.6, 3.6, 'ok', 8, 4, 8); k.T('Vàng NHẤP NHÁY: ĐƯỢC đi nhưng quan sát, giảm tốc, nhường người đi bộ ✔', 0, 9, 0, 'warn', 12, 8, 14);
  return { cam: [-10, 11, 24, 0, 1, 3], dur: 14, update(t) { tl.userData.set(t < 3 ? 2 : t < 7 ? 1 : (Math.floor(t * 2) % 2 ? 1 : -1)); a.visible = t <= 7; b.visible = t <= 7; follow(a, [[0, -48, 3.6], [3, -18, 3.6], [5.6, -3.0, 3.6], [7, -3.0, 3.6]], t, 0, true); follow(b, [[0, -24, 3.6], [3, 1.2, 3.6], [7, 36, 3.6]], t, 0, false); bl.visible = t > 7; follow(bl, [[7, -36, 3.6], [9.6, -3.2, 3.6], [11.5, -3.2, 3.6], [14, 26, 3.6]], t, 0, true); p.visible = t > 7; follow(p, [[7, 3.0, 9.2], [11.4, 3.0, -8.5]], t, 0, false); p.rotation.y = PI; walk(p, t); k.upd(t); } }; };
