import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildSkyDome, buildHorizonBand } from './pbr.js';
import { SCENES } from './all.js';
import { QS } from './data50.js';
import { initFx } from './fx.js';
import { initSync } from './sync.js';
import { SUB_A, SUB_B1, CRIT_A, CRIT_B1, FREQ_WRONG } from './subsets.js';
import { THEORY_TOPICS } from './theory3d.js';

/* ================= tiện ích ================= */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const IC = {
  home: 'M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z',
  lock: 'M6 11h12a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1z M8 11V7a4 4 0 0 1 8 0v4', out: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4 M16 17l5-5-5-5 M21 12H9',
  book: 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z M20 17v4H6.5A2.5 2.5 0 0 1 4 18.5',
  exam: 'M9 4h6a1 1 0 0 1 1 1v1H8V5a1 1 0 0 1 1-1z M8 6H6a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V7a1 1 0 0 0-1-1h-2 M9 14l2 2 4-4',
  mark: 'M6 3h12v18l-6-4-6 4z', user: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  play: 'M6 4l14 8-14 8z', pause: 'M7 4h3v16H7z M14 4h3v16h-3z', replay: 'M3 12a9 9 0 1 0 3-6.7 M3 4v5h5',
  aim: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', grid: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  l: 'M15 18l-6-6 6-6', r: 'M9 18l6-6-6-6', x: 'M18 6L6 18M6 6l12 12', ck: 'M20 6L9 17l-5-5',
  warn: 'M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z M12 9v4 M12 17h.01',
  sign: 'M7.9 2h8.2L22 7.9v8.2L16.1 22H7.9L2 16.1V7.9z M12 8v5 M12 16h.01',
  car: 'M5 17h14 M3 13l2-6h14l2 6v4H3z M7 17v2 M17 17v2', bulb: 'M9 18h6 M10 22h4 M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.2 1 2V17h6v-.3c0-.8.4-1.5 1-2A7 7 0 0 0 12 2z',
  timer: 'M10 2h4 M12 14l3-3 M12 22a8 8 0 1 0 0-16 8 8 0 0 0 0 16z', set: 'M4 21v-7 M4 10V3 M12 21v-9 M12 8V3 M20 21v-5 M20 12V3 M1 14h6 M9 8h6 M17 16h6',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z M21 21l-4.3-4.3', fire: 'M12 2c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z',
  cube: 'M12 2l9 5v10l-9 5-9-5V7z M12 12l9-5 M12 12v10 M12 12L3 7', full: 'M8 3H5a2 2 0 0 0-2 2v3 M21 8V5a2 2 0 0 0-2-2h-3 M3 16v3a2 2 0 0 0 2 2h3 M16 21h3a2 2 0 0 0 2-2v-3',
  img: 'M3 3h18v18H3z M8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z M21 15l-5-5L5 21', heart: 'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z',
  wrench: 'M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9z',
  route: 'M5 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z M19 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4z M7 17h7a3 3 0 0 0 0-6h-4a3 3 0 0 1 0-6h7',
  wheel: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4z M12 14v8 M10.3 11L2.4 9.5 M13.7 11l7.9-1.5',
  zap: 'M13 2L3 14h8l-1 8 10-12h-8z', trash: 'M3 6h18 M8 6V4h8v2 M19 6l-1 14H6L5 6', plus: 'M12 5v14 M5 12h14', down: 'M6 9l6 6 6-6', up: 'M6 15l6-6 6 6',
  trophy: 'M8 21h8 M12 17v4 M7 4h10v5a5 5 0 0 1-10 0z M7 6H4v2a3 3 0 0 0 3 3 M17 6h3v2a3 3 0 0 1-3 3', upl: 'M12 15V3 M7 8l5-5 5 5 M4 21h16', dl: 'M12 3v12 M7 11l5 5 5-5 M4 21h16', moon: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z',
  vol: 'M11 5L6 9H2v6h4l5 4V5z M15.5 8.5a5 5 0 0 1 0 7 M19 5a9 9 0 0 1 0 14',
  stop: 'M6 6h12v12H6z',
  spin: 'M12 3a9 9 0 1 0 9 9'
};
const ic = (n, c = '') => `<svg class="i ${c}" viewBox="0 0 24 24"><path d="${IC[n]}"/></svg>`;
const CAT = {
  1: { n: 'Quy tắc giao thông', ic: 'car', c: ['#6a7bff', '#7aa2ff'] }, 2: { n: 'Văn hóa & đạo đức', ic: 'heart', c: ['#ff7ac6', '#ff9a8b'] },
  3: { n: 'Kỹ thuật lái xe', ic: 'wheel', c: ['#22c58b', '#2dd4bf'] }, 4: { n: 'Cấu tạo & sửa chữa', ic: 'wrench', c: ['#ffb347', '#ffd166'] },
  5: { n: 'Biển báo đường bộ', ic: 'sign', c: ['#ff6b6b', '#ff9a5b'] }, 6: { n: 'Sa hình & tình huống', ic: 'route', c: ['#a066ff', '#6a7bff'] }
};
const grad = c => `linear-gradient(135deg,${c[0]},${c[1]})`;
const L = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch (e) { return d; } };
const DB = Object.assign({ ans: {}, wrong: {}, saved: {}, hist: [], exams: {}, days: {}, set: {}, last: 0, theory: {}, cleared: {} }, L('gplx3d_v2', {}));
DB.theory = DB.theory || {};
DB.set = Object.assign({ theme: 'auto', hq: 1, show3d: 1, fs: 1, cls: null, reg: 'now', fx: 'auto', rail: 1, voice: 'nam_minh', autoRead: 0, readRate: 1 }, DB.set);
/* chuyển động: auto = theo cài đặt của máy, on/off = do người học chọn */
const motionOn = () => true; /* hiệu ứng luôn bật */
let sync = null;
const persist = () => { try { localStorage.setItem('gplx3d_v2', JSON.stringify(DB)); } catch (e) { } };
const save = () => { persist(); if (sync) sync.changed(); };
const N = QS.length, byN = new Map(QS.map((q, i) => [q.n, i]));
const today = () => new Date().toISOString().slice(0, 10);

/* ================= hạng GPLX & cấu trúc đề thi ================= */
const CLS = {
  A1: { g: 'Mô tô', d: 'Xe mô tô hai bánh dung tích xi-lanh đến 125 cm³ hoặc công suất động cơ điện đến 11 kW.', bank: 'A', now: [25, 19, 21, 'A'], y27: [40, 27, 36, 'A'] },
  A: { g: 'Mô tô', d: 'Xe mô tô hai bánh dung tích xi-lanh trên 125 cm³ hoặc công suất động cơ điện trên 11 kW và xe hạng A1.', bank: 'A', now: [25, 19, 23, 'A'], y27: [40, 27, 36, 'A'] },
  B1: { g: 'Mô tô', d: 'Xe mô tô ba bánh và các loại xe hạng A1 khác.', bank: 'B1', now: [25, 19, 23, 'A'], y27: [50, 33, 45, 'A'] },
  B: { g: 'Ô tô', d: 'Ô tô chở người đến 8 chỗ (không kể ghế lái); xe tải và xe chuyên dùng đến 3.500 kg; kéo rơ moóc đến 750 kg.', bank: 'all', now: [30, 20, 27, 'B'], y27: [50, 33, 45, 'B'] },
  C1: { g: 'Ô tô', d: 'Ô tô tải, xe chuyên dùng từ 3.500 kg đến 7.500 kg; xe hạng B.', bank: 'all', now: [35, 22, 32, 'C1'], y27: [60, 40, 54, 'C1'] },
  C: { g: 'Ô tô', d: 'Ô tô tải, xe chuyên dùng trên 7.500 kg; xe hạng B và C1.', bank: 'all', now: [40, 24, 36, 'C'], y27: [70, 47, 63, 'C'] },
  D1: { g: 'Ô tô', d: 'Ô tô chở người từ 8 đến 16 chỗ (không kể ghế lái); xe hạng B, C1, C.', bank: 'all', now: [45, 26, 41, 'D'], y27: [80, 53, 72, 'D'] },
  D2: { g: 'Ô tô', d: 'Ô tô chở người (kể cả xe buýt) từ 16 đến 29 chỗ (không kể ghế lái); xe hạng B, C1, C, D1.', bank: 'all', now: [45, 26, 41, 'D'], y27: [80, 53, 72, 'D'] },
  D: { g: 'Ô tô', d: 'Ô tô chở người (kể cả xe buýt) từ 29 chỗ trở lên (không kể ghế lái); xe hạng B, C1, C, D1, D2.', bank: 'all', now: [45, 26, 41, 'D'], y27: [80, 53, 72, 'D'] },
  BE: { g: 'Rơ moóc', d: 'Xe ô tô hạng B kéo rơ moóc.', bank: 'all', now: [45, 26, 41, 'D'], y27: [90, 60, 81, 'D'] },
  C1E: { g: 'Rơ moóc', d: 'Xe ô tô hạng C1 kéo rơ moóc.', bank: 'all', now: [45, 26, 41, 'D'], y27: [90, 60, 81, 'D'] },
  CE: { g: 'Rơ moóc', d: 'Xe ô tô hạng C kéo rơ moóc.', bank: 'all', now: [45, 26, 41, 'D'], y27: [90, 60, 81, 'D'] },
  D1E: { g: 'Rơ moóc', d: 'Xe ô tô hạng D1 kéo rơ moóc.', bank: 'all', now: [45, 26, 41, 'D'], y27: [90, 60, 81, 'D'] },
  D2E: { g: 'Rơ moóc', d: 'Xe ô tô hạng D2 kéo rơ moóc.', bank: 'all', now: [45, 26, 41, 'D'], y27: [90, 60, 81, 'D'] },
  DE: { g: 'Rơ moóc', d: 'Xe ô tô hạng D kéo rơ moóc.', bank: 'all', now: [45, 26, 41, 'D'], y27: [90, 60, 81, 'D'] }
};
const CLS_GROUPS = [['Mô tô', ['A1', 'A', 'B1']], ['Ô tô con, tải nhẹ', ['B']], ['Ô tô tải', ['C1', 'C']], ['Ô tô chở người', ['D1', 'D2', 'D']], ['Kéo rơ moóc', ['BE', 'C1E', 'CE', 'D1E', 'D2E', 'DE']]];
const REG = { now: 'Trước 01/03/2027', y27: 'Từ 01/03/2027' };
/* cơ cấu đề hiện hành (Công văn 2262/CSGT-P5): [nhóm câu, số câu]; thêm 1 câu điểm liệt mỗi đề */
const COMP = {
  A: [['gen', 8], ['cul', 1], ['ts', 1], ['sig', 8], ['sit', 6]],
  B: [['gen', 8], ['cul', 1], ['tech', 1], ['str', 1], ['sig', 9], ['sit', 9]],
  C1: [['gen', 10], ['cul', 1], ['tech', 2], ['str', 1], ['sig', 10], ['sit', 10]],
  C: [['gen', 10], ['cul', 1], ['tech', 2], ['str', 1], ['sig', 14], ['sit', 11]],
  D: [['gen', 10], ['cul', 1], ['tech', 2], ['str', 1], ['sig', 16], ['sit', 14]]
};
const POOL = { gen: ['Quy tắc GT', q => q.cat === 1], cul: ['Văn hóa, đạo đức', q => q.cat === 2], tech: ['Kỹ thuật lái xe', q => q.cat === 3], str: ['Cấu tạo, sửa chữa', q => q.cat === 4], ts: ['Kỹ thuật / cấu tạo', q => q.cat === 3 || q.cat === 4], sig: ['Biển báo', q => q.cat === 5], sit: ['Sa hình, tình huống', q => q.cat === 6] };
const clsCode = () => DB.set.cls || 'B';
const rule = (c = clsCode(), g = DB.set.reg) => { const r = CLS[c][g]; return { count: r[0], min: r[1], pass: r[2], grp: r[3] }; };
const bankKind = () => CLS[clsCode()].bank;
const inBank = q => { const b = bankKind(); return b === 'A' ? SUB_A.has(q.n) : b === 'B1' ? SUB_B1.has(q.n) : true; };
const isCrit = q => { const b = bankKind(); return b === 'A' ? CRIT_A.has(q.n) : b === 'B1' ? CRIT_B1.has(q.n) : !!q.crit; };
const bankName = () => ({ A: '250', B1: '300', all: '600' })[bankKind()];
function compFor(r) {
  const base = COMP[r.grp], bt = base.reduce((a, x) => a + x[1], 0) + 1; if (r.count === bt) return base.map(x => x.slice());
  const t = r.count - 1, bn = bt - 1, o = base.map(x => ({ k: x[0], v: x[1] * t / bn })); o.forEach(x => x.n = Math.floor(x.v));
  let rest = t - o.reduce((a, x) => a + x.n, 0); o.slice().sort((a, b) => (b.v - b.n) - (a.v - a.n)).forEach(x => { if (rest > 0) { x.n++; rest--; } });
  return o.map(x => [x.k, x.n]);
}
const compText = r => compFor(r).map(x => x[1] + ' ' + POOL[x[0]][0]).concat(['1 điểm liệt']).join(' · ');


/* ================= 3D engine ================= */
const isSoftwareGl = (() => {
  try {
    const gl = document.createElement('canvas').getContext('webgl2') || document.createElement('canvas').getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch (e) { return false; }
})();
const canvas = document.createElement('canvas'); canvas.id = 'cv';
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isSoftwareGl, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = !isSoftwareGl; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.88;
const _pmrem = new THREE.PMREMGenerator(renderer);
const _envRT = _pmrem.fromScene(new RoomEnvironment(), 0.04);
const ENV_MAP = _envRT.texture;
_pmrem.dispose();
const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 600);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = !isSoftwareGl; controls.maxPolarAngle = Math.PI / 2.02; controls.minDistance = 4; controls.maxDistance = 90;
let scene = null, cur = null, T = 0, playing = true, last = performance.now(), stageOn = false, sceneIdx = -1, theoryKey = null;
const setPR = () => renderer.setPixelRatio(isSoftwareGl ? 1 : (DB.set.hq ? Math.min(window.devicePixelRatio || 1, 2) : 1));
setPR();
const _MAT_MAPS = ['map', 'bumpMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'alphaMap'];
function disposeScene(s) {
  s.traverse(o => {
    if (o.geometry && !o.geometry.userData?.shared) o.geometry.dispose();
    if (o.material) {
      (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => {
        if (!m || m.userData?.shared) return;
        for (const k of _MAT_MAPS) {
          if (m[k] && !m[k].userData?.shared) m[k].dispose();
        }
        m.dispose();
      });
    }
  });
}
function resize() { const v = $('#stView'); if (!v) return; const w = v.clientWidth, h = v.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
window.addEventListener('resize', resize);
const ZF = 0.62; let LBL = []; const _v = new THREE.Vector3();
function setCam() { if (!cur) return; const c = cur.cam, f = cur.zf ?? ZF; camera.position.set(c[3] + (c[0] - c[3]) * f, c[4] + (c[1] - c[4]) * f, c[5] + (c[2] - c[5]) * f); controls.target.set(c[3], c[4], c[5]); controls.update(); }
function setupLights(isNight) {
  scene.background = new THREE.Color(isNight ? 0x0b1530 : (cur.bg ?? 0x9ec9ec));
  scene.environment = ENV_MAP;
  scene.environmentIntensity = isNight ? 0.24 : (cur.noSky ? 0.34 : 0.42);
  if (!cur.noSky) scene.add(buildSkyDome(isNight));
  if (!cur.noHorizon && !cur.noSky) scene.add(buildHorizonBand(isNight));
  scene.fog = (isNight || cur.noFog || cur.noSky) ? null : new THREE.Fog(0xc4dced, 88, 240);
  /* Sky-ground hemisphere fill (balanced so light plaster & grass never blow out to white) */
  scene.add(new THREE.HemisphereLight(isNight ? 0x8fb2ff : 0xd6e9fb, isNight ? 0x263144 : 0x525d47, cur.amb ?? (isNight ? 0.65 : 0.56)));
  /* Primary sunlight with crisp soft shadows */
  const d = new THREE.DirectionalLight(isNight ? 0xc2d8ff : 0xfff5e4, isNight ? 0.95 : 1.48);
  d.position.set(-32, 54, 34);
  d.castShadow = !isSoftwareGl;
  d.shadow.mapSize.set(DB.set.hq ? 2048 : 1024, DB.set.hq ? 2048 : 1024);
  const sc = d.shadow.camera;
  sc.left = -52; sc.right = 52; sc.top = 42; sc.bottom = -42; sc.near = 6; sc.far = 165;
  d.shadow.bias = -0.00035; d.shadow.normalBias = 0.035; d.shadow.radius = 2.6;
  scene.add(d);
  /* Subtle cool rim light from opposite side for depth */
  const rim = new THREE.DirectionalLight(isNight ? 0x4c6ca8 : 0xb2d4f5, isNight ? 0.25 : 0.28);
  rim.position.set(36, 22, -28);
  scene.add(rim);
}
function loadScene(i) {
  if ((sceneIdx === i && !theoryKey && scene) || signsPending(QS[i])) return; sceneIdx = i; theoryKey = null; const q = QS[i];
  if (scene) disposeScene(scene);
  scene = new THREE.Scene(); const g = new THREE.Group(); scene.add(g);
  scene.background = new THREE.Color(0x9ec9ec);
  window.__QNUM = q.n;
  try {
    cur = SCENES[q.n](g);
  } catch (err) {
    console.error(err);
    cur = { cam: [0, 8, 20, 0, 1, 0], dur: 8, update() {} };
  }
  setupLights(!!cur.night);
  setCam(); LBL = []; scene.traverse(o => { if (o.isSprite) LBL.push(o); });
  T = 0; playing = true;
  try { cur.update(0); } catch (err) { console.error(err); }
  setPP(); resize();
}
function loadTheoryScene(topic, modeId, subId = '') {
  const key = topic.id + ':' + modeId + ':' + (subId || '');
  if (theoryKey === key && scene) return;
  sceneIdx = -1; theoryKey = key;
  if (scene) disposeScene(scene);
  scene = new THREE.Scene(); const g = new THREE.Group(); scene.add(g);
  scene.background = new THREE.Color(0x9ec9ec);
  try {
    cur = topic.build(g, modeId, subId);
  } catch (err) {
    console.error(err);
    cur = { cam: [0, 12, 24, 0, 1, 0], dur: 8, update() {} };
  }
  setupLights(!!cur.night);
  setCam(); LBL = []; scene.traverse(o => { if (o.isSprite) LBL.push(o); });
  window.__REV = true;
  T = 0; theoryDone = false; playing = true;
  try { cur.update(0); } catch (err) { console.error(err); }
  setPP(); syncTheoryNextBtn(); resize();
}
let theoryDone = false;
function nextTheoryTarget() {
  if (R.v !== 'theory1') return null;
  const { idx, topic, modeObj, modeId, subId } = curTheory();
  if (modeObj && modeObj.subModes && modeObj.subModes.length) {
    const si = modeObj.subModes.findIndex(x => x.id === subId);
    if (si >= 0 && si < modeObj.subModes.length - 1) {
      return { type: 'sub', subId: modeObj.subModes[si + 1].id, label: 'Phần tiếp' };
    }
  }
  const mi = topic.modes.findIndex(m => m.id === modeId);
  if (mi >= 0 && mi < topic.modes.length - 1) {
    return { type: 'mode', modeId: topic.modes[mi + 1].id, label: 'Phần tiếp' };
  }
  if (idx < THEORY_TOPICS.length - 1) {
    return { type: 'topic', topicId: THEORY_TOPICS[idx + 1].id, label: 'Bài tiếp' };
  }
  return null;
}
function syncTheoryNextBtn() {
  const btn = stage.querySelector('#thNextStep');
  if (!btn) return;
  const nxt = (R.v === 'theory1' && stageOn) ? nextTheoryTarget() : null;
  if (!nxt) {
    btn.style.display = 'none';
    btn.classList.remove('ready');
    return;
  }
  btn.innerHTML = `${nxt.label}${ic('r')}`;
  btn.title = nxt.type === 'topic' ? 'Chuyển sang bài lý thuyết tiếp theo' : 'Chuyển sang phần tiếp theo trong bài';
  btn.style.display = 'inline-flex';
  btn.classList.toggle('ready', theoryDone);
}
function renderTheorySeg(topic) {
  stage.querySelector('#stSeg').innerHTML = `<button class="on" style="pointer-events:none">${ic('cube')}<span class="lb">Bài ${topic.no} · </span>3D</button>`;
}
function setStageTheory(topic, modeId, subId = '') {
  const on = !!DB.set.show3d;
  stage.classList.remove('im');
  stage.classList.toggle('off', !on);
  renderTheorySeg(topic);
  const hc = stage.querySelector('#hintc'); hc.style.display = on ? '' : 'none';
  const tv = $('.thv'); if (tv) tv.classList.toggle('nostage', !on);
  const wait = on && signsPendingTheory();
  if (wait) fetchData('signs');
  const fail = wait && netSt.signs === 2;
  stage.classList.toggle('wait', wait); stage.classList.toggle('fail', fail); clearTimeout(waitT);
  if (wait && !fail) waitT = setTimeout(() => { if (R.v === 'theory1') { const c = curTheory(); setStageTheory(c.topic, c.modeId, c.subId); } }, 250);
  else if (on && !wait) loadTheoryScene(topic, modeId, subId);
  stageOn = on && !wait;
  syncTheoryNextBtn();
}
window.__T = v => { T = v; playing = false; setPP(); };
window.__replay = () => { T = 0; theoryDone = false; playing = true; setPP(); syncTheoryNextBtn(); };
const setPP = () => { const b = $('#pp'); if (b) b.innerHTML = ic(playing ? 'pause' : 'play'); };
window.__REV = false; window.__LBL = () => LBL.map(s => s.userData.txt);
const spoil = s => sceneIdx >= 0 && QS[sceneIdx] && (QS[sceneIdx].cat === 5 || /Đáp án|đáp án|✔|✘|⚠|ĐƯỢC|KHÔNG|phải DỪNG|Biển \d+\s*:|\?\s*$/.test(s.userData.txt || ''));
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (cur && scene && stageOn) {
    if (playing) {
      T += dt;
      if (R.v === 'theory1' && !theoryDone && T >= Math.max(2, cur.dur - 0.6)) {
        theoryDone = true;
        const nb = stage.querySelector('#thNextStep');
        if (nb) nb.classList.add('ready');
      }
      if (T > cur.dur) T = 0;
    }
    try { cur.update(T); } catch (err) { console.error(err); }
    controls.update(); camera.updateMatrixWorld();
    const P11 = camera.projectionMatrix.elements[5], P00 = camera.projectionMatrix.elements[0];
    const placed = []; let hudTop = 0.80, hudBot = -0.82;
    /* Xử lý nhãn HUD trước, sau đó sắp xếp ổn định các nhãn gắn đối tượng để không bao giờ chớp đổi chỗ */
    const hudItems = [], pinItems = [];
    LBL.forEach((s, idx) => {
      if (!window.__REV && spoil(s)) s.visible = false;
      if (!s.visible) return;
      _v.copy(s.userData.p0).project(camera);
      const hx = Math.min(0.46, 0.5 * s.scale.x * P00 + 0.010), hy = 0.5 * s.scale.y * P11 + 0.008;
      if (_v.z > 1) _v.z = 0.5;
      const item = { s, idx, x: _v.x, y: _v.y, z: _v.z, hx, hy };
      if (s.userData.hud) hudItems.push(item); else pinItems.push(item);
    });
    hudItems.forEach(it => {
      it.x = 0;
      if (it.s.userData.p0.y < 0) {
        it.y = Math.max(-0.88 + it.hy, hudBot + it.hy); hudBot = it.y + it.hy + 0.014;
      } else {
        it.y = Math.min(0.84 - it.hy, hudTop - it.hy); hudTop = it.y - it.hy - 0.014;
      }
      it.z = 0.2;
      placed.push(it);
      _v.set(it.x, it.y, it.z).unproject(camera); it.s.position.copy(_v);
    });
    /* Giữ thứ tự ổn định theo chỉ số tạo nhãn (idx) để hai nhãn gần nhau không bao giờ hoán đổi vị trí gây chớp nháy */
    pinItems.forEach(it => {
      const origX = Math.max(-0.95 + it.hx, Math.min(0.95 - it.hx, it.x));
      const origY = Math.max(-0.76 + it.hy, Math.min(0.74 - it.hy, it.y));
      it.x = origX; it.y = origY;
      for (let step = 0; step < 6; step++) {
        const hit = placed.find(r => Math.abs(r.x - it.x) < r.hx + it.hx && Math.abs(r.y - it.y) < r.hy + it.hy);
        if (!hit) break;
        const upY = hit.y + hit.hy + it.hy;
        /* Ưu tiên nhích nhẹ lên trên trong phạm vi gần đối tượng; nếu vượt quá biên hoặc đẩy quá xa thì lệch ngang gọn gàng */
        if (upY <= 0.74 - it.hy && upY - origY <= 0.24) {
          it.y = upY;
        } else {
          const dir = (it.x >= hit.x ? 1 : -1) || (it.idx % 2 ? 1 : -1);
          const nx = Math.max(-0.95 + it.hx, Math.min(0.95 - it.hx, hit.x + dir * (hit.hx + it.hx + 0.01)));
          if (Math.abs(nx - hit.x) >= hit.hx + it.hx - 0.02) {
            it.x = nx;
          } else {
            it.y = Math.max(-0.76 + it.hy, hit.y - hit.hy - it.hy);
          }
        }
      }
      placed.push(it);
      _v.set(it.x, it.y, it.z).unproject(camera); it.s.position.copy(_v);
    });
    renderer.render(scene, camera);
    const b = $('#bar'); if (b) b.style.width = (T / cur.dur * 100) + '%';
  }
}
requestAnimationFrame(frame);

/* ---- khung 3D dùng chung (di chuyển giữa các màn hình) ---- */
const stage = document.createElement('div'); stage.id = 'stage'; stage.className = 'g';
stage.innerHTML = `<div id="stView"><img id="qimg" alt="Ảnh câu hỏi">
  <div class="stT"><div class="sg" id="stSeg"></div><span class="sp"></span>
  <button class="sb" id="pp" aria-label="Tạm dừng/Chạy">${ic('pause')}</button><button class="sb" id="rp" aria-label="Phát lại">${ic('replay')}</button><button class="sb" id="rc" aria-label="Góc nhìn gốc">${ic('aim')}</button><button class="sb" id="fs" aria-label="Phóng to khung">${ic('full')}</button></div>
  <div class="ldg"><i></i><span class="l1">Đang tải dữ liệu câu hỏi…</span><span class="l2">Không tải được. Hãy kiểm tra mạng.</span><button class="btn sm l2" data-act="rtry">Thử lại</button></div><div id="stBar"><i id="bar"></i></div><button class="thnext-btn" id="thNextStep" data-act="thnextstep" aria-label="Phần tiếp theo"></button><div class="hintc" id="hintc">Vuốt để xoay · chụm 2 ngón để phóng to</div></div>`;
stage.querySelector('#stView').prepend(canvas);
/* ảnh đề và ảnh biển báo nằm cuối file, có thể còn đang tải khi app đã mở */
const loading = () => document.readyState === 'loading', IMGN = new Set(window.__IMGN);
const WEB = window.__WEB || null; /* bản web: ảnh nằm ngoài HTML, chỉ tải khi cần; bản offline: null */
const signsPending = q => (q.cat === 5 || q.cat === 6) && !window.__SIGN.length && (!!WEB || loading());
const signsPendingTheory = () => !window.__SIGN.length && (!!WEB || loading());
const hasImg = q => IMGN.has(q.n) && (!!WEB || !!window.__IMG[q.n] || loading());
let waitT = 0;
const netSt = {}; /* khóa = số câu hoặc 'signs'; 1 đang tải, 2 lỗi */
function fetchData(k) {
  if (!WEB || netSt[k]) return;
  if (k === 'signs') {
    if (window.__SIGN.length) return; netSt[k] = 1;
    const s = document.createElement('script'); s.onload = () => { netSt[k] = 0; }; s.onerror = () => { netSt[k] = 2; s.remove(); };
    s.src = WEB.signs; document.head.appendChild(s);
  } else {
    if (!IMGN.has(k) || window.__IMG[k]) return; netSt[k] = 1;
    const im = new Image(); im.onload = () => { window.__IMG[k] = im.src; netSt[k] = 0; }; im.onerror = () => { netSt[k] = 2; };
    im.src = WEB.img + k + '.jpg';
  }
}
const retryData = () => {
  for (const k in netSt) if (netSt[k] === 2) netSt[k] = 0;
  if (R.v === 'q' && stage.classList.contains('wait')) setStage(S.stm);
  else if (R.v === 'theory1' && stage.classList.contains('wait')) { const c = curTheory(); setStageTheory(c.topic, c.modeId, c.subId); }
};
if (WEB) {
  addEventListener('online', retryData);
  if (DB.set.show3d) fetchData('signs');
}
let stMode = '3d';
const allow3d = () => !(S.mode === 'exam') && !!DB.set.show3d;
function setStage(mode) {
  const q = QS[S.idx]; let m = mode; if (!allow3d()) m = hasImg(q) ? 'img' : 'off'; if (m === 'img' && !hasImg(q)) m = allow3d() ? '3d' : 'off';
  stMode = m; stage.classList.toggle('im', m === 'img'); stage.classList.toggle('off', m === 'off');
  const qi = stage.querySelector('#qimg'), src = window.__IMG[q.n];
  if (m === 'img') { /* --ty = cao/rộng của ảnh: khung đề cao vừa ảnh, không chừa dải trắng trên dưới */
    if (src) { qi.onload = () => { if (qi.naturalWidth) stage.style.setProperty('--ty', (qi.naturalHeight / qi.naturalWidth).toFixed(4)); }; qi.src = src; if (qi.complete) qi.onload(); }
    else qi.removeAttribute('src');
  }
  stage.classList.toggle('mot', m === 'img' && !allow3d()); /* chỉ có ảnh (đang thi / tắt 3D): bỏ luôn thanh nút */
  const wait = m === 'img' ? !src : m === '3d' && signsPending(q);
  const key = m === 'img' ? q.n : 'signs';
  if (wait) fetchData(key);
  const fail = wait && netSt[key] === 2;
  stage.classList.toggle('wait', wait); stage.classList.toggle('fail', fail); clearTimeout(waitT);
  if (wait && !fail) waitT = setTimeout(() => { if (R.v === 'q') setStage(S.stm); }, 250);
  else if (!wait && m === '3d') { loadScene(S.idx); }
  stageOn = m === '3d' && !wait;
  const nb = stage.querySelector('#thNextStep'); if (nb) { nb.style.display = 'none'; nb.classList.remove('ready'); }
  const seg = stage.querySelector('#stSeg');
  seg.innerHTML = allow3d() && hasImg(q) ? `<button data-act="stm" data-m="img" class="${m === 'img' ? 'on' : ''}">${ic('img')}<span class="lb">Ảnh đề</span></button><button data-act="stm" data-m="3d" class="${m === '3d' ? 'on' : ''}">${ic('cube')}3D</button>` : m === 'img' ? `<button class="on" style="pointer-events:none">${ic('img')}<span class="lb">Ảnh đề</span></button>` : `<button class="on" style="pointer-events:none">${ic('cube')}<span class="lb">Mô hình </span>3D</button>`;
  if (typeof fx !== 'undefined' && fx.syncLiquid) requestAnimationFrame(() => fx.syncLiquid(seg, true));
  const hc = stage.querySelector('#hintc'); hc.style.display = m === '3d' ? '' : 'none'; hc.style.animation = 'none'; void hc.offsetWidth; hc.style.animation = '';
  const qv = $('.qv'); if (qv) qv.classList.toggle('nostage', m === 'off');
}

/* ================= trạng thái & danh sách ================= */
const idxs = f => { const o = []; for (let i = 0; i < N; i++) if (inBank(QS[i]) && f(QS[i], i)) o.push(i); return o; };
const bankN = () => { let n = 0; for (let i = 0; i < N; i++) if (inBank(QS[i])) n++; return n; };
const pc = (a, b) => b ? a / b : 0;
const LISTS = {
  all: { t: 'Tất cả câu hỏi', f: () => idxs(() => true) },
  crit: { t: 'Câu điểm liệt', f: () => idxs(q => isCrit(q)) },
  freq: { t: 'Câu hay sai', f: () => idxs(q => FREQ_WRONG.has(q.n)) },
  wrong: { t: 'Câu làm sai', f: () => idxs(q => DB.ans[q.n] && !DB.ans[q.n].ok) },
  saved: { t: 'Câu đã lưu', f: () => idxs(q => DB.saved[q.n]) },
  hard: { t: 'Câu sai nhiều', f: () => idxs(q => (DB.wrong[q.n] || 0) >= 2).sort((a, b) => (DB.wrong[QS[b].n] || 0) - (DB.wrong[QS[a].n] || 0)) }
};
for (const c in CAT) LISTS['cat' + c] = { t: CAT[c].n, f: () => idxs(q => q.cat === +c) };
const stOf = i => { const a = DB.ans[QS[i].n]; return a ? (a.ok ? 'ok' : 'bad') : ''; };
const stats = () => { let ok = 0, tot = 0; for (let i = 0; i < N; i++) { if (!inBank(QS[i])) continue; const a = DB.ans[QS[i].n]; if (a) { tot++; if (a.ok) ok++; } } return { ok, tot, acc: tot ? Math.round(ok / tot * 100) : 0 }; };
const catStat = c => { let ok = 0, tot = 0, n = 0; for (let i = 0; i < N; i++) if (QS[i].cat === c && inBank(QS[i])) { n++; const a = DB.ans[QS[i].n]; if (a) { tot++; if (a.ok) ok++; } } return { ok, tot, n }; };
const ring = (p, sz = 84, sw = 9, mid = '') => { const r = (sz - sw) / 2, c = 2 * Math.PI * r; return `<svg width="${sz}" height="${sz}" viewBox="0 0 ${sz} ${sz}" style="flex:none"><defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6a7bff"/><stop offset=".6" stop-color="#a066ff"/><stop offset="1" stop-color="#ff7ac6"/></linearGradient></defs><circle cx="${sz / 2}" cy="${sz / 2}" r="${r}" fill="none" stroke="rgba(160,170,210,.25)" stroke-width="${sw}"/><circle cx="${sz / 2}" cy="${sz / 2}" r="${r}" fill="none" stroke="url(#rg)" stroke-width="${sw}" stroke-linecap="round" stroke-dasharray="${Math.max(0.001, c * p)} ${c}" transform="rotate(-90 ${sz / 2} ${sz / 2})"/><text x="50%" y="50%" text-anchor="middle" dominant-baseline="central" fill="currentColor" font-weight="800" font-size="${sz * 0.24}">${mid}</text></svg>`; };
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const shuf = (a, r) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
/* đề thi thật: đúng số câu, cơ cấu theo chương và 1 câu điểm liệt như văn bản quy định */
function buildExam(seed, r = rule()) {
  const rd = rng(seed), used = new Set(), out = [];
  const cp = shuf(idxs(q => isCrit(q)), rd); if (cp.length) { out.push(cp[0]); used.add(cp[0]); }
  const byN = (x, y) => QS[x].n - QS[y].n;
  compFor(r).forEach(([k, n]) => { const g = shuf(idxs((q, i) => POOL[k][1](q) && !isCrit(q) && !used.has(i)), rd).slice(0, n); g.forEach(i => used.add(i)); out.push(...g.sort(byN)); });
  if (out.length < r.count) { const g = shuf(idxs((q, i) => !used.has(i)), rd).slice(0, r.count - out.length); out.push(...g.sort(byN)); }
  return out; /* thứ tự như đề thật: câu điểm liệt, rồi các chương 1→6, trong mỗi chương xếp theo số câu tăng dần */
}
/* bộ đề riêng (tùy chỉnh) */
function buildCustom(seed, o = {}) {
  const r0 = rule(), count = o.count || r0.count, cats = o.cats || [1, 2, 3, 4, 5, 6], crit = o.crit !== false, r = rng(seed);
  const ok = i => !o.newOnly || !DB.ans[QS[i].n];
  const W = { 1: 8, 2: 1, 3: 1, 4: 1, 5: 9, 6: 9 }; const used = new Set(); const out = [];
  if (crit) { const cp = shuf(idxs((q, i) => isCrit(q) && cats.includes(q.cat) && ok(i)), r); if (cp.length) { out.push(cp[0]); used.add(cp[0]); } }
  const need = count - out.length, tot = cats.reduce((a, c) => a + W[c], 0);
  const qt = cats.map(c => ({ c, v: need * W[c] / tot })); qt.forEach(x => x.n = Math.floor(x.v)); let rest = need - qt.reduce((a, x) => a + x.n, 0);
  qt.slice().sort((a, b) => (b.v - b.n) - (a.v - a.n)).forEach(x => { if (rest > 0) { x.n++; rest--; } });
  qt.forEach(x => { shuf(idxs((q, i) => q.cat === x.c && ok(i) && !used.has(i) && !isCrit(q)), r).slice(0, x.n).forEach(i => { out.push(i); used.add(i); }); });
  if (out.length < count) shuf(idxs((q, i) => cats.includes(q.cat) && !used.has(i)), r).slice(0, count - out.length).forEach(i => { out.push(i); used.add(i); });
  const c0 = out.length && isCrit(QS[out[0]]) && crit ? out.shift() : null; out.sort((x, y) => QS[x].cat - QS[y].cat || QS[x].n - QS[y].n); if (c0 != null) out.unshift(c0); return out;
}
const passOf = (n, r = rule()) => n === r.count ? r.pass : Math.ceil(n * r.pass / r.count);
const minOf = (n, r = rule()) => n === r.count ? r.min : Math.max(5, Math.round(n * r.min / r.count));

/* ================= session ================= */
let S = { mode: 'study', list: [], pos: 0, idx: 0, title: '', back: 'home', picks: {}, redo: {}, exam: null, result: null, stm: '3d' };
let R = { v: 'home', p: {} }; let tmr = null;
const q0 = () => QS[S.idx];
/* số hiển thị: ôn tập = số câu trong bộ 600; thi thử / xem lại = thứ tự trong đề */
const soCau = (i, p) => S.mode === 'exam' ? p + 1 : S.mode === 'review' && S.result ? S.result.list.indexOf(i) + 1 : QS[i].n;
function startStudy(list, pos, title, back = 'home', backP = {}) {
  if (!list.length) return toast('Danh sách đang trống');
  S = { mode: 'study', list, pos: Math.max(0, Math.min(pos, list.length - 1)), idx: 0, title, back, backP, picks: {}, redo: {}, exam: null, result: null, stm: 'img' };
  S.idx = S.list[S.pos]; nav('q');
}
function startExam(def) {
  S = { mode: 'exam', list: def.list, pos: 0, idx: def.list[0], title: def.title, back: 'exams', backP: {}, picks: {}, redo: {}, stm: 'img', result: null, heard: {}, exam: { id: def.id, key: def.key, t0: Date.now(), dur: def.min * 60, pass: def.pass, total: def.list.length, done: false } };
  nav('q'); clearInterval(tmr); tmr = setInterval(tick, 1000);
  def.list.forEach(i => fetchData(QS[i].n)); /* tải trước ảnh của cả đề để không phải chờ khi đồng hồ chạy */
}
function startReview(list, picks, title, pos = 0) {
  S = { mode: 'review', list, pos, idx: list[pos], title, back: 'result', backP: {}, picks, redo: {}, exam: null, result: S.result, stm: 'img' }; nav('q');
}
const kqCau = (i, picks) => picks[i] == null ? 'trong' : QS[i].ans.includes(picks[i]) ? 'ok' : 'bad';
const fmt = s => { s = Math.max(0, s | 0); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
function tick() {
  if (!S.exam || S.exam.done) return clearInterval(tmr);
  const left = S.exam.dur - (Date.now() - S.exam.t0) / 1000; const el = $('#timer');
  if (el) { el.lastChild.textContent = fmt(left); el.classList.toggle('low', left < 60); }
  if (left <= 0) { toast('Hết giờ — hệ thống tự nộp bài'); finishExam(); }
}
function finishExam() {
  const e = S.exam; if (!e || e.done) return; e.done = true; clearInterval(tmr);
  let score = 0, wrong = [], blank = 0, critFail = false;
  S.list.forEach(i => { const q = QS[i], p = S.picks[i]; const ok = p != null && q.ans.includes(p);
    if (p == null) blank++;
    if (ok) score++; else { wrong.push(i); if (isCrit(q)) critFail = true; }
    if (p != null) { DB.ans[q.n] = { p, ok, t: Date.now() }; if (!ok) DB.wrong[q.n] = (DB.wrong[q.n] || 0) + 1; }
  });
  const pass = score >= e.pass && !critFail; const sec = Math.min(e.dur, Math.round((Date.now() - e.t0) / 1000));
  stopTTS();
  const res = { id: e.id, score, total: e.total, pass, critFail, blank, wrong, sec, need: e.pass, title: S.title, picks: S.picks, list: S.list, cls: clsCode(), reg: DB.set.reg, rand: !e.key };
  if (e.key) { const o = DB.exams[e.key]; if (!o || score >= o.score) DB.exams[e.key] = { score, total: e.total, pass, ts: Date.now() }; }
  DB.hist.unshift({ t: S.title + ' · hạng ' + clsCode(), score, total: e.total, pass, ts: Date.now(), sec, critFail }); DB.hist = DB.hist.slice(0, 40);
  DB.days[today()] = (DB.days[today()] || 0) + (e.total - blank); save();
  S.result = res; window.__REV = false; nav('result', {}, true);
}

/* ================= hiệu ứng ================= */
const fx = initFx({ motion: motionOn, swipe: () => {
  if (R.v === 'q') {
    const st = $('#stage');
    const els = st && st.classList.contains('max') ? [$('#qcol')] : [$('#stageHost'), $('#qcol')];
    return { el: $('#qcol'), els: els.filter(Boolean), prev: S.pos > 0 ? () => gopos(S.pos - 1) : null, next: S.pos < S.list.length - 1 ? () => gopos(S.pos + 1) : null };
  }
  if (R.v === 'cat') return { el: $('#screen'), prev: () => A.back2(), next: null };
  const i = TABS.findIndex(t => t[0] === R.v); if (i < 0) return null;
  return { el: $('#screen'), prev: i > 0 ? () => nav(TABS[i - 1][0]) : null, next: i < TABS.length - 1 ? () => nav(TABS[i + 1][0]) : null };
} });
const ORDER = ['home', 'theory', 'theory1', 'learn', 'cat', 'exams', 'notebook', 'me', 'cls', 'result', 'q'];
let lastKey = null, lastV = null, lastQ = null;

/* ================= cài ứng dụng lên máy (màn hình chính) ================= */
let bip = null;
const daCai = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const laIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
addEventListener('beforeinstallprompt', e => { e.preventDefault(); bip = e; if (R && R.v === 'me') render(); });
addEventListener('appinstalled', () => { bip = null; toast('Đã cài ứng dụng'); if (R && R.v === 'me') render(); });
const caiDuoc = () => !daCai();
function caiApp() {
  if (bip) { bip.prompt(); bip.userChoice.finally(() => { bip = null; if (R.v === 'me') render(); }); return; }
  if (laIos()) return modal(`<h3>Cài lên iPhone / iPad</h3><ol class="cai-b"><li>Mở trang này bằng <b>Safari</b></li><li>Bấm nút <b>Chia sẻ</b> (ô vuông có mũi tên lên)</li><li>Chọn <b>Thêm vào MH chính</b> rồi bấm <b>Thêm</b></li></ol><div class="row" style="margin-top:14px"><button class="btn pri sp" data-act="mclose">Đã hiểu</button></div>`);
  modal(`<h3>Cài lên máy</h3><ol class="cai-b"><li>Mở trang này bằng <b>Chrome</b></li><li>Bấm nút menu <b>⋮</b> ở góc trên</li><li>Chọn <b>Thêm vào màn hình chính</b> (hoặc <b>Cài đặt ứng dụng</b>)</li></ol><div class="row" style="margin-top:14px"><button class="btn pri sp" data-act="mclose">Đã hiểu</button></div>`);
}

/* mở trên điện thoại mà chưa thêm vào màn hình chính thì mời cài (mỗi lần mở trình duyệt một lần, không chen vào lúc làm bài) */
const KHOA_CAI = 'gplx3d_de_sau_cai';
function moiCai(lan = 0) {
  if (daCai() || !(laIos() || /android|mobile/i.test(navigator.userAgent)) || !/^https?:$/.test(location.protocol)) return;
  try { if (sessionStorage.getItem(KHOA_CAI)) return; } catch (e) { }
  if (R.v === 'q' || $('#modal').classList.contains('on')) { if (lan < 60) setTimeout(() => moiCai(lan + 1), 5000); return; }
  try { sessionStorage.setItem(KHOA_CAI, '1'); } catch (e) { }
  modal(`<h3>Thêm vào màn hình chính</h3><div class="moicai"><img src="assets/app/icon-192.png" alt="" width="84" height="84"><p>Mở nhanh như một ứng dụng, không cần gõ lại địa chỉ.</p></div><div class="row" style="margin-top:16px"><button class="btn sp" data-act="mclose">Để sau</button><button class="btn pri sp" data-act="moicai">${ic('dl')}Cài đặt</button></div>`);
}

/* ================= điều hướng ================= */
const TABS = [['home', 'home', 'Trang chủ'], ['theory', 'cube', 'Lý thuyết'], ['learn', 'book', 'Ôn tập'], ['exams', 'exam', 'Thi thử'], ['notebook', 'mark', 'Sổ tay'], ['me', 'user', 'Cá nhân']];
const inExam = () => S.mode === 'exam' && S.exam && !S.exam.done && R.v === 'q';
function guard(fn) {
  if (!inExam()) return fn();
  modal(`<h3>Thoát bài thi?</h3><p class="muted">Bài đang làm sẽ không được chấm. Bạn có thể nộp bài ngay để xem điểm.</p><div class="row wrap" style="margin-top:18px"><button class="btn sp" data-act="mclose">Tiếp tục thi</button><button class="btn dng sp" data-act="exitexam">Thoát</button></div><button class="btn pri" style="width:100%;margin-top:10px" data-act="submit">Nộp bài & xem điểm</button>`);
  window.__after = fn;
}
/* Nút Back (điện thoại / trình duyệt): đóng lớp phủ trên cùng thay vì rời màn hình đang học.
   Mỗi lớp mở thêm một bước lịch sử; lớp tự đóng (nút ✕, bấm ra ngoài) thì lùi lại bước đó. */
const OV = []; let ovSkip = 0, ovId = 0;
function ovOpen(close) {
  if (OV.some(o => o.close === close)) return;
  const id = ++ovId; OV.push({ id, close });
  history.pushState({ ...(history.state || {}), ov: id }, '', location.href);
}
function ovDone(close) {
  const i = OV.findIndex(o => o.close === close); if (i < 0) return;
  const { id } = OV.splice(i, 1)[0], url = location.href;
  setTimeout(() => { if (location.href === url && history.state && history.state.ov === id) { ovSkip++; history.back(); } }, 0);
}
function nav(v, p = {}, replace = false) {
  R = { v, p }; const url = v === 'q' ? '#/q' : '#/' + v;
  if (replace) history.replaceState({ v, p }, '', url); else history.pushState({ v, p }, '', url);
  render();
}
window.addEventListener('popstate', e => {
  if (ovSkip) { ovSkip--; return; }
  if (OV.length) { OV.pop().close(); return; }
  const st = e.state || { v: 'home', p: {} };
  if (inExam() && st.v !== 'q') { history.pushState({ v: 'q', p: {} }, '', '#/q'); return guard(() => nav(st.v, st.p, true)); }
  if (st.v === 'q' && !S.list.length) return nav('home', {}, true);
  R = st; render();
});
const rail = () => `<div class="brand"><div class="lg">${ic('wheel')}</div><div><b>Lái xe B · 3D</b><span>Hạng ${clsCode()} · ${bankName()} câu</span></div><button class="ib hide" data-act="rail" title="Ẩn thanh bên" aria-label="Ẩn thanh bên">${ic('l')}</button></div>` +
  TABS.map(t => `<button class="nv ${tabOn() === t[0] ? 'on' : ''}" data-act="tab" data-v="${t[0]}">${ic(t[1])}${t[2]}</button>` + (t[0] === 'exams' ? `<button class="nv" data-act="sahinh">${ic('wheel')}Sa hình 3D</button>` : '')).join('') +
  `<div class="rp"><div class="row"><b style="font-size:.9rem">Tiến độ</b><span class="sp"></span><span class="small muted">${stats().ok}/${bankN()}</span></div><div class="bar" style="margin-top:8px"><i style="width:${pc(stats().ok, bankN()) * 100}%"></i></div><button class="btn sm" style="width:100%;margin-top:12px" data-act="theme">${ic('moon')}Đổi giao diện</button></div>`;
const tabOn = () => R.v === 'q' ? (S.mode === 'exam' ? 'exams' : 'learn') : (R.v === 'cat' ? 'learn' : R.v === 'theory1' ? 'theory' : R.v === 'result' ? 'exams' : R.v);
function chrome() {
  const railEl = $('#rail');
  const on = tabOn();
  if (!railEl.querySelector('button.nv')) {
    railEl.innerHTML = rail();
  } else {
    const sub = railEl.querySelector('.brand span');
    if (sub) sub.textContent = `Hạng ${clsCode()} · ${bankName()} câu`;
    for (const b of railEl.querySelectorAll('button.nv')) b.classList.toggle('on', b.dataset.v === on);
    const st = stats(), bn = bankN();
    const prog = railEl.querySelector('.rp .small.muted');
    if (prog) prog.textContent = `${st.ok}/${bn}`;
    const barI = railEl.querySelector('.rp .bar i');
    if (barI) barI.style.width = `${pc(st.ok, bn) * 100}%`;
  }
  /* thanh dưới chỉ dựng một lần rồi đổi trạng thái: không nháy, không giật khi chuyển mục */
  const tabs = $('#tabs');
  if (!tabs.querySelector('button')) tabs.innerHTML = TABS.map(t => `<button data-act="tab" data-v="${t[0]}">${ic(t[1])}<span>${t[2]}</span></button>`).join('');
  for (const b of tabs.querySelectorAll('button')) b.classList.toggle('on', b.dataset.v === on);
  document.body.classList.toggle('inq', R.v === 'q' || R.v === 'theory1');
  document.body.classList.toggle('norail', !DB.set.rail);
  const rb = $('#railbtn'); if (!rb.firstElementChild) rb.innerHTML = ic('r');
  fx.syncLiquid(tabs, true);
  fx.syncLiquid(railEl, true);
}
function render() {
  const host = $('#screen'); stageOn = false;
  if (R.v !== 'q') stopTTS();
  if (!DB.set.cls && R.v !== 'q') R = { v: 'cls', p: { first: 1 } };
  const V = { home, theory, theory1, learn, cat, exams, notebook, me, result, cls: clsv, q: qscreen }[R.v] || home;
  const key = R.v + JSON.stringify(R.p || {}), changed = key !== lastKey, dir = !lastV || lastV === R.v ? 0 : Math.sign(ORDER.indexOf(R.v) - ORDER.indexOf(lastV));
  lastKey = key; lastV = R.v; if (R.v !== 'q' || changed) lastQ = null;
  host.innerHTML = V(); chrome();
  if (R.v === 'q') { $('#stageHost').appendChild(stage); renderQ(); }
  else if (R.v === 'theory1') { $('#theoryStageHost').appendChild(stage); mountTheory(); }
  else if (changed) { window.scrollTo(0, 0); }
  if (changed && R.v !== 'q' && R.v !== 'theory1') fx.enter(host, dir);
  if (R.v === 'home') bindHomeSearch();
  if (R.v === 'learn') bindSearch();
  if (R.v === 'theory') bindTheorySearch();
  requestAnimationFrame(() => fx.syncLiquid(host, true));
}

function clsv() {
  const first = !!(R.p && R.p.first), cur = DB.set.cls, reg = DB.set.reg;
  const bankLbl = { A: '250 câu', B1: '300 câu', all: '600 câu' };
  const card = c => { const r = CLS[c][reg], on = cur === c; return `<button class="g clc ${on ? 'on' : ''}" data-act="clspick" data-c="${c}"><div class="cb">${c}</div><div class="sp"><b>Hạng ${c}</b><span class="small muted">${CLS[c].d}</span><span class="chips"><i>${r[0]} câu</i><i>${r[1]} phút</i><i>đạt ${r[2]}/${r[0]}</i><i>bộ ${bankLbl[CLS[c].bank]}</i></span></div>${on ? ic('ck') : ''}</button>`; };
  return `<div class="fade clsv">${head(first ? 'Chọn hạng bằng lái' : 'Đổi hạng bằng lái', first ? 'Số câu hỏi, thời gian và điểm đạt sẽ được áp dụng đúng theo hạng bạn chọn.' : 'Số câu và cấu trúc đề thi thử thay đổi theo hạng.', first ? '' : `<button class="btn sm" data-act="back2">${ic('l')}Quay lại</button>`)}
  <div class="g" style="padding:14px;margin-bottom:12px"><div class="small muted" style="margin-bottom:8px">Thời điểm thi sát hạch</div>
  <div class="seg" data-lkey="cls-reg"><button class="${reg === 'now' ? 'on' : ''}" data-act="clsreg" data-v="now">Trước 01/03/2027</button><button class="${reg === 'y27' ? 'on' : ''}" data-act="clsreg" data-v="y27">Từ 01/03/2027</button></div>
  <p class="small muted" style="margin-top:10px;line-height:1.55">${reg === 'now' ? 'Cơ cấu hiện hành theo Công văn 2262/CSGT-P5: hạng A1/A/B1 thi 25 câu; B 30 câu; C1 35 câu; C 40 câu; D1, D2, D và các hạng kéo rơ moóc 45 câu. Mỗi đề có đúng 1 câu điểm liệt.' : 'Từ 01/03/2027 (Thông tư 108/2026/TT-BCA) số câu mỗi đề tăng: A1/A 40 câu, B1/B 50 câu, C1 60, C 70, D1/D2/D 80, các hạng kéo rơ moóc 90 câu. Phân bổ theo nhóm nội dung trong ứng dụng là ước tính theo tỉ lệ hiện hành.'}</p></div>
  ${CLS_GROUPS.map(g => `<div class="sec"><h2>${g[0]}</h2></div><div class="clg">${g[1].map(card).join('')}</div>`).join('')}
  <p class="small muted" style="margin:14px 4px;line-height:1.55">Bộ câu hỏi: hạng A1, A dùng 250 câu; B1 dùng 300 câu; các hạng còn lại dùng đủ 600 câu. Bạn có thể đổi hạng bất cứ lúc nào ở Trang chủ hoặc Cá nhân.</p></div>`;
}

/* ================= các màn hình ================= */
function head(t, sub, right = '') { return `<div class="ph"><div class="sp"><h1>${t}</h1>${sub ? `<div class="sub">${sub}</div>` : ''}</div>${right}</div>`; }
const QK_DEFS = [['all', 'book', 'Tất cả câu hỏi', ['#6a7bff', '#7aa2ff']], ['crit', 'warn', 'Câu điểm liệt', ['#ff6b81', '#ff9a6b']], ['freq', 'fire', 'Câu hay sai', ['#ff7b54', '#ffb347']], ['wrong', 'x', 'Câu làm sai', ['#ff7ac6', '#ff9a8b']], ['saved', 'mark', 'Câu đã lưu', ['#ffb347', '#ffd166']]];
const renderQuickGrid = (sauTatCa = '') => QK_DEFS.map(k => `<button class="g qk fade" data-act="list" data-k="${k[0]}"><div class="ti" style="background:${grad(k[3])}">${ic(k[1])}</div><div class="sp"><b>${k[2]}</b><small>${LISTS[k[0]].f().length} câu</small></div></button>` + (k[0] === 'all' ? sauTatCa : '')).join('');
// ô Thi thử nằm ngay sau "Tất cả câu hỏi" ở Trang chủ
const examTile = (rl, best) => `<button class="g qk fade" data-act="tab" data-v="exams"><div class="ti" style="background:${grad(['#a066ff', '#6a7bff'])}">${ic('exam')}</div><div class="sp"><b>Thi thử</b><small>${best != null ? 'Cao nhất ' + best + '/' + rl.count : rl.count + ' câu · ' + rl.min + ' phút'}</small></div></button>`;
// ô Lý thuyết lấp chỗ trống thứ sáu ở tab Ôn tập
const theoryTile = () => `<button class="g qk fade" data-act="tab" data-v="theory"><div class="ti" style="background:${grad(['#22c58b', '#2dd4bf'])}">${ic('cube')}</div><div class="sp"><b>Lý thuyết</b><small>${THEORY_TOPICS.length} chuyên đề</small></div></button>`;
const isDesktopSplit = () => window.innerWidth >= 960 && (window.innerWidth / Math.max(1, window.innerHeight)) >= 0.8;

const theoryStat = () => {
  let done = 0;
  THEORY_TOPICS.forEach(t => {
    const rec = DB.theory[t.id];
    if (rec && rec.quiz) {
      const ok = t.quiz.filter(qn => rec.quiz[qn] && rec.quiz[qn].ok).length;
      if (ok === t.quiz.length) done++;
    }
  });
  return { done, total: THEORY_TOPICS.length };
};

function home() {
  const s = stats(), BN = bankN(), pct = pc(s.ok, BN); const lastL = LISTS.all.f(); const lastI = lastL.includes(DB.last) ? DB.last : lastL[0]; const rl = rule();
  const hour = new Date().getHours(); const hi = hour < 11 ? 'Chào buổi sáng' : hour < 18 ? 'Chào buổi chiều' : 'Chào buổi tối';
  const best = DB.hist.length ? Math.max(...DB.hist.map(h => h.score)) : null;
  const days = []; for (let k = 6; k >= 0; k--) { const d = new Date(Date.now() - k * 864e5); const key = d.toISOString().slice(0, 10); days.push({ key, n: DB.days[key] || 0, l: ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][d.getDay()] }); }
  const mx = Math.max(5, ...days.map(d => d.n)); let streak = 0; for (let k = days.length - 1; k >= 0; k--) { if (days[k].n > 0) streak++; else if (k !== days.length - 1) break; }
  const week = days.reduce((a, d) => a + d.n, 0);
  const tips = [...new Set(QS.filter(inBank).map(q => q.tip))]; const tip = tips[Math.floor(Date.now() / 864e5) % tips.length];
  const ts = theoryStat();
  return `<div class="home-search-pin"><label class="g search"><span class="muted">${ic('search')}</span><input id="hsq" type="search" placeholder="Tìm: gồ giảm tốc, nồng độ cồn…" autocomplete="off"><button type="button" class="hsq-clr" id="hsqClr" hidden aria-label="Xóa tìm kiếm">${ic('x')}</button></label></div>
  <div id="hsres"></div>
  <div id="hbody"><div class="bento fade">
  <div class="g hero"><div class="sp"><div class="row wrap" style="gap:8px"><span class="pill">${ic('fire')}${streak ? streak + ' ngày liên tiếp' : 'Bắt đầu hôm nay'}</span><button class="pill cls" data-act="clsedit">${ic('wheel')}Hạng ${clsCode()} · ${REG[DB.set.reg]} ${ic('r')}</button></div><h1 style="margin-top:12px">${hi}!</h1>
    <p>${s.tot ? `Bạn đã làm ${s.tot} câu, đúng ${s.acc}%. Tiếp tục để lên ${Math.min(100, Math.round(pct * 100) + 5)}%.` : 'Mỗi câu hỏi đều có mô hình 3D mô phỏng tình huống. Chọn đáp án để xem giải thích.'}</p>
    <button class="btn pri" data-act="cont">${ic('play')}${s.tot ? 'Tiếp tục câu ' + QS[lastI].n : 'Bắt đầu học'}</button></div>${ring(pct, 104, 11, Math.round(pct * 100) + '%')}</div>
  <div class="s6 wide" style="margin-top:4px"><div class="sec pin" style="margin-top:10px"><h2>${ic('zap')}Ôn nhanh</h2></div><div class="qkg six">${renderQuickGrid(examTile(rl, best))}</div></div>
  <button class="g thbanner s6 wide" data-act="tab" data-v="theory">
    <div class="ti" style="background:${grad(['#6a7bff', '#22c58b'])}">${ic('cube')}</div>
    <div class="sp"><h3>Lý thuyết 3D tương tác</h3><p>11 chuyên đề cốt lõi</p></div>
    <div class="thbmeta"><b>${ts.done}/${ts.total}</b><span>hoàn thành</span></div>${ic('r')}
  </button>
  <button class="g thbanner s6 wide" data-act="sahinh">
    <div class="ti" style="background:${grad(['#2563eb', '#0ea5e9'])}">${ic('wheel')}</div>
    <div class="sp"><h3>Sa hình 3D · Tập lái trong hình</h3><p>Hạng B · Số sàn &amp; Tự động · Sân phẳng &amp; Dốc 10%</p></div>
    <div class="thbmeta"><b>GĐ1</b><span>chạy thử</span></div>${ic('r')}
  </button>
  <div class="s6 wide" style="margin-top:2px"><div class="sec" style="margin-top:10px"><h2>Ôn theo nhóm</h2><button data-act="tab" data-v="learn">Xem tất cả</button></div>
  <div class="hs">${Object.keys(CAT).map(c => { const x = catStat(+c); return `<button class="g cc" data-act="list" data-k="cat${c}"><div class="top"><div class="ti" style="width:40px;height:40px;border-radius:13px;display:grid;place-items:center;color:#fff;background:${grad(CAT[c].c)}">${ic(CAT[c].ic)}</div>${ring(pc(x.ok, x.n), 46, 5, '')}</div><h3>${CAT[c].n}</h3><div class="n">${x.ok}/${x.n} câu đúng</div></button>`; }).join('')}</div></div>
  <div class="g tile s3"><div class="row"><h3>Tuần này</h3><span class="sp"></span><span class="small muted">${week} câu</span></div><div class="bars">${days.map(d => `<div><i style="height:${Math.max(7, d.n / mx * 100)}%;opacity:${d.n ? 1 : .35}"></i><span>${d.l}</span></div>`).join('')}</div></div>
  <div class="g tile s3"><div class="row" style="color:var(--warn)">${ic('bulb')}<h3 style="color:var(--tx)">Mẹo hôm nay</h3></div><p style="font-size:.95rem;color:var(--tx);line-height:1.5">${esc(tip)}</p><button class="btn sm" style="align-self:flex-start;margin-top:4px" data-act="tab" data-v="notebook" data-t="tips">Xem thêm mẹo</button></div>
  </div>${sync.card()}</div>`;
}
function bindHomeSearch() {
  const inp = $('#hsq'), clr = $('#hsqClr'), body = $('#hbody'), res = $('#hsres');
  if (!inp || !body || !res) return;
  const run = () => {
    const v = inp.value.trim();
    if (clr) clr.hidden = !v;
    body.style.display = v ? 'none' : '';
    if (!v) { res.innerHTML = ''; return; }
    const f = fold(v);
    const hit = /^\d+$/.test(v)
      ? idxs(q => String(q.n).startsWith(v))
      : idxs(q => fold(q.q + ' ' + q.opts.join(' ')).includes(f));
    window.__hHits = hit;
    res.innerHTML = `<div class="sec"><h2>${hit.length} kết quả tìm kiếm</h2></div>` + (hit.length
      ? `<div class="lst">${hit.slice(0, 40).map((i, k) => liq(i, 'open-h-hit', k)).join('')}</div>`
      : `<div class="empty g">${ic('search')}<div>Không tìm thấy câu hỏi phù hợp</div></div>`);
  };
  inp.oninput = run;
  if (clr) clr.onclick = () => { inp.value = ''; run(); inp.focus(); };
}

/* ================= Lý thuyết 3D (11 chuyên đề) ================= */
function topicProgress(t) {
  const rec = DB.theory[t.id] || {};
  const qz = rec.quiz || {};
  const ok = t.quiz.filter(qn => qz[qn] && qz[qn].ok).length;
  const done = t.quiz.filter(qn => qz[qn]).length;
  return { ok, done, total: t.quiz.length, seen: !!rec.seen, full: ok === t.quiz.length };
}
function theory() {
  const ts = theoryStat();
  const nextTopic = THEORY_TOPICS.find(t => !topicProgress(t).full) || THEORY_TOPICS[0];
  return `${head('Lý thuyết 3D', '11 chuyên đề cốt lõi')}
  <label class="g search" style="margin-bottom:14px"><span class="muted">${ic('search')}</span><input id="thsq" type="search" placeholder="Tìm: vòng xuyến, vạch kẻ đường…" autocomplete="off"></label>
  <div id="thsres"></div>
  <div id="thhome">
  <div class="g thhero">
    <div class="sp">
      <div class="small muted">Hoàn thành ${ts.done}/${ts.total} chuyên đề</div>
      <div class="bar" style="margin:10px 0 12px"><i style="width:${pc(ts.done, ts.total) * 100}%"></i></div>
      <button class="btn pri sm" data-act="thopen" data-id="${nextTopic.id}">${ic('play')}${ts.done ? 'Học tiếp bài ' + nextTopic.no : 'Bắt đầu từ bài 01'}</button>
    </div>
    ${ring(pc(ts.done, ts.total), 76, 8, Math.round(pc(ts.done, ts.total) * 100) + '%')}
  </div>
  <div class="thgrid">${THEORY_TOPICS.map(t => {
    const p = topicProgress(t);
    return `<button class="g thcard fade" data-act="thopen" data-id="${t.id}">
      <div class="thno" style="background:${grad(t.accent)}">${t.no}</div>
      <div class="sp">
        <h3>${esc(t.title)}</h3>
        <p>${esc(t.short)}</p>
      </div>
      ${p.full ? `<span class="thck">${ic('ck')}</span>` : ic('r')}
    </button>`;
  }).join('')}</div></div>`;
}
function bindTheorySearch() {
  const inp = $('#thsq'); if (!inp) return;
  inp.oninput = () => {
    const v = inp.value.trim();
    const homeEl = $('#thhome'), resEl = $('#thsres');
    if (homeEl) homeEl.style.display = v ? 'none' : '';
    if (!v) { if (resEl) resEl.innerHTML = ''; return; }
    const f = fold(v);
    const thHits = THEORY_TOPICS.filter(t => fold(`${t.no} ${t.title} ${t.short} ${t.summary.map(x => x.k + ' ' + x.v).join(' ')} ${t.tips.join(' ')}`).includes(f));
    const qHits = /^\d+$/.test(v)
      ? idxs(q => String(q.n).startsWith(v))
      : idxs(q => fold(q.q + ' ' + q.opts.join(' ') + ' ' + (q.tip || '')).includes(f));
    window.__thHits = qHits;
    let html = '';
    if (thHits.length) {
      html += `<div class="sec"><h2>${thHits.length} chuyên đề lý thuyết</h2></div><div class="thgrid" style="margin-bottom:14px">${thHits.map(t => {
        const p = topicProgress(t);
        return `<button class="g thcard" data-act="thopen" data-id="${t.id}"><div class="thno" style="background:${grad(t.accent)}">${t.no}</div><div class="sp"><h3>${esc(t.title)}</h3><p>${esc(t.short)}</p><div class="thmeta">${t.modes.length} tình huống 3D · Ôn nhanh ${p.ok}/${p.total}</div></div>${p.full ? `<span class="thck">${ic('ck')}</span>` : ic('r')}</button>`;
      }).join('')}</div>`;
    }
    html += `<div class="sec"><h2>${qHits.length} câu hỏi phù hợp</h2></div>` + (qHits.length
      ? `<div class="lst">${qHits.slice(0, 40).map((i, k) => liq(i, 'open-th-hit', k)).join('')}</div>`
      : (!thHits.length ? `<div class="empty g">${ic('search')}<div>Không tìm thấy câu hỏi hoặc chuyên đề phù hợp</div></div>` : ''));
    if (resEl) resEl.innerHTML = html;
  };
}
function curTheory() {
  const id = (R.p && R.p.id) || THEORY_TOPICS[0].id;
  const idx = Math.max(0, THEORY_TOPICS.findIndex(t => t.id === id));
  const topic = THEORY_TOPICS[idx];
  const modeObj = (R.p && R.p.m && topic.modes.find(m => m.id === R.p.m)) || topic.modes[0];
  const modeId = modeObj.id;
  const subs = modeObj.subModes || null;
  const subId = subs ? ((R.p && R.p.s && subs.some(s => s.id === R.p.s)) ? R.p.s : subs[0].id) : '';
  return { topic, idx, modeId, modeObj, subId };
}
function renderTheorySub(modeObj, subId) {
  if (!modeObj || !modeObj.subModes || !modeObj.subModes.length) return '';
  return `<div class="thsub-bar g">
    <button class="tharr" type="button" data-scroll-dir="-1" data-scroll-for="thSub" aria-label="Cuộn trái">${ic('l')}</button>
    <div class="thsub" id="thSub">${modeObj.subModes.map(s => `<button class="${s.id === subId ? 'on' : ''}" data-act="thsub" data-s="${s.id}">${esc(s.label)}</button>`).join('')}</div>
    <button class="tharr" type="button" data-scroll-dir="1" data-scroll-for="thSub" aria-label="Cuộn phải">${ic('r')}</button>
  </div>`;
}
function renderTheoryQuiz(topic) {
  const rec = DB.theory[topic.id] || {};
  const qz = rec.quiz || {};
  const okCount = topic.quiz.filter(qn => qz[qn] && qz[qn].ok).length;
  const ansCount = topic.quiz.filter(qn => qz[qn]).length;
  return `<div class="thquiz">
    <div class="row" style="margin-bottom:10px">
      <h3 class="sp">${ic('exam')}Ôn nhanh cuối bài</h3>
      <span class="small muted">${okCount}/${topic.quiz.length} câu đúng</span>
    </div>
    ${topic.quiz.map((qn, qi) => {
      const idx = byN.get(qn);
      const q = QS[idx];
      if (!q) return '';
      const pickRec = qz[qn];
      const imgHtml = IMGN.has(q.n) ? `<img class="thqimg" src="img/${q.n}.jpg" alt="Hình minh họa câu ${q.n}" data-act="thzoom" data-src="img/${q.n}.jpg">` : '';
      return `<div class="thqitem">
        <div class="thqhead"><b>Câu ${qi + 1} · Bộ 600 (Câu ${q.n})</b>${isCrit(q) ? '<span class="pill crit">Điểm liệt</span>' : ''}</div>
        <div class="thqq">${esc(q.q)}</div>
        ${imgHtml}
        <div class="opts">${q.opts.map((o, i) => {
          let c = 'opt sm';
          if (pickRec) {
            if (q.ans.includes(i)) c += ' good';
            else if (pickRec.p === i) c += ' bad';
            c += ' lock';
          }
          return `<button class="${c}" data-act="thpick" data-qn="${q.n}" data-i="${i}"><b>${i + 1}</b><span>${esc(o)}</span><em>${ic(q.ans.includes(i) ? 'ck' : 'x')}</em></button>`;
        }).join('')}</div>
        ${pickRec ? `<div class="fb ${pickRec.ok ? 'ok' : 'no'}">${ic(pickRec.ok ? 'ck' : 'x')}<span>${pickRec.ok ? 'Chính xác!' : 'Chưa đúng — đáp án đúng là phương án ' + (q.ans[0] + 1)}</span></div><div class="thqwhy">${q.why}</div>` : ''}
      </div>`;
    }).join('')}
    <div class="thqz-nut">
      ${ansCount ? `<button class="btn sm" data-act="thredo">${ic('replay')}Làm lại ôn nhanh</button>` : ''}
      <button class="btn sm" data-act="list" data-k="${topic.catLink}">${ic('book')}Luyện thêm câu liên quan</button>
    </div>
  </div>`;
}
function theory1() {
  const { topic, idx, modeId, modeObj, subId } = curTheory();
  const diagHtml = topic.diagram ? `<figure class="thdiag"><img src="${esc(topic.diagram.src)}" alt="${esc(topic.diagram.caption || topic.title)}" data-act="thzoom" data-src="${esc(topic.diagram.src)}">${topic.diagram.caption ? `<figcaption>${esc(topic.diagram.caption)} <small>(chạm để phóng to)</small></figcaption>` : ''}</figure>` : '';
  const tblHtml = topic.table ? `<div class="thtbl-wrap">${topic.table.caption ? `<div class="thtbl-cap">${esc(topic.table.caption)}</div>` : ''}<div class="thtbl-sc"><table class="thtbl"><thead><tr>${topic.table.headers.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${topic.table.rows.map(row => `<tr>${row.map((cell, ci) => `<td${ci > 0 ? ' class="num"' : ''}>${esc(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>` : '';
  return `<div class="qv thv">
    <div class="qtop g">
      <button class="ib" data-act="thback" aria-label="Quay lại">${ic('l')}</button>
      <div class="tt"><b>${topic.no} · ${esc(topic.title)}</b><span>Bài ${idx + 1}/${THEORY_TOPICS.length} · Xoay 3D & chọn tình huống</span></div>
      <button class="ib t3 ${DB.set.show3d ? 'on' : ''}" data-act="t3dth" aria-label="Bật/tắt 3D">${ic('cube')}<i>${DB.set.show3d ? 'ON' : 'OFF'}</i></button>
      <button class="ib" data-act="thlist" aria-label="Danh sách 11 bài">${ic('grid')}</button>
    </div>
    <div id="thStageCol" class="thstagecol">
      <div id="theoryStageHost"></div>
      <div class="thmodes-bar g">
        <button class="tharr" type="button" data-scroll-dir="-1" data-scroll-for="thModes" aria-label="Cuộn trái">${ic('l')}</button>
        <div class="thmodes" id="thModes">${topic.modes.map(m => `<button class="${m.id === modeId ? 'on' : ''}" data-act="thmode" data-m="${m.id}">${esc(m.label)}</button>`).join('')}</div>
        <button class="tharr" type="button" data-scroll-dir="1" data-scroll-for="thModes" aria-label="Cuộn phải">${ic('r')}</button>
      </div>
      <div id="thSubWrap">${renderTheorySub(modeObj, subId)}</div>
    </div>
    <div class="qcol" id="qcol">
      <div class="qbox g">
        <div class="thsec-h">${ic('book')}Quy tắc trọng tâm</div>
        ${diagHtml}
        ${tblHtml}
        <div class="thrules">${topic.summary.map(r => `<div class="thrule"><b>${esc(r.k)}</b><span>${esc(r.v)}</span></div>`).join('')}</div>
        <div class="ex tp"><h4>${ic('fire')}Mẹo ghi nhớ nhanh</h4><ul class="thtips">${topic.tips.map(tp => `<li>${esc(tp)}</li>`).join('')}</ul></div>
        <div id="thQuizWrap">${renderTheoryQuiz(topic)}</div>
      </div>
    </div>
    <div class="qbar g">
      <button class="btn" data-act="thprev" ${idx === 0 ? 'disabled style="opacity:.45"' : ''}>${ic('l')}Bài trước</button>
      <button class="mid" data-act="thlist"><span>${idx + 1}/${THEORY_TOPICS.length}</span><small>${ic('grid')} 11 chuyên đề</small></button>
      <button class="btn pri" data-act="thnext" ${idx === THEORY_TOPICS.length - 1 ? 'disabled style="opacity:.45"' : ''}>Bài tiếp${ic('r')}</button>
    </div>
  </div>`;
}
const hScrollAC = {};
function bindHScroll(trackId) {
  if (hScrollAC[trackId]) { hScrollAC[trackId].abort(); delete hScrollAC[trackId]; }
  const track = document.getElementById(trackId);
  if (!track) return;
  const ac = new AbortController();
  hScrollAC[trackId] = ac;
  const sig = ac.signal;
  const bar = track.closest('.thmodes-bar, .thsub-bar');
  const arrL = bar ? bar.querySelector('[data-scroll-dir="-1"]') : null;
  const arrR = bar ? bar.querySelector('[data-scroll-dir="1"]') : null;
  const updateArrows = () => {
    const maxScroll = track.scrollWidth - track.clientWidth;
    const hasOverflow = maxScroll > 2;
    if (bar) bar.classList.toggle('no-ovf', !hasOverflow);
    if (arrL) arrL.disabled = !hasOverflow || track.scrollLeft <= 2;
    if (arrR) arrR.disabled = !hasOverflow || track.scrollLeft >= maxScroll - 2;
  };
  if (arrL) arrL.onclick = () => track.scrollBy({ left: -Math.max(170, track.clientWidth * 0.65), behavior: 'smooth' });
  if (arrR) arrR.onclick = () => track.scrollBy({ left: Math.max(170, track.clientWidth * 0.65), behavior: 'smooth' });
  track.addEventListener('scroll', updateArrows, { passive: true, signal: sig });
  track.addEventListener('wheel', e => {
    if (track.scrollWidth <= track.clientWidth + 2) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      e.preventDefault();
      track.scrollLeft += e.deltaY;
    }
  }, { passive: false, signal: sig });
  let down = false, startX = 0, startL = 0, dragged = false;
  track.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    down = true; dragged = false; startX = e.clientX; startL = track.scrollLeft;
  }, { signal: sig });
  window.addEventListener('pointermove', e => {
    if (!down) return;
    const dx = e.clientX - startX;
    if (!dragged && Math.abs(dx) > 5) {
      dragged = true;
      track.classList.add('dragging');
    }
    if (dragged) track.scrollLeft = startL - dx;
  }, { passive: true, signal: sig });
  window.addEventListener('pointerup', () => {
    if (!down) return;
    down = false;
    track.classList.remove('dragging');
    if (dragged) setTimeout(() => { dragged = false; }, 0);
  }, { passive: true, signal: sig });
  track.addEventListener('click', e => {
    if (dragged) { e.stopPropagation(); e.preventDefault(); dragged = false; }
  }, { capture: true, signal: sig });
  if ('ResizeObserver' in window) {
    const ro = new ResizeObserver(updateArrows);
    ro.observe(track);
    sig.addEventListener('abort', () => ro.disconnect());
  }
  requestAnimationFrame(updateArrows);
}
function mountTheory() {
  const { topic, modeId, subId } = curTheory();
  DB.theory[topic.id] = Object.assign({ seen: 1, quiz: {} }, DB.theory[topic.id], { seen: 1 });
  save();
  setStageTheory(topic, modeId, subId);
  bindHScroll('thModes');
  bindHScroll('thSub');
  requestAnimationFrame(() => { fx.syncLiquid($('#thModes'), false); fx.syncLiquid($('#thSub'), false); });
  setPP();
  resize();
}
function learn() {
  const rowc = c => { const x = catStat(+c); return `<button class="g li fade" data-act="list" data-k="cat${c}"><div class="no" style="background:${grad(CAT[c].c)};color:#fff;border:0">${ic(CAT[c].ic)}</div><div class="sp"><b>${CAT[c].n}</b><div class="small muted" style="margin:2px 0 8px">${x.n} câu · đã đúng ${x.ok} · đã làm ${x.tot}</div><div class="bar"><i style="width:${pc(x.ok, x.n) * 100}%"></i></div></div>${ic('r')}</button>`; };
  return `${head('Ôn tập', 'Hạng ' + clsCode() + ' · bộ ' + bankName() + ' câu', `<button class="btn sm" data-act="clsedit">${ic('wheel')}Đổi hạng</button>`)}
  <label class="g search"><span class="muted">${ic('search')}</span><input id="sq" type="search" placeholder="Tìm: đường sắt, đèn chiếu xa…" autocomplete="off"></label>
  <div id="sres"></div><div id="lhome"><div class="sec pin"><h2>${ic('zap')}Ôn nhanh</h2></div><div class="qkg six">${renderQuickGrid(theoryTile())}</div><div class="sec"><h2>Theo nhóm nội dung</h2></div><div class="lst">${Object.keys(CAT).filter(c => catStat(+c).n > 0).map(rowc).join('')}</div></div>`;
}
const fold = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');
function bindSearch() {
  const inp = $('#sq'); if (!inp) return;
  inp.oninput = () => { const v = inp.value.trim(); $('#lhome').style.display = v ? 'none' : '';
    if (!v) { $('#sres').innerHTML = ''; return; }
    const f = fold(v); const hit = /^\d+$/.test(v) ? idxs(q => String(q.n).startsWith(v)) : idxs(q => fold(q.q + ' ' + q.opts.join(' ')).includes(f));
    window.__hits = hit; $('#sres').innerHTML = `<div class="sec"><h2>${hit.length} kết quả</h2></div>` + (hit.length ? `<div class="lst">${hit.slice(0, 40).map((i, k) => liq(i, 'open-hit', k)).join('')}</div>` : `<div class="empty">${ic('search')}<div>Không tìm thấy câu phù hợp</div></div>`); };
}
function liq(i, act, k) { const q = QS[i], s = stOf(i); const a = DB.ans[q.n];
  return `<button class="g li fade" data-act="${act}" data-pos="${k}"><div class="no ${s === 'bad' ? 'bad' : ''}">${q.n}</div><div class="sp"><p>${esc(q.q)}</p><div class="meta"><span class="pill">${CAT[q.cat].n}</span>${isCrit(q) ? '<span class="pill crit">Điểm liệt</span>' : ''}${s === 'ok' ? `<span class="pill" style="color:var(--ok)">${ic('ck')}Đúng</span>` : s === 'bad' ? `<span class="pill" style="color:var(--no)">${ic('x')}Sai${DB.wrong[q.n] > 1 ? ' ×' + DB.wrong[q.n] : ''}</span>` : ''}${DB.saved[q.n] ? `<span class="pill" style="color:var(--warn)">${ic('mark')}Đã lưu</span>` : ''}</div></div></button>`; }
function catList() { const k = R.p.k || 'all'; const all = LISTS[k].f(); const f = R.p.f || 'all'; return { k, all, list: f === 'all' ? all : all.filter(i => { const s = stOf(i); return f === 'new' ? !s : s === f; }), f }; }
function cat() {
  const { k, all, list, f } = catList(); const ok = all.filter(i => stOf(i) === 'ok').length, bad = all.filter(i => stOf(i) === 'bad').length;
  const FL = [['all', 'Tất cả'], ['new', 'Chưa làm'], ['bad', 'Sai'], ['ok', 'Đúng']];
  return `<div class="ph"><button class="ib" data-act="back2">${ic('l')}</button><div class="sp"><h1 style="font-size:1.4rem">${LISTS[k].t}</h1><div class="sub">${all.length} câu · ${ok} đúng · ${bad} sai · ${all.length - ok - bad} chưa làm</div></div></div>
  <div class="g" style="padding:14px;display:flex;gap:14px;align-items:center;margin-bottom:14px"><div class="sp"><div class="bar"><i style="width:${all.length ? ok / all.length * 100 : 0}%"></i></div><div class="small muted" style="margin-top:8px">Hoàn thành ${all.length ? Math.round(ok / all.length * 100) : 0}%</div></div><button class="btn pri" data-act="startcat">${ic('play')}Bắt đầu</button></div>
  <div class="seg g" data-lkey="cat-filter" style="margin-bottom:14px">${FL.map(x => `<button class="${f === x[0] ? 'on' : ''}" data-act="cf" data-f="${x[0]}">${x[1]}</button>`).join('')}</div>
  ${list.length ? `<div class="gridq">${list.map((i, p) => `<button class="gc ${stOf(i)}" data-act="opencat" data-pos="${p}">${QS[i].n}${isCrit(QS[i]) ? '<span class="dt"></span>' : ''}${DB.saved[QS[i].n] ? '<span class="st">★</span>' : ''}</button>`).join('')}</div>` : `<div class="empty g">${ic('ck')}<div>Không có câu nào trong mục này</div></div>`}`;
}
/* mỗi hạng + mốc quy định có "bộ" đề riêng; bộ 0 giữ nguyên khóa cũ để không mất tiến độ */
const roundKey = () => clsCode() + ':' + DB.set.reg;
const round = () => (DB.rounds && DB.rounds[roundKey()]) || 0;
const KEY = id => clsCode() + ':' + DB.set.reg + ':' + id + (round() ? ':v' + round() : '');
function setDef(id) { const r = rule(); return { id, key: KEY(id), title: 'Đề số ' + id + (round() ? ' (bộ ' + (round() + 1) + ')' : ''), list: buildExam(1000 + round() * 7919 + id * 37 + clsCode().length * 7 + clsCode().charCodeAt(0) + (DB.set.reg === 'y27' ? 500 : 0), r), min: r.min, pass: r.pass }; }
function exams() {
  const r = rule(), sets = Array.from({ length: 20 }, (_, i) => i + 1);
  const cell = id => { const x = DB.exams[KEY(id)]; return `<button class="g sc ${x ? (x.pass ? 'p' : 'f') : 'n'}" data-act="exam" data-id="${id}"><b>Đề số ${id}</b><div class="bd">${x ? ic(x.pass ? 'ck' : 'x') : ic('play')}</div><small>${x ? x.score + '/' + x.total : 'Chưa thi'}</small></button>`; };
  const done = sets.filter(i => DB.exams[KEY(i)]).length;
  return `${head('Thi thử', 'Mô phỏng kỳ sát hạch lý thuyết · Hạng ' + clsCode(), `<div class="row" style="gap:8px"><button class="btn sm pri" data-act="sahinh">${ic('wheel')}Sa hình 3D</button><button class="btn sm" data-act="clsedit">${ic('wheel')}Đổi hạng</button></div>`)}
  <div class="seg g" data-lkey="exam-reg" style="margin-bottom:12px">${Object.keys(REG).map(k => `<button class="${DB.set.reg === k ? 'on' : ''}" data-act="sreg" data-v="${k}">${REG[k]}</button>`).join('')}</div>
  <div class="rules" style="margin-bottom:10px"><span class="pill">${ic('exam')}${r.count} câu</span><span class="pill">${ic('timer')}${r.min} phút</span><span class="pill">${ic('ck')}Đạt ≥ ${r.pass}/${r.count}</span><span class="pill crit">${ic('warn')}Sai câu điểm liệt = trượt</span></div>
  <p class="small muted" style="margin:0 4px 16px">Cơ cấu mỗi đề: ${compText(r)}.${DB.set.reg === 'y27' ? ' Văn bản chưa công bố cơ cấu theo chương cho đề mới, nên ứng dụng chia theo tỉ lệ của đề hiện hành.' : ''}</p>
  <div class="bento" style="margin-bottom:6px"><button class="g tile s3" data-act="randexam"><div class="ti" style="background:${grad(['#a066ff', '#ff7ac6'])}">${ic('zap')}</div><h3>Đề ngẫu nhiên</h3><p>Mỗi lần một đề mới, đúng cấu trúc ${r.count} câu như thi thật</p></button>
  <button class="g tile s3" data-act="mkexam"><div class="ti" style="background:${grad(['#22c58b', '#2dd4bf'])}">${ic('plus')}</div><h3>Tạo bộ đề riêng</h3><p>Chọn số câu, nhóm nội dung, chỉ câu chưa làm…</p></button></div>
  <div class="sec"><h2>20 bộ đề${round() ? ' · bộ ' + (round() + 1) : ' cố định'}</h2><span class="small muted">${done}/20 đã thi</span></div><div class="sets">${sets.map(cell).join('')}</div>
  <button class="btn ${done === 20 ? 'pri' : ''}" style="width:100%;margin-top:14px${done === 20 ? '' : ';opacity:.55'}" data-act="newsets" ${done === 20 ? '' : 'disabled'}>${ic('plus')}${done === 20 ? 'Tạo 20 đề mới' : `Tạo 20 đề mới · còn ${20 - done} đề`}</button>
  ${DB.hist.length ? `<div class="sec"><h2>Lịch sử gần đây</h2></div><div class="lst">${DB.hist.slice(0, 6).map(h => `<div class="g li"><div class="no" style="background:${h.pass ? 'rgba(52,211,153,.3)' : 'rgba(255,107,129,.3)'}">${ic(h.pass ? 'ck' : 'x')}</div><div class="sp"><b>${esc(h.t)}</b><div class="small muted">${h.score}/${h.total} câu đúng · ${fmt(h.sec)} · ${new Date(h.ts).toLocaleDateString('vi-VN')}${h.critFail ? ' · sai điểm liệt' : ''}</div></div></div>`).join('')}</div>` : ''}`;
}
function notebook() {
  const t = R.p.t || 'wrong'; const TT = [['wrong', 'Câu sai'], ['saved', 'Đã lưu'], ['hard', 'Sai nhiều'], ['tips', 'Mẹo']];
  let body = '';
  if (t === 'tips') {
    body = Object.keys(CAT).map(c => { const m = new Map(); QS.forEach(q => { if (q.cat === +c && inBank(q)) { if (!m.has(q.tip)) m.set(q.tip, []); m.get(q.tip).push(q.n); } });
      return `<div class="sec"><h2>${CAT[c].n}</h2><span class="small muted">${m.size} mẹo</span></div>` + [...m].map(([tp, ns]) => `<div class="tipk g"><h4><span>${esc(tp)}</span></h4><p>Áp dụng cho ${ns.length} câu</p><div class="chips">${ns.slice(0, 12).map(n => `<button data-act="openn" data-n="${n}">${n}</button>`).join('')}${ns.length > 12 ? `<span class="small muted" style="align-self:center">+${ns.length - 12}</span>` : ''}</div></div>`).join('');
    }).join('');
  } else {
    const list = LISTS[t].f();
    const xem = DB.set.nbView === 'ct' ? 'ct' : 'o';
    body = list.length ? `<div class="nb-dau"><div class="seg g" data-lkey="nb-view">${[['o', 'grid', 'Ô số'], ['ct', 'book', 'Chi tiết']].map(x => `<button class="${xem === x[0] ? 'on' : ''}" data-act="nbv" data-v="${x[0]}">${ic(x[1])}${x[2]}</button>`).join('')}</div><button class="btn pri sm" data-act="startnb">${ic('play')}Ôn ${list.length} câu</button></div>` +
      (xem === 'ct' ? `<div class="lst">${list.map((i, k) => liq(i, 'opennb', k)).join('')}</div>`
        : `<div class="gridq">${list.map((i, k) => `<button class="gc ${stOf(i)}" data-act="opennb" data-pos="${k}">${QS[i].n}${isCrit(QS[i]) ? '<span class="dt"></span>' : ''}${DB.saved[QS[i].n] && t !== 'saved' ? '<span class="st">★</span>' : ''}</button>`).join('')}</div>`)
      : `<div class="empty g">${ic(t === 'saved' ? 'mark' : 'ck')}<div>${t === 'wrong' ? 'Chưa có câu sai nào — làm bài để hệ thống ghi nhận' : t === 'saved' ? 'Chạm biểu tượng đánh dấu khi làm bài để lưu câu' : 'Câu nào sai từ 2 lần trở lên sẽ hiện ở đây'}</div></div>`;
  }
  return `${head('Sổ tay', 'Câu sai, câu đã lưu và mẹo ghi nhớ')}<div class="seg g" data-lkey="nb-tab" style="margin-bottom:6px">${TT.map(x => `<button class="${t === x[0] ? 'on' : ''}" data-act="nbt" data-t="${x[0]}">${x[1]}</button>`).join('')}</div>${body}`;
}
function me() {
  const s = stats(), BN = bankN(); const th = DB.set.theme; const fsv = DB.set.fs;
  const seg = (a, items, v) => `<div class="seg g" data-lkey="me-${a}">${items.map(x => `<button class="${String(v) === String(x[0]) ? 'on' : ''}" data-act="${a}" data-v="${x[0]}">${x[1]}</button>`).join('')}</div>`;
  const dong = (act, icn, t, p = '') => `<button class="mrow" data-act="${act}"><span class="qi">${ic(icn)}</span><span class="sp"><b>${t}</b>${p ? `<small>${p}</small>` : ''}</span>${ic('r')}</button>`;
  const hang = `Hạng ${clsCode()} · bộ ${bankName()} câu`;
  const tk = sync.tk && sync.tk();
  return `${head('Cá nhân', '')}${sync.card()}
  <div class="g mlist">
    ${dong('clsedit', 'wheel', 'Hạng bằng đang ôn', hang + ' · ' + REG[DB.set.reg])}
    ${caiDuoc() ? dong('install', 'dl', 'Cài ứng dụng lên máy', 'Mở nhanh từ màn hình chính, không cần trình duyệt') : ''}
    ${tk ? dong('hvpass', 'lock', 'Đổi mật khẩu') + dong('hvlogout', 'out', 'Đăng xuất') : ''}
  </div>
  <div class="bento"><div class="g tile s2" style="align-items:center;text-align:center">${ring(pc(s.ok, BN), 96, 10, Math.round(pc(s.ok, BN) * 100) + '%')}<h3>Đã thuộc</h3><p>${s.ok}/${BN} câu</p></div>
  <div class="g tile s2"><div class="big">${s.acc}%</div><h3>Tỉ lệ đúng</h3><p>${s.tot} lượt làm bài</p></div>
  <div class="g tile s2"><div class="big">${DB.hist.length}</div><h3>Bài thi thử</h3><p>${DB.hist.filter(h => h.pass).length} lần đạt</p></div></div>
  <div class="sec"><h2>Theo nhóm</h2></div><div class="g" style="padding:6px 16px">${Object.keys(CAT).map(c => { const x = catStat(+c); return `<div class="tg"><div style="width:100%"><div class="row"><b style="font-size:.92rem">${CAT[c].n}</b><span class="sp"></span><span class="small muted">${x.ok}/${x.n}</span></div><div class="bar" style="margin-top:8px"><i style="width:${pc(x.ok, x.n) * 100}%"></i></div></div></div>`; }).join('')}</div>
  <div class="sec"><h2>Giao diện</h2></div><div class="g" style="padding:6px 16px">
   <div class="tg doc"><span>Chủ đề</span>${seg('stheme', [['auto', 'Tự động'], ['dark', 'Tối'], ['light', 'Sáng']], th)}</div>
   <div class="tg doc"><span>Cỡ chữ</span>${seg('sfs', [[0.92, 'A−'], [1, 'A'], [1.1, 'A+'], [1.22, 'A++']], fsv)}</div>
   <div class="tg"><div><b>Hiển thị mô hình 3D</b><div class="small muted">Tắt để tiết kiệm pin trên máy yếu</div></div><button class="sw ${DB.set.show3d ? 'on' : ''}" data-act="s3d" aria-label="3D"></button></div>
   <div class="tg"><div><b>Chất lượng cao</b><div class="small muted">Mô hình 3D và đổ bóng nét hơn</div></div><button class="sw ${DB.set.hq ? 'on' : ''}" data-act="shq" aria-label="HQ"></button></div></div>
  <div class="sec"><h2>Giọng đọc câu hỏi</h2></div><div class="g" style="padding:6px 16px 14px">
   <div class="tg"><div><b>Tự động đọc xuyên suốt</b><div class="small muted">Tự đọc câu hỏi và đáp án mỗi khi chuyển câu</div></div><button class="sw ${DB.set.autoRead ? 'on' : ''}" data-act="sauto" aria-label="Tự động đọc"></button></div>
   <div class="tg doc"><span>Tốc độ đọc</span>${seg('srate', [[0.9, '0.9×'], [1, '1.0×'], [1.15, '1.15×'], [1.25, '1.25×']], DB.set.readRate || 1)}</div>
   <div style="padding-top:10px"><b style="font-size:.9rem">Chọn giọng đọc (Nam · Nữ)</b><div class="small muted" style="margin-top:2px">Bấm Thử để nghe rồi chọn giọng hợp tai nhất</div>
    <div class="vgrid">${VOICE_LIST.map(v => {
      const sel = (DB.set.voice || 'nam_minh') === v.id;
      const playingThis = tts.previewId === v.id && (tts.speaking || tts.loading);
      return `<div class="vcard ${sel ? 'on' : ''}"><button class="vcard-main" data-act="svoice" data-v="${v.id}"><div class="vcard-head"><span class="vtag ${v.g}">${v.g === 'nu' ? 'Nữ' : 'Nam'}</span><b>${v.name}</b>${sel ? `<span style="color:var(--ok);margin-left:auto">${ic('ck')}</span>` : ''}</div><small>${v.desc}</small></button><button class="vplay ${playingThis ? 'on' : ''}" data-act="vprev" data-v="${v.id}">${ic(playingThis ? (tts.loading ? 'spin' : 'stop') : 'vol')}${playingThis ? (tts.loading ? 'Tải' : 'Dừng') : 'Thử'}</button></div>`;
    }).join('')}</div>
   </div></div>
  <div class="sec"><h2>Dữ liệu</h2></div><div class="g" style="padding:16px;display:flex;gap:10px;flex-wrap:wrap"><button class="btn sm" data-act="export">${ic('dl')}Sao lưu</button><label class="btn sm" style="cursor:pointer">${ic('upl')}Khôi phục<input type="file" id="imp" accept="application/json" hidden></label><button class="btn dng sm" data-act="reset">${ic('trash')}Xóa tiến độ</button></div>
  <p class="small muted" style="margin:16px 4px">Cảnh 3D là minh họa tình huống nên có thể khác ảnh đề ở chi tiết; đáp án theo bộ 600 câu. Cấu trúc đề thi thử do ứng dụng tạo (${rule().count} câu / ${rule().min} phút / đạt ≥${rule().pass} cho hạng ${clsCode()}, ${REG[DB.set.reg].toLowerCase()}), hãy đối chiếu quy định mới nhất của cơ quan quản lý.</p>`;
}
function result() {
  const r = S.result; if (!r) { return `<div class="empty">Chưa có kết quả</div>`; }
  return `${head('Kết quả', esc(r.title))}<div class="g res fade">${ring(r.score / r.total, 150, 15, r.score + '/' + r.total)}
  <h2 style="margin-top:16px;font-size:1.6rem;color:${r.pass ? 'var(--ok)' : 'var(--no)'}">${r.pass ? 'Đạt — chúc mừng!' : 'Chưa đạt'}</h2>
  <p class="muted" style="margin-top:6px">${r.critFail ? 'Bạn trả lời sai câu điểm liệt nên bài thi không đạt.' : r.pass ? 'Bạn đã đạt yêu cầu ≥ ' + r.need + ' câu và không sai câu điểm liệt.' : 'Cần tối thiểu ' + r.need + ' câu đúng để đạt.'}</p>
  <div class="stat3"><div><b style="color:var(--ok)">${r.score}</b><span>Đúng</span></div><div><b style="color:var(--no)">${r.total - r.score - r.blank}</b><span>Sai</span></div><div><b>${r.blank}</b><span>Bỏ trống</span></div></div>
  <div class="small muted" style="margin-top:14px">Thời gian làm bài ${fmt(r.sec)}</div></div>
  <div class="g nx fade bailam"><h3>Bài làm của bạn</h3><div class="legend"><span><i style="background:#0d8a64"></i>Đúng</span><span><i style="background:#d3365a"></i>Sai</span><span><i style="background:#c98208"></i>Chưa làm</span><span><i style="background:#ff5d78;border-radius:50%;width:7px;height:7px"></i>Điểm liệt</span></div>
  <div class="gridq">${r.list.map((i, p) => `<button class="gc ${kqCau(i, r.picks)}" data-act="xemcau" data-pos="${p}">${p + 1}${isCrit(QS[i]) ? '<span class="dt"></span>' : ''}</button>`).join('')}</div></div>
  <div class="g nx fade"><h3>Làm tiếp</h3><p class="small muted">Đề mới được tạo ngẫu nhiên theo đúng cơ cấu kỳ thi: ${compText(rule(r.cls, r.reg))}.</p>
  <button class="btn pri" style="width:100%;margin-top:12px" data-act="newexam">${ic('zap')}Tạo bộ đề mới (${rule(r.cls, r.reg).count} câu)</button>
  <div class="nx-nut"><button class="btn ca" data-act="review" ${r.wrong.length ? '' : 'disabled style="opacity:.5"'}>${ic('cube')}Xem lại ${r.wrong.length} câu chưa đúng</button>${r.rand ? '' : `<button class="btn" data-act="again">${ic('replay')}Làm lại đề</button>`}<button class="btn" data-act="tab" data-v="exams">${ic('exam')}Danh sách đề</button></div></div>`;
}

/* ================= đọc câu hỏi & đáp án ================= */
/* Nguồn giọng ở máy chủ (ThayChauDayLai: deploy/vps/giong-doc/server.py): Thảo Vy hạ nhẹ từ Google, Nam Minh và Hoài My là giọng Microsoft để nguyên. */
const VOICE_LIST = [
  { id: 'nam_minh', g: 'nam', name: 'Nam Minh', desc: 'Giọng nam rõ ràng, tự nhiên (mặc định)' },
  { id: 'nu_diu', g: 'nu', name: 'Thảo Vy', desc: 'Giọng nữ ấm, dễ nghe' },
  { id: 'nu_my', g: 'nu', name: 'Hoài My', desc: 'Giọng nữ trong, tự nhiên' }
];
/* Đổi mặc định sang Nam Minh một lần cho máy đã lưu giọng cũ; sau đó giữ đúng giọng người dùng chọn. */
if (DB.set.voiceRev !== 2 || !VOICE_LIST.some(v => v.id === DB.set.voice)) { DB.set.voice = 'nam_minh'; DB.set.voiceRev = 2; }
const tts = { audio: null, ac: null, speaking: false, loading: false, key: '', previewId: '', cache: new Map() };
/* iPhone chỉ cho phát tiếng ngay trong cú chạm, còn âm thanh tải xong sau vài giây:
   dùng MỘT trình phát và cho nó phát đoạn im lặng ở cú chạm đầu, từ đó đổi nguồn phát được. */
const SILENCE = 'data:audio/wav;base64,UklGRrQBAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YZABAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICA';
const player = new Audio();
let playerReady = false;
function unlockPlayer() {
  if (playerReady) return;
  player.onended = player.onerror = null;
  player.src = SILENCE;
  const p = player.play();
  if (p) p.then(() => { playerReady = true; }).catch(() => {});
}
function ttsTextForQ(q, num) {
  const opts = q.opts.map((o, i) => `Phương án ${i + 1}: ${o}`).join('. ');
  return `Câu ${num}. ${q.q}. ${opts}`;
}
function syncTTSButtons() {
  const spk = $('#btnSpk');
  if (spk) {
    const on = (tts.speaking || tts.loading) && !tts.previewId;
    spk.classList.toggle('on', on);
    spk.classList.toggle('busy', tts.loading && !tts.previewId);
    spk.innerHTML = ic(tts.loading && !tts.previewId ? 'spin' : (tts.speaking && !tts.previewId ? 'stop' : 'vol'));
    const het = !on && S.mode === 'exam' && !!(S.heard && S.heard[S.idx]);
    spk.classList.toggle('het', het);
    spk.title = on ? 'Dừng đọc' : het ? 'Câu này đã nghe 1 lần' : 'Đọc câu hỏi và đáp án';
  }
  const autoB = $('#btnAutoRead');
  if (autoB) {
    autoB.classList.toggle('on', !!DB.set.autoRead);
    autoB.classList.toggle('busy', tts.loading && !!DB.set.autoRead && !tts.previewId);
    const lbl = autoB.querySelector('i');
    if (lbl) lbl.textContent = DB.set.autoRead ? 'AUTO' : 'ĐỌC';
  }
  if (R.v === 'me') {
    document.querySelectorAll('.vplay').forEach(b => {
      const active = tts.previewId === b.dataset.v && (tts.speaking || tts.loading);
      b.classList.toggle('on', active);
      b.innerHTML = `${ic(active ? (tts.loading ? 'spin' : 'stop') : 'vol')}${active ? (tts.loading ? 'Tải' : 'Dừng') : 'Thử'}`;
    });
  }
}
function stopTTS() {
  if (tts.ac) { try { tts.ac.abort(); } catch (e) {} tts.ac = null; }
  if (tts.audio) { try { tts.audio.pause(); tts.audio.currentTime = 0; } catch (e) {} tts.audio = null; }
  tts.speaking = false; tts.loading = false; tts.key = ''; tts.previewId = '';
  syncTTSButtons();
}
async function fetchTTSUrl(text, voice, signal) {
  const ckey = `${voice}|${text}`;
  if (tts.cache.has(ckey)) return tts.cache.get(ckey);
  let res, ct = '';
  for (let attempt = 0; attempt < 2; attempt++) {
    res = await fetch('/api/tts', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, voice }),
      signal
    });
    ct = (res.headers.get('content-type') || '').toLowerCase();
    if (res.ok && ct.startsWith('audio/')) break;
    if (!res.ok) {
      let msg = 'Không thể phát giọng đọc lúc này';
      try { const j = await res.json(); if (j && j.error) msg = j.error; } catch (e) {}
      throw new Error(msg);
    }
    if (attempt === 0) await new Promise(r => setTimeout(r, 500));
  }
  if (!ct.startsWith('audio/')) {
    throw new Error('Máy chủ giọng đọc đang khởi động, vui lòng thử lại sau giây lát');
  }
  const buf = await res.arrayBuffer();
  if (!buf || buf.byteLength < 64) {
    throw new Error('Dữ liệu âm thanh bị trống');
  }
  const blob = new Blob([buf], { type: ct.split(';')[0] || 'audio/mpeg' });
  const url = URL.createObjectURL(blob);
  tts.cache.set(ckey, url);
  if (tts.cache.size > 28) {
    const firstKey = tts.cache.keys().next().value;
    URL.revokeObjectURL(tts.cache.get(firstKey));
    tts.cache.delete(firstKey);
  }
  return url;
}
async function playTTS(text, voice, opts = {}) {
  const key = `${voice}|${text}`;
  if (!opts.force && (tts.speaking || tts.loading) && tts.key === key) { stopTTS(); return; }
  stopTTS();
  unlockPlayer();
  const ac = new AbortController();
  tts.ac = ac; tts.loading = true; tts.key = key; tts.previewId = opts.previewId || '';
  syncTTSButtons();
  try {
    const url = await fetchTTSUrl(text, voice, ac.signal);
    if (ac.signal.aborted) return;
    const audio = player;
    audio.preload = 'auto';
    audio.src = url;
    audio.defaultPlaybackRate = Number(DB.set.readRate) || 1;
    audio.playbackRate = Number(DB.set.readRate) || 1;
    tts.audio = audio; tts.loading = false; tts.speaking = true;
    syncTTSButtons();
    audio.onended = () => { if (tts.audio === audio) { tts.audio = null; tts.speaking = false; tts.key = ''; tts.previewId = ''; syncTTSButtons(); } };
    audio.onerror = () => {
      if (tts.audio === audio) {
        if (tts.cache.has(key)) { URL.revokeObjectURL(tts.cache.get(key)); tts.cache.delete(key); }
        stopTTS();
        if (!opts.silent) toast('Không thể phát âm thanh trên trình duyệt này');
      }
    };
    await audio.play();
    if (opts.onStart) opts.onStart();
    if (opts.prefetchNext) prefetchNextQuestionTTS();
  } catch (err) {
    if (err && err.name === 'AbortError') return;
    stopTTS();
    // trình duyệt chặn tự phát (chưa chạm lần nào): lỗi của nó bằng tiếng Anh, đổi sang câu dễ hiểu
    if (!opts.silent) toast(err?.name === 'NotAllowedError' ? 'Chạm nút loa để nghe' : err?.message || 'Không thể đọc câu hỏi lúc này');
  }
}
function prefetchNextQuestionTTS() {
  if (!DB.set.autoRead || R.v !== 'q' || S.pos + 1 >= S.list.length) return;
  const ni = S.list[S.pos + 1], nq = QS[ni];
  if (!nq) return;
  const v = DB.set.voice || 'nam_minh';
  fetchTTSUrl(ttsTextForQ(nq, soCau(ni, S.pos + 1)), v).catch(() => {});
}
function speakCurrentQuestion(opts = {}) {
  if (R.v !== 'q' || !S.list.length || (S.mode === 'exam' && !opts.exam)) return;
  const q = q0(), num = soCau(S.idx, S.pos);
  playTTS(ttsTextForQ(q, num), DB.set.voice || 'nam_minh', { ...opts, prefetchNext: !!DB.set.autoRead && S.mode !== 'exam' });
}
/* thi thật không có đọc: trong thi thử, vẫn muốn nghe thì nhắc trước và mỗi câu chỉ được 1 lần */
function docKhiThi() {
  const idx = S.idx;
  speakCurrentQuestion({ exam: true, force: true, onStart: () => { S.heard[idx] = true; syncTTSButtons(); } });
}
function ngheKhiThi() {
  if ((tts.speaking || tts.loading) && !tts.previewId) return stopTTS();
  if (S.heard[S.idx]) return toast('Câu này bạn đã nghe 1 lần rồi');
  if (DB.set.thiKhoiNhac) return docKhiThi();
  modal(`<h3>Thi thật không có đọc</h3><p class="muted">Khi sát hạch sẽ <b>không có đọc câu hỏi</b> và <b>không có mô hình 3D</b>. Nếu vẫn muốn nghe, mỗi câu chỉ được nghe <b>1 lần</b>.</p>
  <label class="khoinhac"><input type="checkbox" id="khoiNhac"> Không nhắc lại</label>
  <div class="row nghe-nut" style="margin-top:16px"><button class="btn sp" data-act="khongnghe">Không nghe</button><button class="btn pri sp" data-act="nghe1lan">${ic('vol')}Nghe 1 lần</button></div>`);
}
const nhoKhoiNhac = () => { const c = $('#khoiNhac'); if (c && c.checked) { DB.set.thiKhoiNhac = 1; save(); } };

/* ================= màn hình câu hỏi ================= */
function qscreen() {
  return `<div class="qv"><div class="qtop g"><button class="ib" data-act="qback">${ic('l')}</button><div class="tt"><b id="qtt"></b><span id="qts"></span></div><span id="tmw"></span><span id="t3w" class="qtop-acts"></span><button class="ib" data-act="grid" aria-label="Danh sách câu">${ic('grid')}</button></div>
  <div id="stageHost"></div><div class="qcol" id="qcol"></div><div class="qbar g" id="qbar"></div></div>`;
}
const pickOf = () => S.mode === 'study' ? (DB.ans[q0().n] && !S.redo[S.idx] ? DB.ans[q0().n].p : null) : S.picks[S.idx] ?? null;
function renderQ() {
  const q = q0(), pick = pickOf(), fb = S.mode === 'review' || (S.mode === 'study' && pick != null); window.__REV = fb;
  if (S.mode === 'study') { DB.last = S.idx; save(); }
  const ok = pick != null && q.ans.includes(pick);
  $('#qtt').textContent = S.title; const answered = S.list.filter(i => S.mode === 'exam' ? S.picks[i] != null : S.mode === 'review' ? true : stOf(i) !== '').length;
  $('#qts').textContent = S.mode === 'exam' ? `Câu ${S.pos + 1}/${S.list.length} · đã trả lời ${answered}` : S.mode === 'review' ? `Xem lại ${S.pos + 1}/${S.list.length}` : `${S.pos + 1}/${S.list.length} · ${S.list.filter(i => stOf(i) === 'ok').length} đúng`;
  $('#tmw').innerHTML = S.mode === 'exam' ? `<div class="timer" id="timer">${ic('timer')}<span>${fmt(S.exam.dur - (Date.now() - S.exam.t0) / 1000)}</span></div>` : '';
  const opts = q.opts.map((o, i) => { let c = 'opt'; if (fb) { if (q.ans.includes(i)) c += ' good'; else if (pick === i) c += ' bad'; } else if (S.mode === 'exam' && pick === i) c += ' sel'; if (fb || S.mode === 'review') c += ' lock';
    return `<button class="${c}" data-act="pick" data-i="${i}"><b>${i + 1}</b><span>${esc(o)}</span><em>${ic(q.ans.includes(i) ? 'ck' : 'x')}</em></button>`; }).join('');
  let ex = '';
  if (fb) ex = `<div class="fb ${ok ? 'ok' : 'no'} fade">${ic(ok ? 'ck' : 'x')}<span>${ok ? 'Chính xác!' : pick == null ? 'Bạn chưa trả lời câu này — đáp án đúng là phương án ' + (q.ans[0] + 1) : 'Chưa đúng — đáp án đúng là phương án ' + (q.ans[0] + 1)}</span></div>
   <div class="ex am"><h4>${ic('bulb')}Giải thích đáp án</h4><div>${q.why}</div>${ok ? '' : `<div style="margin-top:8px"><b>${esc(q.ansText)}</b></div>`}</div>
   <div class="ex tp"><h4>${ic('fire')}Mẹo nhớ</h4>${q.tip}</div>${q.kp ? `<div class="ex kp"><h4>${ic('cube')}Quan sát trên mô hình 3D</h4>${q.kp}</div>` : ''}
   ${S.mode === 'study' ? `<button class="btn sm" style="margin-top:12px" data-act="redo">${ic('replay')}Làm lại câu này</button>` : ''}`;
  const qk = S.mode + S.idx, qd = lastQ == null ? 0 : Math.sign(S.pos - lastQ.p), newQ = !lastQ || lastQ.k !== qk; lastQ = { k: qk, p: S.pos };
  const spkOn = (tts.speaking || tts.loading) && !tts.previewId;
  $('#qcol').innerHTML = `<div class="qbox g"><div class="qmeta"><div class="qmeta-tags"><span class="pill">Câu ${soCau(S.idx, S.pos)}</span><span class="pill qcat"><i class="cd" style="background:${CAT[q.cat].c[1]}"></i><span>${CAT[q.cat].n}</span></span>${isCrit(q) ? `<span class="pill crit">${ic('warn')}<span>Điểm liệt</span></span>` : ''}</div><div class="qmeta-acts"><button id="btnSpk" class="ib spk ${spkOn ? 'on' : ''}" data-act="speak" aria-label="Đọc câu hỏi và đáp án" title="Đọc câu hỏi và đáp án">${ic(spkOn ? 'stop' : 'vol')}</button><button class="ib ${DB.saved[q.n] ? 'on' : ''}" data-act="save" aria-label="Lưu câu">${ic('mark')}</button></div></div>
   <div class="qtxt">${esc(q.q)}</div><div class="opts">${opts}</div>${ex}</div>`;
  const last = S.pos === S.list.length - 1;
  $('#qbar').innerHTML = `<button class="btn" data-act="prev" ${S.pos === 0 ? 'disabled style="opacity:.45"' : ''}>${ic('l')}Trước</button><button class="mid" data-act="grid"><span>${S.pos + 1}/${S.list.length}</span><small>${ic('grid')} danh sách</small></button>` +
    (S.mode === 'exam' && last ? `<button class="btn ok" data-act="submit">${ic('ck')}Nộp bài</button>` : `<button class="btn pri" data-act="next" ${last && S.mode !== 'exam' ? 'disabled style="opacity:.45"' : ''}>Tiếp${ic('r')}</button>`);
  setStage(S.stm); setPP(); resize(); /* chỉ dựng cảnh 3D khi thật sự xem 3D - đỡ giật trên điện thoại */
  const autoBtn = `<button id="btnAutoRead" class="ib t3 tts-auto ${DB.set.autoRead ? 'on' : ''}" data-act="tauto" aria-label="Tự động đọc câu hỏi" title="Tự động đọc câu hỏi và đáp án liên tục">${ic('vol')}<i>${DB.set.autoRead ? 'AUTO' : 'ĐỌC'}</i></button>`;
  $('#t3w').innerHTML = S.mode === 'exam' ? '' : autoBtn + `<button class="ib t3 ${DB.set.show3d ? 'on' : ''}" data-act="t3d" aria-label="Bật/tắt mô hình 3D" title="Bật/tắt mô hình 3D">${ic('cube')}<i>${DB.set.show3d ? 'ON' : 'OFF'}</i></button>`;
  if (newQ && S.mode !== 'exam' && !allow3d() && S.pos + 1 < S.list.length) fetchData(QS[S.list[S.pos + 1]].n);
  if (newQ) {
    fx.question(qd);
    if (isDesktopSplit()) { const c = $('#qcol'); if (c) c.scrollTop = 0; } else window.scrollTo(0, 0);
    if (DB.set.autoRead && S.mode !== 'exam') speakCurrentQuestion({ force: true, silent: true });
    else stopTTS();
  }
  syncTTSButtons();
  if ($('#drawer').classList.contains('on')) drawer();
}
function drawer() {
  const ex = S.mode === 'exam'; const ct = S.list.map((i, p) => { let c = ''; if (ex) c = S.picks[i] != null ? 'sel' : ''; else if (S.mode === 'review') c = kqCau(i, S.picks); else c = stOf(i); return `<button class="gc ${c} ${p === S.pos ? 'cur' : ''}" data-act="jump" data-pos="${p}">${soCau(i, p)}${isCrit(QS[i]) ? '<span class="dt"></span>' : ''}${DB.saved[QS[i].n] ? '<span class="st">★</span>' : ''}</button>`; }).join('');
  const leg = ex ? `<span><i style="background:rgba(130,120,255,.8)"></i>Đã trả lời</span><span><i style="background:var(--gl2)"></i>Chưa trả lời</span><span><i style="background:#ff5d78"></i>Điểm liệt</span>` : `<span><i style="background:#34d399"></i>Đúng</span><span><i style="background:#ff6b81"></i>Sai</span><span><i style="background:${S.mode === 'review' ? '#c98208' : 'var(--gl2)'}"></i>Chưa làm</span><span><i style="background:#ff5d78"></i>Điểm liệt</span>`;
  $('#dpn').innerHTML = `<div class="row"><h3 style="font-size:1.1rem" class="sp">Danh sách câu hỏi</h3><button class="ib" data-act="dclose">${ic('x')}</button></div><div class="legend">${leg}</div><div class="gridq">${ct}</div>${ex ? `<button class="btn ok" data-act="submit">${ic('ck')}Nộp bài</button>` : ''}`;
  $('#drawer').classList.add('on'); ovOpen(dongDrawer); const c = $('#dpn .cur'); if (c) c.scrollIntoView({ block: 'center' });
}
function dongDrawer() { $('#drawer').classList.remove('on'); ovDone(dongDrawer); }
function gopos(p) { if (p < 0 || p >= S.list.length) return; S.pos = p; S.idx = S.list[p]; S.stm = 'img'; renderQ(); }
function dongModal() { $('#modal').classList.remove('on'); ovDone(dongModal); }
function modal(html) { $('#mbx').innerHTML = html; $('#modal').classList.add('on'); ovOpen(dongModal); }
const mclose = () => dongModal();
let tt = 0; function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 2200); }
function doPick(i) {
  const q = q0(); if (S.mode === 'review') return;
  if (S.mode === 'exam') { S.picks[S.idx] = S.picks[S.idx] === i ? undefined : i; if (S.picks[S.idx] === undefined) delete S.picks[S.idx]; return renderQ(); }
  if (pickOf() != null) return; const ok = q.ans.includes(i); DB.ans[q.n] = { p: i, ok, t: Date.now() }; delete S.redo[S.idx];
  if (!ok) DB.wrong[q.n] = (DB.wrong[q.n] || 0) + 1; DB.days[today()] = (DB.days[today()] || 0) + 1; save(); navigator.vibrate && navigator.vibrate(ok ? 12 : [20, 40, 20]);
  renderQ(); chrome(); if (!isDesktopSplit()) requestAnimationFrame(() => { const f = $('.fb'); if (f) f.scrollIntoView({ behavior: 'smooth', block: 'center' }); });
}
let cs = { count: 30, cats: [1, 2, 3, 4, 5, 6], crit: true, newOnly: false };
function mkModal() {
  modal(`<h3>Tạo bộ đề riêng</h3><p class="muted small">Đề được trộn ngẫu nhiên theo tỉ lệ nhóm nội dung bạn chọn.</p>
  <div class="fld"><label><span>Số câu hỏi</span><b id="cn">${cs.count}</b></label><input type="range" id="cr" min="10" max="50" step="5" value="${cs.count}"></div>
  <div class="fld"><label><span>Nhóm nội dung</span></label><div class="chips">${Object.keys(CAT).map(c => `<button class="${cs.cats.includes(+c) ? 'on' : ''}" data-act="mcat" data-c="${c}">${CAT[c].n}</button>`).join('')}</div></div>
  <div class="tg"><span>Luôn có câu điểm liệt</span><button class="sw ${cs.crit ? 'on' : ''}" data-act="mcrit"></button></div><div class="tg"><span>Chỉ câu chưa làm</span><button class="sw ${cs.newOnly ? 'on' : ''}" data-act="mnew"></button></div>
  <div class="row" style="margin-top:18px"><button class="btn sp" data-act="mclose">Hủy</button><button class="btn pri sp" data-act="mgo">${ic('play')}Bắt đầu thi</button></div>`);
  $('#cr').oninput = e => { cs.count = +e.target.value; $('#cn').textContent = cs.count; };
}
const newSeed = () => (Date.now() & 0xfffffff) + Math.floor(Math.random() * 1e6);
function startRandom() { const r = rule(); startExam({ id: 'r', key: null, title: 'Đề ngẫu nhiên', list: buildExam(newSeed(), r), min: r.min, pass: r.pass }); }
function startCustom(o) { const list = buildCustom(newSeed(), o); startExam({ id: 'c', key: null, title: 'Bộ đề riêng', list, min: minOf(list.length), pass: passOf(list.length) }); }

/* ================= xử lý sự kiện ================= */
const A = {
  tab: d => guard(() => nav(d.v, d.t ? { t: d.t } : {})),
  sahinh: () => guard(() => { window.location.href = `/sahinh/?v=${Date.now()}`; }),
  rail: () => { DB.set.rail = DB.set.rail ? 0 : 1; save(); chrome(); setTimeout(resize, 60); },
  theme: () => { DB.set.theme = ({ auto: 'dark', dark: 'light', light: 'dark' })[DB.set.theme]; save(); applyTheme(); chrome(); },
  cont: () => { const l = LISTS.all.f(); startStudy(l, Math.max(0, l.indexOf(DB.last)), 'Tất cả câu hỏi'); },
  list: d => nav('cat', { k: d.k, f: 'all' }),
  back2: () => R.v === 'cls' ? nav('home', {}, true) : nav(R.p.k && /^cat\d/.test(R.p.k) || ['all', 'crit', 'freq'].includes(R.p.k) ? 'learn' : 'home'),
  thopen: d => nav('theory1', { id: d.id }),
  thback: () => nav('theory', {}, true),
  thmode: d => {
    const { topic } = curTheory();
    const modeObj = topic.modes.find(m => m.id === d.m) || topic.modes[0];
    const subId = modeObj.subModes && modeObj.subModes.length ? modeObj.subModes[0].id : '';
    R.p = subId ? { id: topic.id, m: modeObj.id, s: subId } : { id: topic.id, m: modeObj.id };
    history.replaceState({ v: R.v, p: R.p }, '');
    const wrap = $('#thModes');
    if (wrap) {
      for (const b of wrap.querySelectorAll('button')) b.classList.toggle('on', b.dataset.m === modeObj.id);
      fx.syncLiquid(wrap, true);
    }
    const sw = $('#thSubWrap');
    if (sw) { sw.innerHTML = renderTheorySub(modeObj, subId); bindHScroll('thSub'); requestAnimationFrame(() => fx.syncLiquid($('#thSub'), false)); }
    setStageTheory(topic, modeObj.id, subId);
    const activeBtn = $('#thModes button.on');
    if (activeBtn && activeBtn.scrollIntoView) activeBtn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  },
  thsub: d => {
    const { topic, modeId } = curTheory();
    R.p = { id: topic.id, m: modeId, s: d.s };
    history.replaceState({ v: R.v, p: R.p }, '');
    const wrap = $('#thSub');
    if (wrap) {
      for (const b of wrap.querySelectorAll('button')) b.classList.toggle('on', b.dataset.s === d.s);
      fx.syncLiquid(wrap, true);
    }
    setStageTheory(topic, modeId, d.s);
    const activeBtn = $('#thSub button.on');
    if (activeBtn && activeBtn.scrollIntoView) activeBtn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  },
  thnextstep: () => {
    const nxt = nextTheoryTarget();
    if (!nxt) return;
    if (nxt.type === 'sub') A.thsub({ s: nxt.subId });
    else if (nxt.type === 'mode') A.thmode({ m: nxt.modeId });
    else if (nxt.type === 'topic') nav('theory1', { id: nxt.topicId }, true);
  },
  thprev: () => { const { idx } = curTheory(); if (idx > 0) nav('theory1', { id: THEORY_TOPICS[idx - 1].id }, true); },
  thnext: () => { const { idx } = curTheory(); if (idx < THEORY_TOPICS.length - 1) nav('theory1', { id: THEORY_TOPICS[idx + 1].id }, true); },
  thlist: () => {
    const { topic } = curTheory();
    $('#dpn').innerHTML = `<div class="row"><h3 style="font-size:1.1rem" class="sp">11 chuyên đề Lý thuyết 3D</h3><button class="ib" data-act="dclose">${ic('x')}</button></div>
    <div class="lst" style="overflow-y:auto;padding:2px">${THEORY_TOPICS.map(t => {
      const p = topicProgress(t);
      return `<button class="g li ${t.id === topic.id ? 'on' : ''}" data-act="thjump" data-id="${t.id}"><div class="no" style="background:${grad(t.accent)};color:#fff;border:0">${t.no}</div><div class="sp"><b>${esc(t.title)}</b><div class="small muted">${p.ok}/${p.total} câu ôn nhanh đúng</div></div>${p.full ? ic('ck') : ic('r')}</button>`;
    }).join('')}</div>`;
    $('#drawer').classList.add('on');
  },
  thjump: d => { $('#drawer').classList.remove('on'); nav('theory1', { id: d.id }, true); },
  t3dth: () => {
    DB.set.show3d = DB.set.show3d ? 0 : 1; save(); theoryKey = null;
    toast(DB.set.show3d ? 'Đã bật mô hình 3D' : 'Đã tắt mô hình 3D');
    render();
  },
  thpick: d => {
    const { topic } = curTheory();
    const qn = +d.qn, choice = +d.i;
    const q = QS[byN.get(qn)]; if (!q) return;
    DB.theory[topic.id] = DB.theory[topic.id] || { seen: 1, quiz: {} };
    DB.theory[topic.id].quiz = DB.theory[topic.id].quiz || {};
    if (DB.theory[topic.id].quiz[qn]) return;
    const ok = q.ans.includes(choice);
    DB.theory[topic.id].quiz[qn] = { p: choice, ok };
    DB.days[today()] = (DB.days[today()] || 0) + 1;
    save();
    navigator.vibrate && navigator.vibrate(ok ? 12 : [20, 40, 20]);
    const w = $('#thQuizWrap'); if (w) w.innerHTML = renderTheoryQuiz(topic);
  },
  thredo: () => {
    const { topic } = curTheory();
    if (DB.theory[topic.id]) DB.theory[topic.id].quiz = {};
    save();
    const w = $('#thQuizWrap'); if (w) w.innerHTML = renderTheoryQuiz(topic);
  },
  thzoom: d => { if (window.__openZoom && d.src) window.__openZoom(d.src); },
  cf: d => { R.p.f = d.f; history.replaceState({ v: R.v, p: R.p }, ''); render(); },
  startcat: () => { const c = catList(); startStudy(c.list, 0, LISTS[c.k].t, 'cat', R.p); },
  opencat: d => { const c = catList(); startStudy(c.list, +d.pos, LISTS[c.k].t, 'cat', R.p); },
  'open-h-hit': d => startStudy(window.__hHits, +d.pos, 'Kết quả tìm kiếm', 'home'),
  'open-hit': d => startStudy(window.__hits, +d.pos, 'Kết quả tìm kiếm', 'learn'),
  'open-th-hit': d => startStudy(window.__thHits, +d.pos, 'Kết quả tìm kiếm', 'theory'),
  openn: d => startStudy([byN.get(+d.n)], 0, 'Câu ' + d.n, 'notebook'),
  nbt: d => { R.p = { t: d.t }; history.replaceState({ v: R.v, p: R.p }, ''); render(); },
  nbv: d => { DB.set.nbView = d.v; save(); render(); },
  startnb: () => { const t = R.p.t || 'wrong'; startStudy(LISTS[t].f(), 0, LISTS[t].t, 'notebook', R.p); },
  opennb: d => { const t = R.p.t || 'wrong'; startStudy(LISTS[t].f(), +d.pos, LISTS[t].t, 'notebook', R.p); },
  exam: d => { const def = setDef(+d.id); modal(`<h3>${def.title}</h3><p class="muted">${def.list.length} câu · ${def.min} phút · đạt ≥ ${def.pass} câu. Trong lúc thi không hiện đáp án, không tự đọc và không có mô hình 3D; sai câu điểm liệt là trượt.</p><div class="row" style="margin-top:18px"><button class="btn sp" data-act="mclose">Để sau</button><button class="btn pri sp" data-act="goexam" data-id="${d.id}">${ic('play')}Bắt đầu</button></div>`); },
  goexam: d => { mclose(); startExam(setDef(+d.id)); },
  randexam: () => startRandom(), newexam: () => startRandom(),
  newsets: () => { DB.rounds = DB.rounds || {}; DB.rounds[roundKey()] = round() + 1; save(); toast('Đã tạo 20 đề mới'); render(); window.scrollTo(0, 0); },
  mkexam: () => mkModal(),
  mcat: d => { const c = +d.c; cs.cats = cs.cats.includes(c) ? cs.cats.filter(x => x !== c) : [...cs.cats, c]; if (!cs.cats.length) cs.cats = [c]; mkModal(); },
  mcrit: () => { cs.crit = !cs.crit; mkModal(); }, mnew: () => { cs.newOnly = !cs.newOnly; mkModal(); },
  mgo: () => { mclose(); startCustom({ count: cs.count, cats: cs.cats, crit: cs.crit, newOnly: cs.newOnly }); },
  mclose: () => mclose(), dclose: () => dongDrawer(),
  qback: () => guard(() => { stopTTS(); clearInterval(tmr); const b = S.back || 'home'; nav(b, b === 'result' ? {} : (S.backP || {}), true); }),
  exitexam: () => { stopTTS(); mclose(); clearInterval(tmr); S.exam.done = true; const f = window.__after; window.__after = null; f && f(); },
  grid: () => drawer(),
  jump: d => { $('#drawer').classList.remove('on'); gopos(+d.pos); },
  prev: () => gopos(S.pos - 1), next: () => gopos(S.pos + 1),
  pick: d => doPick(+d.i),
  redo: () => {
    const n = q0().n, a = DB.ans[n];
    if (DB.wrong[n] || (a && !a.ok)) { /* cleared: để đồng bộ không kéo trạng thái sai cũ từ máy chủ về */
      delete DB.wrong[n]; if (a && !a.ok) delete DB.ans[n];
      (DB.cleared = DB.cleared || {})[n] = Date.now(); save();
    }
    S.redo[S.idx] = true; renderQ(); chrome();
  },
  save: () => { const n = q0().n; if (DB.saved[n]) delete DB.saved[n]; else DB.saved[n] = 1; save(); toast(DB.saved[n] ? 'Đã lưu câu ' + soCau(S.idx, S.pos) : 'Đã bỏ lưu'); renderQ(); },
  speak: () => S.mode === 'exam' ? ngheKhiThi() : speakCurrentQuestion(),
  khongnghe: () => { nhoKhoiNhac(); mclose(); },
  nghe1lan: () => { nhoKhoiNhac(); mclose(); docKhiThi(); },
  tauto: () => {
    DB.set.autoRead = DB.set.autoRead ? 0 : 1; save();
    toast(DB.set.autoRead ? 'Đã bật tự động đọc xuyên suốt' : 'Đã tắt tự động đọc');
    if (DB.set.autoRead) speakCurrentQuestion({ force: true });
    else stopTTS();
    syncTTSButtons();
  },
  sauto: () => { DB.set.autoRead = DB.set.autoRead ? 0 : 1; save(); if (!DB.set.autoRead) stopTTS(); render(); },
  srate: d => { DB.set.readRate = +d.v; save(); if (tts.audio) tts.audio.playbackRate = DB.set.readRate; render(); },
  svoice: d => {
    DB.set.voice = d.v; save();
    const v = VOICE_LIST.find(x => x.id === d.v);
    toast('Đã chọn giọng ' + (v ? v.name : d.v));
    render();
  },
  vprev: d => {
    const v = VOICE_LIST.find(x => x.id === d.v);
    if (!v) return;
    if (tts.previewId === v.id && (tts.speaking || tts.loading)) { stopTTS(); return; }
    playTTS(`Xin chào, mình là ${v.name}. Mình sẽ đồng hành đọc câu hỏi và đáp án giúp bạn ôn thi lái xe thật hiệu quả.`, v.id, { force: true, previewId: v.id });
  },
  submit: () => { const un = S.list.filter(i => S.picks[i] == null).length; $('#drawer').classList.remove('on');
    if (un && !window.__forceSubmit) { modal(`<h3>Nộp bài?</h3><p class="muted">Bạn còn <b style="color:var(--warn)">${un}</b> câu chưa trả lời. Câu bỏ trống tính là sai.</p><div class="row" style="margin-top:18px"><button class="btn sp" data-act="mclose">Làm tiếp</button><button class="btn ok sp" data-act="submit2">Nộp bài</button></div>`); return; }
    mclose(); finishExam(); },
  submit2: () => { mclose(); finishExam(); },
  review: () => { const r = S.result; startReview(r.wrong, r.picks, 'Xem lại câu chưa đúng'); },
  xemcau: d => { const r = S.result; startReview(r.list, r.picks, 'Xem lại bài thi', +d.pos); },
  again: () => { const id = S.result && S.result.id; if (typeof id === 'number') startExam(setDef(id)); else startRandom(); },
  rtry: () => retryData(),
  hvlogout: () => sync.logout(),
  hvpass: () => modal(`<h3>Đổi mật khẩu</h3><form id="hvpassform" class="pwf" autocomplete="on">
    <label><span>Mật khẩu hiện tại</span><input name="cu" type="password" autocomplete="current-password" required></label>
    <label><span>Mật khẩu mới</span><input name="moi" type="password" autocomplete="new-password" minlength="8" required><small>Ít nhất 8 ký tự, có cả chữ và số</small></label>
    <label><span>Nhập lại mật khẩu mới</span><input name="lai" type="password" autocomplete="new-password" required></label>
    <label class="pwf-hien"><input type="checkbox" data-hienmk> Hiện mật khẩu</label>
    <div class="row"><button type="button" class="btn sp" data-act="mclose">Hủy</button><button class="btn pri sp" type="submit">Lưu</button></div></form>`),
  install: () => caiApp(),
  moicai: () => { if (bip) mclose(); caiApp(); },
  stm: d => { S.stm = d.m; setStage(d.m); },
  stheme: d => { DB.set.theme = d.v; save(); applyTheme(); render(); },
  sfs: d => { DB.set.fs = +d.v; save(); applyTheme(); render(); },
  s3d: () => { DB.set.show3d = DB.set.show3d ? 0 : 1; save(); applyTheme(); render(); },
  t3d: () => { DB.set.show3d = DB.set.show3d ? 0 : 1; save(); S.stm = '3d'; sceneIdx = -1; toast(DB.set.show3d ? 'Đã bật mô hình 3D' : 'Đã tắt mô hình 3D'); renderQ(); },
  sreg: d => { DB.set.reg = d.v; save(); render(); },
  clsedit: () => nav('cls', {}),
  clspick: d => { DB.set.cls = d.c; save(); toast('Đã chọn hạng ' + d.c); nav('home', {}, true); },
  clsreg: d => { DB.set.reg = d.v; save(); render(); },
  shq: () => { DB.set.hq = DB.set.hq ? 0 : 1; save(); setPR(); applyTheme(); sceneIdx = -1; render(); },
  export: () => { const b = new Blob([JSON.stringify(DB)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'lai-xe-b-3d-tien-do.json'; a.click(); },
  reset: () => modal(`<h3>Xóa toàn bộ tiến độ?</h3><p class="muted">Kết quả làm bài, câu đã lưu và lịch sử thi sẽ bị xóa khỏi thiết bị này.</p><div class="row" style="margin-top:18px"><button class="btn sp" data-act="mclose">Hủy</button><button class="btn dng sp" data-act="reset2">Xóa</button></div>`),
  reset2: () => { const s = DB.set; for (const k of Object.keys(DB)) delete DB[k]; Object.assign(DB, { ans: {}, wrong: {}, saved: {}, hist: [], exams: {}, days: {}, set: s, last: 0, theory: {}, cleared: {} }); save(); mclose(); toast('Đã xóa tiến độ'); render(); }
};
document.addEventListener('click', e => { const el = e.target.closest('[data-act]'); if (!el || el.disabled) return; const f = A[el.dataset.act]; if (f) f(el.dataset, el); });
document.addEventListener('change', e => { if (e.target.matches && e.target.matches('[data-hienmk]')) { e.target.closest('form').querySelectorAll('input[name]').forEach(i => { i.type = e.target.checked ? 'text' : 'password'; }); return; } if (e.target.id === 'imp') { const f = e.target.files[0]; if (!f) return; f.text().then(t => { try { const o = JSON.parse(t); Object.assign(DB, o); save(); toast('Đã khôi phục'); render(); } catch (x) { toast('Tệp không hợp lệ'); } }); } });
document.addEventListener('submit', e => {
  if (e.target.id === 'hvpassform') {
    e.preventDefault(); const f = e.target, b = f.querySelector('[type=submit]');
    if (f.moi.value !== f.lai.value) { toast('Hai lần nhập mật khẩu mới không giống nhau'); return; }
    if (f.moi.value.length < 8 || !/[0-9]/.test(f.moi.value) || !/[^0-9\s]/.test(f.moi.value)) { toast('Mật khẩu mới cần ít nhất 8 ký tự, có cả chữ và số'); return; }
    b.disabled = true;
    sync.changePass(f.cu.value, f.moi.value).then(() => mclose()).catch(x => { toast(x.message); b.disabled = false; });
    return;
  }
  if (e.target.id !== 'hvform') return;
  e.preventDefault(); const f = e.target, b = f.querySelector('button'); b.disabled = true;
  sync.login(f.username.value.trim(), f.password.value).catch(x => { toast(x.message); b.disabled = false; });
});
document.addEventListener('keydown', e => {
  if (/INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
  if (R.v === 'theory1') {
    if (e.key === ' ') { e.preventDefault(); playing = !playing; setPP(); }
    else if (e.key === 'ArrowRight') A.thnext();
    else if (e.key === 'ArrowLeft') A.thprev();
    return;
  }
  if (R.v !== 'q') return;
  if (e.key >= '1' && e.key <= '9') { const i = +e.key - 1; if (i < q0().opts.length) doPick(i); }
  else if (e.key === 'ArrowRight') gopos(S.pos + 1); else if (e.key === 'ArrowLeft') gopos(S.pos - 1);
  else if (e.key === 's' || e.key === 'S') A.save(); else if (e.key === ' ') { e.preventDefault(); playing = !playing; setPP(); }
});
stage.querySelector('#pp').onclick = () => { playing = !playing; setPP(); };
stage.querySelector('#rp').onclick = () => window.__replay();
stage.querySelector('#rc').onclick = () => setCam();
function datMax(on) {
  if (stage.classList.contains('max') === on) return;
  stage.classList.toggle('max', on); stage.querySelector('#fs').innerHTML = ic(on ? 'x' : 'full'); setTimeout(resize, 30);
  if (on) ovOpen(boMax); else ovDone(boMax);
}
function boMax() { datMax(false); }
stage.querySelector('#fs').onclick = () => datMax(!stage.classList.contains('max'));
new ResizeObserver(resize).observe(stage);

/* ================= giao diện: chủ đề ================= */
function applyTheme() {
  const t = DB.set.theme === 'auto' ? 'light' : DB.set.theme;
  document.documentElement.dataset.th = t; document.documentElement.style.setProperty('--fs', DB.set.fs);
  document.documentElement.dataset.fx = motionOn() ? 'on' : 'off'; document.documentElement.dataset.hq = DB.set.hq ? 1 : 0;
  $('#tc').content = t === 'light' ? '#cfc6f2' : '#241f4e';
}
matchMedia('(prefers-color-scheme: light)').addEventListener && matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => { if (DB.set.theme === 'auto') applyTheme(); });
applyTheme();
sync = initSync({ db: () => DB, persist, toast, rerender: () => { DB.theory = DB.theory || {}; if (R.v !== 'q') render(); else chrome(); } });
const m = /^#c(\d+)$/.exec(location.hash);
if (m && byN.has(+m[1])) { S = { mode: 'study', list: LISTS.all.f(), pos: byN.get(+m[1]), idx: byN.get(+m[1]), title: 'Tất cả câu hỏi', back: 'home', backP: {}, picks: {}, redo: {}, exam: null, result: null, stm: 'img' }; history.replaceState({ v: 'home', p: {} }, '', '#/home'); history.pushState({ v: 'q', p: {} }, '', '#/q'); R = { v: 'q', p: {} }; if (!DB.set.cls) DB.set.cls = 'B'; }
else {
  const v = (/^#\/(\w+)/.exec(location.hash) || [])[1]; R = { v: ['home', 'theory', 'learn', 'exams', 'notebook', 'me'].includes(v) ? v : 'home', p: {} };
  history.replaceState({ v: 'home', p: {} }, '', '#/home');
  if (R.v !== 'home') history.pushState({ v: R.v, p: R.p }, '', '#/' + R.v);
}
render();
setTimeout(moiCai, 1800);

/* ---------- image zoom viewer ---------- */
(function () {
  const z = $('#zoom'), im = $('#zimg'); let sc = 1, tx = 0, ty = 0, base = 1; const P = new Map(); let d0 = 0, s0 = 1, lastTap = 0;
  const apply = () => { im.style.transform = `translate(${tx}px,${ty}px) scale(${sc})`; };
  function fit() { const W = innerWidth, Hh = innerHeight, w = im.naturalWidth || 1, h = im.naturalHeight || 1; base = Math.min(W * 0.96 / w, Hh * 0.8 / h); im.style.width = w + 'px'; im.style.height = h + 'px'; sc = base; tx = (W - w * sc) / 2 - W / 2; ty = (Hh - h * sc) / 2 - Hh / 2; im.style.left = '50%'; im.style.top = '50%'; apply(); }
  function zoomAt(f, cx, cy) { const ns = Math.max(base * 0.8, Math.min(base * 8, sc * f)); const k = ns / sc; const ox = cx - innerWidth / 2, oy = cy - innerHeight / 2; tx = ox - (ox - tx) * k; ty = oy - (oy - ty) * k; sc = ns; apply(); }
  const close = () => { z.style.display = 'none'; ovDone(close); };
  const openSrc = s => { if (!s) return; im.onload = fit; im.src = s; z.style.display = 'block'; ovOpen(close); if (im.complete) fit(); };
  window.__openZoom = openSrc;
  const open = () => openSrc(stage.querySelector('#qimg').src);
  stage.querySelector('#qimg').onclick = open; $('#zx').onclick = close;
  $('#zp').onclick = () => zoomAt(1.5, innerWidth / 2, innerHeight / 2); $('#zm').onclick = () => zoomAt(1 / 1.5, innerWidth / 2, innerHeight / 2); $('#zr').onclick = fit;
  z.addEventListener('wheel', e => { e.preventDefault(); zoomAt(e.deltaY < 0 ? 1.2 : 1 / 1.2, e.clientX, e.clientY); }, { passive: false });
  z.addEventListener('pointerdown', e => { if (e.target.closest('#zbar')) return; z.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]); if (P.size === 2) { const a = [...P.values()]; d0 = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); s0 = sc; } const now = Date.now(); if (P.size === 1 && now - lastTap < 300) { if (sc > base * 1.3) fit(); else zoomAt(3, e.clientX, e.clientY); } lastTap = now; });
  z.addEventListener('pointermove', e => { if (!P.has(e.pointerId)) return; const p = P.get(e.pointerId); if (P.size === 1) { tx += e.clientX - p[0]; ty += e.clientY - p[1]; P.set(e.pointerId, [e.clientX, e.clientY]); apply(); } else { P.set(e.pointerId, [e.clientX, e.clientY]); const a = [...P.values()], d = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); if (d0) zoomAt(Math.max(base * 0.8, Math.min(base * 8, s0 * d / d0)) / sc, (a[0][0] + a[1][0]) / 2, (a[0][1] + a[1][1]) / 2); } });
  const up = e => { P.delete(e.pointerId); d0 = 0; };
  z.addEventListener('pointerup', up); z.addEventListener('pointercancel', up);
})();
