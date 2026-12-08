import * as K from './kit.js';
import { kit, env } from './sc_a.js';
import { road, road2, cross, night, ambulance, fireTruck, flash, beam, railCross, train, xmark, stations, driver, P, policeCar } from './sc_x.js';
const { THREE, PI, lerp, seg, ss, clamp, M, box, rbox, cyl, sph, car, truck, bus, moto, bike, person, police, walk, follow, tree, building, lamp, sign, asphalt, mark, dashX, dashZ, solidX, curb, glow, ring, median, barrierRail, cone, board, bas, blink } = K;
export const S = {};

/* 51 */ S[51] = g => { road2(g); [-30, -10, 10, 30].forEach(x => lamp(g, x, -8.6, PI / 2)); night(g); const k = kit(g); const c = car(0x3b82f6); g.add(c); const hi = beam(c, 16, 3.6, 0xffffff, 0.3), lo = beam(c, 7, 2.2, 0xfff3b0, 0.35, 0.7); const o = car(0xd23b2f); g.add(o); const gl = sph(g, 0.9, 0xffffff, 0, 1.2, 0, bas(0xffffff, { transparent: true, opacity: 0 })); const p = person(0x2a9d4a); p.position.set(-2, 0, 9.2); g.add(p);
  k.T('Khu đông dân cư, ĐÈN ĐƯỜNG đang sáng ⚠', 0, 7.4, 0, 'info', 9, 0.3, 12); k.T('Bật đèn PHA ✘ chói mắt người đi ngược chiều', -6, 5.6, 3.6, 'no', 9, 1, 5); k.T('CHỈ bật đèn cốt (chiếu gần) ✔ → đáp án 3', -6, 5.6, 3.6, 'ok', 10, 6, 12);
  return { cam: [-8, 10, 22, 4, 1, 2], dur: 12, night: true, update(t) { const high = t < 5.5; hi.visible = high; lo.visible = !high; follow(c, [[0, -40, 3.6], [12, 30, 3.6]], t, 0, false); follow(o, [[0, 40, -3.6], [12, -50, -3.6]], t, 0, false); o.rotation.y = -PI / 2; gl.position.set(o.position.x - 2.2, 1.2, -3.6); gl.material.opacity = high && o.position.x - c.position.x < 22 && o.position.x > c.position.x ? 0.85 : 0; p.visible = true; k.upd(t); } }; };

/* 52 */ S[52] = g => { road(g); const k = kit(g); const c = car(0x3b82f6, { cutaway: true }); g.add(c); const dr = driver(c, 0x4466aa, 0.42); dr.userData.armL.rotation.x = -2.2; const ph = box(c, 0.1, 0.18, 0.035, 0x111827, 0.22, 1.26, 0.3); const tr = truck('flat', 0x8a5a2c); g.add(tr); [-0.6, 0.2, 1.0].forEach((z, i) => { const p = person([0xd0432a, 0x2a9d4a, 0x7a4bd0][i]); p.position.set(0, 1.0, -1.2 + z * 2); tr.add(p); });
  k.T('Dùng tay cầm điện thoại khi lái xe ✘ BỊ CẤM → đáp án 1', 0, 6.4, 3.6, 'no', 11, 0.5, 6); k.T('Chở người trên thùng xe hàng: chỉ ĐƯỢC phép khi cứu nạn, thiên tai, dịch bệnh, nhiệm vụ khẩn cấp ⚠', 0, 6.4, -3.6, 'warn', 13, 6.5, 12);
  return { cam: [-7, 9.5, 20, 0, 1, 2], dur: 12, update(t) { follow(c, [[0, -34, 3.6], [6, 26, 3.6]], t, 0, false); ph.visible = true; c.visible = t < 6.2; tr.visible = t >= 6.2; follow(tr, [[6.2, -50, -3.6], [12, 40, -3.6]], t, 0, false); k.upd(t); } }; };

/* 53 */ S[53] = g => stationsScene(g, { xs: [-30, 0, 30], act: 'over', lead: true, props: [P.bridge, (g2, x) => { asphalt(g2, x, 0, 14, 120); box(g2, 14, 0.22, 18, 0x3a3e45, x, 0.09, 0); }, P.rail], texts: ['Cầu hẹp có một làn đường: CẤM vượt', 'Nơi đường giao nhau: CẤM vượt', 'Giao cắt cùng mức với đường sắt: CẤM vượt'], final: 'Cả khi gặp xe ưu tiên → đáp án 1', good: -1 });
function stationsScene(g, spec) {
  const clearBands = [];
  (spec.props || []).forEach((fn, i) => {
    const x = spec.xs[i];
    if (fn === P.rail) clearBands.push([x - 7, x + 7]);
    else if (typeof fn === 'function' && fn !== P.zebra && fn !== P.bridge && fn !== P.sgn && fn !== P.drain && fn !== P.hydrant && fn !== P.parked && fn !== P.hill) clearBands.push([x - 10, x + 10]);
  });
  road(g, clearBands.length ? { clearBands } : {});
  return stations(g, spec);
}
/* 54 */ S[54] = g => stationsScene(g, { xs: [-30, 0, 30], act: 'uturn', props: [P.zebra, P.bridge, P.rail], texts: ['Phần đường người đi bộ qua đường, cầu, đầu cầu: CẤM quay đầu', 'Cầu / gầm cầu vượt / hầm: CẤM quay đầu', 'Giao cắt đường sắt, đường hẹp, dốc, cong khuất, cao tốc, một chiều: CẤM'], final: 'Cả hai ý đều đúng → đáp án 3', good: -1 });
/* 55 */ S[55] = g => stationsScene(g, { xs: [-30, 0, 30], act: 'uturn', props: [P.zebra, P.bridge, P.rail], texts: ['Phần đường người đi bộ qua đường: CẤM quay đầu', 'Cầu, đầu cầu, đường cao tốc: CẤM quay đầu', 'Giao cắt cùng mức đường sắt, đường hẹp, đường dốc: CẤM'], final: 'Đáp án 1 (ý 2 về "quốc lộ" không đúng)', good: -1 });

/* 56 */ S[56] = g => { cross(g); const k = kit(g); const c = car(0x3b82f6), b = car(0xd23b2f); g.add(c, b);
  k.T('① Quan sát, bảo đảm khoảng cách an toàn với xe phía sau', -22, 5.4, 3.6, 'info', 10, 0.3, 3.6); k.T('② Giảm tốc độ + ③ Bật tín hiệu báo hướng rẽ', -14, 5.4, 3.6, 'info', 10, 3.6, 6.4); k.T('④ Chuyển dần sang làn gần hướng rẽ nhất', -8, 5.4, 3.6, 'info', 10, 6.4, 9); k.T('⑤ Chỉ rẽ khi an toàn, không cản trở người và xe khác', 0, 5.8, 8, 'ok', 11, 9, 14); k.T('Cả ba ý ✔ → đáp án 4', 14, 9, 0, 'ok', 7, 11, 14);
  return { cam: [-18, 18, 26, -4, 0, 4], dur: 14, update(t) { follow(c, [[0, -52, 3.6], [3.6, -28, 3.6], [6.4, -18, 3.6], [9, -10, 4.6], [10.5, -5, 6], [12, -3.6, 10], [14, -3.6, 24]], t, 0, false); blink(c.userData.bl, t, t > 4 && t < 11.5); follow(b, [[0, -70, 3.6], [6, -34, 3.6], [14, -12, 3.6]], t, 0, false); k.upd(t); } }; };

/* 57 */ S[57] = g => { env(g, {}); [-3.6, 0, 3.6].forEach(z => dashX(g, z, -60, 60, 0xffffff, 5, 2.6, 0.12)); const k = kit(g); const a = car(0x3b82f6), b = car(0xd23b2f); g.add(a, b); const bar = new THREE.Mesh(new THREE.PlaneGeometry(10, 0.5), bas(0xffd23c, { side: THREE.DoubleSide })); bar.visible = false;
  k.T('Xe xanh: bật xi nhan TRƯỚC khi chuyển làn ✔', -2, 6.2, 5.4, 'ok', 11, 0.3, 6); k.T('Xe đỏ: bật xi nhan SAU khi đã đổi làn ✘', 6, 6.2, -1.8, 'no', 11, 6.2, 12); k.T('→ đáp án 2: trước khi thay đổi làn đường', 0, 10, 0, 'ok', 9, 9, 12);
  return { cam: [-6, 15, 26, 2, 0, 1], dur: 12, update(t) { follow(a, [[0, -40, 5.4], [3.5, -8, 5.4], [4.6, -4, 1.8], [6, 12, 1.8]], t, 0, true); blink(a.userData.br, t, t > 1.4 && t < 5.6); a.visible = t < 6.1; b.visible = t >= 6.1; follow(b, [[6.1, -44, -5.4], [8.6, -20, -5.4], [9.4, -14, -1.8], [12, 10, -1.8]], t, 0, true); blink(b.userData.br, t, t > 9.3); k.upd(t); } }; };

/* 58 */ S[58] = g => stationsScene(g, { xs: [-30, 0, 30], act: 'reverse', props: [P.sgn, P.rail, (g2, x) => { const h = sph(g2, 7, 0x4f9e43, x + 3, 0, -9); h.scale.set(1, 0.9, 1); }], texts: ['Đường một chiều, khu vực cấm dừng, phần đường người đi bộ: CẤM lùi', 'Nơi đường giao nhau, giao cắt cùng mức đường sắt: CẤM lùi', 'Tầm nhìn bị che khuất, hầm, đường cao tốc: CẤM lùi'], final: 'Cả ba ý → đáp án 4', good: -1 });
/* 59 */ S[59] = g => stationsScene(g, { xs: [-30, 0, 30], act: 'park', props: [P.drain, P.hydrant, P.rail], texts: ['Miệng cống thoát nước, miệng hầm điện thoại, điện cao thế: CẤM dừng, đỗ', 'Chỗ dành riêng cho xe chữa cháy lấy nước: CẤM dừng, đỗ', 'Trong phạm vi an toàn của đường sắt: CẤM dừng, đỗ'], final: 'Cả hai ý → đáp án 3', good: -1 });

/* 60 */ S[60] = g => { road(g); const k = kit(g); const a = car(0x3b82f6), b = car(0xd23b2f); a.position.set(-9, 0, 5.92); b.position.set(10, 0, 5.1); a.rotation.y = b.rotation.y = PI / 2; g.add(a, b); const r1 = box(g, 3.4, 0.05, 0.25, 0xffd23c, -9, 0.06, 7.07, K.bas(0xffd23c)), r2 = box(g, 3.4, 0.05, 1.05, 0xff5c5c, 10, 0.06, 6.7, K.bas(0xff5c5c));
  k.T('Đỗ sát lề đường, vỉa hè bên PHẢI theo chiều đi', -2, 6, 8, 'info', 10, 0.3, 12); k.T('Bánh xe gần nhất cách lề KHÔNG QUÁ 0,25 m ✔', -9, 4, 7, 'ok', 9, 1, 12); k.T('Cách xa hơn ✘', 10, 4, 7, 'no', 5, 4, 12);
  return { cam: [0, 10, 22, 0, 0, 5], zf: 0.7, dur: 12, update(t) { k.upd(t); } }; };

/* 61 */ S[61] = g => { env(g, { z0: -5, z1: 5 }); dashX(g, 0, -60, 60, 0xffffff, 5, 2.6, 0.12); const k = kit(g); const a = car(0xd23b2f); a.position.set(10, 0, -3.4); a.rotation.y = -PI / 2; g.add(a); const b = car(0x3b82f6); g.add(b); const rl = box(g, 22, 0.05, 0.25, 0xffd23c, -1, 0.07, 0.4, K.bas(0xffd23c)); [-12, 10].forEach(x => box(g, 0.1, 0.8, 0.1, 0xffd23c, x, 0.4, 0.4)); const bad = board(g, '✘', 2.0, 4.4, 3.4, 1.6, 1.6, '#c62828', '#fff'); bad.visible = false;
  k.T('Phố hẹp: xe đã đỗ ngược chiều', 8, 5.6, -3.4, 'info', 8, 0.3, 12); k.T('Đỗ cách xe đỗ ngược chiều ít nhất 20 m ✔ → đáp án 3', -2, 6.6, 3.4, 'ok', 12, 7, 12); k.T('Đỗ gần hơn 20 m ✘', 0, 5.8, 3.4, 'no', 6, 3, 6.8);
  return { cam: [-4, 14, 24, -1, 0, 0], zf: 0.8, dur: 12, update(t) { follow(b, [[0, -44, 3.2], [3, 0, 3.4], [5.5, 0, 3.4], [7, -12, 3.2], [12, -12, 3.2]], t, 0, true); if (t > 5.4 && t < 7) b.rotation.y = -PI / 2 * 0 + PI / 2; bad.visible = t > 3.2 && t < 6.2; bad.position.set(0, 4.4, 3.4); k.upd(t); } }; };

/* 62 */ S[62] = g => stationsScene(g, { xs: [-30, 0, 30], act: 'park', props: [P.parked, P.hill, P.sgn], texts: ['Song song cùng chiều với xe khác đang dừng, đỗ: CẤM', 'Đoạn cong hoặc gần đầu dốc, tầm nhìn bị che khuất: CẤM', 'Bên trái đường một chiều: CẤM dừng, đỗ'], final: 'Ý 1 (nơi có lề rộng) KHÔNG bị cấm → đáp án 2', good: -1 });
