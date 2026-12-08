import * as K from './kit.js';
const { asphalt, THREE, PI, box, rbox, cyl, sph, mark, barrierRail, tree, building, lamp, board, zebra, person, M, bas, ss, cow, bike, trafficLight } = K;
const G = () => new THREE.Group();
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const flat = (g, x0, x1, z0, z1, c, y = 0.04, op) => { const m = mark(g, (x0 + x1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0), Math.abs(z1 - z0), c, y); if (op != null) { m.material.transparent = true; m.material.opacity = op; } return m; };
const water = (g, x0, x1, z0, z1) => { flat(g, x0, x1, z0, z1, 0x3b8fd8, 0.07); for (let i = 0; i < 16; i++) { const zz = z0 + Math.random() * (z1 - z0), xx = x0 + 1 + Math.random() * Math.max(0.1, x1 - x0 - 4); flat(g, xx, xx + 1.5 + Math.random() * 1.5, zz, zz + 0.08, 0xbfe3ff, 0.08, 0.7); } };
const cone = (g, x, z) => { const c = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.8, 14), M(0xff6a1a)); c.position.set(x, 0.4, z); g.add(c); const b = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.12, 14), M(0xffffff)); b.position.set(x, 0.42, z); g.add(b); box(g, 0.6, 0.04, 0.6, 0x333, x, 0.02, z); return c; };
const stripes = (g, w, h, d, x, y, z, n = 6) => { box(g, w, h, d, 0xf2c200, x, y, z); const s = w / n; for (let i = 0; i < n; i += 2) box(g, s, h + 0.02, d + 0.02, 0x222222, x - w / 2 + s * (i + 0.5), y, z); };
const textFlat = (g, text, x, z, w, h, bg, fg, y = 0.07) => { const c = document.createElement('canvas'); c.width = 256; c.height = Math.round(256 * h / w); const q = c.getContext('2d'); if (bg) { q.fillStyle = bg; q.fillRect(0, 0, c.width, c.height); } q.fillStyle = fg; q.font = `bold ${c.height * 0.7}px sans-serif`; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(text, c.width / 2, c.height / 2 + 4); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true })); m.rotation.x = -PI / 2; m.position.set(x, y, z); g.add(m); return m; };
const gantry = (g, x, labels, bg = '#fff', fg = '#d32020', w = 2.2) => { [-8.2, 8.2].forEach(z => cyl(g, 0.16, 0.16, 6.6, 0x777d85, x, 3.3, z)); box(g, 0.3, 0.3, 16.8, 0x777d85, x, 6.5, 0); labels.forEach(([t, z, b2, f2, ww], i) => board(g, t, x + (i - (labels.length - 1) / 2) * 2.6, 5.1, z, ww || w, ww ? ww * 0.7 : w * 0.8, b2 || bg, f2 || fg, 0)); };
const median = (g, x0, x1) => { box(g, x1 - x0, 0.8, 0.55, 0xb9bec6, (x0 + x1) / 2, 0.4, 0); };
const fence = (g, x0, x1, z) => { for (let x = x0; x <= x1; x += 3) cyl(g, 0.05, 0.05, 1.5, 0x666b73, x, 0.75, z); box(g, x1 - x0, 1.2, 0.03, 0x9aa0a8, (x0 + x1) / 2, 0.8, z).material.transparent = true; };
const curbRed = (g, x0, x1, z = 7.7) => { for (let x = x0; x < x1; x += 1) box(g, 1, 0.02, 1.0, (Math.floor(x) % 2 ? 0xd32020 : 0xffffff), x + 0.5, 0.19, z); };
const house = (g, x, z, w, h, d, c) => building(g, x, z, w, h, d, c);
const E = {};
/* ---- cầu / sông / phà / vực ---- */
E.bridge = (g, c, p = {}) => {
  if (p.arch) {
    /* Cầu vồng cao che khuất tầm nhìn (Câu 376, 400): mặt cầu cong vồng cao H=2.85m bắc qua sông */
    const x0 = 0.0, x1 = 15.0, span = x1 - x0, H = 2.85, segs = 18;
    const yAt = x => (x > x0 && x < x1) ? H * Math.pow(Math.sin(PI * (x - x0) / span), 1.35) : 0;
    const pitch = x => {
      if (x <= x0 + 0.1 || x >= x1 - 0.1) return 0;
      const u = (x - x0) / span;
      const dy = H * 1.35 * Math.pow(Math.sin(PI * u), 0.35) * Math.cos(PI * u) * (PI / span);
      return -Math.atan(dy);
    };
    water(g, x0 + 1.8, x1 - 1.8, -30, 30);
    /* Hai mố cầu bê tông hai bờ */
    box(g, 2.2, 1.4, 16.4, 0x8b9098, x0 + 0.9, 0.5, 0);
    box(g, 2.2, 1.4, 16.4, 0x8b9098, x1 - 0.9, 0.5, 0);
    /* Mặt cầu cong theo từng nhịp + lan can cong + vòm đá bên dưới */
    for (let i = 0; i < segs; i++) {
      const xa = x0 + (span * i) / segs, xb = x0 + (span * (i + 1)) / segs;
      const xm = (xa + xb) / 2, ya = yAt(xa), yb = yAt(xb), ym = (ya + yb) / 2;
      const segL = Math.hypot(xb - xa, yb - ya) + 0.06, ang = Math.atan2(yb - ya, xb - xa);
      const deck = box(g, segL, 0.42, 14.8, 0x3b4048, xm, ym - 0.18, 0);
      deck.rotation.z = ang;
      /* Lề bê tông & lan can cầu hai bên */
      [-7.25, 7.25].forEach(z => {
        const curb = box(g, segL, 0.56, 0.55, 0x9aa2ac, xm, ym + 0.14, z);
        curb.rotation.z = ang;
        const rail = box(g, segL, 0.14, 0.16, 0xe2e8f0, xm, ym + 0.86, z);
        rail.rotation.z = ang;
      });
      if (i % 2 === 0) {
        const dash = box(g, segL * 0.65, 0.04, 0.18, 0xf8fafc, xm, ym + 0.05, 0);
        dash.rotation.z = ang;
        [-7.25, 7.25].forEach(z => cyl(g, 0.06, 0.06, 0.85, 0x64748b, xm, ym + 0.42, z));
      }
      /* Vách thành vòm tạo cảm giác khối cầu vồng đặc chắc chắn che khuất tầm nhìn phía bên kia */
      if (ym > 0.35) {
        const wallH = Math.max(0.4, ym - 0.35);
        [-7.2, 7.2].forEach(z => box(g, (xb - xa) + 0.04, wallH, 0.48, 0x7c8490, xm, wallH / 2 + 0.05, z));
      }
    }
    /* Vòm thép/bê tông nổi bật hai mép cầu */
    [-7.35, 7.35].forEach(z => {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(span / 2 - 1.2, 0.24, 10, 36, PI), M(0x64748b));
      arch.scale.y = (H - 0.3) / (span / 2 - 1.2);
      arch.position.set((x0 + x1) / 2, 0.05, z);
      g.add(arch);
    });
    /* Xe đi ngược chiều phía bên kia đỉnh dốc minh họa khuất tầm nhìn */
    const opp = c.V.car2();
    opp.rotation.order = 'YXZ';
    opp.rotation.y = -PI / 2;
    g.add(opp);
    return {
      bare: true, nodash: true, yAt, pitch,
      upd(t, lt) {
        const ox = 16.5 - clamp(lt / 3.8, 0, 1) * 14.5;
        opp.position.set(ox, yAt(ox), -3.6);
        opp.rotation.x = -pitch(ox);
      }
    };
  }
  const x0 = 3, x1 = 13, hw = p.narrow ? 5.3 : 7.4; water(g, x0, x1, 8.2, 30); water(g, x0, x1, -30, -8.2);
  box(g, x1 - x0, 0.25, 16.6, 0x8d9299, (x0 + x1) / 2, -0.06, 0).material.color.set(0x8d9299); barrierRail(g, x0, x1, hw); barrierRail(g, x0, x1, -hw);
  if (p.narrow) { box(g, x1 - x0, 0.9, 0.5, 0xb9bec6, (x0 + x1) / 2, 0.45, hw + 0.4); box(g, x1 - x0, 0.9, 0.5, 0xb9bec6, (x0 + x1) / 2, 0.45, -hw - 0.4); flat(g, x0, x1, hw + 0.1, 7.2, 0x8d9299, 0.06); flat(g, x0, x1, -7.2, -hw - 0.1, 0x8d9299, 0.06); stripes(g, 1.2, 0.5, 0.4, x0, 0.25, hw); stripes(g, 1.2, 0.5, 0.4, x0, 0.25, -hw); }
  let leaf = null, boom = null, boat = null;
  if (p.leaf) { leaf = G(); leaf.position.set(x1 - 5, 0.1, 0); box(leaf, 5, 0.25, 14.4, 0x9a9fa6, 2.5, 0, 0); g.add(leaf); box(g, 0.6, 3.4, 16.8, 0x8d9299, x1 - 5.2, 1.7, 0).visible = false;
    boom = G(); boom.position.set(1.2, 1.3, 8.2); box(boom, 0.15, 0.15, 7, 0xffffff, 0, 0, -3.5); [-1, -3, -5].forEach(z => box(boom, 0.16, 0.16, 0.8, 0xd32020, 0, 0, z)); g.add(boom); cyl(g, 0.15, 0.15, 1.3, 0x777, 1.2, 0.65, 8.2);
    boat = G(); box(boat, 3.2, 0.7, 7, 0xffffff, 0, 0.25, 0); box(boat, 2.2, 1.2, 2.5, 0xd32020, 0, 1.0, 1); box(boat, 0.3, 3.2, 0.3, 0x555, 0, 2, -1); boat.position.set(x1 - 2.5, 0.1, -14); g.add(boat); }
  return { bare: true, upd(t, lt) { if (leaf) { const up = 1 - ss(clamp((lt - 1.8) / 0.65)); leaf.rotation.z = up * 0.78; boom.rotation.x = 1.32 * ss(clamp((lt - 2.25) / 0.5)); boat.position.z = -14 + clamp((lt - 0.15) / 2.0) * 28; } } }; };
E.ferry = g => {
  const f = K.buildFerry(g, { xPier: 6.5, rampLen: 3.2, hullLen: 16.0, hullW: 11.4, deckY: 0.72, pierY: 0.24, rampDown: true });
  return { bare: true, upd(t) { f.update(t, 1); } };
};
E.cliff = (g, c, p = {}) => {
  const sd = p.side || 'R';
  if (sd === 'A') {
    /* Kè, vực sâu / bờ sông ngay PHÍA TRƯỚC hướng xe chạy (+X) */
    box(g, 52, 0.24, 60, 0x2b7de0, 30.8, 0.12, 0);
    for (let i = 0; i < 18; i++) box(g, 0.14, 0.02, 2.2 + (i % 3) * 0.9, 0xcbe7ff, 7 + (i * 1.3) % 18, 0.25, -14 + (i * 4.7) % 28);
    box(g, 0.85, 0.72, 17.2, 0x94a3b8, 4.55, 0.36, 0);
    for (let z = -6.4; z <= 6.4; z += 1.6) {
      cyl(g, 0.07, 0.07, 1.15, 0xf8fafc, 4.15, 0.58, z);
      cyl(g, 0.075, 0.075, 0.36, 0xd32020, 4.15, 0.96, z);
    }
    box(g, 0.12, 0.18, 13.2, 0xd32020, 4.15, 0.85, 0);
    return { bare: true };
  }
  const s = sd === 'L' ? -1 : 1;
  const xMin = sd === 'L' ? 0.6 : -18;
  water(g, xMin, 24, Math.min(s * 7.8, s * 28), Math.max(s * 7.8, s * 28));
  box(g, 24 - xMin, 0.58, 0.5, 0x94a3b8, (xMin + 24) / 2, 0.24, s * 7.55);
  for (let x = Math.max(-12, xMin + 0.8); x <= 20; x += 2.4) {
    cyl(g, 0.065, 0.065, 1.05, 0xf8fafc, x, 0.52, s * 7.25);
    cyl(g, 0.07, 0.07, 0.32, 0xd32020, x, 0.86, s * 7.25);
  }
  return { bare: true };
};
/* ---- cảnh báo mặt đường ---- */
E.curve = (g) => { [5, 7.2, 9.4, 11.6].forEach(x => board(g, '❯', x, 1.6, -8.2, 1.3, 1.3, '#d32020', '#fff')); barrierRail(g, 4, 12, -8.0); return { side: true, upd(t, lt, car) { if (lt > 1.7 && lt < 2.9) { car.rotation.order = 'YXZ'; car.rotation.z = 0.13; } } }; };
E.wet = (g) => { flat(g, 2, 13, -7.2, 7.2, 0x4aa3ff, 0.05, 0.32); [[4, 2.8, 1.3], [7, 5.2, 1.0], [9.5, -3, 1.2], [11, 4.4, 0.9], [5.5, -4.8, 1.0]].forEach(([x, z, r]) => cyl(g, r, r, 0.02, 0x7cc4ff, x, 0.06, z)); flat(g, 3, 8, 3.3, 3.45, 0x1a1a1a, 0.07); flat(g, 4, 9, 4.0, 4.15, 0x1a1a1a, 0.07);
  const rain = []; for (let i = 0; i < 90; i++) { const r = box(g, 0.03, 0.8, 0.03, 0xcfe6ff, -12 + Math.random() * 26, Math.random() * 12, -10 + Math.random() * 22); r.userData.o = Math.random() * 12; rain.push(r); }
  return { upd(t) { rain.forEach(r => { r.position.y = ((r.userData.o - t * 14) % 12 + 12) % 12; }); } }; };
E.shoulder = (g) => { flat(g, 2, 12, 7.2, 10.5, 0x7a6a52, 0.05); [[3.5, 8.6], [6.5, 9.3], [9.8, 8.4]].forEach(([x, z]) => cyl(g, 0.9, 0.9, 0.03, 0x1c1710, x, 0.07, z)); for (let i = 0; i < 9; i++) { const b = box(g, 0.5 + Math.random() * 0.5, 0.25, 0.4, 0x8b8279, 2.5 + Math.random() * 9, 0.14, 7.5 + Math.random() * 2.6); b.rotation.set(Math.random(), Math.random(), Math.random()); } [2, 6, 10].forEach(x => cone(g, x, 7.0)); flat(g, 2, 12, 6.7, 7.2, 0x5a4a38, 0.06); return {}; };
E.works = (g) => { flat(g, 5, 9.5, 3.4, 7.2, 0x5b4a3a, 0.05); for (let x = 1; x <= 12; x += 1.3) cone(g, x, 2.0); [[0, 1.6], [0.0, 4.6]].forEach(([x, z]) => 0); stripes(g, 2.4, 0.9, 0.2, 0.2, 0.7, 4.2, 6); stripes(g, 2.4, 0.9, 0.2, 12.4, 0.7, 4.2, 6);
  const ex = G(); ex.position.set(9.8, 0, 8.6); box(ex, 3, 0.6, 1.4, 0x333333, 0, 0.3, 0); box(ex, 1.6, 1.2, 1.4, 0xf2c200, 0, 1.2, 0); const arm = box(ex, 3, 0.35, 0.35, 0xf2c200, -2.0, 2.0, 0); arm.rotation.z = 0.5; g.add(ex);
  const pile = new THREE.Mesh(new THREE.ConeGeometry(1.1, 1.2, 14), M(0xc9a66b)); pile.position.set(5.5, 0.6, 8.4); g.add(pile);
  const w1 = person(0xff8a00, { helmet: 0xffd400 }), w2 = person(0xff8a00, { helmet: 0xffd400 }); w1.position.set(6, 0, 5.6); w2.position.set(7.8, 0, 6.2); g.add(w1, w2);
  return { upd(t) { K.walk(w1, t, 3); K.walk(w2, t + 1, 3); } }; };
E.rock = (g) => { const sl = box(g, 12, 0.5, 8, 0x8a6a4a, 7, 2.2, -12.4); sl.rotation.x = 0.75; const rocks = [0, 1, 2, 3].map(i => { const r = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 0), M(0x7d7d7d)); g.add(r); return r; });
  for (let i = 0; i < 6; i++) { const r = new THREE.Mesh(new THREE.IcosahedronGeometry(0.25 + Math.random() * 0.2, 0), M(0x777777)); r.position.set(2 + Math.random() * 9, 0.2, -7.9 - Math.random() * 0.6); g.add(r); }
  return { upd(t) { rocks.forEach((r, i) => { const p = (t * 0.4 + i * 0.27) % 1; r.position.set(3 + i * 2.4, 5 * (1 - p) + 0.45, -15.2 + p * 7.2); r.rotation.set(t * 3 + i, t * 2, 0); }); } }; };
E.gravel = (g) => { for (let i = 0; i < 70; i++) box(g, 0.12 + Math.random() * 0.2, 0.1, 0.12 + Math.random() * 0.2, 0x808080 + (Math.random() * 0x303030 | 0), 1 + Math.random() * 11, 0.07, 1.4 + Math.random() * 4.2);
  const st = [0, 1, 2, 3, 4, 5].map(() => box(g, 0.15, 0.15, 0.15, 0x8a8a8a, 0, 0, 0)); return { upd(t, lt, car) { st.forEach((s, i) => { const u = (t * 2.0 + i / 6) % 1; s.visible = car.position.x > 1.5; s.position.set(car.position.x - 0.4 - u * 1.6, 0.2 + 2.4 * u * (1 - u) * 2, car.position.z + (i % 2 ? 1 : -1) * (0.7 + u * 1.5)); }); } }; };
E.jam = (g, c) => { const cs = [c.V.car2(), c.V.truck(), c.V.car3(), c.V.bus()]; cs.forEach((v, i) => { v.position.set(1 + i * 5.6, 0, 3.6); v.rotation.y = PI / 2; g.add(v); box(v, 1.6, 0.18, 0.06, 0xff2020, 0, 0.9, -2.1).material.emissive = new THREE.Color(0xff2020); });
  const o = [c.V.car(), c.V.taxi()]; o.forEach((v, i) => { v.position.set(-8 + i * 10, 0, -3.6); v.rotation.y = -PI / 2; g.add(v); }); return { upd(t) { o.forEach((v, i) => { v.position.x = ((-6 + i * 12 - t * 5 + 24) % 28) - 12; }); } }; };
E.crash = (g, c) => { const a = c.V.car2(), b = c.V.car3(); a.position.set(2.5, 0, 4.4); a.rotation.y = 0.8; b.position.set(5.4, 0, 3.0); b.rotation.y = 2.4; b.rotation.z = 0.1; g.add(a, b); const am = c.V.amb(); am.position.set(9, 0, 6.2); am.rotation.y = PI / 2 - 0.3; g.add(am);
  const tri = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.7, 3), M(0xd32020)); tri.position.set(-2.6, 0.35, 3.8); g.add(tri); const pp = person(0x2a7bd0); pp.position.set(4, 0, 6.4); g.add(pp); const l1 = sph(g, 0.2, 0xff2020, 9, 2.3, 6.2), l2 = sph(g, 0.2, 0x2060ff, 9.4, 2.3, 6.2);
  return { upd(t, lt) { l1.visible = Math.floor(t * 5) % 2 === 0; l2.visible = !l1.visible; } }; };
E.tunnel = (g, c, p = {}) => { const x0 = 4.5, x1 = 24, R = 8.4, mid = (x0 + x1) / 2, len = x1 - x0;
  const hill = sph(g, 15, 0x5f7f45, mid + 2, -7, -9); hill.scale.set(1.25, 0.8, 0.75); const hill2 = sph(g, 10, 0x6d8a4d, mid + 9, -4, -4); hill2.scale.set(1, 0.9, 0.7);
  const tb = G(); tb.scale.y = 0.78; g.add(tb);
  const shell = new THREE.Mesh(new THREE.CylinderGeometry(R, R, len, 48, 1, true, 0, PI), new THREE.MeshStandardMaterial({ color: 0xa8a294, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false, roughness: 0.9 }));
  shell.rotation.z = PI / 2; shell.position.set(mid, 0, 0); tb.add(shell);
  [x0 + 0.7, x1 - 0.7].forEach(xx => { const pr = new THREE.Mesh(new THREE.CylinderGeometry(R + 1.1, R + 1.1, 1.4, 48, 1, true, 0, PI), new THREE.MeshStandardMaterial({ color: 0x8f8a7e, side: THREE.DoubleSide, roughness: 0.85 })); pr.rotation.z = PI / 2; pr.position.set(xx, 0, 0); tb.add(pr);
    const rg = new THREE.Mesh(new THREE.RingGeometry(R, R + 1.1, 48, 1, 0, PI), new THREE.MeshStandardMaterial({ color: 0x7d786d, side: THREE.DoubleSide })); rg.rotation.y = PI / 2; rg.position.set(xx - 0.7, 0, 0); tb.add(rg); });
  flat(g, x0, x1, -7.2, 7.2, 0x24262b, 0.045); for (let x = x0 + 2; x < x1 - 1; x += 2.6) { box(g, 1.2, 0.15, 0.35, 0xfff2b0, x, 6.35, -2.2).material.emissive = new THREE.Color(0xfff2b0); box(g, 1.2, 0.15, 0.35, 0xfff2b0, x, 6.35, 2.2).material.emissive = new THREE.Color(0xfff2b0); }
  return { upd(t, lt, car) { } }; };
E.gate = (g, c, p = {}) => { const x = p.x || 3; [-8, 8].forEach(z => box(g, 0.6, 5, 0.6, 0x777d85, x, 2.5, z)); box(g, 0.5, 0.5, 16.6, 0x777d85, x, 5, 0); stripes(g, 0.4, 0.3, 14.4, x, 3.7, 0, 24); const fr = 0; [-6, -2, 2, 6].forEach(z => cyl(g, 0.02, 0.02, 1.3, 0x555, x, 4.35, z)); return {}; };
E.over = (g) => { const x = 6.5;
  box(g, 4.6, 1.0, 19.4, 0x9a9fa6, x, 5.2, 0); box(g, 4.9, 0.25, 19.6, 0x7f858d, x, 4.62, 0);
  [-2.2, 2.2].forEach(dx => { box(g, 0.22, 0.8, 19.4, 0xc9ced6, x + dx, 6.1, 0); for (let z = -9; z <= 9; z += 1.5) box(g, 0.24, 0.8, 0.14, 0x8d9299, x + dx, 6.1, z); });
  [-1.6, 1.6].forEach(dx => [-8.3, 8.3].forEach(z => cyl(g, 0.42, 0.42, 4.7, 0x8d9299, x + dx, 2.35, z)));
  box(g, 4.4, 0.35, 1.2, 0x8d9299, x, 4.45, -8.3); box(g, 4.4, 0.35, 1.2, 0x8d9299, x, 4.45, 8.3);
  [-1, 1].forEach(s2 => stripes(g, 0.08, 0.5, 14.4, x + s2 * 2.42, 4.42, 0, 12));
  return {}; };
/* ---- người, trẻ em, xe đạp, gia súc, gió ---- */
E.zebra = (g, c, p = {}) => { zebra(g, -0.8, -7, 7, 3.0); mark(g, -2.8, 3.6, 0.4, 6.8, 0xffffff, 0.042); const kids = []; if (p.kid) { house(g, -10, -17, 14, 8, 8, 0xe8c07a); for (let i = 0; i < 2; i++) { const k = person(i ? 0xd0432a : 0x2a9d4a, { kid: true }); k.visible = false; g.add(k); kids.push(k); } }
  return { noback: !!p.kid, upd(t, lt, car, m) { kids.forEach((k, i) => { k.visible = !!(m && m.o.ped); const u = clamp((lt - 0.9 - i * 0.25) / 3.3); k.position.set(-0.4 - i * 0.8, 0, 6 - u * 12.5); k.rotation.y = PI; K.walk(k, t, 7); }); } }; };
E.pedStreet = (g) => { flat(g, -1, 13, -7.2, 7.2, 0xd8c3a0, 0.05); for (let z = -6.5; z <= 6.5; z += 2.2) cyl(g, 0.12, 0.12, 0.9, 0xb02020, -1, 0.45, z); const ps = [0x2a7bd0, 0xd0432a, 0x2a9d4a, 0xa05ad0].map((c2, i) => { const p = person(c2); p.position.set(3 + i * 2.6, 0, i % 2 ? 2 : -2); g.add(p); return p; }); return { upd(t) { ps.forEach((p, i) => { p.position.z = (i % 2 ? 1 : -1) * 3 * Math.sin(t * 0.7 + i); p.rotation.y = Math.cos(t * 0.7 + i) * (i % 2 ? 1 : -1) > 0 ? 0 : PI; K.walk(p, t, 4); }); } }; };
E.bikeRoad = (g) => { flat(g, -1, 14, -7.2, 7.2, 0xb4524a, 0.05, 0.85); [3, 8].forEach(x => textFlat(g, '🚲', x, 3.6, 2.2, 2.2, null, '#fff')); return {}; };
E.bikeX = (g, c) => { flat(g, -2.3, 0.7, -7.2, 7.2, 0xb4524a, 0.05, 0.85); zebra(g, -0.8, -7, 7, 3.0); mark(g, -2.8, 3.6, 0.4, 6.8, 0xffffff, 0.042); const b = c.V.bike(); b.visible = false; g.add(b); return { upd(t, lt, car, m) { b.visible = !!(m && m.o.xbike); K.follow(b, [[0, -0.8, 7], [0.9, -0.8, 6], [3.7, -0.8, -6.5], [9, -0.8, -6.5]], lt, 0, false); } }; };
E.cattle = (g) => { [-9.6, 9.6].forEach(z => { for (let x = -14; x <= 14; x += 2.5) cyl(g, 0.07, 0.07, 1.3, 0x7a5a3a, x, 0.65, z); box(g, 28, 0.08, 0.06, 0x7a5a3a, 0, 1.1, z); box(g, 28, 0.08, 0.06, 0x7a5a3a, 0, 0.7, z); });
  [[4, -11.5, 0.4], [7.5, -12, 2.4], [-5, 12, 1]].forEach(([x, z, r]) => { const cw = cow(); cw.position.set(x, 0, z); cw.rotation.y = r; g.add(cw); }); cyl(g, 1, 1, 1.3, 0xe5c85a, 11, 0.65, -11); return {}; };
E.wind = (g) => { cyl(g, 0.06, 0.06, 4.5, 0x777, 7, 2.25, -8.4); const s = new THREE.Mesh(new THREE.ConeGeometry(0.4, 2.2, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xff7a1a, side: THREE.DoubleSide })); s.rotation.x = PI / 2; s.position.set(7, 4.3, -7.3); g.add(s);
  const st = []; for (let i = 0; i < 22; i++) { const b = box(g, 0.05, 0.05, 1.4, 0xffffff, -12 + i * 1.2, 0.5 + Math.random() * 4.5, -10); b.userData.o = Math.random(); st.push(b); b.material.transparent = true; b.material.opacity = 0.7; }
  return { upd(t, lt, car) { st.forEach(b => { b.position.z = -10 + (((t * 0.9 + b.userData.o) % 1) * 20); }); if (car.visible) { car.rotation.order = 'YXZ'; car.rotation.z = 0.09; } } }; };
E.wires = (g) => { [-9.6, 9.6].forEach(z => { cyl(g, 0.15, 0.2, 8, 0x6b4a2b, 4, 4, z); box(g, 0.2, 0.2, 2.4, 0x6b4a2b, 4, 7.6, z); }); [-0.9, 0, 0.9].forEach(dx => { const w = cyl(g, 0.025, 0.025, 19.2, 0x222222, 4 + dx, 7.0, 0); w.rotation.x = PI / 2; }); return {}; };
/* ---- dốc, gồ, ổ gà, nền yếu ---- */
E.slope = (g, c, p = {}) => { const H = 1.6, up = p.dir === 'up'; const sh = new THREE.Shape(); if (up) { sh.moveTo(1, 0); sh.lineTo(11, H); sh.lineTo(11, 0); } else { sh.moveTo(1, H); sh.lineTo(1, 0); sh.lineTo(11, 0); }
  const ex = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 17.6, bevelEnabled: false }), M(0x6b5a46)); ex.position.z = -8.8; g.add(ex); const L1 = Math.hypot(10, H), ang = Math.atan2(H, 10);
  const sl = box(g, L1, 0.12, 14.4, 0x3a3e45, 6, H / 2 + 0.03, 0); sl.rotation.z = up ? ang : -ang; box(g, 22, H, 17.6, 0x6b5a46, up ? 22 : -10, H / 2, 0); box(g, 22, 0.1, 14.4, 0x3a3e45, up ? 22 : -10, H + 0.02, 0); box(g, 22, 0.02, 0.15, 0xffffff, up ? 22 : -10, H + 0.1, 0); [-7.5, 7.5].forEach(z => box(g, 22, 0.3, 0.3, 0xb9bec6, up ? 22 : -10, H + 0.2, z * 0.99));
  const yAt = x => up ? H * clamp((x - 1) / 10) : H * (1 - clamp((x - 1) / 10)); return { yAt, pitch: x => { const s = x > 1 && x < 11 ? Math.atan2(H, 10) : 0; return up ? -s : s; } }; };
E.bump = (g) => { const b = cyl(g, 0.35, 0.35, 14.4, 0xf2c200, 5.5, 0, 0, PI / 2, 0); b.scale.x = 1; b.scale.z = 0.5; for (let z = -6.3; z <= 6.3; z += 1.8) box(g, 0.45, 0.03, 0.9, 0x222222, 5.5, 0.18, z); return { yAt: x => 0.2 * Math.exp(-(((x - 5.5) / 0.9) ** 2)) }; };
E.pothole = (g) => { [[3.5, 3.1, 0.7], [6, 4.4, 0.8], [8.5, 3.2, 0.6], [10, 4.0, 0.75], [5, -3.4, 0.7]].forEach(([x, z, r]) => { cyl(g, r + 0.12, r + 0.12, 0.02, 0x6a6e75, x, 0.045, z); cyl(g, r, r, 0.02, 0x15161a, x, 0.06, z); }); for (let i = 0; i < 5; i++) flat(g, 2 + i * 2, 3 + i * 2, 2 + Math.random() * 3, 2.04 + Math.random() * 3, 0x1a1a1a, 0.05); return {}; };
E.sag = (g) => { flat(g, 3, 9, 1.5, 6, 0x2f3238, 0.05, 0.5); for (let i = 0; i < 7; i++) { const m = flat(g, 3 + i * 0.9, 4 + i * 0.9, 1.5 + (i % 3) * 1.4, 1.54 + (i % 3) * 1.4, 0x111, 0.06); m.rotation.z = 0.5 * (i % 2 ? 1 : -1); } [-8.2, 8.2].forEach(z => { [3, 6, 9].forEach(x => { cyl(g, 0.05, 0.05, 1.4, 0xffffff, x, 0.7, z); cyl(g, 0.055, 0.055, 0.4, 0xd32020, x, 1.2, z); }); }); box(g, 0.6, 0.4, 0.5, 0xf2c200, 6, 0.2, 8.6); return {}; };
/* ---- làn, cao tốc, hướng đi ---- */
E.gantryL = (g, c, p) => { gantry(g, 1, p.labels.map(([t, z, b2, f2]) => [t, z, b2, f2])); return {}; };
E.highway = (g, c, p = {}) => { median(g, -30, 30); fence(g, -30, 30, 8.6); fence(g, -30, 30, -8.6); if (p.gantry) gantry(g, p.gx || 1, p.gantry); return {}; };
E.hwEnd = (g) => { median(g, -30, 4); fence(g, -30, 4, 8.6); fence(g, -30, 4, -8.6); box(g, 0.6, 1.4, 2, 0xd32020, 4, 0.7, 0); return {}; };
const triHead = (g, x, z, rotY = 0, w = 0.85, l = 1.05, col = 0xffffff, y = 0.046) => {
  const sh = new THREE.Shape(); sh.moveTo(l * 0.55, 0); sh.lineTo(-l * 0.45, w / 2); sh.lineTo(-l * 0.25, 0); sh.lineTo(-l * 0.45, -w / 2); sh.closePath();
  const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), bas(col, { side: THREE.DoubleSide })); m.rotation.x = -PI / 2; m.rotation.z = rotY; m.position.set(x, y, z); g.add(m); return m;
};
E.oneway = (g, c) => { [-3.6, 3.6].forEach(z => [-3, 3, 9].forEach(x => { flat(g, x - 1.1, x + 0.7, z - 0.11, z + 0.11, 0xffffff, 0.045); triHead(g, x + 1.05, z, 0, 0.82, 1.0); }));
  const v = c.V.car3(); v.visible = false; g.add(v);
  return { upd(t, lt) { v.visible = true; v.userData.hd = undefined; K.follow(v, [[0, -14, -3.6], [4.4, 14, -3.6]], lt % 4.4, 0, false); } }; };
E.uturn = (g) => {
  [[-30, 1.2], [7.2, 30]].forEach(([a, b]) => { rbox(g, b - a, 0.42, 0.9, 0xc8cdd4, (a + b) / 2, 0.21, 0, 0.08); box(g, b - a - 0.4, 0.1, 0.52, 0x4f9e43, (a + b) / 2, 0.45, 0); for (let x = Math.max(-14, a + 2); x < Math.min(18, b - 1.5); x += 3.8) sph(g, 0.3, 0x2f8a3a, x, 0.72, 0); });
  [1.1, 7.3].forEach(x => stripes(g, 0.35, 0.44, 0.92, x, 0.22, 0, 4));
  flat(g, 1.2, 7.2, -0.5, 0.5, 0x3a3e45, 0.025);
  return { nodash: true };
};
E.cross = (g, c, p = {}) => {
  if (p.stop) { flat(g, 6.2, 6.65, 0.2, 7.1, 0xffffff, 0.048); textFlat(g, 'STOP', 4.1, 3.6, 2.5, 1.0, null, '#fff'); }
  const lbl = p.label || 'Biển này';
  if (p.place === 'before') {
    /* Bối cảnh ĐẶT TRƯỚC NGÃ BA, NGÃ TƯ (R.301a, R.301d/e, R.301f/g): hiệu lực ngay tại ngã tư phía sau biển */
    flat(g, 2.0, 6.4, 0.2, 7.0, 0x38bdf8, 0.055, 0.36);
    flat(g, 15.2, 19.2, 0.2, 7.0, 0x94a3b8, 0.048, 0.18);
    board(g, `TRƯỚC NGÃ TƯ\n(Vị trí đặt ${lbl})`, 4.1, 1.55, 10.6, 4.2, 1.08, '#0369a1', '#e0f2fe', 0);
    board(g, 'Sau ngã tư', 17.2, 1.25, 10.6, 2.8, 0.66, '#475569', '#f8fafc', 0);
    return { side: true, beforeSign: [5.5, 8.35] };
  }
  if (p.place === 'after') {
    /* Bối cảnh ĐẶT SAU NGÃ BA, NGÃ TƯ (R.301h): hiệu lực tại giao lộ phía trước biển */
    flat(g, 15.2, 19.4, 0.2, 7.0, 0xf59e0b, 0.056, 0.38);
    flat(g, 2.0, 6.4, 0.2, 7.0, 0x94a3b8, 0.048, 0.20);
    board(g, 'Trước ngã tư', 4.1, 1.25, 10.6, 2.9, 0.66, '#475569', '#f8fafc', 0);
    board(g, `SAU NGÃ TƯ\n(Vị trí đặt ${lbl})`, 17.3, 1.55, 10.6, 4.2, 1.08, '#b45309', '#fef08a', 0);
    return { side: true, afterSign: [15.8, 8.35] };
  }
  if (p.light || p.signal) {
    const tl1 = trafficLight(g, 6.6, 8.25, -1.05), tl2 = trafficLight(g, 15.0, -8.25, 0.85);
    return { side: true, upd(t, lt) {
      const st = p.light ? (lt < 1.25 ? (Math.floor(t * 3) % 2 === 0 ? 1 : -1) : 2) : 2;
      tl1.userData.set(st); tl2.userData.set(st);
    } };
  }
  return { side: true };
};
E.dual = (g, c, p = {}) => { if (p.start) { median(g, 3, 30); for (let x = 4; x < 30; x += 4) tree(g, x, 0, 0.5); box(g, 0.6, 0.8, 0.6, 0xb9bec6, 3, 0.4, 0); } else { median(g, -30, 3); box(g, 0.6, 0.8, 0.6, 0xb9bec6, 3, 0.4, 0); [0.06, -0.06].forEach(z => flat(g, 3, 30, z - 0.07, z + 0.07, 0xf2d03a, 0.05)); } return {}; };
E.island = (g) => { stripes(g, 3.6, 0.5, 2.6, 5, 0.25, 0, 6); [2.5, 7.5].forEach(x => cone(g, x, 0)); box(g, 0.3, 1.4, 0.3, 0xffffff, 5, 1, 0); return {}; };
E.narrow = (g, c, p = {}) => { const zs = p.one ? [1] : [1, -1]; zs.forEach(s => { const a = s * 5.2, b = s * 7.2; flat(g, 4, 11, Math.min(a, b), Math.max(a, b), 0x5aa045, 0.06); box(g, 7, 0.3, 0.3, 0xb9bec6, 7.5, 0.15, s * 5.2); [4.5, 7.5, 10.5].forEach(x => { cyl(g, 0.05, 0.05, 1.2, 0xffffff, x, 0.6, s * 5.0); cyl(g, 0.055, 0.055, 0.3, 0xd32020, x, 1.0, s * 5.0); }); }); return {}; };
E.escape = (g) => { flat(g, 9.2, 12.4, -8, -30, 0xc9b48a, 0.05); flat(g, 9.2, 12.4, -7.2, -8, 0xc9b48a, 0.05); for (let i = 0; i < 5; i++) { const t = cyl(g, 0.5, 0.5, 0.3, 0x222, 10.8 + (i % 2 ? 0.5 : -0.5), 0.15, -26 + i * 0.4); } const s = new THREE.Mesh(new THREE.ConeGeometry(2.2, 1.8, 16), M(0xc9a66b)); s.position.set(10.8, 0.9, -28); g.add(s); return { side: true }; };
/* ---- đỗ xe, khu vực, phố ---- */
E.curbRed = (g, c, p = {}) => { curbRed(g, p.x0 ?? -2, p.x1 ?? 10); if (p.near) return { nearSign: [p.x0 - 0.6, 8.6] }; if (p.board) board(g, p.board, -1.5, 3.2, 8.8, 1.8, 0.9, '#fff', '#d32020'); [-5, 12].forEach((x, i) => { if (p.cars) { const v = c.V.car3(); v.position.set(x, 0, 6.0); v.rotation.y = PI / 2; g.add(v); } }); return { noNearSign: !!p.board || !!p.cars }; };
E.parkOK = (g, c) => { [-6, 6.8, 11.2].forEach((x, i) => { const v = [c.V.car2(), c.V.taxi(), c.V.car3()][i]; v.position.set(x, 0, 5.95); v.rotation.y = PI / 2; g.add(v); }); board(g, 'P', 1.6, 3.5, 8.8, 1.2, 1.2, '#1f6fd6', '#fff'); return { noNearSign: true }; };
E.parkRow = (g, c) => { [-6.8, 9.8, 14.8].forEach((x, i) => { const v = [c.V.car2(), c.V.car3(), c.V.taxi()][i]; v.position.set(x, 0, 5.95); v.rotation.y = PI / 2; g.add(v); }); return { noNearSign: true }; };
E.town = (g, c, p = {}) => { const xs = p.end ? [-14, -8, -2] : [3, 9, 15]; xs.forEach((x, i) => { house(g, x, -15.5, 5, 6 + (i % 2) * 3, 6, [0xe8c07a, 0xd9a08a, 0xc9dcb0][i]); lamp(g, x, -9.8, PI / 2); });
  if (p.end) { [3, 8, 13].forEach(x => { tree(g, x, -11, 1.1); }); } return { noback: true }; };
E.houses = (g) => { [-4, 4, 12].forEach((x, i) => { house(g, x, -15, 5, 4.5, 5, [0xe8c07a, 0xd9a08a, 0xc9dcb0][i]); }); return { noback: true }; };
E.night = (g) => { [-8, 2, 12].forEach(x => { lamp(g, x, -9.5, PI / 2); sph(g, 0.34, 0xfde68a, x, 5.5, -8.3, bas(0xfde68a)); }); sph(g, 1.6, 0xfef3c7, 16, 18, -32, bas(0xfef3c7)); return { isNight: true }; };
E.hospital = (g) => { building(g, 4, -16, 14, 10, 8, 0xf2f2f2); box(g, 3, 1, 0.2, 0xd32020, 4, 8, -11.9); box(g, 1, 3, 0.2, 0xd32020, 4, 8, -11.9); board(g, 'BỆNH VIỆN', 4, 10.6, -11.8, 6, 1.2, '#1f6fd6', '#fff'); return { noback: true }; };
E.busLane = (g, c, p = {}) => { const col = p.col || 0x2f8f5f, chu = p.txt || 'BUS';
  const tram = (x, z, doc) => { box(g, doc ? 1.6 : 3, 0.15, doc ? 3 : 1.6, 0xcdd6e0, x, 2.6, z); [-1.2, 1.2].forEach(d => cyl(g, 0.05, 0.05, 2.6, 0x666, x + (doc ? 0 : d), 1.3, z + (doc ? d : 0))); };
  if (p.turn) { /* làn xe khách nằm trên đường nhánh bên phải, đường đang đi vẫn là đường thường */
    flat(g, 7.2, 10.65, 10.1, 30, col, 0.05, 0.6); flat(g, 7.2, 10.65, -30, -10.1, col, 0.05, 0.6);
    [-21.5, -13.4, 13.4, 21.5].forEach(z => { textFlat(g, chu, 8.9, z, 3.0, 1.5, null, '#fff').rotation.z = -PI / 2; });
    tram(5.4, -19, true);
  } else {
    const x0 = p.x0 ?? -14, x1 = p.x1 ?? 14;
    flat(g, x0, x1, 1.8, 5.4, col, 0.05, 0.55);
    (p.o || [2, 9]).forEach(x => textFlat(g, chu, x, 3.6, 3.2, 1.6, null, '#fff'));
    tram(6, 8.8);
  }
  return { side: !!p.side }; };
E.deadSide = (g, c, p = {}) => { const s = p.s || 1; asphalt(g, 10.8, s * 12, 7, 9); box(g, 7, 0.9, 0.5, 0xd32020, 10.8, 0.5, s * 16.5); stripes(g, 7, 0.4, 0.45, 10.8, 1.0, s * 16.5, 10); house(g, 10.8, s * 21, 14, 8, 5, 0xd9cdb6); board(g, '⛔', 10.8, 2.6, s * 16.2, 1.2, 1.2, '#d32020', '#fff'); return { }; };
E.deadEnd = (g) => { flat(g, 1.5, 60, -7.4, 7.4, 0x5aa045, 0.06); flat(g, 1.5, 60, 7.4, 8.4, 0x5aa045, 0.06); stripes(g, 0.6, 1.0, 15, 0.5, 0.5, 0, 12); box(g, 0.3, 1.4, 15, 0xffffff, 0.2, 1.1, 0); house(g, 8, 0, 6, 6, 14, 0xd9cdb6); for (let z = -6; z <= 6; z += 3) tree(g, 14, z, 0.9); return {}; };
E.foot = (g, c, p = {}) => { const up = p.up; const x = 2, H = 5.2; if (up) { box(g, 2.2, 0.3, 18, 0x9a9fa6, x, H, 0); [-8.2, 8.2].forEach(z => box(g, 0.6, H, 0.6, 0x8d9299, x, H / 2, z)); [-1, 1].forEach(s => { for (let i = 0; i < 12; i++) box(g, 2.0, 0.2, 0.5, 0xb9bec6, x, 0.2 + i * (H - 0.4) / 12, s * (14.2 - i * 0.43)); box(g, 0.1, 1.1, 17, 0xcfd6dc, x - 1.1, H + 0.6, 0); box(g, 0.1, 1.1, 17, 0xcfd6dc, x + 1.1, H + 0.6, 0); }); }
  else { [-1, 1].forEach(s => { box(g, 2.4, 0.05, 3.2, 0x111, x, 0.05, s * 10.5); for (let i = 0; i < 5; i++) box(g, 2.0, 0.05, 0.5, 0x888, x, 0.09, s * (9.2 + i * 0.6)); box(g, 2.6, 0.3, 0.2, 0x9a9fa6, x, 0.15, s * 12.2); box(g, 2.6, 1.0, 0.1, 0x9a9fa6, x, 0.6, s * 12.4); }); flat(g, x - 1, x + 1, -8.2, 8.2, 0x2a2d33, 0.05, 0.25); }
  return { noNearSign: true, upd(t, lt, car, m) { if (!m || !m.o.foot) return; const dur = 4.2, u = clamp(lt / dur); const pts = up ? [[0, 15, 0], [0.25, 9, H], [0.75, -9, H], [1, -15, 0]] : [[0, 15, 0], [0.2, 9.4, -0.1], [0.3, 9, -2.2], [0.7, -9, -2.2], [0.8, -9.4, -0.1], [1, -15, 0]]; let i = 0; while (i < pts.length - 2 && u > pts[i + 1][0]) i++; const a = pts[i], b = pts[i + 1], k = clamp((u - a[0]) / (b[0] - a[0])); car.position.set(x, a[2] + (b[2] - a[2]) * k, a[1] + (b[1] - a[1]) * k); car.rotation.y = PI; K.walk(car, t, 7); } }; };
E.railAhead = (g, c, p = {}) => {
  /* đường sắt cắt ngang đường bộ; p.skew (rad) = giao KHÔNG vuông góc (cắt chéo rõ rệt) */
  const skew = p.skew || 0;
  const cx = skew ? 6.8 : 12.5;
  const r = G(); r.position.set(cx, 0, 0); r.rotation.y = skew; g.add(r);
  const L = skew ? 56 : 44;
  box(r, 3.6, 0.08, L, 0x8b8782, 0, 0.04, 0);
  [-0.78, 0.78].forEach(dx => box(r, 0.14, 0.2, L, 0x5a6068, dx, 0.15, 0));
  for (let z = -L / 2; z <= L / 2; z += 0.95) box(r, 2.45, 0.08, 0.32, 0x5a4330, 0, 0.1, z);
  /* Vạch dừng xiên hoặc vuông góc trước đường sắt */
  const stL = mark(g, cx - (skew ? 4.8 : 3.1), 3.6, 0.45, 6.8, 0xffffff, 0.05);
  if (skew) stL.rotation.z = -skew * 0.5;
  if (skew) {
    /* Tàu hỏa chạy chéo trên đường ray không vuông góc + cọc báo 1 vạch đỏ */
    const tr = G();
    rbox(tr, 2.2, 2.6, 6.2, 0x2563eb, 0, 1.65, 0, 0.2);
    box(tr, 1.85, 0.8, 0.12, 0xbfe6ff, 0, 2.2, 3.12);
    rbox(tr, 2.1, 2.4, 5.8, 0x94a3b8, 0, 1.55, -6.3, 0.15);
    r.add(tr);
    return {
      upd(t, lt) {
        tr.position.z = -24 + clamp(lt / 3.4, 0, 1) * 48;
      }
    };
  }
  [[9.8, 8.2, -1.05], [15.2, -8.2, 0.85]].forEach(([x, z, ry]) => {
    const xb = G(); xb.position.set(x, 0, z); xb.rotation.y = ry; g.add(xb);
    cyl(xb, 0.07, 0.08, 2.9, 0x777d85, 0, 1.45, 0);
    [0.62, -0.62].forEach(a => {
      const bl = G(); bl.position.set(0, 2.65, 0.08); bl.rotation.z = a; xb.add(bl);
      box(bl, 1.45, 0.2, 0.04, 0xfafafa, 0, 0, 0);
      [-0.55, 0.55].forEach(dx => box(bl, 0.32, 0.205, 0.045, 0xd32020, dx, 0, 0));
    });
  });
  return {};
};
E.plain = () => ({});
export { E };
