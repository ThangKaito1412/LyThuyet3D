import * as K from './kit.js';
import { kit, env } from './sc_a.js';
const { THREE, PI, lerp, seg, ss, clamp, M, box, rbox, cyl, sph, car, truck, bus, moto, bike, person, police, walk, follow, tree, building, lamp, sign, asphalt, mark, dashX, dashZ, solidX, curb, glow, ring, median, barrierRail, xichlo, wheelchair, cow, zebra, cone, board, trafficLight, bas, tex, blink } = K;
export const S = {};
const road2 = g => { env(g, {}); dashX(g, 0, -60, 60, 0xf2d03a, 5, 2.6, 0.14); };   // two-way, lane z=+3.6 heading +x, passing lane z=-1.6
const oneWay = g => { env(g, {}); [-3.6, 0, 3.6].forEach(z => dashX(g, z, -60, 60, 0xffffff, 5, 2.6, 0.12)); };
const waves = (g, n = 3) => Array.from({ length: n }, () => { const r = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 6, 28), bas(0xffffff, { transparent: true })); r.rotation.y = PI / 2; g.add(r); return r; });
const horn = (rs, t, o, on, y = 1.2) => rs.forEach((r, i) => { const u = (t * 1.6 + i / rs.length) % 1; r.position.set(o.position.x + 2.6 + u * 1.2, y, o.position.z); r.scale.setScalar(0.5 + u * 3.5); r.material.opacity = on ? (1 - u) * 0.9 : 0; });

/* 41 */ S[41] = g => { road2(g); const k = kit(g); const a = car(0x3b82f6), b = car(0xd23b2f); g.add(a, b); sign(g, -20, 8.8, 'ban', '60', 0, 3.4); const cam = box(g, 0.6, 0.5, 1, 0x222, 10, 5.4, 8.8); cyl(g, 0.06, 0.06, 5.4, 0x666, 10, 2.7, 8.8); const fl = sph(g, 0.5, 0xffffff, 10, 5.4, 8.1, bas(0xffffff, { transparent: true, opacity: 0 }));
  k.T('Tốc độ tối đa cho phép: 60 km/h', -20, 6.2, 8.8, 'info', 7, 0.3, 12); k.T('≤ 60 km/h ✔', -4, 4.4, 3.6, 'ok', 4, 1.5, 5); k.T('Vượt quá tốc độ ✘ — dù đường vắng hay ban đêm', 12, 7.4, 4, 'no', 11, 5.2, 12); k.T('→ đáp án 3: KHÔNG vượt quá tốc độ tối đa', 0, 10, -3, 'ok', 12, 9, 12);
  return { cam: [-8, 10, 24, 4, 1, 4], dur: 12, update(t) { follow(a, [[0, -50, 3.6], [5, -2, 3.6], [6, 8, 3.6], [12, 60, 3.6]], t, 0, false); follow(b, [[4, -60, -1.6], [7, 12, -1.6], [12, 70, -1.6]], t, 0, false); b.visible = t > 4; fl.material.opacity = t > 6.8 && t < 7.6 ? 0.9 : 0; k.upd(t); } }; };

/* 42 */ S[42] = g => { road2(g); const k = kit(g); const c = car(0x2f9d6f, { cutaway: true }); g.add(c);
  box(c, 1.54, 0.06, 2.35, 0x262b33, 0, 0.46, -0.15);
  rbox(c, 0.52, 0.14, 0.5, 0x3b4252, 0.42, 0.56, 0.2, 0.04); rbox(c, 0.52, 0.14, 0.5, 0x3b4252, -0.42, 0.56, 0.2, 0.04);
  rbox(c, 1.46, 0.15, 0.54, 0x3b4252, 0, 0.56, -0.68, 0.04); rbox(c, 1.46, 0.54, 0.12, 0x3b4252, 0, 0.9, -0.94, 0.04);
  const dr = person(0x4466aa), kid = person(0xff8a3d, { kid: true }); c.add(dr, kid);
  dr.position.set(0.42, 0.16, 0.22); dr.scale.setScalar(0.66); kid.scale.setScalar(0.76);
  dr.userData.legL.rotation.x = dr.userData.legR.rotation.x = -1.3; kid.userData.legL.rotation.x = kid.userData.legR.rotation.x = -1.3;
  const seat = new THREE.Group(); seat.position.set(-0.42, 0.64, -0.66); c.add(seat);
  rbox(seat, 0.54, 0.12, 0.5, 0x1e3a5f, 0, 0.06, 0.02, 0.04); rbox(seat, 0.52, 0.58, 0.1, 0x2563eb, 0, 0.35, -0.18, 0.04);
  [-0.24, 0.24].forEach(sx => rbox(seat, 0.08, 0.32, 0.42, 0x3b82f6, sx, 0.22, 0, 0.03));
  k.T('Trẻ DƯỚI 10 tuổi và cao DƯỚI 1,35 m ⚠', 0, 7.4, 3.6, 'info', 9, 0.3, 12); k.T('KHÔNG ngồi cùng hàng ghế với người lái ✘ (trừ xe chỉ có 1 hàng ghế)', 0, 6, 3.6, 'no', 12, 1, 5.5); k.T('Ngồi hàng sau + dùng thiết bị an toàn phù hợp ✔ → đáp án 1', 0, 6, 3.6, 'ok', 12, 5.8, 12);
  return { cam: [-6.5, 7.2, 14.5, 0, 1.1, 3.6], dur: 12, update(t) { follow(c, [[0, -28, 3.6], [12, 28, 3.6]], t, 0, false); const front = t < 5.5; kid.position.set(-0.42, front ? 0.22 : 0.36, front ? 0.22 : -0.64); seat.visible = !front; k.upd(t); } }; };

/* 43 */ S[43] = g => { oneWay(g); const k = kit(g); const slow = truck('box', 0x2f6fb0), fast = car(0xd23b2f); g.add(slow, fast); const arr = box(g, 4, 0.01, 0.8, 0xffd23c, 0, 0.05, 5.4); arr.visible = false;
  k.T('Xe đi CHẬM → đi về bên PHẢI theo chiều đi của mình', 0, 7, 5.4, 'ok', 11, 0.3, 12); k.T('Xe nhanh vượt bên TRÁI', -4, 5, 1.8, 'info', 7, 4, 12); k.T('Không đi "bất cứ bên nào" ✘', 16, 4.2, -3.6, 'no', 8, 8, 12);
  return { cam: [-8, 12, 22, 4, 0, 2], dur: 12, update(t) { follow(slow, [[0, -30, 5.4], [12, 40, 5.4]], t, 0, false); follow(fast, [[0, -60, 5.4], [3, -22, 5.4], [4, -17, 1.8], [8.8, 30, 1.8], [10.0, 38, 5.4], [12, 52, 5.4]], t, 0, true); blink(fast.userData.br, t, t > 3 && t < 4.5); blink(fast.userData.bl, t, t > 8.8 && t < 10.2); k.upd(t); } }; };

/* 44 */ S[44] = g => { oneWay(g); const k = kit(g); const a = car(0xd23b2f), b = car(0x3b82f6), bk = bike(), cy = xichlo(); g.add(a, b, bk, cy); box(g, 120, 0.02, 3.4, 0x2f6b3f, 0, 0.04, 5.4).material = M(0x2f9e5c, 1, 0, { transparent: true, opacity: 0.35 });
  k.T('Làn bên PHẢI trong cùng', 0, 3.4, 8.6, 'info', 6, 0.3, 12); k.T('Xe thô sơ', -8, 4.4, 5.4, 'warn', 4, 0.3, 12); k.T('Xe cơ giới, xe máy chuyên dùng: đi làn bên TRÁI ✔ → đáp án 2', -6, 6.8, -1.8, 'ok', 12, 2, 12);
  return { cam: [-6, 12, 24, 0, 0, 2], dur: 12, update(t) { follow(a, [[0, -50, 1.8], [12, 50, 1.8]], t, 0, false); follow(b, [[0, -60, -1.8], [12, 40, -1.8]], t, 0, false); follow(bk, [[0, -36, 5.4], [12, 30, 5.4]], t, 0, false); follow(cy, [[0, -46, 5.4], [12, 20, 5.4]], t, 0, false); k.upd(t); } }; };

/* 45 */ S[45] = g => { road2(g); const k = kit(g); const A = car(0xd23b2f), B = car(0x3b82f6); g.add(A, B); const rs = waves(g, 2);
  k.T('Xe SAU xin vượt (nháy đèn/còi)', -14, 5, 3.6, 'info', 7, 1.5, 12); k.T('Đủ điều kiện an toàn: GIẢM TỐC + tín hiệu rẽ phải + đi sát bên phải ✔', 4, 7.4, 3.6, 'ok', 12, 3.5, 12); k.T('→ đáp án 3', 22, 9, 0, 'ok', 5, 9, 12);
  return { cam: [-6, 11, 22, 4, 0, 1], dur: 12, update(t) { follow(A, [[0, -10, 3.6], [3, 4, 3.6], [4, 6, 4.2], [8, 14, 4.6], [12, 40, 4.6]], t, 0, false); blink(A.userData.br, t, t > 3 && t < 9); follow(B, [[0, -30, 3.6], [3, -12, 3.6], [4, -8, 3.6], [6, 0, -1.6], [10, 40, -1.6], [12, 60, -1.6]], t, 0, true); B.children.forEach(c => { }); horn(rs, t, B, t < 3.5 && t > 1.5, 1.4); k.upd(t); } }; };

/* 46 */ S[46] = g => { env(g, { bare: true }); building(g, -30, -44, 14, 14, 9); building(g, 10, -44, 18, 18, 9, 0xc7d3de); const k = kit(g); asphalt(g, 0, 0, 120, 14); dashX(g, 0, -60, 60, 0xffffff, 5, 2.6, 0.12); solidX(g, 0.35, -60, 60, 0xf2d03a, 0.1);
  asphalt(g, 0, -26, 120, 14); dashX(g, -26, -60, 60, 0xffffff, 5, 2.6, 0.12); K.sph(g, 0.01, 0);
  const t1 = truck('box', 0x2f6fb0), c1 = car(0xd23b2f), t2 = truck('box', 0x2f9d6f), c2 = car(0xf2b01e); g.add(t1, c1, t2, c2);
  k.T('① Mỗi chiều CHỈ 1 làn cơ giới: xe sau sang làn TRÁI → gọi là VƯỢT XE ✔', -2, 7.6, 0, 'ok', 13, 0.3, 12); k.T('② Từ 2 làn cơ giới cùng chiều trở lên: đi theo quy tắc làn, KHÔNG gọi là "vượt xe" ⚠', -2, 7.6, -26, 'warn', 13, 4, 12); k.T('→ đáp án 1', 24, 10, -12, 'ok', 5, 10, 12);
  return { cam: [-4, 26, 40, 2, 0, -12], dur: 12, update(t) { follow(t1, [[0, -20, 3.6], [12, 30, 3.6]], t, 0, false); follow(c1, [[0, -50, 3.6], [3, -20, 3.6], [4, -14, -1.6], [9.2, 27, -1.6], [10.4, 33, 3.6], [12, 44, 3.6]], t, 0, true); follow(t2, [[0, -20, -24.2], [12, 30, -24.2]], t, 0, false); follow(c2, [[0, -50, -24.2], [3, -20, -24.2], [4, -14, -27.8], [12, 50, -27.8]], t, 0, true); k.upd(t); } }; };

/* 47 */ S[47] = g => { K.ground(g); const k = kit(g); asphalt(g, 0, 0, 110, 8); box(g, 22, 0.14, 8.2, 0x8a8f96, 0, 0.08, 0); box(g, 22, 0.85, 0.35, 0xb9bec6, 0, 0.55, 4.15); box(g, 22, 0.85, 0.35, 0xb9bec6, 0, 0.55, -4.15);
  const hill = sph(g, 8, 0x4f9e43, 18, 0, -7); hill.scale.set(1, 0.9, 1); tree(g, 14, -9); tree(g, 22, -12, 1.2); sign(g, -14, 6.6, 'ban', '', -PI / 2, 3.4);
  const c = car(0xd23b2f), t1 = truck('box', 0x2f6fb0), op = truck('box', 0xf0b429); g.add(c, t1, op); const barr = board(g, 'CẤM VƯỢT', -2, 5.4, 0, 4.4, 1.3, '#c62828', '#fff', PI / 2); barr.visible = false;
  k.T('Cầu hẹp 1 làn / đường cong tầm nhìn hạn chế ⚠', 0, 8.4, 0, 'warn', 11, 0.3, 12); k.T('Xe ngược chiều bị che khuất → NGUY HIỂM ✘', 12, 6.4, 2, 'no', 10, 6, 12); k.T('KHÔNG được vượt (kể cả đường vắng, việc gấp) → đáp án 2', -10, 10, 0, 'ok', 12, 8.5, 12);
  return { cam: [-18, 14, 26, 6, 0, -1], dur: 12, update(t) { follow(t1, [[0, -34, 1.8], [12, 18, 1.8]], t, 0, false); follow(c, [[0, -48, 1.8], [4, -24, 1.8], [5, -22, -1.4], [6.4, -18, -1.8], [8, -26, 1.8], [12, -30, 1.8]], t, 0, true); follow(op, [[0, 70, -1.6], [6.2, 24, -1.6], [12, -40, -1.6]], t, 0, false); barr.visible = !!window.__REV && t > 8; k.upd(t); } }; };

/* 48 */ S[48] = g => { road2(g); const k = kit(g); const tr = truck('box', 0x2f6fb0), m = moto({ rider: 0xd0432a }); g.add(tr, m); const rs = waves(g, 3); const hd = sph(g, 0.5, 0xfff6a8, 0, 0, 0, bas(0xfff6a8, { transparent: true, opacity: 0 })); const sm = []; for (let i = 0; i < 4; i++) { const s = sph(g, 0.3, 0x777777); s.material.transparent = true; sm.push(s); }
  k.T('Muốn vượt: nháy đèn chiếu sáng phía trước HOẶC bấm còi ✔ → đáp án 3', 0, 8, 3.6, 'ok', 13, 0.3, 12); k.T('Bấm còi liên tục / rú ga liên tục ✘', 14, 5.2, 3.6, 'no', 9, 7, 12);
  return { cam: [-6, 11, 22, 4, 0, 1], dur: 12, update(t) { follow(tr, [[0, -16, 3.6], [12, 34, 3.6]], t, 0, false); follow(m, [[0, -40, 3.6], [3, -18, 3.6], [4, -14, -1.6], [8, 24, -1.6], [10, 30, 3.6], [12, 50, 3.6]], t, 0, true); hd.position.set(m.position.x + 1.4, 1.0, m.position.z); hd.material.opacity = t > 1 && t < 3.6 && Math.floor(t * 4) % 2 === 0 ? 0.9 : 0; horn(rs, t, m, t > 1 && t < 3.6 && Math.floor(t * 2) % 2 === 0, 1.6); k.upd(t); } }; };

/* 49 */ S[49] = g => { road2(g); const k = kit(g); building(g, 18, -16, 14, 12, 8, 0xe9eef2); board(g, '+ BỆNH VIỆN', 18, 9, -11.9, 7, 1.6, '#1b6b2e', '#fff');
  const c = car(0x3b82f6); g.add(c); const rs = waves(g, 3);
  const moon = sph(g, 1.6, 0xfff2b0, -20, 15, -24, bas(0xfff2b0)), sun = sph(g, 2, 0xffd23c, -20, 15, -24, bas(0xffd23c));
  [-24, 0, 24].forEach(x => lamp(g, x, -8.4, PI / 2));
  k.T('Khu đông dân cư, khu vực cơ sở khám chữa bệnh ⚠', 0, 9.5, 0, 'info', 13, 0.3, 12); k.T('05:00 – 22:00 → ĐƯỢC dùng còi ✔ → đáp án 2', -6, 6.2, 3.6, 'ok', 11, 0.5, 6); k.T('22:00 – 05:00 → KHÔNG dùng còi, chỉ dùng đèn ✘', -6, 6.2, 3.6, 'no', 11, 6.5, 12);
  return { cam: [-8, 11, 24, 4, 1, 0], dur: 12, update(t) { const isN = t > 6.3; sun.visible = !isN; moon.visible = isN; follow(c, [[0, -50, 3.6], [12, 50, 3.6]], t, 0, false); horn(rs, t, c, !isN && Math.floor(t * 1.2) % 2 === 0, 1.3); k.upd(t); } }; };

/* 50 */ S[50] = g => { road2(g); const k = kit(g); const c = car(0x3b82f6), tr = truck('box', 0x2f6fb0), kid = person(0xff8a3d, { kid: true }), c3 = car(0xf2b01e); g.add(c, tr, kid, c3); const rs = waves(g, 3); const fl = sph(g, 0.6, 0xfff6a8, 0, 0, 0, bas(0xfff6a8, { transparent: true, opacity: 0 }));
  k.T('① Tình huống có thể MẤT AN TOÀN → bấm còi báo hiệu ✔', -4, 6.2, 3.6, 'ok', 11, 0.3, 4.2); k.T('② Chuẩn bị VƯỢT XE → báo bằng còi ✔', 4, 6.2, 3.6, 'ok', 10, 4.4, 8.2); k.T('③ 22h–5h, khu đông dân cư: KHÔNG dùng còi → nháy đèn ✔', 0, 7.2, 3.6, 'warn', 13, 8.4, 12.5); k.T('Ý 1 đúng, ý 2 chỉ là điều kiện RIÊNG → đáp án 1', 22, 9.5, 0, 'ok', 11, 10.5, 12.5);
  return { cam: [-6, 11, 24, 4, 1, 1], dur: 12.5, update(t) { const s1 = t < 4.3, s2 = t >= 4.3 && t < 8.3, s3 = t >= 8.3; c.visible = s1; kid.visible = s1; tr.visible = s2; c3.visible = s2 || s3;
    follow(c, [[0, -30, 3.6], [2, -6, 3.6], [3, -4, 3.6], [4.3, 8, 3.6]], t, 0, true); follow(kid, [[0, -1.2, 11], [2, -1.2, 11], [3.2, -1.2, 1], [4.3, -1.2, -2]], t, 0, false); walk(kid, t * 2, 7);
    follow(tr, [[4.3, 4, 3.6], [8.3, 38, 3.6]], t, 0, false); follow(c3, [[4.3, -30, 3.6], [6.0, -8, 3.6], [6.6, -6, -1.6], [8.3, 30, -1.6], [8.5, -20, 3.6], [11, 6, 3.6], [12.5, 30, 3.6]], t, 0, true);
    const o = s1 ? c : c3; horn(rs, t, o, (s1 && t > 2 && t < 4) || (s2 && t > 4.6 && t < 6.2), 1.3); fl.position.set(c3.position.x + 2.4, 0.8, c3.position.z); fl.material.opacity = s3 && Math.floor(t * 3) % 2 ? 0.9 : 0; k.upd(t); } }; };
