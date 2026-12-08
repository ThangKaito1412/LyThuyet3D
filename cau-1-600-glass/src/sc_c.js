import * as K from './kit.js';
import { kit, env } from './sc_a.js';
import { carPaint, chromeMat, darkTrimMat, lampGlowMat, addLicensePlate } from './pbr.js';
const { THREE, PI, lerp, seg, ss, clamp, M, box, rbox, cyl, sph, car, truck, bus, moto, bike, person, police, walk, follow, tree, building, lamp, sign, asphalt, mark, dashX, dashZ, solidX, curb, glow, ring, median, barrierRail, xichlo, wheelchair, cow, zebra, cone, board, trafficLight, bas, tex } = K;
export const S = {};
const road = g => { env(g, {}); dashX(g, 0, -60, 60, 0xffffff, 5, 2.6); };
export function policeCar() {
  const c = car(0xf8fafc);
  const navy = carPaint(0x163d8c);
  const red = carPaint(0xdc2626);
  const trim = darkTrimMat();
  const chrome = chromeMat();
  /* Crisp Vietnamese CSGT side & hood livery stripes */
  [-0.925, 0.925].forEach(x => {
    box(c, 0.03, 0.16, 3.62, 0x163d8c, x, 0.68, -0.02, navy);
    box(c, 0.035, 0.055, 3.62, 0xdc2626, x, 0.78, -0.02, red);
  });
  box(c, 0.56, 0.03, 0.82, 0x163d8c, 0, 0.96, 1.38, navy);
  /* Front protective push-bumper / bullbar */
  box(c, 0.84, 0.06, 0.06, 0x1e2228, 0, 0.72, 2.16, trim);
  [-0.36, 0.36].forEach(x => box(c, 0.06, 0.40, 0.10, 0x1e2228, x, 0.58, 2.15, trim));
  /* Slim aerodynamic roof LED lightbar on aluminum rail */
  rbox(c, 1.24, 0.08, 0.28, 0x1e2228, 0, 1.56, -0.22, 0.03, trim);
  box(c, 0.24, 0.14, 0.26, 0xe2e8f0, 0, 1.63, -0.22, chrome);
  const r = rbox(c, 0.46, 0.14, 0.26, 0xff2020, -0.36, 1.63, -0.22, 0.04, lampGlowMat(0xff2020, 2.4));
  const b = rbox(c, 0.46, 0.14, 0.26, 0x2068ff, 0.36, 1.63, -0.22, 0.04, lampGlowMat(0x2068ff, 2.4));
  /* Blue official Vietnamese police plate */
  addLicensePlate(c, '80A-001.13', 0, 0.47, 2.16, 0, 0.48, 0.13, '#1d4ed8', '#ffffff');
  c.userData.lights = [r, b]; return c;
}
const plateTex = (txt, bg = '#fff', fg = '#111') => tex(256, 128, (c, W, H) => { c.fillStyle = bg; c.fillRect(0, 0, W, H); c.strokeStyle = '#111'; c.lineWidth = 8; c.strokeRect(6, 6, W - 12, H - 12); c.fillStyle = fg; c.font = 'bold 54px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; const l = txt.split('\n'); l.forEach((s, i) => c.fillText(s, W / 2, H / 2 + (i - (l.length - 1) / 2) * 56)); });
const plate = (g, txt, x, y, z, rotY = 0, w = 1.1) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 2), new THREE.MeshBasicMaterial({ map: plateTex(txt), side: THREE.DoubleSide })); m.position.set(x, y, z); m.rotation.y = rotY; g.add(m); return m; };
const money = (g) => { const m = box(g, 1.1, 0.12, 0.6, 0x2f9e5c); return m; };
const lic = (g) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.0), new THREE.MeshBasicMaterial({ map: tex(256, 170, (c, W, H) => { c.fillStyle = '#d7ecff'; c.fillRect(0, 0, W, H); c.strokeStyle = '#1560b8'; c.lineWidth = 8; c.strokeRect(4, 4, W - 8, H - 8); c.fillStyle = '#1560b8'; c.font = 'bold 40px system-ui'; c.textAlign = 'center'; c.fillText('GPLX', W / 2, 60); c.fillStyle = '#334'; c.fillRect(20, 80, 70, 70); c.fillRect(110, 90, 120, 12); c.fillRect(110, 120, 90, 12); }), side: THREE.DoubleSide })); g.add(m); return m; };
const bottle = (g, col = 0x6b3b12) => { const b = new THREE.Group(); cyl(b, 0.09, 0.09, 0.42, col, 0, 0.21, 0); cyl(b, 0.04, 0.05, 0.2, col, 0, 0.52, 0); g.add(b); return b; };

/* 21 */ S[21] = g => { road(g); const k = kit(g); const cs = [car(0xd23b2f), car(0x3b82f6), car(0xf2b01e)]; cs.forEach(c => g.add(c)); const pd = person(0x2a9d4a); pd.position.set(-14, 0, 9); g.add(pd);
  barrierRail(g, 14, 60, 8.2); barrierRail(g, 14, 60, -8.2); const gate = new THREE.Group(); box(gate, 0.6, 7, 0.6, 0x666, 12, 3.5, 8.5); box(gate, 0.6, 7, 0.6, 0x666, 12, 3.5, -8.5); box(gate, 0.6, 1.4, 18, 0x1b6b2e, 12, 7, 0); g.add(gate); const gbd = board(g, 'ĐƯỢC CƠ QUAN CÓ THẨM QUYỀN\nCẤP PHÉP ✔', 11.6, 7, 0, 10, 2.2, '#1b6b2e', '#fff', PI / 2);
  k.T('Đường phố, có người qua lại → ĐUA XE LÀ VI PHẠM ✘', -26, 5.5, 0, 'no', 10, 0.3, 5); k.T('Dân "ủng hộ" cũng KHÔNG hợp pháp ✘', -14, 4, 9, 'no', 8, 3, 6); k.T('Được cơ quan có thẩm quyền CẤP PHÉP ✔ → đáp án 3', 8, 11.2, 0, 'ok', 11, 6, 12);
  return { cam: [-20, 12, 25, 7, 3, 0], dur: 12, update(t) { gbd.visible = !!window.__REV; cs.forEach((c, i) => follow(c, [[0, -60 - i * 5, 2.2 + i * 1.8], [12, 50 - i * 5, 2.2 + i * 1.8]], t, 0, false)); pd.userData.armL.rotation.z = Math.sin(t * 6) * 0.6 + 2.4; pd.userData.armR.rotation.z = -Math.sin(t * 6) * 0.6 - 2.4; k.upd(t); } }; };

/* 22 */ S[22] = g => { road(g); const k = kit(g); const cs = [car(0xd23b2f), car(0x3b82f6)]; cs.forEach(c => g.add(c)); const pc = policeCar(); g.add(pc); const po = police(); po.position.set(14, 0, 9); g.add(po);
  const b1 = board(g, 'XỬ PHẠT\nHÀNH CHÍNH', 22, 6.2, 0, 4.2, 1.8, '#fff3cd', '#7a4b00'), b2 = board(g, 'HOẶC XỬ LÝ\nHÌNH SỰ', 22, 3.6, 0, 4.2, 1.8, '#ffe0e0', '#b00020'); b1.visible = b2.visible = false;
  k.T('Đua xe trái phép ✘', -20, 5.6, 3.6, 'no', 6, 0.3, 4.5); k.T('Tùy mức độ vi phạm → xử phạt hành chính hoặc xử lý hình sự ✔', 4, 8.5, 0, 'warn', 12, 5, 12);
  return { cam: [-2, 12, 30, 6, 1, 0], dur: 12, update(t) { follow(cs[0], [[0, -60, 2.4], [4.5, 8, 2.4], [8, 14, 2.4], [12, 14, 2.4]], t, 0, true); follow(cs[1], [[0, -62, 5.4], [4.5, 4, 5.4], [8, 10, 5.4], [12, 10, 5.4]], t, 0, true); follow(pc, [[0, -80, 3.8], [5, -2, 3.8], [8, 2, 3.8], [12, 2, 3.8]], t, 0, true); pc.userData.lights.forEach((l, i) => l.visible = Math.floor(t * 6 + i) % 2 === 0); b1.visible = !!window.__REV && t > 6.5; b2.visible = !!window.__REV && t > 8; k.upd(t); } }; };

/* 23-25 */ const alc = (g, mode) => { road(g); const k = kit(g); const c = car(0x3b82f6); g.add(c); const po = police(); po.position.set(0, 0, 8.4); po.rotation.y = PI; g.add(po);
  const dev = box(g, 0.3, 0.2, 0.4, 0x222, 0.6, 1.6, 8.0); dev.visible = false; const mt = box(g, 0.34, 3, 0.34, 0xff3b3b, 4, 1.5, 8.6, K.M(0xff3b3b, 0.4, 0, { emissive: 0xff3b3b, emissiveIntensity: 0.5 })); mt.visible = false; const fr = box(g, 0.5, 3.2, 0.2, 0xdddddd, 4, 1.6, 8.6, K.M(0xffffff, 0.3, 0, { transparent: true, opacity: 0.35 })); fr.visible = false;
  const pay = money(g), cd = lic(g); pay.visible = cd.visible = false; pay.position.set(8, 5, 3.6); cd.position.set(8, 6.4, 3.6); cd.rotation.y = 0;
  const bt = bottle(g, mode === 'drug' ? 0xdddddd : 0x6b3b12); bt.position.set(2.3, 1.3, 3.6); bt.visible = false; if (mode === 'drug') { bt.scale.set(0.6, 0.6, 0.6); }
  return { g, k, c, po, dev, mt, fr, pay, cd, bt }; };
S[23] = g => { const { k, c, po, dev, pay, cd, bt } = alc(g, 'drug'); k.T('Trong cơ thể có MA TÚY mà lái xe ✘', 0, 6.4, 3.6, 'no', 8, 1, 6); k.T('① Phạt tiền', 10, 5, 3.6, 'warn', 4, 5, 12); k.T('② Tước giấy phép lái xe', 10, 7.6, 3.6, 'warn', 6, 7, 12); k.T('Cả hai ý ✔ → đáp án 3', -12, 6, 3.6, 'ok', 7, 9, 12);
  return { cam: [-6, 12, 26, 2, 1, 4], dur: 12, update(t) { follow(c, [[0, -40, 3.6], [3.5, 0, 3.6], [12, 0, 3.6]], t, 0, true); bt.visible = t > 1 && t < 5; dev.visible = t > 4; pay.visible = t > 5; cd.visible = t > 7; cd.rotation.z = 0.1 * Math.sin(t * 3); po.userData.armL.rotation.x = -1.3; k.upd(t); } }; };
const meter = (g, k, c, po, dev, mt, fr, pay, cd, bt, both) => ({ cam: [-6, 12, 26, 2, 1, 4], dur: 12, update(t) { follow(c, [[0, -40, 3.6], [3.5, 0, 3.6], [12, 0, 3.6]], t, 0, true); dev.visible = t > 3.5; fr.visible = mt.visible = t > 4; const f = seg(t, 4, 7); mt.scale.y = Math.max(0.02, f); mt.position.y = 0.0 + 1.5 * f; bt.visible = t > 1 && t < 4; po.userData.armL.rotation.x = -1.3; if (both) { pay.visible = t > 7.5; cd.visible = t > 9; } k.upd(t); } });
S[24] = g => { const { k, c, po, dev, mt, fr, pay, cd, bt } = alc(g, 'alc'); k.T('Có NỒNG ĐỘ CỒN trong máu/hơi thở khi lái xe', 0, 6.4, 3.6, 'no', 9, 1, 12); k.T('→ BỊ NGHIÊM CẤM', 8, 5, 3.6, 'no', 6, 7, 12); k.T('Không có mức "nhẹ" được phép ✘', -12, 4.4, 3.6, 'warn', 8, 8.5, 12); return meter(g, k, c, po, dev, mt, fr, pay, cd, bt, false); };
S[25] = g => { const { k, c, po, dev, mt, fr, pay, cd, bt } = alc(g, 'alc'); k.T('Lái xe có NỒNG ĐỘ CỒN ✘', 0, 6.4, 3.6, 'no', 8, 1, 7.2); k.T('① Phạt tiền', 10, 5, 3.6, 'warn', 4, 7.5, 12); k.T('② Có thể tước giấy phép lái xe', 10, 7.6, 3.6, 'warn', 8, 9, 12); k.T('Cả hai ý ✔ → đáp án 3', -12, 6, 3.6, 'ok', 7, 10, 12); return meter(g, k, c, po, dev, mt, fr, pay, cd, bt, true); };

/* 26 */ S[26] = g => { road(g); const k = kit(g); const c = car(0x3b82f6, { cutaway: true }); g.add(c); const dr = person(0xd0432a), pa = person(0x7a4bd0); c.add(dr, pa); dr.position.set(0.42, 0.16, 0.22); dr.scale.setScalar(0.66); pa.position.set(-0.42, 0.16, -0.68); pa.scale.setScalar(0.66); dr.userData.legL.rotation.x = dr.userData.legR.rotation.x = pa.userData.legL.rotation.x = pa.userData.legR.rotation.x = -1.3;
  const m = moto({}); g.add(m); const b = bike(); g.add(b); const bt1 = bottle(g), bt2 = bottle(g), bt3 = bottle(g, 0x2f8a3a); g.add(bt1, bt2, bt3);
  k.T('Người ĐIỀU KHIỂN xe ô tô, mô tô, xe đạp, xe gắn máy uống rượu bia ✘ BỊ CẤM', -4, 7.2, 3.6, 'no', 12, 0.5, 7); k.T('Người được chở: KHÔNG thuộc đối tượng bị cấm theo quy định này ✔', 0, 6, -3.6, 'ok', 11, 7, 12);
  return { cam: [-6, 11, 24, 0, 1, 2], dur: 12, update(t) { follow(c, [[0, -50, 3.6], [12, 40, 3.6]], t, 0, false); follow(m, [[0, -62, 3.6], [12, 28, 3.6]], t, 0, false); follow(b, [[0, -44, -3.6], [12, 26, -3.6]], t, 0, false); bt1.position.set(c.position.x + 0.42, 1.65, 3.6); bt2.position.set(m.position.x, 2.0, 3.4); bt3.position.set(b.position.x, 1.9, -3.6); bt1.visible = bt2.visible = bt3.visible = t < 7; k.upd(t); } }; };

/* 27 */ S[27] = g => { road(g); const k = kit(g); const c = car(0x3b82f6); c.position.set(-6, 0, 8); c.rotation.y = PI / 2; g.add(c); const ow = person(0x2a9d4a); ow.position.set(-1, 0, 9.5); ow.rotation.y = PI / 2; g.add(ow);
  const kid = person(0xff8a3d, { kid: true }), nol = person(0x888888), zero = person(0xd0432a); [[kid, 3], [nol, 7], [zero, 11]].forEach(([p, x]) => { p.position.set(x, 0, 9.5); p.rotation.y = -PI / 2; g.add(p); });
  const key = cyl(g, 0.12, 0.12, 0.05, 0xf2c500, 0, 1.6, 0); const l1 = board(g, 'CHƯA ĐỦ\nTUỔI', 3, 3.4, 9.5, 2.6, 1.2, '#ffe0e0', '#b00020'), l2 = board(g, 'KHÔNG CÓ\nGPLX', 7, 3.4, 9.5, 2.6, 1.2, '#ffe0e0', '#b00020'), l3 = board(g, 'BỊ TRỪ\nHẾT 12 ĐIỂM', 11, 3.4, 9.5, 2.9, 1.2, '#ffe0e0', '#b00020'); [l1, l2, l3].forEach(l => l.visible = false);
  k.T('Giao xe cho người không đủ điều kiện ✘ BỊ NGHIÊM CẤM', 4, 7.2, 9.5, 'no', 10, 0.3, 12); k.T('Cả ba ý ✔ → đáp án 4', 4, 5.4, 9.5, 'ok', 7, 8.5, 12);
  return { cam: [4, 10, 28, 4, 1.5, 8], zf: 0.5, dur: 12, update(t) { const idx = t < 2.5 ? 0 : t < 5 ? 1 : 2; const tx = [3, 7, 11][idx]; const u = ss(seg(t, [0.3, 2.8, 5.3][idx], [2, 4.5, 7][idx])); key.position.set(lerp(-1, tx - 0.5, u), 1.6, 9.5); key.rotation.x = PI / 2; l1.visible = t > 2; l2.visible = t > 4.5; l3.visible = t > 7; ow.userData.armL.rotation.z = -1.3 * 0 + 0; k.upd(t); } }; };

/* 28 */ S[28] = g => { road(g); const k = kit(g); const ms = [moto({ rider: 0xd0432a }), moto({ rider: 0x2a9d4a }), moto({ rider: 0x7a4bd0, pillion: true })]; ms.forEach(m => g.add(m)); const po = police(); po.position.set(10, 0, 9); po.rotation.y = PI; g.add(po); const rd = person(0xb02a2a); rd.position.set(6, 0, 9.5); rd.rotation.y = PI / 2; g.add(rd);
  k.T('Lạng lách, đánh võng, rú ga liên tục ✘', -18, 5.2, 3.6, 'no', 8, 0.3, 6); k.T('Xúc phạm, cản trở, chống đối người thi hành công vụ ✘', 8, 6, 9, 'no', 10, 5, 12); k.T('Cả hai ý ✔ → đáp án 3', 0, 9, 0, 'ok', 7, 9, 12);
  return { cam: [-4, 13, 27, 4, 0, 3], dur: 12, update(t) { ms.forEach((m, i) => { const x = -40 + (t * 7 + i * 6) % 90 * 1; m.position.set(x, 0, 3.6 + Math.sin(t * 3 + i * 2) * 2.4); m.rotation.y = Math.atan2(7, Math.cos(t * 3 + i * 2) * 7.2); m.rotation.z = Math.sin(t * 3 + i * 2) * 0.35; }); rd.userData.armL.rotation.z = 2.4 + Math.sin(t * 8) * 0.4; po.userData.armR.rotation.z = -1.5; k.upd(t); } }; };

/* 29 */ S[29] = g => { K.ground(g, 0x777d84); asphalt(g, 0, 0, 60, 40); const k = kit(g); box(g, 14, 0.2, 10, 0x555b63, 0, 0.1, 0); const c = car(0xe9a823); c.rotation.y = PI / 2; c.position.set(0, 1.6, 0); g.add(c); [-3, 3].forEach(x => box(g, 0.4, 1.6, 0.4, 0xd14b4b, x, 0.8, 0.9)); box(g, 8, 0.2, 0.4, 0xd14b4b, 0, 1.6, 1.1).visible = false;
  const od = board(g, '000 123 km', 0, 2.8, 5.4, 3.2, 1.0, '#111', '#37ff6a'); const vin = board(g, 'SỐ KHUNG\nSỐ MÁY', 4, 0.9, 4.3, 2.6, 1.2, '#ddd', '#222'); const sp = []; for (let i = 0; i < 14; i++) sp.push(sph(g, 0.06, 0xffc83a, 0, 0, 0, bas(0xffc83a)));
  k.T('Cải tạo TRÁI PHÉP ✘', -6, 5.8, 0, 'no', 6, 0.3, 12); k.T('Can thiệp sai lệch đồng hồ báo quãng đường ✘', 0, 4.6, 5.4, 'no', 9, 3, 12); k.T('Cắt, hàn, tẩy xóa, đục sửa số khung, số động cơ ✘', 6, 6.8, 4.3, 'no', 10, 6, 12); k.T('Đáp án 2: gồm cả ba hành vi', -4, 9, 0, 'ok', 8, 9, 12);
  return { cam: [-10, 9, 18, 0, 1.6, 2], dur: 12, update(t) { const n = Math.max(0, 123 - Math.floor(seg(t, 3, 6) * 120)); od.visible = t > 2.5; sp.forEach((s, i) => { const u = (t * 3 + i * 0.37) % 1; s.visible = t > 6; s.position.set(4 + (Math.sin(i * 7) * 0.6) * u * 2, 0.9 + Math.cos(i * 3) * 0.3 + u * 1.2 - u * u * 1.4, 4.3 + u * 1.4); s.scale.setScalar(1 - u * 0.4); }); vin.visible = t > 5; k.upd(t); } }; };

/* 30 */ S[30] = g => { road(g); const k = kit(g); const c = car(0x8a2be2); g.add(c); const sp1 = box(c, 0.7, 0.9, 0.5, 0x111, -0.5, 1.2, -0.8), sp2 = box(c, 0.7, 0.9, 0.5, 0x111, 0.5, 1.2, -0.8); cyl(c, 0.25, 0.25, 0.1, 0x777, -0.5, 1.2, -0.52, PI / 2); cyl(c, 0.25, 0.25, 0.1, 0x777, 0.5, 1.2, -0.52, PI / 2);
  const st = box(c, 0.5, 0.2, 0.4, 0xffffff, 0, 1.75, 0, bas(0xff3bd0)); const rg = [0, 1, 2].map(i => { const r = new THREE.Mesh(new THREE.TorusGeometry(1, 0.04, 6, 30), bas(0xffffff, { transparent: true })); r.rotation.y = PI / 2; g.add(r); return r; });
  const kid = person(0xd0432a, { kid: true }); kid.position.set(-8, 0, 9.4); kid.rotation.y = PI / 2; g.add(kid); const st1 = []; for (let i = 0; i < 3; i++) st1.push(sph(g, 0.14, 0x777777));
  k.T('Âm thanh, ánh sáng lắp trên xe gây mất trật tự ✘', -2, 6.4, 3.6, 'no', 10, 0.3, 6); k.T('Ném gạch, đá vào phương tiện; cản trở giao thông ✘', -4, 5.2, 9.4, 'no', 11, 5, 12); k.T('Cả hai ý ✔ → đáp án 3', 8, 8, 0, 'ok', 7, 9, 12);
  return { cam: [-8, 12, 26, 0, 1.4, 4], dur: 12, update(t) { follow(c, [[0, -40, 3.6], [12, 40, 3.6]], t, 0, false); st.material = bas(Math.floor(t * 6) % 2 ? 0xff3bd0 : 0x3bf0ff); rg.forEach((r, i) => { const u = (t * 1.2 + i / 3) % 1; r.position.set(c.position.x, 1.2, 3.6); r.scale.setScalar(1 + u * 5); r.material.opacity = (1 - u) * (t < 6 ? 0.8 : 0); }); kid.userData.armL.rotation.x = -2 + Math.sin(t * 8) * 0.5; st1.forEach((s, i) => { const u = ((t - 5) * 1.0 + i / 3) % 1; s.visible = t > 5 && t < 12; s.position.set(-8 + u * 6, 1.8 + Math.sin(u * PI) * 2.5, 9.4 - u * 5.6); }); k.upd(t); } }; };
