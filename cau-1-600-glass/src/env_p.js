import * as K from './kit.js';
import { E } from './env_o.js';
const { THREE, PI, ss, box, rbox, cyl, sph, mark, tree, building, board, zebra, person, M, bas, asphalt, tex } = K;
const G = () => new THREE.Group();
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const flat = (g, x0, x1, z0, z1, c, y = 0.04, op) => { const m = mark(g, (x0 + x1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0), Math.abs(z1 - z0), c, y); if (op != null) { m.material.transparent = true; m.material.opacity = op; } return m; };
const textFlat = (g, text, x, z, w, h, bg, fg, y = 0.07) => {
  const c = document.createElement('canvas'); c.width = 256; c.height = Math.round(256 * h / w);
  const q = c.getContext('2d'); if (bg) { q.fillStyle = bg; q.fillRect(0, 0, c.width, c.height); }
  q.fillStyle = fg; q.font = `bold ${c.height * 0.7}px system-ui,sans-serif`; q.textAlign = 'center'; q.textBaseline = 'middle';
  q.fillText(text, c.width / 2, c.height / 2 + 4);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true }));
  m.rotation.x = -PI / 2; m.position.set(x, y, z); g.add(m); return m;
};
const water = (g, x0, x1, z0, z1) => flat(g, x0, x1, z0, z1, 0x3b8fd8, 0.07);
const median = (g, x0, x1) => box(g, x1 - x0, 0.8, 0.55, 0xb9bec6, (x0 + x1) / 2, 0.4, 0);

const triArrow = (g, x, z, rotZ = 0, w = 0.88, l = 1.1, col = 0xffffff, y = 0.052) => {
  const sh = new THREE.Shape();
  sh.moveTo(l * 0.55, 0); sh.lineTo(-l * 0.45, w / 2); sh.lineTo(-l * 0.25, 0); sh.lineTo(-l * 0.45, -w / 2); sh.closePath();
  const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), bas(col, { side: THREE.DoubleSide }));
  m.rotation.x = -PI / 2; m.rotation.z = rotZ; m.position.set(x, y, z); g.add(m); return m;
};

/* Vạch kẻ đường vẽ lên mặt đường chuẩn QCVN 41 */
const line = (g, style, col, z = 0, x0 = -24, x1 = 26) => {
  const c = col === 'y' ? 0xf2d03a : 0xffffff;
  if (style === 'dash') for (let x = x0; x < x1; x += 5) flat(g, x, x + 2.6, z - 0.08, z + 0.08, c, 0.045);
  else if (style === 'solid') flat(g, x0, x1, z - 0.09, z + 0.09, c, 0.045);
  else { flat(g, x0, x1, z - 0.22, z - 0.07, c, 0.045); flat(g, x0, x1, z + 0.07, z + 0.22, c, 0.045); }
};
E.line = (g, c, p) => { line(g, p.style, p.col); return { nodash: true }; };

/* Mũi tên chỉ hướng trên mặt đường đặt trước nút giao */
E.arrow = (g, c, p) => {
  const t = p.t, W = 0xffffff;
  [-3.5, 2.2].forEach(x => {
    const z = 3.6;
    flat(g, x - 0.9, x + 1.2, z - 0.14, z + 0.14, W, 0.05);
    if (t.includes('S')) { flat(g, x + 1.2, x + 2.4, z - 0.14, z + 0.14, W, 0.05); triArrow(g, x + 2.8, z, 0); }
    if (t.includes('R')) { flat(g, x + 0.85, x + 1.15, z, z + 1.35, W, 0.05); triArrow(g, x + 1.0, z + 1.72, -PI / 2); }
    if (t.includes('L')) { flat(g, x + 0.85, x + 1.15, z - 1.35, z, W, 0.05); triArrow(g, x + 1.0, z - 1.72, PI / 2); }
  });
  mark(g, 6.4, 3.6, 0.45, 6.8, W, 0.048);
  return { side: true, nodash: false };
};

/* Vạch mũi tên chữ V giữ khoảng cách 50m */
E.chev50 = (g) => {
  line(g, 'solid', 'w', 7.0); line(g, 'dash', 'w', 0);
  [-7, 1, 9].forEach((x, idx) => {
    [0, 0.9].forEach(dx => {
      const a = box(g, 1.15, 0.02, 0.16, 0xffffff, x + dx, 0.05, 3.15, bas(0xffffff)); a.rotation.y = 0.62;
      const b = box(g, 1.15, 0.02, 0.16, 0xffffff, x + dx, 0.05, 4.05, bas(0xffffff)); b.rotation.y = -0.62;
    });
    board(g, `${idx * 50}m`, x, 1.4, 8.6, 1.3, 0.65, '#15803d', '#fff');
  });
  return { nodash: false };
};

/* Vạch hình thoi báo trước có vạch đi bộ qua đường */
E.diam = (g) => {
  zebra(g, 0.5, -7, 7, 3.0);
  mark(g, -2.0, 3.6, 0.45, 6.8, 0xffffff, 0.048);
  [-9.5, -5.8].forEach(x => [-3.6, 3.6].forEach(z => {
    const d = box(g, 1.75, 0.02, 1.75, 0xffffff, x, 0.05, z, bas(0xffffff)); d.rotation.y = PI / 4;
    const e = box(g, 1.25, 0.024, 1.25, 0x3a3e45, x, 0.054, z, bas(0x3a3e45)); e.rotation.y = PI / 4;
  }));
  return {};
};

/* Vạch zích-zắc vàng điểm dừng xe buýt vẽ sát lề trên mặt nhựa (y = 0.05, KHÔNG lơ lửng!) */
E.zig = (g) => {
  const yCol = 0xf2d03a;
  for (let i = 0; i < 6; i++) {
    const x0 = -3.6 + i * 2.0;
    const a = box(g, 1.38, 0.02, 0.18, yCol, x0 + 0.5, 0.05, 6.2, bas(yCol)); a.rotation.y = 0.72;
    const b = box(g, 1.38, 0.02, 0.18, yCol, x0 + 1.5, 0.05, 6.2, bas(yCol)); b.rotation.y = -0.72;
  }
  box(g, 3.4, 0.16, 1.7, 0xcdd6e0, 3, 2.7, 8.9);
  [-1.3, 1.3].forEach(dx => cyl(g, 0.055, 0.055, 2.7, 0x555b66, 3 + dx, 1.35, 8.9));
  board(g, 'TRẠM XE BUÝT', 3, 3.25, 8.9, 2.2, 0.62, '#1f6fd6', '#fff');
  const w = person(0x2a7bd0); w.position.set(5.4, 0.18, 8.6); g.add(w);
  return { noNearSign: true };
};

/* Biển phụ & bối cảnh chỉ dẫn */
E.disPark = (g, c) => { [-5.8, 7.6, 11.4].forEach((x, i) => { const v = [c.V.car2(), c.V.taxi(), c.V.car3()][i]; v.position.set(x, 0, 6.1); v.rotation.y = PI / 2; g.add(v); }); flat(g, -0.6, 3.8, 4.9, 7.1, 0x1f6fd6, 0.05, 0.85); textFlat(g, '♿', 1.6, 6.0, 2, 1.6, null, '#fff'); return { noNearSign: true }; };
E.halfCurb = (g) => { flat(g, -3, 8, 7.2, 11, 0xd8d2c4, 0.2); box(g, 11, 0.2, 3.8, 0xd8d2c4, 2.5, 0.1, 9.1); [[-1, 10.4], [6, 9.8]].forEach(([x, z], i) => { const p = person([0x2a7bd0, 0xd0432a][i]); p.position.set(x, 0.2, z); g.add(p); }); return { noNearSign: true }; };
E.policePost = (g) => { building(g, 4, -15, 9, 5, 6, 0xf2f2f2); box(g, 3, 0.8, 0.2, 0x1f6fd6, 4, 5.2, -11.9); board(g, 'TRẠM CSGT', 4, 3.4, -11.8, 4.4, 1.1, '#fff', '#111'); const p = K.police(); p.position.set(7, 0, -8.4); g.add(p); return { noback: true }; };
E.round = (g) => {
  const C = 7, R = 4.6;
  const ring = new THREE.Mesh(new THREE.RingGeometry(R - 3, R + 2.4, 48), new THREE.MeshStandardMaterial({ color: 0x3a3e45, side: THREE.DoubleSide }));
  ring.rotation.x = -PI / 2; ring.position.set(C, 0.035, 0); g.add(ring);
  const isl = new THREE.Mesh(new THREE.CylinderGeometry(R - 3.2, R - 3.2, 0.3, 32), M(0x4f9e43)); isl.position.set(C, 0.15, 0); g.add(isl);
  tree(g, C, 0, 0.8);
  const rg = new THREE.Mesh(new THREE.RingGeometry(R - 3.2, R - 3, 48), bas(0xcfcfcf, { side: THREE.DoubleSide }));
  rg.rotation.x = -PI / 2; rg.position.set(C, 0.32, 0); g.add(rg);
  for (let a = 0; a < 6; a++) { const th = a * PI / 3; triArrow(g, C + (R - 1.1) * Math.cos(th), -(R - 1.1) * Math.sin(th), th + PI / 2, 0.55, 0.85, 0xffffff, 0.06); }
  return { nodash: false, side: true };
};
E.roundPath = (R, C) => { const k = []; let t = 0; k.push([0, -11, 3.6]); t = 1.6; k.push([t, 1.2, 3.5]); for (let a = -50; a <= 270; a += 24) { const r = a * PI / 180; t += 0.35; k.push([t, C + R * Math.cos(r), -R * Math.sin(r)]); } k.push([t + 0.5, 14, 3.4]); k.push([t + 1.2, 22, 3.4]); return { k, ev: 2.0, dur: t + 1.4 }; };
E.board3 = (g, c, p) => { [-8.2, 8.2].forEach(z => cyl(g, 0.16, 0.16, 6.2, 0x777d85, 3, 3.1, z)); box(g, 0.3, 0.3, 16.8, 0x777d85, 3, 6.2, 0); p.b.forEach(([t, z, bg, fg, w, h]) => board(g, t, 3, 5.0, z, w, h, bg, fg, 0)); if (p.water) water(g, -20, 30, -30, -12); return { noback: !!p.water }; };
E.flyover = (g, c, p = {}) => {
  const x = 9.2, H = 4.6;
  /* Cầu vượt bắc ngang phía trên + xe lưu thông trên cầu */
  box(g, 7.2, 0.55, 52, 0x94a3b8, x, H, 0);
  box(g, 6.6, 0.08, 52, 0x3a3e45, x, H + 0.3, 0);
  for (let z = -22; z <= 22; z += 4.5) box(g, 0.14, 0.02, 2.2, 0xf2d03a, x, H + 0.35, z);
  [-11.5, 11.5].forEach(z => box(g, 1.8, H, 1.8, 0x7c8594, x, H / 2, z));
  [-3.5, 3.5].forEach(dx => box(g, 0.22, 0.65, 52, 0xcbd5e1, x + dx, H + 0.58, 0));
  const upCar = c.V.car3(); upCar.visible = true; g.add(upCar);

  /* Nhánh nối liên thông giữa đường dưới và cầu vượt (câu 457, 458) */
  let rampCar = null;
  if (p.inter || p.rampL || p.rampR) {
    const dirS = p.rampL ? -1 : 1;
    const pts = [];
    for (let i = 0; i <= 10; i++) {
      const u = i / 10;
      const rx = 0.5 + u * 8.4;
      const rz = 6.2 + Math.sin(u * PI * 0.5) * 6.8 * dirS;
      const ry = ss(u) * (H + 0.28);
      pts.push([rx, ry, rz]);
    }
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
      const segM = box(g, len + 0.35, 0.28, 3.4, 0x475569, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
      segM.rotation.y = -Math.atan2(b[2] - a[2], b[0] - a[0]);
      segM.rotation.z = Math.atan2(b[1] - a[1], len);
    }
    if (p.inter) {
      board(g, 'QUỐC LỘ 1 ↑', 3.6, 5.7, 2.2, 3.8, 1.0, '#1d4ed8', '#fff', 0);
      board(g, 'QUỐC LỘ 6 ↱', 3.6, 5.7, 6.2, 3.8, 1.0, '#15803d', '#fff', 0);
      rampCar = c.V.taxi(); g.add(rampCar);
    }
  }
  return {
    upd(t) {
      const uz = ((t * 6.5) % 44) - 22;
      upCar.position.set(x + 1.6, H + 0.34, uz);
      upCar.rotation.y = 0;
      if (rampCar) {
        const u = (t * 0.28) % 1;
        const rx = -4 + u * 13.0;
        const cl = clamp((rx - 0.5) / 8.4, 0, 1);
        const rz = rx < 0.5 ? 5.2 : 6.2 + Math.sin(cl * PI * 0.5) * 6.8;
        const ry = ss(cl) * (H + 0.32);
        rampCar.position.set(rx, ry, rz);
        rampCar.rotation.order = 'YXZ';
        rampCar.rotation.y = PI / 2 - cl * 0.55;
        rampCar.rotation.x = -(cl > 0.05 && cl < 0.95 ? 0.28 : 0);
      }
    }
  };
};
E.lanes4 = (g) => { [-3.6, 0, 3.6].forEach(z => { for (let x = -18; x < 24; x += 5) flat(g, x, x + 2.6, z - 0.08, z + 0.08, 0xffffff, 0.045); }); [-5.4, -1.8, 1.8, 5.4].forEach(z => triArrow(g, 5, z, 0, 0.78, 1.0)); return { nodash: true }; };
E.merge = (g, c) => {
  median(g, -30, 30);
  const rp = G(); rp.position.set(9, 0, 11); rp.rotation.y = -0.45; g.add(rp);
  flat(rp, -9, 9, -1.8, 1.8, 0x3a3e45, 0.05); flat(rp, -9, 9, -1.9, -1.8, 0xffffff, 0.06);
  const v = c.V.car2(); v.visible = false; g.add(v);
  return { noNearSign: true, upd(t, lt) { v.visible = true; v.userData.hd = undefined; K.follow(v, [[0, 0, 12.5], [1.2, 4, 10.5], [2.2, 9, 6.0], [3.0, 12, 3.7], [5.5, 22, 3.7]], lt + 1.0, 0, false); } };
};
E.hwName = (g) => { [-8.2, 8.2].forEach(z => cyl(g, 0.16, 0.16, 6.6, 0x777d85, 3, 3.3, z)); box(g, 0.3, 0.3, 16.8, 0x777d85, 3, 6.5, 0); board(g, 'TP.HCM – TRUNG LƯƠNG', 3, 5.4, 0, 7, 1.7, '#1a8a4a', '#fff', 0); board(g, 'CT.01   100 | 60', 3, 3.4, 0, 5, 1.1, '#1a8a4a', '#fff', 0); median(g, -30, 30); return {}; };
E.restArea = (g) => { building(g, 11, 15, 5, 3.5, 5, 0xe8c07a); board(g, 'ĂN UỐNG', 11, 4.2, 12.3, 3, 0.7, '#1a8a4a', '#fff'); building(g, 17, 15, 5, 3.5, 5, 0xc7d3de); board(g, 'THÔNG TIN', 17, 4.2, 12.3, 3, 0.7, '#1f6fd6', '#fff'); [8.5, 10.2, 11.9].forEach(x => box(g, 0.5, 1.3, 0.5, 0xd32020, x, 0.65, 9.8)); box(g, 6, 0.2, 3, 0xdde0e4, 10.2, 3.2, 9.8); board(g, 'XĂNG DẦU', 10.2, 3.9, 8.3, 3, 0.6, '#ffd400', '#111'); return { side: true, noNearSign: true }; };
E.weigh = (g) => { flat(g, 7, 13, 1.6, 5.6, 0x2c2f35, 0.05); flat(g, 7, 13, 1.6, 1.75, 0xf2c200, 0.06); flat(g, 7, 13, 5.45, 5.6, 0xf2c200, 0.06); building(g, 10, -13, 7, 4.5, 5, 0xe3d2c3); board(g, 'TRẠM KIỂM TRA TẢI TRỌNG', 10, 4.6, -10.4, 6, 0.9, '#1a8a4a', '#fff'); return { noback: true }; };

/* Cao tốc 3 làn cùng chiều + đảo chướng ngại vật & biển sọc vàng-đen chuẩn chiều tránh (câu 470–474) */
const chevronMarkerTex = (kind = 'B') => tex(128, 320, (c, W, H) => {
  c.fillStyle = '#facc15'; c.fillRect(0, 0, W, H);
  c.fillStyle = '#18181b';
  for (let y = -40; y < H + 60; y += 72) {
    c.beginPath();
    if (kind === 'L') { /* Sọc dốc xuống sang trái -> đi bên trái */
      c.moveTo(0, y + 40); c.lineTo(W, y); c.lineTo(W, y + 34); c.lineTo(0, y + 74);
    } else if (kind === 'R') { /* Sọc dốc xuống sang phải -> đi bên phải */
      c.moveTo(0, y); c.lineTo(W, y + 40); c.lineTo(W, y + 74); c.lineTo(0, y + 34);
    } else { /* Mũi V úp chia đôi -> đi được cả hai bên trái hoặc phải */
      c.moveTo(0, y + 40); c.lineTo(W / 2, y); c.lineTo(W, y + 40); c.lineTo(W, y + 74); c.lineTo(W / 2, y + 34); c.lineTo(0, y + 74);
    }
    c.closePath(); c.fill();
  }
  c.strokeStyle = '#18181b'; c.lineWidth = 6; c.strokeRect(3, 3, W - 6, H - 6);
});

const curveChevronTex = (dirR = true) => tex(160, 200, (c, W, H) => {
  c.fillStyle = '#facc15'; c.fillRect(0, 0, W, H);
  c.fillStyle = '#111827';
  c.beginPath();
  if (dirR) {
    c.moveTo(26, 16); c.lineTo(92, 16); c.lineTo(142, H / 2); c.lineTo(92, H - 16); c.lineTo(26, H - 16); c.lineTo(78, H / 2);
  } else {
    c.moveTo(134, 16); c.lineTo(68, 16); c.lineTo(18, H / 2); c.lineTo(68, H - 16); c.lineTo(134, H - 16); c.lineTo(82, H / 2);
  }
  c.closePath(); c.fill();
  c.strokeStyle = '#111827'; c.lineWidth = 6; c.strokeRect(3, 3, W - 6, H - 6);
});

E.obst = (g, c, p) => {
  const kind = p.kind || 'B';
  /* Vạch phân 3 làn cao tốc một chiều + hộ lan tôn sóng hai bên */
  [-2.35, 2.35].forEach(z0 => {
    for (let x = -22; x <= 22; x += 5) flat(g, x, x + 2.6, z0 - 0.08, z0 + 0.08, 0xffffff, 0.048);
  });
  [-4.6, 0, 4.6].forEach(z0 => triArrow(g, -7.5, z0, 0, 0.72, 0.95));
  K.barrierRail(g, -22, 24, -7.55);
  K.barrierRail(g, -22, 24, 7.55);

  /* Vị trí chướng ngại vật khớp tuyệt đối với hướng tránh:
     - kind === 'L' (đi bên trái): chướng ngại vật chắn nửa phải đường (z = +2.8), xe lách sang làn trái (z = -4.2)
     - kind === 'R' (đi bên phải): chướng ngại vật chắn nửa trái đường (z = -2.8), xe lách sang làn phải (z = +4.2)
     - kind === 'B' (đi cả 2 bên): đảo phân dòng nằm chính giữa (z = 0), xe đi được cả làn trái (-4.4) và làn phải (+4.4) */
  const oz = kind === 'L' ? 2.8 : (kind === 'R' ? -2.8 : 0);
  const ow = kind === 'B' ? 2.1 : 3.8;
  rbox(g, 5.2, 0.36, ow, 0xcbd5e1, 5.8, 0.18, oz, 0.1);
  /* Hàng rào sọc đỏ trắng cảnh báo công trường/đảo phân dòng */
  box(g, 0.22, 0.85, ow - 0.3, 0xd32020, 3.35, 0.55, oz);
  box(g, 0.24, 0.28, ow - 0.28, 0xf8fafc, 3.35, 0.55, oz);
  /* Biển chỉ dẫn chướng ngại vật đặt đầu đảo, xoay nhẹ về phía người lái & camera để thấy rõ sọc */
  const signHolder = G();
  signHolder.position.set(3.05, 0, oz);
  signHolder.rotation.y = -0.55;
  g.add(signHolder);
  cyl(signHolder, 0.06, 0.06, 1.85, 0x64748b, 0, 0.92, 0);
  const mk = new THREE.Mesh(
    new THREE.PlaneGeometry(0.76, 1.9),
    new THREE.MeshBasicMaterial({ map: chevronMarkerTex(kind), side: THREE.DoubleSide })
  );
  mk.position.set(0, 1.75, 0.06);
  signHolder.add(mk);
  return { nodash: true, noback: true };
};

E.fork = () => ({});

const buildSharpCurve = (g, dirR) => {
  const s = dirR ? 1 : -1;
  /* Che đoạn đường thẳng phía sau điểm bắt đầu cua để tạo khúc cua cong bán kính nhỏ thật sự */
  box(g, 58, 0.23, 20, 0x68a357, 31, 0.115, 0);
  const N = 14;
  const pts = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N, ang = u * (PI * 0.48);
    const R = 15.5;
    const cx = 1.5 + Math.sin(ang) * R;
    const cz = s * (R - Math.cos(ang) * R);
    pts.push([cx, cz, ang * s]);
  }
  for (let i = 0; i < N; i++) {
    const a = pts[i], b = pts[i + 1];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
    const yaw = -Math.atan2(b[1] - a[1], b[0] - a[0]);
    const segRd = box(g, len + 0.9, 0.06, 14.4, 0x3a3e45, mx, 0.24, mz);
    segRd.rotation.y = yaw;
    if (i % 2 === 0) {
      const cl = box(g, len * 0.75, 0.02, 0.16, 0xf2d03a, mx, 0.28, mz, bas(0xf2d03a));
      cl.rotation.y = yaw;
    }
  }
  /* 3 biển mũi tên chỉ dẫn hướng rẽ đặt dọc lưng đường cong nguy hiểm */
  const cTex = curveChevronTex(dirR);
  [3, 7, 11].forEach(idx => {
    const [px, pz, ang] = pts[idx];
    const nx = Math.sin( Math.abs(ang) ) * 8.4;
    const nz = -s * Math.cos( Math.abs(ang) ) * 8.4;
    const bx = 1.5 + (px - 1.5) * 1.48 + (idx === 3 ? 1.0 : 0);
    const bz = pz - s * 8.2 + (idx - 3) * s * 0.35;
    const post = G();
    post.position.set(bx, 0.22, bz);
    post.rotation.y = -0.35 * s;
    g.add(post);
    cyl(post, 0.06, 0.06, 1.7, 0x64748b, 0, 0.85, 0);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.55), new THREE.MeshBasicMaterial({ map: cTex, side: THREE.DoubleSide }));
    face.position.set(0, 1.85, 0.05);
    post.add(face);
  });
  return {
    bare: true, nodash: true,
    upd(t, lt, car) {
      if (lt > 1.5 && lt < 3.5) {
        car.rotation.order = 'YXZ';
        car.rotation.z = s * 0.11;
      }
    }
  };
};

E.curveL = g => buildSharpCurve(g, false);
E.curveRY = g => buildSharpCurve(g, true);
export { E as E2 };
