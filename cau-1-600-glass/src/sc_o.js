import * as K from './kit.js';
import { kit } from './sc_a.js';
import { ambulance } from './sc_x.js';
import { applyBackdrop } from './themes.js';
import { SD, IM } from './signdata.js';
import { E } from './env_o.js';
import { KD2, EK2 } from './kd_p.js';
import { loadRealSignTex } from './realsign.js';
const { roadX, dashX, mark, THREE, PI, box, rbox, cyl, sph, car, truck, bus, moto, xichlo, cow, bike, person, walk, follow, asphalt, lerp, clamp, seg, ss, M } = K;
export const S = {};
const L = 3.6;

/* ---------- phương tiện chuẩn xác theo từng loại xe trong luật ---------- */
const g3 = () => new THREE.Group();
function tractor() {
  const g = g3();
  rbox(g, 1.55, 0.85, 2.5, 0x2e8b3c, 0, 1.0, 0.15, 0.1);
  rbox(g, 1.45, 1.15, 1.15, 0x1e6b2b, 0, 1.95, -0.35, 0.08);
  box(g, 1.36, 0.72, 0.05, 0xbfe6ff, 0, 2.02, 0.24);
  cyl(g, 0.07, 0.08, 1.05, 0x262a30, 0.55, 1.92, 0.85);
  [[-0.98, -0.85, 0.72, 0.42], [0.98, -0.85, 0.72, 0.42], [-0.82, 1.15, 0.42, 0.28], [0.82, 1.15, 0.42, 0.28]].forEach(([x, z, r, wd]) => {
    cyl(g, r, r, wd, 0x1c1e22, x, r, z, 0, PI / 2);
    cyl(g, r * 0.5, r * 0.5, wd + 0.02, 0xfacc15, x, r, z, 0, PI / 2);
  });
  return g;
}
function withTrailer(base) {
  const g = g3(); g.add(base);
  rbox(g, 2.1, 1.45, 4.2, 0x8a99a8, 0, 1.25, -4.7, 0.08);
  [-1.02, 1.02].forEach(x => {
    cyl(g, 0.45, 0.45, 0.3, 0x1c1e22, x, 0.45, -3.7, 0, PI / 2);
    cyl(g, 0.45, 0.45, 0.3, 0x1c1e22, x, 0.45, -5.7, 0, PI / 2);
  });
  box(g, 0.14, 0.14, 1.8, 0x475569, 0, 0.75, -2.2);
  return g;
}

const V = {
  car: () => car(0x3b82f6),
  taxi: () => { const c = car(0xf5c518); rbox(c, 0.76, 0.24, 0.36, 0xffffff, 0, 1.72, -0.05, 0.05); return c; },
  truck: () => truck('box', 0xd9622b),
  semi: () => truck('semi', 0x2f6fb0),
  hazmat: () => { const c = truck('tank', 0xd9622b); box(c, 0.05, 0.72, 0.72, 0xf97316, 1.18, 2.0, -0.5); box(c, 0.05, 0.72, 0.72, 0xf97316, -1.18, 2.0, -0.5); return c; },
  trailer: () => withTrailer(truck('box', 0x2f6fb0)),
  tractor,
  ttr: () => withTrailer(tractor()),
  moto: () => moto({ rider: 0xd04a2a }),
  moped: () => K.moped({ rider: 0x1e824c }),
  moto3: () => K.moto3(),
  cyclo: () => xichlo(),
  lam: () => K.xelam(),
  xlm: () => K.xeloimay(),
  cart: () => { const g = g3(); const c = cow(); c.scale.setScalar(0.8); c.position.z = 1.5; g.add(c); box(g, 1.35, 0.5, 1.85, 0xa06a3a, 0, 0.8, -0.6); [-0.72, 0.72].forEach(x => cyl(g, 0.45, 0.45, 0.12, 0x3b2f26, x, 0.45, -0.6, 0, PI / 2)); return g; },
  amb: () => ambulance(),
  bus: () => bus(0xe9a823),
  bike: () => bike(0x3a7bd5),
  person: () => person(0x2a7bd0, {}),
  car2: () => car(0xc0392b),
  car3: () => car(0x2e8b57),
};
const VN = {
  car: 'Ô tô con', taxi: 'Xe taxi', truck: 'Ô tô tải', semi: 'Ô tô sơ mi rơ moóc', hazmat: 'Xe chở hàng nguy hiểm',
  trailer: 'Ô tô kéo rơ moóc', tractor: 'Máy kéo', ttr: 'Máy kéo kéo rơ moóc',
  moto: 'Mô tô 2 bánh', moped: 'Xe gắn máy', moto3: 'Mô tô 3 bánh chở hàng',
  cyclo: 'Xe xích lô', lam: 'Xe lam', xlm: 'Xe xích lô máy', cart: 'Xe súc vật kéo',
  amb: 'Xe ưu tiên', bus: 'Ô tô khách', bike: 'Xe đạp', person: 'Người đi bộ'
};
const MV = { straight: 'đi vào', ot: 'vượt xe', left: 'rẽ trái', right: 'rẽ phải', uturn: 'quay đầu', park: 'đỗ xe', horn: 'bóp còi', night: 'đi vào (đêm, ≤ 70 km/h)', lim: 'đi qua' };

/* ---------- đường đi chuẩn làn & vạch dừng ---------- */
const D = 3.8;
function path(mv, r, o = {}) {
  if (o.round) return E.roundPath(4.6, 7);
  if (o.lc != null) return { k: [[0, -12, o.z != null ? o.z : L], [1.4, -4, o.z != null ? o.z : L], [2.6, 1.5, o.lc], [4.6, 12, o.lc]], ev: 2.2, dur: 4.8 };
  if (o.try) return { k: [[0, -12, L], [1.2, -4, L], [2.0, 0, 1.5], [2.8, 4, L], [4.4, 12, L]], ev: 2.0, dur: 4.8 };
  if (o.z != null) return { k: [[0, -12, o.z], [D + 0.6, 12, o.z]], ev: 2.0, dur: D + 0.8 };
  if (o.curb && mv === 'park') return { k: [[0, -12, L], [1.4, -3, L], [1.9, 0, 6.4], [D, 1.8, 7.7]], ev: 2.2, dur: D + 0.8 };
  if (o.q) return { k: [[0, -12, L], [2.0, -7.2, L], [D + 1.5, -6.2, L]], ev: 1.8, dur: D + 1.5 };
  if (o.cliffStop) return { k: [[0, -12, L], [2.2, 0.6, L], [D + 1.4, 0.6, L]], ev: 1.8, dur: D + 1.6 };
  if (o.curveS != null) {
    const s = o.curveS, R = 15.5, laneR = R - s * 3.4;
    const pts = [[0, -12, s * 3.4], [1.4, 1.5, s * 3.4]];
    for (let i = 1; i <= 8; i++) {
      const ang = (i / 8) * (PI * 0.46);
      pts.push([1.4 + i * 0.36, 1.5 + Math.sin(ang) * laneR, s * (R - Math.cos(ang) * laneR)]);
    }
    return { k: pts, ev: 2.0, dur: 4.5 };
  }
  if (o.rampUp != null) {
    const s = o.rampUp;
    return { k: [[0, -12, L], [1.4, 0.5, 5.8], [2.8, 5.2, 6.2 + s * 3.6], [4.2, 9.2, 6.2 + s * 7.2]], ev: 2.1, dur: 4.5, rampH: 1 };
  }
  if (o.shift != null) {
    const z0 = o.z0 != null ? o.z0 : L;
    return { k: [[0, -13, z0], [1.2, -3.5, z0], [2.1, 1.5, o.shift], [3.6, 10.5, o.shift], [4.6, 15, o.shift]], ev: 2.0, dur: 4.8 };
  }
  if (o.slip) return { k: [[0, -12, L], [1.2, -3, L], [1.7, 0, L + 1.1], [2.2, 3, L - 1.0], [2.7, 6, L + 0.9], [3.2, 9, L - 0.3], [3.9, 13, L]], ev: 1.4, dur: 4.3 };
  if (r === 'W' && mv !== 'straight') r = 'P';
  /* Dừng trước vạch dừng tại x = -4.9 (mũi xe ở -2.7, trước hẳn vạch dừng -2.2 / vạch đi bộ -0.8) */
  const stop = [[0, -12, L], [1.8, -4.9, L], [D + 1.5, -4.9, L]];
  const go = [[0, -12, L], [1.5, -4.9, L], [2.6, -4.9, L], [D + 1.4, 12, L]];
  if (r === 'W') return { k: [[0, -12, L], [1.6, -4, L], [3.0, 2.0, L], [D + 1.2, 12, L]], ev: 1.2, dur: D + 1.4 };
  if (r === 'S' && o.long) return { k: [[0, -12, L], [1.5, -4.9, L], [5.2, -4.9, L], [D + 3.6, 12, L]], ev: 1.6, dur: D + 3.8 };
  if (r === 'S') return { k: go, ev: 1.6, dur: D + 1.8 };
  if (r === 'B') {
    if (mv === 'park') return { k: [[0, -12, L], [1.5, -1, L], [2.3, 3.2, 5.7], [3.1, 5.6, 5.8], [3.9, 8.4, L], [D + 1.0, 13, L]], ev: 2.4, dur: D + 1.2 };
    if (mv === 'horn' || mv === 'night') return { k: [[0, -12, L], [D, 12, L]], ev: 1.6, dur: D + 0.6 };
    if (mv === 'left' || mv === 'right') return { k: [[0, -12, L], [1.7, 4.0, L], [D + 1.0, 4.0, L]], ev: 1.7, dur: D + 1.0 };
    return { k: stop, ev: 1.8, dur: D + 1.0 };
  }
  switch (mv) {
    /* Đường cắt ngang tâm x = 10.8 (rộng 7.6m: từ 7.0 đến 14.6):
       - Rẽ phải (+Z): vào đúng làn bên phải x = 9.0
       - Rẽ trái (-Z): qua tâm nút giao vào đúng làn bên phải x = 12.6
       - Quay đầu: vòng êm qua khe mở x = 4.2 sang làn ngược chiều z = -3.6 */
    case 'left': return { k: [[0, -12, L], [1.6, 6.2, L], [2.1, 10.5, 2.2], [2.5, 12.2, -0.5], [3.0, 12.6, -4.5], [D + 0.8, 12.6, -15]], ev: 2.2, dur: D + 1.0 };
    case 'right': return { k: [[0, -12, L], [1.6, 5.6, L], [2.1, 8.2, 4.8], [2.5, 8.9, 7.6], [3.0, 9.0, 11], [D + 0.8, 9.0, 17]], ev: 2.2, dur: D + 1.0 };
    case 'uturn': return { k: [[0, -12, L], [1.5, 1.5, L], [1.9, 3.8, 2.2], [2.25, 4.4, 0], [2.6, 3.8, -2.2], [3.0, 1.5, -L], [D + 0.8, -12, -L]], ev: 2.2, dur: D + 1.0 };
    case 'park': return { k: [[0, -12, L], [1.4, -3, L], [1.9, 0.2, 5.8], [D, 1.8, 6.0]], ev: 2.2, dur: D + 0.8 };
    case 'ot': return { k: [[0, -15, L], [0.8, -11, L], [1.4, -7.5, -L], [3.0, 9.5, -L], [3.6, 13.5, L], [D + 0.8, 17, L]], ev: 2.3, dur: D + 1.2, lead: [[0, -2.5, L], [D + 0.8, 4.5, L]] };
    default: return { k: [[0, -12, L], [D, 12, L]], ev: D * 0.55, dur: D + 0.6 };
  }
}
function pathBlockedOT() { return { k: [[0, -15, L], [1.5, -11.5, L], [D, -3.5, L]], ev: 1.8, dur: D + 1.0, lead: [[0, -3.0, L], [D, 8.5, L]] }; }

/* ---------- biển báo 3D đúng tỷ lệ thật, cắm cột dưới đất, KHÔNG phóng khổng lồ ---------- */
const tex = i => loadRealSignTex(i);
function plant(g, d, i) {
  const [w, h] = d.dims[i];
  /* Giới hạn cả chiều rộng tối đa (2.35m) LẪN chiều cao tối đa (2.65m) để biển dọc hẹp (như 470-472) không bao giờ cao vút tràn khung! */
  const sc = Math.min(2.35 / w, 2.65 / h);
  const wid = w * sc, ht = h * sc;
  const t = tex(d.imgs[i]), root = g3(), grp = g3(), py = 2.35 + ht / 2;

  /* Mặt sau kim loại mỏng thực tế */
  const bk = new THREE.Mesh(new THREE.PlaneGeometry(wid, ht), new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.5, color: 0x7c8490, metalness: 0.5, roughness: 0.5, side: THREE.DoubleSide }));
  bk.position.z = -0.025; grp.add(bk);
  const f = new THREE.Mesh(new THREE.PlaneGeometry(wid, ht), new THREE.MeshBasicMaterial({ map: t, alphaTest: 0.5 }));
  f.position.z = 0.015; grp.add(f);
  grp.position.y = py; root.add(grp);

  /* Cột biển sọc đỏ trắng cắm dưới đất chuẩn QCVN 41 */
  const poleH = py - ht * 0.15, segs = 6, sh = poleH / segs;
  for (let s = 0; s < segs; s++) {
    cyl(root, 0.068, 0.068, sh + 0.01, s % 2 ? 0xf8fafc : 0xd32020, 0, sh * (s + 0.5), -0.08);
  }
  cyl(root, 0.24, 0.3, 0.18, 0x94a3b8, 0, 0.09, -0.08);
  box(root, Math.min(0.45, wid * 0.5), 0.12, 0.06, 0x64748b, 0, py, -0.04);
  if (d.names.length > 1) {
    K.board(root, 'Biển ' + (i + 1), 0, 1.32, 0.06, 1.32, 0.46, '#0f172a', '#fde047', 0);
  }
  const hl = new THREE.Mesh(new THREE.RingGeometry(0.48, 0.72, 28), new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide }));
  hl.rotation.x = -PI / 2; hl.position.set(0, 0.05, -0.04); hl.visible = false; root.add(hl);
  root.userData = { grp, py, ht, wid, hl };
  g.add(root);
  return root;
}

/* ---------- cấu hình chuẩn xác câu 301–350 (khớp 100% đáp án & loại xe trong luật) ---------- */
const CFG = {
  301: 'car|straight|B,P,P',
  302: 'truck,trailer|straight|PP,BB,PB',
  303: 'tractor|straight|P,B,B',
  304: 'moto3|straight|B,B,P',
  305: 'moped|straight|P,P',
  306: 'moto|straight|B,P,P',
  307: 'moto|straight|B,P,P',
  308: 'car|ot|P,B,P',
  309: 'car|ot|P,B,P',
  310: 'truck|ot|P,B,B',
  311: 'truck|ot|B,B',
  312: 'car|ot|B,P',
  313: 'car|uturn|P,B',
  314: 'car|left|B,P',
  315: 'car|left|B,P',
  316: 'car|left|B,B',
  317: 'car,moto|right|BB,BB,BP',
  318: 'car,moto|left|BB,BB,BP',
  319: 'car|uturn+left+right|BPP,BBP,BPB',
  320: 'car|left+uturn|PB,BB,PB',
  321: 'taxi,car|straight|BB,BP',
  322: 'car|left|B,P',
  323: 'car|uturn|P,P',
  324: 'car|uturn+left|PB,PP',
  325: 'car|straight|B,B,P',
  326: 'car|straight|B,B,P',
  327: 'car|park|B,P,B',
  328: 'car|park|B,B,P',
  329: 'amb|straight|P,S,P',
  330: 'car,amb|straight|BP,SS',
  331: 'truck,hazmat|straight|BB,BB,PB',
  332: 'cyclo|straight|P,P,B',
  333: 'lam,xlm|straight|BP,PB,PP',
  334: 'cart|straight|B',
  335: 'car|night|P',
  336: 'amb|lim|B,B,B',
  337: 'truck|lim|PB,PB,PB',
  338: 'truck|lim|PB,PB,PB',
  339: 'truck|lim|PB,PB,PB',
  340: 'ttr|straight|B,B',
  341: 'truck|straight|P,P,B',
  342: 'truck|straight|P,P,B',
  343: 'tractor|straight|P,B,B',
  344: 'moto3|left+right|BB',
  345: 'moto,moto3|left+right|BBBB',
  346: 'car,moto|left+right|BBBB',
  347: 'car|horn|B',
  348: 'car|horn|B',
  349: 'moto|straight|P,B,P',
  350: 'moto|straight|P,B,P',
};
const LIMN = [['Xe cao 3 m', 'Xe cao 4 m'], ['Xe nặng 6 t/trục', 'Xe nặng 8 t/trục'], ['Xe nặng 9 t', 'Xe nặng 12 t']];
const DAY = { 327: 'ngày CHẴN (vd 14)', 328: 'ngày LẺ (vd 15)' };
const wrapN = (s, m) => { const o = []; let c = ''; s.split(' ').forEach(w => { if ((c + ' ' + w).trim().length > m && c) { o.push(c); c = w; } else c = (c + ' ' + w).trim(); }); o.push(c); return o.join('\n'); };

const T_ = (v, ch, mv, txt, o) => [v, ch, mv, txt, o || {}];
const WARN_ = t => [T_('car', 'W', 'straight', t)];
const KD = {
  pC: [T_('car', 'B', 'straight', 'Ô tô: KHÔNG được đi vào (biển phụ ghi ô tô)'), T_('moto', 'P', 'straight', 'Mô tô: ĐƯỢC đi vào (không bị cấm)')],
  pM: [T_('moto', 'B', 'straight', 'Mô tô: KHÔNG được đi vào (biển phụ ghi mô tô)'), T_('car', 'P', 'straight', 'Ô tô: ĐƯỢC đi vào (không bị cấm)')],
  pT: [T_('truck', 'B', 'straight', 'Ô tô tải: KHÔNG được đi vào (biển phụ ghi ô tô tải)'), T_('car', 'P', 'straight', 'Ô tô con: ĐƯỢC đi vào (không bị cấm)')],
  gap800: [T_('car', 'P', 'straight', 'Trong suốt đoạn đường dài 800 m phải giữ khoảng cách tối thiểu 8 m với xe phía trước', { lead: 1 })],
  gap200: [T_('car', 'P', 'straight', 'Biển phụ 200 m: từ biển đi thêm 200 m mới đến đoạn phải giữ khoảng cách tối thiểu 8 m', { lead: 1 })],
  noStopR: [T_('car', 'B', 'park', 'Ô tô: KHÔNG được dừng, đỗ xe bên phải (theo hướng mũi tên)')],
  len14: [T_('semi', 'B', 'straight', 'Ô tô sơ mi rơ moóc dài hơn 14 m (kể cả hàng): KHÔNG được đi vào')],
  w32: [T_('truck', 'B', 'straight', 'Xe rộng hơn 3,2 m (kể cả hàng): KHÔNG được đi vào')],
  noBus: [T_('bus', 'B', 'straight', 'Ô tô khách: KHÔNG được đi vào'), T_('car', 'P', 'straight', 'Ô tô con: ĐƯỢC đi vào')],
  night70: [T_('car', 'P', 'night', 'Ban đêm (22h–5h): tốc độ tối đa 70 km/h')],
  max50: [T_('car', 'P', 'straight', 'Tốc độ tối đa 50 km/h: không được chạy nhanh hơn')],
  min60: [T_('car', 'B', 'straight', 'Chạy chậm hơn 60 km/h: KHÔNG được'), T_('car', 'P', 'straight', 'Chạy từ 60 km/h trở lên: ĐƯỢC')],
  urbanStart: [T_('car', 'W', 'straight', 'Bắt đầu khu đông dân cư: giảm tốc, tuân theo quy định đi đường trong khu vực')],
  urbanEnd: [T_('car', 'P', 'straight', 'Hết khu đông dân cư: ra khỏi khu vực, hết áp dụng quy định riêng')],
  priorityRoad: [T_('car', 'P', 'straight', 'Đường ưu tiên: xe đi thẳng, xe từ đường nhánh phải nhường', { cross: 'wait' })],
  highwayEnd: [T_('car', 'P', 'straight', 'Hết đường cao tốc: ra khỏi đường cao tốc')],
  endMotor: [T_('car', 'P', 'straight', 'Hết đường dành cho xe cơ giới')],
  warnGen: WARN_('Biển cảnh báo nguy hiểm: giảm tốc độ, chú ý quan sát'),
  highwayLanes: [T_('car', 'P', 'straight', 'Bắt đầu đường cao tốc, phân làn theo tốc độ 120 và 60 km/h')],
  pedWarn: [T_('car', 'S', 'straight', 'Có người đi bộ cắt ngang: giảm tốc, nhường đường cho người đi bộ', { ped: 1, long: 1 })],
  noPed: [T_('person', 'B', 'straight', 'Người đi bộ: KHÔNG được đi vào đường này')],
  pedOnly: [T_('car', 'B', 'straight', 'Đường dành cho người đi bộ: các loại xe KHÔNG được đi vào')],
  bikePath: [T_('bike', 'P', 'straight', 'Xe thô sơ (xe đạp…): ĐƯỢC đi'), T_('car', 'B', 'straight', 'Ô tô: KHÔNG được vào đường dành cho xe thô sơ')],
  noBike: [T_('bike', 'B', 'straight', 'Xe đạp: KHÔNG được đi vào')],
  bikeWarn: WARN_('Có xe đạp cắt ngang phía trước: giảm tốc độ, chú ý quan sát'),
  railBarrier: [T_('car', 'S', 'straight', 'Đường sắt có rào chắn: dừng lại chờ tàu qua, rào mở mới đi', { train: 1, bar: 1, long: 1 })],
  railLoco: [T_('car', 'S', 'straight', 'Đường sắt không có rào chắn: dừng, quan sát, nhường tàu rồi mới qua', { train: 1, long: 1 })],
  xCross: [T_('car', 'S', 'straight', 'Cọc chữ X: nơi đường sắt giao vuông góc với đường bộ, không có rào chắn', { train: 1, long: 1 })],
  xMulti: [T_('car', 'S', 'straight', 'Cọc chữ X: nơi đường bộ giao với nhiều đường sắt, không có rào chắn', { train: 1, long: 1 })],
  tram: [T_('car', 'S', 'straight', 'Giao nhau với đường tàu điện: giảm tốc, nhường tàu', { train: 1, long: 1 })],
  bar1: WARN_('Sắp đến chỗ đường sắt giao KHÔNG vuông góc (cắt chéo) với đường bộ: giảm tốc, chuẩn bị dừng'), bar2: WARN_('Sắp đến chỗ đường sắt giao KHÔNG vuông góc (cắt chéo) với đường bộ: giảm tốc, chuẩn bị dừng'), bar3: WARN_('Sắp đến chỗ đường sắt giao KHÔNG vuông góc (cắt chéo) với đường bộ: giảm tốc, chuẩn bị dừng'),
  give: [T_('car', 'S', 'straight', 'Nhường đường: dừng/giảm tốc, nhường xe trên đường ưu tiên đi trước', { cross: 'pass', long: 1 })],
  trafficLight: WARN_('Giao nhau có tín hiệu đèn: giảm tốc, chấp hành tín hiệu đèn'),
  crossNoPri: [T_('car', 'P', 'straight', 'Đang đi trên đường ưu tiên: đi thẳng, xe từ đường nhánh phải nhường', { cross: 'wait' })],
  crossEqual: WARN_('Giao nhau với đường cùng cấp: giảm tốc, nhường xe bên phải'),
  endPriority: WARN_('Hết đoạn đường ưu tiên: từ đây giao nhau theo quy tắc chung'),
  narrowBoth: WARN_('Đường bị thu hẹp: giảm tốc, chú ý xe ngược chiều'), narrowOne: WARN_('Đường bị thu hẹp: giảm tốc, chú ý xe ngược chiều'),
  curveR: [T_('car', 'W', 'right', 'Chỗ ngoặt nguy hiểm: giảm tốc độ khi vào cua')],
  twoWayW: WARN_('Đường hai chiều phía trước: đi đúng làn, chú ý xe ngược chiều'), crossTwoWay: WARN_('Giao nhau với đường hai chiều: giảm tốc, quan sát'),
  narrowYield: [T_('car', 'S', 'straight', 'Đường hẹp: nhường đường cho xe cơ giới đi ngược chiều', { opp: 'P', long: 1 })],
  narrowPri: [T_('car', 'P', 'straight', 'Được ưu tiên qua đường hẹp trước, xe ngược chiều phải nhường', { opp: 'S' })],
  dualStart: WARN_('Bắt đầu đường đôi: hai chiều tách riêng bởi dải phân cách'), dualEnd: WARN_('Kết thúc đường đôi: từ đây đi chung đường hai chiều, chú ý xe ngược chiều'),
  obstFork: WARN_('Chú ý chướng ngại vật phía trước: giảm tốc, tránh đúng phía'), obstCurve: WARN_('Chú ý chướng ngại vật phía trước: giảm tốc, tránh đúng phía'),
  escapeAhead: [T_('truck', 'P', 'straight', 'Phía trước có làn thoát xe khẩn cấp (cách 3,5 km)')],
  escape: [T_('truck', 'P', 'left', 'Xe mất phanh được rẽ vào làn thoát xe khẩn cấp (còn 2 km)')],
  arch: WARN_('Cửa chui: giảm tốc, chú ý chiều cao xe'), tunnel: WARN_('Đường hầm: giảm tốc, bật đèn'), hump: WARN_('Cầu vồng: đoạn đường vồng cao che khuất tầm nhìn phía trước – giảm tốc, đi sát bên phải'),
  bVong: WARN_('Cảnh báo phía trước có cầu: giảm tốc độ, chú ý quan sát'), bHep: WARN_('Cầu hẹp: giảm tốc, nhường nhau khi qua cầu'), bQuay: WARN_('Cầu quay – cầu cất: giảm tốc, chú ý tín hiệu, có thể phải dừng chờ'),
  bKeA: [T_('car', 'S', 'straight', 'Kè, vực sâu phía trước: giảm tốc, dừng lại trước mép kè/vực sâu phía trước', { cliffStop: 1 })],
  bKeX: WARN_('Biển cảnh báo kè, vực sâu: giảm tốc, không đi sát mép đường'),
  bKeL: [T_('car', 'W', 'straight', 'Kè, vực sâu bên đường phía trái: giảm tốc, giữ khoảng cách an toàn với mép trái', { z: 3.8 })],
  bKeR: [T_('car', 'W', 'straight', 'Kè, vực sâu bên đường phía phải: giảm tốc, tránh đi sát mép đường bên phải', { z0: 3.6, shift: 1.4 })],
  bLat: [T_('car', 'W', 'right', 'Chỗ ngoặt nguy hiểm, nguy cơ lật xe: giảm tốc, không phanh gấp khi vào cua')], bTron: [T_('car', 'W', 'straight', 'Đường trơn: giảm tốc, không phanh gấp, không đánh lái đột ngột', { slip: 1 })], bPha: [T_('car', 'W', 'straight', 'Sắp đến bến phà: giảm tốc, chuẩn bị dừng', { cliffStop: 1 })], bLe: WARN_('Lề đường nguy hiểm: không đi sát lề, giảm tốc'),
  bTC: [T_('car', 'W', 'straight', 'Đoạn đường đang thi công sửa chữa: giảm tốc, chú ý công nhân và máy móc', { shift: 1.0 })], bDaLo: WARN_('Đá lở từ ta luy xuống đường: giảm tốc, quan sát, không dừng đỗ ở đoạn này'), bDaVang: WARN_('Mặt đường rời rạc, đá sỏi dễ văng: giảm tốc, giữ khoảng cách với xe trước'),
  bUnt: [T_('car', 'S', 'straight', 'Đoạn đường hay ùn tắc: giảm tốc, giữ khoảng cách, dừng sau xe phía trước', { q: 1 })], bTN: [T_('car', 'W', 'straight', 'Đoạn đường thường xảy ra tai nạn: giảm tốc, tập trung quan sát, tránh xe tai nạn', { shift: -3.6 })], bHam: WARN_('Đường hầm phía trước: giảm tốc, bật đèn chiếu sáng'),
  bPed: [T_('car', 'S', 'straight', 'Người đi bộ cắt ngang: giảm tốc, dừng nhường người đi bộ', { ped: 1, long: 1 })], bKid: [T_('car', 'S', 'straight', 'Hay có trẻ em qua đường: đi chậm, sẵn sàng dừng', { ped: 1, long: 1 })],
  bPedRoad: [T_('car', 'B', 'straight', 'Đường dành cho người đi bộ: xe KHÔNG được đi vào'), T_('person', 'P', 'straight', 'Người đi bộ: ĐƯỢC đi')], bBike: [T_('car', 'S', 'straight', 'Có người đi xe đạp cắt ngang: giảm tốc, nhường xe đạp', { xbike: 1, long: 1 })],
  bGio: WARN_('Gió ngang mạnh: cầm chắc tay lái, giảm tốc độ phòng lật xe'), bDx: WARN_('Dốc xuống nguy hiểm: giảm tốc, về số thấp, không phanh liên tục'), bDl: WARN_('Dốc lên nguy hiểm: giảm tốc, về số thấp, giữ khoảng cách'),
  bOga: [T_('car', 'W', 'straight', 'Đường có ổ gà, lồi lõm: giảm tốc, giữ chắc tay lái', { slip: 1 })], bGom: WARN_('Gồ giảm tốc phía trước: giảm tốc độ'), bNen: WARN_('Nền đường yếu, đoạn đường đang theo dõi lún: không chạy tốc độ cao'),
  bCow: [T_('car', 'S', 'straight', 'Có súc vật qua đường: đi chậm, quan sát, dừng lại nếu gặp súc vật', { cow: 1, long: 1 })], bDien: WARN_('Có đường dây điện cắt ngang phía trên tuyến đường: chú ý chiều cao xe'),
  lane3: [T_('car', 'P', 'straight', 'Mỗi làn một tốc độ tối đa (80 – 60 – 50 km/h): đi đúng làn, không vượt tốc độ')], laneMix: [T_('car', 'P', 'straight', 'Mỗi làn ghi loại xe được đi và tốc độ tối đa: đi đúng làn, đúng tốc độ')],
  carRd: [T_('car', 'P', 'straight', 'Ô tô: ĐƯỢC đi vào đường dành cho ô tô'), T_('moto', 'B', 'straight', 'Mô tô: KHÔNG được vào')], carRdEnd: [T_('car', 'P', 'straight', 'Hết đường dành cho ô tô: ô tô đi tiếp bình thường'), T_('moto', 'P', 'straight', 'Mô tô: được đi vào')],
  carMoRd: [T_('car', 'P', 'straight', 'Ô tô: ĐƯỢC đi vào'), T_('moto', 'P', 'straight', 'Mô tô: ĐƯỢC đi vào'), T_('bike', 'B', 'straight', 'Xe đạp và các xe khác: KHÔNG được vào')], carMoEnd: [T_('bike', 'P', 'straight', 'Hết đoạn đường dành cho ô tô và mô tô: các xe khác được đi')],
  laneDir: [T_('car', 'P', 'straight', 'Biển cho biết số làn và hướng đi phải theo trên mỗi làn (trái – thẳng – phải)')],
  dirS: [T_('car', 'P', 'straight', 'Đặt TRƯỚC ngã tư: chỉ được đi thẳng ✔'), T_('car', 'B', 'left', 'Đặt TRƯỚC ngã tư: KHÔNG được rẽ sang hướng khác ✘')], dirT: [T_('car', 'P', 'right', 'Đặt SAU ngã ba, ngã tư (R.301h): chỉ được rẽ trái hoặc rẽ phải ✔'), T_('car', 'B', 'straight', 'Gặp biển đặt SAU ngã tư: KHÔNG được đi thẳng ✘')], dirOne: [T_('car', 'P', 'straight', 'Đường một chiều: chỉ đi theo hướng mũi tên')],
  endMax: [T_('car', 'P', 'straight', 'Hết tốc độ tối đa 50 km/h: chạy theo tốc độ cho phép chung')], endAll: [T_('car', 'P', 'ot', 'Hết mọi lệnh cấm: các lệnh cấm đã hết hiệu lực, được vượt xe')], endMin: [T_('car', 'P', 'straight', 'Hết tốc độ tối thiểu 60 km/h: được chạy chậm hơn')], endOvt: [T_('car', 'P', 'ot', 'Hết cấm vượt: được vượt xe')],
  dirL: [T_('car', 'P', 'left', 'Đặt TRƯỚC ngã tư (R.301e): chỉ được rẽ trái ✔'), T_('car', 'B', 'straight', 'Đi thẳng hoặc hướng khác: KHÔNG được ✘')], dirLR: [T_('car', 'P', 'left', 'Đặt SAU ngã tư (R.301h): rẽ trái ĐƯỢC ✔'), T_('car', 'P', 'right', 'Đặt SAU ngã tư (R.301h): rẽ phải ĐƯỢC ✔'), T_('car', 'B', 'straight', 'Đi thẳng qua biển: KHÔNG được ✘')],
  dirSL: [T_('car', 'P', 'straight', 'Đặt TRƯỚC ngã tư (R.301f): đi thẳng ĐƯỢC ✔'), T_('car', 'P', 'left', 'Đặt TRƯỚC ngã tư (R.301f): rẽ trái / quay đầu ĐƯỢC ✔'), T_('car', 'B', 'right', 'Rẽ phải: KHÔNG được ✘')], dirSR: [T_('car', 'P', 'straight', 'Đặt TRƯỚC ngã tư (R.301g): đi thẳng ĐƯỢC ✔'), T_('car', 'P', 'right', 'Đặt TRƯỚC ngã tư (R.301g): rẽ phải ĐƯỢC ✔'), T_('car', 'B', 'left', 'Rẽ trái: KHÔNG được ✘')],
  uA: [T_('car', 'P', 'uturn', 'Chỗ quay xe: được quay đầu')], uB: [T_('car', 'P', 'uturn', 'Chỗ quay xe: được quay đầu')],
  zNoPark: [T_('car', 'B', 'park', 'Khu vực cấm đỗ xe: KHÔNG được đỗ')], zNoParkT: [T_('car', 'B', 'park', 'Trong khung giờ 6:00–18:00: KHÔNG được đỗ'), T_('car', 'P', 'park', 'Ngoài khung giờ: ĐƯỢC đỗ')], roadName: [T_('car', 'P', 'straight', 'Biển chỉ dẫn tên đường trên tuyến đường đối ngoại')],
  zEndNoParkT: [T_('car', 'P', 'park', 'Hết khu vực cấm đỗ xe theo giờ: ĐƯỢC đỗ')], zEndNoPark: [T_('car', 'P', 'park', 'Hết khu vực cấm đỗ xe: ĐƯỢC đỗ')], zEndPark: [T_('car', 'B', 'park', 'Hết khu vực được đỗ xe: KHÔNG còn được đỗ')], zSpeed: [T_('car', 'P', 'straight', 'Khu vực hạn chế tốc độ tối đa 50 km/h')],
  bLaneCar: [T_('car', 'P', 'straight', 'Làn đường dành cho ô tô con: đi thẳng')], bLaneAhead: [T_('bus', 'P', 'straight', 'Phía trước có làn đường dành riêng cho ô tô khách')], bLaneTurn: [T_('bus', 'P', 'right', 'Rẽ ra đường có làn dành riêng cho ô tô khách')],
  deadR: [T_('car', 'P', 'straight', 'Đường chính đi thẳng bình thường; bên phải là đường cụt')], deadL: [T_('car', 'P', 'straight', 'Đường chính đi thẳng bình thường; bên trái là đường cụt')], deadAhead: [T_('car', 'B', 'straight', 'Đường cụt: không có lối đi tiếp')],
  footUp: [T_('person', 'P', 'straight', 'Người đi bộ lên cầu vượt để qua đường', { foot: 1 })], footDown: [T_('person', 'P', 'straight', 'Người đi bộ xuống hầm chui để qua đường', { foot: 1 })],
};

const GL = (a) => ['gantryL', { labels: a }];
const EK = {
  gap800: ['highway'], gap200: ['highway'], noStopR: ['curbRed', { x0: 1.0, x1: 16 }], night70: ['night'], urbanStart: ['town'], urbanEnd: ['town', { end: 1 }], priorityRoad: ['cross'], highwayEnd: ['hwEnd'], endMotor: ['hwEnd'],
  highwayLanes: ['highway', { gantry: [['120', 4.5], ['60', -4.5]] }], pedWarn: ['zebra'], noPed: ['highway'], pedOnly: ['pedStreet'], bikePath: ['bikeRoad'], noBike: ['highway'], bikeWarn: ['bikeX'],
  bar1: ['railAhead', { skew: 0.65 }], bar2: ['railAhead', { skew: 0.65 }], bar3: ['railAhead', { skew: 0.65 }], give: ['cross', { stop: 1 }], trafficLight: ['cross', { light: 1 }], crossNoPri: ['cross'], crossEqual: ['cross'], endPriority: ['cross'],
  narrowBoth: ['narrow'], narrowOne: ['narrow', { one: 1 }], narrowYield: ['narrow'], narrowPri: ['narrow'], curveR: ['curve'], twoWayW: ['dual'], crossTwoWay: ['cross'], dualStart: ['dual', { start: 1 }], dualEnd: ['dual'],
  obstFork: ['island'], obstCurve: ['island'], escapeAhead: ['escape'], escape: ['escape'], arch: ['over'], tunnel: ['tunnel'], hump: ['bridge', { arch: 1 }],
  bVong: ['bridge', { arch: 1 }], bHep: ['bridge', { narrow: 1 }], bQuay: ['bridge', { leaf: 1 }], bKeA: ['cliff', { side: 'A' }], bKeX: ['cliff', { side: 'R' }], bKeL: ['cliff', { side: 'L' }], bKeR: ['cliff', { side: 'R' }],
  bLat: ['curve'], bTron: ['wet'], bPha: ['ferry'], bLe: ['shoulder'], bTC: ['works'], bDaLo: ['rock'], bDaVang: ['gravel'], bUnt: ['jam'], bTN: ['crash'], bHam: ['tunnel'], bPed: ['zebra'], bKid: ['zebra', { kid: 1 }], bPedRoad: ['pedStreet'], bBike: ['bikeX'],
  bGio: ['wind'], bDx: ['slope', { dir: 'down' }], bDl: ['slope', { dir: 'up' }], bOga: ['pothole'], bGom: ['bump'], bNen: ['sag'], bCow: ['cattle'], bDien: ['wires'],
  lane3: GL([['80', 5.4, '#fff', '#d32020'], ['60', 0, '#fff', '#d32020'], ['50', -5.4, '#fff', '#d32020']]), laneMix: GL([['60', 5.4, '#fff', '#d32020'], ['50', 0, '#fff', '#d32020'], ['50', -5.4, '#fff', '#d32020']]),
  carRd: ['highway'], carRdEnd: ['hwEnd'], carMoRd: ['highway'], carMoEnd: ['hwEnd'], laneDir: GL([['↰', 5.4, '#1f6fd6', '#fff'], ['↑', 0, '#1f6fd6', '#fff'], ['↱', -5.4, '#1f6fd6', '#fff']]),
  dirS: ['cross', { place: 'before' }], dirT: ['cross', { place: 'after' }], dirOne: ['oneway'], dirL: ['cross', { place: 'before' }], dirLR: ['cross', { place: 'after' }], dirSL: ['cross', { place: 'before' }], dirSR: ['cross', { place: 'before' }], uA: ['uturn'], uB: ['uturn'],
  zNoPark: ['curbRed'], zNoParkT: ['curbRed', { board: '6:00–18:00' }], roadName: GL([['AH112', 0, '#1c3d8a', '#fff', 5]]), zEndNoParkT: ['parkOK'], zEndNoPark: ['parkOK'], zEndPark: ['curbRed'], zSpeed: ['houses'],
  bLaneCar: ['busLane', { txt: 'Ô TÔ', col: 0x2f6fb0 }], bLaneAhead: ['busLane', { x0: 1, x1: 26, o: [5, 13] }], bLaneTurn: ['busLane', { side: 1, turn: 1 }], deadR: ['deadSide', { s: 1 }], deadL: ['deadSide', { s: -1 }], deadAhead: ['deadEnd'], footUp: ['foot', { up: 1 }], footDown: ['foot'],
};
const EQ = {};
for (let n = 313; n <= 324; n++) EQ[n] = ['cross'];
EQ[323] = ['uturn'];
EQ[327] = EQ[328] = ['parkRow'];
EQ[329] = EQ[330] = ['cross', { stop: 1 }];
EQ[335] = ['night'];
EQ[336] = ['gate'];
EQ[337] = EQ[338] = EQ[339] = ['bridge'];
EQ[344] = EQ[345] = EQ[346] = ['cross'];
EQ[347] = EQ[348] = ['hospital'];

Object.assign(KD, KD2);
Object.assign(EK, EK2);

const QKINDS = {
  403: ['bKeA', 'bKeR', 'bKeL'],
  404: ['bKeA', 'bKeR', 'bKeL'],
  405: ['bKeA', 'bKeR', 'bKeL']
};
const QNAMES = {
  403: ['Kè, vực sâu phía trước', 'Kè, vực sâu bên đường phía phải', 'Kè, vực sâu bên đường phía trái'],
  404: ['Kè, vực sâu phía trước', 'Kè, vực sâu bên đường phía phải', 'Kè, vực sâu bên đường phía trái'],
  405: ['Kè, vực sâu phía trước', 'Kè, vực sâu bên đường phía phải', 'Kè, vực sâu bên đường phía trái']
};

const scn = key => g => {
  const qn = +key;
  const d = SD[key];
  const names = QNAMES[qn] || d.names, kinds = QKINDS[qn] || d.kinds, n = names.length;
  const Q342_TXT = [
    'Biển 1 cấm kéo rơ moóc (lớn hơn) → Xe tải thường KHÔNG bị cấm (ĐƯỢC đi ✔)',
    'Biển 2 cấm máy kéo (lớn hơn) → Xe tải thường KHÔNG bị cấm (ĐƯỢC đi ✔)',
    'Biển 3 cấm ô tô con (nhỏ hơn) → CẤM LUÔN xe tải → DỪNG ✘'
  ];
  let spec;
  if (CFG[key]) {
    const [vs, mvs, rs] = CFG[key].split('|'), vl = vs.split(','), ml = mvs.split('+'), res = rs.split(',');
    spec = names.map((nm, i) => {
      const r = res[i]; let c = 0, out = [];
      vl.forEach(v => ml.forEach(m => {
        const ch = r[c++] || r[0];
        const nmv = qn >= 336 && qn <= 339 ? LIMN[i][ch === 'B' ? 1 : 0] : VN[v];
        const act = m === 'lim' ? 'qua biển' : MV[m];
        const txt = qn === 342
          ? Q342_TXT[i]
          : (ch === 'P' ? `${nmv}: ĐƯỢC ${act} ✔` : ch === 'S' ? `${nmv}: phải DỪNG lại rồi mới đi tiếp ✔` : `${nmv}: KHÔNG được ${act} ✘`) + (DAY[key] ? ' — Hôm nay là ' + DAY[key] : '');
        out.push([v, ch, m, txt, {}]);
      }));
      return out;
    });
  } else if (qn === 440) {
    spec = [
      [T_('car', 'P', 'left', 'Biển 1 (R.301e đặt TRƯỚC ngã tư): chỉ được rẽ trái — KHÔNG được quay đầu ✘'), T_('car', 'B', 'straight', 'Đi thẳng hoặc quay đầu: KHÔNG được ✘')],
      [T_('car', 'P', 'left', 'Biển 2 (R.301h đặt SAU ngã tư): chỉ rẽ trái/phải — KHÔNG dùng để đặt trước ngã tư quay đầu ✘'), T_('car', 'B', 'straight', 'Đi thẳng: KHÔNG được ✘')],
      [T_('car', 'P', 'uturn', 'Biển 3 (R.301f đặt TRƯỚC ngã tư): cho phép đi thẳng, rẽ trái và QUAY ĐẦU XE ✔'), T_('car', 'P', 'left', 'Biển 3: được rẽ trái và quay đầu xe đi theo hướng ngược lại ✔')]
    ];
  } else {
    spec = kinds.map(kk => KD[kk]);
  }

  const vset = new Set();
  spec.forEach(a => a.forEach(x => vset.add(x[0])));

  const base = g3(); g.add(base); roadX(base, {});
  const dashG = g3(); g.add(dashG); dashX(dashG, 0, -60, 60, 0xffffff, 5, 2.6);
  const isMk = d.imgs.length === 0;

  /* Nhánh đường giao nhau chi tiết (vạch dừng, vạch người đi bộ, mũi tên làn), che kín bó vỉa ngang miệng ngã tư */
  const sideG = g3(); g.add(sideG);
  asphalt(sideG, 10.8, 0, 7.6, 62);
  box(sideG, 7.6, 0.2, 20, 0x3a3e45, 10.8, 0.1, 0).scale.y = 0.96; /* phủ bằng mặt bó vỉa tại miệng giao */
  K.dashZ(sideG, 10.8, -30, -9.5, 0xf2d03a, 5, 2.4);
  K.dashZ(sideG, 10.8, 9.5, 30, 0xf2d03a, 5, 2.4);
  mark(sideG, 6.4, 3.6, 0.45, 6.8, 0xffffff, 0.046);
  mark(sideG, 15.2, -3.6, 0.45, 6.8, 0xffffff, 0.046);
  mark(sideG, 12.6, 8.8, 3.6, 0.45, 0xffffff, 0.046);
  mark(sideG, 9.0, -8.8, 3.6, 0.45, 0xffffff, 0.046);
  K.zebra(sideG, 10.8, -8.4, -7.2, 7.2);

  const ctx = { V };
  const selNames = [];
  const envs = names.map((_, i) => {
    let sel = CFG[key] ? (EQ[key] || ['plain']) : (EK[kinds[i]] || ['plain']);
    const hasTurnDemo = (spec[i] || []).some(x => x[2] === 'left' || x[2] === 'right');
    if (hasTurnDemo && (sel[0] === 'plain' || sel[0] === 'uturn')) sel = ['cross'];
    selNames.push(sel[0]);
    const root = g3(); root.visible = false; g.add(root);
    return { root, e: E[sel[0]](root, ctx, { ...(sel[1] || {}), label: 'Biển ' + (i + 1) }) || {} };
  });

  /* Tính hành lang trống (clearBands) để bối cảnh KHÔNG BAO GIỜ đặt nhà, sông, hàng rào trường học hay núi chắn ngang ngã tư / đường sắt */
  const hasSideCorridor = envs.some(en => en.e.side) || selNames.some(s => ['cross', 'escape', 'deadSide'].includes(s));
  const hasSkewRail = selNames.includes('railAhead');
  const hasPerpRail = spec.some(a => a.some(x => x[4] && x[4].train));
  const clearBands = [];
  if (hasSideCorridor) clearBands.push([4.5, 17.5]);
  if (hasPerpRail) clearBands.push([-3.5, 5.5]);
  if (hasSkewRail) clearBands.push([-14, 24]);

  /* Bối cảnh Việt Nam đa dạng (tự né sạch các hành lang giao cắt / đường sắt) */
  const scenG = g3(); g.add(scenG);
  applyBackdrop(scenG, qn * 3 + 1, { zFar: 9.2, clearBands });

  const k = kit(g);
  const signs = d.names.map((_, i) => isMk ? null : plant(g, d, i));
  /* Biển cắm thực tế tại đúng vị trí (cấm dừng đỗ, đặt TRƯỚC ngã tư, hoặc đặt SAU ngã tư) */
  envs.forEach((en, i) => {
    if (en.e.nearSign && !isMk && d.names[i] != null) {
      const c2 = plant(en.root, d, i); c2.position.set(en.e.nearSign[0], 0, en.e.nearSign[1]); c2.scale.setScalar(0.7);
    }
    if (en.e.beforeSign && !isMk && d.names[i] != null) {
      const cB = plant(en.root, d, i); cB.position.set(en.e.beforeSign[0], 0, en.e.beforeSign[1]); cB.scale.setScalar(0.78);
    }
    if (en.e.afterSign && !isMk && d.names[i] != null) {
      const c3 = plant(en.root, d, i); c3.position.set(en.e.afterSign[0], 0, en.e.afterSign[1]); c3.scale.setScalar(0.78);
    }
  });
  const BN = isMk ? 'Vạch' : 'Biển';

  const objs = {};
  vset.forEach(v => { objs[v] = V[v === 'lim' ? 'truck' : v](); objs[v].visible = false; g.add(objs[v]); });
  const x2 = V.car2(); x2.visible = false; g.add(x2);
  const pedO = person(0xd04a2a, {}); pedO.visible = false; g.add(pedO);
  const cowO = cow(); cowO.visible = false; g.add(cowO);
  const lead = truck('box', 0x8a8f98); lead.visible = false; g.add(lead);

  const mk = (sym, bg) => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d');
    x.fillStyle = bg; x.beginPath(); x.arc(64, 64, 58, 0, PI * 2); x.fill();
    x.strokeStyle = '#fff'; x.lineWidth = 8; x.stroke();
    x.lineWidth = 15; x.lineCap = 'round'; x.beginPath();
    if (sym === 'x') { x.moveTo(38, 38); x.lineTo(90, 90); x.moveTo(90, 38); x.lineTo(38, 90); }
    else { x.moveTo(34, 66); x.lineTo(56, 88); x.lineTo(94, 42); }
    x.stroke();
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthTest: false }));
    m.renderOrder = 5; m.visible = false; g.add(m); return m;
  };
  const xm = mk('x', '#d32f2f'), ok = mk('v', '#1b8f3a');

  /* Lịch trình trình diễn từng biển */
  const demos = []; let T = 3.2; const phases = [];
  d.names.forEach((nm, i) => {
    const t0 = T;
    spec[i].forEach(([v, ch, m, txt, o]) => {
      let p = path(m, ch === 'B' && m === 'ot' ? 'B' : ch, o);
      if (m === 'ot' && ch === 'B') p = pathBlockedOT();
      demos.push({ i, v, ch, o, p, txt, t0: T, t1: T + p.dur });
      T += p.dur + 0.3;
    });
    phases.push({ i, t0, t1: T });
    T += 0.3;
  });

  /* Đường sắt & rào chắn 2 bên chuyển động mượt đúng chiều nâng lên trời (+Y) */
  const need = { train: 0 };
  demos.forEach(m => { if (m.o.train) need.train = 1; });
  const railPerpG = g3(); g.add(railPerpG);
  if (need.train) {
    box(railPerpG, 3.6, 0.07, 46, 0x8b8782, 1.0, 0.035, 0);
    [0.26, 1.74].forEach(x => box(railPerpG, 0.12, 0.18, 46, 0x5c6168, x, 0.14, 0));
    for (let z = -20; z <= 20; z += 1.0) box(railPerpG, 2.4, 0.07, 0.32, 0x5a4330, 1.0, 0.09, z);
    mark(railPerpG, -2.2, 3.6, 0.45, 6.8, 0xffffff, 0.045);
    mark(railPerpG, 4.2, -3.6, 0.45, 6.8, 0xffffff, 0.045);
  }
  const trainG = g3();
  rbox(trainG, 2.25, 2.7, 6.5, 0x2563eb, 1.0, 1.75, 0, 0.2);
  box(trainG, 1.9, 0.85, 0.12, 0xbfe6ff, 1.0, 2.35, 3.28);
  sph(trainG, 0.2, 0xfff6c2, 1.0, 1.35, 3.3, K.bas(0xfff6c2));
  [1, 2].forEach(k2 => rbox(trainG, 2.2, 2.5, 6.2, 0x94a3b8, 1.0, 1.65, -6.6 * k2, 0.15));
  trainG.visible = false; g.add(trainG);

  const barG = g3(); barG.visible = false; g.add(barG);
  const railBooms = [], railLamps = [];
  [[-1.8, 7.9, 1], [3.8, -7.9, -1]].forEach(([x, z, s]) => {
    cyl(barG, 0.11, 0.13, 2.6, 0x777d85, x, 1.3, z);
    const pv = g3(); pv.position.set(x, 1.15, z); pv.userData.s = s; barG.add(pv);
    box(pv, 0.15, 0.15, 7.3, 0xf8fafc, 0, 0, -s * 3.65);
    for (let i = 0; i < 5; i++) box(pv, 0.165, 0.165, 0.72, 0xd32020, 0, 0, -s * (0.85 + i * 1.42));
    railBooms.push(pv);
    [-0.32, 0.32].forEach(dz => {
      const l = sph(barG, 0.17, 0xff2020, x, 2.45, z + dz, M(0xff2020, 0.35, 0, { emissive: 0xff2020, emissiveIntensity: 0.1 }));
      railLamps.push(l);
    });
  });

  const tEnd = T, dur = T + 4.5;

  const hasCrossPlace = envs.some(x => x.e.beforeSign || x.e.afterSign);
  const hasRightObs = need.train || selNames.some(s => ['bridge', 'ferry', 'cliff', 'curve', 'tunnel', 'gate', 'over', 'wind', 'wires', 'slope', 'sag', 'gantryL', 'highway', 'hwEnd', 'foot', 'deadEnd', 'flyover', 'obst', 'curveL', 'curveRY', 'round', 'board3', 'hwName', 'merge'].includes(s));
  const hasFence = selNames.some(s => ['highway', 'hwEnd', 'cattle', 'obst'].includes(s));
  const rowCenter = hasCrossPlace ? 2.8 : (need.train ? -5.0 : (hasRightObs ? -4.4 : 1.2));
  const rowStep = hasCrossPlace ? (n >= 4 ? 3.2 : 3.9) : (hasRightObs ? (n >= 4 ? 2.9 : 3.5) : (n >= 4 ? 3.4 : 4.2));
  const signZ = hasFence ? -9.45 : -8.55;
  const camX = hasCrossPlace ? 7.6 : (hasRightObs ? 1.2 : 2.2);
  const isNight = envs.some(x => x.e.isNight);

  /* Nhãn HUD neo gọn lên dải trên/dưới, không đè vào biển và xe */
  k.T(d.title, 0, 14.2, 0, 'info', 10, 0.2, 3.1);
  phases.forEach(ph => k.T(`${BN} ${ph.i + 1}: ${names[ph.i]}`, 0, 12.2, 0, 'info', 10, ph.t0, ph.t1));
  demos.forEach(m => k.T(m.txt, 0, -4, 9, m.ch === 'P' ? 'ok' : (m.ch === 'S' || m.ch === 'W') ? 'warn' : 'no', 10, m.t0 + m.p.ev * 0.45, m.t1));
  names.forEach((nm, i) => {
    const v = d.ok ? d.ok[i] : (d.hl != null ? d.hl === i : null);
    const kind = v === true ? 'ok' : v === false ? 'no' : 'info';
    const head = (n > 1 ? `${BN} ${i + 1}` : BN) + (v === true ? ' ✔' : v === false ? ' ✘' : '');
    const rx = rowCenter + (i - (n - 1) / 2) * rowStep;
    k.T(n > 1 ? head + '\n' + wrapN(nm, n === 3 ? 15 : 22) : nm, rx, 5.5, signZ, kind, 4.2, tEnd + 0.2, 99);
  });
  k.T(d.fin + ' ✔' + (d.warn ? ' (Theo đáp án bộ 600 câu)' : ''), 0, 13.6, 1, 'ok', 10, tEnd + 0.6, 99);

  return {
    cam: hasCrossPlace ? [camX, 12.4, 31.2, camX, 1.8, -0.4] : [camX, hasRightObs ? 8.8 : 8.2, hasRightObs ? 25.5 : 24.5, camX, 2.4, -2.0],
    zf: hasCrossPlace ? 0.80 : (hasRightObs ? 0.77 : 0.74), dur, night: isNight,
    update(t) {
      let ci = -1;
      if (t >= 3.0 && phases.length) {
        for (let idx = 0; idx < phases.length; idx++) {
          const ph = phases[idx];
          const nextStart = idx < phases.length - 1 ? phases[idx + 1].t0 - 0.2 : Infinity;
          if (t >= ph.t0 - 0.2 && t < nextStart) { ci = idx; break; }
        }
        if (ci < 0 && t >= phases[0].t0 - 0.2) ci = phases.length - 1;
      }
      envs.forEach((en, i) => { en.root.visible = i === ci; });
      const E0 = ci >= 0 ? envs[ci].e : (envs[0] ? envs[0].e : {});
      railPerpG.visible = need.train && (ci < 0 || selNames[ci] !== 'railAhead');
      scenG.visible = !E0.bare && !E0.noback;
      sideG.visible = ci >= 0 && !!E0.side;
      dashG.visible = !E0.nodash && !E0.bare;

      /* Tất cả các biển báo luôn hiển thị rõ nét ngay chính diện suốt thời lượng, đánh dấu nổi bật biển đang minh họa */
      signs.forEach((s, i) => {
        if (!s) return;
        const ph = phases[i];
        const act = t >= ph.t0 - 0.2 && t < ph.t1 && t >= 3.2;
        const inEnd = t >= tEnd;
        const rowX = rowCenter + (i - (n - 1) / 2) * rowStep;
        s.visible = true;
        s.position.set(rowX, 0, signZ);
        s.scale.setScalar(act ? 1.18 : (inEnd || t < 3.2 ? 1.05 : 0.96));
        s.rotation.y = act ? Math.sin(t * 2.2) * 0.06 : 0;
        if (s.userData.hl) {
          s.userData.hl.visible = act;
          if (act) s.userData.hl.scale.setScalar(1.0 + Math.sin(t * 5) * 0.08);
        }
      });

      /* Xe chạy minh họa */
      Object.values(objs).forEach(o => { o.visible = false; });
      lead.visible = false; xm.visible = false; ok.visible = false;
      x2.visible = false; pedO.visible = false; cowO.visible = false;
      trainG.visible = false; barG.visible = false;

      const m = demos.find(x => t >= x.t0 && t < x.t1);
      if (m) {
        const lt = t - m.t0, o = objs[m.v === 'lim' ? 'truck' : m.v];
        o.visible = true; o.userData.hd = undefined;
        follow(o, m.p.k, lt, 0, false);
        o.rotation.order = 'YXZ'; o.rotation.x = 0; o.rotation.z = 0;
        if (m.p.rampH) {
          const cl = clamp((o.position.x - 0.5) / 8.4, 0, 1);
          o.position.y = ss(cl) * 4.9;
          if (cl > 0.05 && cl < 0.95) o.rotation.x = -0.28;
        } else if (E0.yAt) { o.position.y = E0.yAt(o.position.x); if (E0.pitch) o.rotation.x = E0.pitch(o.position.x); }
        if (E0.upd) E0.upd(t, lt, o, m);
        if (m.v === 'person') walk(o, t, 6);
        if (m.p.lead) { lead.visible = true; lead.userData.hd = undefined; follow(lead, m.p.lead, lt, 0, false); }

        const op = m.o;
        if (op.lead) { x2.visible = true; x2.userData.hd = undefined; follow(x2, m.p.k.map(q => [q[0], q[1] + 9.5, q[2]]), Math.min(lt, m.p.dur), 0, false); }
        if (op.cross) {
          x2.visible = true; x2.userData.hd = undefined;
          const kk = op.cross === 'wait' ? [[0, 9.0, -18], [1.4, 9.0, -10.5], [m.p.dur, 9.0, -10.5]] : [[0, 9.0, -18], [0.8, 9.0, -14], [3.6, 9.0, 18], [m.p.dur, 9.0, 18]];
          follow(x2, kk, lt, 0, false);
        }
        if (op.opp) {
          x2.visible = true; x2.userData.hd = undefined;
          const kk = op.opp === 'P' ? [[0, 12, -L], [2.8, -12, -L], [m.p.dur, -12, -L]] : [[0, 12, -L], [1.8, 12.2, -L], [m.p.dur, 12.2, -L]];
          follow(x2, kk, lt, 0, false);
        }
        if (op.ped) { pedO.visible = true; pedO.userData.hd = undefined; follow(pedO, [[0, -0.8, 7], [0.9, -0.8, 6], [4.3, -0.8, -6.5], [m.p.dur, -0.8, -6.5]], lt, 0, false); walk(pedO, t, 7); }
        if (op.cow) { cowO.visible = true; cowO.userData.hd = undefined; follow(cowO, [[0, -0.8, 7], [0.9, -0.8, 6], [4.3, -0.8, -6.5], [m.p.dur, -0.8, -6.5]], lt, 0, false); }
        if (op.train) { trainG.visible = true; trainG.position.set(0, 0, lerp(-24, 24, clamp((lt - 0.9) / 3.6))); }
        if (op.bar) {
          barG.visible = true;
          /* Hạ chắn mượt trước khi tàu tới, nâng chắn lên trời (+Y) mượt sau khi tàu đi qua */
          const open = lt < 0.85 ? (1 - ss(seg(lt, 0.1, 0.85))) : lt < 4.55 ? 0 : ss(seg(lt, 4.55, 5.25));
          railBooms.forEach(pv => { pv.rotation.x = pv.userData.s * 1.35 * open; });
          const warn = lt < 5.0;
          railLamps.forEach((l, li) => { l.material.emissiveIntensity = warn && Math.floor(t * 3.5 + (li % 2)) % 2 === 0 ? 2.6 : 0.08; });
        }
        const show = lt >= m.p.ev && !!window.__REV;
        const bx = o.position.x, bz = o.position.z;
        if (show && (m.ch === 'P' || m.ch === 'B')) {
          const b = m.ch === 'P' ? ok : xm;
          b.visible = true; b.position.set(bx, 3.3, bz + 0.4);
        }
      }
      k.upd(t);
    }
  };
};
for (const n in SD) S[n] = scn(n);
