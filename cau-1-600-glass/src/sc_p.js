import * as K from './kit.js';
import { kit } from './sc_a.js';
import { fireTruck, ambulance, policeCar, flash, beam } from './sc_x.js';
import { applyBackdrop, junctionDecor } from './themes.js';
import { REAL_SIGNS, loadRealSignTex } from './realsign.js';
import { asphaltMat, sidewalkMat, carPaint, autoGlass, matteMetal, lampGlowMat, foliageMat, grassMat } from './pbr.js';

const { THREE, PI, clamp, ss, box, cyl, sph, car, truck, bus, moto, bike, police: officer, cone, mark, follow, blink, M, bas, ground } = K;
export const S = {};
const g3 = () => new THREE.Group();
let CAMP = [25, 24, 25];
const faceCam = (x, z) => Math.atan2(CAMP[0] - x, CAMP[2] - z);

/* ----- phương tiện & kích thước thực ----- */
const VF = {
  car: () => car(0x3b4fb8),
  car2: () => car(0xc0392b),
  car3: () => car(0x2e8b57),
  car4: () => car(0xd9b21f),
  car5: () => car(0xe6862a),
  carCyan: () => car(0x1aa3c8),
  ego: () => car(0x0ea5e9),
  blue: () => car(0x2a3fa8),
  grey: () => car(0x3a3d42),
  sed: () => car(0x1f4f8f),
  truck: () => truck('box', 0x1f8a8a),
  vanB: () => truck('box', 0x2f4f9a),
  vanR: () => truck('box', 0xb03030),
  vanW: () => truck('box', 0xe8e8e8),
  blueT: () => truck('box', 0x2f5fb0),
  bus: () => bus(0x9a9a2a),
  busW: () => bus(0xebeff2),
  moto: () => moto({ rider: 0xd04a2a }),
  moped: () => K.moped(),
  side: () => K.moto3(),
  bike: () => bike(0x3a7bd5),
  cyc: () => bike(0x2a9d4a),
  police: () => policeCar(),
  fire: () => fireTruck(),
  amb: () => ambulance(),
  mil: () => truck('mil', 0x4b5d34),
  cont: () => truck('semi', 0x5a3d2b),
  ped: () => K.person(0x2a7bd0),
  ped2: () => K.person(0xc0392b),
  ped3: () => K.person(0x2b5088, { cap: 0xf4f4f4 }),
  train: () => {
    const g = new THREE.Group();
    const blue = carPaint(0x1e4d94), white = carPaint(0xf1f5f9), red = carPaint(0xdc2626);
    const dark = matteMetal(0x272c35), gls = autoGlass(0x132234, 0.86);
    K.rbox(g, 3.08, 3.38, 22, 0x1e4d94, 0, 2.22, 0, 0.22, blue);
    box(g, 3.12, 0.72, 22.05, 0xf1f5f9, 0, 2.28, 0, white);
    box(g, 3.14, 0.18, 22.08, 0xdc2626, 0, 1.84, 0, red);
    [-0.68, 0.68].forEach(x => box(g, 1.12, 0.85, 0.12, 0x132234, x, 2.95, 11.02, gls));
    [-1.55, 1.55].forEach(x => {
      for (let z = -9.2; z <= 8.2; z += 1.9) box(g, 0.05, 0.86, 1.25, 0x132234, x, 2.45, z, gls);
    });
    box(g, 2.86, 0.56, 21.2, 0x22262b, 0, 0.58, 0, dark);
    cyl(g, 0.24, 0.24, 0.14, 0xfff6c2, 0, 3.55, 11.04, PI / 2, 0, lampGlowMat(0xfff6c2, 2.2), 14);
    [-0.95, 0.95].forEach(x => cyl(g, 0.15, 0.15, 0.14, 0xfff6c2, x, 1.42, 11.04, PI / 2, 0, lampGlowMat(0xfff6c2, 1.8), 12));
    return g;
  }
};

const NAME = {
  car: 'Xe con', car2: 'Xe con (A)', car3: 'Xe con (B)', car4: 'Xe con', car5: 'Xe con',
  carCyan: 'Xe con', ego: 'Xe của bạn', blue: 'Xe con', grey: 'Xe con', sed: 'Xe con',
  truck: 'Xe tải', vanB: 'Xe tải', vanR: 'Xe tải', vanW: 'Xe tải', blueT: 'Xe tải',
  bus: 'Xe khách', busW: 'Xe buýt',
  moto: 'Xe mô tô', moped: 'Xe gắn máy', side: 'Xe ba bánh',
  bike: 'Xe đạp', cyc: 'Xe đạp',
  mil: 'Xe quân sự', cont: 'Xe đầu kéo',
  police: 'Xe công an', fire: 'Xe chữa cháy', amb: 'Xe cứu thương',
  ped: 'Người đi bộ', ped2: 'Người đi bộ', ped3: 'Gác chắn', train: 'Tàu hỏa'
};

const frontLen = t => {
  if (t === 'cont') return 4.0;
  if (t === 'bus' || t === 'busW') return 4.9;
  if (t === 'truck' || t === 'fire' || t === 'mil' || t === 'vanB' || t === 'vanR' || t === 'vanW' || t === 'blueT') return 3.8;
  if (t === 'amb') return 2.4;
  if (t === 'moto' || t === 'moped' || t === 'moto3' || t === 'side' || t === 'bike' || t === 'cyc') return 1.1;
  if (t && t.startsWith('ped')) return 0.5;
  if (t === 'train') return 11.2;
  return 2.2;
};
const rearLen = t => (t === 'cont' ? 8.7 : t === 'side' ? 1.5 : frontLen(t));

/* Cách gọi hướng theo ẢNH (camera nhìn chéo từ góc dương X, Z):
   SW = cánh gần bên trái (+z đi -z), SE = cánh gần bên phải (+x đi -x),
   NW = cánh xa bên trái (-x đi +x), NE = cánh xa bên phải (-z đi +z). */
const ARM = { SW: 'S', NW: 'W', NE: 'N', SE: 'E' };
const HD = { W: [1, 0], E: [-1, 0], S: [0, -1], N: [0, 1] };
const wp = (arm, t, r) => { const h = HD[arm], rt = [-h[1], h[0]]; return [t * h[0] + r * rt[0], t * h[1] + r * rt[1]]; };
const DEST = { SW: { SE: 'R', NW: 'L', NE: 'S' }, NW: { SW: 'R', NE: 'L', SE: 'S' }, NE: { NW: 'R', SE: 'L', SW: 'S' }, SE: { NE: 'R', SW: 'L', NW: 'S' } };
const bez = (p0, c, p2, n = 12) => {
  const o = [];
  for (let i = 1; i <= n; i++) {
    const u = i / n, a = (1 - u) * (1 - u), b = 2 * (1 - u) * u, d = u * u;
    o.push([a * p0[0] + b * c[0] + d * p2[0], a * p0[1] + b * c[1] + d * p2[1]]);
  }
  return o;
};

/* ----- biển báo vector sắc nét ----- */
const cv = (w, h, f) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  f(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
};

const shape = (q, sh, fill, stroke, sw) => {
  q.beginPath();
  if (sh === 'c') q.arc(128, 128, 118, 0, PI * 2);
  else if (sh === 't') { q.moveTo(128, 16); q.lineTo(240, 224); q.lineTo(16, 224); q.closePath(); }
  else if (sh === 'd') { q.moveTo(14, 38); q.lineTo(242, 38); q.lineTo(128, 238); q.closePath(); }
  else if (sh === 'o') { for (let i = 0; i < 8; i++) { const a = PI / 8 + i * PI / 4; if (i === 0) q.moveTo(128 + Math.cos(a) * 118, 128 + Math.sin(a) * 118); else q.lineTo(128 + Math.cos(a) * 118, 128 + Math.sin(a) * 118); } q.closePath(); }
  else if (sh === 'r') { q.rect(34, 16, 188, 224); }
  else if (sh === 'k') { q.moveTo(128, 8); q.lineTo(248, 128); q.lineTo(128, 248); q.lineTo(8, 128); q.closePath(); }
  q.fillStyle = fill; q.fill();
  if (stroke) { q.strokeStyle = stroke; q.lineWidth = sw; q.lineJoin = 'round'; q.stroke(); }
};
const ring = (q, col = '#d32020') => { q.beginPath(); q.arc(128, 128, 104, 0, PI * 2); q.strokeStyle = col; q.lineWidth = 22; q.stroke(); };
const slash = q => { q.strokeStyle = '#d32020'; q.lineWidth = 20; q.lineCap = 'butt'; q.beginPath(); q.moveTo(56, 56); q.lineTo(200, 200); q.stroke(); };
const arrow = (q, x0, y0, x1, y1, col = '#111', w = 16) => {
  q.strokeStyle = col; q.fillStyle = col; q.lineWidth = w; q.lineCap = 'butt';
  const a = Math.atan2(y1 - y0, x1 - x0);
  q.beginPath(); q.moveTo(x0, y0); q.lineTo(x1 - Math.cos(a) * 20, y1 - Math.sin(a) * 20); q.stroke();
  q.beginPath(); q.moveTo(x1, y1); q.lineTo(x1 - Math.cos(a - 0.5) * 38, y1 - Math.sin(a - 0.5) * 38); q.lineTo(x1 - Math.cos(a + 0.5) * 38, y1 - Math.sin(a + 0.5) * 38); q.closePath(); q.fill();
};

const icoCar = (q, col = '#111') => {
  q.fillStyle = col;
  q.beginPath(); q.roundRect(62, 118, 132, 38, 10); q.fill();
  q.beginPath(); q.moveTo(82, 120); q.lineTo(96, 88); q.lineTo(160, 88); q.lineTo(176, 120); q.closePath(); q.fill();
  q.fillStyle = '#fff'; q.fillRect(100, 95, 56, 20);
  q.fillStyle = col; [84, 172].forEach(x => q.fillRect(x - 11, 152, 22, 16));
};
const icoFrontCar = (q, cx, cy, col = '#111', sc = 1) => {
  q.save(); q.translate(cx, cy); q.scale(sc, sc);
  q.fillStyle = col;
  q.beginPath(); q.roundRect(-34, -4, 68, 28, 7); q.fill();
  q.beginPath(); q.moveTo(-26, -2); q.lineTo(-18, -24); q.lineTo(18, -24); q.lineTo(26, -2); q.closePath(); q.fill();
  q.fillStyle = '#fff';
  q.beginPath(); q.moveTo(-19, -5); q.lineTo(-14, -19); q.lineTo(14, -19); q.lineTo(19, -5); q.closePath(); q.fill();
  q.fillStyle = col; q.fillRect(-28, 20, 12, 12); q.fillRect(16, 20, 12, 12);
  q.restore();
};
const icoFrontTruck = (q, cx, cy, col = '#d32020') => {
  q.save(); q.translate(cx, cy);
  q.fillStyle = col;
  q.beginPath(); q.roundRect(-34, -38, 68, 58, 5); q.fill();
  q.fillStyle = '#fff'; q.fillRect(-24, -22, 48, 18);
  q.fillStyle = col; q.fillRect(-28, 18, 13, 14); q.fillRect(15, 18, 13, 14);
  q.restore();
};
const icoTruck = (q, col = '#111') => {
  q.fillStyle = col; q.fillRect(48, 92, 92, 62); q.fillRect(144, 110, 54, 44);
  q.fillStyle = '#fff'; q.fillRect(154, 116, 32, 18);
  q.fillStyle = col; [74, 114, 172].forEach(x => { q.beginPath(); q.arc(x, 162, 13, 0, PI * 2); q.fill(); });
};
const icoMoto = (q, col = '#111') => {
  q.strokeStyle = col; q.fillStyle = col; q.lineWidth = 9; q.lineCap = 'round'; q.lineJoin = 'round';
  [80, 176].forEach(x => { q.beginPath(); q.arc(x, 158, 21, 0, PI * 2); q.stroke(); });
  q.beginPath(); q.moveTo(80, 158); q.lineTo(116, 124); q.lineTo(158, 124); q.lineTo(176, 158); q.stroke();
  q.fillRect(108, 126, 38, 22);
  /* người lái mô tô */
  q.beginPath(); q.arc(124, 82, 13, 0, PI * 2); q.fill();
  q.beginPath(); q.moveTo(120, 96); q.lineTo(112, 124); q.lineTo(136, 144); q.moveTo(122, 102); q.lineTo(154, 114); q.stroke();
};
const icoBike = (q, col = '#111') => {
  /* Xe đạp thật: 2 bánh nan hoa, khung kim cương mảnh, yên & ghi-đông — KHÔNG có lốc máy */
  q.strokeStyle = col; q.fillStyle = col; q.lineCap = 'round'; q.lineJoin = 'round';
  [80, 176].forEach(x => {
    q.lineWidth = 7; q.beginPath(); q.arc(x, 154, 26, 0, PI * 2); q.stroke();
    q.lineWidth = 2.5;
    for (let i = 0; i < 4; i++) {
      const a = (i * PI) / 4;
      q.beginPath(); q.moveTo(x - Math.cos(a) * 24, 154 - Math.sin(a) * 24); q.lineTo(x + Math.cos(a) * 24, 154 + Math.sin(a) * 24); q.stroke();
    }
    q.beginPath(); q.arc(x, 154, 4, 0, PI * 2); q.fill();
  });
  q.lineWidth = 6.5;
  q.beginPath();
  q.moveTo(80, 154); q.lineTo(122, 154); q.lineTo(106, 110); q.closePath();
  q.moveTo(122, 154); q.lineTo(158, 112); q.lineTo(106, 110);
  q.moveTo(176, 154); q.lineTo(154, 96);
  q.moveTo(144, 96); q.lineTo(165, 92);
  q.moveTo(96, 108); q.lineTo(117, 108);
  q.stroke();
  q.beginPath(); q.arc(122, 154, 5.5, 0, PI * 2); q.fill();
};
const icoTow = (q, col = '#111') => {
  /* Xe tải kéo rơ-moóc */
  q.fillStyle = col; q.strokeStyle = col;
  q.fillRect(46, 104, 52, 42); q.fillRect(100, 116, 26, 30);
  q.lineWidth = 7; q.beginPath(); q.moveTo(126, 140); q.lineTo(148, 140); q.stroke();
  q.fillRect(148, 108, 60, 38);
  [64, 112, 164, 194].forEach(x => { q.beginPath(); q.arc(x, 152, 10, 0, PI * 2); q.fill(); });
};

const SG = {
  give: { s: 'd', f: q => { shape(q, 'd', '#d32020'); q.beginPath(); q.moveTo(54, 62); q.lineTo(202, 62); q.lineTo(128, 194); q.closePath(); q.fillStyle = '#ffd400'; q.fill(); q.beginPath(); q.moveTo(62, 68); q.lineTo(194, 68); q.lineTo(128, 184); q.closePath(); q.fillStyle = '#fff'; q.fill(); } },
  prio: { s: 'k', f: q => { shape(q, 'k', '#fff', '#111', 10); q.save(); q.translate(128, 128); q.rotate(PI / 4); q.fillStyle = '#ffc800'; q.fillRect(-66, -66, 132, 132); q.strokeStyle = '#111'; q.lineWidth = 7; q.strokeRect(-66, -66, 132, 132); q.restore(); } },
  stop: { s: 'o', f: q => { shape(q, 'o', '#d32020', '#fff', 8); q.fillStyle = '#fff'; q.font = 'bold 64px sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('STOP', 128, 132); } },
  warnX: { s: 't', f: q => { shape(q, 't', '#ffd400', '#d32020', 16); q.fillStyle = '#111'; q.fillRect(118, 86, 20, 114); q.fillRect(76, 134, 104, 18); } },
  curveR: { s: 't', f: q => { shape(q, 't', '#ffd400', '#d32020', 16); q.strokeStyle = '#111'; q.lineWidth = 22; q.lineCap = 'butt'; q.beginPath(); q.moveTo(112, 206); q.lineTo(112, 150); q.quadraticCurveTo(112, 112, 150, 112); q.stroke(); q.fillStyle = '#111'; q.beginPath(); q.moveTo(146, 86); q.lineTo(184, 112); q.lineTo(146, 138); q.closePath(); q.fill(); } },
  warnT: { s: 't', f: q => { shape(q, 't', '#ffd400', '#d32020', 16); q.fillStyle = '#111'; q.fillRect(116, 114, 24, 90); q.fillRect(74, 106, 108, 20); } },
  warnSideR: { s: 't', f: q => { shape(q, 't', '#ffd400', '#d32020', 16); q.fillStyle = '#111'; q.fillRect(116, 82, 24, 122); q.fillRect(136, 134, 48, 14); } },
  warnSideL: { s: 't', f: q => { shape(q, 't', '#ffd400', '#d32020', 16); q.fillStyle = '#111'; q.fillRect(116, 82, 24, 122); q.fillRect(72, 134, 48, 14); } },
  prioMain: { s: 't', f: q => { shape(q, 't', '#ffd400', '#d32020', 16); arrow(q, 128, 204, 128, 78, '#111', 22); q.fillStyle = '#111'; q.fillRect(80, 144, 96, 13); } },
  bikeLane: { s: 'c', f: q => { shape(q, 'c', '#1560b8', '#fff', 8); q.save(); q.translate(0, -10); icoBike(q, '#fff'); q.restore(); } },
  slope: { s: 't', f: q => { shape(q, 't', '#ffd400', '#d32020', 16); q.fillStyle = '#111'; q.beginPath(); q.moveTo(64, 202); q.lineTo(194, 202); q.lineTo(194, 122); q.closePath(); q.fill(); q.font = 'bold 34px sans-serif'; q.textAlign = 'center'; q.fillText('10%', 116, 146); } },
  round: { s: 'c', f: q => { shape(q, 'c', '#1560b8', '#fff', 8); q.strokeStyle = '#fff'; q.fillStyle = '#fff'; q.lineWidth = 14; for (let i = 0; i < 3; i++) { const a0 = i * 2.094 + 0.25, a1 = i * 2.094 + 1.65; q.beginPath(); q.arc(128, 128, 56, a0, a1); q.stroke(); const tx = 128 + Math.cos(a1) * 56, ty = 128 + Math.sin(a1) * 56, ta = a1 + PI / 2; q.beginPath(); q.moveTo(tx + Math.cos(ta) * 16, ty + Math.sin(ta) * 16); q.lineTo(tx - Math.cos(ta - 0.8) * 16, ty - Math.sin(ta - 0.8) * 16); q.lineTo(tx - Math.cos(ta + 0.8) * 16, ty - Math.sin(ta + 0.8) * 16); q.closePath(); q.fill(); } } },
  nopark: { s: 'c', f: q => { shape(q, 'c', '#1560b8'); ring(q); q.strokeStyle = '#d32020'; q.lineWidth = 22; q.beginPath(); q.moveTo(62, 62); q.lineTo(194, 194); q.moveTo(194, 62); q.lineTo(62, 194); q.stroke(); } },
  noPark1: { s: 'c', f: q => { shape(q, 'c', '#1560b8'); ring(q); q.strokeStyle = '#d32020'; q.lineWidth = 22; q.beginPath(); q.moveTo(58, 58); q.lineTo(198, 198); q.stroke(); } },
  yieldOpp: { s: 'c', f: q => { shape(q, 'c', '#fff'); ring(q); arrow(q, 92, 60, 92, 198, '#111', 22); arrow(q, 166, 198, 166, 60, '#d32020', 22); } },
  pedX: { s: 'r', f: q => { shape(q, 'r', '#1560b8', '#fff', 10); q.fillStyle = '#fff'; q.beginPath(); q.moveTo(128, 42); q.lineTo(206, 204); q.lineTo(50, 204); q.closePath(); q.fill(); q.fillStyle = '#111'; q.beginPath(); q.arc(128, 108, 13, 0, PI * 2); q.fill(); q.lineWidth = 10; q.strokeStyle = '#111'; q.beginPath(); q.moveTo(128, 122); q.lineTo(124, 156); q.lineTo(108, 190); q.moveTo(124, 156); q.lineTo(146, 190); q.moveTo(108, 144); q.lineTo(148, 136); q.stroke(); } },
  railW: { s: 't', f: q => { shape(q, 't', '#ffd400', '#d32020', 16); q.fillStyle = '#111'; q.fillRect(82, 132, 92, 44); q.fillRect(138, 106, 32, 28); q.fillRect(92, 110, 16, 24); [98, 128, 158].forEach(x => { q.beginPath(); q.arc(x, 184, 9, 0, PI * 2); q.fill(); }); } },
  railGate: { s: 't', f: q => { shape(q, 't', '#ffd400', '#d32020', 16); q.fillStyle = '#111'; q.fillRect(76, 142, 104, 12); q.fillRect(76, 172, 104, 12); for (let x = 84; x <= 168; x += 21) { q.fillRect(x, 122, 10, 76); } } },
  noentry: { s: 'c', f: q => { shape(q, 'c', '#d32020', '#fff', 10); q.fillStyle = '#fff'; q.fillRect(48, 108, 160, 40); } },
  banCar: { s: 'c', f: q => { shape(q, 'c', '#fff'); ring(q); icoFrontCar(q, 128, 136, '#111', 1.35); slash(q); } },
  banTruck: { s: 'c', f: q => { shape(q, 'c', '#fff'); ring(q); icoTruck(q); slash(q); } },
  banMoto: { s: 'c', f: q => { shape(q, 'c', '#fff'); ring(q); icoMoto(q); slash(q); } },
  banBike: { s: 'c', f: q => { shape(q, 'c', '#fff'); ring(q); icoBike(q); slash(q); } },
  banTow: { s: 'c', f: q => { shape(q, 'c', '#fff'); ring(q); icoTow(q); slash(q); } },
  banOvt: { s: 'c', f: q => { shape(q, 'c', '#fff'); ring(q); icoFrontCar(q, 88, 138, '#d32020', 0.95); icoFrontCar(q, 168, 138, '#111', 0.95); } },
  banOvtT: { s: 'c', f: q => { shape(q, 'c', '#fff'); ring(q); icoFrontTruck(q, 88, 134, '#d32020'); icoFrontCar(q, 168, 140, '#111', 0.95); } },
  banU: { s: 'c', f: q => { shape(q, 'c', '#fff'); ring(q); q.strokeStyle = '#111'; q.fillStyle = '#111'; q.lineWidth = 16; q.beginPath(); q.moveTo(162, 184); q.lineTo(162, 112); q.arc(128, 112, 34, 0, PI, true); q.lineTo(94, 158); q.stroke(); q.beginPath(); q.moveTo(94, 184); q.lineTo(74, 150); q.lineTo(114, 150); q.closePath(); q.fill(); slash(q); } },
  banR: { s: 'c', f: q => { shape(q, 'c', '#fff'); ring(q); q.strokeStyle = '#111'; q.lineWidth = 18; q.beginPath(); q.moveTo(98, 192); q.lineTo(98, 118); q.lineTo(156, 118); q.stroke(); arrow(q, 132, 118, 186, 118, '#111', 18); slash(q); } },
  banL: { s: 'c', f: q => { shape(q, 'c', '#fff'); ring(q); q.strokeStyle = '#111'; q.lineWidth = 18; q.beginPath(); q.moveTo(158, 192); q.lineTo(158, 118); q.lineTo(100, 118); q.stroke(); arrow(q, 124, 118, 70, 118, '#111', 18); slash(q); } },
  banSR: { s: 'c', f: q => { shape(q, 'c', '#fff'); ring(q); arrow(q, 114, 192, 114, 68, '#111', 18); arrow(q, 114, 136, 188, 136, '#111', 18); slash(q); } },
  blueR: { s: 'c', f: q => { shape(q, 'c', '#1560b8', '#fff', 8); q.strokeStyle = '#fff'; q.lineWidth = 18; q.beginPath(); q.moveTo(96, 196); q.lineTo(96, 124); q.lineTo(156, 124); q.stroke(); arrow(q, 132, 124, 192, 124, '#fff', 18); } },
  blueSL: { s: 'c', f: q => { shape(q, 'c', '#1560b8', '#fff', 8); arrow(q, 142, 198, 142, 62, '#fff', 18); arrow(q, 142, 142, 64, 142, '#fff', 18); } },
  oneway: { s: 'c', f: q => { shape(q, 'c', '#1560b8', '#fff', 8); arrow(q, 128, 204, 128, 52, '#fff', 22); } },
  prioBlue: { s: 'r', f: q => { shape(q, 'r', '#1560b8', '#fff', 8); arrow(q, 160, 208, 160, 50, '#fff', 22); arrow(q, 96, 50, 96, 208, '#d32020', 22); } },
  noOvtX: { s: 'c', f: q => { shape(q, 'c', '#fff'); ring(q, '#222'); icoFrontCar(q, 88, 138, '#777', 0.95); icoFrontCar(q, 168, 138, '#111', 0.95); } }
};

const REAL_MAP = {
  banCar: REAL_SIGNS.noCar,
  banTruck: REAL_SIGNS.noTruck,
  banTractor: REAL_SIGNS.noTractor,
  banMoto: REAL_SIGNS.noMoto,
  banBike: REAL_SIGNS.noBike,
  banTow: REAL_SIGNS.noTrailer,
  banL: REAL_SIGNS.noLeft,
  banR: REAL_SIGNS.noRight,
  banU: REAL_SIGNS.noUturn,
  banLU: REAL_SIGNS.noLeftUturn,
  noentry: REAL_SIGNS.noEntry,
  noPark1: REAL_SIGNS.noPark,
  nopark: REAL_SIGNS.noStopPark,
  stop: REAL_SIGNS.stop,
  give: REAL_SIGNS.give,
  prio: REAL_SIGNS.prioRoad,
  prioMain: REAL_SIGNS.crossNoPri,
  warnX: REAL_SIGNS.crossEqual,
  round: REAL_SIGNS.round,
  blueR: REAL_SIGNS.dirR,
  blueSL: REAL_SIGNS.dirSL,
  oneway: REAL_SIGNS.dirS,
  yieldOpp: REAL_SIGNS.narrowYield,
  prioBlue: REAL_SIGNS.narrowPri,
  bikeLane: REAL_SIGNS.bikePath,
  railGate: REAL_SIGNS.railBarrier
};

const mkSignTex = (type, bk) => {
  const d = SG[type] || SG.warnX;
  return cv(256, 256, q => { if (bk) shape(q, d.s, '#dfe3e8', '#9aa2ac', 6); else d.f(q); });
};

const addSignBoard = (p, type, s = 1.28) => {
  const rs = REAL_MAP[type];
  if (rs) {
    const [dw, dh] = rs.dim || [150, 150];
    const k = (1.52 * s) / Math.max(dw, dh);
    const pw = dw * k, ph = dh * k;
    const t = loadRealSignTex(rs.img, { mirrorX: !!rs.mirrorX, cropH: rs.cropH || 0 });
    const f = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshBasicMaterial({ map: t, alphaTest: 0.45 }));
    f.position.set(0, 3.85, 0.05); p.add(f);
    const b = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.45, color: 0x8a929c, metalness: 0.45, roughness: 0.55, side: THREE.DoubleSide }));
    b.position.set(0, 3.85, -0.05); b.rotation.y = PI; p.add(b);
    return;
  }
  const f = new THREE.Mesh(new THREE.PlaneGeometry(1.45 * s, 1.45 * s), new THREE.MeshBasicMaterial({ map: mkSignTex(type, false), transparent: true }));
  f.position.set(0, 3.85, 0.06); p.add(f);
  const b = new THREE.Mesh(new THREE.PlaneGeometry(1.45 * s, 1.45 * s), new THREE.MeshBasicMaterial({ map: mkSignTex(type, true), transparent: true }));
  b.position.set(0, 3.85, -0.06); b.rotation.y = PI; p.add(b);
};

const addStripedPole = (p, h = 3.6, r = 0.065) => {
  const segs = 6, sh = h / segs;
  for (let i = 0; i < segs; i++) {
    cyl(p, r, r, sh + 0.01, i % 2 ? 0xf5f5f5 : 0xd32020, 0, sh * (i + 0.5), 0);
  }
};

const mkSign = (g, type, arm, hw, plate, tPos, gantryBoxes, side = 1) => {
  const t0 = tPos ?? -(hw + 3.9);
  const [x, z] = wp(arm, t0, side * (hw + 1.55));
  const p = g3(); p.position.set(x, 0, z); p.rotation.y = faceCam(x, z); g.add(p);
  const s = 1.28;
  addStripedPole(p, 3.5, 0.065);
  addSignBoard(p, type, s);
  if (plate) {
    const isPrioCurve = plate.startsWith('p');
    const isArrowV = plate === 'arrowV';
    const cw = isArrowV ? 96 : 128;
    const ch = isArrowV ? 160 : (isPrioCurve ? 128 : 96);
    const t = cv(cw, ch, (q, W, H) => {
      q.fillStyle = '#fff'; q.fillRect(0, 0, W, H);
      q.strokeStyle = '#18181b'; q.lineWidth = 7; q.strokeRect(3.5, 3.5, W - 7, H - 7);
      if (isPrioCurve) {
        /* Biển phụ S.506a/b hướng đường ưu tiên (nét đậm = nhánh ưu tiên, nét mảnh = nhánh phụ) */
        const bold = {
          pSL: ['B', 'L'], pSR: ['B', 'R'], pTL: ['T', 'L'], pTR: ['T', 'R'],
          pBT: ['B', 'T'], pLR: ['L', 'R']
        }[plate] || ['B', 'L'];
        const segP = { T: [64, 14], B: [64, 114], L: [14, 64], R: [114, 64] };
        ['T', 'B', 'L', 'R'].forEach(k2 => {
          q.strokeStyle = '#111'; q.lineWidth = bold.includes(k2) ? 20 : 6; q.lineCap = 'butt';
          q.beginPath(); q.moveTo(64, 64); q.lineTo(segP[k2][0], segP[k2][1]); q.stroke();
        });
        /* Bo góc tâm nối mượt giữa 2 nhánh đậm */
        q.fillStyle = '#111';
        q.beginPath(); q.arc(64, 64, 10, 0, PI * 2); q.fill();
      } else if (isArrowV) {
        /* Biển phụ S.503f: mũi tên 2 chiều dọc ↕ (cấm dừng, đỗ cả trước và sau biển) */
        q.strokeStyle = '#111'; q.fillStyle = '#111'; q.lineWidth = 14; q.lineCap = 'butt';
        q.beginPath(); q.moveTo(48, 42); q.lineTo(48, 118); q.stroke();
        q.beginPath(); q.moveTo(48, 16); q.lineTo(24, 52); q.lineTo(72, 52); q.closePath(); q.fill();
        q.beginPath(); q.moveTo(48, 144); q.lineTo(24, 108); q.lineTo(72, 108); q.closePath(); q.fill();
      } else {
        q.save(); q.scale(0.5, 0.5); q.translate(0, -32);
        if (plate === 'truck') icoTruck(q);
        else if (plate === 'car') icoCar(q);
        else if (plate === 'moto') icoMoto(q);
        else if (plate === 'arrowR') arrow(q, 38, 128, 218, 128, '#111', 24);
        else { arrow(q, 42, 128, 214, 128, '#111', 22); arrow(q, 214, 128, 42, 128, '#111', 22); }
        q.restore();
      }
    });
    const plW = isArrowV ? 0.64 : 0.95;
    const plH = isArrowV ? 1.06 : (isPrioCurve ? 0.95 : 0.72);
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(plW, plH), new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide }));
    pl.position.set(0, isArrowV ? 2.30 : (isPrioCurve ? 2.38 : 2.52), 0.06); p.add(pl);
  }
  if (gantryBoxes) gantryBoxes.push({ x, y: plate ? 3.35 : 3.85, z, hw: 1.15, hh: plate ? 1.55 : 1.1 });
  return p;
};

const mkSignAt = (g, type, x, z, rot) => {
  const p = g3(); p.position.set(x, 0, z); p.rotation.y = rot; g.add(p);
  addStripedPole(p, 3.5, 0.065);
  addSignBoard(p, type, 1.25);
  return p;
};

/* ----- đèn tín hiệu & giá long môn ----- */
const signalHeadTex = (col, glyph) => cv(128, 128, (q, W, H) => {
  q.fillStyle = '#0e1217';
  q.beginPath(); q.roundRect(4, 4, W - 8, H - 8, 20); q.fill();
  q.strokeStyle = '#d8dee6'; q.lineWidth = 5; q.stroke();
  q.beginPath(); q.arc(64, 64, 46, 0, PI * 2);
  q.fillStyle = col; q.fill();
  if (glyph) {
    q.strokeStyle = '#ffffff'; q.fillStyle = '#ffffff'; q.lineWidth = 11; q.lineCap = 'round'; q.lineJoin = 'round';
    if (glyph === '↑') arrow(q, 64, 96, 64, 30, '#fff', 11);
    else if (glyph === '←') arrow(q, 96, 64, 30, 64, '#fff', 11);
    else if (glyph === '→') arrow(q, 30, 64, 96, 64, '#fff', 11);
    else { q.font = 'bold 58px sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(glyph, 64, 66); }
  }
});

const gantry = (g, arm, hw, cols, glyphs, gantryBoxes) => {
  /* Đặt ngay vạch dừng t = -(hw + 3.8), hoàn toàn trước mũi xe dừng */
  const tG = -(hw + 3.8);
  const rOuter = hw + 1.15, rInner = -0.15;
  const [px1, pz1] = wp(arm, tG, rOuter);
  const [px0, pz0] = wp(arm, tG, rInner);
  const [cx, cz] = wp(arm, tG, (rOuter + rInner) / 2);
  const span = rOuter - rInner;
  const alongX = arm === 'W' || arm === 'E';

  /* Cột thép xám đậm hai bên làn + giàn ngang cao ráo y = 6.8 */
  [
    [px1, pz1, 0.15],
    [px0, pz0, 0.11]
  ].forEach(([px, pz, rad]) => {
    cyl(g, rad, rad * 1.1, 7.0, 0x2b3036, px, 3.5, pz);
    for (let i = 1; i <= 5; i++) cyl(g, rad + 0.008, rad + 0.008, 0.28, 0xeef2f6, px, i * 1.1, pz);
  });
  box(g, alongX ? 0.26 : span + 0.3, 0.22, alongX ? span + 0.3 : 0.26, 0x2b3036, cx, 6.95, cz);
  box(g, alongX ? 0.22 : span + 0.2, 0.18, alongX ? span + 0.2 : 0.22, 0x3b424a, cx, 6.45, cz);
  if (gantryBoxes) gantryBoxes.push({ x: cx, y: 6.7, z: cz, hw: span * 0.52, hh: 0.5 });

  /* 3 cụm đèn riêng biệt treo đúng tâm 3 làn r = 1.5, 4.5, 7.5 ở độ cao y = 5.8 */
  const laneRs = arm === 'N' ? [7.5, 4.5, 1.5] : [1.5, 4.5, 7.5];
  laneRs.forEach((rLane, i) => {
    const [hx, hz] = wp(arm, tG, rLane);
    cyl(g, 0.06, 0.06, 0.7, 0x2b3036, hx, 6.3, hz);
    const H = g3();
    H.position.set(hx, 5.8, hz);
    H.rotation.y = faceCam(hx, hz);
    g.add(H);
    box(H, 1.78, 1.78, 0.24, 0x14181e, 0, 0, 0);
    /* Mái che nắng nhỏ phía trên mặt đèn */
    box(H, 1.82, 0.1, 0.44, 0x1c222b, 0, 0.88, 0.12);
    const tex = signalHeadTex(cols[i] || '#2ecc71', glyphs ? glyphs[i] : '');
    const mf = new THREE.Mesh(new THREE.PlaneGeometry(1.66, 1.66), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
    mf.position.z = 0.13; H.add(mf);
    const mb = new THREE.Mesh(new THREE.PlaneGeometry(1.66, 1.66), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
    mb.position.z = -0.13; mb.rotation.y = PI; H.add(mb);
    if (gantryBoxes) gantryBoxes.push({ x: hx, y: 5.85, z: hz, hw: 1.25, hh: 1.35 });
  });
};

const lightPost = (g, arm, hw, col, tOverride) => {
  /* Đặt trên vỉa hè bên phải r = hw + 1.45, ngang vạch dừng -(hw + 3.8) */
  const t0 = tOverride ?? -(hw + 3.8);
  const [x, z] = wp(arm, t0, hw + 1.45);
  cyl(g, 0.09, 0.11, 3.8, 0x2c3138, x, 1.9, z);
  const L = g3();
  L.position.set(x, 4.25, z);
  L.rotation.y = faceCam(x, z);
  g.add(L);
  box(L, 0.78, 2.1, 0.34, 0x15181d, 0, 0, 0);
  box(L, 0.84, 2.16, 0.06, 0xd8dee6, 0, 0, -0.15);

  const offCols = [0x381212, 0x382f10, 0x10361b];
  const onCols = [0xff3b30, 0xffb300, 0x2ecc71];
  const activeIdx = (col === 'r' || col === 'rg') ? 0 : (col === 'y' || col === 'o') ? 1 : (col === 'g' || col === 'gg') ? 2 : -1;

  [0.64, 0, -0.64].forEach((yy, i) => {
    const on = i === activeIdx;
    const c = on ? onCols[i] : offCols[i];
    box(L, 0.56, 0.07, 0.24, 0x111317, 0, yy + 0.25, 0.2);
    const bulb = sph(L, 0.23, c, 0, yy, 0.14, on ? bas(c) : M(c, 0.5));
    bulb.scale.z = 0.55;
    if (on) {
      const halo = new THREE.Mesh(new THREE.CircleGeometry(0.31, 20), bas(c, { transparent: true, opacity: 0.35, depthWrite: false }));
      halo.position.set(0, yy, 0.27);
      L.add(halo);
    }
  });

  /* Đèn phụ mũi tên xanh rẽ phải ('rg' hoặc 'gg') */
  if (col === 'rg' || col === 'gg') {
    box(L, 0.72, 0.72, 0.28, 0x15181d, 0.72, -0.64, 0);
    const atx = signalHeadTex('#2ecc71', '→');
    const am = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 0.64), new THREE.MeshBasicMaterial({ map: atx, transparent: true }));
    am.position.set(0.72, -0.64, 0.15);
    L.add(am);
  }
  return L;
};

/* ----- nhãn xe co giãn động không bao giờ cắt chữ ----- */
const _mctx = document.createElement('canvas').getContext('2d');
const makeTag = (text, bg) => {
  const fs = 42, H = 72;
  _mctx.font = `bold ${fs}px system-ui,sans-serif`;
  const tw = _mctx.measureText(text).width;
  const W = Math.max(108, Math.ceil(tw + 44));
  const t = cv(W, H, (q, w, h) => {
    q.fillStyle = bg;
    q.beginPath(); q.roundRect(3, 3, w - 6, h - 6, 22); q.fill();
    q.strokeStyle = 'rgba(255,255,255,0.7)'; q.lineWidth = 3; q.stroke();
    q.fillStyle = '#fff';
    q.font = `bold ${fs}px system-ui,sans-serif`;
    q.textAlign = 'center'; q.textBaseline = 'middle';
    q.fillText(text, w / 2, h / 2 + 2);
  });
  const ph = 1.02, pw = ph * W / H;
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(pw, ph),
    new THREE.MeshBasicMaterial({ map: t, transparent: true, depthTest: false })
  );
  m.renderOrder = 10;
  m.userData.pw = pw;
  m.userData.ph = ph;
  return m;
};
const badge = (g, text, bg) => { const m = makeTag(text, bg); g.add(m); return m; };

const mark2 = sym => {
  const t = cv(128, 128, q => {
    q.fillStyle = sym === 'x' ? '#d32f2f' : '#1b8f3a';
    q.beginPath(); q.arc(64, 64, 58, 0, PI * 2); q.fill();
    q.strokeStyle = '#fff'; q.lineWidth = 8; q.stroke();
    q.lineWidth = 15; q.lineCap = 'round'; q.beginPath();
    if (sym === 'x') { q.moveTo(40, 40); q.lineTo(88, 88); q.moveTo(88, 40); q.lineTo(40, 88); }
    else { q.moveTo(35, 66); q.lineTo(56, 87); q.lineTo(95, 42); }
    q.stroke();
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.75), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthTest: false }));
  m.renderOrder = 11; m.visible = false; return m;
};

const numTag = (n, sym) => {
  const t = cv(128, 128, q => {
    q.fillStyle = sym === 'x' ? '#d32f2f' : sym === 'v' ? '#1b8f3a' : '#1f242c';
    q.beginPath(); q.arc(64, 64, 58, 0, PI * 2); q.fill();
    q.strokeStyle = '#fff'; q.lineWidth = 7; q.stroke();
    q.fillStyle = '#fff'; q.font = 'bold 68px system-ui,sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle';
    q.fillText(String(n), 64, 68);
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.85, 1.85), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthTest: false }));
  m.renderOrder = 12; return m;
};

/* ----- mặt đường, vạch kẻ làn chuẩn QCVN 41 & bối cảnh Việt Nam ----- */
const rectArm = (g, arm, t0, r0, lt, lr, col, y = 0.05) => {
  const [x, z] = wp(arm, t0, r0);
  const ax = arm === 'W' || arm === 'E';
  return mark(g, x, z, ax ? lt : lr, ax ? lr : lt, col, y);
};
const boxArm = (g, arm, t0, r0, lt, lr, h, col) => {
  const [x, z] = wp(arm, t0, r0);
  const ax = arm === 'W' || arm === 'E';
  const w = ax ? lt : lr, d = ax ? lr : lt;
  const mat = col === AS ? asphaltMat(w, d) : (col === SWK ? sidewalkMat(w, d) : undefined);
  return box(g, w, h, d, col, x, h / 2, z, mat);
};

/* Mũi tên chỉ hướng trắng trên mặt đường cho mọi nhánh (hướng chạy = +Z cục bộ) */
const triXZ = (grp, cx, cz, dx, dz, hw = 0.58, hl = 1.1) => {
  const L = Math.hypot(dx, dz) || 1, fx = dx / L, fz = dz / L, px = -fz, pz = fx;
  const geo = new THREE.BufferGeometry();
  const v = new Float32Array([
    cx + fx * hl * 0.65, 0.056, cz + fz * hl * 0.65,
    cx - fx * hl * 0.35 + px * hw, 0.056, cz - fz * hl * 0.35 + pz * hw,
    cx - fx * hl * 0.35 - px * hw, 0.056, cz - fz * hl * 0.35 - pz * hw
  ]);
  geo.setAttribute('position', new THREE.BufferAttribute(v, 3));
  grp.add(new THREE.Mesh(geo, bas(0xffffff, { side: THREE.DoubleSide })));
};
const raArm = (g, arm, t0, r0, kind) => {
  const [x, z] = wp(arm, t0, r0);
  const h = HD[arm];
  const grp = g3();
  grp.position.set(x, 0, z);
  grp.rotation.y = Math.atan2(h[0], h[1]);
  g.add(grp);
  /* Trong hệ cục bộ: +Z là tiến tới trước, +X là bên TRÁI, -X là bên PHẢI */
  mark(grp, 0, -0.55, 0.28, 2.1, 0xffffff, 0.054);
  if (kind.includes('S')) triXZ(grp, 0, 0.9, 0, 1);
  if (kind.includes('L')) { mark(grp, 0.52, 0.35, 1.05, 0.26, 0xffffff, 0.054); triXZ(grp, 1.18, 0.35, 1, 0, 0.5, 0.95); }
  if (kind.includes('R')) { mark(grp, -0.52, 0.35, 1.05, 0.26, 0xffffff, 0.054); triXZ(grp, -1.18, 0.35, -1, 0, 0.5, 0.95); }
};
const ra = (g, x, z, kind) => raArm(g, 'S', -z, x, kind);

const roadTextArm = (g, arm, t0, r0, txt) => {
  const [x, z] = wp(arm, t0, r0);
  const h = HD[arm];
  const tx = cv(256, 96, (q, W, H) => {
    q.clearRect(0, 0, W, H);
    q.fillStyle = 'rgba(255,255,255,0.92)';
    q.font = 'bold 54px system-ui,sans-serif';
    q.textAlign = 'center'; q.textBaseline = 'middle';
    q.fillText(txt, W / 2, H / 2);
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 5.2), new THREE.MeshBasicMaterial({ map: tx, transparent: true, side: THREE.DoubleSide }));
  m.rotation.x = -PI / 2;
  /* Chữ đọc xuôi theo hướng nhìn người lái */
  m.rotation.z = Math.atan2(h[0], h[1]) + PI;
  m.position.set(x, 0.056, z);
  g.add(m);
};

const interiorOffsets = hw => {
  if (hw <= 4.6) return [];
  if (hw <= 7.6) return [hw / 2];
  if (hw <= 10.5) return [3, 6];
  return [3, 6, 9];
};

const ALL = ['SW', 'NW', 'NE', 'SE'];
const YEL = 0xf0c93d, SWK = 0xb9b7b0, AS = 0x454950;

function straightRoad(g, hw, arms, cl = 'dash', spec = {}, qn = 500) {
  ground(g);
  const alongZ = arms.includes('SW');
  const a = alongZ ? 'S' : 'E';
  const L = 130;

  /* Mặt đường liền mạch từ -65 đến +65 + lề/vỉa hè hai bên */
  boxArm(g, a, 0, 0, L, 2 * hw, 0.04, AS);
  rectArm(g, a, 0, hw - 0.16, L, 0.14, 0xffffff, 0.048);
  rectArm(g, a, 0, -(hw - 0.16), L, 0.14, 0xffffff, 0.048);
  boxArm(g, a, 0, hw + 1.3, L, 2.6, 0.14, SWK);
  boxArm(g, a, 0, -(hw + 1.3), L, 2.6, 0.14, SWK);

  /* Vạch tim đường (r = 0) */
  if (cl === 'median') {
    boxArm(g, a, 0, 0, L, 0.56, 0.24, 0xd2d6dc);
    boxArm(g, a, 0, 0, L - 0.4, 0.34, 0.32, 0x4fa043);
  } else if (cl === 'dbl') {
    rectArm(g, a, 0, 0.22, L, 0.13, YEL, 0.05);
    rectArm(g, a, 0, -0.22, L, 0.13, YEL, 0.05);
  } else if (cl === 'solid') {
    rectArm(g, a, 0, 0, L, 0.16, YEL, 0.05);
  } else if (cl === 'solidDash') {
    /* Bên phải (SW: r > 0) nét đứt được phép vượt; bên trái (NE: r < 0) nét liền cấm vượt */
    rectArm(g, a, 0, -0.22, L, 0.13, YEL, 0.05);
    for (let t = -62; t <= 62; t += 4.8) rectArm(g, a, t, 0.22, 2.4, 0.13, YEL, 0.05);
  } else if (cl === 'whiteDash') {
    for (let t = -62; t <= 62; t += 5.2) rectArm(g, a, t, 0, 2.6, 0.14, 0xffffff, 0.05);
  } else if (cl !== 'none') {
    for (let t = -62; t <= 62; t += 4.8) rectArm(g, a, t, 0, 2.3, 0.16, YEL, 0.05);
  }

  /* Vạch phân làn cùng chiều chuẩn số làn */
  const offs = interiorOffsets(hw);
  offs.forEach(r => {
    if (spec.busLane && Math.abs(r - 6) < 0.2) {
      rectArm(g, a, 0, r, L, 0.18, 0xffffff, 0.052);
      roadTextArm(g, a, -14, 7.5, 'XE BUÝT');
      roadTextArm(g, a, 16, 7.5, 'XE BUÝT');
    } else {
      for (let t = -62; t <= 62; t += 5.2) rectArm(g, a, t, r, 2.5, 0.12, 0xffffff, 0.05);
    }
    if (!spec.oneWay) {
      for (let t = -62; t <= 62; t += 5.2) rectArm(g, a, t, -r, 2.5, 0.12, 0xffffff, 0.05);
    }
  });

  /* CHỈ vẽ vạch đi bộ khi câu hỏi thực sự có vạch đi bộ (509, 559, 587) */
  if (spec.zebra) {
    const zt = spec.zebraT ?? -4.5;
    for (let r = -hw + 0.6; r <= hw - 0.5; r += 1.05) rectArm(g, a, zt, r, 2.4, 0.56, 0xffffff, 0.055);
    if (spec.zebraBox) {
      rectArm(g, a, zt - 1.5, hw / 2, 0.14, hw, YEL, 0.052);
      rectArm(g, a, zt + 1.5, -hw / 2, 0.14, hw, YEL, 0.052);
    }
  }

  /* CHỈ vẽ vạch dừng khi có đèn tín hiệu hoặc đường sắt (559, 592, 596) */
  if (spec.stopLine) {
    const stT = spec.stopT ?? -6.8;
    rectArm(g, a, stT, hw / 2, 0.45, hw, 0xffffff, 0.054);
  }

  /* Bối cảnh Việt Nam đa dạng từ themes.js (xoay PI/2 khi trục đường dọc Z để không chắn camera) */
  if (!spec.noDecor) {
    const bg = g3();
    if (alongZ) bg.rotation.y = PI / 2;
    g.add(bg);
    const hasRail = !!(spec.signs && (spec.signs.SW === 'railW' || spec.signs.SW === 'railGate'));
    applyBackdrop(bg, qn, { zFar: hw + 3.2, oneSide: !spec.cp, noRail: true, clearBands: hasRail ? [[-6, 9]] : [] });
  }
}

function junction(g, hw, arms = ALL, cl = 'dash', spec = {}, qn = 500) {
  ground(g);
  box(g, 2 * hw, 0.04, 2 * hw, AS, 0, 0.02, 0, asphaltMat(2 * hw, 2 * hw));
  const offs = interiorOffsets(hw);

  ALL.forEach(k => {
    const a = ARM[k];
    const on = arms.includes(k);
    if (on) {
      boxArm(g, a, -(hw + 32), 0, 64, 2 * hw, 0.04, AS);
      /* br: nhánh rẽ phụ bên phải của một nhánh đường (câu 523) -> hở vỉa hè và vạch mép tại miệng nhánh */
      const br = spec.branch && spec.branch.arm === k ? spec.branch : null;
      const doan = (t0, t1, ve) => { if (t1 - t0 > 0.3) ve((t0 + t1) / 2, t1 - t0); };
      const chia = (t0, t1, ve) => { if (br) { doan(t0, br.t - br.hw, ve); doan(br.t + br.hw, t1, ve); } else doan(t0, t1, ve); };
      /* ho: đoạn góc nhường cho nhánh rẽ phải riêng (câu 569), s = phía phải 1 / trái -1 */
      const ho = spec.hoMep && spec.hoMep[k], cuoi = (s, mac) => ho && ho.s === s ? -ho.den : mac;
      chia(-(hw + 64), cuoi(1, -hw), (t, l) => boxArm(g, a, t, hw + 1.3, l, 2.6, 0.14, SWK));
      if (spec.dualRight && k === 'NE') {
        /* Chừa khoảng nối thông suốt sang làn đường đôi nhánh phải thứ 2 (câu 502) */
        boxArm(g, a, -41.4, -(hw + 1.3), 52.8, 2.6, 0.14, SWK);
      } else {
        doan(-(hw + 64), cuoi(-1, -hw), (t, l) => boxArm(g, a, t, -(hw + 1.3), l, 2.6, 0.14, SWK));
      }
      chia(-(hw + 64), cuoi(1, -(hw + 4)), (t, l) => rectArm(g, a, t, hw - 0.16, l, 0.13, 0xffffff, 0.048));
      if (br) {
        /* mặt đường nhánh phụ giống hệt đường thường: nhựa, hai vỉa hè, vạch mép, tim vàng đứt */
        const dai = 34, vh = br.hw + 1.3;
        boxArm(g, a, br.t, hw + dai / 2, 2 * br.hw, dai, 0.04, AS);
        [-vh, vh].forEach(d => boxArm(g, a, br.t + d, hw + 2.6 + (dai - 2.6) / 2, 2.6, dai - 2.6, 0.14, SWK));
        [-(br.hw - 0.16), br.hw - 0.16].forEach(d => rectArm(g, a, br.t + d, hw + dai / 2, 0.13, dai, 0xffffff, 0.048));
        for (let r = hw + 2.2; r < hw + dai - 2; r += 4.8) rectArm(g, a, br.t, r + 1.2, 0.16, 2.3, YEL, 0.05);
      }
      if (!(spec.dualRight && k === 'NE')) {
        doan(-(hw + 64), cuoi(-1, -(hw + 4)), (t, l) => rectArm(g, a, t, -(hw - 0.16), l, 0.13, 0xffffff, 0.048));
      } else {
        rectArm(g, a, -41.4, -(hw - 0.16), 52.8, 0.13, 0xffffff, 0.048);
      }

      /* Vạch tim đường */
      if (hw >= 8.5) {
        /* Dải phân cách mảnh cho đại lộ 6 làn (486, 500, 503, 538, 553, 560-565) */
        boxArm(g, a, -(hw + 34), 0, 60, 0.48, 0.2, 0x56a346);
      } else if (cl === 'dbl') {
        rectArm(g, a, -(hw + 33.8), 0.22, 60, 0.13, YEL, 0.05);
        rectArm(g, a, -(hw + 33.8), -0.22, 60, 0.13, YEL, 0.05);
      } else {
        rectArm(g, a, -(hw + 7.3), 0, 7.0, 0.16, YEL, 0.05);
        for (let t = -64; t < -(hw + 11.2); t += 4.8) rectArm(g, a, t + 1.2, 0, 2.3, 0.16, YEL, 0.05);
      }

      /* Vạch phân làn cùng chiều chuẩn xác (hw <= 4.6 KHÔNG vẽ vạch trắng giữa làn) */
      offs.forEach(r => {
        if (spec.solidApproach && k === 'SW') {
          rectArm(g, a, -(hw + 8.3), r, 9.0, 0.15, 0xffffff, 0.052);
          for (let t = -64; t < -(hw + 13.5); t += 5.0) rectArm(g, a, t + 1.2, r, 2.4, 0.12, 0xffffff, 0.05);
        } else {
          for (let t = -64; t < -(hw + 4.4); t += 5.0) rectArm(g, a, t + 1.2, r, 2.4, 0.12, 0xffffff, 0.05);
        }
        for (let t = -64; t < -(hw + 4.4); t += 5.0) rectArm(g, a, t + 1.2, -r, 2.4, 0.12, 0xffffff, 0.05);
      });

      /* Mũi tên chỉ hướng trên mặt đường cho nút giao 3 làn mỗi chiều (7.6 < hw <= 10.5) */
      if (hw > 7.6 && hw <= 10.5) {
        const arw = (spec.armArrows && spec.armArrows[k]) || ['L', 'S', 'R'];
        raArm(g, a, -(hw + 7.2), 1.5, arw[0]);
        raArm(g, a, -(hw + 7.2), 4.5, arw[1]);
        raArm(g, a, -(hw + 7.2), 7.5, arw[2]);
      }

      /* Vạch dừng tại t = -(hw + 3.8) (dày 0.45m, chỉ bên chiều xe vào) */
      if (!spec.noStopLine) {
        rectArm(g, a, -(hw + 3.8), hw / 2, 0.45, hw, 0xffffff, 0.053);
      }

      /* Vạch đi bộ tại t = -(hw + 1.8) (rộng 2.4m: từ -(hw + 3.0) đến -(hw + 0.6)) */
      if (!spec.noZebra) {
        for (let r = -hw + 0.6; r <= hw - 0.5; r += 1.05) rectArm(g, a, -(hw + 1.8), r, 2.4, 0.56, 0xffffff, 0.055);
      }
    } else {
      boxArm(g, a, -(hw + 1.3), 0, 2.6, 2 * hw + 5.2, 0.14, SWK);
    }
  });

  [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([sx, sz]) => {
    if (spec.dualRight && sx === 1 && sz === -1) return;
    box(g, 2.6, 0.14, 2.6, SWK, sx * (hw + 1.3), 0.07, sz * (hw + 1.3), sidewalkMat(2.6, 2.6));
  });

  junctionDecor(g, hw, qn, arms, !!spec.dualRight);
}

/* ----- vòng xuyến nhiều nhánh ----- */
const RR = 8, RO = 11, RI = 5;
function ringJ(g, angs, qn = 500) {
  ground(g);
  const hw = 3.8;
  angs.forEach(a => {
    const d = [Math.cos(a * PI / 180), Math.sin(a * PI / 180)];
    const m = box(g, 60, 0.04, 2 * hw, AS, d[0] * (RO + 28), 0.02, d[1] * (RO + 28), asphaltMat(60, 2 * hw));
    m.rotation.y = -a * PI / 180;
    [1, -1].forEach(s => {
      const sd = box(g, 60, 0.14, 2.6, SWK, d[0] * (RO + 28) - d[1] * s * (hw + 1.3), 0.07, d[1] * (RO + 28) + d[0] * s * (hw + 1.3), sidewalkMat(60, 2.6));
      sd.rotation.y = -a * PI / 180;
    });
    for (let i = 0; i < 6; i++) {
      const r = RO + 9 + i * 4.8;
      const dm = box(g, 2.2, 0.05, 0.16, YEL, d[0] * r, 0.05, d[1] * r);
      dm.rotation.y = -a * PI / 180;
    }
    const sl = box(g, 0.45, 0.052, hw, 0xffffff, d[0] * (RO + 5.2) + d[1] * (hw / 2), 0.052, d[1] * (RO + 5.2) - d[0] * (hw / 2));
    sl.rotation.y = -a * PI / 180;
    for (let r = -hw + 0.6; r <= hw - 0.5; r += 1.05) {
      const zb = box(g, 2.4, 0.055, 0.56, 0xffffff, d[0] * (RO + 3.0) - d[1] * r, 0.055, d[1] * (RO + 3.0) + d[0] * r);
      zb.rotation.y = -a * PI / 180;
    }
  });
  const disk = new THREE.Mesh(new THREE.CylinderGeometry(RO, RO, 0.04, 56), asphaltMat(RO * 2, RO * 2));
  disk.position.y = 0.04; disk.receiveShadow = true; g.add(disk);
  const isl = new THREE.Mesh(new THREE.CylinderGeometry(RI, RI, 0.28, 40), grassMat(0xffffff, 2));
  isl.position.y = 0.16; isl.receiveShadow = true; g.add(isl);
  /* Landscaped roundabout planter bed with sculpted ornamental shrubs */
  const bushGeo = new THREE.IcosahedronGeometry(1.15, 1);
  const bush = new THREE.Mesh(bushGeo, foliageMat(0x2f8537));
  bush.position.set(0, 0.85, 0); bush.scale.set(1.5, 0.72, 1.5); bush.castShadow = true; g.add(bush);
  const cur = new THREE.Mesh(new THREE.RingGeometry(RI, RI + 0.35, 40), sidewalkMat(4, 4));
  cur.rotation.x = -PI / 2; cur.position.y = 0.305; g.add(cur);
  const rim = new THREE.Mesh(new THREE.RingGeometry(RO, RO + 2.6, 56), sidewalkMat(22, 22));
  rim.rotation.x = -PI / 2; rim.position.y = 0.05; g.add(rim);
  junctionDecor(g, RO + 6, qn, ALL);
}

const ringPath = (a0, a1, lane = 1.9, fLen = 2.2, rOff = 0) => {
  const P = [];
  const rad = RR + rOff;
  const dv = a => [Math.cos(a * PI / 180), Math.sin(a * PI / 180)];
  const rtOf = h => [-h[1], h[0]];
  const d0 = dv(a0), h0 = [-d0[0], -d0[1]], r0 = rtOf(h0);
  const pt = (d, r, t) => [d[0] * t + r[0] * lane, d[1] * t + r[1] * lane];
  P.push(pt(d0, r0, RO + 6.0 + fLen));
  P.push(pt(d0, r0, RO + 2.8));
  let e = a1; while (e >= a0 - 6) e -= 360;
  const sa = a0 - 12;
  for (let a = sa; a >= e + 12; a -= 12) { const d = dv(a); P.push([d[0] * rad, d[1] * rad]); }
  const d1 = dv(a1), r1 = rtOf(d1);
  P.push(pt(d1, r1, RO + 3));
  P.push(pt(d1, r1, 28));
  P.ring = true;
  return P;
};

/* ----- mũi tên đỏ chỉ quỹ đạo: xuất phát từ ĐẦU XE, mượt không xuyên xe đỗ ----- */
let RPN = 0;
const RPC = [0xe02020, 0xff5722, 0xc62828, 0xe91e63];
const trimStart = (pts, dist) => {
  if (!pts || pts.length < 2 || dist <= 0) return pts.slice();
  let rem = dist;
  for (let i = 0; i < pts.length - 1; i++) {
    const dx = pts[i + 1][0] - pts[i][0], dz = pts[i + 1][1] - pts[i][1];
    const segL = Math.hypot(dx, dz);
    if (segL > rem + 0.05) {
      const k = rem / segL;
      return [[pts[i][0] + dx * k, pts[i][1] + dz * k], ...pts.slice(i + 1)];
    }
    rem -= segL;
  }
  return pts.slice(-2);
};
const clipEnd = (pts, maxR, maxLen = 34) => {
  const out = [pts[0]];
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    const segL = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (segL < 1e-4) continue;
    const rb = Math.hypot(b[0], b[1]);
    if ((rb > maxR && acc > 5) || acc + segL > maxLen) {
      const k = clamp((maxLen - acc) / segL, 0.25, 1);
      const cand = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
      if (rb > maxR && acc > 5) {
        const ra0 = Math.hypot(a[0], a[1]);
        const kr = rb > ra0 ? clamp((maxR - ra0) / (rb - ra0), 0.15, 1) : 1;
        out.push([a[0] + (b[0] - a[0]) * Math.min(k, kr), a[1] + (b[1] - a[1]) * Math.min(k, kr)]);
      } else {
        out.push(cand);
      }
      break;
    }
    out.push(b);
    acc += segL;
  }
  return out.length >= 2 ? out : pts.slice(0, 2);
};

const redPath = (g, pts0, trim = 0, maxR = 19, latOff = 0) => {
  const col = RPC[RPN % RPC.length];
  const yy = 0.09 + 0.012 * (RPN % 5);
  RPN++;
  const P0 = clipEnd(trimStart(pts0, trim), pts0.ring ? Math.min(maxR, RO + 5.5) : maxR, pts0.ring ? 120 : 34);
  const P = latOff === 0 ? P0 : P0.map((p, i) => {
    const a = P0[Math.max(0, i - 1)], b = P0[Math.min(P0.length - 1, i + 1)];
    let dx = b[0] - a[0], dz = b[1] - a[1];
    const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
    const fade = Math.min(1, i / 3);
    return [p[0] - dz * latOff * fade, p[1] + dx * latOff * fade];
  });
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[i], b = P[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 0.02) continue;
    const m = box(g, L + 0.06, 0.035, 0.22, col, (a[0] + b[0]) / 2, yy, (a[1] + b[1]) / 2, bas(col));
    m.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0]);
  }
  const a = P[P.length - 2], b = P[P.length - 1];
  const c = new THREE.Mesh(new THREE.ConeGeometry(0.52, 1.25, 12), bas(col));
  c.position.set(b[0], yy + 0.08, b[1]);
  c.rotation.x = PI / 2; c.rotation.order = 'YXZ';
  c.rotation.y = Math.atan2(b[0] - a[0], b[1] - a[1]);
  g.add(c);
  return b;
};

const pathTR = (mv, r0, xr, hw, st) => {
  const e = hw + 0.8;
  const startT = Math.max(st, -e);
  const a = st < -e - 0.3 ? [[st, r0], [-e, r0]] : [[st, r0]];
  if (mv === 'S') return [...a, [e, r0], [32, r0]];
  if (mv === 'R') return [...a, ...bez([startT, r0], [-xr * 0.95, r0 * 0.95], [-xr, e]), [-xr, 32]];
  if (mv === 'U') return [...a, ...bez([startT, r0], [Math.min(hw - 0.5, 3.6), r0 * 0.6], [-e, -r0], 16), [-32, -r0]];
  return [...a, ...bez([startT, r0], [xr * 0.55, r0 * 0.75], [xr, -e], 14), [xr, -32]];
};

/* Giá long môn biển phân làn R.412 (câu 543, 548) đặt phía trước đoàn xe */
const laneGantry = (g, hw, kinds, gantryBoxes) => {
  const tG = 6.0;
  const [px1, pz1] = wp('S', tG, hw + 1.15);
  const [px0, pz0] = wp('S', tG, 0);
  const [cx, cz] = wp('S', tG, (hw + 1.15) / 2);
  [
    [px1, pz1, 0.16],
    [px0, pz0, 0.12]
  ].forEach(([px, pz, rad]) => {
    cyl(g, rad, rad * 1.1, 7.2, 0x2b3036, px, 3.6, pz);
    for (let i = 1; i <= 5; i++) cyl(g, rad + 0.008, rad + 0.008, 0.28, 0xeef2f6, px, i * 1.15, pz);
  });
  box(g, hw + 1.4, 0.26, 0.28, 0x2b3036, cx, 7.05, cz);
  if (gantryBoxes) gantryBoxes.push({ x: cx, y: 7.0, z: cz, hw: hw * 0.55, hh: 0.45 });

  kinds.forEach((kd, i) => {
    const r = 1.5 + i * 3;
    const [x, z] = wp('S', tG, r);
    const L = g3();
    L.position.set(x, 5.75, z);
    L.rotation.y = faceCam(x, z);
    g.add(L);
    const tx = cv(160, 160, q => {
      q.fillStyle = '#1560b8'; q.fillRect(0, 0, 160, 160);
      q.strokeStyle = '#fff'; q.lineWidth = 7; q.strokeRect(5, 5, 150, 150);
      if (kd === 'carMoto') {
        icoFrontCar(q, 80, 52, '#fff', 0.82);
        q.strokeStyle = 'rgba(255,255,255,0.6)'; q.lineWidth = 3; q.beginPath(); q.moveTo(20, 84); q.lineTo(140, 84); q.stroke();
        q.save(); q.translate(16, 42); q.scale(0.5, 0.5); icoMoto(q, '#fff'); q.restore();
      } else if (kd === 'car') {
        icoFrontCar(q, 80, 74, '#fff', 1.15);
        arrow(q, 80, 144, 80, 108, '#fff', 11);
      } else {
        q.save(); q.translate(14, -4); q.scale(0.52, 0.52); icoMoto(q, '#fff'); q.restore();
        arrow(q, 80, 146, 80, 108, '#fff', 11);
      }
    });
    const mf = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.3), new THREE.MeshBasicMaterial({ map: tx, side: THREE.DoubleSide }));
    L.add(mf);
    if (gantryBoxes) gantryBoxes.push({ x, y: 5.75, z, hw: 1.4, hh: 1.45 });
  });
};

const railway = (g, z0, width = 4.2, len = 66) => {
  box(g, len, 0.1, width, 0x6e665e, 0, 0.05, z0);
  for (let x = -len / 2; x < len / 2; x += 1.05) box(g, 0.34, 0.13, width - 0.5, 0x423328, x, 0.09, z0);
  [-0.85, 0.85].forEach(s => box(g, len, 0.17, 0.12, 0x9aa2aa, 0, 0.18, z0 + s));
};

const crossbuck = (g, x, z, rot = 0) => {
  const p = g3(); p.position.set(x, 0, z); p.rotation.y = rot; g.add(p);
  addStripedPole(p, 3.4, 0.065);
  [PI / 4, -PI / 4].forEach(a => {
    const b = box(p, 1.65, 0.22, 0.06, 0xf6f6f6, 0, 3.55, 0.05); b.rotation.z = a;
    [-0.58, 0.58].forEach(dx => {
      const tip = box(p, 0.32, 0.23, 0.065, 0xd32020, Math.cos(a) * dx, 3.55 + Math.sin(a) * dx, 0.05);
      tip.rotation.z = a;
    });
  });
  box(p, 0.9, 0.42, 0.22, 0x181b20, 0, 2.75, 0.06);
  const lamps = [-0.24, 0.24].map(dx => sph(p, 0.15, 0xff2a1a, dx, 2.75, 0.18, bas(0xff2a1a)));
  p.userData.lamps = lamps;
  return p;
};

/* Cần chắn đường sắt có khớp xoay động (dùng cho câu 596) */
const pivotedBarrier = (g, xPivot, z, side = 1, len = 4.6) => {
  /* side = 1: trụ bên phải (+x), vươn sang -x; side = -1: trụ bên trái (-x), vươn sang +x */
  box(g, 0.38, 1.15, 0.38, 0x30343a, xPivot, 0.58, z);
  cyl(g, 0.16, 0.16, 0.26, 0xd32020, xPivot, 1.06, z, PI / 2, 0);
  const pv = g3();
  pv.position.set(xPivot, 1.06, z);
  pv.userData.side = side;
  g.add(pv);
  const segs = 8, sl = len / segs;
  for (let i = 0; i < segs; i++) {
    const cx = -side * (sl * (i + 0.5));
    box(pv, sl + 0.01, 0.18, 0.1, i % 2 ? 0xf8f8f8 : 0xd32020, cx, 0, 0);
  }
  /* Đối trọng */
  box(pv, 0.65, 0.26, 0.22, 0x22252a, side * 0.42, 0, 0);
  return pv;
};

/* Khoang lái góc nhìn thứ nhất */
const cockpit = (g, cam) => {
  const [cx, cy, cz] = cam;
  const P = (dx, dy, d) => [cx + dx, cy + dy, cz - d];
  const bm = c => new THREE.MeshBasicMaterial({ color: c });
  const add = (geo, c, [x, y, z], rot) => {
    const m = new THREE.Mesh(geo, bm(c));
    m.position.set(x, y, z); if (rot) m.rotation.set(...rot);
    m.renderOrder = 20; g.add(m); return m;
  };
  add(new THREE.BoxGeometry(4.6, 0.55, 0.9), 0x1d1f23, P(0.3, -1.2, 1.2));
  add(new THREE.BoxGeometry(4.6, 0.05, 0.9), 0x3a3d42, P(0.3, -0.92, 1.2));
  add(new THREE.TorusGeometry(0.42, 0.05, 10, 28), 0x0f1012, P(-0.85, -0.95, 1.0), [-0.55, 0, 0]);
  add(new THREE.BoxGeometry(0.5, 0.18, 0.1), 0x2a2c30, P(-0.85, -0.98, 1.05));
  add(new THREE.BoxGeometry(0.7, 0.1, 0.1), 0x3a3d42, P(0.5, -0.82, 1.15));
  add(new THREE.BoxGeometry(4.6, 0.3, 0.9), 0x2a2c30, P(0.3, 1.27, 1.2));
  add(new THREE.BoxGeometry(0.13, 2.4, 0.3), 0x24262a, P(-2.2, 0.2, 1.2), [0, 0, 0.1]);
  add(new THREE.BoxGeometry(0.13, 2.4, 0.3), 0x24262a, P(2.7, 0.2, 1.2), [0, 0, -0.1]);
  add(new THREE.BoxGeometry(0.5, 0.15, 0.06), 0x1a1b1e, P(0.2, 0.88, 1.1));
  add(new THREE.BoxGeometry(0.44, 0.1, 0.05), 0x8fa4b8, P(0.2, 0.88, 1.08));
  const t = cv(256, 64, q => {
    q.fillStyle = '#1b5fb8'; q.beginPath(); q.roundRect(2, 2, 252, 60, 16); q.fill();
    q.fillStyle = '#fff'; q.font = 'bold 34px system-ui,sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle';
    q.fillText('Xe của bạn', 128, 34);
  });
  const tg = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.15), new THREE.MeshBasicMaterial({ map: t, transparent: true }));
  const q = P(1.0, -0.9, 1.0); tg.position.set(...q); tg.rotation.x = -0.4; tg.renderOrder = 22; g.add(tg);
};

/* ----- dựng cảnh chính ----- */
const scen = (spec, qNum) => rootG => {
  const qn = qNum || window.__QNUM || 500;
  const k = kit(rootG);
  const g = spec.tiltX ? (() => { const wg = g3(); wg.rotation.x = spec.tiltX; wg.position.y = spec.tiltY || 1.8; rootG.add(wg); return wg; })() : rootG;
  const hw = spec.hw || 3.8;
  const arms = spec.arms || ALL;
  const isStraight = !spec.ringA && arms.length === 2 && ((arms.includes('SW') && arms.includes('NE')) || (arms.includes('SE') && arms.includes('NW')));
  const defCpCam = isStraight ? [4.8, 11.2, 23.0, 0.6, 0.8, -2.5] : [5.2, 13.8, 24.5, 0.4, 0.8, -1.5];
  const cam = spec.cam || (spec.cp ? defCpCam : [25, 24, 25, 0, 0, 0]);
  const zf = spec.zf || (spec.cp ? 0.86 : 0.82);
  const tx0 = cam[3] || 0, ty0 = cam[4] || 0, tz0 = cam[5] || 0;
  CAMP = [tx0 + (cam[0] - tx0) * zf, ty0 + (cam[1] - ty0) * zf, tz0 + (cam[2] - tz0) * zf];
  RPN = 0;

  /* Bắt camera thực khi người học xoay OrbitControls */
  let liveCam = null;
  const camProbe = new THREE.Mesh(new THREE.PlaneGeometry(0.001, 0.001), bas(0x000000, { transparent: true, opacity: 0, depthWrite: false }));
  camProbe.frustumCulled = false;
  camProbe.onBeforeRender = (_r, _s, c) => { liveCam = c; };
  rootG.add(camProbe);

  if (spec.ringA) ringJ(g, spec.ringA, qn);
  else if (isStraight) straightRoad(g, hw, arms, spec.cl, spec, qn);
  else junction(g, hw, arms, spec.cl, spec, qn);

  /* Đèn tín hiệu, giá long môn & biển báo (lưu hộp bao chống đè nhãn) */
  const gantryBoxes = [];
  const sg = spec.signs || {};
  Object.keys(sg).forEach(a => {
    const v = sg[a];
    const ty = Array.isArray(v) ? v[0] : v;
    const pl = Array.isArray(v) ? v[1] : null;
    const defT = isStraight ? (spec.signT ?? (spec.cp ? -5.0 : -10.5)) : (spec.signT ?? -(hw + 3.9));
    mkSign(g, ty, ARM[a], hw, pl, defT, gantryBoxes);
  });
  /* biển cho xe ĐI VÀO nhánh (đặt sát góc phải đầu nhánh ra khỏi ngã tư, đúng vị trí ảnh đề) */
  Object.keys(spec.signsOut || {}).forEach(a => {
    const v = spec.signsOut[a];
    mkSign(g, Array.isArray(v) ? v[0] : v, ARM[a], hw, Array.isArray(v) ? v[1] : null, -(hw + 2.4), gantryBoxes, -1);
  });
  (spec.rsigns || []).forEach(s => {
    const d = [Math.cos(s.a * PI / 180), Math.sin(s.a * PI / 180)], h = [-d[0], -d[1]], rt = [-h[1], h[0]];
    mkSignAt(g, s.type, d[0] * (RO + 5.8) + rt[0] * 5.2, d[1] * (RO + 5.8) + rt[1] * 5.2, faceCam(d[0] * (RO + 5.8), d[1] * (RO + 5.8)));
  });

  (spec.lights || []).forEach(l => {
    if (l.gantry) gantry(g, ARM[l.arm], hw, l.cols, l.glyphs, gantryBoxes);
    else lightPost(g, ARM[l.arm], hw, l.c, isStraight ? (spec.stopT ?? -6.8) : undefined);
  });

  if (spec.officer) {
    const o = officer(); o.scale.setScalar(1.5); o.rotation.y = spec.officer.rot || 0;
    const ps = spec.officer.pose, uL = o.userData.armL, uR = o.userData.armR;
    if (ps === 'side') { uL.rotation.z = PI / 2; uR.rotation.z = -PI / 2; }
    if (ps === 'up') { uR.rotation.z = PI; cyl(uR, 0.035, 0.035, 0.62, 0xffffff, 0, -0.98, 0); cyl(uR, 0.037, 0.037, 0.2, 0xd32020, 0, -1.2, 0); }
    box(g, 1.6, 0.25, 1.6, 0xd8dce2, 0, 0.125, 0);
    o.position.set(0, 0.25, 0); g.add(o);
  }
  const extraUpd = spec.extra ? spec.extra(g) : null;
  if (spec.lanesG) laneGantry(g, hw, spec.lanesG, gantryBoxes);

  /* Phương tiện & quỹ đạo dừng chuẩn xác trước vạch dừng >= 0.6m */
  const maxArrowR = Math.max(19, hw + 11.5);
  const mkVeh = v => {
    const o = VF[v.type](); g.add(o);
    if (v.beam) beam(o, 15, 2.5, 0xfff7c0, 0.36, 0.82);
    const arm = v.arm ? ARM[v.arm] : 'S';
    const fL = frontLen(v.type);
    const st = v.st ?? -(hw + 4.6 + fL);
    const r0 = v.r0 ?? (hw <= 4.6 ? hw / 2 : 1.9);
    let pts;
    if (v.pts) pts = v.pts();
    else if (v.ring != null) pts = ringPath(v.ring[0], v.ring[1], v.lane ?? 1.9, fL, v.rOff || 0);
    else if (v.tr) pts = v.tr.map(([t, r]) => wp(arm, t, r));
    else if (v.park) {
      const [t, r, fl] = v.park;
      const p = wp(arm, t, r), h = HD[arm], s = fl ? -1 : 1;
      pts = [p, [p[0] + h[0] * 0.02 * s, p[1] + h[1] * 0.02 * s]];
    } else {
      const mv = v.mv || (v.to === v.arm ? 'U' : DEST[v.arm][v.to]);
      pts = pathTR(mv, r0, v.xr ?? r0, hw, st).map(([t, r]) => wp(arm, t, r));
    }
    return { o, v, pts, fL, rL: rearLen(v.type) };
  };

  const objs = (spec.veh || []).map(v => {
    const ob = mkVeh(v);
    const ord = spec.order ? (v.rank + 1) + '. ' : '';
    if (!v.noBadge) ob.bd = badge(g, ord + (v.name || NAME[v.type]), v.m === 'x' ? '#c62828' : '#1b5fb8');
    ob.mk = v.m ? mark2(v.m) : null;
    if (ob.mk) g.add(ob.mk);
    if (!spec.noArrow && !v.park && !v.noArrow) {
      redPath(g, ob.pts, ob.fL * 0.85, maxArrowR, v.latOff || 0);
    }
    if (v.tow) {
      ob.tw = VF[v.tow](); g.add(ob.tw);
      ob.twFL = frontLen(v.tow);
      ob.rope = box(g, 1, 0.09, 0.09, 0xd32020, 0, 0.65, 0);
    }
    return ob;
  });

  /* Các hướng đi đánh số */
  const tags = [];
  if (spec.ego) {
    const e = spec.ego;
    const fL = frontLen(e.type);
    const r0 = e.r0 ?? (hw <= 4.6 ? hw / 2 : 1.9);
    const st = e.st ?? -(hw + 4.6 + fL);
    const arm = e.arm ? ARM[e.arm] : 'S';
    const eo = e.hide ? null : VF[e.type]();
    if (eo) g.add(eo);

    const optPts = spec.opts.map(o => {
      if (o.tr) return o.tr.map(([t, r]) => wp(arm, t, r));
      if (o.ring != null) return ringPath(e.ring, o.ring, 1.9, fL, o.rOff || 0);
      if (o.far) {
        const ee = hw + 1.0, T = ee + 9.0;
        const tr = [[st, r0], [-ee, r0], [ee + 4, r0], ...bez([ee + 4, r0], [T, r0], [T, o.far === 'R' ? r0 + 7 : -7], 12), [T, o.far === 'R' ? r0 + 25 : -25]];
        return tr.map(([t, r]) => wp(arm, t, r));
      }
      const mv = o.mv || (o.to === e.arm ? 'U' : DEST[e.arm][o.to]);
      return pathTR(mv, r0, o.xr ?? r0, hw, st).map(([t, r]) => wp(arm, t, r));
    });

    const trimEgo = e.hide ? 0 : fL * 0.85;
    if (!spec.noEgoArrow) {
      spec.opts.forEach((o, i) => {
        const b = redPath(g, optPts[i], trimEgo, spec.optR ?? Math.max(15.5, hw + 11.7), o.latOff || 0);
        if (o.n == null) return;
        const isOk = spec.ok.includes(o.n);
        const tg = numTag(o.n, '');
        let tp = b;
        if (spec.tagAt != null) { const P = optPts[i]; let L = 0; for (let j = 1; j < P.length; j++) L += Math.hypot(P[j][0] - P[j - 1][0], P[j][1] - P[j - 1][1]); let need = L * spec.tagAt; for (let j = 1; j < P.length; j++) { const d = Math.hypot(P[j][0] - P[j - 1][0], P[j][1] - P[j - 1][1]); if (need <= d) { const u = need / (d || 1); tp = [P[j - 1][0] + (P[j][0] - P[j - 1][0]) * u, P[j - 1][1] + (P[j][1] - P[j - 1][1]) * u]; break; } need -= d; } }
        tg.position.set(tp[0], 1.55, tp[1]); tg.lookAt(...CAMP); g.add(tg);
        const good = numTag(o.n, 'v'), bad = numTag(o.n, 'x');
        [good, bad].forEach(m => { m.position.copy(tg.position); m.lookAt(...CAMP); m.visible = false; g.add(m); });
        tags.push({ tg, ok: isOk, n: o.n, good, bad });
      });
    }

    if (eo) {
      const firstIdx = spec.ok.length ? spec.opts.findIndex(o => o.n === spec.ok[0]) : -1;
      const eRank = spec.egoRank ?? e.rank ?? 0;
      const eStill = !!(spec.egoStill || e.still || (spec.opts.length > 1 && firstIdx < 0));
      const eOrd = spec.order ? (eRank + 1) + '. ' : '';
      const egoOb = {
        o: eo,
        pts: firstIdx >= 0 ? optPts[firstIdx] : optPts[0],
        v: {
          type: e.type,
          rank: eRank,
          sp: spec.egoSp || e.sp,
          blinkL: !!(e.blinkL || spec.egoBlinkL),
          blinkR: !!(e.blinkR || spec.egoBlinkR),
          still: eStill
        },
        fL, rL: rearLen(e.type),
        still: eStill,
        bd: badge(g, eOrd + (e.name || NAME[e.type]), '#0284c7')
      };
      objs.push(egoOb);
    }
  }

  /* Lập lịch chuyển động */
  const T0 = 3.0, GAP = spec.gap || 2.5;
  let dur = 7;
  objs.forEach(ob => {
    const v = ob.v, pts = ob.pts;
    ob.go = (v.still || ob.still || v.park) ? 9999 : T0 + (v.rank || 0) * GAP + (v.delay || 0);
    if (v.tow) ob.go = 0.5;
    const key = [[0, pts[0][0], pts[0][1]]];
    const d0 = [pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]], dl = Math.hypot(d0[0], d0[1]) || 1;
    ob.d0 = [d0[0] / dl, d0[1] / dl];
    if (ob.go < 9000) {
      const gw = Math.max(ob.go, 0.25);
      key.push([gw, pts[0][0] + ob.d0[0] * 0.02, pts[0][1] + ob.d0[1] * 0.02]);
      let t = gw;
      const sp = v.sp || 6.2;
      for (let j = 1; j < pts.length; j++) {
        t += Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]) / sp;
        key.push([t, pts[j][0], pts[j][1]]);
      }
      dur = Math.max(dur, t + 1.2);
    }
    if (key.length < 2) key.push([99, pts[0][0] + ob.d0[0] * 0.02, pts[0][1] + ob.d0[1] * 0.02]);
    ob.k = key;
    const lastPt = pts[pts.length - 1];
    ob.exitsFar = ob.go < 9000 && Math.hypot(lastPt[0], lastPt[1]) >= 26.5;
    if (ob.tw) {
      const L = ob.rL + ob.twFL + 2.2;
      const bk = [pts[0][0] - ob.d0[0] * L, pts[0][1] - ob.d0[1] * L];
      const sp = v.sp || 3.5;
      const dt = L / sp;
      ob.k2 = [[0, bk[0], bk[1]], [ob.go, bk[0] + ob.d0[0] * 0.02, bk[1] + ob.d0[1] * 0.02], ...key.slice(1).map(q => [q[0] + dt, q[1], q[2]])];
    }
  });
  dur = Math.min(dur, 24);

  k.T(spec.title, 0, 14, 0, 'info', 12, 0.15, 99);
  k.T(spec.fin, 0, 12, 1, 'ok', 12, Math.max(3.8, dur - 5), 99);

  const _cPos = new THREE.Vector3(), _cTgt = new THREE.Vector3(), _cFwd = new THREE.Vector3(), _cRt = new THREE.Vector3(), _cUp = new THREE.Vector3(), _tmp = new THREE.Vector3();

  return {
    cam,
    zf,
    dur,
    night: !!spec.night,
    update(t) {
      /* Tính hệ trục mặt phẳng màn hình từ camera thực (hoặc camera mặc định) */
      if (liveCam) {
        _cPos.copy(liveCam.position);
        liveCam.getWorldDirection(_cFwd);
      } else {
        _cPos.set(CAMP[0], CAMP[1], CAMP[2]);
        _cTgt.set(tx0, ty0, tz0);
        _cFwd.subVectors(_cTgt, _cPos).normalize();
      }
      _cRt.crossVectors(_cFwd, new THREE.Vector3(0, 1, 0));
      if (_cRt.lengthSq() < 1e-5) _cRt.set(1, 0, 0); else _cRt.normalize();
      _cUp.crossVectors(_cRt, _cFwd).normalize();
      const refDist = Math.max(8, _cPos.length());

      const bItems = [];
      objs.forEach((ob, idx) => {
        const o = ob.o;
        o.visible = true;
        if (ob.bd) ob.bd.visible = true;
        if (ob.rope) ob.rope.visible = true;
        o.userData.hd = undefined;
        follow(o, ob.k, t, 0, false);
        const lastPt = ob.pts[ob.pts.length - 1];
        if (ob.exitsFar && t > ob.go + 1.8 && Math.hypot(o.position.x, o.position.z) > 26.2 &&
            Math.hypot(o.position.x - lastPt[0], o.position.z - lastPt[1]) < 3.5) {
          o.visible = false;
          if (ob.bd) ob.bd.visible = false;
          if (ob.mk) ob.mk.visible = false;
          if (ob.tw) ob.tw.visible = false;
          if (ob.rope) ob.rope.visible = false;
          return;
        }
        if (ob.v.rev) o.rotation.y += PI;
        if (ob.v.type && ob.v.type.startsWith('ped') && o.userData.legL) K.walk(o, t, 7);
        if (o.userData.lights) flash(o, t);
        if (ob.v.blinkL && o.userData.bl) blink(o.userData.bl, t, true);
        if (ob.v.blinkR && o.userData.br) blink(o.userData.br, t, true);

        if (ob.tw) {
          const w = ob.tw;
          w.visible = true;
          w.userData.hd = undefined;
          follow(w, ob.k2, t, 0, false);
          /* Thanh kéo nối đúng từ đuôi xe kéo tới mũi xe được kéo */
          const ax = o.position.x - Math.sin(o.rotation.y) * (ob.rL - 0.15);
          const az = o.position.z - Math.cos(o.rotation.y) * (ob.rL - 0.15);
          const bx = w.position.x + Math.sin(w.rotation.y) * (ob.twFL - 0.15);
          const bz = w.position.z + Math.cos(w.rotation.y) * (ob.twFL - 0.15);
          const L = Math.hypot(ax - bx, az - bz);
          ob.rope.scale.x = Math.max(L, 0.1);
          ob.rope.position.set((ax + bx) / 2, 0.62, (az + bz) / 2);
          ob.rope.rotation.y = -Math.atan2(az - bz, ax - bx);
        }

        if (ob.bd) {
          /* Đặt nhãn thấp gọn và lùi về phía đuôi xe (-heading) để không che biển báo hay giá long môn */
          const hx = Math.sin(o.rotation.y), hz = Math.cos(o.rotation.y);
          const backShift = gantryBoxes.length ? 1.55 : 0.95;
          const bx = o.position.x - hx * backShift;
          const bz = o.position.z - hz * backShift;
          const by = gantryBoxes.length ? 3.15 : 3.45;
          ob.bd.position.set(bx, by, bz);

          const sc = spec.cp ? 0.92 : 1;
          ob.bd.scale.setScalar(sc);

          _tmp.copy(ob.bd.position);
          const u = _tmp.dot(_cRt), v = _tmp.dot(_cUp);
          const persp = clamp(refDist / Math.max(8, _tmp.distanceTo(_cPos)), 0.7, 1.5);
          bItems.push({
            ob, idx, u, v, u0: u, v0: v,
            hw: (ob.bd.userData.pw * sc * persp) * 0.52 + 0.18,
            hh: (ob.bd.userData.ph * sc * persp) * 0.52 + 0.16
          });
        }
      });

      /* Chống đè nhãn 2D trên mặt phẳng màn hình: né giá long môn + tách nhãn xe khỏi nhau */
      const gRects = gantryBoxes.map(gb => {
        _tmp.set(gb.x, gb.y, gb.z);
        return { u: _tmp.dot(_cRt), v: _tmp.dot(_cUp), hw: gb.hw + 0.25, hh: gb.hh + 0.25 };
      });

      for (let iter = 0; iter < 8; iter++) {
        /* 1) Đẩy nhãn ra khỏi các mặt đèn giá long môn */
        bItems.forEach(b => {
          gRects.forEach(gr => {
            const ox = (b.hw + gr.hw) - Math.abs(b.u - gr.u);
            const oy = (b.hh + gr.hh) - Math.abs(b.v - gr.v);
            if (ox > 0 && oy > 0) {
              /* Ưu tiên đẩy xuống dưới hoặc sang ngang ra xa giao lộ */
              if (oy <= ox * 1.35) b.v += (b.v < gr.v ? -oy - 0.08 : oy + 0.08);
              else b.u += (b.u < gr.u ? -ox - 0.08 : ox + 0.08);
            }
          });
        });
        /* 2) Tách các nhãn xe gần nhau để không bao giờ chồng đè */
        for (let i = 0; i < bItems.length; i++) {
          for (let j = i + 1; j < bItems.length; j++) {
            const A = bItems[i], B = bItems[j];
            const dx = B.u - A.u, dy = B.v - A.v;
            const ox = (A.hw + B.hw) - Math.abs(dx);
            const oy = (A.hh + B.hh) - Math.abs(dy);
            if (ox > 0 && oy > 0) {
              if (oy <= ox) {
                const s = (dy >= 0 ? 1 : -1) * (oy * 0.52 + 0.04);
                A.v -= s; B.v += s;
              } else {
                const s = (dx >= 0 ? 1 : -1) * (ox * 0.52 + 0.04);
                A.u -= s; B.u += s;
              }
            }
          }
        }
      }

      bItems.forEach(b => {
        const du = b.u - b.u0, dv = b.v - b.v0;
        const p = b.ob.bd.position;
        p.x += _cRt.x * du + _cUp.x * dv;
        p.y = Math.max(1.85, p.y + _cRt.y * du + _cUp.y * dv);
        p.z += _cRt.z * du + _cUp.z * dv;
        b.ob.bd.lookAt(_cPos);
        if (b.ob.mk) {
          const showT = b.ob.v.catchAfter ? (b.ob.go + 0.85) : 2.8;
          b.ob.mk.visible = t > showT && !!window.__REV;
          b.ob.mk.position.set(p.x + _cUp.x * 1.25, p.y + _cUp.y * 1.25, p.z + _cUp.z * 1.25);
          b.ob.mk.scale.copy(b.ob.bd.scale);
          b.ob.mk.lookAt(_cPos);
        }
      });

      objs.forEach(ob => {
        if (ob.mk && !ob.bd) {
          const showT = ob.v.catchAfter ? (ob.go + 0.85) : 2.8;
          ob.mk.visible = ob.o.visible && t > showT && !!window.__REV;
          ob.mk.position.set(ob.o.position.x, spec.cp ? 3.8 : 4.8, ob.o.position.z);
          ob.mk.lookAt(_cPos);
        }
      });

      tags.forEach(tg => {
        const R = !!window.__REV;
        tg.tg.visible = t <= 2.4 || !R;
        tg.good.visible = t > 2.4 && tg.ok && R;
        tg.bad.visible = t > 2.4 && !tg.ok && R;
        [tg.tg, tg.good, tg.bad].forEach(m => { if (m.visible) m.lookAt(_cPos); });
      });

      if (extraUpd) extraUpd(t);
      k.upd(t);
    }
  };
};

/* ===== DỮ LIỆU SA HÌNH & TÌNH HUỐNG 486–600 ===== */
const RED = '#e53935', CY = '#14b8c4', GR = '#2ecc71';
const gl = ['←', '↑', '→'];
const TQ = 'Theo hướng mũi tên, thứ tự các xe đi như thế nào là đúng quy tắc giao thông?';
const RA = [270, 205, 150, 60, 345];
const park = (type, arm, t, r, m, fl, name) => ({ type, arm, park: [t, r, fl], m, name });
const CK = { cp: 1, ego: { type: 'ego', name: 'Xe của bạn', arm: 'SW' }, ok: [], opts: [{ to: 'NE' }] };
const C = o => ({ ...CK, ...o });
/* đường tâm nhánh rẽ phải riêng của câu 569 (toạ độ thế giới x, z) */
const SLIP569 = () => { const o = [[1.9, 24], [1.9, 18]]; o.push(...bez([1.9, 18], [8, 8], [18, 1.9], 16)); o.push([34, 1.9]); return o; };

const D = {
  486: {
    hw: 9, cam: [30, 30, 30, 0, 0, 0], zf: 0.9,
    title: 'Theo hướng mũi tên, xe nào chấp hành đúng quy tắc giao thông?',
    fin: 'Đáp án: Chỉ xe con (rẽ phải theo đèn mũi tên xanh); các xe còn lại đều đi sai đèn/làn ✔',
    lights: [{ arm: 'SW', gantry: 1, cols: [CY, RED, CY], glyphs: gl }, { arm: 'NE', gantry: 1, cols: [CY, RED, CY], glyphs: gl }],
    veh: [
      { type: 'car', arm: 'SW', to: 'SE', r0: 7.5, xr: 7.5, m: 'v', rank: 0 },
      { type: 'bus', arm: 'SW', to: 'NE', r0: 1.5, xr: 1.5, m: 'x', rank: 0.4, catchAfter: 1 },
      { type: 'moto', arm: 'NE', to: 'NW', r0: 4.5, xr: 7.5, m: 'x', rank: 0.6, catchAfter: 1 },
      { type: 'truck', arm: 'SW', to: 'NW', r0: 4.5, xr: 4.5, m: 'x', rank: 1.5, catchAfter: 1 },
      { type: 'truck', arm: 'NE', to: 'SE', r0: 7.5, xr: 4.5, m: 'x', rank: 2.9, catchAfter: 1 }
    ]
  },
  487: {
    order: 1, title: TQ, fin: 'Đáp án: Xe tải → xe mô tô → xe khách → xe con ✔',
    signs: { SW: 'give', NE: 'give', NW: 'warnX', SE: 'warnX' },
    veh: [
      { type: 'truck', arm: 'SE', to: 'NW', rank: 0 },
      { type: 'moto', arm: 'NW', to: 'NE', rank: 1 },
      { type: 'bus', arm: 'NE', to: 'SW', rank: 2 },
      { type: 'car', arm: 'SW', to: 'NW', rank: 3 }
    ]
  },
  488: {
    order: 1, title: TQ, fin: 'Đáp án: Xe công an → xe con → xe tải → xe khách ✔',
    signs: { SW: 'give', NE: 'give', NW: 'warnX', SE: 'warnX' },
    veh: [
      { type: 'police', arm: 'NW', to: 'SE', rank: 0 },
      { type: 'car', arm: 'SE', to: 'NW', rank: 1 },
      { type: 'truck', arm: 'NE', to: 'SW', rank: 2 },
      { type: 'bus', arm: 'SW', to: 'NW', rank: 3 }
    ]
  },
  489: {
    order: 1, title: TQ, fin: 'Đáp án: Xe công an → xe tải → xe khách → xe con ✔',
    signs: { SE: ['prio', 'pSR'], NE: ['prio', 'pSL'], SW: ['give', 'pTR'], NW: ['give', 'pTL'] },
    veh: [
      { type: 'police', arm: 'SE', to: 'SW', rank: 0 },
      { type: 'truck', arm: 'NE', to: 'SW', rank: 1 },
      { type: 'bus', arm: 'SW', to: 'NW', rank: 2 },
      { type: 'car', arm: 'NW', to: 'NE', rank: 3 }
    ]
  },
  490: {
    order: 1, title: TQ, fin: 'Đáp án: Xe mô tô → xe con → xe tải ✔',
    veh: [
      { type: 'moto', arm: 'NW', to: 'NE', rank: 0 },
      { type: 'car2', name: 'Xe con', arm: 'NE', to: 'SW', rank: 1 },
      { type: 'truck', arm: 'SE', to: 'SW', rank: 2 }
    ]
  },
  491: {
    ringA: RA, cam: [0, 40, 30, 0, 0, -1], zf: 0.95,
    title: 'Xe nào phải nhường đường trong trường hợp này?',
    fin: 'Đáp án: Xe con phải nhường (xe tải đã ở trong vòng xuyến) ✔',
    rsigns: RA.map(a => ({ a, type: 'round' })),
    veh: [
      { type: 'truck', rank: 0, pts: () => ringPath(60, 270, 1.9, 3.8).slice(3) },
      { type: 'car3', name: 'Xe con', rank: 1, m: 'x', ring: [60, 270] }
    ]
  },
  492: {
    title: 'Trường hợp này xe nào được quyền đi trước?',
    fin: 'Đáp án: Xe con (xe mô tô gặp biển STOP phải dừng lại nhường) ✔',
    signs: { SE: 'stop' },
    veh: [
      { type: 'car', arm: 'NW', to: 'NE', rank: 0, m: 'v' },
      { type: 'moto', arm: 'SE', to: 'NW', rank: 1, m: 'x' }
    ]
  },
  493: {
    order: 1, title: TQ, fin: 'Đáp án: Xe con (A) (đã vào giao lộ) → xe cứu thương → xe con (B) ✔',
    veh: [
      { type: 'car2', name: 'Xe con (A)', arm: 'SW', to: 'NE', st: -3.0, rank: 0 },
      { type: 'amb', arm: 'NE', to: 'SE', rank: 1 },
      { type: 'blue', name: 'Xe con (B)', arm: 'SE', to: 'NW', rank: 2 }
    ]
  },
  494: {
    order: 1, title: TQ, fin: 'Đáp án: Xe chữa cháy → xe cứu thương → xe con ✔',
    veh: [
      { type: 'fire', arm: 'SE', to: 'NW', rank: 0 },
      { type: 'amb', arm: 'NE', to: 'SW', rank: 1 },
      { type: 'car', arm: 'SW', to: 'NW', rank: 2 }
    ]
  },
  495: {
    title: 'Xe nào được quyền đi trước trong trường hợp này?',
    fin: 'Đáp án: Xe cứu thương đi làm nhiệm vụ cấp cứu ✔',
    signs: { SW: ['prio', 'pSL'], NW: ['prio', 'pSR'], NE: ['give', 'pTL'], SE: ['give', 'pTL'] },
    veh: [
      { type: 'amb', arm: 'SE', to: 'NW', rank: 0, m: 'v' },
      { type: 'moto', arm: 'SW', to: 'NW', rank: 1 }
    ]
  },
  496: {
    title: 'Theo hướng mũi tên, xe nào phải nhường đường đi cuối cùng qua nơi giao nhau này?',
    fin: 'Đáp án: Xe khách (gặp biển nhường đường) đi cuối cùng ✔',
    signs: { SW: 'give', NE: 'give', NW: 'warnX', SE: 'warnX' },
    veh: [
      { type: 'car', arm: 'NW', to: 'NE', rank: 0 },
      { type: 'truck', arm: 'NE', to: 'NW', rank: 1 },
      { type: 'bus', arm: 'SW', to: 'NW', rank: 2, m: 'x' }
    ]
  },
  497: {
    title: 'Theo hướng mũi tên, xe nào phải nhường đường là đúng quy tắc giao thông?',
    fin: 'Đáp án: Xe con phải nhường đường (cả hai đều trên đường phụ, bên phải xe tải không vướng) ✔',
    signs: { SW: ['give', 'pTL'], SE: ['give', 'pTR'], NW: ['prio', 'pSL'], NE: ['prio', 'pSR'] },
    veh: [
      { type: 'truck', arm: 'SE', to: 'NW', rank: 0 },
      { type: 'car', arm: 'SW', to: 'NE', rank: 1, m: 'x' }
    ]
  },
  498: {
    arms: ['SW', 'NE', 'SE'],
    title: 'Xe nào được quyền đi trước trong trường hợp này?',
    fin: 'Đáp án: Xe chữa cháy đi làm nhiệm vụ chữa cháy ✔',
    signs: { SW: 'warnSideR', SE: 'give' },
    veh: [
      { type: 'fire', arm: 'SE', to: 'NE', rank: 0, m: 'v' },
      { type: 'police', arm: 'SW', to: 'NE', rank: 1 }
    ]
  },
  499: {
    hw: 5.2,
    title: 'Theo tín hiệu đèn, xe nào được phép đi?',
    fin: 'Đáp án: Xe con (đi thẳng) và xe khách (rẽ trái) đèn xanh; xe mô tô đèn đỏ dừng ✔',
    lights: [{ arm: 'SW', c: 'g' }, { arm: 'NE', c: 'g' }, { arm: 'SE', c: 'r' }, { arm: 'NW', c: 'r' }],
    veh: [
      { type: 'car', arm: 'SW', to: 'NE', r0: 3.9, xr: 3.9, rank: 0, m: 'v' },
      { type: 'bus', arm: 'SW', to: 'NW', r0: 1.4, xr: 1.8, rank: 0.35, m: 'v' },
      { type: 'moto', arm: 'SE', to: 'NW', r0: 2.5, still: 1, m: 'x' }
    ]
  },
  500: {
    hw: 9, cam: [30, 30, 30, 0, 0, 0], zf: 0.9,
    title: 'Theo tín hiệu đèn, xe nào đi là đúng quy tắc giao thông?',
    fin: 'Đáp án: Xe con, xe tải (đèn mũi tên thẳng và phải xanh) ✔',
    lights: [{ arm: 'SW', gantry: 1, cols: [RED, CY, CY], glyphs: gl }, { arm: 'NE', gantry: 1, cols: [CY, CY, RED], glyphs: gl }],
    veh: [
      { type: 'bus', arm: 'SW', to: 'NW', r0: 1.5, m: 'x', still: 1, noArrow: 1 },
      { type: 'truck', arm: 'SW', to: 'NE', r0: 4.5, m: 'v', rank: 0 },
      { type: 'car', arm: 'SW', to: 'SE', r0: 7.5, xr: 7.5, m: 'v', rank: 0.3 },
      { type: 'truck', arm: 'NE', to: 'NW', r0: 7.5, xr: 7.5, still: 1, noArrow: 1 },
      { type: 'car', arm: 'NE', to: 'SW', r0: 4.5, still: 1, noArrow: 1 },
      { type: 'moto', arm: 'NE', to: 'SE', r0: 1.5, m: 'x', still: 1, noArrow: 1 }
    ]
  },
  501: {
    title: 'Trong trường hợp này xe nào được quyền đi trước?',
    fin: 'Đáp án: Xe quân sự đi làm nhiệm vụ khẩn cấp ✔',
    signs: { SW: ['prio', 'pSR'], SE: ['prio', 'pSL'], NW: ['give', 'pTR'], NE: ['give', 'pTL'] },
    veh: [
      { type: 'mil', arm: 'SE', to: 'NW', rank: 0, m: 'v' },
      { type: 'police', arm: 'SW', to: 'NW', rank: 1 }
    ]
  },
  502: {
    arms: ['SW', 'NE', 'SE'], dualRight: 1,
    title: 'Theo tín hiệu đèn, xe tải đi theo hướng nào là đúng quy tắc giao thông?',
    fin: 'Đáp án: Chỉ hướng 1 (đèn đỏ, có mũi tên xanh cho phép rẽ phải) ✔',
    lights: [{ arm: 'SW', c: 'rg' }, { arm: 'NE', c: 'r' }],
    extra: g => {
      /* Đường đôi nhánh phải thứ 2 nối liền vào ngã ba (như ảnh đề 502), không đè vỉa hè/công trình */
      box(g, 38, 0.04, 7.6, AS, 22.8, 0.02, -11.4);
      box(g, 38, 0.14, 2.6, SWK, 22.8, 0.07, -16.5);
      mark(g, 22.8, -15.0, 38, 0.13, 0xffffff, 0.048);
      mark(g, 22.8, -7.8, 38, 0.13, 0xffffff, 0.048);
      for (let x = 9; x <= 38; x += 4.8) mark(g, x, -11.4, 2.3, 0.16, YEL, 0.05);
      for (let z = -14.6; z <= -8.2; z += 1.05) mark(g, 5.4, z, 2.2, 0.54, 0xffffff, 0.055);
      /* Dải phân cách cỏ bo tròn đầu ở giữa 2 nhánh rẽ phải */
      box(g, 32, 0.16, 3.6, SWK, 23.0, 0.08, -5.7);
      cyl(g, 1.8, 1.8, 0.16, SWK, 7.0, 0.08, -5.7);
      box(g, 31.6, 0.24, 2.7, 0x56a346, 23.2, 0.12, -5.7);
      cyl(g, 1.35, 1.35, 0.24, 0x56a346, 7.2, 0.12, -5.7);
    },
    ego: { type: 'truck', arm: 'SW' },
    opts: [
      { n: 1, to: 'SE' },
      { n: 2, tr: [[-12.2, 1.9], [6.2, 1.9], ...bez([6.2, 1.9], [10.4, 2.2], [10.4, 7.8], 10), [10.4, 24]] },
      { n: 3, to: 'NE' },
      { n: 4, tr: [[-12.2, 1.9], [6.5, 1.9], [8.8, 0], [6.5, -1.9], [-12, -1.9]] }
    ],
    ok: [1]
  },
  503: {
    hw: 9, cam: [30, 30, 30, 0, 0, 0], zf: 0.9,
    title: 'Các xe đi theo hướng mũi tên, những xe nào vi phạm quy tắc giao thông?',
    fin: 'Đáp án: Xe khách, xe tải, xe mô tô vi phạm (đi sai làn/đèn tín hiệu) ✔',
    lights: [{ arm: 'SW', gantry: 1, cols: [CY, RED, CY], glyphs: gl }, { arm: 'NE', gantry: 1, cols: [CY, RED, CY], glyphs: gl }],
    veh: [
      { type: 'car', arm: 'SW', to: 'SE', r0: 7.5, xr: 7.5, m: 'v', rank: 0 },
      { type: 'bus', arm: 'SW', to: 'NE', r0: 1.5, xr: 1.5, m: 'x', rank: 0.4, catchAfter: 1 },
      { type: 'moto', arm: 'NE', to: 'NW', r0: 4.5, xr: 7.5, m: 'x', rank: 0.6, catchAfter: 1 },
      { type: 'truck', arm: 'SW', to: 'NW', r0: 4.5, xr: 4.5, m: 'x', rank: 1.5, catchAfter: 1 },
      { type: 'truck', arm: 'NE', to: 'SE', r0: 7.5, xr: 4.5, m: 'x', rank: 2.9, catchAfter: 1 }
    ]
  },
  504: {
    ringA: RA, order: 1, cam: [0, 40, 30, 0, 0, -1], zf: 0.95, title: TQ,
    fin: 'Đáp án: Xe mô tô → xe tải → xe khách → xe con ✔',
    rsigns: RA.map(a => ({ a, type: 'round' })),
    veh: [
      { type: 'moto', ring: [60, 345], rOff: -1.8, rank: 0 },
      { type: 'truck', ring: [150, 345], rOff: -0.6, rank: 1 },
      { type: 'bus', ring: [205, 270], rOff: 0.6, rank: 2 },
      { type: 'car', ring: [270, 270], rOff: 1.8, rank: 3 }
    ]
  },
  505: {
    arms: ['SW', 'NE'], signT: -9.5,
    title: 'Trong trường hợp này xe nào đỗ vi phạm quy tắc giao thông?',
    fin: 'Đáp án: Xe tải (biển cấm đỗ có biển phụ xe tải) ✔',
    signs: { SW: ['nopark', 'truck'] },
    veh: [park('car', 'SW', -2.5, 2.5, 'v'), park('moto', 'SW', 2.8, 2.8, 'v'), park('truck', 'SW', 10.5, 2.4, 'x')]
  },
  506: {
    title: 'Theo hướng mũi tên, xe nào được quyền đi trước?',
    fin: 'Đáp án: Xe con (B) (gặp biển W.207a giao nhau với đường không ưu tiên) ✔',
    signs: { SE: 'prioMain', NW: 'prioMain', SW: 'give', NE: 'give' },
    veh: [
      { type: 'car2', arm: 'SW', to: 'NW', rank: 1 },
      { type: 'blue', name: 'Xe con (B)', arm: 'SE', to: 'NW', rank: 0, m: 'v' },
      { type: 'truck', arm: 'NE', to: 'SW', rank: 2 }
    ]
  },
  507: {
    title: 'Theo hướng mũi tên, những hướng nào xe gắn máy được phép đi?',
    fin: 'Đáp án: Cả ba hướng (biển P.104 cấm mô tô và P.103a cấm ô tô không cấm xe gắn máy) ✔',
    signsOut: { NW: 'banCar', NE: 'banMoto' },
    ego: { type: 'moped', arm: 'SW' },
    opts: [{ n: 1, to: 'SE' }, { n: 2, to: 'NE' }, { n: 3, to: 'NW' }],
    ok: [1, 2, 3]
  },
  508: {
    arms: ['SW', 'NE', 'NW'], noZebra: 1, noStopLine: 1, signT: 1.8,
    title: 'Xe nào đỗ vi phạm quy tắc giao thông?',
    fin: 'Đáp án: Cả hai xe (biển P.130 kèm biển phụ ↕ cấm dừng và đỗ cả trước và sau biển) ✔',
    signs: { SW: ['nopark', 'arrowV'] },
    veh: [park('truck', 'SW', -5.5, 2.3, 'x'), park('moto', 'SW', 8.0, 2.7, 'x')]
  },
  509: {
    arms: ['SW', 'NE'], zebra: 1, zebraT: -4.2, zebraBox: 1,
    title: 'Xe nào đỗ vi phạm quy tắc giao thông?',
    fin: 'Đáp án: Cả ba xe (đỗ đè lên phạm vi vạch người đi bộ) ✔',
    veh: [park('blue', 'SW', -7.2, 2.6, 'x'), park('moto', 'SW', -3.8, 2.7, 'x'), park('truck', 'SW', 1.2, 2.4, 'x')]
  },
  510: {
    arms: ['SW', 'NE'], signT: -10,
    title: 'Xe tải kéo xe mô tô ba bánh như hình này có đúng quy tắc giao thông không?',
    fin: 'Đáp án: Không đúng (biển cấm kéo rơ-moóc và cấm ô tô kéo mô tô) ✔',
    signs: { SW: 'banTow' },
    veh: [{ type: 'truck', arm: 'SW', tr: [[-15, 1.9], [32, 1.9]], tow: 'side', m: 'x', rank: 0, sp: 3.6 }]
  },
  511: {
    ringA: RA, cam: [0, 40, 30, 0, 0, -1], zf: 0.95,
    title: 'Theo hướng mũi tên, hướng nào xe không được phép đi?',
    fin: 'Đáp án: Chỉ hướng 1 (nhánh có biển cấm đi vào) ✔',
    rsigns: [{ a: 270, type: 'noentry' }],
    ego: { type: 'blue', ring: 150, name: 'Xe con' },
    opts: [
      { n: 1, ring: 270, rOff: 1.9 },
      { n: 2, ring: 345, rOff: 0.95 },
      { n: 3, ring: 60, rOff: 0 },
      { n: 4, ring: 150, rOff: -0.95 },
      { n: 5, ring: 205, rOff: -1.9 }
    ],
    ok: [2, 3, 4, 5]
  },
  512: {
    title: 'Theo hướng mũi tên, những hướng nào xe ô tô không được phép đi?',
    fin: 'Đáp án: Hướng 3 (biển cấm rẽ trái, không cấm quay đầu hướng 2) ✔',
    signs: { SE: 'banL' },
    ego: { type: 'blue', arm: 'SE' },
    opts: [{ n: 1, to: 'NE' }, { n: 2, to: 'SE' }, { n: 3, to: 'SW' }, { n: 4, to: 'NW' }],
    ok: [1, 2, 4]
  },
  513: {
    arms: ['SW', 'NE'], signT: -16,
    title: 'Xe nào vượt đúng quy tắc giao thông?',
    fin: 'Đáp án: Cả hai xe đều đúng (biển chỉ cấm ô tô tải vượt) ✔',
    signs: { SW: 'banOvtT' },
    veh: [
      { type: 'vanW', arm: 'SW', tr: [[-6, 1.9], [36, 1.9]], rank: 0, delay: -2.8, sp: 1.6, noArrow: 1 },
      { type: 'car', arm: 'SW', tr: [[-18, 1.9], [-11, 1.9], [-6, -1.9], [16, -1.9], [22, 1.9], [38, 1.9]], rank: 0, m: 'v' },
      { type: 'bus', arm: 'SW', tr: [[-29, 1.9], [-21, 1.9], [-15, -1.9], [32, -1.9], [38, 1.9], [46, 1.9]], sp: 7.4, rank: 1.2, m: 'v', noArrow: 1 }
    ]
  },
  514: {
    title: 'Theo hướng mũi tên, gặp biển hướng đi phải theo đặt trước ngã tư, những hướng nào xe được phép đi?',
    fin: 'Đáp án: Hướng 2 và 3 (đi thẳng và rẽ trái theo biển hiệu lệnh) ✔',
    signs: { SE: 'blueSL' },
    ego: { type: 'blue', arm: 'SE' },
    opts: [{ n: 1, to: 'NE' }, { n: 2, to: 'NW' }, { n: 3, to: 'SW' }],
    ok: [2, 3]
  },
  515: {
    arms: ['SW', 'NE'], cam: [28, 24, 28, 0, 0, 0],
    title: 'Xe kéo nhau như hình này có vi phạm quy tắc giao thông không?',
    fin: 'Đáp án: Vi phạm (xe đầu kéo sơ-mi rơ-moóc không được kéo thêm xe khác) ✔',
    veh: [{ type: 'cont', arm: 'SW', tr: [[-8, 1.9], [38, 1.9]], tow: 'vanW', m: 'x', rank: 0, sp: 3.6 }]
  },
  516: {
    arms: ['SE', 'NW'], signT: -10,
    title: 'Xe nào phải nhường đường trong trường hợp này?',
    fin: 'Đáp án: Xe khách phải nhường (biển nhường đường qua cầu hẹp) ✔',
    signs: { NW: 'prioBlue', SE: 'yieldOpp' },
    extra: g => {
      mark(g, 0, 0, 11, 130, 0x3b8ed6, 0.012);
      box(g, 13, 0.14, 9.2, 0xc8ccd2, 0, 0.05, 0);
      K.barrierRail(g, -6.4, 6.4, 4.4);
      K.barrierRail(g, -6.4, 6.4, -4.4);
    },
    veh: [
      { type: 'truck', arm: 'NW', tr: [[-15, 1.6], [-7, 0.4], [7, 0.4], [28, 1.6]], rank: 0, m: 'v' },
      { type: 'bus', arm: 'SE', tr: [[-16, 1.9], [-9, 1.9], [0, 0.4], [28, 1.9]], rank: 1.4, m: 'x' }
    ]
  },
  517: {
    title: 'Xe nào được quyền đi trước trong trường hợp này?',
    fin: 'Đáp án: Xe mô tô (rẽ phải được quyền đi trước xe con rẽ trái) ✔',
    lights: [{ arm: 'NW', c: 'g' }, { arm: 'SE', c: 'g' }, { arm: 'NE', c: 'r' }, { arm: 'SW', c: 'r' }],
    veh: [
      { type: 'moto', arm: 'NW', to: 'SW', rank: 0, m: 'v' },
      { type: 'car2', name: 'Xe con', arm: 'SE', to: 'SW', rank: 1 }
    ]
  },
  518: {
    arms: ['SW', 'NE'], cam: [28, 24, 28, 0, 0, 0],
    title: 'Xe kéo nhau trong trường hợp này đúng quy định không?',
    fin: 'Đáp án: Không đúng (xe ô tô kéo rơ-moóc không được kéo thêm xe thứ hai) ✔',
    veh: [{ type: 'cont', arm: 'SW', tr: [[-8, 1.9], [38, 1.9]], tow: 'vanB', m: 'x', rank: 0, sp: 3.6 }]
  },
  519: {
    title: 'Theo hướng mũi tên, những hướng nào xe ô tô con được phép đi?',
    fin: 'Đáp án: Hướng 1, 3 và 4 (hướng 2 cấm ô tô; biển rẽ phải chỉ áp dụng xe tải) ✔',
    signs: { NW: 'banCar', SE: ['blueR', 'truck'] },
    ego: { type: 'blue', arm: 'SE' },
    opts: [{ n: 1, to: 'NE' }, { n: 2, to: 'NW' }, { n: 3, to: 'SW' }, { n: 4, to: 'SE' }],
    ok: [1, 3, 4]
  },
  520: {
    order: 1, title: TQ, fin: 'Đáp án: Xe mô tô + xe đạp → xe con (A) → xe con (B) ✔',
    veh: [
      { type: 'moto', arm: 'NE', to: 'SE', r0: 1.3, rank: 0 },
      { type: 'bike', arm: 'NE', to: 'SW', r0: 2.8, rank: 0 },
      { type: 'car2', arm: 'SE', to: 'NW', rank: 1 },
      { type: 'blue', name: 'Xe con (B)', arm: 'SW', to: 'NW', rank: 2 }
    ]
  },
  521: {
    title: 'Theo hướng mũi tên, những hướng nào xe tải được phép đi?',
    fin: 'Đáp án: Chỉ hướng 1 (biển hiệu lệnh bắt buộc xe tải rẽ phải) ✔',
    signs: { SE: ['blueR', 'truck'] }, signsOut: { NW: 'banTruck' },
    ego: { type: 'truck', arm: 'SE' },
    opts: [{ n: 1, to: 'NE' }, { n: 2, to: 'NW' }, { n: 3, to: 'SW' }, { n: 4, to: 'SE' }],
    ok: [1]
  },
  522: {
    title: 'Những hướng nào xe tải được phép đi?',
    fin: 'Đáp án: Hướng 2 và 3 (biển phụ mũi tên sang phải chỉ cấm xe tải rẽ vào hướng 1) ✔',
    signs: { SE: ['banTruck', 'arrowR'] },
    ego: { type: 'truck', arm: 'SE' },
    opts: [{ n: 1, to: 'NE' }, { n: 2, to: 'NW' }, { n: 3, to: 'SW' }],
    ok: [2, 3]
  },
  523: {
    title: 'Những hướng nào xe ô tô tải được phép đi?',
    fin: 'Đáp án: Hướng 1 và 5 (biển cấm ô tô đặt sau ngã rẽ 1) ✔',
    /* Nhánh rẽ phải thứ nhất (hướng 1) nằm trước biển cấm ô tô */
    branch: { arm: 'SW', t: -13.5, hw: 3.4 },
    extra: g => {
      mkSign(g, 'banCar', 'S', 3.8, null, -7.8);
    },
    ego: { type: 'truck', arm: 'SW', st: -21 },
    opts: [
      { n: 1, tr: [[-21, 1.9], [-15, 1.9], [-13.5, 6.0], [-13.5, 22]] },
      { n: 2, to: 'SE' },
      { n: 3, to: 'NE' },
      { n: 4, to: 'NW' },
      { n: 5, tr: [[-21, 1.9], [-11, 1.9], [-9.2, 0], [-11, -1.9], [-24, -1.9]] }
    ],
    ok: [1, 5]
  },
  524: {
    title: 'Những hướng nào xe ô tô tải được phép đi?',
    fin: 'Đáp án: Trừ hướng 2 (hướng 2 có biển cấm ô tô tải) ✔',
    signsOut: { NW: 'banTruck' },
    ego: { type: 'truck', arm: 'SE' },
    opts: [{ n: 1, to: 'NE' }, { n: 2, to: 'NW' }, { n: 3, to: 'SW' }, { n: 4, to: 'SE' }],
    ok: [1, 3, 4]
  },
  525: {
    title: 'Xe nào được quyền đi trước trong trường hợp này?',
    fin: 'Đáp án: Xe mô tô (đi trên đường ưu tiên theo biển I.401 + biển phụ) ✔',
    signs: { SW: ['prio', 'pSR'], SE: ['prio', 'pSL'], NW: ['give', 'pTR'], NE: ['give', 'pTL'] },
    veh: [
      { type: 'blue', name: 'Xe con', arm: 'NE', to: 'SW', rank: 1 },
      { type: 'moto', arm: 'SE', to: 'SW', rank: 0, m: 'v' }
    ]
  },
  526: {
    title: 'Xe ô tô con đi theo chiều mũi tên có vi phạm quy tắc giao thông không?',
    fin: 'Đáp án: Vi phạm (quay đầu đi ngược chiều đường một chiều) ✔',
    signs: { SE: 'oneway' },
    veh: [{ type: 'blue', name: 'Xe con', arm: 'SE', tr: [[-10.6, 1.9], [-4, 1.9], [10, 1.9], [14, 0], [10, -1.9], [-8, -1.9], [-30, -1.9]], rank: 0, m: 'x' }]
  },
  527: {
    arms: ['SW', 'NE'], cl: 'solid',
    title: 'Xe nào vi phạm quy tắc giao thông?',
    fin: 'Đáp án: Xe con (quay đầu đè qua vạch vàng liền tim đường) ✔',
    extra: g => {
      /* Vòng cọc tiêu đặt gọn đúng tâm vạch vàng tim đường (r = 0) để xe lưu thông thoáng hai bên */
      const [cx, cz] = wp('S', -2.5, 0);
      for (let i = 0; i < 10; i++) {
        const a = i * PI / 5;
        const cg = new THREE.Group();
        cone(cg, 0, 0);
        cg.scale.setScalar(0.68);
        cg.position.set(cx + Math.cos(a) * 0.92, 0, cz + Math.sin(a) * 0.92);
        g.add(cg);
      }
    },
    veh: [
      { type: 'moto', arm: 'SW', tr: [[-10.5, 2.0], [-5.2, 2.65], [0.5, 2.65], [6.5, 1.9], [30, 1.9]], rank: 0, m: 'v' },
      { type: 'bus', arm: 'SW', tr: [[6, 1.9], [36, 1.9]], rank: 0, m: 'v' },
      { type: 'blue', name: 'Xe con', arm: 'NE', tr: [[-5.0, 1.9], [4.5, 1.9], [8.0, 0], [4.5, -2.0], [-22, -2.0]], rank: 0.4, m: 'x' }
    ]
  },
  528: {
    officer: { rot: PI / 4, pose: 'up' },
    title: 'Các xe đi như thế nào là đúng quy tắc giao thông?',
    fin: 'Đáp án: Tất cả các xe phải dừng trước ngã tư, trừ xe tải đã ở trong ngã tư được đi tiếp ✔',
    veh: [
      { type: 'truck', name: 'Xe trong ngã tư', arm: 'NW', tr: [[3.8, 2.1], [28, 2.1]], rank: 0, m: 'v' },
      { type: 'vanB', name: 'Xe tải', arm: 'NW', to: 'SE', st: -11.5, m: 'x', still: 1 },
      { type: 'bus', arm: 'SW', to: 'NE', m: 'x', still: 1 },
      { type: 'moto', arm: 'SE', to: 'NW', m: 'x', still: 1 },
      { type: 'blue', name: 'Xe con', arm: 'NE', to: 'SW', m: 'x', still: 1 }
    ]
  },
  529: {
    officer: { rot: 0, pose: 'side' },
    title: 'Theo hướng mũi tên, xe nào được phép đi?',
    fin: 'Đáp án: Xe mô tô, xe tải (hai bên tay giang ngang của CSGT được đi) ✔',
    veh: [
      { type: 'moto', arm: 'NW', to: 'SW', rank: 0, m: 'v' },
      { type: 'truck', arm: 'SE', to: 'NW', rank: 0, m: 'v' },
      { type: 'car', arm: 'SW', to: 'SE', m: 'x', still: 1 }
    ]
  },
  530: {
    title: 'Xe con vượt xe tải như trường hợp này có đúng không?',
    fin: 'Đáp án: Đúng (xe tải đang rẽ trái tại ngã tư, xe con đi thẳng qua bên phải đúng luật) ✔',
    veh: [
      { type: 'truck', arm: 'SW', to: 'NW', st: -7.5, r0: 1.4, rank: 0, delay: -1.6, sp: 3.4 },
      { type: 'blue', name: 'Xe con', arm: 'SW', to: 'NE', st: -15.5, r0: 2.9, rank: 0, m: 'v' }
    ]
  },
  531: {
    arms: ['SW', 'NE'], cl: 'solidDash',
    title: 'Xe nào vượt đúng quy tắc giao thông?',
    fin: 'Đáp án: Xe con (vượt phía vạch đứt); xe khách đè vạch liền vi phạm ✔',
    veh: [
      { type: 'vanW', arm: 'SW', tr: [[4, 1.9], [36, 1.9]], rank: 0, delay: -2.5, sp: 1.6, noArrow: 1 },
      { type: 'car', arm: 'SW', tr: [[-7, 1.9], [-2, 1.9], [3, -1.8], [24, -1.8], [30, 1.9], [42, 1.9]], rank: 0, m: 'v' },
      { type: 'blueT', arm: 'NE', tr: [[0, 1.9], [34, 1.9]], rank: 0, delay: -2.5, sp: 1.6, noArrow: 1 },
      { type: 'bus', arm: 'NE', tr: [[-13, 1.9], [-7, 1.9], [-2, -1.8], [28, -1.8], [34, 1.9], [44, 1.9]], sp: 7.4, rank: 2.2, m: 'x' }
    ]
  },
  532: {
    signs: { SW: 'banLU' }, signsOut: { NW: 'noentry' },
    title: 'Đi theo hướng mũi tên, xe nào vi phạm quy tắc giao thông?',
    fin: 'Đáp án: Xe tải ✔ (quay đầu nơi cấm) · Xe chữa cháy làm nhiệm vụ được đi ngược chiều',
    veh: [
      { type: 'truck', arm: 'SW', to: 'SW', rank: 1, m: 'x' },
      { type: 'fire', arm: 'SE', to: 'NW', rank: 0, m: 'v' }
    ]
  },
  533: {
    arms: ['SW', 'NE', 'SE'],
    order: 1, signs: { SW: 'warnSideR', SE: 'warnT' },
    title: 'Thứ tự các xe đi như thế nào là đúng quy tắc giao thông?',
    fin: 'Đáp án: Xe tải → xe khách → xe con ✔',
    veh: [
      { type: 'truck', arm: 'SE', to: 'NE', rank: 0 },
      { type: 'bus', arm: 'SW', to: 'NE', rank: 1 },
      { type: 'blue', name: 'Xe con', arm: 'NE', to: 'SE', rank: 2 }
    ]
  },
  534: {
    arms: ['SW', 'NE', 'SE'],
    order: 1, signs: { SW: 'warnSideR', NE: 'warnSideL' }, title: TQ,
    fin: 'Đáp án: Xe khách và xe tải cùng đi trước, rồi xe con ✔',
    veh: [
      { type: 'bus', arm: 'SW', to: 'SE', rank: 0 },
      { type: 'truck', arm: 'SE', to: 'NE', rank: 0.8 },
      { type: 'blue', name: 'Xe con', arm: 'NE', to: 'SE', rank: 1.8 }
    ]
  },
  535: {
    signsOut: { NW: 'noentry' },
    title: 'Những hướng nào xe ô tô tải được phép đi?',
    fin: 'Đáp án: Trừ hướng 4 (nhánh có biển cấm đi vào) ✔',
    ego: { type: 'truck', arm: 'SE' },
    opts: [{ n: 1, to: 'NE' }, { n: 2, to: 'SW' }, { n: 3, to: 'SE' }, { n: 4, to: 'NW' }],
    ok: [1, 2, 3]
  },
  536: {
    order: 1, signs: { SW: 'give', SE: 'prioMain', NW: 'prioMain', NE: 'give' },
    title: 'Theo hướng mũi tên, thứ tự các xe đi như thế nào là đúng?',
    fin: 'Đáp án: Xe công an → xe con → xe tải → xe khách ✔',
    veh: [
      { type: 'police', arm: 'NE', to: 'SW', rank: 0 },
      { type: 'blue', name: 'Xe con', arm: 'SE', to: 'SW', rank: 1 },
      { type: 'truck', arm: 'NW', to: 'NE', rank: 2 },
      { type: 'bus', arm: 'SW', to: 'NW', rank: 3 }
    ]
  },
  537: {
    signs: { SE: 'banL' }, signsOut: { NW: 'banTractor' },
    title: 'Những hướng nào ô tô tải được phép đi?',
    fin: 'Đáp án: Hướng 1, 3 và 4 (biển cấm rẽ trái cấm hướng 2; biển hướng 4 là cấm máy kéo) ✔',
    ego: { type: 'truck', arm: 'SE' },
    opts: [{ n: 1, to: 'NE' }, { n: 2, to: 'SW' }, { n: 3, to: 'SE' }, { n: 4, to: 'NW' }],
    ok: [1, 3, 4]
  },
  538: {
    hw: 9, cam: [30, 30, 30, 0, 0, 0], zf: 0.9,
    title: 'Trong hình dưới đây, xe nào chấp hành đúng quy tắc giao thông?',
    fin: 'Đáp án: Tất cả các loại xe trên đều đi/dừng đúng tín hiệu đèn ✔',
    lights: [{ arm: 'SW', gantry: 1, cols: [RED, GR, GR], glyphs: gl }, { arm: 'NE', gantry: 1, cols: [GR, GR, RED], glyphs: gl }],
    veh: [
      { type: 'bus', arm: 'SW', to: 'NW', r0: 1.5, m: 'v', still: 1, noArrow: 1 },
      { type: 'truck', arm: 'SW', to: 'NE', r0: 4.5, m: 'v', rank: 0 },
      { type: 'car', arm: 'SW', to: 'SE', r0: 7.5, xr: 7.5, m: 'v', rank: 0.3 },
      { type: 'truck', arm: 'NE', to: 'NW', r0: 7.5, xr: 7.5, m: 'v', rank: 0.4 },
      { type: 'blue', name: 'Xe con', arm: 'NE', to: 'SW', r0: 4.5, m: 'v', rank: 0.6 },
      { type: 'moto', arm: 'NE', to: 'SE', r0: 1.5, m: 'v', still: 1, noArrow: 1 }
    ]
  },
  539: {
    signsOut: { NW: 'banCar', NE: 'banMoto' },
    title: 'Theo hướng mũi tên, những hướng nào xe mô tô được phép đi?',
    fin: 'Đáp án: Hướng 1 và 3 (hướng 2 có biển cấm xe mô tô) ✔',
    ego: { type: 'moto', arm: 'SW' },
    opts: [{ n: 1, to: 'SE' }, { n: 2, to: 'NE' }, { n: 3, to: 'NW' }],
    ok: [1, 3]
  },
  540: {
    order: 1, signs: { SW: ['prio', 'pSR'], SE: ['prio', 'pSL'], NW: 'give', NE: 'give' },
    title: 'Trong trường hợp này, thứ tự xe đi như thế nào là đúng quy tắc giao thông?',
    fin: 'Đáp án: Xe quân sự → xe công an → xe con + xe mô tô ✔',
    veh: [
      { type: 'mil', arm: 'SE', to: 'NW', rank: 0 },
      { type: 'police', arm: 'SW', to: 'NW', rank: 1 },
      { type: 'moto', arm: 'NE', to: 'SW', r0: 1.2, rank: 2 },
      { type: 'blue', name: 'Xe con', arm: 'NE', to: 'SW', r0: 2.7, rank: 2 }
    ]
  },
  541: {
    arms: ['SW', 'NE'], signT: -9.5, signs: { SW: 'slope' }, tiltX: 0.11, tiltY: 2.2,
    cam: [24, 18, 22, 0, 2.2, 0], zf: 0.88,
    title: 'Xe nào phải nhường đường là đúng quy tắc giao thông?',
    fin: 'Đáp án: Xe A (xuống dốc) phải nhường đường cho xe B (lên dốc) ✔',
    veh: [
      { type: 'car4', name: 'Xe A (xuống dốc)', arm: 'NE', tr: [[-30, 1.9], [-15, 1.9], [-14, 2.7], [30, 2.7]], sp: 4.2, rank: 1.4, m: 'x' },
      { type: 'blue', name: 'Xe B (lên dốc)', arm: 'SW', tr: [[-14, 1.9], [28, 1.9]], rank: 0, m: 'v' }
    ]
  },
  542: {
    lights: [{ arm: 'SW', c: 'g' }, { arm: 'NE', c: 'g' }, { arm: 'SE', c: 'r' }, { arm: 'NW', c: 'r' }],
    title: 'Xe con quay đầu đi ngược lại như hình vẽ dưới có vi phạm quy tắc giao thông không?',
    fin: 'Đáp án: Vi phạm (quay đầu đè lên phần đường dành cho người đi bộ) ✔',
    veh: [
      { type: 'blue', name: 'Xe con', arm: 'SW', tr: [[-11, 1.9], [5.4, 1.9], [6.2, 0], [5.4, -1.9], [-24, -1.9]], rank: 0, m: 'x' },
      { type: 'truck', arm: 'SE', to: 'NW', still: 1, noArrow: 1 }
    ]
  },
  543: {
    arms: ['SW', 'NE'], hw: 12, cl: 'median', lanesG: ['car', 'car', 'moto', 'moto'],
    cam: [34, 30, 34, 0, 0, 2], zf: 0.94,
    title: 'Trong hình dưới, những xe nào vi phạm quy tắc giao thông?',
    fin: 'Đáp án: Xe con (E), xe mô tô (C) đi sai làn đường quy định ✔',
    veh: [
      { type: 'bus', name: 'Xe khách (A)', arm: 'SW', tr: [[-9, 1.5], [2, 1.5], [38, 1.5]], rank: 0, m: 'v' },
      { type: 'truck', name: 'Xe tải (B)', arm: 'SW', tr: [[-20, 1.5], [-10, 1.5], [38, 1.5]], rank: 0, m: 'v' },
      { type: 'moto', name: 'Mô tô (C)', arm: 'SW', tr: [[-21, 4.5], [-12, 4.5], [38, 4.5]], rank: 0, m: 'x' },
      { type: 'blue', name: 'Xe con (E)', arm: 'SW', tr: [[-18, 7.5], [-9, 7.5], [38, 7.5]], rank: 0, m: 'x' },
      { type: 'moto', name: 'Mô tô (D)', arm: 'SW', tr: [[-10, 10.5], [-1, 10.5], [38, 10.5]], rank: 0, m: 'v' }
    ]
  },
  544: C({
    arms: ['SW', 'NW', 'NE'],
    signs: { SW: 'warnSideL' }, egoRank: 1,
    title: 'Để điều khiển cho xe đi thẳng, người lái xe phải làm gì là đúng quy tắc giao thông?',
    fin: 'Đáp án: Nhường xe con rẽ trái trước ✔',
    opts: [{ to: 'NE' }], ok: [],
    veh: [{ type: 'blue', name: 'Xe con', arm: 'NW', to: 'NE', st: -3.2, rank: 0 }]
  }),
  545: C({
    arms: ['SW', 'NE', 'SE'],
    signs: { SW: 'banR' }, cl: 'dbl',
    extra: g => {
      /* Dải phân cách giữa 2 chiều & biển cấm đi ngược chiều ở đầu dải */
      box(g, 0.7, 0.24, 52, 0x56a346, 0, 0.12, -32);
      box(g, 0.7, 0.24, 52, 0x56a346, 0, 0.12, 32);
      mkSignAt(g, 'noentry', -0.45, -6.4, faceCam(-0.45, -6.4));
    },
    title: 'Người lái xe điều khiển xe đi theo hướng nào là đúng quy tắc giao thông?',
    fin: 'Đáp án: Hướng 1 và 2 ✔',
    opts: [
      { n: 1, to: 'SW' },
      { n: 2, to: 'NE' },
      { n: 3, tr: [[-10.6, 1.9], [-2, 1.9], [4, -1.9], [22, -1.9]] },
      { n: 4, to: 'SE' }
    ],
    ok: [1, 2], veh: []
  }),
  546: {
    arms: ['SW', 'NE'], hw: 7.6, cl: 'dbl', cam: [24, 22, 26, 0, 0, 0], zf: 0.9,
    title: 'Xe nào phải nhường đường là đúng quy tắc giao thông?',
    fin: 'Đáp án: Xe con (B) chuyển làn phải nhường xe con (A) đang đi thẳng trong làn ✔',
    veh: [
      { type: 'car5', name: 'Xe con (A)', arm: 'NE', tr: [[-22, 5.7], [34, 5.7]], sp: 5.2, rank: 0, m: 'v' },
      { type: 'blue', name: 'Xe con (B)', arm: 'NE', tr: [[-18, 1.9], [-8, 1.9], [2, 5.7], [34, 5.7]], sp: 4.6, rank: 0.9, m: 'x' }
    ]
  },
  547: C({
    lights: [{ arm: 'SW', c: 'g' }, { arm: 'NE', c: 'g' }, { arm: 'SE', c: 'r' }, { arm: 'NW', c: 'r' }],
    egoRank: 2.2, egoBlinkL: 1,
    title: 'Người lái xe điều khiển xe rẽ trái như thế nào là đúng quy tắc giao thông?',
    fin: 'Đáp án: Nhường đường cho xe buýt và xe tải đi thẳng ✔',
    opts: [{ to: 'NW' }], ok: [],
    veh: [
      { type: 'bus', arm: 'NE', to: 'SW', rank: 0 },
      { type: 'truck', arm: 'SE', to: 'NW', st: -7.8, rank: 1.2 }
    ]
  }),
  548: {
    arms: ['SW', 'NE'], hw: 12, cl: 'median', lanesG: ['car', 'carMoto', 'moto', 'car'],
    cam: [34, 30, 34, 0, 0, 2], zf: 0.94,
    title: 'Trong hình dưới, những xe nào vi phạm quy tắc giao thông?',
    fin: 'Đáp án: Xe con (E), xe mô tô (D) đi sai làn đường quy định ✔',
    veh: [
      { type: 'car3', name: 'Xe con (A)', arm: 'SW', tr: [[-11, 1.5], [-2, 1.5], [38, 1.5]], rank: 0, m: 'v' },
      { type: 'car4', name: 'Xe con (B)', arm: 'SW', tr: [[-6, 4.5], [3, 4.5], [38, 4.5]], rank: 0, m: 'v' },
      { type: 'moto', name: 'Mô tô (C)', arm: 'SW', tr: [[-15, 4.5], [-6, 4.5], [38, 4.5]], rank: 0, m: 'v' },
      { type: 'blue', name: 'Xe con (E)', arm: 'SW', tr: [[-22, 7.5], [-13, 7.5], [38, 7.5]], rank: 0, m: 'x' },
      { type: 'moto', name: 'Mô tô (D)', arm: 'SW', tr: [[-13, 10.5], [-4, 10.5], [38, 10.5]], rank: 0, m: 'x' }
    ]
  },
  549: C({
    arms: ['SW', 'NW', 'SE'],
    signs: { SW: 'give' }, egoRank: 1, egoBlinkR: 1,
    title: 'Xe nào đi trước là đúng quy tắc giao thông?',
    fin: 'Đáp án: Xe tải (xe của bạn gặp biển nhường đường, rẽ phải sau) ✔',
    opts: [{ to: 'SE' }], ok: [],
    veh: [{ type: 'truck', arm: 'NW', to: 'SE', rank: 0, m: 'v' }]
  }),
  550: C({
    signs: { SW: 'banL' },
    title: 'Người lái xe có thể quay đầu xe như thế nào là đúng quy tắc giao thông?',
    fin: 'Đáp án: Quay đầu theo hướng A (không đè lên vạch người đi bộ) ✔',
    opts: [
      { n: 'A', tr: [[-10.6, 1.9], [-1.6, 1.9], [1.2, 1.2], [1.6, 0], [1.2, -1.2], [-1.6, -1.9], [-18, -1.9]] },
      { n: 'B', tr: [[-10.6, 1.9], [-7.8, 1.9], [-5.6, 1.1], [-5.0, 0], [-5.6, -1.1], [-7.8, -1.9], [-18, -1.9]] }
    ],
    ok: ['A'], veh: []
  }),
  551: C({
    signs: { SW: 'prioMain' }, egoRank: 0,
    title: 'Thứ tự các xe đi như thế nào là đúng quy tắc giao thông?',
    fin: 'Đáp án: Xe của bạn và xe con đi trước, xe tải đi sau ✔',
    opts: [{ to: 'NE' }],
    veh: [
      { type: 'blue', name: 'Xe con', arm: 'NW', to: 'SW', rank: 0 },
      { type: 'vanW', name: 'Xe tải', arm: 'SE', to: 'SW', rank: 1 }
    ]
  }),
  552: C({
    arms: ['SW', 'NE'],
    title: 'Khi muốn vượt xe tải, người lái xe phải làm gì là đúng quy tắc giao thông?',
    fin: 'Đáp án: Bật tín hiệu đèn/còi, đủ điều kiện an toàn mới tăng tốc vượt ✔',
    opts: [{ tr: [[-9.5, 1.9], [-6.8, -1.9], [20, -1.9], [28, 1.9], [42, 1.9]] }],
    veh: [{ type: 'vanW', arm: 'SW', tr: [[0.5, 1.9], [60, 1.9]], sp: 2.0, rank: 0, noArrow: 1 }]
  }),
  553: {
    hw: 9, cam: [30, 30, 30, 0, 0, 0], zf: 0.9,
    title: 'Theo tín hiệu đèn, xe nào phải dừng lại là đúng quy tắc giao thông?',
    fin: 'Đáp án: Xe con, xe tải phải dừng lại (gặp đèn đỏ) ✔',
    lights: [{ arm: 'SW', gantry: 1, cols: [GR, RED, RED], glyphs: gl }, { arm: 'NE', gantry: 1, cols: [RED, RED, GR], glyphs: gl }],
    veh: [
      { type: 'bus', arm: 'SW', to: 'NW', r0: 1.5, m: 'v', rank: 0 },
      { type: 'truck', arm: 'SW', to: 'NE', r0: 4.5, m: 'x', still: 1, noArrow: 1 },
      { type: 'car', arm: 'SW', to: 'SE', r0: 7.5, m: 'x', still: 1, noArrow: 1 },
      { type: 'truck', arm: 'NE', to: 'NW', r0: 7.5, m: 'x', still: 1, noArrow: 1 },
      { type: 'blue', name: 'Xe con', arm: 'NE', to: 'SW', r0: 4.5, m: 'x', still: 1, noArrow: 1 },
      { type: 'moto', arm: 'NE', to: 'SE', r0: 1.5, m: 'v', rank: 0.5 }
    ]
  },
  554: {
    arms: ['SW', 'NE'], hw: 9, cl: 'dbl', busLane: 1,
    cam: [32, 28, 32, 0, 0, 2], zf: 0.92,
    title: 'Trong hình dưới, những xe nào chấp hành quy tắc giao thông?',
    fin: 'Đáp án: Xe con (A), (C), (E) và xe buýt (G) ✔ — (B) đè vạch đôi, (D) đi làn xe buýt',
    veh: [
      { type: 'car4', name: 'Xe con (C)', arm: 'SW', tr: [[-24, 1.6], [-15, 1.6], [38, 1.6]], rank: 0, m: 'v' },
      { type: 'car', name: 'Xe con (B)', arm: 'SW', tr: [[-15, 0.0], [-6, 0.0], [38, 0.0]], rank: 0, m: 'x' },
      { type: 'car3', name: 'Xe con (A)', arm: 'SW', tr: [[-5, 1.6], [4, 1.6], [42, 1.6]], rank: 0, m: 'v' },
      { type: 'carCyan', name: 'Xe con (E)', arm: 'SW', tr: [[-8, 4.5], [1, 4.5], [42, 4.5]], rank: 0, m: 'v' },
      { type: 'truck', name: 'Xe tải (D)', arm: 'SW', tr: [[-22, 7.5], [-12, 7.5], [38, 7.5]], rank: 0, m: 'x' },
      { type: 'busW', name: 'Xe buýt (G)', arm: 'SW', tr: [[2, 7.5], [12, 7.5], [46, 7.5]], rank: 0, m: 'v' }
    ]
  },
  555: C({
    noEgoArrow: 1, egoSp: 4.1,
    title: 'Người lái xe có được phép vượt xe tải để đi thẳng trong trường hợp này không?',
    fin: 'Đáp án: Cấm vượt (ở nơi đường giao nhau) ✔',
    opts: [{ tr: [[-12.5, 1.9], [20, 1.9]] }],
    veh: [{ type: 'vanW', arm: 'SW', tr: [[-4.5, 1.9], [46, 1.9]], sp: 4.5, rank: 0, noArrow: 1 }]
  }),
  556: C({
    signs: { SW: 'give' }, noEgoArrow: 1, egoSp: 4.1,
    title: 'Bạn có được phép vượt xe mô tô phía trước không?',
    fin: 'Đáp án: Không được vượt (gần vạch người đi bộ & nơi giao nhau) ✔',
    opts: [{ tr: [[-12.5, 1.9], [20, 1.9]] }],
    veh: [{ type: 'moto', arm: 'SW', tr: [[-6.0, 2.7], [46, 2.7]], sp: 4.5, rank: 0, noArrow: 1 }]
  }),
  557: C({
    arms: ['SW', 'NE'], hw: 5.2, signT: -5.2, signs: { SW: 'noPark1' }, egoStill: 1, noEgoArrow: 1,
    title: 'Người lái xe dừng tại vị trí nào là đúng quy tắc giao thông?',
    fin: 'Đáp án: Vị trí B và C (biển cấm đỗ vẫn được dừng; A dừng ngược chiều) ✔',
    opts: [{ tr: [[-13.0, 1.6], [-9.0, 1.6]] }],
    veh: [
      { type: 'sed', name: 'Vị trí A', arm: 'SW', park: [-1.0, -3.6, 1], m: 'x' },
      { type: 'blue', name: 'Vị trí B', arm: 'SW', park: [-6.8, 3.8], m: 'v' },
      { type: 'car4', name: 'Vị trí C', arm: 'SW', park: [2.0, 3.8], m: 'v' }
    ]
  }),
  558: C({
    arms: ['SW', 'NE'], hw: 5.2, signT: -3.2, signs: { SW: ['nopark', 'arrowV'] }, egoStill: 1, noEgoArrow: 1,
    title: 'Bạn được dừng xe ở vị trí nào trong tình huống này?',
    fin: 'Đáp án: Không được dừng (biển P.130 kèm biển phụ ↕ cấm dừng và đỗ cả trước và sau biển) ✔',
    opts: [{ tr: [[-13.0, 1.6], [-9.0, 1.6]] }],
    veh: [
      { type: 'blue', name: 'Vị trí A (trước biển)', arm: 'SW', park: [-8.0, 3.6], m: 'x' },
      { type: 'sed', name: 'Vị trí B (sau biển)', arm: 'SW', park: [1.8, 3.6], m: 'x' }
    ]
  }),
  559: {
    cam: [5.2, 13.8, 24.5, 0.4, 0.8, -1.5], zf: 0.86,
    signs: { SW: 'oneway' },
    title: 'Theo tín hiệu đèn của xe cơ giới, xe nào vi phạm quy tắc giao thông?',
    fin: 'Đáp án: Cả hai xe (bật xi-nhan rẽ trái/phải trái với biển hiệu lệnh bắt buộc đi thẳng) ✔',
    veh: [
      { type: 'blue', name: 'Xe con', arm: 'SW', to: 'NW', st: -12.2, r0: 1.8, blinkL: 1, rank: 0.3, m: 'x', noArrow: 1 },
      { type: 'moto', name: 'Xe mô tô', arm: 'SW', to: 'SE', st: -8.2, r0: 2.9, blinkR: 1, rank: 0, m: 'x', noArrow: 1 }
    ]
  },
  560: {
    hw: 9, cam: [30, 30, 30, 0, 0, 0], zf: 0.9,
    title: 'Các xe đi theo hướng mũi tên, xe nào vi phạm quy tắc giao thông?',
    fin: 'Đáp án: Xe tải (rẽ trái từ làn đi thẳng khi đèn rẽ trái đỏ) ✔',
    lights: [{ arm: 'SW', gantry: 1, cols: [RED, GR, GR], glyphs: gl }, { arm: 'NE', gantry: 1, cols: [GR, GR, RED], glyphs: gl }],
    veh: [
      { type: 'bus', arm: 'SW', to: 'NW', r0: 1.5, m: 'v', still: 1, noArrow: 1 },
      { type: 'truck', arm: 'SW', to: 'NW', r0: 4.5, xr: 4.5, m: 'x', rank: 1 },
      { type: 'blue', name: 'Xe con', arm: 'SW', to: 'SE', r0: 7.5, xr: 7.5, m: 'v', rank: 0 },
      { type: 'truck', arm: 'NE', to: 'SW', r0: 7.5, m: 'v', rank: 0.3 },
      { type: 'blue', name: 'Xe con', arm: 'NE', to: 'SW', r0: 4.5, m: 'v', rank: 0.5 },
      { type: 'moto', arm: 'NE', to: 'SE', r0: 1.5, still: 1, noArrow: 1 }
    ]
  },
  561: {
    hw: 9, cam: [30, 30, 30, 0, 0, 0], zf: 0.9,
    title: 'Các xe đi theo hướng mũi tên, những xe nào vi phạm quy tắc giao thông?',
    fin: 'Đáp án: Xe khách, xe tải đi sai hướng tín hiệu đèn ✔',
    lights: [{ arm: 'SW', gantry: 1, cols: [GR, RED, GR], glyphs: gl }, { arm: 'NE', gantry: 1, cols: [GR, RED, GR], glyphs: gl }],
    veh: [
      { type: 'bus', arm: 'SW', to: 'NE', r0: 1.5, m: 'x', rank: 1 },
      { type: 'truck', arm: 'SW', to: 'NW', r0: 4.5, xr: 4.5, m: 'x', rank: 2.2 },
      { type: 'blue', name: 'Xe con', arm: 'SW', to: 'SE', r0: 7.5, xr: 7.5, m: 'v', rank: 0 },
      { type: 'moto', arm: 'NE', to: 'NW', r0: 7.5, xr: 7.5, m: 'v', rank: 0.2 },
      { type: 'moto', arm: 'NE', to: 'SW', r0: 4.5, still: 1, noArrow: 1 }
    ]
  },
  562: {
    hw: 9, cam: [30, 30, 30, 0, 0, 0], zf: 0.9,
    title: 'Các xe đi theo hướng mũi tên, xe nào vi phạm quy tắc giao thông?',
    fin: 'Đáp án: Xe tải, xe khách, xe mô tô (vượt đèn đỏ đi thẳng) ✔',
    lights: [{ arm: 'SW', gantry: 1, cols: [GR, RED, GR], glyphs: gl }, { arm: 'NE', gantry: 1, cols: [GR, RED, GR], glyphs: gl }],
    veh: [
      { type: 'bus', arm: 'SW', to: 'NE', r0: 1.5, m: 'x', rank: 1 },
      { type: 'truck', arm: 'SW', to: 'NE', r0: 4.5, m: 'x', rank: 1.3 },
      { type: 'blue', name: 'Xe con', arm: 'SW', to: 'SE', r0: 7.5, xr: 7.5, m: 'v', rank: 0 },
      { type: 'moto', arm: 'NE', to: 'SW', r0: 4.5, m: 'x', rank: 1.6 }
    ]
  },
  563: {
    hw: 9, cam: [30, 30, 30, 0, 0, 0], zf: 0.9,
    title: 'Các xe đi theo hướng mũi tên, xe nào vi phạm quy tắc giao thông?',
    fin: 'Đáp án: Xe khách, xe tải ✔',
    lights: [{ arm: 'SW', gantry: 1, cols: [RED, GR, RED], glyphs: gl }, { arm: 'NE', gantry: 1, cols: [RED, GR, RED], glyphs: gl }],
    veh: [
      { type: 'bus', arm: 'SW', to: 'NE', r0: 1.5, m: 'x', rank: 1 },
      { type: 'truck', arm: 'SW', to: 'NW', r0: 4.5, xr: 4.5, m: 'x', rank: 2.0 },
      { type: 'truck', arm: 'NE', to: 'SE', r0: 7.5, xr: 4.5, m: 'x', rank: 3.2 },
      { type: 'blue', name: 'Xe con', arm: 'NE', to: 'SW', r0: 4.5, m: 'v', rank: 0 }
    ]
  },
  564: C({
    arms: ['SW', 'NE'],
    title: 'Để tránh xe phía trước bị hỏng đột xuất trên đường, người lái xe phải làm gì?',
    fin: 'Đáp án: Quan sát trước-sau, đủ điều kiện an toàn, bật tín hiệu rồi vượt ✔',
    opts: [{ tr: [[-10.5, 1.9], [-7.2, -1.8], [6, -1.8], [12, 1.9], [34, 1.9]] }],
    veh: [
      { type: 'carCyan', name: 'Xe hỏng', arm: 'SW', park: [-2.0, 2.2], m: 'x' },
      { type: 'ped', arm: 'SW', park: [-2.2, 4.9], noBadge: 1 },
      { type: 'ped2', arm: 'SW', park: [-4.5, 5.2], noBadge: 1 }
    ]
  }),
  565: {
    hw: 9, cam: [30, 30, 30, 0, 0, 0], zf: 0.9,
    title: 'Các xe đi theo hướng mũi tên, xe nào chấp hành đúng quy tắc giao thông?',
    fin: 'Đáp án: Xe khách, xe mô tô ✔',
    lights: [{ arm: 'SW', gantry: 1, cols: [GR, RED, RED], glyphs: gl }, { arm: 'NE', gantry: 1, cols: [RED, RED, GR], glyphs: gl }],
    veh: [
      { type: 'bus', arm: 'SW', to: 'NW', r0: 1.5, m: 'v', rank: 0 },
      { type: 'truck', arm: 'SW', to: 'NE', r0: 4.5, m: 'x', still: 1 },
      { type: 'blue', name: 'Xe con', arm: 'SW', to: 'SE', r0: 7.5, xr: 7.5, m: 'x', still: 1 },
      { type: 'truck', arm: 'NE', to: 'NW', r0: 7.5, xr: 7.5, m: 'x', still: 1 },
      { type: 'blue', name: 'Xe con', arm: 'NE', to: 'SW', r0: 4.5, m: 'x', still: 1 },
      { type: 'moto', arm: 'NE', to: 'SE', r0: 1.5, m: 'v', rank: 0.4 }
    ]
  },
  566: {
    arms: ['SW', 'NE'], hw: 9, cl: 'dbl', busLane: 1,
    cam: [32, 28, 32, 0, 0, 2], zf: 0.92,
    title: 'Trong hình dưới, những xe nào vi phạm quy tắc giao thông?',
    fin: 'Đáp án: Xe tải (D) đi vào làn xe buýt, xe con (B) đè vạch đôi ✔',
    veh: [
      { type: 'car4', name: 'Xe con (C)', arm: 'SW', tr: [[-24, 1.6], [-15, 1.6], [38, 1.6]], rank: 0, m: 'v' },
      { type: 'car', name: 'Xe con (B)', arm: 'SW', tr: [[-15, 0.0], [-6, 0.0], [38, 0.0]], rank: 0, m: 'x' },
      { type: 'car3', name: 'Xe con (A)', arm: 'SW', tr: [[-5, 1.6], [4, 1.6], [42, 1.6]], rank: 0, m: 'v' },
      { type: 'carCyan', name: 'Xe con (E)', arm: 'SW', tr: [[-8, 4.5], [1, 4.5], [42, 4.5]], rank: 0, m: 'v' },
      { type: 'truck', name: 'Xe tải (D)', arm: 'SW', tr: [[-22, 7.5], [-12, 7.5], [38, 7.5]], rank: 0, m: 'x' },
      { type: 'busW', name: 'Xe buýt (G)', arm: 'SW', tr: [[2, 7.5], [12, 7.5], [46, 7.5]], rank: 0, m: 'v' }
    ]
  },
  567: C({
    signs: { SW: ['give', 'pTL'] }, order: 1, egoRank: 2,
    title: 'Các xe đi theo thứ tự nào là đúng quy tắc giao thông đường bộ?',
    fin: 'Đáp án: Xe mô tô → xe con → xe của bạn (gặp biển nhường đường) ✔',
    opts: [{ to: 'NE' }],
    veh: [{ type: 'moto', arm: 'NW', to: 'NE', rank: 0 }, { type: 'blue', arm: 'SE', to: 'NW', rank: 1 }]
  }),
  568: C({
    arms: ['SW', 'NE', 'SE'], order: 1, egoRank: 1,
    title: 'Các xe đi theo thứ tự nào là đúng quy tắc giao thông đường bộ?',
    fin: 'Đáp án: Xe con → xe của bạn → xe mô tô ✔',
    opts: [{ to: 'NE' }],
    veh: [{ type: 'sed', arm: 'SE', to: 'NE', rank: 0 }, { type: 'moto', arm: 'NE', to: 'SE', rank: 2 }]
  }),
  569: C({
    lights: [{ arm: 'SW', c: 'r' }, { arm: 'NE', c: 'r' }, { arm: 'SE', c: 'g' }, { arm: 'NW', c: 'g' }],
    egoBlinkR: 1, cam: [7.8, 12.5, 29.5, 3.4, 0.8, 4.0], zf: 0.9,
    title: 'Xe nào phải dừng lại trong trường hợp này?',
    fin: 'Đáp án: Xe con (đèn đỏ) phải dừng; xe của bạn rẽ phải theo nhánh rẽ riêng ✔',
    hoMep: { SW: { s: 1, den: 18 }, SE: { s: -1, den: 18 } },
    extra: g => {
      /* nhánh rẽ phải riêng: cùng mặt nhựa, vỉa hè, vạch mép như đường thường + đảo dẫn hướng tam giác */
      const hw = 3.8, P = SLIP569();
      const lech = d => P.map(([x, z], i) => { /* d > 0: phía ngoài khúc cua */
        const [ax, az] = P[Math.max(0, i - 1)], [bx, bz] = P[Math.min(P.length - 1, i + 1)], L = Math.hypot(bx - ax, bz - az) || 1;
        return [x - (bz - az) / L * d, z + (bx - ax) / L * d];
      }).slice(1, -1);
      const kep = (ds, m) => ds.map(([x, z]) => [Math.max(m, x), Math.max(m, z)]);
      const manh = (pts, y, mat, o, day) => { /* mảng phẳng theo đa giác (x, z); o = cỡ ô lặp vân */
        const s = new THREE.Shape(); pts.forEach(([x, z], i) => s[i ? 'lineTo' : 'moveTo'](x, -z));
        const geo = day ? new THREE.ExtrudeGeometry(s, { depth: day, bevelEnabled: false }) : new THREE.ShapeGeometry(s);
        const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / o, uv.getY(i) / o);
        const m = new THREE.Mesh(geo, mat); m.rotation.x = -PI / 2; m.position.y = y; m.receiveShadow = true; g.add(m);
      };
      const mep = kep(lech(1.8), hw), ngoai = kep(lech(4.4), hw + 2.6), c = hw - 0.05;
      manh([[c, c], [c, 18], ...mep, [18, c]], 0.0405, asphaltMat(14, 14), 14);
      manh([...mep, ...ngoai.slice().reverse()], 0, sidewalkMat(22, 22), 22, 0.14);
      const vach = ds => { for (let i = 1; i < ds.length; i++) {
        const [x0, z0] = ds[i - 1], [x1, z1] = ds[i], L = Math.hypot(x1 - x0, z1 - z0);
        if (L > 0.05) box(g, 0.13, 0.008, L + 0.03, 0xffffff, (x0 + x1) / 2, 0.048, (z0 + z1) / 2).rotation.y = Math.atan2(x1 - x0, z1 - z0);
      } };
      vach(kep(lech(1.64), hw - 0.16));
      vach(lech(-1.64).filter(([x, z]) => x > hw && z > hw));
      const sh = new THREE.Shape(); sh.moveTo(4.4, -4.4); sh.lineTo(4.4, -10); sh.lineTo(10, -4.4); sh.closePath();
      const kerb = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.3, bevelEnabled: false }), M(0xd9dde2)); kerb.rotation.x = -PI / 2; g.add(kerb);
      const co = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.34, bevelEnabled: false }), M(0x6fae4f)); co.rotation.x = -PI / 2; co.scale.set(0.93, 0.93, 1); co.position.set(0.45, 0, 0.45); g.add(co);
    },
    opts: [{ tr: SLIP569().map(([x, z]) => [-z, x]) }],
    ego: { type: 'ego', name: 'Xe của bạn', arm: 'SW', st: -22.5 },
    veh: [{ type: 'car3', name: 'Xe con', arm: 'SW', to: 'NE', st: -9.0, still: 1, noArrow: 1, m: 'x' }]
  }),
  570: C({
    hw: 5.4, solidApproach: 1,
    cam: [5.4, 13.4, 28.8, 1.5, 0.8, 3.5], zf: 0.88,
    lights: [{ arm: 'SW', c: 'gg' }, { arm: 'NE', c: 'g' }, { arm: 'SE', c: 'r' }, { arm: 'NW', c: 'r' }],
    title: 'Xe của bạn được đi theo hướng nào trong trường hợp này?',
    fin: 'Đáp án: Đi thẳng, rẽ trái (đang ở làn mũi tên thẳng + rẽ trái) ✔',
    extra: g => { ra(g, 1.35, 11.4, 'SL'); ra(g, 4.05, 11.4, 'R'); },
    ego: { type: 'ego', name: 'Xe của bạn', arm: 'SW', r0: 1.35, st: -16.8 },
    opts: [{ n: 1, to: 'NE', xr: 1.5 }, { n: 2, to: 'NW', xr: 1.8 }, { n: 3, to: 'SE', xr: 4.0 }],
    ok: [1, 2], veh: []
  }),
  571: C({
    hw: 5.4, solidApproach: 1, egoStill: 1, noEgoArrow: 1,
    cam: [5.4, 13.4, 28.8, 1.5, 0.8, 3.5], zf: 0.88,
    lights: [{ arm: 'SW', c: 'rg' }, { arm: 'NE', c: 'r' }, { arm: 'SE', c: 'g' }, { arm: 'NW', c: 'g' }],
    title: 'Xe của bạn được đi theo hướng nào trong trường hợp này?',
    fin: 'Đáp án: Dừng lại trước vạch dừng và đi thẳng hoặc rẽ trái khi đèn xanh ✔',
    extra: g => { ra(g, 1.35, 11.4, 'SL'); ra(g, 4.05, 11.4, 'R'); },
    ego: { type: 'ego', name: 'Xe của bạn', arm: 'SW', r0: 1.35, st: -16.8 },
    opts: [{ tr: [[-16.8, 1.35], [-14.2, 1.35]] }],
    veh: []
  }),
  572: C({
    signs: { SW: 'bikeLane' }, egoRank: 2, egoBlinkR: 1,
    title: 'Bạn xử lý như thế nào trong trường hợp này?',
    fin: 'Đáp án: Giảm tốc độ, rẽ phải sau xe tải và xe đạp ✔',
    opts: [{ to: 'SE' }],
    veh: [{ type: 'blueT', arm: 'NW', to: 'SE', rank: 0 }, { type: 'cyc', arm: 'SW', to: 'NE', r0: 3.3, st: -7.2, rank: 1 }]
  }),
  573: C({
    egoRank: 2, egoBlinkR: 1,
    ego: { type: 'ego', name: 'Xe của bạn', arm: 'SW', st: -14.5 },
    title: 'Bạn xử lý như thế nào trong trường hợp này?',
    fin: 'Đáp án: Giảm tốc độ, nhường người đi bộ, rẽ phải sau xe con màu xanh ✔',
    opts: [{ to: 'SE' }],
    veh: [
      { type: 'ped', arm: 'SE', tr: [[-5.6, -4.4], [-5.6, 4.4]], sp: 1.6, rank: 0, noArrow: 1 },
      { type: 'ped2', arm: 'SE', tr: [[-5.2, 4.4], [-5.2, -4.4]], sp: 1.6, rank: 0.3, noArrow: 1, noBadge: 1 },
      { type: 'blue', name: 'Xe con xanh', arm: 'SW', to: 'SE', st: -7.5, rank: 1 }
    ]
  }),
  574: C({
    signs: { SW: 'stop', NE: 'stop' }, egoRank: 2, egoBlinkL: 1,
    title: 'Bạn xử lý như thế nào trong trường hợp này?',
    fin: 'Đáp án: Dừng trước biển STOP, nhường đường cho xe đạp và xe khách ✔',
    opts: [{ to: 'NW' }],
    veh: [{ type: 'cyc', arm: 'NW', to: 'SE', rank: 0 }, { type: 'bus', arm: 'NE', to: 'SW', rank: 1 }]
  }),
  575: C({
    arms: ['SW', 'NW', 'NE'],
    signs: { SW: 'warnSideL', NW: 'give' }, egoRank: 0,
    title: 'Xe nào phải nhường đường trong trường hợp này?',
    fin: 'Đáp án: Xe tải (từ đường nhánh ra) phải nhường đường ✔',
    opts: [{ to: 'NE' }],
    veh: [
      { type: 'car2', name: 'Xe con', arm: 'NE', to: 'SW', rank: 0, m: 'v' },
      { type: 'vanW', name: 'Xe tải', arm: 'NW', to: 'NE', rank: 1, m: 'x' }
    ]
  }),
  576: C({
    arms: ['SW', 'NE'], cl: 'dash', egoStill: 1, noEgoArrow: 1,
    ego: { type: 'ego', name: 'Xe của bạn', arm: 'SW', st: -12.5 },
    title: 'Xe nào phải nhường đường trong trường hợp này?',
    fin: 'Đáp án: Xe của bạn (có chướng ngại vật phía trước) phải nhường xe ngược chiều ✔',
    opts: [{ tr: [[-12.5, 1.9], [-8.2, 1.9]] }],
    veh: [
      { type: 'vanB', arm: 'SW', park: [-2.5, 2.5], name: 'Xe tải đỗ' },
      { type: 'car2', name: 'Xe ngược chiều', arm: 'NE', tr: [[-28, 1.9], [28, 1.9]], rank: 0, m: 'v' }
    ]
  }),
  577: C({
    arms: ['SW', 'NE'], noEgoArrow: 1, egoSp: 3.1,
    ego: { type: 'ego', name: 'Xe của bạn', arm: 'SW', st: -14.5 },
    title: 'Bạn xử lý như thế nào khi lái xe ô tô vượt qua đoàn người đi xe đạp có tổ chức?',
    fin: 'Đáp án: Không được vượt đoàn người đi xe đạp có tổ chức ✔',
    opts: [{ tr: [[-14.5, 1.9], [10, 1.9]] }],
    veh: [
      { type: 'cyc', arm: 'SW', tr: [[-1.5, 2.0], [50, 2.0]], sp: 3.5, rank: 0, noArrow: 1 },
      { type: 'cyc', arm: 'SW', tr: [[-3.5, 3.0], [50, 3.0]], sp: 3.5, rank: 0, noArrow: 1, noBadge: 1 },
      { type: 'cyc', arm: 'SW', tr: [[-5.2, 2.0], [50, 2.0]], sp: 3.5, rank: 0, noArrow: 1, noBadge: 1 }
    ]
  }),
  578: C({
    arms: ['SW', 'NE'], hw: 5.4, egoStill: 1, noEgoArrow: 1,
    ego: { type: 'ego', name: 'Xe của bạn', arm: 'SW', r0: 3.8, st: -13.5 },
    title: 'Phía trước có một xe đang lùi vào nơi đỗ, xe con phía trước đang chuyển sang làn trái, bạn xử lý thế nào?',
    fin: 'Đáp án: Ý 1 và ý 2 — chuyển làn trái nếu an toàn; nếu có xe xin vượt thì giảm tốc, ở lại làn ✔',
    opts: [{ tr: [[-13.5, 3.8], [-8.5, 3.8]] }],
    veh: [
      { type: 'vanR', name: 'Xe đang lùi', arm: 'SW', tr: [[7.5, 3.8], [5.0, 4.4], [2.5, 5.4]], rev: 1, sp: 1.5, rank: 0, noArrow: 1 },
      { type: 'sed', name: 'Xe con', arm: 'SW', tr: [[-4.5, 3.8], [-1.0, 1.2], [52, 1.2]], blinkL: 1, sp: 5.2, rank: 0, noArrow: 1 }
    ]
  }),
  579: C({
    arms: ['SW', 'NE'], hw: 5.2, egoStill: 1, noEgoArrow: 1,
    ego: { type: 'ego', name: 'Xe của bạn', arm: 'SW', r0: 2.0, st: -12.5 },
    title: 'Bạn xử lý như thế nào khi xe phía trước đang lùi ra khỏi nơi đỗ?',
    fin: 'Đáp án: Giảm tốc độ, dừng lại nhường đường ✔',
    opts: [{ tr: [[-12.5, 2.0], [-8.8, 2.0]] }],
    veh: [
      { type: 'vanW', arm: 'SW', park: [11.0, 4.6], noBadge: 1 },
      { type: 'vanR', name: 'Xe lùi ra', arm: 'SW', tr: [[2.5, 4.6], [0.5, 3.2], [-1.5, 2.0]], rev: 1, sp: 1.5, rank: 0, m: 'v', noArrow: 1 }
    ]
  }),
  580: C({
    arms: ['SW', 'NE'],
    ego: { type: 'ego', name: 'Xe của bạn', arm: 'SW', r0: 1.9, st: -12.5 },
    title: 'Phía trước có một xe màu xanh đang vượt xe màu vàng trên làn đường của bạn, bạn xử lý như thế nào?',
    fin: 'Đáp án: Phanh xe giảm tốc độ và đi sát lề đường bên phải ✔',
    opts: [{ tr: [[-12.5, 1.9], [-7.5, 2.9], [-2.5, 3.1]] }],
    veh: [
      { type: 'car4', name: 'Xe vàng', arm: 'NE', tr: [[-34, 1.9], [28, 1.9]], sp: 4.5, rank: 0, noArrow: 1 },
      { type: 'sed', name: 'Xe xanh', arm: 'NE', tr: [[-28, 1.9], [-20, -1.7], [-6, -1.7], [4, 1.9], [30, 1.9]], sp: 7.2, rank: 0, m: 'x', noArrow: 1 }
    ]
  }),
  581: C({
    arms: ['SW', 'NE'], hw: 5.4, egoStill: 1, noEgoArrow: 1,
    ego: { type: 'ego', name: 'Xe của bạn', arm: 'SW', r0: 1.5, st: -12.5 },
    title: 'Xe tải phía trước có tín hiệu xin chuyển làn đường, bạn xử lý như thế nào?',
    fin: 'Đáp án: Phanh xe giảm tốc độ chờ xe tải phía trước chuyển làn đường ✔',
    opts: [{ tr: [[-12.5, 1.5], [-8.0, 1.5]] }],
    veh: [{ type: 'vanW', arm: 'SW', tr: [[-3.5, 3.9], [4, 3.2], [12, 1.5], [52, 1.5]], blinkL: 1, sp: 4.2, rank: 0, m: 'v', noArrow: 1 }]
  }),
  582: C({
    signs: { SW: 'give' },
    title: 'Bạn xử lý như thế nào trong trường hợp này?',
    fin: 'Đáp án: Giảm tốc độ và đi thẳng qua ngã tư ✔',
    opts: [{ to: 'NE' }], veh: []
  }),
  583: C({
    order: 1, egoRank: 2, egoBlinkL: 1,
    title: 'Các xe đi theo thứ tự nào là đúng quy tắc giao thông đường bộ?',
    fin: 'Đáp án: Xe đạp → xe mô tô → xe của bạn ✔',
    opts: [{ to: 'NW' }],
    veh: [{ type: 'cyc', arm: 'NE', to: 'SW', rank: 0 }, { type: 'moto', arm: 'SE', to: 'NW', rank: 1 }]
  }),
  584: C({
    signs: { SW: ['prio', 'pSL'] }, order: 1, egoRank: 0, egoBlinkL: 1,
    title: 'Các xe đi theo thứ tự nào là đúng quy tắc giao thông đường bộ?',
    fin: 'Đáp án: Xe của bạn → xe con → xe tải ✔',
    opts: [{ to: 'NW' }],
    veh: [{ type: 'car2', name: 'Xe con', arm: 'NE', to: 'SW', rank: 1 }, { type: 'blueT', arm: 'SE', to: 'SW', rank: 2 }]
  }),
  585: C({
    signs: { SW: ['give', 'pTL'] }, egoRank: 1,
    title: 'Xe nào phải nhường đường trong trường hợp này?',
    fin: 'Đáp án: Xe của bạn phải nhường đường (gặp biển nhường đường) ✔',
    opts: [{ to: 'NE' }],
    veh: [{ type: 'blue', name: 'Xe con', arm: 'NW', to: 'NE', rank: 0, m: 'v' }]
  }),
  586: C({
    arms: ['SW', 'NE'], cl: 'solid', signT: -4.5, signs: { SW: 'yieldOpp' }, egoStill: 1, noEgoArrow: 1,
    ego: { type: 'ego', name: 'Xe của bạn', arm: 'SW', st: -12.0 },
    title: 'Xe nào phải nhường đường trong trường hợp này?',
    fin: 'Đáp án: Xe của bạn phải nhường xe đi ngược chiều (qua gầm cầu hẹp) ✔',
    extra: g => {
      box(g, 5.5, 6.8, 6, 0xa8553a, 6.6, 3.4, -14);
      box(g, 5.5, 6.8, 6, 0xa8553a, -6.6, 3.4, -14);
      box(g, 19, 1.4, 6.4, 0x2f487a, 0, 7.2, -14);
      [-1, 1].forEach(s => {
        for (let i = 0; i < 6; i++) box(g, 0.45, 0.9, 0.45, i % 2 ? 0xf5f5f5 : 0xd32020, s * 3.9, 0.55 + i * 0.95, -11.1);
      });
    },
    opts: [{ tr: [[-8.6, 1.9], [-4.5, 1.9]] }],
    veh: [{ type: 'car2', name: 'Xe ngược chiều', arm: 'NE', tr: [[-32, 1.6], [-15, 0.3], [-4, 0.5], [22, 1.9]], rank: 0, m: 'v' }]
  }),
  587: C({
    arms: ['SW', 'NE'], zebra: 1, zebraT: -1.8, signT: -4.8, signs: { SW: 'pedX' }, egoRank: 1,
    ego: { type: 'ego', name: 'Xe của bạn', arm: 'SW', st: -11.5 },
    title: 'Bạn xử lý như thế nào trong trường hợp này?',
    fin: 'Đáp án: Giảm tốc độ, để người đi bộ sang đường trước rồi mới đi qua vạch ✔',
    opts: [{ tr: [[-11.5, 1.9], [28, 1.9]] }],
    veh: [
      { type: 'ped', arm: 'SW', tr: [[-1.8, -4.4], [-1.8, 4.4]], sp: 1.5, rank: 0, noArrow: 1 },
      { type: 'ped2', arm: 'SW', tr: [[-1.4, -5.0], [-1.4, 4.4]], sp: 1.5, rank: 0.4, noArrow: 1, noBadge: 1 }
    ]
  }),
  588: C({
    cl: 'dbl', signs: { SW: 'prioMain' }, egoRank: 0, egoBlinkL: 1,
    title: 'Xe nào được đi trước trong trường hợp này?',
    fin: 'Đáp án: Xe của bạn được quyền đi trước (đi trên đường ưu tiên) ✔',
    opts: [{ to: 'NW' }],
    veh: [{ type: 'car5', name: 'Xe con', arm: 'SE', to: 'NW', rank: 1, m: 'x' }]
  }),
  589: C({
    order: 1, egoRank: 2, egoBlinkL: 1, hw: 4.6,
    extra: g => {
      /* đường đôi: dải phân cách giữa có cỏ trên đường của xe bạn và đường đối diện */
      [[1, 5.6, 40], [-1, 5.6, 40]].forEach(([sg, a, b]) => {
        const L = b - a, zc = sg * (a + b) / 2;
        box(g, 1.3, 0.22, L, 0xd9dde2, 0, 0.11, zc);
        box(g, 1.0, 0.26, L - 0.3, 0x6fae4f, 0, 0.14, zc);
      });
    },
    title: 'Các xe đi theo thứ tự nào là đúng quy tắc giao thông đường bộ?',
    fin: 'Đáp án: Xe tải → xe con → xe của bạn ✔',
    opts: [{ to: 'NW' }],
    veh: [{ type: 'blueT', arm: 'NE', to: 'SW', rank: 0 }, { type: 'car5', arm: 'SE', to: 'NW', rank: 1 }]
  }),
  590: C({
    arms: ['SW', 'NE'], cl: 'solid',
    ego: { type: 'ego', name: 'Xe của bạn', arm: 'SW', st: -11.5 },
    title: 'Bạn xử lý như thế nào trong trường hợp này? (đường cong khuất tầm nhìn)',
    fin: 'Đáp án: Giảm tốc độ, cho xe đi sát phần đường bên phải ✔',
    opts: [{ tr: [[-11.5, 1.9], [-3, 2.7], [6, 2.9], [18, 2.9]] }], veh: []
  }),
  591: C({
    lights: [{ arm: 'SW', c: 'g' }, { arm: 'NE', c: 'g' }, { arm: 'SE', c: 'r' }, { arm: 'NW', c: 'r' }],
    egoRank: 1, egoBlinkL: 1,
    title: 'Xe nào được đi trước trong trường hợp này?',
    fin: 'Đáp án: Xe tải (đi thẳng) đi trước, xe của bạn rẽ trái nhường đường ✔',
    opts: [{ to: 'NW' }],
    veh: [{ type: 'vanR', name: 'Xe tải', arm: 'NE', to: 'SW', rank: 0, m: 'v' }]
  }),
  592: {
    arms: ['SW', 'NE'], stopLine: 1, stopT: -5.5, signT: -4.2, signs: { SW: 'railW' },
    cam: [16, 18, 18, 0, 0, -1], zf: 0.95,
    title: 'Xe nào dừng đúng theo quy tắc giao thông? (tàu hỏa đang đến)',
    fin: 'Đáp án: Xe con (dừng trước vạch 6m); xe mô tô dừng quá gần đường sắt ✔',
    extra: g => {
      railway(g, -1.5, 4.2);
      const cb = crossbuck(g, 5.4, 2.4, faceCam(5.4, 2.4));
      return t => {
        cb.userData.lamps.forEach((l, i) => { l.visible = Math.floor(t * 3.5 + i) % 2 === 0; });
      };
    },
    veh: [
      { type: 'blue', name: 'Xe con', arm: 'SW', park: [-8.3, 1.9], m: 'v' },
      { type: 'moto', name: 'Xe mô tô', arm: 'SW', park: [-3.8, 2.9], m: 'x' },
      { type: 'train', pts: () => [[-46, -1.5], [48, -1.5]], sp: 9.5, rank: 0, noArrow: 1 }
    ]
  },
  593: C({
    order: 1, egoRank: 0,
    title: 'Các xe đi theo thứ tự nào là đúng quy tắc giao thông đường bộ?',
    fin: 'Đáp án: Xe của bạn → xe tải → xe đạp ✔',
    opts: [{ to: 'NE' }],
    veh: [{ type: 'vanW', arm: 'NW', to: 'NE', rank: 1 }, { type: 'cyc', arm: 'NE', to: 'SE', rank: 2 }]
  }),
  594: C({
    arms: ['SW', 'NW', 'SE'], egoBlinkL: 1,
    cam: [2.6, 8.6, 31.5, 0.3, 0.8, 3.5], zf: 0.92,
    ego: { type: 'ego', name: 'Xe của bạn', arm: 'SW', st: -21.5 },
    title: 'Để điều khiển xe rẽ trái, bạn chọn hướng đi nào dưới đây?',
    fin: 'Đáp án: Hướng 1 (đi hết phần đường bên phải đến ngã ba rồi rẽ trái; hướng 2 rẽ sớm cán qua vạch vàng là sai) ✔',
    opts: [
      { n: 1, tr: [[-21.5, 1.9], [-12.0, 1.9], [-4.5, 1.9], [-0.4, 1.2], [1.9, -2.8], [1.9, -30]] },
      { n: 2, tr: [[-21.5, 1.9], [-18.2, 1.6], [-13.8, -1.7], [-5.2, -1.9], [-0.4, -3.2], [1.9, -7.2], [1.9, -30]] }
    ],
    optR: 25, tagAt: 0.28,
    ok: [1], veh: []
  }),
  595: C({
    arms: ['SW', 'NE'], night: 1, noEgoArrow: 1, egoSp: 3.6,
    ego: { type: 'ego', name: 'Xe của bạn', arm: 'SW', st: -13.5 },
    extra: g => {
      [-24, -10, 4, 18].forEach(z => {
        K.lamp(g, -5.8, z, 0);
        sph(g, 0.32, 0xfde68a, -4.6, 5.5, z, bas(0xfde68a));
      });
      sph(g, 1.5, 0xfef3c7, -14, 18, -38, bas(0xfef3c7));
    },
    title: 'Khi gặp xe ngược chiều bật đèn pha trong tình huống dưới đây, bạn xử lý như thế nào?',
    fin: 'Đáp án: Giữ nguyên đèn chiếu gần, giảm tốc độ, đi sau xe phía trước ✔',
    opts: [{ tr: [[-13.5, 1.9], [16, 1.9]] }],
    veh: [
      { type: 'car2', name: 'Xe phía trước', arm: 'SW', tr: [[-4.2, 1.9], [46, 1.9]], sp: 4.0, rank: 0, noArrow: 1 },
      { type: 'sed', name: 'Xe bật đèn pha', arm: 'NE', tr: [[-38, 1.9], [28, 1.9]], beam: 1, sp: 6.2, rank: 0, noArrow: 1 }
    ]
  }),
  596: C({
    arms: ['SW', 'NE'], stopLine: 1, stopT: -4.2, signT: -5.4, signs: { SW: 'railGate' }, egoStill: 1, noEgoArrow: 1,
    ego: { type: 'ego', name: 'Xe của bạn', arm: 'SW', st: -10.2 },
    title: 'Xe của bạn đang đến gần đường sắt, khi rào chắn đang dịch chuyển, bạn điều khiển xe thế nào?',
    fin: 'Đáp án: Dừng lại trước rào chắn một khoảng cách an toàn ✔',
    extra: g => {
      railway(g, -1.5, 4.2);
      const pvR = pivotedBarrier(g, 4.7, 2.2, 1, 4.6);
      const pvL = pivotedBarrier(g, -4.7, 2.2, -1, 4.6);
      const cb = crossbuck(g, 5.4, 3.4, 0);
      return t => {
        /* Cần chắn hạ mượt từ 0.65 rad xuống 0.15 rad */
        const ang = 0.65 - 0.50 * ss(clamp(t / 5.5, 0, 1));
        pvR.rotation.z = -ang;
        pvL.rotation.z = ang;
        cb.userData.lamps.forEach((l, i) => { l.visible = Math.floor(t * 3.5 + i) % 2 === 0; });
      };
    },
    opts: [{ tr: [[-10.2, 1.9], [-7.2, 1.9]] }],
    veh: [{ type: 'ped3', name: 'Gác chắn', arm: 'SW', tr: [[-0.6, -2.5], [-0.6, 3.8]], sp: 1.3, rank: 0, noArrow: 1 }]
  }),
  597: {
    arms: ['SW', 'NE'], hw: 6, cl: 'whiteDash', oneWay: 1,
    cam: [24, 26, 26, 0, 0, -10], zf: 0.95,
    title: 'Xe con màu đỏ nhập làn đường cao tốc theo hướng mũi tên là đúng hay sai?',
    fin: 'Đáp án: Sai (phải đi vào làn tăng tốc và nhường xe đang chạy trên cao tốc) ✔',
    extra: g => {
      /* Nhánh dẫn + làn tăng tốc song song bên phải cao tốc */
      const ramp = box(g, 4.2, 0.04, 24, AS, 10.2, 0.02, 14);
      ramp.rotation.y = 0.42;
      /* làn tăng tốc dài thêm một đoạn phía trên rồi mới thu hẹp nhập vào cao tốc */
      box(g, 3.4, 0.04, 44, AS, 7.6, 0.02, -14);
      const vat = box(g, 3.4, 0.04, 10, AS, 6.9, 0.021, -40.5); vat.rotation.y = -0.17;
      for (let z = 4; z >= -34; z -= 3.6) mark(g, 6.0, z, 0.14, 1.8, 0xffffff, 0.052);
    },
    veh: [
      { type: 'blue', name: 'Xe con', arm: 'SW', tr: [[-18, 3.0], [56, 3.0]], sp: 6.5, rank: 0, noArrow: 1 },
      { type: 'vanW', name: 'Xe tải', arm: 'SW', tr: [[-2, 3.0], [60, 3.0]], sp: 6.5, rank: 0, noArrow: 1 },
      { type: 'car2', name: 'Xe đỏ', pts: () => [[11.5, 17], [8.5, 10], [5.8, 4], [3.2, -2], [3.0, -26]], rank: 0.6, m: 'x' }
    ]
  },
  598: {
    arms: ['SW', 'NE'], hw: 4.2, cl: 'dash',
    cam: [24, 20, 26, 0, 0, 2], zf: 0.95,
    title: 'Xe con màu đỏ có được phép vượt khi xe con màu xanh đang vượt xe tải hay không?',
    fin: 'Đáp án: Không được vượt (xe phía trước đang vượt xe khác) ✔',
    veh: [
      { type: 'cont', arm: 'SW', tr: [[-1, 2.0], [70, 2.0]], sp: 3.6, rank: 0, noArrow: 1 },
      { type: 'carCyan', name: 'Xe xanh', arm: 'SW', tr: [[-15.5, 2.0], [-11, 2.0], [-7, -2.0], [32, -2.0], [40, 2.0], [74, 2.0]], sp: 6.6, rank: 0 },
      { type: 'car2', name: 'Xe đỏ', arm: 'SW', tr: [[-24, 2.0], [-18, 2.0], [-14, -2.0], [-6, -2.0]], sp: 5.0, rank: 1.2, m: 'x', noArrow: 1 }
    ]
  },
  599: {
    arms: ['SW', 'NE'], hw: 4.2, cl: 'solidDash',
    cam: [24, 20, 26, 0, 0, 4], zf: 0.95,
    title: 'Xe con màu vàng vượt xe con màu đỏ là đúng quy tắc giao thông hay không?',
    fin: 'Đáp án: Đúng (phía xe vàng là vạch đứt, phía trước thông thoáng đủ an toàn để vượt) ✔',
    veh: [
      { type: 'car2', name: 'Xe con đỏ', arm: 'SW', tr: [[-18, 2.0], [50, 2.0]], sp: 3.4, rank: 0, noArrow: 1 },
      { type: 'car4', name: 'Xe con vàng', arm: 'SW', tr: [[-28, 2.0], [-22, 2.0], [-16, -2.0], [-2, -2.0], [5, 2.0], [56, 2.0]], sp: 6.6, rank: 0, m: 'v' },
      { type: 'carCyan', name: 'Xe ngược chiều', arm: 'NE', tr: [[-56, 2.0], [8, 2.0]], sp: 3.6, rank: 0, noArrow: 1 }
    ]
  },
  600: {
    hw: 6, noZebra: 1, cam: [26, 27, 36, -1, 0, 8], zf: 0.95,
    title: 'Xe container đang rẽ phải, xe con màu xanh và xe máy phía sau đi như thế nào để an toàn?',
    fin: 'Đáp án: Giảm tốc độ, chờ xe container rẽ xong rồi tiếp tục đi ✔',
    veh: [
      { type: 'cont', name: 'Xe container', arm: 'SW', tr: [[-7.6, 2.0], [-5.4, 2.2], ...bez([-5.4, 2.2], [-3.2, 2.4], [-3.2, 8.8], 12), [-3.2, 34]], blinkR: 1, sp: 3.4, rank: 0 },
      { type: 'blue', name: 'Xe con', arm: 'SW', park: [-21.2, 1.8], m: 'v' },
      { type: 'moto', name: 'Xe máy', arm: 'SW', park: [-19.2, 4.2], m: 'v' },
      { type: 'car2', name: 'Xe đỏ', arm: 'SE', park: [-12.8, 2.2], noBadge: 1 },
      { type: 'moto', arm: 'NE', park: [-11.5, 2.2], noBadge: 1 }
    ]
  }
};

for (const n in D) S[n] = scen(D[n], +n);

/* 590: đường đèo cong vòng phải, đồi che khuất tầm nhìn → giảm tốc, đi sát phần đường bên phải */
S[590] = g => {
  ground(g, 0x6f9a4a);
  const k = kit(g);
  const CC = [-14, 20, 30, 6, 0, -4], ZF = 0.9, CP = [0, 1, 2].map(i => CC[i + 3] + (CC[i] - CC[i + 3]) * ZF);
  const R = 15, W = 8, AS = 0x3a3e45;
  const flatM = (geo, col, y, x, z) => { const m = new THREE.Mesh(geo, M(col)); m.rotation.x = -PI / 2; m.position.set(x, y, z); g.add(m); return m; };
  /* mặt đường: đoạn thẳng → cung tròn vòng phải → đoạn thẳng */
  flatM(new THREE.PlaneGeometry(W, 34), AS, 0.03, 0, 17);
  flatM(new THREE.RingGeometry(R - W / 2, R + W / 2, 72, 1, PI / 2, PI / 2), AS, 0.03, R, 0);
  flatM(new THREE.PlaneGeometry(34, W), AS, 0.03, R + 17, -R);
  /* vạch: tim đường vàng liền, mép đường trắng */
  flatM(new THREE.PlaneGeometry(0.16, 34), 0xf2c200, 0.05, 0, 17);
  flatM(new THREE.RingGeometry(R - 0.08, R + 0.08, 72, 1, PI / 2, PI / 2), 0xf2c200, 0.05, R, 0);
  flatM(new THREE.PlaneGeometry(34, 0.16), 0xf2c200, 0.05, R + 17, -R);
  [-1, 1].forEach(s => {
    const e = W / 2 - 0.35;
    flatM(new THREE.PlaneGeometry(0.14, 34), 0xffffff, 0.05, s * e, 17);
    flatM(new THREE.RingGeometry(R + s * e - 0.07, R + s * e + 0.07, 72, 1, PI / 2, PI / 2), 0xffffff, 0.05, R, 0);
    flatM(new THREE.PlaneGeometry(34, 0.14), 0xffffff, 0.05, R + 17, -R + s * e);
  });
  /* đồi phía trong khúc cua che khuất tầm nhìn + cây */
  const h1 = sph(g, 7.2, 0x5b8a3c, R + 1.5, -1.2, -1.5); h1.scale.set(1, 0.85, 1);
  const h2 = sph(g, 5, 0x6a9a48, R - 2.5, -0.6, 3.2); h2.scale.set(1, 0.8, 1);
  for (let a = PI * 1.04; a <= PI * 1.47; a += PI * 0.07) { const r = R - W / 2 - 1.4; K.tree(g, R + Math.cos(a) * r, Math.sin(a) * r, 1.25); }
  [[6, 12], [5.5, 6], [-9, -6], [-11, 8], [30, -26], [24, -28]].forEach(([x, z]) => K.tree(g, x, z, 1.4));
  /* núi xa */
  [[-30, -40, 16], [0, -48, 20], [34, -46, 17]].forEach(([x, z, r]) => { const m = sph(g, r, 0x7d9a6a, x, -r * 0.45, z); m.scale.set(1.4, 0.7, 1); });
  /* biển báo chỗ ngoặt nguy hiểm vòng bên phải, đặt bên phải đường trước khúc cua */
  mkSignAt(g, 'curveR', W / 2 + 1.2, 9, Math.atan2(CP[0] - W / 2 - 1.2, CP[2] - 9));
  /* xe của bạn: giảm tốc, đi sát bên phải (phía trong khúc cua) */
  const ego = VF.ego ? VF.ego() : car(0x1e88e5); g.add(ego);
  const egoP = []; egoP.push([2.9, 30], [2.9, 10], [2.9, 0]);
  for (let a = PI; a <= PI * 1.5 + 1e-6; a += PI / 24) { const r = R - 2.9; egoP.push([R + Math.cos(a) * r, Math.sin(a) * r]); }
  egoP.push([R + 6, -R + 2.9], [R + 22, -R + 2.9]);
  redPath(g, egoP.slice(1), 0, 99);
  const bd = badge(g, 'Xe của bạn', '#0284c7'); bd.scale.setScalar(1.6);
  /* xe ngược chiều khuất sau đồi */
  const opp = truck('box', 0xc0392b); g.add(opp);
  const oppP = []; oppP.push([R + 26, -R - 2.3], [R, -R - 2.3]);
  for (let a = PI * 1.5; a >= PI - 1e-6; a -= PI / 24) { const r = R + 2.3; oppP.push([R + Math.cos(a) * r, Math.sin(a) * r]); }
  oppP.push([-2.3, 10], [-2.3, 36]);
  const keys = (P, t0, sp) => { const ks = [[0, P[0][0], P[0][1]]]; let t = t0; ks.push([t0, P[0][0], P[0][1]]); for (let i = 1; i < P.length; i++) { t += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]) / sp(i); ks.push([t, P[i][0], P[i][1]]); } return ks; };
  const eK = keys(egoP, 1.2, i => (i < 3 ? 5.5 : 3.2));
  const oK = keys(oppP, 2.2, () => 5.2);
  k.T('Đường cong khuất tầm nhìn: giảm tốc độ, đi sát phần đường bên phải', 0, 11, -4, 'warn', 12, 3.2, 9.5);
  k.T('Không lấn sang trái: xe ngược chiều có thể xuất hiện bất ngờ', 0, 11, -4, 'no', 12, 9.5, 14);
  const dur = Math.max(eK[eK.length - 1][0], oK[oK.length - 1][0]) + 1.5;
  k.T('Bạn xử lý như thế nào trong trường hợp này? (đường cong khuất tầm nhìn)', 0, 14, 0, 'info', 12, 0.15, 99);
  k.T('Đáp án: Giảm tốc độ, cho xe đi sát phần đường bên phải ✔', 0, 12, 1, 'ok', 12, Math.max(3.8, dur - 5), 99);
  return {
    cam: CC, zf: ZF, dur,
    update(t) {
      ego.userData.hd = undefined; follow(ego, eK, t, 0, false); ego.userData.hd = undefined;
      const e2 = eK.findIndex(q => q[0] > t); if (e2 > 0) { const a = eK[e2 - 1], b = eK[e2]; ego.rotation.y = Math.atan2(b[1] - a[1], b[2] - a[2]); }
      bd.position.set(ego.position.x, 3.4, ego.position.z); bd.lookAt(CP[0], CP[1], CP[2]);
      follow(opp, oK, t, 0, false);
      const o2 = oK.findIndex(q => q[0] > t); if (o2 > 0) { const a = oK[o2 - 1], b = oK[o2]; opp.rotation.y = Math.atan2(b[1] - a[1], b[2] - a[2]); }
      k.upd(t);
    }
  };
};

/* 352 / 353: biển giữ cự ly 8 m – biển phụ "↑800m↑" (phạm vi tác dụng, bắt đầu NGAY tại biển) và "200m" (khoảng cách tới nơi bắt đầu) */
const gapTex = (plate) => cv(256, 400, q => {
  q.beginPath(); q.arc(128, 128, 118, 0, PI * 2); q.fillStyle = '#fff'; q.fill();
  ring(q); q.fillStyle = '#111'; q.font = 'bold 54px sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('8 m', 128, 84);
  q.save(); q.translate(-6, 36); q.scale(0.42, 0.42); icoCar(q); q.restore();
  q.save(); q.translate(132, 36); q.scale(0.42, 0.42); q.translate(256, 0); q.scale(-1, 1); icoCar(q); q.restore();
  q.fillStyle = '#fff'; q.fillRect(26, 272, 204, 104); q.strokeStyle = '#111'; q.lineWidth = 9; q.strokeRect(26, 272, 204, 104);
  q.fillStyle = '#111'; q.font = 'bold 50px sans-serif'; q.fillText(plate === 800 ? '800m' : '200m', 128, 326);
  if (plate === 800) { arrow(q, 46, 360, 46, 288, '#111', 9); arrow(q, 210, 360, 210, 288, '#111', 9); }
  q.fillStyle = '#555'; q.fillRect(122, 246, 12, 26);
});
const gapScene = ans => g => {
  ground(g, 0x7fb069);
  const k = kit(g);
  const CC = [0, 13, 30, 0, 2, -6], ZF = 1, CP = [0, 1, 2].map(i => CC[i + 3] + (CC[i] - CC[i + 3]) * ZF);
  const ROW = [{ x: -4.2, plate: 800, n: 1 }, { x: 4.2, plate: 200, n: 2 }];
  const Z0 = 14, Z1 = -30, ZS = 8;          // đầu đường (gần), cuối đường (xa), vị trí biển
  const cars = [];
  ROW.forEach(r => {
    const L = Z0 - Z1, zm = (Z0 + Z1) / 2;
    box(g, 5.6, 0.04, L, 0x50545b, r.x, 0.02, zm);
    box(g, 0.14, 0.05, L, 0xffffff, r.x - 2.6, 0.05, zm); box(g, 0.14, 0.05, L, 0xffffff, r.x + 2.6, 0.05, zm);
    for (let z = Z0 - 1; z > Z1; z -= 3) box(g, 0.14, 0.05, 1.6, 0xf2c200, r.x, 0.05, z);
    /* vùng phải giữ cự ly (đỏ): biển 1 bắt đầu ngay tại biển, biển 2 bắt đầu sau 200 m */
    const za = r.plate === 800 ? ZS : ZS - 12;
    const zone = box(g, 2.4, 0.03, za - Z1, 0xe53935, r.x + 1.3, 0.065, (za + Z1) / 2);
    zone.material.transparent = true; zone.material.opacity = 0.55;
    if (r.plate === 200) {
      box(g, 2.6, 0.06, 0.25, 0xffffff, r.x + 1.3, 0.07, za);
      k.T('Còn 200 m mới bắt đầu', r.x + 0.5, 2.4, ZS - 4, 'info', 5.2, 2.2, 99);
      k.T('Bắt đầu giữ cự ly 8 m', r.x + 0.5, 2.4, za - 5, 'warn', 5.2, 4.5, 99);
    } else {
      k.T('Giữ cự ly 8 m suốt 800 m, ngay từ biển', r.x - 0.5, 2.4, ZS - 6, 'warn', 5.2, 2.2, 99);
    }
    /* biển: bên phải đường, quay về camera */
    const sx = r.x < 0 ? -0.95 : 0.95, sz = ZS + (r.x < 0 ? 0 : -3);
    const p = g3(); p.position.set(sx, 0, sz); p.rotation.y = Math.atan2(CP[0] - sx, CP[2] - sz); g.add(p);
    cyl(p, 0.07, 0.07, 3.2, 0x9aa1a9, 0, 1.6, 0);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 3.75), new THREE.MeshBasicMaterial({ map: gapTex(r.plate), transparent: true, side: THREE.DoubleSide }));
    f.position.set(0, 4.6, 0.06); p.add(f);
    const tg = numTag(r.n, ''); tg.position.set(sx, 7.2, sz); tg.lookAt(...CP); g.add(tg);
    const ok = numTag(r.n, r.n === ans ? 'v' : 'x'); ok.position.copy(tg.position); ok.lookAt(...CP); ok.visible = false; g.add(ok);
    /* hai xe giữ cự ly 8 m trong vùng đỏ */
    const a = car(0x9ca3af), b = car(0x1e88e5); g.add(a); g.add(b);
    const gap = box(g, 0.12, 0.05, 1, 0xffffff, r.x + 1.3, 0.12, 0);
    const gapLab = k.T('8 m', r.x + 1.3, 1.4, 0, 'ok', 2, 0, 99);
    cars.push({ a, b, x: r.x + 1.3, za, gap, gapLab, tg, ok });
  });
  k.T(ans === 1 ? 'Biển nào báo hiệu chiều dài đoạn đường phải giữ cự ly tối thiểu?' : 'Biển nào báo hiệu khoảng cách từ biển đến nơi cần giữ cự ly tối thiểu?', 0, 10, -24, 'info', 11, 0.15, 99);
  k.T(ans === 1 ? 'Đáp án: Biển 1 (↑800m↑ = chiều dài đoạn đường) ✔' : 'Đáp án: Biển 2 (200m = khoảng cách tới nơi bắt đầu) ✔', 0, 8, -24, 'ok', 11, 9, 99);
  return {
    cam: CC, zf: ZF, dur: 13,
    update(t) {
      cars.forEach(c => {
        const zb = Z0 - 1 - t * 2.6, za = zb - 6.2;
        [[c.a, za], [c.b, zb]].forEach(([o, z]) => { o.position.set(c.x, 0, z); o.rotation.y = PI; });
        const inZone = zb < c.za;
        c.gap.visible = inZone; c.gap.scale.z = 3.6; c.gap.position.z = (za + zb) / 2;
        c.gapLab.position.z = (za + zb) / 2;
        c.tg.visible = t < 9 || !window.__REV; c.ok.visible = t >= 9 && !!window.__REV; if (c.ok.visible) c.ok.lookAt(...CP);
      });
      k.upd(t);
      cars.forEach(c => { c.gapLab.visible = c.gap.visible; });
    }
  };
};
S[352] = gapScene(1);
S[353] = gapScene(2);
