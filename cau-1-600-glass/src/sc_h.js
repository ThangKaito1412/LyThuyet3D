import * as K from './kit.js';
import { kit, env } from './sc_a.js';
import { road, road2, cross, night, driver, xmark, P, policeCar, flash } from './sc_x.js';
const { THREE, PI, lerp, seg, clamp, M, box, rbox, cyl, sph, car, truck, moto, bike, person, police, walk, follow, asphalt, mark, dashX, dashZ, board, bas, blink, glow } = K;
export const S = {};
const R = (o, a, b, x0, x1, z, t) => follow(o, [[a, x0, z], [b, x1, z]], t, 0, false);
const L = (o, a, b, x0, x1, z, t) => { R(o, a, b, x0, x1, z, t); o.rotation.y = -PI / 2; };
const umb = (g, col = 0xd0432a) => { const u = new THREE.Group(); cyl(u, 0.02, 0.02, 1.2, 0x333, 0, 0.6, 0); cyl(u, 0.0, 0.8, 0.3, col, 0, 1.3, 0); g.add(u); return u; };
const rain = g => { const A = []; for (let i = 0; i < 90; i++) A.push(box(g, 0.03, 0.8, 0.03, 0x9bbbe8, 0, 0, 0, bas(0x9bbbe8))); return (t, cx) => A.forEach((r, i) => { const u = (t * 1.6 + i * 0.37) % 1; r.position.set(cx - 14 + (i % 30), 9 - u * 9, -5 + (i % 7) * 2.4); }); };
const lines = (k, arr) => arr.forEach(a => k.T(...a));

/* 73 */ S[73] = g => { road(g); const k = kit(g); const m1 = moto({ rider: 0xd0432a }), m2 = moto({ rider: 0x2a9d4a }); g.add(m1, m2); const u = umb(g); const rn = rain(g);
  lines(k, [['Trời mưa: người đi xe dùng Ô (dù) ✘', 0, 6.4, 3.6, 'no', 9, 0.3, 6], ['Mặc áo mưa + đội mũ bảo hiểm ✔', 0, 6.4, 3.6, 'ok', 9, 6.2, 12], ['Không được sử dụng ô → đáp án 3', 12, 9, 0, 'ok', 8, 8, 12]]);
  return { cam: [-6, 10, 22, 0, 1, 3], zf: 0.7, dur: 12, update(t) { m1.visible = t < 6.1; m2.visible = !m1.visible; u.visible = m1.visible; R(m1, 0, 6, -11, 11, 3.6, t); R(m2, 6.1, 12, -11, 11, 3.6, t); u.position.set(m1.position.x, 1.05, 3.4); rn(t, m1.visible ? m1.position.x : m2.position.x); k.upd(t); } }; };
/* 74 */ S[74] = g => { road(g); const k = kit(g); const m = moto({ pillion: true }); g.add(m); const b = bike(); g.add(b); const q = m.userData.pillion; q.userData.armL.rotation.x = -1.4; q.userData.armL.rotation.z = -0.5; const no = xmark(g, 0, 3.6, 5);
  lines(k, [['Người ngồi trên xe mô tô KÉO xe đạp, xe đạp điện, xe khác ✘', 0, 6.6, 3.6, 'no', 11, 0.3, 12], ['Không được phép → đáp án 2', 12, 9, 0, 'ok', 8, 5, 12]]);
  return { cam: [-6, 10, 22, 0, 1, 3], zf: 0.7, dur: 12, update(t) { R(m, 0, 12, -11, 11, 3.6, t); b.position.set(m.position.x - 2.2, 0, 3.6); b.rotation.y = PI / 2; no.visible = t > 3; no.position.set(m.position.x, 5, 3.6); k.upd(t); } }; };
/* 75 */ S[75] = g => { road(g); const k = kit(g); const m = moto({ pillion: true, helmet: 0xf1c6a0 }); g.add(m); m.userData.pillion.children.forEach(c => { }); const pc = policeCar(); g.add(pc); const po = police(); g.add(po);
  lines(k, [['Người điều khiển KHÔNG đội mũ bảo hiểm ✘', -2, 6.4, 3.6, 'no', 9, 0.3, 5], ['Người ngồi sau KHÔNG đội mũ bảo hiểm ✘', -2, 6.4, 3.6, 'no', 9, 5, 9], ['Cả hai đều bị xử phạt → đáp án 4', 4, 9, 0, 'ok', 9, 9, 13]]);
  return { cam: [-6, 10, 22, 2, 1, 3], zf: 0.7, dur: 13, update(t) { R(m, 0, 9, -11, 8, 3.6, t); if (t > 9) { m.position.x = 8; } pc.position.set(14, 0, 7.4); pc.rotation.y = -PI / 2; po.position.set(11, 0, 5.2); po.rotation.y = -PI / 2; po.visible = t > 8; flash(pc, t); k.upd(t); } }; };
/* 76 */ S[76] = g => { road(g); const k = kit(g); const m = moto({ pillion: true, helmet: 0x2a9d4a }); g.add(m); const A = ['✔ Đội mũ bảo hiểm đạt chuẩn, cài quai đúng quy cách (cả người ngồi sau)', '✘ Dùng ô (dù)', '✘ Dùng điện thoại', '✘ Dùng thiết bị âm thanh'];
  A.forEach((s, i) => k.T(s, 0, 6.6, 3.6, i ? 'no' : 'ok', 11, 0.3 + i * 3, 3.3 + i * 3)); k.T('→ đáp án 1', 12, 9, 0, 'ok', 5, 9.5, 12.5);
  return { cam: [-6, 10, 22, 0, 1, 3], zf: 0.7, dur: 12.5, update(t) { R(m, 0, 12.5, -11, 11, 3.6, t); k.upd(t); } }; };
/* 77 */ S[77] = g => {
  K.ground(g);
  asphalt(g, -24, 0, 50, 9.6);
  K.dashX(g, 0, -48, 0.5, 0xf2d03a, 4.6, 2.4);
  const ferry = K.buildFerry(g, { xPier: 5.2, rampLen: 3.4, hullLen: 18.0, hullW: 10.8, deckY: 0.72, pierY: 0.26 });
  const k = kit(g);
  const c = car(0x3b82f6), tk = truck('box', 0xd9622b), mo = moto({ col: 0xdc2626 }), p = person(0x2a7bd0), bk = bike(0x16a34a);
  [tk, c, mo, bk, p].forEach(o => { o.rotation.order = 'YXZ'; g.add(o); });
  lines(k, [
    ['Phà cập bến, hạ cầu dẫn: Xe cơ giới, máy thi công xuống TRƯỚC ✔', -6, 6.8, 0, 'info', 12, 0.3, 6.8],
    ['Sau đó mới đến xe thô sơ và người đi bộ xuống SAU ✔', -6, 6.8, 0, 'ok', 12, 7.0, 13.5],
    ['→ đáp án 2', 2, 9.2, 0, 'ok', 4.5, 10.2, 13.5]
  ]);
  const driveOff = (o, pts, t) => {
    follow(o, pts, t, 0, false);
    o.rotation.y = -PI / 2;
    o.position.y = ferry.yAt(o.position.x);
    o.rotation.x = ferry.pitchAt(o.position.x, -1);
  };
  return {
    cam: [-2.5, 13.5, 28.0, 5.5, 1.4, -0.5], zf: 0.78, dur: 13.5,
    update(t) {
      /* t=0..1.5s: cầu dẫn thủy lực hạ êm sát mặt bến; xe chờ trên boong rồi mới lăn bánh (không đi xuyên phà!) */
      const rampOpen = K.ss(clamp((t - 0.15) / 1.35, 0, 1));
      ferry.update(t, rampOpen);
      driveOff(tk, [[0, 12.6, 0], [1.7, 12.6, 0], [5.4, -14, 0], [7.2, -28, 0]], t);
      driveOff(c, [[0, 18.6, 2.0], [2.8, 18.6, 2.0], [6.2, -10, 2.0], [8.2, -24, 2.0]], t);
      driveOff(mo, [[0, 17.8, -2.0], [3.4, 17.8, -2.0], [6.8, -12, -2.0], [8.8, -24, -2.0]], t);
      driveOff(bk, [[0, 23.0, 2.0], [7.4, 23.0, 2.0], [10.8, -4, 2.0], [13.5, -16, 2.0]], t);
      driveOff(p, [[0, 22.8, -2.0], [8.0, 22.8, -2.0], [11.6, -4, -2.0], [13.5, -13, -2.0]], t);
      walk(p, t, t > 8.0 ? 5.2 : 0);
      k.upd(t);
    }
  };
};
/* 78 */ S[78] = g => { road2(g); const k = kit(g); const c = car(0x3b82f6); g.add(c); const bl = c.userData.br;
  lines(k, [['Đường nhiều làn: đi đúng làn quy định, KHÔNG chuyển làn tùy tiện', -16, 5.6, 3.6, 'info', 11, 0.3, 4], ['Khi cần chuyển: BẬT xi nhan trước', -4, 5.6, 3.6, 'info', 9, 4, 7], ['Chỉ chuyển sang làn LIỀN KỀ, tại nơi vạch cho phép → đáp án 2', 8, 5.6, 1, 'ok', 12, 7, 12]]);
  return { cam: [-8, 12, 24, 0, 0, 1], zf: 0.7, dur: 12, update(t) { follow(c, [[0, -11, 5.4], [4, -11, 5.4], [7, -4, 5.4], [9, 8, 1.8], [12, 11, 1.8]], t, 0, false); blink(c.userData.br, t, t > 4 && t < 9); k.upd(t); } }; };
/* 79 */ S[79] = g => { env(g, { theme: 4 }); [-3.6, 0, 3.6].forEach(z => dashX(g, z, -60, 60, 0xffffff, 5, 2.6)); const k = kit(g); const b = bike(), m = moto({ rider: 0xd0432a }), c = car(0xd23b2f); g.add(b, m, c);
  lines(k, [['Đường một chiều có vạch phân làn ⚠', 0, 7, 0, 'info', 9, 0.3, 3], ['Xe thô sơ: đi làn BÊN PHẢI trong cùng ✔', 0, 5.6, 5.4, 'ok', 11, 3, 8], ['Xe cơ giới, xe chuyên dùng: làn bên TRÁI ✔ → đáp án 2', 0, 5.6, 1.8, 'ok', 12, 8, 13]]);
  return { cam: [-8, 12, 24, 0, 0, 2], zf: 0.7, dur: 13, update(t) { R(b, 0, 13, -14, 12, 5.4, t); R(m, 0, 13, -18, 16, 1.8, t); R(c, 0, 13, -24, 18, -1.8, t); k.upd(t); } }; };
/* 80 */ S[80] = g => { road2(g); night(g); const k = kit(g); const a = car(0x3b82f6), b = car(0xd23b2f); g.add(a, b); const fl = K.sph(g, 0.4, 0xffffff, 0, 1.2, 0, bas(0xffffaa));
  lines(k, [['22 giờ → 5 giờ, TRONG khu đông dân cư ⚠', 0, 7, 0, 'info', 10, 0.3, 12], ['Xin vượt: chỉ báo bằng ĐÈN (nháy pha), KHÔNG dùng còi ✔', -10, 5.4, 3.6, 'ok', 12, 1, 12], ['→ đáp án 3', 10, 9, 0, 'ok', 4, 8, 12]]);
  return { cam: [-8, 10, 22, 0, 1, 2], zf: 0.7, dur: 12, night: true, update(t) { R(a, 0, 12, -5, 17, 3.6, t); R(b, 0, 12, -17, 7, 3.6, t); fl.visible = Math.floor(t * 3) % 2 === 0 && t > 2; fl.position.set(b.position.x + 2.4, 1.1, 3.6); k.upd(t); } }; };
/* 81 */ S[81] = g => { road(g); const k = kit(g); const a = car(0x3b82f6), b = car(0xd23b2f); g.add(a, b);
  lines(k, [['Xe sau xin vượt ⚠', -16, 5.4, 3.6, 'info', 6, 0.3, 3], ['Đủ điều kiện an toàn: GIẢM tốc độ, BÁO bằng xi nhan PHẢI, đi sát bên phải ✔', -4, 5.4, 3.6, 'ok', 13, 3, 12], ['→ đáp án 2', 12, 9, 0, 'ok', 4, 9, 12]]);
  return { cam: [-8, 11, 24, 0, 1, 2], zf: 0.7, dur: 12, update(t) { follow(a, [[0, -6, 3.6], [3, -2, 3.6], [5, 2, 5.2], [12, 14, 5.2]], t, 0, false); blink(a.userData.br, t, t > 2.5); follow(b, [[0, -20, 3.6], [3.5, -10, 3.6], [5.2, -5, -1.6], [8.5, 10, -1.6], [10.2, 18, 3.6], [12, 24, 3.6]], t, 0, true); k.upd(t); } }; };
/* 82 */ S[82] = g => { road(g); const k = kit(g); const a = car(0x3b82f6), b = car(0xd23b2f), o = truck('box', 0xd9622b); g.add(a, b, o);
  lines(k, [['Phía trước có xe ngược chiều: CHƯA an toàn để nhường vượt ⚠', -10, 5.6, 0, 'warn', 12, 0.3, 6], ['Bật xi nhan TRÁI báo cho xe sau biết "chưa ĐƯỢC vượt" ✔ → đáp án 1', -6, 5.6, 3.6, 'ok', 13, 6, 12]]);
  return { cam: [-8, 11, 24, 0, 1, 0], zf: 0.7, dur: 12, update(t) { R(a, 0, 12, -8, 10, 3.6, t); R(b, 0, 12, -19, -1, 3.6, t); L(o, 0, 12, 22, -12, -3.6, t); blink(a.userData.bl, t, t > 3); k.upd(t); } }; };
/* 83 */ S[83] = g => { cross(g); const k = kit(g); const c = car(0x3b82f6), o = car(0xd23b2f), p = person(0x2a7bd0), bk = bike(); g.add(c, o, p, bk);
  lines(k, [['Khi RẼ phải nhường: ① người đi bộ ② xe thô sơ ③ xe đi ngược chiều ✔', -14, 5.6, 3.6, 'warn', 14, 0.3, 12], ['→ đáp án 1', 10, 9, 0, 'ok', 4, 9, 12]]);
  return { cam: [-16, 18, 26, -3, 0, 6], zf: 0.7, dur: 12, update(t) { follow(c, [[0, -28, 3.6], [3.8, -14.8, 3.6], [7.2, -14.8, 3.6], [9.2, -5.5, 6.2], [10.6, -3.6, 14], [12, -3.6, 26]], t, 0, true); blink(c.userData.br, t, t > 2.5 && t < 10); L(o, 0, 7.5, 24, -22, -3.6, t); p.position.set(-9.6, 0, lerp(-6.5, 8.2, seg(t, 0.5, 6.8))); walk(p, t); bk.position.set(lerp(-22, 10, seg(t, 1.5, 7.0)), 0, 6.2); bk.rotation.y = PI / 2; k.upd(t); } }; };
/* 84 */ S[84] = g => { cross(g); const k = kit(g); const c = car(0x3b82f6), b = car(0xd23b2f); g.add(c, b);
  lines(k, [['① Quan sát, giữ khoảng cách với xe sau ✔', -30, 5.6, 3.6, 'info', 11, 0.3, 3.5], ['② Giảm tốc độ, ③ bật tín hiệu rẽ ✔', -22, 5.6, 3.6, 'info', 11, 3.5, 6.5], ['④ Chuyển sang làn gần hướng rẽ nhất ✔ → đáp án 2', -14, 5.6, 3.6, 'ok', 12, 6.5, 12]]);
  return { cam: [-18, 16, 26, -6, 0, 4], zf: 0.7, dur: 12, update(t) { follow(c, [[0, -28, 3.6], [5, -16, 4.8], [8.5, -6, 6.2], [12, -3.6, 22]], t, 0, true); blink(c.userData.br, t, t > 3.0); follow(b, [[0, -42, 3.6], [12, -16, 3.6]], t, 0, false); k.upd(t); } }; };
/* 85 */ S[85] = g => { road(g); const k = kit(g); const c = car(0x3b82f6), p = person(0xd04a2a); g.add(c, p); const wl = c.userData.rev || [];
  lines(k, [['LÙI xe: ① quan sát hai bên + phía sau', 0, 5.6, 3.6, 'info', 11, 0.3, 4.5], ['② Bật tín hiệu lùi (đèn lùi)', 0, 5.6, 3.6, 'info', 11, 4.5, 7.5], ['③ Chỉ lùi khi bảo đảm an toàn → đáp án 3', 0, 5.6, 3.6, 'ok', 12, 7.5, 12]]);
  return { cam: [-8, 11, 24, 0, 1, 3], zf: 0.7, dur: 12, update(t) { follow(c, [[0, 11, 3.6], [8, 11, 3.6], [12, 2, 3.6]], t, 0, false); c.rotation.y = PI / 2; p.position.set(-6, 0, 7); p.rotation.y = PI; walk(p, t); k.upd(t); } }; };
/* 86 */ S[86] = g => { road(g); const k = kit(g); const c = car(0x3b82f6); g.add(c); const bd = box(g, 3, 3, 8, 0xc8bfa8, 12, 1.5, 7); const tr = P.hill ? null : null; const no = xmark(g, 0, 3.6, 5);
  lines(k, [['Nơi tầm nhìn bị che khuất (khúc cua, đầu dốc, gầm cầu...)', -4, 6.2, 1, 'warn', 12, 0.3, 5], ['KHÔNG được lùi xe ✘ → đáp án 3', 0, 6.2, 3.6, 'no', 11, 5, 12]]);
  return { cam: [-8, 11, 24, 4, 1, 3], zf: 0.7, dur: 12, update(t) { follow(c, [[0, -10, 3.6], [4, 6, 3.6], [7, 6, 3.6], [12, -8, 3.6]], t, 0, false); c.rotation.y = PI / 2; no.visible = t > 6; no.position.set(c.position.x, 5, 3.6); k.upd(t); } }; };
