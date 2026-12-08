import * as K from './kit.js';
import { kit } from './sc_a.js';
const { THREE, PI, lerp, clamp, seg, ss, M, bas, box, rbox, cyl, sph, car, truck, bus, person, tex } = K;

const g3 = () => new THREE.Group();

/* Nền xưởng kỹ thuật / gara tông xám xanh dịu mắt (không bao giờ chói trắng) */
export function workshopFloor(g, dark = false) {
  const bgCol = dark ? 0x1e2636 : 0x38465c;
  const tileA = dark ? '#2a3447' : '#4d5b73';
  const tileB = dark ? '#232c3d' : '#435066';
  const lineCol = dark ? '#3a475e' : '#354154';
  const t = tex(256, 256, (c, W, H) => {
    c.fillStyle = tileA; c.fillRect(0, 0, W, H);
    c.fillStyle = tileB; c.fillRect(0, 0, 128, 128); c.fillRect(128, 128, 128, 128);
    c.strokeStyle = lineCol; c.lineWidth = 3; c.strokeRect(0, 0, W, H);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(16, 16);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.MeshStandardMaterial({ map: t, roughness: 0.90, metalness: 0.04 }));
  fl.rotation.x = -PI / 2; fl.receiveShadow = true; g.add(fl);
  const wMat = M(bgCol, 0.92);
  const wallB = new THREE.Mesh(new THREE.PlaneGeometry(90, 34), wMat);
  wallB.position.set(0, 17, -14); g.add(wallB);
  const wallL = new THREE.Mesh(new THREE.PlaneGeometry(90, 34), wMat);
  wallL.rotation.y = PI / 2; wallL.position.set(-28, 17, 6); g.add(wallL);
  const wallR = new THREE.Mesh(new THREE.PlaneGeometry(90, 34), wMat);
  wallR.rotation.y = -PI / 2; wallR.position.set(28, 17, 6); g.add(wallR);
  /* Chân tường & đường chỉ xưởng tinh tế */
  box(g, 90, 0.42, 0.25, dark ? 0x334155 : 0x2a3548, 0, 0.21, -13.85);
  box(g, 90, 0.14, 0.12, dark ? 0x475569 : 0x5c6e8a, 0, 2.2, -13.92);
}

/* ==================== VẼ BIỂU TƯỢNG ĐỒNG HỒ TÁP-LÔ CHUẨN ẢNH ĐỀ ==================== */
function drawDashIcon(c, W, H, kind) {
  c.fillStyle = '#0b0e14'; c.fillRect(0, 0, W, H);
  const cx = W / 2, cy = H / 2;
  c.lineCap = 'round'; c.lineJoin = 'round';

  if (kind === 'brake') { /* Câu 227: BRAKE + ((!)) màu cam đỏ */
    const col = '#f57c1f';
    c.fillStyle = col; c.strokeStyle = col;
    c.font = 'bold 46px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('BRAKE', cx, 46);
    c.lineWidth = 13;
    c.beginPath(); c.arc(cx, 152, 58, 0, PI * 2); c.stroke();
    c.beginPath(); c.arc(cx, 152, 78, -0.68 * PI / 2, 0.68 * PI / 2); c.stroke();
    c.beginPath(); c.arc(cx, 152, 78, PI - 0.68 * PI / 2, PI + 0.68 * PI / 2); c.stroke();
    c.fillRect(cx - 8, 114, 16, 46);
    c.beginPath(); c.arc(cx, 180, 9, 0, PI * 2); c.fill();
  } else if (kind === 'oil') { /* Câu 228: Bình dầu đỏ nhỏ giọt */
    const col = '#e52521';
    c.strokeStyle = col; c.fillStyle = col; c.lineWidth = 12;
    c.beginPath();
    c.moveTo(64, 158); c.lineTo(148, 158); c.lineTo(186, 116); c.lineTo(214, 108);
    c.moveTo(186, 116); c.lineTo(136, 116); c.lineTo(124, 106); c.lineTo(64, 106); c.closePath();
    c.stroke();
    /* Tay cầm trái & nắp trên */
    c.beginPath(); c.moveTo(64, 114); c.lineTo(34, 102); c.lineTo(28, 126); c.lineTo(64, 138); c.stroke();
    c.beginPath(); c.moveTo(96, 106); c.lineTo(96, 90); c.moveTo(78, 90); c.lineTo(114, 90); c.stroke();
    /* Giọt dầu rơi */
    c.beginPath(); c.moveTo(220, 126); c.quadraticCurveTo(234, 152, 220, 164); c.quadraticCurveTo(206, 152, 220, 126); c.fill();
  } else if (kind === 'door') { /* Câu 229: Ô tô nhìn từ trên mở 2 cửa đỏ */
    const col = '#e52521';
    c.strokeStyle = col; c.fillStyle = col; c.lineWidth = 12;
    c.beginPath(); c.roundRect(88, 38, 80, 180, 28); c.stroke();
    /* Kính trước & sau */
    c.beginPath(); c.moveTo(98, 84); c.lineTo(158, 84); c.lineTo(150, 106); c.lineTo(106, 106); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(104, 166); c.lineTo(152, 166); c.lineTo(158, 184); c.lineTo(98, 184); c.closePath(); c.fill();
    /* Hai cánh cửa mở xòe sang 2 bên */
    c.lineWidth = 13;
    c.beginPath(); c.moveTo(86, 106); c.lineTo(46, 148); c.moveTo(170, 106); c.lineTo(210, 148); c.stroke();
  } else if (kind === 'belt') { /* Câu 230: Người ngồi cài dây đai đỏ */
    const col = '#e52521';
    c.fillStyle = col; c.strokeStyle = col;
    c.beginPath(); c.arc(cx, 54, 24, 0, PI * 2); c.fill();
    c.beginPath(); c.roundRect(90, 86, 76, 82, 22); c.fill();
    c.lineWidth = 16;
    c.beginPath(); c.moveTo(104, 174); c.lineTo(114, 220); c.moveTo(152, 174); c.lineTo(142, 220); c.stroke();
    /* Dây chéo vai & ngang bụng (viền đen tách lớp rõ nét) */
    c.strokeStyle = '#0b0e14'; c.lineWidth = 20;
    c.beginPath(); c.moveTo(186, 66); c.lineTo(72, 180); c.stroke();
    c.strokeStyle = col; c.lineWidth = 12;
    c.beginPath(); c.moveTo(186, 66); c.lineTo(72, 180); c.stroke();
    c.beginPath(); c.quadraticCurveTo(cx, 156, 188, 182); c.stroke();
    c.beginPath(); c.moveTo(70, 182); c.quadraticCurveTo(cx, 158, 186, 182); c.stroke();
  } else if (kind === 'fuel') { /* Câu 231: Trụ bơm xăng cam đỏ */
    const col = '#e0533c';
    c.fillStyle = col; c.strokeStyle = col; c.lineWidth = 11;
    c.beginPath(); c.roundRect(78, 62, 76, 128, 8); c.stroke();
    c.fillRect(78, 114, 76, 76);
    c.fillRect(66, 188, 100, 14);
    /* Vòi bơm bên phải */
    c.beginPath(); c.moveTo(154, 96); c.lineTo(176, 78); c.lineTo(188, 92); c.stroke();
    c.beginPath(); c.moveTo(154, 154); c.quadraticCurveTo(192, 162, 184, 92); c.stroke();
  } else if (kind === 'temp') { /* Câu 286: Nhiệt kế nước làm mát đỏ */
    const col = '#e52521';
    c.fillStyle = col; c.strokeStyle = col; c.lineWidth = 14;
    c.beginPath(); c.arc(cx, 160, 24, 0, PI * 2); c.fill();
    c.lineWidth = 20; c.beginPath(); c.moveTo(cx, 156); c.lineTo(cx, 48); c.stroke();
    c.lineWidth = 12;
    [62, 92, 122].forEach(y => { c.beginPath(); c.moveTo(cx + 6, y); c.lineTo(cx + 46, y); c.stroke(); });
    /* 2 dải sóng nước */
    const wave = (y, x0, x1) => {
      c.beginPath(); c.moveTo(x0, y);
      for (let x = x0; x < x1; x += 40) c.quadraticCurveTo(x + 10, y - 10, x + 20, y), c.quadraticCurveTo(x + 30, y + 10, x + 40, y);
      c.stroke();
    };
    wave(172, 42, 92); wave(172, 164, 214);
    wave(206, 46, 210);
  } else if (kind === 'engine') { /* Câu 287: Check Engine vàng cam */
    const col = '#f5b324';
    c.strokeStyle = col; c.fillStyle = col; c.lineWidth = 11;
    c.beginPath();
    c.moveTo(68, 102); c.lineTo(94, 102); c.lineTo(106, 88); c.lineTo(158, 88);
    c.lineTo(170, 106); c.lineTo(188, 106); c.lineTo(188, 122); c.lineTo(204, 114);
    c.lineTo(214, 124); c.lineTo(214, 162); c.lineTo(202, 172); c.lineTo(188, 162);
    c.lineTo(188, 176); c.lineTo(104, 176); c.lineTo(86, 158); c.lineTo(68, 158); c.closePath();
    c.stroke();
    /* Cánh quạt trái & nắp dầu trên */
    c.beginPath(); c.moveTo(50, 96); c.lineTo(50, 164); c.moveTo(50, 130); c.lineTo(68, 130); c.stroke();
    c.beginPath(); c.moveTo(132, 88); c.lineTo(132, 70); c.moveTo(110, 70); c.lineTo(154, 70); c.stroke();
  } else if (kind === 'tire') { /* Câu 288: Áp suất lốp (!) vàng */
    const col = '#f7df1e';
    c.strokeStyle = col; c.fillStyle = col; c.lineWidth = 15;
    c.beginPath();
    c.moveTo(82, 68); c.bezierCurveTo(44, 108, 48, 168, 82, 192);
    c.lineTo(174, 192); c.bezierCurveTo(208, 168, 212, 108, 174, 68);
    c.stroke();
    /* Gai lốp dưới đáy */
    for (let x = 84; x <= 172; x += 22) c.fillRect(x - 6, 192, 12, 12);
    /* Dấu chấm than giữa */
    c.fillRect(cx - 9, 84, 18, 56);
    c.beginPath(); c.arc(cx, 164, 10, 0, PI * 2); c.fill();
  } else if (kind === 'abs') { /* Câu 289: ((ABS)) cam (ảnh đề gốc có chữ ABS trong vòng tròn) */
    const col = '#f58220';
    c.strokeStyle = col; c.fillStyle = col; c.lineWidth = 12;
    c.beginPath(); c.arc(cx, cy, 62, 0, PI * 2); c.stroke();
    c.beginPath(); c.arc(cx, cy, 84, -0.68 * PI / 2, 0.68 * PI / 2); c.stroke();
    c.beginPath(); c.arc(cx, cy, 84, PI - 0.68 * PI / 2, PI + 0.68 * PI / 2); c.stroke();
    c.font = 'bold 46px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('ABS', cx, cy + 3);
  } else if (kind === 'steer') { /* Câu 295: Vô lăng đỏ + ! */
    const col = '#eb342e';
    c.strokeStyle = col; c.fillStyle = col; c.lineWidth = 13;
    const sx = 104, sy = 128, r = 64;
    c.beginPath(); c.arc(sx, sy, r, 0, PI * 2); c.stroke();
    c.beginPath(); c.arc(sx, sy, 18, 0, PI * 2); c.stroke();
    c.lineWidth = 14;
    c.beginPath();
    c.moveTo(sx - r + 4, sy - 6); c.lineTo(sx + r - 4, sy - 6);
    c.moveTo(sx - 14, sy + 12); c.lineTo(sx - 34, sy + r - 8);
    c.moveTo(sx + 14, sy + 12); c.lineTo(sx + 34, sy + r - 8);
    c.stroke();
    /* Dấu chấm than bên phải */
    c.fillRect(196, 78, 18, 66);
    c.beginPath(); c.arc(205, 170, 10, 0, PI * 2); c.fill();
  } else if (kind === 'hazard') { /* Câu 299: Tam giác đôi đỏ khẩn cấp */
    const col = '#ef231c';
    c.strokeStyle = col; c.lineWidth = 12;
    c.beginPath(); c.moveTo(cx, 44); c.lineTo(214, 198); c.lineTo(42, 198); c.closePath(); c.stroke();
    c.lineWidth = 9;
    c.beginPath(); c.moveTo(cx, 84); c.lineTo(182, 180); c.lineTo(74, 180); c.closePath(); c.stroke();
  } else if (kind === 'eco') { /* Câu 300: Nền xanh lá chữ ECO (đúng y ảnh đề câu 300) */
    c.fillStyle = '#18e618'; c.fillRect(18, 56, 220, 144);
    c.fillStyle = '#0a120a'; c.font = 'bold 88px Georgia,serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('ECO', cx, cy + 4);
  }
}

/* Mô hình bộ phận 3D hiện ra SAU KHI TRẢ LỜI cho các câu đèn báo táp-lô */
function buildSubsystemModel(g, kind) {
  const p = g3(); p.position.set(4.6, 0.2, 0.2); g.add(p);
  /* Bệ trưng bày kỹ thuật */
  cyl(p, 2.1, 2.3, 0.24, 0x2a3140, 0, 0.12, 0);
  cyl(p, 2.12, 2.12, 0.05, 0x3b82f6, 0, 0.25, 0, 0, 0, bas(0x3b82f6));

  let anim = () => {};
  if (kind === 'brake') {
    /* Đĩa phanh + má phanh đang kẹp + cần phanh tay kéo lên */
    const disc = cyl(p, 1.05, 1.05, 0.16, 0xb8c0cc, -0.4, 1.35, 0, PI / 2, 0, M(0xcfd6e0, 0.3, 0.75));
    cyl(p, 0.38, 0.38, 0.22, 0x4b5563, -0.4, 1.35, 0, PI / 2, 0);
    rbox(p, 0.55, 0.72, 0.36, 0xd32020, 0.32, 1.62, 0, 0.06);
    const lev = g3(); lev.position.set(0.95, 0.55, 0.3); p.add(lev);
    box(lev, 0.22, 0.18, 1.35, 0x1f242d, 0, 0.1, -0.5).rotation.x = 0.58;
    cyl(lev, 0.05, 0.05, 0.18, 0xe5e7eb, 0, 0.52, -1.06, 0.58, 0);
    anim = t => { disc.rotation.z = Math.sin(t * 2) * 0.03; };
  } else if (kind === 'oil') {
    /* Các-te dầu cắt dọc với mức dầu thấp + giọt dầu cảnh báo */
    box(p, 2.2, 1.1, 1.4, 0x374151, 0, 0.95, 0);
    box(p, 2.0, 0.26, 1.44, 0xd97706, 0, 0.56, 0, bas(0xd97706));
    rbox(p, 1.7, 0.9, 1.1, 0x6b7280, 0, 1.85, 0, 0.1);
    cyl(p, 0.22, 0.22, 0.22, 0xd32020, 0, 2.4, 0);
    const drop = sph(p, 0.14, 0xe52521, 1.25, 1.5, 0, bas(0xe52521));
    anim = t => { const u = (t * 1.1) % 1; drop.position.y = 1.7 - u * 1.2; };
  } else if (kind === 'door') {
    const c = car(0x2563eb); c.scale.setScalar(0.68); c.position.set(0, 0.24, 0); c.rotation.y = -0.5; p.add(c);
    const dL = g3(); dL.position.set(0.62, 0.72, 0.35); p.add(dL);
    const doorMesh = box(dL, 0.08, 0.52, 0.92, 0xef4444, 0, 0, -0.45);
    anim = t => { dL.rotation.y = 0.35 + 0.35 * Math.abs(Math.sin(t * 2.2)); doorMesh.visible = true; };
  } else if (kind === 'belt') {
    rbox(p, 1.1, 0.22, 1.05, 0x334155, 0, 0.55, 0, 0.06);
    rbox(p, 1.05, 1.45, 0.22, 0x334155, 0, 1.35, -0.42, 0.06);
    rbox(p, 0.62, 0.36, 0.2, 0x475569, 0, 2.22, -0.4, 0.06);
    const dr = person(0x3b82f6); dr.position.set(0, 0.2, 0.05); dr.scale.setScalar(0.95);
    dr.userData.legL.rotation.x = dr.userData.legR.rotation.x = -1.3; p.add(dr);
    const strap = box(p, 0.11, 1.35, 0.04, 0xef4444, 0, 1.36, 0.24, bas(0xef4444));
    strap.rotation.z = 0.55;
    anim = t => { strap.material.color.setHex(Math.floor(t * 3) % 2 ? 0xef4444 : 0xfbbf24); };
  } else if (kind === 'fuel') {
    /* Bình nhiên liệu cạn + trụ bơm xăng */
    rbox(p, 1.5, 0.9, 1.1, 0x475569, -0.45, 0.85, 0, 0.12);
    const lvl = box(p, 1.36, 0.14, 1.14, 0xf59e0b, -0.45, 0.5, 0, bas(0xf59e0b));
    rbox(p, 0.75, 1.75, 0.55, 0xd32020, 0.95, 1.12, 0, 0.06);
    box(p, 0.52, 0.42, 0.58, 0xe5e7eb, 0.95, 1.5, 0);
    anim = t => { lvl.scale.y = 0.7 + 0.3 * Math.sin(t * 4); };
  } else if (kind === 'temp') {
    /* Két nước làm mát + quạt + lốc máy quá nhiệt bốc hơi */
    box(p, 1.6, 1.5, 0.32, 0x334155, -0.35, 1.15, 0.45);
    for (let y = 0.55; y <= 1.75; y += 0.15) box(p, 1.44, 0.04, 0.35, 0x94a3b8, -0.35, y, 0.45);
    const fan = g3(); fan.position.set(-0.35, 1.15, 0.22); p.add(fan);
    for (let i = 0; i < 4; i++) { const bl = box(fan, 0.95, 0.16, 0.04, 0x1e293b, 0, 0, 0); bl.rotation.z = (i * PI) / 4; }
    const blk = rbox(p, 1.3, 1.2, 1.1, 0xdc2626, 0.35, 1.05, -0.35, 0.1);
    const steam = [0, 1, 2, 3].map(() => sph(p, 0.2, 0xf1f5f9, 0, 2, 0, bas(0xf1f5f9, { transparent: true, opacity: 0.65 })));
    anim = t => {
      fan.rotation.z = t * 5;
      blk.material.emissive = new THREE.Color(0x991b1b); blk.material.emissiveIntensity = 0.4 + 0.3 * Math.sin(t * 5);
      steam.forEach((s, i) => { const u = (t * 0.9 + i * 0.25) % 1; s.position.set(-0.2 + (i - 1.5) * 0.28, 1.85 + u * 1.4, 0.2); s.scale.setScalar(0.6 + u * 0.9); s.material.opacity = 0.65 * (1 - u); });
    };
  } else if (kind === 'engine') {
    /* Khối động cơ I4 có puly dây đai & đèn chẩn đoán vàng */
    const blk = rbox(p, 1.7, 1.25, 1.15, 0x64748b, 0, 1.05, 0, 0.1, M(0x64748b, 0.4, 0.6));
    rbox(p, 1.6, 0.36, 1.0, 0x1e293b, 0, 1.82, 0, 0.08);
    [-0.5, -0.17, 0.17, 0.5].forEach(x => cyl(p, 0.11, 0.11, 0.4, 0xf59e0b, x, 2.02, 0));
    const pul1 = cyl(p, 0.34, 0.34, 0.14, 0x1f2937, 0.94, 0.8, 0, 0, PI / 2);
    const pul2 = cyl(p, 0.22, 0.22, 0.14, 0x1f2937, 0.94, 1.45, 0.28, 0, PI / 2);
    anim = t => { pul1.rotation.x = t * 6; pul2.rotation.x = t * 9; blk.material.emissive = new THREE.Color(0xd97706); blk.material.emissiveIntensity = 0.25 + 0.25 * Math.sin(t * 5); };
  } else if (kind === 'tire') {
    /* Lốp xe non hơi bị xẹp phình phần tiếp đất */
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.34, 16, 32), M(0x1e2229, 0.85));
    tire.position.set(0, 1.05, 0); tire.scale.set(1.14, 0.82, 1.0); p.add(tire);
    cyl(p, 0.56, 0.56, 0.38, 0xcbd5e1, 0, 1.05, 0, PI / 2, 0, M(0xcbd5e1, 0.3, 0.8));
    const hiss = [0, 1, 2].map(() => sph(p, 0.1, 0xfef08a, 0, 0, 0, bas(0xfef08a)));
    anim = t => { hiss.forEach((h, i) => { const u = (t * 1.6 + i / 3) % 1; h.position.set(0.85 + u * 0.8, 0.55 + u * 0.4, 0.2); h.scale.setScalar(1 - u * 0.7); }); };
  } else if (kind === 'abs') {
    /* Đĩa phanh thông gió + cụm ABS nhấp nhả chống bó cứng */
    const rot = g3(); rot.position.set(0, 1.3, 0); p.add(rot);
    cyl(rot, 1.08, 1.08, 0.16, 0xd1d5db, 0, 0, 0, PI / 2, 0, M(0xd1d5db, 0.28, 0.8));
    for (let i = 0; i < 8; i++) { const sp = box(rot, 1.9, 0.08, 0.18, 0x6b7280, 0, 0, 0); sp.rotation.z = (i * PI) / 8; }
    const cal = rbox(p, 0.58, 0.78, 0.42, 0xf58220, 0.78, 1.55, 0, 0.08);
    anim = t => { rot.rotation.z = -t * 4; cal.position.x = 0.78 + 0.04 * Math.sin(t * 24); };
  } else if (kind === 'steer') {
    /* Vô lăng + trục lái + thước lái bánh răng */
    const sw = g3(); sw.position.set(0, 1.95, 0.45); sw.rotation.x = -0.45; p.add(sw);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.075, 12, 28), M(0xdc2626, 0.4)); sw.add(rim);
    box(sw, 1.18, 0.1, 0.08, 0xdc2626, 0, 0, 0); box(sw, 0.1, 0.6, 0.08, 0xdc2626, 0, -0.3, 0);
    cyl(p, 0.07, 0.07, 1.35, 0x94a3b8, 0, 1.35, 0.12, -0.45, 0);
    const rack = box(p, 2.2, 0.16, 0.18, 0xf59e0b, 0, 0.72, -0.2);
    anim = t => { const s = Math.sin(t * 3.5); sw.rotation.z = s * 0.55; rack.position.x = s * 0.28; };
  } else if (kind === 'hazard') {
    /* Xe ô tô nháy đồng thời 4 đèn xi-nhan khẩn cấp */
    const c = car(0x3b82f6); c.scale.setScalar(0.68); c.position.set(0, 0.25, 0); c.rotation.y = 0.55; p.add(c);
    anim = t => { const on = Math.floor(t * 3.5) % 2 === 0; [...c.userData.bl, ...c.userData.br].forEach(b => { b.visible = on; }); };
  } else if (kind === 'eco') {
    const c = car(0x16a34a); c.scale.setScalar(0.68); c.position.set(0, 0.25, 0); c.rotation.y = 0.55; p.add(c);
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.04, 8, 36), bas(0x22c55e));
    ring1.rotation.x = PI / 2; ring1.position.set(0, 0.65, 0); p.add(ring1);
    anim = t => { ring1.position.y = 0.45 + ((t * 0.8) % 1) * 1.1; };
  }
  return { grp: p, anim };
}

/* Cụm đồng hồ táp-lô 3D dùng chung (Trước khi trả lời: CHỈ hiện icon chuẩn, KHÔNG chữ lộ đáp án;
   Sau khi trả lời: mở rộng sang mô hình 3D bộ phận xe tương ứng!) */
export function dashCluster(iconKey, explainTxt) {
  return g => {
    workshopFloor(g, true);
    const k = kit(g);
    const dashG = g3(); g.add(dashG);

    /* Mặt táp-lô vòm cong + tấm nền tối phẳng + 2 đồng hồ tua máy / tốc độ + màn hình cảnh báo trung tâm */
    rbox(dashG, 6.9, 3.2, 1.15, 0x151922, 0, 1.95, -0.58, 0.24, M(0x151922, 0.72, 0.16));
    /* Tấm nền kính mặt đồng hồ phẳng ở z = 0.08 (mặt trước z = 0.14) — không dùng rbox dày che mất mặt đồng hồ */
    box(dashG, 6.36, 2.66, 0.12, 0x090d14, 0, 1.95, 0.08, M(0x090d14, 0.55, 0.12));

    /* Đồng hồ trái (RPM) & phải (km/h) với kim chỉ dao động nhẹ như xe đang nổ máy */
    const dialTex = (max, unit) => tex(256, 256, (c, W, H) => {
      c.clearRect(0, 0, W, H);
      c.fillStyle = '#0d131f'; c.beginPath(); c.arc(128, 128, 118, 0, PI * 2); c.fill();
      c.strokeStyle = '#475569'; c.lineWidth = 8; c.beginPath(); c.arc(128, 128, 114, 0, PI * 2); c.stroke();
      for (let i = 0; i <= 8; i++) {
        const a = PI * 0.75 + (i / 8) * PI * 1.5;
        c.strokeStyle = i >= 7 ? '#ef4444' : '#cbd5e1'; c.lineWidth = 6;
        c.beginPath(); c.moveTo(128 + Math.cos(a) * 84, 128 + Math.sin(a) * 84); c.lineTo(128 + Math.cos(a) * 106, 128 + Math.sin(a) * 106); c.stroke();
      }
      c.fillStyle = '#cbd5e1'; c.font = 'bold 24px system-ui,sans-serif'; c.textAlign = 'center'; c.fillText(unit, 128, 186);
    });
    const needles = [];
    [-2.08, 2.08].forEach((dx, i) => {
      const dm = new THREE.Mesh(new THREE.PlaneGeometry(1.88, 1.88), new THREE.MeshBasicMaterial({ map: dialTex(i ? 200 : 8, i ? 'km/h' : 'x1000 rpm'), transparent: true }));
      dm.position.set(dx, 1.94, 0.165); dashG.add(dm);
      const piv = g3(); piv.position.set(dx, 1.94, 0.19); dashG.add(piv);
      box(piv, 0.66, 0.055, 0.025, 0xef4444, 0.28, 0, 0, bas(0xef4444));
      cyl(piv, 0.11, 0.11, 0.04, 0x94a3b8, 0, 0, 0.01, PI / 2, 0, M(0x94a3b8, 0.3, 0.7), 12);
      piv.rotation.z = i ? 2.45 : 2.15;
      needles.push({ piv, base: i ? 2.45 : 2.15, amp: i ? 0.06 : 0.14 });
    });

    /* Màn hình trung tâm hiển thị ĐÚNG KÝ HIỆU ĐÈN BÁO nhấp nháy nổi bật (không bị khung rbox che) */
    const glowCols = {
      brake: 0xf57c1f, oil: 0xe52521, door: 0xe52521, belt: 0xe52521, fuel: 0xe0533c,
      temp: 0xe52521, engine: 0xf5b324, tire: 0xf7df1e, abs: 0xf58220, steer: 0xeb342e,
      hazard: 0xef231c, eco: 0x22c55e
    };
    const warnCol = glowCols[iconKey] || 0xf59e0b;
    const iconTex = tex(256, 256, (c, W, H) => drawDashIcon(c, W, H, iconKey));
    box(dashG, 2.18, 2.18, 0.06, 0x1f2937, 0, 1.96, 0.155, M(0x1f2937, 0.45, 0.35));
    /* Viền LED sáng nhấp nháy theo màu đèn cảnh báo */
    const haloMat = bas(warnCol, { transparent: true, opacity: 0.9 });
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(2.10, 2.10), haloMat);
    halo.position.set(0, 1.96, 0.192); dashG.add(halo);
    /* Nền màn hình đen OLED ở z = 0.205 */
    const scrBg = new THREE.Mesh(new THREE.PlaneGeometry(1.94, 1.94), bas(0x0b0e14));
    scrBg.position.set(0, 1.96, 0.205); dashG.add(scrBg);
    /* Biểu tượng đèn báo nhấp nháy rõ rệt ở z = 0.22 */
    const scrMat = new THREE.MeshBasicMaterial({ map: iconTex, transparent: true, opacity: 1 });
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.88, 1.88), scrMat);
    scr.position.set(0, 1.96, 0.22); dashG.add(scr);

    /* Vành vô-lăng phía dưới để người học nhận ra ngay bảng đồng hồ sau tay lái */
    const sw = g3(); sw.position.set(0, 0.35, 1.55); sw.rotation.x = -0.32; dashG.add(sw);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.11, 14, 40, PI * 1.15), M(0x1f242d, 0.55));
    rim.rotation.z = -0.075 * PI; sw.add(rim);

    /* Mô hình bộ phận xe 3D chỉ xuất hiện SAU KHI chọn đáp án (window.__REV === true) */
    const sub = buildSubsystemModel(g, iconKey);
    sub.grp.visible = false;

    k.T(explainTxt, 0, 7.2, 0, 'ok', 13, 0.2, 99);

    return {
      cam: [0, 2.35, 7.6, 0, 1.85, 0], zf: 0.88, dur: 10, amb: 1.25,
      update(t) {
        const rev = !!window.__REV;
        sub.grp.visible = rev;
        dashG.position.x = lerp(dashG.position.x, rev ? -2.15 : 0, 0.12);
        /* Nhấp nháy rõ ràng nhịp 1.6 Hz cho đèn cảnh báo táp-lô (giữ nền đen OLED cố định, chỉ icon & viền sáng chớp) */
        const pulse = iconKey === 'eco'
          ? (0.72 + 0.28 * Math.sin(t * 3.2))
          : ((Math.sin(t * PI * 3.2) > -0.25) ? 1.0 : 0.16);
        scrMat.opacity = pulse;
        haloMat.opacity = iconKey === 'eco' ? (0.45 + 0.35 * pulse) : (pulse > 0.5 ? 0.92 : 0.12);
        needles.forEach((n, idx) => { n.piv.rotation.z = n.base + Math.sin(t * (2.2 + idx * 0.7)) * n.amp; });
        if (rev) sub.anim(t);
        k.upd(t);
      }
    };
  };
}

/* ==================== CÂU 275: ĐỘNG CƠ ĐỐT TRONG 4 KỲ CẮT BỔ ==================== */
export function sceneFourStroke() {
  return g => {
    workshopFloor(g, false);
    const k = kit(g);
    const eng = g3(); eng.position.set(0, 0.4, 0); g.add(eng);

    /* Chân đế gá động cơ */
    box(eng, 4.2, 0.25, 2.8, 0x334155, 0, -0.25, 0);
    [-1.4, 1.4].forEach(x => box(eng, 0.28, 1.4, 0.28, 0x475569, x, 0.4, -0.7));

    /* Cắt bổ nửa thân xi-lanh kim loại + cánh tản nhiệt */
    const cylHalf = new THREE.Mesh(
      new THREE.CylinderGeometry(1.28, 1.28, 3.1, 28, 1, true, PI * 0.85, PI * 1.3),
      M(0x64748b, 0.42, 0.65, { side: THREE.DoubleSide })
    );
    cylHalf.position.set(0, 2.85, 0); eng.add(cylHalf);
    for (let y = 1.65; y <= 4.05; y += 0.38) {
      const fin = new THREE.Mesh(new THREE.CylinderGeometry(1.48, 1.48, 0.08, 28, 1, false, PI * 0.85, PI * 1.3), M(0x475569, 0.5, 0.5));
      fin.position.set(0, y, 0); eng.add(fin);
    }
    /* Cắt bổ hộp trục khuỷu bên dưới */
    const caseHalf = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.55, 1.8, 24, 1, false, PI * 0.85, PI * 1.3), M(0x334155, 0.55, 0.45));
    caseHalf.rotation.z = PI / 2; caseHalf.position.set(0, 0.9, -0.25); eng.add(caseHalf);

    /* Nắp quy-lát + đường ống nạp (xanh) + đường ống xả (xám đậm) */
    rbox(eng, 3.1, 0.85, 2.2, 0x475569, 0, 4.78, -0.1, 0.12, M(0x475569, 0.45, 0.55));
    cyl(eng, 0.28, 0.28, 1.4, 0x2563eb, -1.65, 4.72, 0, 0, PI / 2.3);
    cyl(eng, 0.28, 0.28, 1.4, 0x57534e, 1.65, 4.72, 0, 0, -PI / 2.3);

    /* Bu-gi đánh lửa ở đỉnh buồng đốt */
    cyl(eng, 0.12, 0.12, 0.65, 0xf8fafc, 0, 5.45, 0.1);
    cyl(eng, 0.16, 0.16, 0.22, 0x94a3b8, 0, 5.15, 0.1);
    const spark = sph(eng, 0.22, 0xfef08a, 0, 4.28, 0.15, bas(0xfef08a));

    /* Xu-páp nạp (trái) & Xu-páp xả (phải) + cam quay phía trên */
    const mkValve = x => {
      const v = g3(); v.position.set(x, 4.55, 0.12); eng.add(v);
      cyl(v, 0.055, 0.055, 0.85, 0xe2e8f0, 0, 0.22, 0);
      cyl(v, 0.32, 0.08, 0.1, 0xcbd5e1, 0, -0.22, 0);
      return v;
    };
    const vIn = mkValve(-0.56), vEx = mkValve(0.56);
    const camIn = rbox(eng, 0.36, 0.52, 0.22, 0x94a3b8, -0.56, 5.28, 0.12, 0.12);
    const camEx = rbox(eng, 0.36, 0.52, 0.22, 0x94a3b8, 0.56, 5.28, 0.12, 0.12);

    /* Buồng khí hòa khí / nén / cháy nổ / khí xả */
    const chamber = new THREE.Mesh(
      new THREE.CylinderGeometry(1.18, 1.18, 1.0, 24),
      bas(0x60a5fa, { transparent: true, opacity: 0.45 })
    );
    eng.add(chamber);

    /* Pít-tông hợp kim nhôm + 3 xéc-măng + chốt pít-tông */
    const piston = g3(); eng.add(piston);
    cyl(piston, 1.16, 1.16, 0.92, 0xd1d5db, 0, 0, 0, 0, 0, M(0xd8dee9, 0.28, 0.78));
    [0.28, 0.14, 0.0].forEach(dy => cyl(piston, 1.185, 1.185, 0.045, 0x1e293b, 0, dy, 0));
    cyl(piston, 0.16, 0.16, 1.6, 0x64748b, 0, -0.1, 0, PI / 2, 0);

    /* Trục khuỷu (Crankshaft) + má khuỷu đối trọng + bánh đà sau + Thanh truyền (Connecting Rod) */
    const crankY = 0.95, crankR = 0.72, rodLen = 2.15;
    const crank = g3(); crank.position.set(0, crankY, 0); eng.add(crank);
    cyl(crank, 0.22, 0.22, 2.2, 0x94a3b8, 0, 0, -0.35, PI / 2, 0, M(0x94a3b8, 0.3, 0.8));
    cyl(crank, 1.15, 1.15, 0.25, 0x334155, 0, 0, -1.35, PI / 2, 0, M(0x334155, 0.5, 0.6));
    [-0.36, 0.36].forEach(dz => rbox(crank, 0.62, 1.25, 0.16, 0x475569, 0, -0.22, dz, 0.12));
    cyl(crank, 0.16, 0.16, 0.76, 0xe2e8f0, 0, crankR, 0, PI / 2, 0);

    const rod = g3(); eng.add(rod);
    rbox(rod, 0.24, rodLen, 0.18, 0x94a3b8, 0, 0, 0, 0.06, M(0x94a3b8, 0.35, 0.75));
    cyl(rod, 0.26, 0.26, 0.24, 0x64748b, 0, -rodLen / 2, 0, PI / 2, 0);

    /* Hạt khí nạp xanh & khói xả xám */
    const puffs = [0, 1, 2, 3].map(() => sph(eng, 0.16, 0x93c5fd, 0, 4.7, 0.2, bas(0x93c5fd, { transparent: true, opacity: 0.7 })));

    const strokeNames = ['Kỳ 1: NẠP (Hút)', 'Kỳ 2: NÉN', 'Kỳ 3: NỔ (Sinh công)', 'Kỳ 4: XẢ'];
    strokeNames.forEach((nm, i) => k.T(nm, 0, 5.8, 1.2, i === 2 ? 'warn' : 'info', 7, i * 3, (i + 1) * 3));
    k.T('Động cơ 4 kỳ: pít-tông thực hiện 4 hành trình, có 1 lần sinh công ✔ → đáp án 2', 0, 7.6, 0, 'ok', 14, 0.2, 12.2);

    return {
      cam: [0, 3.4, 9.6, 0, 2.8, 0], zf: 0.88, dur: 12,
      update(t) {
        const s = Math.floor(t / 3) % 4;
        const ph = (t % 3) / 3;
        /* Góc quay trục khuỷu: 0->PI (Hút đi xuống), PI->2PI (Nén đi lên), 2PI->3PI (Nổ đi xuống), 3PI->4PI (Xả đi lên) */
        const theta = (s + ph) * PI;
        const pinX = crankR * Math.sin(theta);
        const pinY = crankY + crankR * Math.cos(theta);
        const py = pinY + Math.sqrt(Math.max(0.2, rodLen * rodLen - pinX * pinX));

        piston.position.set(0, py, 0);
        crank.rotation.z = -theta;
        rod.position.set(pinX / 2, (pinY + py) / 2, 0);
        rod.rotation.z = Math.atan2(pinX, py - pinY);

        /* Đóng mở xu-páp chuẩn xác theo kỳ */
        const inOpen = s === 0 ? Math.sin(ph * PI) : 0;
        const exOpen = s === 3 ? Math.sin(ph * PI) : 0;
        vIn.position.y = 4.55 - 0.28 * inOpen;
        vEx.position.y = 4.55 - 0.28 * exOpen;
        camIn.rotation.z = theta * 0.5;
        camEx.rotation.z = theta * 0.5 + PI / 2;

        /* Hiệu ứng buồng đốt theo 4 kỳ */
        const chTop = 4.32, chBot = py + 0.46;
        const chH = Math.max(0.18, chTop - chBot);
        chamber.scale.y = chH;
        chamber.position.set(0, (chTop + chBot) / 2, 0.05);
        if (s === 0) { chamber.material.color.setHex(0x38bdf8); chamber.material.opacity = 0.38; }
        else if (s === 1) { chamber.material.color.setHex(0xfbbf24); chamber.material.opacity = 0.3 + 0.35 * ph; }
        else if (s === 2) { chamber.material.color.setHex(ph < 0.25 ? 0xfef08a : 0xf97316); chamber.material.opacity = 0.85 - 0.45 * ph; }
        else { chamber.material.color.setHex(0x94a3b8); chamber.material.opacity = 0.42; }

        spark.visible = s === 2 && ph < 0.22;
        spark.scale.setScalar(1 + Math.sin(ph * 40) * 0.4);

        puffs.forEach((pf, i) => {
          const u = (ph + i * 0.25) % 1;
          pf.visible = s === 0 || s === 3;
          if (s === 0) {
            pf.material.color.setHex(0x60a5fa);
            pf.position.set(lerp(-2.2, -0.55, u), lerp(4.95, 4.4, u), 0.2);
          } else if (s === 3) {
            pf.material.color.setHex(0x9ca3af);
            pf.position.set(lerp(0.55, 2.3, u), lerp(4.4, 5.05, u), 0.2);
          }
        });
        k.upd(t);
      }
    };
  };
}

/* ==================== CÂU 296: KÍCH XE Ô TÔ CHỮ A NÂNG GẦM ==================== */
export function sceneScissorJack(explainTxt) {
  return g => {
    workshopFloor(g, false);
    const k = kit(g);

    /* Xe ô tô bên cạnh được nâng bánh sau lên khỏi mặt sàn */
    const carPivot = g3(); carPivot.position.set(-1.1, 0, -1.2); g.add(carPivot);
    const c = car(0x2563eb); c.rotation.y = PI / 2; c.position.set(1.1, 0, 0); carPivot.add(c);

    /* Kích cắt kéo chữ A đặt chính diện rõ nét (đúng mẫu đen + tay quay vàng trong ảnh 296) */
    const jk = g3(); jk.position.set(1.35, 0, 0.65); g.add(jk);
    box(jk, 1.15, 0.1, 0.55, 0x1e2229, 0, 0.05, 0);

    const armMat = M(0x1f242d, 0.45, 0.65);
    const armLen = 1.25;
    const mkArm = () => { const a = g3(); rbox(a, armLen, 0.16, 0.22, 0x1f242d, 0, 0, 0, 0.04, armMat); return a; };
    const lowL = mkArm(), lowR = mkArm(), upL = mkArm(), upR = mkArm();
    jk.add(lowL, lowR, upL, upR);

    const saddle = g3(); jk.add(saddle);
    box(saddle, 0.52, 0.14, 0.42, 0x1e2229, 0, 0.08, 0);
    [-0.18, 0.18].forEach(x => box(saddle, 0.08, 0.12, 0.42, 0x374151, x, 0.18, 0));

    /* Trục vít ren ngang + tay quay chữ Z cán vàng */
    const screw = cyl(jk, 0.055, 0.055, 2.7, 0x4b5563, 0.15, 0.8, 0, 0, PI / 2, M(0x9ca3af, 0.35, 0.8));
    const crank = g3(); jk.add(crank);
    cyl(crank, 0.04, 0.04, 1.35, 0x1f242d, 0.65, 0, 0.45, 0.45, PI / 2.3);
    cyl(crank, 0.065, 0.065, 0.48, 0xfacc15, 1.28, -0.32, 0.92, 0, 0.35);

    k.T(explainTxt, 0, 7.2, 0, 'ok', 13, 0.2, 99);

    return {
      cam: [0.6, 2.8, 6.8, 0.5, 1.1, -0.1], zf: 0.86, dur: 9,
      update(t) {
        const lift = 0.28 + 0.52 * (0.5 - 0.5 * Math.cos((t / 4.5) * PI));
        const ang = 0.32 + lift * 0.62;
        const dx = Math.cos(ang) * (armLen / 2);
        const dy = Math.sin(ang) * (armLen / 2);
        const midY = 0.1 + 2 * dy;
        const topY = 0.1 + 4 * dy;

        lowL.position.set(-dx, 0.1 + dy, 0); lowL.rotation.z = -ang;
        lowR.position.set(dx, 0.1 + dy, 0); lowR.rotation.z = ang;
        upL.position.set(-dx, midY + dy, 0); upL.rotation.z = ang;
        upR.position.set(dx, midY + dy, 0); upR.rotation.z = -ang;
        saddle.position.set(0, topY, 0);
        screw.position.y = midY;
        screw.rotation.x = t * 8;
        crank.position.set(2 * dx + 0.1, midY, 0);
        crank.rotation.x = t * 6;

        carPivot.rotation.z = -(topY - 0.75) * 0.085;
        carPivot.position.y = Math.max(0, (topY - 0.75) * 0.32);
        k.upd(t);
      }
    };
  };
}

/* ==================== CÂU 297: BÚA THOÁT HIỂM PHÁ KÍNH ==================== */
export function sceneGlassHammer(explainTxt) {
  return g => {
    workshopFloor(g, false);
    const k = kit(g);

    /* Khung cửa kính xe ô tô cường lực */
    const winG = g3(); winG.position.set(-1.3, 2.1, -0.4); g.add(winG);
    rbox(winG, 3.1, 2.3, 0.18, 0x1e293b, 0, 0, 0, 0.12);
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(2.65, 1.85), M(0x93c5fd, 0.1, 0.2, { transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
    pane.position.z = 0.1; winG.add(pane);

    /* Vết nứt góc kính hiện ra khi gõ thử (sau khi trả lời) */
    const cracks = g3(); cracks.position.set(0.82, -0.45, 0.12); winG.add(cracks);
    for (let i = 0; i < 8; i++) {
      const ln = box(cracks, 0.75, 0.025, 0.02, 0xffffff, 0, 0, 0, bas(0xffffff));
      ln.rotation.z = (i * PI) / 4 + 0.2;
    }

    /* Búa thoát hiểm màu đỏ chữ T có gân cầm + 2 đầu nhọn thép (đúng y ảnh đề 297) */
    const hm = g3(); hm.position.set(1.45, 2.05, 0.8); g.add(hm);
    rbox(hm, 0.34, 1.95, 0.28, 0xe52521, 0, -0.35, 0, 0.06);
    for (let y = -1.1; y <= 0.1; y += 0.24) box(hm, 0.38, 0.07, 0.3, 0xc81e1e, 0, y, 0);
    /* Khe dao cắt dây đai ở chuôi + giá kẹp bạc */
    box(hm, 0.22, 0.26, 0.3, 0xd1d5db, 0.2, 0.32, 0);
    rbox(hm, 1.12, 0.38, 0.34, 0xe52521, 0, 0.72, 0, 0.06);
    [-1, 1].forEach(s => {
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.42, 16), M(0xe2e8f0, 0.2, 0.9));
      tip.rotation.z = -s * (PI / 2); tip.position.set(s * 0.74, 0.72, 0); hm.add(tip);
    });

    k.T(explainTxt, 0, 7.2, 0, 'ok', 13, 0.2, 99);

    return {
      cam: [0.2, 2.4, 6.4, 0, 2.0, 0], zf: 0.88, dur: 8,
      update(t) {
        const rev = !!window.__REV;
        if (rev) {
          const hit = seg(t % 4, 1.0, 1.5) * (1 - seg(t % 4, 1.5, 2.4));
          hm.position.set(lerp(0.55, 0.22, hit), 1.85, lerp(0.85, 0.15, hit));
          hm.rotation.set(0, 0.25, 0.35 + hit * 0.55);
          cracks.visible = (t % 4) > 1.45;
        } else {
          hm.position.set(1.25, 2.05, 0.85);
          hm.rotation.set(0.15, Math.sin(t * 1.4) * 0.35, -0.25);
          cracks.visible = false;
        }
        k.upd(t);
      }
    };
  };
}

/* ==================== CÂU 298: BÌNH CHỮA CHÁY MINI TRÊN Ô TÔ ==================== */
export function sceneExtinguisher(explainTxt) {
  return g => {
    workshopFloor(g, false);
    const k = kit(g);

    /* Bình chữa cháy trụ đỏ + cụm van bóp bạc + đồng hồ áp suất + nhãn trắng (đúng ảnh 298) */
    const ex = g3(); ex.position.set(-0.6, 0.35, 0.4); g.add(ex);
    cyl(ex, 0.52, 0.52, 2.35, 0xd91e18, 0, 1.25, 0, 0, 0, M(0xd91e18, 0.28, 0.25));
    sph(ex, 0.52, 0xd91e18, 0, 2.42, 0, M(0xd91e18, 0.28, 0.25));
    cyl(ex, 0.535, 0.535, 0.88, 0xf8fafc, 0, 1.35, 0);
    cyl(ex, 0.54, 0.54, 0.16, 0x1e293b, 0, 1.62, 0);
    /* Cổ van mạ crôm + cò bóp + chốt an toàn + đồng hồ xanh */
    cyl(ex, 0.14, 0.18, 0.42, 0xe2e8f0, 0, 3.05, 0, 0, 0, M(0xe2e8f0, 0.2, 0.9));
    box(ex, 0.65, 0.08, 0.14, 0xcbd5e1, -0.22, 3.22, 0).rotation.z = 0.15;
    box(ex, 0.62, 0.07, 0.14, 0xcbd5e1, -0.22, 3.38, 0).rotation.z = -0.22;
    cyl(ex, 0.11, 0.11, 0.08, 0x22c55e, 0, 3.05, 0.18, PI / 2, 0);
    /* Loa phun đen */
    cyl(ex, 0.08, 0.16, 0.65, 0x1e2229, 0.48, 2.88, 0, 0, -1.2);

    /* Đám lửa thử + bọt chữa cháy chỉ hiện sau khi chọn đáp án */
    const fireG = g3(); fireG.position.set(2.2, 0.2, 0); g.add(fireG);
    cyl(fireG, 0.75, 0.85, 0.25, 0x334155, 0, 0.12, 0);
    const flames = [0, 1, 2, 3].map(i => sph(fireG, 0.32, i % 2 ? 0xf97316 : 0xfacc15, 0, 0.6, 0, bas(i % 2 ? 0xf97316 : 0xfacc15)));
    const foam = [0, 1, 2, 3, 4].map(() => sph(g, 0.22, 0xf8fafc, 0, 2, 0, bas(0xf8fafc, { transparent: true, opacity: 0.8 })));

    k.T(explainTxt, 0, 7.2, 0, 'ok', 13, 0.2, 99);

    return {
      cam: [0.4, 2.8, 6.8, 0.4, 1.7, 0], zf: 0.88, dur: 9,
      update(t) {
        const rev = !!window.__REV;
        fireG.visible = rev;
        ex.rotation.y = rev ? 0 : Math.sin(t * 1.1) * 0.35;
        flames.forEach((f, i) => {
          const u = (t * 2.2 + i * 0.25) % 1;
          const shrink = rev ? Math.max(0.15, 1 - seg(t % 5, 1.5, 4.0)) : 1;
          f.position.set((i - 1.5) * 0.18, 0.35 + u * 0.85 * shrink, (i % 2 ? 0.1 : -0.1));
          f.scale.setScalar((1 - u * 0.6) * shrink);
        });
        foam.forEach((fm, i) => {
          fm.visible = rev && (t % 5) > 0.8;
          const u = (t * 1.8 + i * 0.2) % 1;
          fm.position.set(lerp(0.15, 2.2, u), lerp(3.1, 0.55, u), 0.15);
          fm.scale.setScalar(0.5 + u * 1.1);
        });
        k.upd(t);
      }
    };
  };
}

/* ==================== CÂU 290: CHÌA KHÓA THÔNG MINH & ĐẠP HẾT PHANH BẤM START ==================== */
export function sceneSmartStart(explainTxt) {
  return g => {
    workshopFloor(g, true);
    const k = kit(g);

    /* Nửa trái: khoang bàn đạp chân (bàn đạp phanh rộng ở giữa + bàn đạp ga bên phải) */
    const pedG = g3(); pedG.position.set(-2.2, 0.4, 0); g.add(pedG);
    rbox(pedG, 2.8, 2.4, 1.4, 0x1e2430, 0, 1.2, -0.5, 0.14);
    /* Bàn đạp phanh lớn (giữa) & bàn đạp ga (phải) */
    const brkArm = g3(); brkArm.position.set(-0.25, 2.05, 0.1); pedG.add(brkArm);
    box(brkArm, 0.1, 1.1, 0.1, 0x64748b, 0, -0.55, 0.15).rotation.x = 0.3;
    const brkPad = rbox(brkArm, 0.68, 0.42, 0.12, 0x334155, 0, -1.05, 0.36, 0.04);
    box(pedG, 0.34, 0.72, 0.1, 0x334155, 0.78, 0.85, 0.35).rotation.x = -0.25;

    /* Giày/chân phải người lái đạp hết hành trình bàn đạp phanh */
    const foot = g3(); pedG.add(foot);
    cyl(foot, 0.18, 0.16, 1.1, 0x2563eb, -0.25, 1.75, 1.15, -0.65, 0);
    rbox(foot, 0.36, 0.24, 0.72, 0x111827, -0.25, 1.12, 0.76, 0.08).rotation.x = 0.28;

    /* Nửa giữa: Nút ENGINE START STOP viền crôm + đèn báo cam -> xanh lá */
    const btnG = g3(); btnG.position.set(0.65, 2.05, 0.2); g.add(btnG);
    rbox(btnG, 2.1, 2.1, 0.35, 0x181d26, 0, 0, -0.15, 0.2);
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.09, 16, 36), M(0xe2e8f0, 0.18, 0.92));
    bezel.position.z = 0.06; btnG.add(bezel);
    const btnFaceTex = tex(256, 256, (c, W, H) => {
      c.fillStyle = '#1f242e'; c.beginPath(); c.arc(128, 128, 120, 0, PI * 2); c.fill();
      c.fillStyle = '#e2e8f0'; c.font = 'bold 34px system-ui,sans-serif'; c.textAlign = 'center';
      c.fillText('ENGINE', 128, 112); c.fillText('START', 128, 150); c.fillText('STOP', 128, 188);
    });
    const btnCore = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.14, 32), M(0xffffff, 0.5, 0.2, { map: btnFaceTex }));
    btnCore.rotation.x = PI / 2; btnCore.position.z = 0.06; btnG.add(btnCore);
    const led = rbox(btnG, 0.28, 0.09, 0.06, 0xf59e0b, 0, 0.34, 0.14, 0.03, bas(0xf59e0b));

    /* Ngón tay bấm nút Start */
    const finger = g3(); btnG.add(finger);
    cyl(finger, 0.13, 0.15, 0.95, 0xf1c6a0, 0, -0.55, 0.75, 1.15, 0);

    /* Nửa phải: Chìa khóa thông minh (Smart Key) 3 nút bạc + sóng vô tuyến */
    const fob = g3(); fob.position.set(2.95, 1.95, 0.35); fob.rotation.set(0.35, -0.35, -0.2); g.add(fob);
    rbox(fob, 0.92, 1.65, 0.28, 0x161920, 0, 0, 0, 0.16, M(0x161920, 0.4, 0.3));
    rbox(fob, 0.88, 0.34, 0.3, 0xe2e8f0, 0, 0.72, 0, 0.1, M(0xe2e8f0, 0.2, 0.9));
    [0.24, -0.08, -0.4].forEach(y => rbox(fob, 0.56, 0.24, 0.31, 0xcbd5e1, 0, y, 0, 0.05, M(0xcbd5e1, 0.25, 0.85)));
    const waves = [0, 1].map(i => {
      const w = new THREE.Mesh(new THREE.RingGeometry(0.85 + i * 0.35, 0.91 + i * 0.35, 28, 1, PI * 0.65, PI * 0.7), bas(0x38bdf8, { transparent: true, opacity: 0.7, side: THREE.DoubleSide }));
      fob.add(w); return w;
    });

    k.T(explainTxt, 0, 7.2, 0, 'ok', 14, 0.2, 99);

    return {
      cam: [0.3, 2.5, 7.2, 0.3, 1.85, 0], zf: 0.88, dur: 9, amb: 1.25,
      update(t) {
        const u = t % 9;
        const pressBrake = ss(seg(u, 0.6, 2.2)) * (1 - ss(seg(u, 7.2, 8.4)));
        brkArm.rotation.x = -0.36 * pressBrake;
        foot.position.set(0, -0.14 * pressBrake, -0.26 * pressBrake);
        brkPad.material.color.setHex(pressBrake > 0.85 ? 0x22c55e : 0x334155);

        const pushBtn = ss(seg(u, 2.8, 3.6)) * (1 - ss(seg(u, 3.8, 4.6)));
        btnCore.position.z = 0.06 - 0.06 * pushBtn;
        finger.position.z = -0.35 * pushBtn;
        led.material.color.setHex(pressBrake > 0.85 ? 0x22c55e : 0xf59e0b);

        waves.forEach((w, i) => { w.material.opacity = 0.25 + 0.55 * Math.abs(Math.sin(t * 3 - i)); });
        k.upd(t);
      }
    };
  };
}

/* ==================== CÂU 274 & 293: DÂY ĐAI AN TOÀN 3 ĐIỂM & KHÓA HÃM ==================== */
export function sceneSeatbelt(explainTxt) {
  return g => {
    workshopFloor(g, false);
    const k = kit(g);
    const cab = g3(); cab.position.set(0, 0.2, 0); g.add(cab);

    /* Sàn cabin + trụ B + ghế lái ôm lưng */
    rbox(cab, 3.8, 0.18, 3.4, 0x334155, 0, 0.09, 0, 0.06);
    rbox(cab, 0.28, 3.1, 0.42, 0x475569, -1.15, 1.65, -0.35, 0.06);
    /* Cuộn thu hồi dây đai (Retractor) dưới chân trụ B + khoen dẫn hướng trên cao */
    rbox(cab, 0.32, 0.38, 0.32, 0x1e293b, -1.0, 0.48, -0.35, 0.05);
    cyl(cab, 0.1, 0.1, 0.08, 0xe2e8f0, -1.02, 2.68, -0.35, 0, PI / 2);

    /* Ghế ngồi + tựa đầu + khóa cài nút đỏ bên phải hông */
    rbox(cab, 1.25, 0.28, 1.25, 0x1e293b, 0, 0.65, 0.05, 0.08);
    rbox(cab, 1.22, 1.72, 0.26, 0x1e293b, 0, 1.62, -0.48, 0.08);
    rbox(cab, 0.68, 0.42, 0.22, 0x334155, 0, 2.72, -0.46, 0.08);
    /* Ổ khóa cài nút đỏ (Buckle) */
    rbox(cab, 0.16, 0.32, 0.14, 0x111827, 0.72, 0.85, 0.15, 0.03);
    box(cab, 0.12, 0.08, 0.1, 0xef4444, 0.72, 1.02, 0.15, bas(0xef4444));

    /* Người lái ngồi trên ghế + Vô lăng phía trước */
    const drv = person(0x3b82f6); drv.position.set(0, 0.18, 0.08); drv.scale.setScalar(1.22);
    drv.userData.legL.rotation.x = drv.userData.legR.rotation.x = -1.32;
    drv.userData.armL.rotation.x = drv.userData.armR.rotation.x = -1.05;
    cab.add(drv);

    const sw = g3(); sw.position.set(0, 1.82, 0.98); sw.rotation.x = -0.45; cab.add(sw);
    sw.add(new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.05, 10, 28), M(0x111827, 0.5)));
    cyl(cab, 0.06, 0.06, 0.9, 0x334155, 0, 1.48, 1.32, -0.45, 0);

    /* Dây đai an toàn 3 điểm: nhánh đứng trụ B + nhánh chéo ngực + nhánh ngang đùi + lưỡi gà crôm */
    const beltMat = M(0xfbbf24, 0.55, 0.1);
    box(cab, 0.11, 2.2, 0.03, 0xfbbf24, -1.02, 1.58, -0.35, beltMat);
    const diag = box(cab, 0.12, 1.98, 0.04, 0xfbbf24, -0.14, 1.78, 0.24, beltMat);
    diag.rotation.z = 0.68; diag.rotation.x = 0.22;
    const lap = box(cab, 1.35, 0.11, 0.04, 0xfbbf24, 0.05, 0.96, 0.36, beltMat);
    box(cab, 0.14, 0.14, 0.06, 0xe2e8f0, 0.68, 0.98, 0.22);

    /* Hộp đồ không cài dây ở bên cạnh bị văng khi phanh đột ngột để thấy rõ tác dụng giữ người */
    const looseBox = rbox(cab, 0.45, 0.38, 0.45, 0xd97706, 1.35, 0.38, -0.2, 0.05);

    k.T(explainTxt, 0, 7.2, 0, 'ok', 14, 0.2, 99);

    return {
      cam: [2.6, 2.8, 5.8, 0, 1.5, 0.1], zf: 0.86, dur: 9,
      update(t) {
        const u = t % 9;
        const jolt = ss(seg(u, 2.6, 3.3)) * (1 - ss(seg(u, 4.2, 5.5)));
        cab.rotation.x = 0.06 * jolt;
        /* Người lái được dây đai khóa chặt giữ nguyên trên ghế; vật không chằng bị lao mạnh về trước */
        drv.rotation.x = 0.07 * jolt;
        looseBox.position.z = -0.2 + 1.55 * ss(seg(u, 2.7, 3.8)) * (1 - ss(seg(u, 6.5, 8.0)));
        beltMat.emissive = new THREE.Color(jolt > 0.3 ? 0xd97706 : 0x000000);
        beltMat.emissiveIntensity = jolt * 0.6;
        k.upd(t);
      }
    };
  };
}

/* ==================== CÂU 294: TÚI KHÍ AN TOÀN BUNG KHI VA CHẠM ==================== */
export function sceneAirbag(explainTxt) {
  return g => {
    workshopFloor(g, false);
    const k = kit(g);
    const cab = g3(); cab.position.set(0, 0.2, 0); g.add(cab);
    rbox(cab, 3.6, 0.18, 3.4, 0x334155, 0, 0.09, 0, 0.06);
    rbox(cab, 1.25, 0.28, 1.2, 0x1e293b, 0, 0.65, -0.2, 0.08);
    rbox(cab, 1.22, 1.72, 0.26, 0x1e293b, 0, 1.62, -0.72, 0.08);
    rbox(cab, 2.2, 1.25, 0.75, 0x1f2937, 0, 1.15, 1.28, 0.12);

    const drv = person(0x2563eb); drv.position.set(0, 0.18, -0.16); drv.scale.setScalar(1.2);
    drv.userData.legL.rotation.x = drv.userData.legR.rotation.x = -1.3;
    drv.userData.armL.rotation.x = drv.userData.armR.rotation.x = -1.0;
    cab.add(drv);
    const diag = box(cab, 0.11, 1.85, 0.04, 0xe5e7eb, -0.1, 1.72, 0.02); diag.rotation.z = 0.65;

    const sw = g3(); sw.position.set(0, 1.78, 0.72); sw.rotation.x = -0.45; cab.add(sw);
    sw.add(new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.05, 10, 28), M(0x111827, 0.5)));
    rbox(sw, 0.3, 0.24, 0.12, 0x374151, 0, 0, 0, 0.04);

    /* Túi khí trắng phồng ra từ tâm vô-lăng hấp thụ lực va đập cho đầu & ngực */
    const bag = sph(sw, 0.58, 0xf8fafc, 0, 0.06, -0.34, M(0xf8fafc, 0.55, 0.05));
    bag.scale.set(1.05, 0.95, 0.78);

    k.T(explainTxt, 0, 7.2, 0, 'ok', 14, 0.2, 99);

    return {
      cam: [2.9, 2.7, 5.4, 0, 1.55, 0.2], zf: 0.86, dur: 8,
      update(t) {
        const u = t % 8;
        const inf = ss(seg(u, 1.8, 2.15)) * (1 - 0.25 * seg(u, 3.2, 5.5)) * (1 - ss(seg(u, 6.2, 7.2)));
        bag.visible = inf > 0.02;
        bag.scale.set(1.08 * inf, 0.98 * inf, 0.82 * inf);
        const lean = ss(seg(u, 1.85, 2.4)) * (1 - ss(seg(u, 3.5, 5.0)));
        drv.rotation.x = 0.32 * lean;
        k.upd(t);
      }
    };
  };
}

/* ==================== CÁC HỆ THỐNG CƠ KHÍ Ô TÔ (264–292) ==================== */
export function sceneDipstick(explainTxt) { /* Câu 264: Que thăm dầu */
  return g => {
    workshopFloor(g, false);
    const k = kit(g);
    /* Khoang máy + ống cắm que thăm dầu + bảng phóng to vạch MIN – MAX */
    const blk = rbox(g, 2.4, 1.6, 1.6, 0x475569, -1.1, 1.1, 0, 0.14, M(0x475569, 0.45, 0.55));
    rbox(g, 2.2, 0.38, 1.4, 0x1e293b, -1.1, 2.05, 0, 0.08);
    cyl(g, 0.09, 0.09, 1.2, 0x94a3b8, -0.1, 1.85, 0.55, 0, -0.2);

    const stick = g3(); g.add(stick);
    cyl(stick, 0.035, 0.035, 1.65, 0xe2e8f0, 0, -0.82, 0);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.04, 10, 22), M(0xfacc15, 0.3));
    handle.position.set(0, 0.14, 0); stick.add(handle);

    /* Khung phóng to đầu que thăm dầu có vạch MIN / MAX và vệt dầu nằm giữa */
    const zoom = g3(); zoom.position.set(2.1, 2.05, 0.2); g.add(zoom);
    rbox(zoom, 1.9, 2.6, 0.14, 0x1e293b, 0, 0, -0.08, 0.12);
    box(zoom, 0.28, 2.1, 0.06, 0xcbd5e1, 0, 0.05, 0.02, M(0xcbd5e1, 0.25, 0.8));
    /* Vệt dầu vàng hổ phách nằm đúng giữa vạch MIN (-0.65) và MAX (+0.35) */
    const oilFilm = box(zoom, 0.29, 0.72, 0.07, 0xd97706, 0, -0.58, 0.03, bas(0xd97706));
    box(zoom, 0.55, 0.04, 0.08, 0xef4444, 0, 0.32, 0.04, bas(0xef4444));
    box(zoom, 0.55, 0.04, 0.08, 0xef4444, 0, -0.62, 0.04, bas(0xef4444));

    k.T(explainTxt, 0, 7.2, 0, 'ok', 14, 0.2, 99);
    return {
      cam: [0.4, 2.6, 6.8, 0.4, 1.8, 0], zf: 0.88, dur: 9,
      update(t) {
        const u = t % 9;
        /* Rút lên -> lau -> cắm vào -> rút ra xem */
        let y = 2.4;
        if (u < 2.5) y = lerp(2.35, 3.65, ss(u / 2.5));
        else if (u < 4.5) y = lerp(3.65, 2.35, ss((u - 2.5) / 2.0));
        else y = lerp(2.35, 3.55, ss(clamp((u - 4.5) / 2.0)));
        stick.position.set(0.05, y, 0.55); stick.rotation.z = -0.2;
        oilFilm.visible = u > 5.0 || u < 1.2;
        blk.visible = true;
        k.upd(t);
      }
    };
  };
}

export function sceneDiesel(explainTxt) { /* Câu 272: Động cơ Diesel không nổ */
  return g => {
    workshopFloor(g, false);
    const k = kit(g);
    /* Sơ đồ 3D hệ thống nhiên liệu Diesel: Bình dầu -> Lọc nhiên liệu -> Bơm cao áp -> Vòi phun + Bầu lọc gió */
    rbox(g, 1.4, 1.0, 1.1, 0x334155, -2.8, 0.9, 0, 0.1);
    cyl(g, 0.38, 0.38, 0.95, 0xf59e0b, -0.95, 1.55, 0); /* Lọc nhiên liệu */
    cyl(g, 0.52, 0.52, 0.75, 0x2563eb, 0.95, 2.55, 0, PI / 2, 0); /* Lọc khí */
    rbox(g, 1.85, 1.75, 1.35, 0x64748b, 1.65, 1.15, 0, 0.12, M(0x64748b, 0.4, 0.6)); /* Động cơ Diesel */
    cyl(g, 0.1, 0.14, 0.55, 0xe2e8f0, 1.65, 2.25, 0.25); /* Vòi phun (không có bu-gi đánh lửa!) */
    /* Đường ống dẫn dầu trong suốt có bọt khí/cặn gây tắc */
    box(g, 3.8, 0.1, 0.1, 0x94a3b8, -0.6, 1.55, 0.35);
    const bubbles = [0, 1, 2].map(() => sph(g, 0.11, 0xef4444, 0, 1.55, 0.42, bas(0xef4444)));

    k.T(explainTxt, 0, 7.2, 0, 'ok', 14, 0.2, 99);
    return {
      cam: [-0.3, 2.8, 7.4, -0.3, 1.5, 0], zf: 0.88, dur: 9,
      update(t) {
        bubbles.forEach((b, i) => { const u = (t * 0.7 + i / 3) % 1; b.position.x = lerp(-2.2, 0.9, u); });
        k.upd(t);
      }
    };
  };
}

export function sceneLubrication(explainTxt) { /* Câu 276: Hệ thống bôi trơn */
  return g => {
    workshopFloor(g, false);
    const k = kit(g);
    const eng = g3(); eng.position.set(0, 0.4, 0); g.add(eng);
    rbox(eng, 2.8, 0.65, 1.6, 0x1e293b, 0, 0.35, 0, 0.08); /* Các-te chứa dầu */
    box(eng, 2.6, 0.35, 1.64, 0xf59e0b, 0, 0.28, 0, bas(0xf59e0b));
    rbox(eng, 2.6, 2.2, 1.4, 0x475569, 0, 1.8, 0, 0.12, M(0x475569, 0.4, 0.5, { transparent: true, opacity: 0.55 }));
    cyl(eng, 0.32, 0.32, 0.68, 0x2563eb, -1.55, 1.15, 0.35); /* Lọc dầu sạch */
    const crank = cyl(eng, 0.2, 0.2, 2.2, 0xe2e8f0, 0, 1.15, 0, 0, PI / 2);
    const drops = Array.from({ length: 10 }, () => sph(eng, 0.1, 0xfbbf24, 0, 1, 0.35, bas(0xfbbf24)));

    k.T(explainTxt, 0, 7.2, 0, 'ok', 14, 0.2, 99);
    return {
      cam: [0, 2.7, 7.0, 0, 1.6, 0], zf: 0.88, dur: 9,
      update(t) {
        crank.rotation.x = t * 5;
        drops.forEach((d, i) => {
          const u = (t * 0.65 + i / 10) % 1;
          if (u < 0.4) d.position.set(-1.1, lerp(0.4, 2.5, u / 0.4), 0.35);
          else if (u < 0.75) d.position.set(lerp(-1.1, 1.1, (u - 0.4) / 0.35), 2.5, 0.35);
          else d.position.set(lerp(1.1, 0, (u - 0.75) / 0.25), lerp(2.5, 0.5, (u - 0.75) / 0.25), 0.35);
        });
        k.upd(t);
      }
    };
  };
}

export function sceneDrivetrain(explainTxt, mode = 'full') { /* Câu 279, 280: Động cơ & Hệ thống truyền lực */
  return g => {
    workshopFloor(g, false);
    const k = kit(g);
    const ch = g3(); ch.position.set(0, 0.75, 0); g.add(ch);
    /* Khung bóng mờ thân xe để dễ định vị */
    rbox(ch, 4.8, 0.9, 2.0, 0x94a3b8, 0, 0.55, 0, 0.2, M(0x94a3b8, 0.3, 0.1, { transparent: true, opacity: 0.18 }));

    /* Động cơ (đỏ cam) -> Ly hợp (vàng) -> Hộp số (xanh) -> Trục các-đăng -> Vi sai cầu chủ động -> 4 bánh */
    const eng = rbox(ch, 0.95, 0.78, 0.72, 0xdc2626, -1.55, 0.32, 0, 0.08);
    cyl(ch, 0.32, 0.32, 0.18, 0xfacc15, -0.92, 0.26, 0, 0, PI / 2);
    rbox(ch, 0.72, 0.52, 0.52, 0x2563eb, -0.42, 0.26, 0, 0.06);
    const shaft = cyl(ch, 0.08, 0.08, 1.85, 0xe2e8f0, 0.85, 0.18, 0, 0, PI / 2, M(0xe2e8f0, 0.25, 0.85));
    for (let x = 0.1; x <= 1.5; x += 0.45) box(shaft, 0.2, 0.06, 0.2, 0x38bdf8, 0, x - 0.8, 0, bas(0x38bdf8));
    sph(ch, 0.28, 0x475569, 1.78, 0.18, 0);
    cyl(ch, 0.07, 0.07, 1.95, 0xcbd5e1, 1.78, 0.18, 0, PI / 2, 0);

    const wheels = [[-1.55, 1.02], [-1.55, -1.02], [1.78, 1.02], [1.78, -1.02]].map(([x, z], i) => {
      const w = g3(); w.position.set(x, 0.18, z); ch.add(w);
      cyl(w, 0.48, 0.48, 0.28, 0x1e2229, 0, 0, 0, PI / 2, 0);
      box(w, 0.72, 0.08, 0.3, i >= 2 ? 0x22c55e : 0xcbd5e1, 0, 0, 0);
      return w;
    });

    k.T(explainTxt, 0, 7.2, 0, 'ok', 14, 0.2, 99);
    return {
      cam: [1.2, 3.6, 6.8, 0, 0.9, 0], zf: 0.88, dur: 9,
      update(t) {
        shaft.rotation.x = t * 7;
        wheels.forEach(w => { w.rotation.z = -t * 5; });
        eng.position.y = 0.32 + Math.sin(t * 28) * 0.012;
        k.upd(t);
      }
    };
  };
}

export function sceneClutch(explainTxt) { /* Câu 281: Ly hợp (côn) truyền / ngắt truyền động */
  return g => {
    workshopFloor(g, false);
    const k = kit(g);
    const cl = g3(); cl.position.set(0, 1.75, 0); g.add(cl);

    /* Động cơ & Bánh đà (trái, luôn quay) */
    rbox(cl, 1.35, 1.25, 1.1, 0xdc2626, -2.35, 0, 0, 0.1);
    const fly = g3(); fly.position.set(-1.35, 0, 0); cl.add(fly);
    cyl(fly, 1.02, 1.02, 0.22, 0x64748b, 0, 0, 0, 0, PI / 2, M(0x64748b, 0.35, 0.75));
    box(fly, 0.24, 1.9, 0.14, 0xf8fafc, 0, 0, 0);

    /* Đĩa ma sát ly hợp + bàn ép (tách ra khi đạp côn, ép sát khi nhả côn) + Hộp số (phải) */
    const disc = g3(); cl.add(disc);
    cyl(disc, 0.88, 0.88, 0.14, 0xd97706, 0, 0, 0, 0, PI / 2);
    box(disc, 0.16, 1.65, 0.18, 0xfef08a, 0, 0, 0);

    const outShaft = g3(); outShaft.position.set(0.85, 0, 0); cl.add(outShaft);
    cyl(outShaft, 0.12, 0.12, 1.9, 0xe2e8f0, 0, 0, 0, 0, PI / 2);
    box(outShaft, 1.2, 0.45, 0.12, 0x22c55e, 0.3, 0, 0);
    rbox(cl, 1.35, 1.05, 1.0, 0x2563eb, 2.35, 0, 0, 0.1);

    let outAng = 0;
    k.T(explainTxt, 0, 7.2, 0, 'ok', 14, 0.2, 99);
    return {
      cam: [0, 2.8, 6.8, 0, 1.75, 0], zf: 0.88, dur: 8,
      update(t, dt = 0.016) {
        const disengage = ss(seg(t % 8, 2.2, 3.0)) * (1 - ss(seg(t % 8, 5.2, 6.0)));
        fly.rotation.x = t * 6;
        disc.position.x = -1.12 + 0.52 * disengage;
        const spd = 6 * (1 - disengage);
        outAng += spd * 0.025;
        disc.rotation.x = outAng;
        outShaft.rotation.x = outAng;
        k.upd(t);
      }
    };
  };
}

export function sceneGearbox(explainTxt) { /* Câu 282: Hộp số thay đổi mô-men & lùi xe */
  return g => {
    workshopFloor(g, false);
    const k = kit(g);
    const gb = g3(); gb.position.set(0, 1.65, 0); g.add(gb);
    rbox(gb, 3.8, 2.3, 1.6, 0x334155, 0, 0, -0.2, 0.14, M(0x334155, 0.4, 0.3, { transparent: true, opacity: 0.32 }));

    const mkGear = (r, c, x, y) => {
      const gr = g3(); gr.position.set(x, y, 0); gb.add(gr);
      cyl(gr, r, r, 0.24, c, 0, 0, 0, 0, PI / 2, M(c, 0.35, 0.7));
      for (let i = 0; i < 10; i++) { const th = (i * PI) / 5; const tooth = box(gr, 0.26, 0.14, 0.14, 0xe2e8f0, 0, Math.cos(th) * r, Math.sin(th) * r); tooth.rotation.x = -th; }
      return gr;
    };
    cyl(gb, 0.09, 0.09, 3.4, 0x94a3b8, 0, 0.52, 0, 0, PI / 2);
    cyl(gb, 0.09, 0.09, 3.4, 0x94a3b8, 0, -0.52, 0, 0, PI / 2);
    const g1 = mkGear(0.36, 0x3b82f6, -0.95, 0.52), g1b = mkGear(0.64, 0x2563eb, -0.95, -0.52);
    const g2 = mkGear(0.56, 0x22c55e, 0.05, 0.52), g2b = mkGear(0.44, 0x16a34a, 0.05, -0.52);
    const gR = mkGear(0.32, 0xef4444, 1.05, 0.58), gRb = mkGear(0.48, 0xdc2626, 1.05, -0.58), idler = mkGear(0.22, 0xfacc15, 1.05, 0.04);

    /* Bánh xe chủ động bên phải đổi tốc độ và đảo chiều lùi */
    const wh = g3(); wh.position.set(2.65, 0.52, 0); gb.add(wh);
    cyl(wh, 0.72, 0.72, 0.34, 0x1e2229, 0, 0, 0, 0, PI / 2);
    box(wh, 0.36, 1.25, 0.14, 0xfacc15, 0, 0, 0);

    k.T(explainTxt, 0, 7.2, 0, 'ok', 14, 0.2, 99);
    return {
      cam: [0.3, 2.7, 7.0, 0.3, 1.65, 0], zf: 0.88, dur: 9,
      update(t) {
        const mode = Math.floor((t % 9) / 3); /* 0: số thấp mô-men lớn, 1: số cao nhanh, 2: số lùi đảo chiều */
        g1.rotation.x = g2.rotation.x = gR.rotation.x = t * 5;
        g1b.rotation.x = g2b.rotation.x = -t * 5 * 0.6;
        idler.rotation.x = -t * 7;
        gRb.rotation.x = t * 4;
        wh.rotation.x = mode === 0 ? t * 2.5 : mode === 1 ? t * 6.5 : -t * 3.0;
        k.upd(t);
      }
    };
  };
}

export function sceneSteering(explainTxt) { /* Câu 270, 283: Hệ thống lái */
  return g => {
    workshopFloor(g, false);
    const k = kit(g);
    const st = g3(); st.position.set(0, 0.6, 0); g.add(st);

    const sw = g3(); sw.position.set(0, 2.15, 1.45); sw.rotation.x = -0.55; st.add(sw);
    sw.add(new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.065, 12, 28), M(0x1e293b, 0.4)));
    box(sw, 1.05, 0.09, 0.07, 0x334155, 0, 0, 0); box(sw, 0.09, 0.52, 0.07, 0x334155, 0, -0.25, 0);
    cyl(st, 0.06, 0.06, 2.15, 0x94a3b8, 0, 1.35, 0.58, -0.78, 0);

    /* Hộp thước lái thanh răng + 2 rô-tuyn kéo 2 bánh trước đánh lái nhịp nhàng */
    rbox(st, 1.6, 0.24, 0.26, 0x475569, 0, 0.58, -0.2, 0.06);
    const rack = box(st, 2.5, 0.12, 0.14, 0xfacc15, 0, 0.58, -0.2);

    const mkFrontWheel = x => {
      const p = g3(); p.position.set(x, 0.58, -0.2); st.add(p);
      cyl(p, 0.58, 0.58, 0.34, 0x1e2229, 0, 0, 0, 0, PI / 2);
      cyl(p, 0.36, 0.36, 0.36, 0xcbd5e1, 0, 0, 0, 0, PI / 2);
      return p;
    };
    const wL = mkFrontWheel(-1.65), wR = mkFrontWheel(1.65);

    k.T(explainTxt, 0, 7.2, 0, 'ok', 14, 0.2, 99);
    return {
      cam: [0, 3.4, 6.8, 0, 1.3, 0.2], zf: 0.88, dur: 8,
      update(t) {
        const s = Math.sin(t * 1.6);
        sw.rotation.z = -s * 1.1;
        rack.position.x = s * 0.26;
        wL.rotation.y = wR.rotation.y = s * 0.42;
        k.upd(t);
      }
    };
  };
}

export function sceneBrakeSystem(explainTxt) { /* Câu 284: Hệ thống phanh giảm tốc, dừng & giữ xe trên dốc */
  return g => {
    workshopFloor(g, false);
    const k = kit(g);
    /* Nửa trái: Đĩa phanh thông gió + cùm phanh thủy lực kẹp má phanh */
    const br = g3(); br.position.set(-1.7, 1.55, 0); g.add(br);
    const rotor = g3(); br.add(rotor);
    cyl(rotor, 1.05, 1.05, 0.16, 0xd1d5db, 0, 0, 0, PI / 2, 0, M(0xd1d5db, 0.25, 0.85));
    for (let i = 0; i < 6; i++) { const b = box(rotor, 1.85, 0.08, 0.18, 0x475569, 0, 0, 0); b.rotation.z = (i * PI) / 6; }
    const padF = rbox(br, 0.55, 0.72, 0.12, 0xdc2626, 0.72, 0.3, 0.18, 0.04);
    const padB = rbox(br, 0.55, 0.72, 0.12, 0xdc2626, 0.72, 0.3, -0.18, 0.04);

    /* Nửa phải: Xe ô tô dừng đứng yên an toàn trên mặt dốc nghiêng */
    const ramp = g3(); ramp.position.set(1.95, 0.85, 0); ramp.rotation.z = 0.22; g.add(ramp);
    box(ramp, 3.6, 0.18, 1.9, 0x475569, 0, -0.09, 0);
    const c = car(0x2563eb); c.scale.setScalar(0.62); c.rotation.y = PI / 2; ramp.add(c);

    let ang = 0;
    k.T(explainTxt, 0, 7.2, 0, 'ok', 14, 0.2, 99);
    return {
      cam: [0.1, 2.7, 7.0, 0.1, 1.35, 0], zf: 0.88, dur: 8,
      update(t) {
        const clampOn = ss(seg(t % 8, 2.2, 3.2)) * (1 - ss(seg(t % 8, 6.4, 7.2)));
        ang += (1 - clampOn) * 0.14;
        rotor.rotation.z = -ang;
        padF.position.z = 0.22 - 0.09 * clampOn;
        padB.position.z = -0.22 + 0.09 * clampOn;
        c.userData.brake.forEach(b => { b.visible = clampOn > 0.3; });
        k.upd(t);
      }
    };
  };
}

export function sceneElectrical(explainTxt, isAlt = false) { /* Câu 291: Ắc quy & Câu 292: Máy phát điện */
  return g => {
    workshopFloor(g, false);
    const k = kit(g);

    /* Bình ắc quy 12V có cọc + đỏ và - đen */
    const bat = g3(); bat.position.set(-1.65, 0.95, 0); g.add(bat);
    rbox(bat, 1.45, 1.05, 0.95, 0x1e293b, 0, 0, 0, 0.08);
    rbox(bat, 1.48, 0.2, 0.98, 0x2563eb, 0, 0.56, 0, 0.05);
    cyl(bat, 0.11, 0.11, 0.22, 0xef4444, -0.45, 0.74, 0.22); /* Cọc + */
    cyl(bat, 0.11, 0.11, 0.22, 0x64748b, 0.45, 0.74, 0.22);  /* Cọc - */

    /* Máy phát điện (Alternator) có cuộn dây đồng + puly dây curoa */
    const alt = g3(); alt.position.set(0.35, 1.15, 0); g.add(alt);
    cyl(alt, 0.62, 0.62, 0.85, 0x94a3b8, 0, 0, 0, 0, PI / 2, M(0x94a3b8, 0.35, 0.75));
    cyl(alt, 0.54, 0.54, 0.42, 0xb45309, 0, 0, 0, 0, PI / 2); /* Cuộn dây đồng */
    const altPul = cyl(alt, 0.32, 0.32, 0.16, 0x1f2937, 0.54, 0, 0, 0, PI / 2);
    box(altPul, 0.2, 0.55, 0.08, 0xe2e8f0, 0, 0, 0);

    /* Đèn pha phụ tải điện bên phải */
    const load = g3(); load.position.set(2.35, 1.35, 0); g.add(load);
    cyl(load, 0.42, 0.24, 0.55, 0x334155, 0, 0, 0, 0, PI / 2);
    const bulb = sph(load, 0.36, 0xfef08a, -0.22, 0, 0, bas(0xfef08a));

    /* Hạt dòng điện chạy trực quan */
    const sparks = [0, 1, 2, 3, 4].map(() => sph(g, 0.09, 0x38bdf8, 0, 1.5, 0.4, bas(0x38bdf8)));

    k.T(explainTxt, 0, 7.2, 0, 'ok', 14, 0.2, 99);
    return {
      cam: [0.2, 2.7, 6.8, 0.2, 1.3, 0], zf: 0.88, dur: 8,
      update(t) {
        altPul.rotation.x = isAlt ? t * 8 : 0;
        bulb.material.color.setHex(0xfef08a);
        sparks.forEach((s, i) => {
          const u = (t * 0.9 + i / 5) % 1;
          if (!isAlt) {
            /* Câu 291: Máy phát chưa làm việc -> Ắc quy cấp điện cho phụ tải */
            s.position.set(lerp(-1.65, 2.2, u), 1.75 + Math.sin(u * PI) * 0.35, 0.35);
          } else {
            /* Câu 292: Máy phát vừa cấp điện cho phụ tải VỪA nạp điện cho ắc quy */
            s.position.set(i % 2 ? lerp(0.35, 2.2, u) : lerp(0.35, -1.65, u), 1.75 + Math.sin(u * PI) * 0.28, 0.35);
          }
        });
        k.upd(t);
      }
    };
  };
}

/* Trạm xưởng kiểm tra đèn, kính, lốp, ống xả, bảo dưỡng, niên hạn (265–271, 273, 277, 278) */
export function sceneInspectionBay(kind, explainTxt) {
  return g => {
    workshopFloor(g, kind === 'lights');
    const k = kit(g);
    const lift = g3(); g.add(lift);

    if (kind === 'lift') { /* Câu 271: Cầu nâng bảo dưỡng 2 trụ */
      [-2.2, 2.2].forEach(z => box(lift, 0.35, 3.6, 0.35, 0x2563eb, 0, 1.8, z));
      const c = car(0x3b82f6); c.rotation.y = PI / 2; lift.add(c);
      const mech = person(0xf97316, { cap: 0xfacc15 }); mech.position.set(-0.8, 0, 1.2); g.add(mech);
      k.T(explainTxt, 0, 7.2, 0, 'ok', 14, 0.2, 99);
      return { cam: [4.2, 2.8, 6.5, 0, 1.5, 0], zf: 0.88, dur: 9, update(t) { c.position.y = 0.6 + 0.95 * (0.5 - 0.5 * Math.cos(t * 0.8)); k.upd(t); } };
    }

    if (kind === 'exhaust') { /* Câu 266, 273: Ống xả & bầu giảm thanh hướng về phía sau/trái */
      const c = car(0x3b82f6); c.rotation.y = PI / 2; c.position.set(0, 1.25, 0);
      c.traverse(o => { if (o.material && o.geometry) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.28; } });
      g.add(c);
      /* Đường ống xả + bầu giảm thanh sáng rõ dưới gầm hướng ra phía sau (-X) */
      cyl(g, 0.08, 0.08, 2.8, 0x94a3b8, 0.1, 1.52, -0.35, 0, PI / 2);
      cyl(g, 0.24, 0.24, 0.95, 0xf59e0b, -1.1, 1.52, -0.35, 0, PI / 2, M(0xf59e0b, 0.3, 0.7));
      cyl(g, 0.09, 0.09, 0.85, 0xe2e8f0, -1.9, 1.52, -0.45, 0, PI / 2);
      const puffs = [0, 1, 2].map(() => sph(g, 0.14, 0xcbd5e1, -2.5, 1.5, -0.45, bas(0xcbd5e1, { transparent: true, opacity: 0.5 })));
      k.T(explainTxt, 0, 7.2, 0, 'ok', 14, 0.2, 99);
      return { cam: [0, 2.8, 6.8, -0.3, 1.4, 0], zf: 0.88, dur: 8, update(t) { puffs.forEach((p, i) => { const u = (t * 0.9 + i / 3) % 1; p.position.set(-2.35 - u * 1.4, 1.52 + u * 0.3, -0.45); p.scale.setScalar(0.6 + u); }); k.upd(t); } };
    }

    if (kind === 'windshield') { /* Câu 268: Kính chắn gió an toàn nhiều lớp + cần gạt nước */
      const fr = g3(); fr.position.set(0, 1.85, 0); g.add(fr);
      rbox(fr, 3.6, 2.1, 0.2, 0x2563eb, 0, 0, 0, 0.14);
      [-0.08, 0, 0.08].forEach((dz, i) => {
        const lyr = new THREE.Mesh(new THREE.PlaneGeometry(3.15, 1.65), M(i === 1 ? 0x38bdf8 : 0xbae6fd, 0.1, 0.2, { transparent: true, opacity: i === 1 ? 0.35 : 0.48, side: THREE.DoubleSide }));
        lyr.position.z = dz + 0.12; fr.add(lyr);
      });
      const wp1 = g3(), wp2 = g3(); wp1.position.set(-0.85, -0.78, 0.25); wp2.position.set(0.45, -0.78, 0.25); fr.add(wp1, wp2);
      box(wp1, 0.06, 1.25, 0.05, 0x1e293b, 0, 0.6, 0); box(wp2, 0.06, 1.25, 0.05, 0x1e293b, 0, 0.6, 0);
      k.T(explainTxt, 0, 7.2, 0, 'ok', 14, 0.2, 99);
      return { cam: [0, 2.3, 6.4, 0, 1.85, 0], zf: 0.88, dur: 8, update(t) { const a = -0.55 + 1.1 * (0.5 - 0.5 * Math.cos(t * 2.5)); wp1.rotation.z = wp2.rotation.z = a; k.upd(t); } };
    }

    if (kind === 'wheel') { /* Câu 269: Bánh xe & lốp đủ áp suất, đúng cỡ, bu-lông chắc chắn */
      const wh = g3(); wh.position.set(0, 1.75, 0); g.add(wh);
      const tr = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.42, 20, 36), M(0x1e2229, 0.82)); wh.add(tr);
      cyl(wh, 0.72, 0.72, 0.48, 0xd1d5db, 0, 0, 0, PI / 2, 0, M(0xd1d5db, 0.25, 0.85));
      for (let i = 0; i < 5; i++) {
        const a = (i * PI * 2) / 5;
        cyl(wh, 0.065, 0.065, 0.54, 0xfacc15, Math.cos(a) * 0.32, Math.sin(a) * 0.32, 0, PI / 2, 0);
      }
      k.T(explainTxt, 0, 7.2, 0, 'ok', 14, 0.2, 99);
      return { cam: [1.4, 2.2, 5.8, 0, 1.75, 0], zf: 0.88, dur: 8, update(t) { wh.rotation.y = Math.sin(t * 0.9) * 0.55; wh.rotation.z = -t * 1.2; k.upd(t); } };
    }

    if (kind === 'lights' || kind === 'safetyAll') { /* Câu 265, 267: Hệ thống đèn chiếu sáng, biển số, hãm, tín hiệu */
      const c = car(0x2563eb); c.position.set(0, 0, 0); c.rotation.y = 0.65; g.add(c);
      const coneL = new THREE.Mesh(new THREE.ConeGeometry(1.5, 5.2, 20, 1, true), bas(0xfef08a, { transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false }));
      coneL.rotation.x = -PI / 2; coneL.position.set(0, 0.75, 4.7); c.add(coneL);
      const plateGlow = box(c, 0.62, 0.2, 0.08, 0xffffff, 0, 0.55, -2.14, bas(0xffffff));
      k.T(explainTxt, 0, 7.2, 0, 'ok', 14, 0.2, 99);
      return {
        cam: [4.8, 2.8, 6.2, 0, 0.9, 0], zf: 0.88, dur: 9, amb: 0.85,
        update(t) {
          c.rotation.y = 0.5 + t * 0.55;
          const bOn = Math.floor(t * 3) % 2 === 0;
          c.userData.bl.forEach(b => { b.visible = bOn; });
          c.userData.brake.forEach(b => { b.visible = true; });
          plateGlow.visible = true;
          k.upd(t);
        }
      };
    }

    /* Câu 277 (ô tô tải) & 278 (ô tô chở người >8 chỗ): Cổng kiểm định niên hạn sử dụng */
    [-4.2, 4.2].forEach(z => box(g, 0.5, 4.8, 0.5, 0x334155, 0, 2.4, z));
    box(g, 0.6, 0.7, 9.0, 0x1d4ed8, 0, 4.9, 0);
    const v = kind === 'truckLife' ? truck('box', 0xd97706) : bus(0xeab308);
    v.rotation.y = PI / 2; g.add(v);
    k.T(explainTxt, 0, 7.2, 0, 'ok', 14, 0.2, 99);
    return { cam: [5.5, 3.8, 9.2, 0, 1.8, 0], zf: 0.88, dur: 9, update(t) { v.position.x = lerp(-5.5, 3.5, (t % 9) / 9); k.upd(t); } };
  };
}

/* Khoang lái thao tác kỹ thuật (chân phanh/ga/côn, cần số, phanh tay, vô lăng 9h-3h) */
export function sceneCockpitTech(mode, explainTxt) {
  return g => {
    workshopFloor(g, false);
    const k = kit(g);
    const cp = g3(); cp.position.set(0, 0.35, 0); g.add(cp);
    rbox(cp, 5.4, 0.22, 3.8, 0x475569, 0, 0.11, 0, 0.06);

    /* Mặt đường minh họa phía trước kính lái để thể hiện mắt nhìn thẳng đường (không cúi nhìn cần số) */
    if (mode === 'shiftUp' || mode === 'shiftDown') {
      rbox(cp, 4.6, 1.9, 0.12, 0xbae6fd, 0, 2.25, -1.75, 0.08);
      box(cp, 4.2, 0.75, 0.14, 0x475569, 0, 1.72, -1.72);
      [-1.1, 0, 1.1].forEach(dx => box(cp, 0.55, 0.08, 0.16, 0xfacc15, dx, 1.72, -1.7));
    }

    /* Vô lăng + Bàn đạp (Côn - Phanh - Ga hoặc Phanh - Ga) + Cần số sơ đồ chữ H + Phanh tay */
    const sw = g3(); sw.position.set(-0.95, 1.95, 0.35); sw.rotation.x = -0.45; cp.add(sw);
    sw.add(new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.065, 12, 30), M(0x1e293b, 0.45)));
    box(sw, 1.08, 0.09, 0.07, 0x64748b, 0, 0, 0); box(sw, 0.09, 0.52, 0.07, 0x64748b, 0, -0.25, 0);
    const handL = sph(sw, 0.12, 0xf1c6a0, -0.55, 0.16, 0.04);
    const handR = sph(sw, 0.12, 0xf1c6a0, 0.55, 0.16, 0.04);

    const hasClutch = mode === 'mtStart' || mode === 'shiftUp' || mode === 'shiftDown';
    const pClutch = hasClutch ? rbox(cp, 0.34, 0.44, 0.12, 0x38bdf8, -1.55, 0.78, -0.65, 0.04) : null;
    const pBrake = rbox(cp, 0.48, 0.44, 0.12, 0x94a3b8, -0.98, 0.78, -0.65, 0.04);
    const pGas = rbox(cp, 0.3, 0.65, 0.12, 0x94a3b8, -0.42, 0.72, -0.68, 0.04);

    const footR = rbox(cp, 0.28, 0.2, 0.62, 0x2563eb, -0.98, 0.65, -0.28, 0.06);
    const footL = rbox(cp, 0.28, 0.2, 0.62, 0x1d4ed8, hasClutch ? -1.55 : -1.85, 0.55, -0.22, 0.06);

    /* Bệ trung tâm sáng rõ + mặt sơ đồ cửa số 1-2-3-4-5-R */
    rbox(cp, 1.35, 0.65, 2.25, 0x334155, 0.85, 0.45, 0.25, 0.1);
    const gateTex = tex(256, 256, (c, W, H) => {
      c.fillStyle = '#e2e8f0'; c.fillRect(0, 0, W, H);
      c.strokeStyle = '#1e293b'; c.lineWidth = 10; c.strokeRect(8, 8, W - 16, H - 16);
      c.strokeStyle = '#0f172a'; c.lineWidth = 12;
      c.beginPath();
      c.moveTo(64, 58); c.lineTo(64, 198);
      c.moveTo(128, 58); c.lineTo(128, 198);
      c.moveTo(192, 58); c.lineTo(192, 198);
      c.moveTo(64, 128); c.lineTo(192, 128);
      c.stroke();
      c.fillStyle = '#1d4ed8'; c.font = 'bold 34px system-ui,sans-serif'; c.textAlign = 'center';
      c.fillText('1', 64, 42); c.fillText('3', 128, 42); c.fillText('5', 192, 42);
      c.fillText('2', 64, 234); c.fillText('4', 128, 234);
      c.fillStyle = '#dc2626'; c.fillText('R', 192, 234);
    });
    const gateM = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.72), new THREE.MeshBasicMaterial({ map: gateTex }));
    gateM.rotation.x = -PI / 2; gateM.position.set(0.65, 0.79, -0.15); cp.add(gateM);

    const stick = g3(); stick.position.set(0.65, 0.78, -0.15); cp.add(stick);
    cyl(stick, 0.045, 0.055, 0.75, 0xf8fafc, 0, 0.37, 0);
    sph(stick, 0.15, 0xdc2626, 0, 0.76, 0);

    const hbrk = g3(); hbrk.position.set(1.22, 0.78, 0.55); cp.add(hbrk);
    box(hbrk, 0.14, 0.14, 0.85, 0x1e293b, 0, 0.08, -0.35);
    const thumbBtn = cyl(hbrk, 0.045, 0.045, 0.14, 0xfacc15, 0, 0.08, -0.8, PI / 2, 0);

    k.T(explainTxt, 0, 7.2, 0, 'ok', 14, 0.2, 99);
    return {
      cam: [0.2, 3.3, 5.2, 0, 1.25, -0.2], zf: 0.88, dur: 9, amb: 1.3,
      update(t) {
        const u = (t % 9) / 9;
        if (mode === 'handbrake') {
          const rel = ss(seg(u, 0.25, 0.65));
          hbrk.rotation.x = 0.55 * (1 - rel);
          thumbBtn.position.z = -0.8 + 0.05 * seg(u, 0.12, 0.25);
        } else if (mode === 'rightFoot') {
          const swp = Math.sin(t * 1.8);
          footR.position.x = lerp(-0.98, -0.42, swp * 0.5 + 0.5);
          pBrake.material.color.setHex(swp < 0 ? 0xef4444 : 0x94a3b8);
          pGas.material.color.setHex(swp > 0 ? 0x22c55e : 0x94a3b8);
        } else if (mode === 'posture') {
          sw.rotation.z = Math.sin(t * 1.5) * 0.35;
          handL.visible = handR.visible = true;
        } else if (mode === 'shiftUp' || mode === 'shiftDown') {
          /* Chuyển tuần tự qua các cửa số 1-2-3-4 (hoặc 4-3-2-1) nhịp nhàng cùng chân côn */
          const gears = mode === 'shiftUp' ? [[-0.22, -0.22], [-0.22, 0.22], [0, -0.22], [0, 0.22]] : [[0, 0.22], [0, -0.22], [-0.22, 0.22], [-0.22, -0.22]];
          const gi = Math.min(3, Math.floor(u * 4));
          const gu = (u * 4) % 1;
          const clPress = Math.sin(gu * PI);
          if (pClutch) pClutch.position.z = -0.65 - 0.16 * clPress;
          footL.position.z = -0.22 - 0.16 * clPress;
          stick.rotation.z = -gears[gi][0];
          stick.rotation.x = gears[gi][1];
        } else {
          const brk = seg(u, 0.1, 0.35);
          footR.position.z = -0.28 - 0.18 * brk;
          pBrake.material.color.setHex(brk > 0.5 ? 0xef4444 : 0x94a3b8);
          if (pClutch) pClutch.position.z = -0.65 - 0.16 * brk;
          stick.rotation.x = -0.25 + 0.5 * ss(seg(u, 0.38, 0.65));
          hbrk.rotation.x = 0.48 * (1 - ss(seg(u, 0.55, 0.8)));
        }
        k.upd(t);
      }
    };
  };
}
