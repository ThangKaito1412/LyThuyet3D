import * as K from './kit.js';
import { kit, env } from './sc_a.js';
import { policeCar } from './sc_c.js';
import { carPaint, autoGlass, chromeMat, alloyMat, darkTrimMat, matteMetal, lampGlowMat, addContactShadow, addLicensePlate, buildExtrudedProfile } from './pbr.js';
const { THREE, PI, lerp, seg, ss, clamp, M, box, rbox, cyl, sph, car, truck, bus, moto, bike, person, police, walk, follow, tree, building, lamp, sign, asphalt, mark, dashX, dashZ, solidX, curb, glow, ring, median, barrierRail, xichlo, wheelchair, cow, zebra, cone, board, trafficLight, bas, tex, blink } = K;
export { policeCar };
export const road = (g, o = {}) => { env(g, o); dashX(g, 0, -60, 60, 0xffffff, 5, 2.6); };
export const road2 = (g, o = {}) => { env(g, o); dashX(g, 0, -60, 60, 0xffffff, 5, 2.6, 0.12); solidX(g, 0.35, -60, 60, 0xf2d03a, 0.1); };
export const cross = (g, o = {}) => {
  env(g, { sidewalk: false, theme: o.theme, clearBands: [[-11, 11]] });
  asphalt(g, 0, 0, 14.4, 120);
  [[-34.2, 25.8], [34.2, 25.8]].forEach(([cx, w]) => {
    curb(g, cx, -7.9, w * 2, 1.4); curb(g, cx, 7.9, w * 2, 1.4);
    curb(g, -7.9, cx, 1.4, w * 2); curb(g, 7.9, cx, 1.4, w * 2);
  });
  dashX(g, 0, -60, -12.6, 0xffffff, 5, 2.6); dashX(g, 0, 12.6, 60, 0xffffff, 5, 2.6);
  dashZ(g, 0, -60, -12.6, 0xffffff, 5, 2.6); dashZ(g, 0, 12.6, 60, 0xffffff, 5, 2.6);
  if (o.zebra !== false) {
    zebra(g, -9.6, -6.6, 6.6, 2.4); zebra(g, 9.6, -6.6, 6.6, 2.4);
  }
  const sl = o.zebra !== false ? 12.0 : 8.5;
  mark(g, -sl, 3.6, 0.5, 7, 0xffffff, 0.04); mark(g, sl, -3.6, 0.5, 7, 0xffffff, 0.04);
  mark(g, -3.6, sl, 7, 0.5, 0xffffff, 0.04); mark(g, 3.6, -sl, 7, 0.5, 0xffffff, 0.04);
};
export const night = g => {
  /* Cảnh ban đêm sắc nét: bầu trời đêm sao sáng + trăng + đèn đường vàng ấm, KHÔNG dùng màn sương mờ đục */
  const sky = new THREE.Group(); g.add(sky);
  sph(sky, 1.8, 0xfef3c7, 22, 24, -48, bas(0xfef3c7));
  for (let i = 0; i < 28; i++) {
    const sx = -48 + ((i * 19) % 96), sy = 14 + ((i * 7) % 18), sz = -38 - ((i * 11) % 24);
    sph(sky, 0.14 + (i % 3) * 0.05, 0xf8fafc, sx, sy, sz, bas(0xf8fafc));
  }
  [-24, 0, 24].forEach(x => {
    lamp(g, x, -8.4, PI / 2);
    sph(g, 0.34, 0xfde68a, x, 5.5, -7.2, bas(0xfde68a));
  });
  return sky;
};
export function ambulance() {
  /* Modern high-roof Vietnamese ambulance van (Ford Transit / Solati style) */
  const g = new THREE.Group();
  const white = carPaint(0xf8fafc);
  const red = carPaint(0xdc2626);
  const trim = darkTrimMat();
  const chrome = chromeMat();
  const gls = autoGlass(0x16263a, 0.86);

  addContactShadow(g, 2.38, 5.15, 0, 0, 0.88);
  const pts = [
    [-2.30, 0.34], [2.26, 0.32], [2.32, 0.56], [2.26, 1.04],
    [1.82, 1.24], [1.34, 2.02], [1.02, 2.16], [-2.18, 2.16], [-2.32, 2.02], [-2.32, 0.48]
  ];
  const geo = buildExtrudedProfile(pts, 1.94, 0.08);
  geo.rotateY(-PI / 2);
  const body = new THREE.Mesh(geo, white);
  body.position.set(0, 1.24, 0); body.castShadow = true; body.receiveShadow = true; g.add(body);

  /* Panoramic front windshield + cab side windows + frosted medical bay rear windows */
  const ws = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.72, 0.08), gls);
  ws.position.set(0, 1.56, 1.62); ws.rotation.x = -0.52; g.add(ws);
  [-0.98, 0.98].forEach(x => {
    box(g, 0.04, 0.62, 0.95, 0x16263a, x, 1.56, 1.05, gls);
    box(g, 0.04, 0.56, 1.85, 0x263e58, x, 1.58, -0.78, autoGlass(0x284360, 0.72));
    /* Bold reflective red ambulance stripe & 3D red cross emblem */
    box(g, 0.035, 0.16, 4.35, 0xdc2626, x, 0.86, -0.02, red);
    box(g, 0.04, 0.46, 0.14, 0xdc2626, x, 1.48, -0.78, red);
    box(g, 0.04, 0.14, 0.46, 0xdc2626, x, 1.48, -0.78, red);
    /* Wing mirrors */
    const s = x > 0 ? 1 : -1;
    box(g, 0.14, 0.24, 0.10, 0x1e2228, x + s * 0.08, 1.32, 1.44, trim);
  });
  /* Front hood red cross, grille, LED headlights & plate */
  box(g, 0.42, 0.04, 0.12, 0xdc2626, 0, 1.19, 1.98, red);
  box(g, 0.12, 0.04, 0.42, 0xdc2626, 0, 1.19, 1.98, red);
  box(g, 1.05, 0.30, 0.08, 0x1e2228, 0, 0.78, 2.30, trim);
  box(g, 1.86, 0.24, 0.14, 0x242932, 0, 0.44, 2.30, trim);
  [-0.72, 0.72].forEach(x => box(g, 0.34, 0.16, 0.08, 0xfff8cc, x, 0.84, 2.32, lampGlowMat(0xfff8cc, 1.45)));
  [-0.76, 0.76].forEach(x => box(g, 0.22, 0.46, 0.08, 0xdc2626, x, 0.96, -2.33, lampGlowMat(0xdc2626, 0.95)));
  addLicensePlate(g, '30E-115.01', 0, 0.48, 2.38, 0, 0.48, 0.13);

  /* Aerodynamic roof LED rescue lightbar */
  rbox(g, 1.28, 0.08, 0.28, 0x1e2228, 0, 2.20, 0.88, 0.03, trim);
  box(g, 0.26, 0.15, 0.26, 0xe2e8f0, 0, 2.28, 0.88, chrome);
  const r = rbox(g, 0.48, 0.16, 0.26, 0xff2020, -0.36, 2.28, 0.88, 0.04, lampGlowMat(0xff2020, 2.5));
  const b = rbox(g, 0.48, 0.16, 0.26, 0x2068ff, 0.36, 2.28, 0.88, 0.04, lampGlowMat(0x2068ff, 2.5));

  [[-0.94, 1.45], [0.94, 1.45], [-0.94, -1.45], [0.94, -1.45]].forEach(([x, z]) => K.wheel(g, x, 0.36, z, 0.36, 0.24));
  g.userData.lights = [r, b]; return g;
}
export function fireTruck() {
  const t = truck('box', 0xd32020);
  const red = carPaint(0xd32020);
  const chrome = chromeMat();
  const alloy = alloyMat();
  const trim = darkTrimMat();
  /* Replace white cargo look with glossy crimson fire-engine equipment body */
  rbox(t, 2.48, 2.38, 5.22, 0xd32020, 0, 2.16, -0.62, 0.08, red);
  /* Reflective white-yellow fire rescue stripe & stainless roll-up equipment bay shutters */
  [-1.255, 1.255].forEach(x => {
    box(t, 0.03, 0.16, 5.10, 0xf8fafc, x, 1.18, -0.62, carPaint(0xf8fafc));
    [-2.05, -0.62, 0.82].forEach(z => {
      box(t, 0.04, 1.38, 1.12, 0xd8dee6, x, 2.08, z, alloy);
      for (let y = 1.52; y <= 2.65; y += 0.22) box(t, 0.05, 0.025, 1.10, 0x64748b, x, y, z, trim);
    });
  });
  /* Roof-mounted aluminum extendable rescue ladder + water cannon monitor */
  [-0.48, 0.48].forEach(x => box(t, 0.09, 0.12, 4.6, 0xe2e8f0, x, 3.44, -0.55, chrome));
  for (let z = -2.6; z <= 1.5; z += 0.44) box(t, 0.96, 0.05, 0.05, 0xe2e8f0, 0, 3.44, z, chrome);
  cyl(t, 0.12, 0.16, 0.42, 0xd32020, 0, 3.46, 1.38, 0, 0, red, 12);
  cyl(t, 0.075, 0.11, 0.85, 0xe2e8f0, 0, 3.72, 1.62, PI / 3, 0, chrome, 12);
  /* Cab roof LED emergency lightbar */
  rbox(t, 1.66, 0.08, 0.30, 0x1e2228, 0, 2.72, 2.98, 0.03, trim);
  const r = rbox(t, 0.62, 0.18, 0.28, 0xff2020, -0.48, 2.82, 2.98, 0.04, lampGlowMat(0xff2020, 2.6));
  const b = rbox(t, 0.62, 0.18, 0.28, 0x2068ff, 0.48, 2.82, 2.98, 0.04, lampGlowMat(0x2068ff, 2.6));
  t.userData.lights = [r, b]; return t;
}
export const flash = (v, t) => v.userData.lights && v.userData.lights.forEach((l, i) => { l.visible = Math.floor(t * 6 + i) % 2 === 0; });
export function beam(c, len, rad, col = 0xfff3b0, op = 0.3, y = 0.85) { const m = new THREE.Mesh(new THREE.ConeGeometry(rad, len, 20, 1, true), bas(col, { transparent: true, opacity: op, side: THREE.DoubleSide, depthWrite: false })); m.rotation.x = -PI / 2; m.position.set(0, y, 2.1 + len / 2); c.add(m); return m; }
export function railCross(g, x0) {
  box(g, 3.8, 0.08, 120, 0x8b8782, x0, 0.04, 0);
  [-0.74, 0.74].forEach(dx => box(g, 0.12, 0.2, 120, 0x5c6168, x0 + dx, 0.15, 0));
  for (let z = -58; z < 58; z += 0.9) box(g, 2.4, 0.08, 0.32, 0x5a4330, x0, 0.1, z);
  mark(g, x0 - 4.2, 3.6, 0.5, 7, 0xffffff, 0.045);
  mark(g, x0 + 4.2, -3.6, 0.5, 7, 0xffffff, 0.045);
  const arms = [], lamps = [];
  /* s = +1 (bên phải chiều +X, z = +8.0, cần vươn về -Z chắn làn +X, nâng lên quay +X dương)
     s = -1 (bên phải chiều -X, z = -8.0, cần vươn về +Z chắn làn -X, nâng lên quay -X âm) */
  [[x0 - 3.2, 8.0, 1], [x0 + 3.2, -8.0, -1]].forEach(([x, z, s]) => {
    box(g, 0.45, 0.35, 0.45, 0x6b7078, x, 0.18, z);
    cyl(g, 0.12, 0.14, 3.0, 0x777d85, x, 1.5, z);
    [PI / 4, -PI / 4].forEach(a => {
      const cb = box(g, 1.5, 0.2, 0.05, 0xf8f8f8, x, 3.1, z);
      cb.rotation.y = PI / 2; cb.rotation.x = a;
      const cbR = box(g, 0.32, 0.21, 0.055, 0xd32020, x, 3.1 + Math.sin(a) * 0.52, z + Math.cos(a) * 0.52);
      cbR.rotation.y = PI / 2; cbR.rotation.x = a;
    });
    const pv = new THREE.Group(); pv.position.set(x, 1.15, z); g.add(pv);
    box(pv, 0.24, 0.26, 0.9, 0x3a3e45, 0, 0, s * 0.45);
    box(pv, 0.15, 0.15, 7.4, 0xf8f8f8, 0, 0, -s * 3.7);
    for (let i = 0; i < 5; i++) box(pv, 0.165, 0.165, 0.72, 0xd32020, 0, 0, -s * (0.85 + i * 1.45));
    pv.userData.s = s; arms.push(pv);
    [-0.38, 0.38].forEach(dz => {
      box(g, 0.16, 0.42, 0.42, 0x1e2024, x, 2.38, z + dz);
      const l = sph(g, 0.18, 0xff2020, x - s * 0.1, 2.38, z + dz, M(0xff2020, 0.35, 0, { emissive: 0xff2020, emissiveIntensity: 0.12 }));
      lamps.push(l);
    });
  });
  return {
    arms, lamps,
    set(open, t, warn) {
      const k = clamp(open, 0, 1);
      arms.forEach(a => { a.rotation.x = a.userData.s * (1.36 * k); });
      lamps.forEach((l, i) => { l.material.emissiveIntensity = warn && Math.floor(t * 3.2 + (i % 2)) % 2 === 0 ? 2.6 : 0.08; });
    }
  };
}
export function ungatedRailCross(g, x0) {
  box(g, 3.8, 0.08, 120, 0x8b8782, x0, 0.04, 0);
  [-0.74, 0.74].forEach(dx => box(g, 0.12, 0.2, 120, 0x5c6168, x0 + dx, 0.15, 0));
  for (let z = -58; z < 58; z += 0.9) box(g, 2.4, 0.08, 0.32, 0x5a4330, x0, 0.1, z);
  mark(g, x0 - 4.4, 3.6, 0.5, 7, 0xffffff, 0.045);
  mark(g, x0 + 4.4, -3.6, 0.5, 7, 0xffffff, 0.045);
  [[x0 - 3.6, 8.2], [x0 + 3.6, -8.2]].forEach(([x, z]) => {
    cyl(g, 0.07, 0.08, 3.1, 0x777d85, x, 1.55, z);
    [PI / 4, -PI / 4].forEach(a => {
      const cb = box(g, 1.5, 0.2, 0.05, 0xf8f8f8, x, 2.95, z);
      cb.rotation.y = PI / 2; cb.rotation.x = a;
      const cbR = box(g, 0.32, 0.21, 0.055, 0xd32020, x, 2.95 + Math.sin(a) * 0.52, z + Math.cos(a) * 0.52);
      cbR.rotation.y = PI / 2; cbR.rotation.x = a;
    });
  });
}
export function yieldSign(g, x, z, rotY = 0) {
  const p = new THREE.Group(); p.position.set(x, 0, z); p.rotation.y = rotY;
  cyl(p, 0.06, 0.06, 3.2, 0xd9dde2, 0, 1.6, 0);
  const t = tex(256, 256, (c, W, H) => {
    c.clearRect(0, 0, W, H);
    c.beginPath(); c.moveTo(16, 28); c.lineTo(W - 16, 28); c.lineTo(W / 2, H - 20); c.closePath();
    c.fillStyle = '#ffd52e'; c.fill(); c.lineWidth = 22; c.strokeStyle = '#d32020'; c.stroke();
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3), new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide }));
  m.position.set(0, 3.35, 0.06); p.add(m); g.add(p); return p;
}
export function train(g) {
  /* Authentic Vietnamese D19E "Đổi Mới" diesel locomotive + passenger coach */
  const t = new THREE.Group();
  const blue = carPaint(0x1e4d94);
  const white = carPaint(0xf1f5f9);
  const red = carPaint(0xdc2626);
  const dark = matteMetal(0x272c35);
  const gls = autoGlass(0x132234, 0.86);

  /* Locomotive body + signature white & crimson railway stripes */
  rbox(t, 3.05, 3.35, 13.8, 0x1e4d94, 0, 2.25, 0, 0.22, blue);
  box(t, 3.10, 0.62, 13.85, 0xf1f5f9, 0, 2.15, 0, white);
  box(t, 3.12, 0.18, 13.88, 0xdc2626, 0, 1.78, 0, red);
  /* Twin cab windshields, central high-beam headlamp, lower marker lamps & cowcatcher */
  [-0.68, 0.68].forEach(x => box(t, 1.12, 0.82, 0.10, 0x132234, x, 2.92, 6.92, gls));
  cyl(t, 0.24, 0.24, 0.12, 0xfff8cc, 0, 3.52, 6.92, PI / 2, 0, lampGlowMat(0xfff8cc, 2.2), 14);
  [-0.95, 0.95].forEach(x => cyl(t, 0.15, 0.15, 0.12, 0xfff6c2, x, 1.38, 6.92, PI / 2, 0, lampGlowMat(0xfff6c2, 1.8), 12));
  box(t, 2.86, 0.56, 0.45, 0x1e2228, 0, 0.72, 6.98, dark);
  /* Locomotive bogies & steel wheels */
  [-4.2, 4.2].forEach(z => {
    box(t, 2.45, 0.52, 3.2, 0x262a32, 0, 0.62, z, dark);
    [-1.1, 1.1].forEach(dz => [-0.82, 0.82].forEach(x => cyl(t, 0.44, 0.44, 0.18, 0x475569, x, 0.44, z + dz, 0, PI / 2, matteMetal(0x475569), 14)));
  });

  /* Coupled passenger carriage with continuous window band & roof vents */
  box(t, 1.6, 2.2, 1.2, 0x1f242c, 0, 2.1, -7.2, dark);
  rbox(t, 3.02, 3.15, 12.2, 0xe8edf4, 0, 2.22, -13.6, 0.18, white);
  box(t, 3.06, 0.72, 12.24, 0x1e4d94, 0, 1.22, -13.6, blue);
  box(t, 3.08, 0.16, 12.26, 0xdc2626, 0, 1.62, -13.6, red);
  [-1.53, 1.53].forEach(x => {
    for (let z = -18.8; z <= -8.4; z += 1.7) box(t, 0.05, 0.88, 1.18, 0x132234, x, 2.42, z, gls);
  });
  [-10.2, -17.0].forEach(z => {
    box(t, 2.42, 0.48, 2.6, 0x262a32, 0, 0.60, z, dark);
    [-0.85, 0.85].forEach(dz => [-0.82, 0.82].forEach(x => cyl(t, 0.42, 0.42, 0.18, 0x475569, x, 0.42, z + dz, 0, PI / 2, matteMetal(0x475569), 14)));
  });

  g.add(t); return t;
}
export function xmark(g, x, z, y = 5) { const b = board(g, '✘', x, y, z, 1.8, 1.8, '#c62828', '#fff'); b.visible = false; return b; }
/* stations: car passes N stations and "attempts" a forbidden action at each */
export function stations(g, spec) { const k = kit(g); const N = spec.xs.length; const dur = 3.4 * N + 1.6; const c = spec.moto ? moto({}) : car(0x3b82f6); g.add(c); const lead = spec.lead ? truck('box', 0x2f6fb0) : null; if (lead) g.add(lead);
  spec.props.forEach((f, i) => f && f(g, spec.xs[i])); const xs = spec.xs.map((x, i) => xmark(g, x, 3.6, 5.6));
  spec.texts.forEach((tx, i) => k.T(tx, spec.xs[i], 7.4, 3.6, i === spec.good ? 'ok' : 'no', 9, 0.5 + 3.4 * i, 3.4 * (i + 1) + 0.4)); if (spec.final) k.T(spec.final, 0, 10, 0, 'ok', 12, dur - 3, dur);
  return { cam: spec.cam || [0, 16, 36, 0, 0, 2], zf: spec.zf ?? 0.95, dur, update(t) { const i = Math.min(N - 1, Math.floor(t / 3.4)); const u = (t - 3.4 * i) / 3.4; const xi = spec.xs[i]; let x = lerp(i ? spec.xs[i - 1] + 4 : -60, xi - 4, ss(clamp(u / 0.5))); if (u > 0.5 && u < 0.78) x = xi - 4; if (u >= 0.78) x = lerp(xi - 4, xi + 14, ss((u - 0.78) / 0.22)); let z = 3.6, yaw = PI / 2; const a = clamp((u - 0.5) / 0.28);
      if (a > 0 && a < 1) { const s = Math.sin(a * PI); if (spec.act === 'uturn') { z = 3.6 - 3.2 * s; yaw = PI / 2 + 1.5 * s; x = xi - 4 + 2 * s; } else if (spec.act === 'reverse') { x = xi - 4 - 3.0 * s; } else if (spec.act === 'park') { z = 3.6 + 2.6 * s; yaw = PI / 2 + 0.3 * s; } else if (spec.act === 'over') { z = 3.6 - 5.2 * s; yaw = PI / 2 - 0.3 * s; x = xi - 4 + 3 * s; } }
      c.position.set(x, 0, z); c.rotation.y = yaw; if (lead) { lead.position.set(x + 9.5 + (spec.act === 'over' ? 0 : 0), 0, 3.6); lead.rotation.y = PI / 2; } xs.forEach((m, j) => { m.visible = j === i && u > 0.55 && u < 0.95; }); if (c.userData.brake) c.userData.brake.forEach(b => { b.visible = u > 0.5 && u < 0.8; }); k.upd(t); } }; }
export function driver(c, col = 0x4466aa, side = 0.42) { const p = person(col); c.add(p); p.position.set(side, 0.16, 0.22); p.scale.setScalar(0.66); p.userData.legL.rotation.x = p.userData.legR.rotation.x = -1.3; c.userData.drv = p; return p; }
export const P = {
  zebra: (g, x) => { zebra(g, x, -7, 7, 3.2); const p = person(0xd0432a); p.position.set(x, 0, 8.6); g.add(p); },
  bridge: (g, x) => { box(g, 18, 0.2, 14.4, 0x9a9fa6, x, -0.02, 0); barrierRail(g, x - 9, x + 9, 7.4); barrierRail(g, x - 9, x + 9, -7.4); },
  rail: (g, x) => { box(g, 3.6, 0.08, 120, 0x8b8782, x, 0.04, 0); [-0.72, 0.72].forEach(dx => box(g, 0.12, 0.18, 120, 0x666a70, x + dx, 0.14, 0)); for (let z = -30; z < 30; z += 0.9) box(g, 2.3, 0.08, 0.3, 0x5a4330, x, 0.1, z); },
  drain: (g, x) => { box(g, 1.4, 0.04, 0.9, 0x222428, x + 1, 0.04, 6.6); for (let i = 0; i < 5; i++) box(g, 0.05, 0.05, 0.8, 0x777b82, x + 0.5 + i * 0.25, 0.07, 6.6); },
  hydrant: (g, x) => { cyl(g, 0.22, 0.26, 0.9, 0xd32020, x + 1, 0.45, 7.9); sph(g, 0.24, 0xd32020, x + 1, 0.95, 7.9); box(g, 0.9, 0.04, 3.2, 0xffd23c, x + 1, 0.04, 5.6).material = M(0xffd23c, 1, 0, { transparent: true, opacity: 0.6 }); },
  parked: (g, x) => { const c = car(0xf2b01e); c.position.set(x + 6, 0, 6.3); c.rotation.y = PI / 2; g.add(c); },
  hill: (g, x) => { const h = sph(g, 7, 0x4f9e43, x + 7, 0, -8); h.scale.set(1, 0.9, 1); tree(g, x + 4, -10); },
  sgn: (g, x) => { sign(g, x + 1, 8.8, 'ban', '', 0, 3.4); },
};
