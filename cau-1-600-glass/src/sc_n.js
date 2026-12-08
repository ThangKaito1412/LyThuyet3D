import * as K from './kit.js';
import { kit } from './sc_a.js';
import { SD, IM } from './signdata.js';
const { THREE, PI, box } = K;
export const S = {};
const texCache = {};
const tex = i => { if (!texCache[i]) { const t = new THREE.TextureLoader().load(IM[i]); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; texCache[i] = t; } return texCache[i]; };
/* biển báo 3D: mặt biển thật (ảnh đề) + nhiều lớp tạo độ dày + cột + vành */
function signMesh(g, x, d, i, wid) {
  const [w, h] = d.dims[i], ht = wid * h / w, t = tex(d.imgs[i]), grp = new THREE.Group();
  const py = 1.0 + ht / 2 + 3.4;
  for (let l = 1; l <= 5; l++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(wid, ht), new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.5, color: 0x6b6f76, metalness: 0.6, roughness: 0.5, side: THREE.DoubleSide })); m.position.z = -l * 0.045; grp.add(m); }
  const f = new THREE.Mesh(new THREE.PlaneGeometry(wid, ht), new THREE.MeshBasicMaterial({ map: t, alphaTest: 0.5, side: THREE.FrontSide })); f.position.z = 0.01; grp.add(f);
  grp.position.set(x, py, 0); g.add(grp);
  box(g, 0.22, py - ht / 2 + 0.2, 0.22, 0x8a8f96, x, (py - ht / 2 + 0.2) / 2, -0.3);
  box(g, 0.9, 0.18, 0.9, 0x666b72, x, 0.09, -0.3);
  return { grp, py, ht };
}
const wrapN = (s, m) => { const o = []; let c = ''; s.split(' ').forEach(w => { if ((c + ' ' + w).trim().length > m && c) { o.push(c); c = w; } else c = (c + ' ' + w).trim(); }); o.push(c); return o.join('\n'); };
const sc = key => g => {
  const d = SD[key], n = d.names.length, wid = n === 1 ? 4.4 : n === 2 ? 4.2 : 4.0, gap = n === 3 ? 5.5 : 5.6;
  K.ground(g); const k = kit(g); const items = []; let top = 0;
  const ok = d.ok;
  const topH = d.names.reduce((mx, _, i) => Math.max(mx, 4.4 + d.dims[i][1] / d.dims[i][0] * 4.4 / 2), 0);
  k.T(d.title, 0, 14, 1.2, 'info', 9.5, 0.2, 99);
  k.T(d.fin + ' ✔' + (d.warn ? '\n⚠ Theo đáp án bộ 600 câu' : ''), 0, -6, 1.2, 'ok', 9.5, 2.6, 99);
  d.names.forEach((nm, i) => {
    const x = (i - (n - 1) / 2) * gap, m = signMesh(g, x, d, i, wid);
    const v = ok ? ok[i] : (d.hl != null ? d.hl === i : null);
    const kind = v === true ? 'ok' : v === false ? 'no' : 'info';
    let halo = null;
    if (v === true) { halo = new THREE.Mesh(new THREE.TorusGeometry(wid / 2 + 0.28, 0.1, 8, 48), new THREE.MeshBasicMaterial({ color: 0x22c55e })); halo.position.set(x, m.py, 0.06); halo.visible = false; g.add(halo); }
    const head = (n > 1 ? `Biển ${i + 1}` : 'Biển') + (v === true ? ' ✔' : v === false ? ' ✘' : '');
    k.T(n > 1 ? head + '\n' + wrapN(nm, n === 3 ? 13 : 19) : nm, x, m.py - m.ht / 2 - (m.ht > 4.6 ? 2.7 : 1.7), 0.8, kind, n === 3 ? 4.2 : 5.2, 0.6 + i * 0.3, 99);
    items.push({ m, v, halo }); top = Math.max(top, m.py + m.ht / 2);
  });
  const dist = n === 3 ? 18.5 : n === 2 ? 13 : 12, cy = (top + 1.2) / 2 + 0.5;
  return { cam: [0, cy, dist, 0, cy, 0], zf: 0.8, dur: 9, update(t) {
    items.forEach((it, i) => { it.m.grp.rotation.y = Math.sin(t * 1.1 + i) * 0.22; if (it.halo) { it.halo.visible = t > 2.2; it.halo.rotation.y = it.m.grp.rotation.y; } if (it.v === false) it.m.grp.scale.setScalar(t > 2.2 ? 0.9 : 1); });
    k.upd(t); } };
};
for (const n in SD) S[n] = sc(n);
