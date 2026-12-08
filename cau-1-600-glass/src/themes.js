import * as K from './kit.js';
import {
  sharedGeo, carPaint, autoGlass, chromeMat, darkTrimMat, matteMetal,
  fabricMat, lampGlowMat, addContactShadow, waterMat, roofTileMat,
  corrugatedMat, plasterMat, barkMat, foliageMat, vietnamFlagTex
} from './pbr.js';

const { THREE, PI, M, box, rbox, cyl, sph, tree, building, lamp, barrierRail, tex } = K;

/* 10 bối cảnh Việt Nam chân thực cao cấp, gán ổn định theo số câu */
export const THEME_COUNT = 10;
export const themeOf = qn => {
  const n = Math.abs(parseInt(qn, 10) || 0);
  return ((n * 7 + 3) % THEME_COUNT);
};

/* Cached Vietnamese shop signboard textures */
const SIGN_CACHE = new Map();
const SHOP_SIGNS = [
  ['CAFÉ SÀI GÒN', '#1e3a8a', '#fef08a'],
  ['NHÀ THUỐC', '#15803d', '#ffffff'],
  ['SIÊU THỊ MINI', '#b91c1c', '#fef08a'],
  ['PHỞ GIA TRUYỀN', '#9a3412', '#fffbeb'],
  ['TIỆM BÁNH', '#6d28d9', '#ffffff'],
  ['TẠP HÓA', '#0f766e', '#fef08a']
];
function shopSignMat(idx) {
  const i = Math.abs(idx) % SHOP_SIGNS.length;
  if (SIGN_CACHE.has(i)) return SIGN_CACHE.get(i);
  const [txt, bg, fg] = SHOP_SIGNS[i];
  const t = tex(256, 64, (c, W, H) => {
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    c.strokeStyle = fg; c.lineWidth = 4; c.strokeRect(4, 4, W - 8, H - 8);
    c.fillStyle = fg; c.font = 'bold 26px system-ui,sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(txt, W / 2, H / 2 + 1);
  });
  t.userData = { shared: true };
  const mat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.35, metalness: 0.08 });
  mat.userData = { shared: true };
  SIGN_CACHE.set(i, mat);
  return mat;
}

/* 1. Nhà ống Việt Nam nhiều tầng chi tiết: mặt tiền đá/vữa, ban công lan can kính/sắt, biển hiệu, mái hiên, điều hòa, bồn nước */
function shophouse(g, x, z, floors = 3, w = 4.6, col = 0xf4ead8, rotY = 0) {
  const h = floors * 3.1, d = 6.2;
  const gr = new THREE.Group(); gr.position.set(x, 0, z); gr.rotation.y = rotY;
  const wallMat = plasterMat(col);
  const trimMat = plasterMat(0xf8fafc);
  const dark = darkTrimMat();
  const gls = autoGlass(0x1a3048, 0.86);

  /* Main structure */
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
  body.position.y = h / 2; body.castShadow = true; body.receiveShadow = true; gr.add(body);

  /* Ground floor stone plinth, glass shopfront, awning & Vietnamese signboard */
  box(gr, w + 0.08, 2.7, 0.14, 0x64748b, 0, 1.35, d / 2 + 0.02, plasterMat(0x5b6472));
  box(gr, w * 0.72, 2.15, 0.08, 0x16263a, 0, 1.10, d / 2 + 0.08, gls);
  /* Shop signboard & slanted storefront awning */
  const signIdx = Math.abs(Math.round(x + z));
  const sb = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, 0.68, 0.14), shopSignMat(signIdx));
  sb.position.set(0, 2.72, d / 2 + 0.14); gr.add(sb);
  const awnCol = [0xb91c1c, 0x1d4ed8, 0x15803d, 0xc2410c][signIdx % 4];
  const awn = new THREE.Mesh(new THREE.BoxGeometry(w * 0.94, 0.08, 1.15), fabricMat(awnCol));
  awn.position.set(0, 2.28, d / 2 + 0.56); awn.rotation.x = 0.24; awn.castShadow = true; gr.add(awn);

  /* Upper floors: recessed glass doors, balconies with railings, horizontal cornices & AC compressor units */
  for (let fl = 1; fl < floors; fl++) {
    const fy = fl * 3.1 + 0.2;
    /* Concrete balcony slab + cornice trim */
    box(gr, w + 0.12, 0.20, 0.95, 0xe8e4dc, 0, fy - 0.12, d / 2 + 0.42, trimMat);
    /* Balcony glass balustrade + top dark handrail */
    box(gr, w * 0.86, 0.82, 0.06, 0x264463, 0, fy + 0.34, d / 2 + 0.84, autoGlass(0x284b6e, 0.58));
    box(gr, w * 0.88, 0.06, 0.08, 0x1e293b, 0, fy + 0.78, d / 2 + 0.84, dark);
    /* Recessed window & French balcony door */
    box(gr, w * 0.48, 2.05, 0.10, 0x1e293b, -w * 0.12, fy + 1.02, d / 2 + 0.03, dark);
    box(gr, w * 0.42, 1.92, 0.12, 0x1b344d, -w * 0.12, fy + 1.02, d / 2 + 0.04, gls);
    /* AC outdoor unit mounted on right side of balcony */
    box(gr, 0.62, 0.44, 0.26, 0xe2e8f0, w * 0.30, fy + 0.60, d / 2 + 0.18, plasterMat(0xe2e8f0));
    cyl(gr, 0.15, 0.15, 0.04, 0x334155, w * 0.26, fy + 0.60, d / 2 + 0.31, PI / 2, 0, dark, 10);
  }

  /* Pitched terracotta tile decorative front eave / rooftop parapet + stainless water tank */
  const roofCol = [0xb5442b, 0x2d5e8c, 0x3c6b48, 0x8f3a29][signIdx % 4];
  const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.35, 0.18, 1.35), roofTileMat(roofCol, 3, 1));
  roof.position.set(0, h + 0.26, d / 2 + 0.28); roof.rotation.x = 0.38; roof.castShadow = true; gr.add(roof);
  box(gr, w + 0.22, 0.48, d + 0.22, 0xe2e8f0, 0, h + 0.18, 0, trimMat);
  cyl(gr, 0.36, 0.36, 0.96, 0xdbe2ea, w * 0.20, h + 0.84, -d * 0.18, 0, PI / 2, chromeMat(), 12);

  g.add(gr); return gr;
}

/* 2. Nhà cấp 4 / nhà mái ngói làng quê Việt Nam: tường vữa kem, mái ngói đỏ có diềm gỗ, hàng hiên có cột, cửa chớp xanh */
function villageHouse(g, x, z, rotY = 0) {
  const gr = new THREE.Group(); gr.position.set(x, 0, z); gr.rotation.y = rotY;
  const wallMat = plasterMat(0xf4ead6);
  const plinthMat = plasterMat(0x8c7b6b);
  const roofM = roofTileMat(0xb8432b, 4, 2);
  const woodMat = plasterMat(0x6b3e22);
  const shutterMat = carPaint(0x1f6b47, { roughness: 0.55, metalness: 0.05, clearcoat: 0.2 });

  /* Brick base plinth & plastered main house walls */
  box(gr, 7.0, 0.42, 5.2, 0x8c7b6b, 0, 0.21, 0, plinthMat);
  box(gr, 6.8, 3.05, 4.6, 0xf4ead6, 0, 1.94, -0.25, wallMat);

  /* Shaded front veranda porch with 4 columns & steps */
  box(gr, 7.0, 0.22, 1.4, 0xb8b2a6, 0, 0.11, 2.55, plasterMat(0xb8b2a6));
  [-2.9, -1.0, 1.0, 2.9].forEach(cx => {
    box(gr, 0.24, 2.85, 0.24, 0xf8f3e8, cx, 1.65, 2.85, plasterMat(0xf8f3e8));
  });

  /* Pitched terracotta tile gabled roof with overhanging eaves */
  const slopeL = new THREE.Mesh(new THREE.BoxGeometry(7.7, 0.16, 4.15), roofM);
  slopeL.position.set(0, 4.32, 1.45); slopeL.rotation.x = 0.46; slopeL.castShadow = true; gr.add(slopeL);
  const slopeR = new THREE.Mesh(new THREE.BoxGeometry(7.7, 0.16, 4.15), roofM);
  slopeR.position.set(0, 4.32, -1.55); slopeR.rotation.x = -0.46; slopeR.castShadow = true; gr.add(slopeR);
  /* Gable end triangles + terracotta roof ridge cap */
  const gableGeo = sharedGeo('vilGable', () => {
    const s = new THREE.Shape();
    s.moveTo(-2.35, 0); s.lineTo(2.35, 0); s.lineTo(0, 1.48); s.closePath();
    return new THREE.ExtrudeGeometry(s, { depth: 6.72, bevelEnabled: false });
  });
  const gable = new THREE.Mesh(gableGeo, wallMat);
  gable.rotation.y = PI / 2; gable.position.set(-3.36, 3.45, -0.10); gr.add(gable);
  box(gr, 7.8, 0.18, 0.24, 0x99321e, 0, 5.18, -0.05, plasterMat(0x99321e));

  /* Paneled wooden main door & green Vietnamese louvered shutter windows */
  box(gr, 1.32, 2.15, 0.10, 0x6b3e22, 0, 1.50, 2.06, woodMat);
  [-2.05, 2.05].forEach(wx => {
    box(gr, 1.15, 1.15, 0.10, 0xf8fafc, wx, 1.88, 2.06, plasterMat(0xf8fafc));
    box(gr, 0.96, 0.96, 0.12, 0x1f6b47, wx, 1.88, 2.07, shutterMat);
  });

  g.add(gr); return gr;
}

/* 3. Cây dừa miền Tây & ven biển: thân cong có đốt, buồng dừa + 9 tàu lá dừa rủ tự nhiên */
function palm(g, x, z, s = 1) {
  const p = new THREE.Group(); p.position.set(x, 0, z);
  const bMat = barkMat(0x705336);
  const fMat = foliageMat(0x2f8536);
  const fMat2 = foliageMat(0x3f9a42);
  addContactShadow(p, 3.4, 3.4, 0, 0, 0.44);

  /* Segmented gently curved palm trunk */
  const segs = 6;
  let cx = 0, cy = 0;
  for (let i = 0; i < segs; i++) {
    const rBot = 0.24 - i * 0.022, rTop = 0.22 - i * 0.022;
    const sh = 1.02;
    const tilt = 0.045 * i;
    const segM = cyl(p, rTop, rBot, sh, 0x705336, cx, cy + sh / 2, 0, 0, -tilt, bMat, 10);
    cx += Math.sin(tilt) * sh * 0.72;
    cy += sh * 0.96;
    if (i === segs - 1) segM.castShadow = true;
  }

  /* Hanging cluster of coconuts */
  for (let i = 0; i < 4; i++) {
    const a = i * (PI / 2) + 0.4;
    sph(p, 0.17, 0x5c4620, cx + Math.cos(a) * 0.24, cy - 0.18, Math.sin(a) * 0.24, plasterMat(0x4d6b24));
  }

  /* 9 arched multi-segment palm fronds drooping gracefully */
  const frondCount = 9;
  for (let i = 0; i < frondCount; i++) {
    const a = (i / frondCount) * PI * 2 + (x * 0.13);
    const fg = new THREE.Group();
    fg.position.set(cx, cy + 0.05, 0);
    fg.rotation.y = a;
    const mat = i % 2 ? fMat : fMat2;
    /* Inner rising frond segment */
    const s1 = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.06, 0.56), mat);
    s1.position.set(0.75, 0.24, 0); s1.rotation.z = 0.30; s1.castShadow = true; fg.add(s1);
    /* Mid arching frond segment */
    const s2 = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.05, 0.48), mat);
    s2.position.set(2.05, 0.16, 0); s2.rotation.z = -0.32; s2.castShadow = true; fg.add(s2);
    /* Outer drooping tip */
    const s3 = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.04, 0.30), mat);
    s3.position.set(3.02, -0.32, 0); s3.rotation.z = -0.78; fg.add(s3);
    p.add(fg);
  }
  p.scale.setScalar(s);
  g.add(p); return p;
}

/* 4. Cây thông đồi núi & cao nguyên nhiều tầng tán xanh sẫm tự nhiên */
function pine(g, x, z, s = 1) {
  const p = new THREE.Group(); p.position.set(x, 0, z);
  const bMat = barkMat(0x4d3420);
  const f1 = foliageMat(0x1f5c30);
  const f2 = foliageMat(0x286e3a);
  addContactShadow(p, 3.0, 3.0, 0, 0, 0.46);
  cyl(p, 0.14, 0.24, 2.2, 0x4d3420, 0, 1.1, 0, 0, 0, bMat, 10);
  [[1.85, 2.1, 2.4, f1], [1.55, 1.9, 3.4, f2], [1.22, 1.7, 4.35, f1], [0.88, 1.5, 5.2, f2], [0.54, 1.2, 5.95, f1]].forEach(([r, h, y, mat], i) => {
    const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 9), mat);
    m.position.y = y; m.rotation.y = i * 0.45; m.castShadow = true; m.receiveShadow = true; p.add(m);
  });
  p.scale.setScalar(s);
  g.add(p); return p;
}

/* 5. Bụi tre làng quê Việt Nam: 7 thân tre cong có đốt + tán lá tre xanh rủ */
function bamboo(g, x, z) {
  const b = new THREE.Group(); b.position.set(x, 0, z);
  const stalkMat = carPaint(0x558b2f, { roughness: 0.42, metalness: 0.04, clearcoat: 0.35 });
  const leafM = foliageMat(0x4a8f34);
  addContactShadow(b, 2.6, 2.6, 0, 0, 0.40);
  const leafGeo = sharedGeo('bambLeaf', () => new THREE.IcosahedronGeometry(0.68, 1));
  for (let i = 0; i < 7; i++) {
    const ox = ((i % 3) - 1) * 0.42, oz = (Math.floor(i / 3) - 1) * 0.42;
    const h = 4.6 + (i % 3) * 1.15;
    const tilt = ((i % 2) ? 1 : -1) * (0.08 + (i % 3) * 0.03);
    cyl(b, 0.055, 0.075, h, 0x558b2f, ox, h / 2, oz, tilt * 0.5, tilt, stalkMat, 8);
    const lf = new THREE.Mesh(leafGeo, leafM);
    lf.position.set(ox + Math.sin(-tilt) * h * 0.45, h - 0.3, oz);
    lf.scale.set(1.25, 0.65, 1.15); lf.castShadow = true; b.add(lf);
  }
  g.add(b); return b;
}

/* 6. Đỉnh núi đá & đồi cây tự nhiên (khối đa diện gồ ghề thay cho hình nón trơn) */
function mountainRidge(g, x, z, r, h, col = 0x3b6e44) {
  const geo = new THREE.ConeGeometry(r, h, 9, 4);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
    if (vy > -h * 0.45 && vy < h * 0.48) {
      const n = Math.sin(vx * 0.35 + x) * Math.cos(vz * 0.35 + z);
      pos.setXYZ(i, vx * (1 + n * 0.10), vy + Math.abs(n) * 1.0, vz * (1 + n * 0.10));
    }
  }
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.94, metalness: 0.02, flatShading: true });
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, h / 2 - 0.6, z);
  m.receiveShadow = true;
  g.add(m);
  return m;
}

/* 7. Trường học Việt Nam chuẩn kiến trúc: tường vàng kem, hành lang vòm trắng 2 tầng, mái ngói đỏ, cột cờ sao vàng */
function schoolBuilding(g, x, z) {
  const gr = new THREE.Group(); gr.position.set(x, 0, z);
  const wallM = plasterMat(0xebd080);
  const whiteM = plasterMat(0xeef2f6);
  const roofM = roofTileMat(0xb8432b, 8, 2);
  const gls = autoGlass(0x1a334d, 0.85);

  box(gr, 21.0, 6.8, 7.6, 0xebd080, 0, 3.4, 0, wallM);
  /* 2-story front colonnaded corridor with white pillars & balustrade */
  box(gr, 21.2, 0.24, 1.4, 0xeef2f6, 0, 3.35, 4.25, whiteM);
  box(gr, 21.0, 0.88, 0.14, 0xeef2f6, 0, 3.85, 4.88, whiteM);
  for (let px = -9.6; px <= 9.6; px += 3.2) {
    box(gr, 0.34, 6.6, 0.34, 0xeef2f6, px, 3.3, 4.85, whiteM);
  }
  /* Classroom windows across 2 floors */
  for (let wx = -8.0; wx <= 8.0; wx += 3.2) {
    [1.8, 5.1].forEach(wy => {
      box(gr, 1.75, 1.45, 0.12, 0x166534, wx, wy, 3.84, carPaint(0x166534, { roughness: 0.5 }));
      box(gr, 1.52, 1.24, 0.14, 0x1a334d, wx, wy, 3.86, gls);
    });
  }
  /* Pitched red-tile roof */
  const rF = new THREE.Mesh(new THREE.BoxGeometry(22.2, 0.20, 5.8), roofM);
  rF.position.set(0, 7.85, 2.35); rF.rotation.x = 0.38; rF.castShadow = true; gr.add(rF);
  const rB = new THREE.Mesh(new THREE.BoxGeometry(22.2, 0.20, 5.8), roofM);
  rB.position.set(0, 7.85, -2.35); rB.rotation.x = -0.38; rB.castShadow = true; gr.add(rB);
  box(gr, 22.3, 0.22, 0.28, 0x99321e, 0, 8.95, 0, plasterMat(0x99321e));

  /* Cột cờ & Quốc kỳ Việt Nam chuẩn cờ đỏ sao vàng 5 cánh bay nhẹ */
  cyl(gr, 0.06, 0.08, 8.6, 0xe2e8f0, 0, 4.3, 7.8, 0, 0, chromeMat(), 10);
  sph(gr, 0.11, 0xfacc15, 0, 8.62, 7.8, carPaint(0xeab308, { metalness: 0.7, roughness: 0.25 }));
  box(gr, 0.9, 0.5, 0.9, 0xe2e8f0, 0, 0.25, 7.8, whiteM);
  const fGeo = new THREE.PlaneGeometry(1.74, 1.16, 12, 2);
  const fPos = fGeo.attributes.position;
  for (let i = 0; i < fPos.count; i++) {
    const fx = fPos.getX(i) + 0.87;
    fPos.setZ(i, Math.sin(fx * 3.4) * 0.065 * (fx / 1.74));
  }
  fGeo.computeVertexNormals();
  const fMat = new THREE.MeshStandardMaterial({ map: vietnamFlagTex(), roughness: 0.72, metalness: 0.02, side: THREE.DoubleSide });
  const flagMesh = new THREE.Mesh(fGeo, fMat);
  flagMesh.position.set(0.92, 7.86, 7.8);
  flagMesh.castShadow = true;
  gr.add(flagMesh);

  g.add(gr); return gr;
}

/* 8. Nhà xưởng công nghiệp mái tôn sóng + cửa cuốn + bãi container */
function warehouse(g, x, z) {
  const gr = new THREE.Group(); gr.position.set(x, 0, z);
  const wallM = corrugatedMat(0xd5dbe4, 6, 1);
  const roofM = corrugatedMat(0x1e4d8c, 8, 2);
  const doorM = corrugatedMat(0x475569, 2, 2);

  box(gr, 16.4, 5.4, 9.6, 0xd5dbe4, 0, 2.7, 0, wallM);
  const rF = new THREE.Mesh(new THREE.BoxGeometry(17.2, 0.18, 5.6), roofM);
  rF.position.set(0, 6.22, 2.45); rF.rotation.x = 0.30; rF.castShadow = true; gr.add(rF);
  const rB = new THREE.Mesh(new THREE.BoxGeometry(17.2, 0.18, 5.6), roofM);
  rB.position.set(0, 6.22, -2.45); rB.rotation.x = -0.30; rB.castShadow = true; gr.add(rB);
  /* Loading dock roll-up steel shutters + yellow-black safety stripes */
  [-4.2, 4.2].forEach(dx => {
    box(gr, 3.4, 3.6, 0.16, 0x475569, dx, 1.8, 4.82, doorM);
    box(gr, 3.6, 0.18, 0.20, 0xfacc15, dx, 3.68, 4.84, carPaint(0xfacc15, { roughness: 0.4 }));
  });
  g.add(gr); return gr;
}

function shippingContainer(g, x, y, z, col) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(6.2, 2.55, 2.46), corrugatedMat(col, 6, 1));
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; g.add(m);
  return m;
}

/* 9. Ghe bầu / thuyền gỗ sông nước Việt Nam chân thực: mũi vát cong, mắt thuyền, mui vòm nan tre, cabin lái, phao cứu sinh & vệt sóng */
function riverboat(g, x, z) {
  const gr = new THREE.Group(); gr.position.set(x, 0.08, z);
  const hullDark = carPaint(0x4a2511, { roughness: 0.62, clearcoat: 0.25 });
  const hullWood = carPaint(0x7c4322, { roughness: 0.56, clearcoat: 0.22 });
  const deckWood = plasterMat(0xa46c3c);
  const redStripe = carPaint(0xc82323, { roughness: 0.42 });
  const blueStripe = carPaint(0x1d4ed8, { roughness: 0.42 });
  const whiteTrim = carPaint(0xf8fafc, { roughness: 0.36 });
  const canopyMat = fabricMat(0xd6be8a);
  const ribWood = plasterMat(0x5c3419);
  const glassM = autoGlass(0x13263c, 0.86);
  const metalM = matteMetal(0x475569, 0.45);

  /* Thân ghe vát thuôn 2 đầu (ExtrudeGeometry mặt bằng hình thoi thuôn) + sống mũi/lái cong lên */
  const hullGeo = sharedGeo('vnRiverboatHull', () => {
    const s = new THREE.Shape();
    s.moveTo(4.25, 0);
    s.quadraticCurveTo(3.15, 0.92, 1.35, 1.18);
    s.lineTo(-1.85, 1.14);
    s.quadraticCurveTo(-3.35, 0.95, -4.05, 0.22);
    s.lineTo(-4.05, -0.22);
    s.quadraticCurveTo(-3.35, -0.95, -1.85, -1.14);
    s.lineTo(1.35, -1.18);
    s.quadraticCurveTo(3.15, -0.92, 4.25, 0);
    const geo = new THREE.ExtrudeGeometry(s, {
      depth: 0.72,
      bevelEnabled: true,
      bevelThickness: 0.14,
      bevelSize: 0.12,
      bevelSegments: 3
    });
    geo.rotateX(PI / 2);
    return geo;
  });
  const hull = new THREE.Mesh(hullGeo, hullWood);
  hull.position.set(0, 0.76, 0); hull.castShadow = true; hull.receiveShadow = true;
  gr.add(hull);

  /* Phần lườn dưới mực nước sơn sẫm + sống mũi cong truyền thống */
  const lowerHull = new THREE.Mesh(hullGeo, hullDark);
  lowerHull.scale.set(0.95, 0.45, 0.92); lowerHull.position.set(0, 0.34, 0);
  gr.add(lowerHull);
  const bowTip = new THREE.Mesh(sharedGeo('boatBowStem', () => new THREE.CylinderGeometry(0.06, 0.11, 0.92, 10)), redStripe);
  bowTip.position.set(4.18, 0.82, 0); bowTip.rotation.z = -0.52; gr.add(bowTip);
  const sternPost = new THREE.Mesh(sharedGeo('boatSternPost', () => new THREE.CylinderGeometry(0.07, 0.10, 0.78, 10)), hullDark);
  sternPost.position.set(-4.02, 0.74, 0); sternPost.rotation.z = 0.32; gr.add(sternPost);

  /* Boong gỗ + viền mạn thuyền xanh-trắng-đỏ chạy dọc 2 bên */
  box(gr, 5.8, 0.08, 1.98, 0xa46c3c, -0.1, 0.86, 0, deckWood);
  [-1.12, 1.12].forEach(sz => {
    box(gr, 5.2, 0.12, 0.09, 0x1d4ed8, -0.2, 0.90, sz, blueStripe);
    box(gr, 5.0, 0.08, 0.06, 0xf8fafc, -0.2, 0.78, sz * 1.03, whiteTrim);
    box(gr, 4.6, 0.07, 0.05, 0xc82323, -0.2, 0.66, sz * 1.04, redStripe);
  });

  /* Mắt thuyền truyền thống sơn 2 bên mũi ghe */
  [-1, 1].forEach(side => {
    const eyeW = new THREE.Mesh(sharedGeo('boatEyeW', () => new THREE.SphereGeometry(0.16, 12, 10)), whiteTrim);
    eyeW.scale.set(1.55, 0.85, 0.35); eyeW.position.set(2.85, 0.68, side * 0.84); eyeW.rotation.y = side * -0.45; gr.add(eyeW);
    const eyeP = new THREE.Mesh(sharedGeo('boatEyeP', () => new THREE.SphereGeometry(0.085, 10, 8)), darkTrimMat());
    eyeP.scale.set(1.15, 0.95, 0.4); eyeP.position.set(2.90, 0.68, side * 0.88); eyeP.rotation.y = side * -0.45; gr.add(eyeP);
  });

  /* Mui vòm nan tre / bạt cong phần khoang giữa + sườn gỗ nổi */
  const canopy = new THREE.Mesh(
    sharedGeo('boatCanopy', () => new THREE.CylinderGeometry(0.98, 1.06, 2.55, 16, 1, true, 0, PI)),
    canopyMat
  );
  canopy.rotation.z = PI / 2; canopy.rotation.y = PI / 2;
  canopy.position.set(0.65, 0.94, 0); canopy.castShadow = true; canopy.receiveShadow = true;
  gr.add(canopy);
  [-0.55, 0.05, 0.65, 1.25, 1.85].forEach(rx => {
    const rib = new THREE.Mesh(sharedGeo('boatRib', () => new THREE.TorusGeometry(1.03, 0.032, 6, 16, PI)), ribWood);
    rib.rotation.y = PI / 2; rib.position.set(rx, 0.94, 0); gr.add(rib);
  });
  box(gr, 2.45, 0.32, 1.85, 0x3b2314, 0.65, 1.02, 0, hullDark);

  /* Cabin lái gỗ sơn trắng có khung cửa kính nhiều ô, mái vươn & cột đèn tín hiệu */
  rbox(gr, 1.95, 1.28, 1.66, 0xf8fafc, -1.75, 1.52, 0, 0.06, whiteTrim);
  box(gr, 1.55, 0.50, 1.70, 0x13263c, -1.75, 1.68, 0, glassM);
  box(gr, 0.14, 0.54, 1.72, 0xf8fafc, -1.75, 1.68, 0, whiteTrim);
  box(gr, 1.99, 0.50, 1.32, 0x13263c, -1.75, 1.68, 0, glassM);
  rbox(gr, 2.28, 0.12, 1.86, 0x1d4ed8, -1.75, 2.20, 0, 0.04, blueStripe);
  /* Cột đèn đỉnh cabin + đèn mạn xanh/đỏ */
  cyl(gr, 0.03, 0.035, 0.95, 0x94a3b8, -1.95, 2.68, 0, 0, 0, chromeMat(), 8);
  sph(gr, 0.075, 0xfef08a, -1.95, 3.16, 0, lampGlowMat(0xfef08a, 1.4));
  sph(gr, 0.055, 0xef4444, -1.05, 2.18, -0.88, lampGlowMat(0xef4444, 1.1));
  sph(gr, 0.055, 0x22c55e, -1.05, 2.18, 0.88, lampGlowMat(0x22c55e, 1.1));

  /* Phao cứu sinh cam-trắng treo hông cabin + thúng hàng mũi ghe + bánh lái đuôi */
  [-0.86, 0.86].forEach(sz => {
    const buoy = new THREE.Mesh(sharedGeo('lifeBuoy', () => new THREE.TorusGeometry(0.22, 0.065, 8, 16)), carPaint(0xf97316, { roughness: 0.4 }));
    buoy.position.set(-2.25, 1.34, sz); gr.add(buoy);
  });
  [[2.35, 1.06, -0.35, 0xd4a156], [2.62, 1.04, 0.28, 0xc2853e]].forEach(([bx, by, bz, bc]) => {
    cyl(gr, 0.26, 0.20, 0.34, bc, bx, by, bz, 0, 0, fabricMat(bc), 12);
  });
  cyl(gr, 0.08, 0.10, 0.24, 0x475569, 3.45, 0.98, 0, 0, 0, metalM, 10); /* cọc buộc dây mũi */
  /* Bánh lái & chân vịt đuôi ghe */
  box(gr, 0.52, 0.56, 0.08, 0x5c3419, -4.18, 0.48, 0, ribWood);
  cyl(gr, 0.03, 0.03, 1.15, 0x64748b, -3.55, 0.96, 0.26, 0, 0.28, metalM, 8);

  /* Vệt sóng trắng nhẹ hình chữ V phía sau ghe */
  const wakeM = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.42, depthWrite: false });
  [-1, 1].forEach(side => {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 0.26), wakeM);
    w.rotation.x = -PI / 2; w.rotation.z = side * 0.24;
    w.position.set(-5.2, 0.03, side * 0.78); gr.add(w);
  });

  g.add(gr); return gr;
}

/* Cột mốc km đường bộ quốc lộ chuẩn sắc nét */
function kmPost(g, x, z) {
  const p = new THREE.Group(); p.position.set(x, 0, z);
  rbox(p, 0.34, 0.82, 0.16, 0xf8fafc, 0, 0.41, 0, 0.03, plasterMat(0xf8fafc));
  rbox(p, 0.35, 0.24, 0.17, 0xd32020, 0, 0.72, 0, 0.03, carPaint(0xd32020, { roughness: 0.45 }));
  g.add(p); return p;
}

/* Áp bối cảnh đường thẳng (trục X, làn đường ở |z| < zFar) */
export function applyBackdrop(g, qn, opts = {}) {
  const th = opts.theme !== undefined ? (opts.theme % THEME_COUNT) : themeOf(qn);
  const zFar = opts.zFar ?? 11.2;
  const bothSides = !opts.oneSide;
  const clearBands = opts.clearBands || [];
  const inClear = (x, hw = 2.5) => clearBands.some(([a, b]) => x + hw > a && x - hw < b);
  const xs = (start, end, step) => { const a = []; for (let x = start; x <= end; x += step) a.push(x); return a; };

  const addWaterStrip = (zCenter, width, tint) => {
    const wMat = waterMat(tint, 18, Math.max(2, Math.round(width / 4)));
    const segments = [];
    let cur = -95;
    const sorted = clearBands.slice().sort((a, b) => a[0] - b[0]);
    for (const [a, b] of sorted) {
      if (a > cur) segments.push([cur, a]);
      cur = Math.max(cur, b);
    }
    if (cur < 95) segments.push([cur, 95]);
    segments.forEach(([a, b]) => {
      const len = b - a;
      if (len < 1.5) return;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(len, width), wMat);
      m.rotation.x = -PI / 2; m.position.set((a + b) / 2, 0.055, zCenter); m.receiveShadow = true; g.add(m);
    });
  };

  if (th === 0) {
    /* 0. Phố thị nhà ống Việt Nam nhiều tầng chi tiết (cây lùi sau biển báo, không che tầm nhìn) */
    const cols = [0xeadfce, 0xdce4ee, 0xecd7c7, 0xdbe6db, 0xe7dcf0, 0xf0e7d4];
    xs(-48, 48, 8.2).forEach((x, i) => {
      if (inClear(x, 4.8)) return;
      shophouse(g, x, -(zFar + 6.4), 2 + (i % 3), 5.6, cols[i % cols.length], 0);
      if (i % 2 === 0 && !inClear(x + 3.8, 2.4)) tree(g, x + 3.8, -(zFar + 3.0), 0.86);
    });
    xs(-44, 44, 22).forEach(x => { if (!inClear(x, 1.5)) lamp(g, x, -(zFar - 0.6), PI / 2); });
    if (bothSides) xs(-42, 42, 22).forEach(x => { if (!inClear(x, 2.4)) tree(g, x, zFar + 4.8, 0.88); });
  } else if (th === 1) {
    /* 1. Đồng bằng miền Tây: ruộng lúa xanh rì, mương nước phản chiếu, hàng dừa cong, nhà mái ngói */
    addWaterStrip(-(zFar + 3.0), 3.4, 0x267fa6);
    const embMat = plasterMat(0x949ba6);
    if (!clearBands.length) {
      box(g, 180, 0.24, 0.35, 0x949ba6, 0, 0.12, -(zFar + 1.3), embMat);
      box(g, 180, 0.24, 0.35, 0x949ba6, 0, 0.12, -(zFar + 4.7), embMat);
    }
    for (let i = -3; i <= 3; i++) {
      if (inClear(i * 22, 12)) continue;
      box(g, 20, 0.05, 22, i % 2 ? 0x549338 : 0x62a342, i * 22, 0.025, -(zFar + 16.5), M(i % 2 ? 0x549338 : 0x62a342, 0.92));
      box(g, 0.6, 0.14, 22, 0x7d684d, i * 22 + 10, 0.07, -(zFar + 16.5), plasterMat(0x7d684d));
    }
    xs(-48, 48, 14).forEach((x, i) => { if (!inClear(x, 3.0)) palm(g, x, -(zFar + 6.4 + (i % 2) * 1.4), 0.92 + (i % 2) * 0.14); });
    [-34, -6, 26].forEach(x => { if (!inClear(x, 5.2)) villageHouse(g, x, -(zFar + 14.5), 0); });
    xs(-36, 36, 24).forEach(x => { if (!inClear(x, 1.5)) kmPost(g, x, -(zFar - 1.2)); });
  } else if (th === 2) {
    /* 2. Đường đèo miền núi: núi đá lùi xa sau hành lang đường (không bao giờ tràn xuống mặt đường) */
    [[-38, 18, 14, 0x35623d], [-10, 16, 11.5, 0x2a5435], [20, 19, 15, 0x315c3a], [46, 17, 12.5, 0x284e32]].forEach(([x, r, h, c]) => {
      if (!inClear(x, r * 0.65)) mountainRidge(g, x, -(zFar + r * 1.28 + 7.5), r, h, c);
    });
    xs(-48, 48, 9.5).forEach((x, i) => { if (!inClear(x, 2.5)) pine(g, x, -(zFar + 5.2 + (i % 3) * 2.2), 0.9 + (i % 3) * 0.18); });
    if (!opts.noRail && !clearBands.length) barrierRail(g, -60, 60, -(zFar - 1.3));
  } else if (th === 3) {
    /* 3. Làng quê Việt Nam: nhà mái ngói đỏ có hàng hiên, lũy tre xanh, đụn rơm vàng */
    [-38, -16, 10, 34].forEach((x, i) => {
      if (!inClear(x, 5.5)) villageHouse(g, x, -(zFar + 7.4 + (i % 2) * 2.2), (i % 2) * 0.06);
    });
    [-46, -26, -2, 22, 44].forEach(x => { if (!inClear(x, 2.8)) bamboo(g, x, -(zFar + 5.0)); });
    [-28, 18].forEach(x => {
      if (inClear(x, 2.5)) return;
      const strawM = plasterMat(0xc49538);
      cyl(g, 1.15, 1.55, 1.5, 0xc49538, x, 0.75, -(zFar + 9.8), 0, 0, strawM, 14);
      const top = new THREE.Mesh(new THREE.ConeGeometry(1.32, 1.45, 14), strawM);
      top.position.set(x, 2.18, -(zFar + 9.8)); top.castShadow = true; g.add(top);
    });
    if (bothSides) xs(-40, 40, 22).forEach(x => { if (!inClear(x, 2.4)) tree(g, x, zFar + 5.0, 0.9); });
  } else if (th === 4) {
    /* 4. Đại lộ đô thị mới: cao ốc kính phản chiếu đồng nhất, cây lùi gọn sau biển báo */
    const cols = [0x5c728c, 0x4b6380, 0x6d8096, 0x546e8a];
    [-40, -24, -8, 10, 26, 42].forEach((x, i) => {
      if (!inClear(x, 6.2)) building(g, x, -(zFar + 11.4), 9.4, 14 + (i % 3) * 5.0, 8.6, cols[i % cols.length]);
    });
    xs(-46, 46, 13.5).forEach(x => { if (!inClear(x, 2.4)) tree(g, x, -(zFar + 3.6), 0.95); });
    xs(-40, 40, 20).forEach(x => { if (!inClear(x, 1.5)) lamp(g, x, -(zFar - 0.6), PI / 2); });
  } else if (th === 5) {
    /* 5. Đường ven sông: mặt sông phản chiếu, lan can bờ kè đá, tàu thuyền xuôi dòng (cây lùi gọn không che biển) */
    addWaterStrip(-(zFar + 15.0), 26, 0x1c759e);
    const stoneM = plasterMat(0xc2c2bc);
    if (!clearBands.length) {
      box(g, 180, 0.34, 0.65, 0xc2c2bc, 0, 0.17, -(zFar + 1.6), stoneM);
      box(g, 180, 0.08, 0.10, 0xd8dee6, 0, 1.04, -(zFar + 1.6), chromeMat());
      xs(-52, 52, 5.2).forEach(x => box(g, 0.24, 1.04, 0.24, 0xc2c2bc, x, 0.52, -(zFar + 1.6), stoneM));
    }
    [-22, 18].forEach(x => { if (!inClear(x, 5.5)) riverboat(g, x, -(zFar + 12.0)); });
    xs(-44, 44, 22).forEach(x => { if (!inClear(x, 2.8)) tree(g, x, -(zFar + 2.8), 0.86); });
  } else if (th === 6) {
    /* 6. Khu trường học / công sở: dãy lớp học mái ngói tường vàng, hàng rào, cây xanh, cột cờ sao vàng */
    if (!inClear(0, 12)) schoolBuilding(g, 0, -(zFar + 12.8));
    const fenceWall = plasterMat(0xdfd8ca);
    const iron = darkTrimMat();
    xs(-22, 22, 4.4).forEach(x => {
      if (inClear(x, 2.6)) return;
      box(g, 0.36, 1.65, 0.36, 0xdfd8ca, x, 0.82, -(zFar + 2.2), fenceWall);
      if (x < 20 && !inClear(x + 2.2, 2.2)) {
        box(g, 4.2, 0.55, 0.22, 0xdfd8ca, x + 2.2, 0.28, -(zFar + 2.2), fenceWall);
        box(g, 4.2, 0.08, 0.08, 0x1e293b, x + 2.2, 1.48, -(zFar + 2.2), iron);
        for (let bx = -1.6; bx <= 1.6; bx += 0.4) box(g, 0.05, 0.96, 0.05, 0x1e293b, x + 2.2 + bx, 1.00, -(zFar + 2.2), iron);
      }
    });
    [-34, -22, 22, 34].forEach(x => { if (!inClear(x, 2.8)) tree(g, x, -(zFar + 4.0), 1.05); });
  } else if (th === 7) {
    /* 7. Khu công nghiệp: nhà xưởng mái tôn sóng xanh + bãi container xếp chồng */
    [-28, 16].forEach(x => { if (!inClear(x, 9.5)) warehouse(g, x, -(zFar + 11.8)); });
    [[-6, 1.28, -(zFar + 6.8), 0xb91c1c], [-6, 3.85, -(zFar + 6.8), 0x1d4ed8], [38, 1.28, -(zFar + 7.6), 0x15803d], [38, 3.85, -(zFar + 7.6), 0xc2410c]].forEach(([x, y, z, c]) => {
      if (!inClear(x, 4.0)) shippingContainer(g, x, y, z, c);
    });
    xs(-44, 44, 22).forEach(x => { if (!inClear(x, 1.5)) lamp(g, x, -(zFar - 0.6), PI / 2); });
  } else if (th === 8) {
    /* 8. Đường ven biển miền Trung: bãi cát vàng mịn, bọt sóng trắng, biển xanh ngọc & rặng dừa lùi xa biển báo */
    if (!clearBands.length) {
      box(g, 180, 0.06, 9.0, 0xdcc798, 0, 0.03, -(zFar + 4.8), plasterMat(0xdcc798));
      box(g, 180, 0.068, 0.75, 0xeef4f8, 0, 0.04, -(zFar + 9.0), plasterMat(0xeef4f8));
    }
    addWaterStrip(-(zFar + 24.5), 31, 0x1289b8);
    xs(-46, 46, 15.0).forEach((x, i) => { if (!inClear(x, 3.0)) palm(g, x, -(zFar + 4.6 + (i % 2) * 1.4), 0.98 + (i % 2) * 0.14); });
  } else {
    /* 9. Đường cao nguyên đất đỏ bazan: vai đất đỏ, đồi thông lùi xa mặt đường, cột tiêu km */
    if (!clearBands.length) box(g, 180, 0.05, 4.4, 0x9c5134, 0, 0.025, -(zFar + 1.2), plasterMat(0x9c5134));
    [[-32, 16, 9.0, 0x42703a], [6, 19, 11.0, 0x366233], [40, 16, 8.5, 0x42703a]].forEach(([x, r, h, c]) => {
      if (!inClear(x, r * 0.6)) mountainRidge(g, x, -(zFar + r * 1.28 + 7.0), r, h, c);
    });
    xs(-44, 44, 12.5).forEach((x, i) => {
      if (inClear(x, 2.8)) return;
      (i % 2 ? pine : tree)(g, x, -(zFar + 5.2 + (i % 3) * 1.8), 0.96);
    });
    xs(-36, 36, 24).forEach(x => { if (!inClear(x, 1.5)) kmPost(g, x, -(zFar - 1.2)); });
  }
  return th;
}

/* Bối cảnh cho nút giao sa hình (4 góc giao lộ thoáng tầm nhìn, không đặt dừa hay cây chắn góc camera/biển báo) */
export function junctionDecor(g, hw, qn, arms = ['SW', 'NW', 'NE', 'SE'], dualRight = false) {
  const th = themeOf(qn);
  const d = hw + 10.0;
  const corners = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
  corners.forEach(([sx, sz], idx) => {
    if (dualRight && sx === 1 && sz === -1) return;
    /* Góc gần camera phía trước (SE & SW gần): giữ thông thoáng tuyệt đối, chỉ đặt đèn đường mảnh để không che xe & biển báo */
    if (sx === 1 && sz === 1) {
      lamp(g, sx * (hw + 2.8), sz * (hw + 2.8), PI);
      return;
    }
    const cx = sx * d, cz = sz * d;
    if (th === 0 || th === 4) {
      const cols = [0xeadfce, 0xdce4ee, 0xecd7c7, 0x627791];
      if (th === 4) building(g, cx, cz, 8.6, 11.5 + (idx % 2) * 4.0, 8.0, cols[idx % cols.length]);
      else shophouse(g, cx, cz, 2 + (idx % 2), 5.8, cols[idx % cols.length], sz < 0 ? 0 : PI);
      if (sz < 0) tree(g, sx * (hw + 5.2), sz * (hw + 14.5), 0.85);
    } else if (th === 1 || th === 8) {
      /* Tuyệt đối không cắm cây dừa chắn ngã tư — chỉ đặt nhà vườn thấp & bụi cây gọn lùi sâu góc xa */
      if (idx === 0) villageHouse(g, cx - 2.0, cz - 2.0, 0);
      else if (sz < 0) tree(g, sx * (hw + 9.2), sz * (hw + 9.2), 0.88);
    } else if (th === 2 || th === 9) {
      if (sz < 0) {
        pine(g, sx * (hw + 8.6), sz * (hw + 8.6), 0.98);
        pine(g, sx * (hw + 13.0), sz * (hw + 10.4), 0.86);
      }
      if (idx === 0) mountainRidge(g, cx - 18, cz - 18, 12, 9.5, 0x35623d);
    } else if (th === 3 || th === 6) {
      if (idx < 2) villageHouse(g, cx, cz, sz < 0 ? 0 : PI);
      else bamboo(g, cx + sx * 2.2, cz + sz * 2.2);
      if (sz < 0) tree(g, sx * (hw + 6.4), sz * (hw + 14.0), 0.88);
    } else {
      if (idx === 0) building(g, cx, cz, 9.0, 10.2, 7.6, 0x6c8098);
      else if (sz < 0) tree(g, sx * (hw + 9.0), sz * (hw + 9.0), 0.92);
      if (sz < 0) tree(g, sx * (hw + 14.2), sz * (hw + 7.2), 0.82);
    }
    lamp(g, sx * (hw + 2.8), sz * (hw + 2.8), sx > 0 ? PI : 0);
  });
}
