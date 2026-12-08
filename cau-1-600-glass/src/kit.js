import * as THREE from 'three';
import {
  sharedGeo, carPaint, autoGlass, chromeMat, alloyMat, rubberMat, darkTrimMat,
  matteMetal, fabricMat, skinMat, lampGlowMat, addContactShadow, addLicensePlate,
  asphaltMat, grassMat, sidewalkMat, corrugatedMat, plasterMat, officeFacadeMat,
  barkMat, foliageMat, buildExtrudedProfile
} from './pbr.js';

export { THREE };
export const PI = Math.PI;
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const ss = t => { t = clamp(t); return t * t * (3 - 2 * t); };
export const seg = (t, a, b) => clamp((t - a) / (b - a));

export const M = (c, r = 0.72, m = 0.05, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...o });
export const bas = (c, o = {}) => new THREE.MeshBasicMaterial({ color: c, ...o });
export const glass = (c = 0x1a2c42, op = 0.82) => autoGlass(c, op);

export function box(g, w, h, d, c, x = 0, y = 0, z = 0, mat) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat || M(c));
  m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m;
}
export function rbox(g, w, h, d, c, x = 0, y = 0, z = 0, rad = 0.12, mat) {
  const s = new THREE.Shape(), hw = w / 2 - rad, hh = h / 2 - rad;
  s.moveTo(-hw, -h / 2); s.lineTo(hw, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -hh);
  s.lineTo(w / 2, hh); s.quadraticCurveTo(w / 2, h / 2, hw, h / 2);
  s.lineTo(-hw, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, hh);
  s.lineTo(-w / 2, -hh); s.quadraticCurveTo(-w / 2, -h / 2, -hw, -h / 2);
  const geo = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.02, d - rad * 2), bevelEnabled: true, bevelThickness: rad, bevelSize: rad, bevelSegments: 2 });
  geo.center();
  const m = new THREE.Mesh(geo, mat || M(c));
  m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m;
}
export function cyl(g, r1, r2, h, c, x = 0, y = 0, z = 0, rx = 0, rz = 0, mat, segs = 18) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, segs), mat || M(c));
  m.position.set(x, y, z); m.rotation.set(rx, 0, rz); m.castShadow = m.receiveShadow = true; g.add(m); return m;
}
export function sph(g, r, c, x = 0, y = 0, z = 0, mat) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), mat || M(c));
  m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m;
}
export function coneM(g, r, h, c, x = 0, y = 0, z = 0, mat) {
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 14), mat || M(c));
  m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m;
}

/* ================= TEXTURES & ROADS (PBR) ================= */
export function tex(w, h, fn, rep) {
  if (typeof document === 'undefined') {
    const t = new THREE.DataTexture(new Uint8Array([180, 180, 180, 255]), 1, 1);
    t.needsUpdate = true;
    return t;
  }
  const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
  t.anisotropy = 4; return t;
}
export const asphaltTex = (rx = 8, ry = 1) => asphaltMat(rx * 7, ry * 7).map;
export const grassTex = (rx = 22, ry = 22) => grassMat(0xffffff, Math.max(rx, ry)).map;

export function ground(g, col = 0xffffff) {
  /* If caller passes custom ground tint (e.g. 0x777d84 concrete), apply gently over rich grass or concrete */
  const isCustomTint = col !== 0x5c8a47 && col !== 0xffffff;
  const mat = isCustomTint ? grassMat(col, 24) : grassMat(0xffffff, 24);
  const m = new THREE.Mesh(sharedGeo('groundPlane340', () => new THREE.PlaneGeometry(340, 340)), mat);
  m.rotation.x = -PI / 2; m.receiveShadow = true; g.add(m); return m;
}
export function asphalt(g, x, z, w, l) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.04, l), asphaltMat(w, l));
  m.position.set(x, 0.01, z); m.receiveShadow = true; g.add(m); return m;
}
export function mark(g, x, z, w, l, col = 0xffffff, y = 0.042) {
  const mat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.72, metalness: 0.02 });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l), mat);
  m.rotation.x = -PI / 2; m.position.set(x, y, z); m.receiveShadow = true; g.add(m); return m;
}
export function dashX(g, z, x0, x1, col = 0xffffff, step = 4.6, len = 2.4, w = 0.16) { for (let x = x0; x < x1; x += step) mark(g, x + len / 2, z, len, w, col); }
export function dashZ(g, x, z0, z1, col = 0xffffff, step = 4.6, len = 2.4, w = 0.16) { for (let z = z0; z < z1; z += step) mark(g, x, z + len / 2, w, len, col); }
export function solidX(g, z, x0, x1, col = 0xf2d03a, w = 0.15) { mark(g, (x0 + x1) / 2, z, x1 - x0, w, col); }
export function solidZ(g, x, z0, z1, col = 0xf2d03a, w = 0.15) { mark(g, x, (z0 + z1) / 2, w, z1 - z0, col); }
export function roadX(g, o = {}) {
  const z0 = o.z0 ?? -7.2, z1 = o.z1 ?? 7.2, len = o.len ?? 120;
  ground(g, o.ground ?? 0x5c8a47);
  asphalt(g, 0, (z0 + z1) / 2, len, z1 - z0);
  if (o.sidewalk !== false) {
    curb(g, 0, z0 - 1.1, len, 2.2);
    curb(g, 0, z1 + 1.1, len, 2.2);
  }
}
export function curb(g, x, z, w, l) {
  /* Textured tiled Vietnamese sidewalk slab + concrete kerbstone lip */
  const sw = new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, l), sidewalkMat(w, l));
  sw.position.set(x, 0.07, z); sw.receiveShadow = true; sw.castShadow = true; g.add(sw);
  /* Subtle lighter beveled concrete curb edge facing the road */
  const edgeMat = plasterMat(0xdcdad2);
  if (w >= l) {
    const edgeZ = z >= 0 ? z - l / 2 + 0.09 : z + l / 2 - 0.09;
    const edge = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, 0.18), edgeMat);
    edge.position.set(x, 0.08, edgeZ); edge.receiveShadow = true; g.add(edge);
  } else {
    const edgeX = x >= 0 ? x - w / 2 + 0.09 : x + w / 2 - 0.09;
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, l), edgeMat);
    edge.position.set(edgeX, 0.08, z); edge.receiveShadow = true; g.add(edge);
  }
  return sw;
}
export function zebra(g, x, z0, z1, w = 3.2) { for (let z = z0 + 0.6; z < z1 - 0.4; z += 1.05) mark(g, x, z, w, 0.56, 0xf8fafc, 0.044); }
export function median(g, x0, x1, z = 0, w = 0.9) {
  const L = x1 - x0, cx = (x0 + x1) / 2;
  /* Beveled concrete median curb + lush trimmed hedge strip */
  rbox(g, L, 0.28, w, 0xd1d5db, cx, 0.14, z, 0.04, plasterMat(0xd1d5db));
  /* Alternating yellow/black hazard curb blocks near ends */
  for (let i = 0; i < 4; i++) {
    const bx = x0 + 0.7 + i * 1.1;
    if (bx < x1 - 0.7) box(g, 0.55, 0.29, w + 0.02, i % 2 ? 0x1e293b : 0xfacc15, bx, 0.145, z);
  }
  if (w >= 0.7) {
    rbox(g, Math.max(0.4, L - 1.2), 0.34, Math.max(0.24, w - 0.34), 0x3b8a3e, cx, 0.36, z, 0.08, foliageMat(0x3a8b3d));
  }
}
export function barrierRail(g, x0, x1, z) {
  const L = x1 - x0;
  /* Galvanized steel W-beam highway guardrail with I-beam posts & reflectors */
  const steel = matteMetal(0xc6cdd6);
  const postMat = matteMetal(0x7c8694);
  const b1 = new THREE.Mesh(new THREE.BoxGeometry(L, 0.14, 0.08), steel); b1.position.set((x0 + x1) / 2, 0.78, z); b1.castShadow = true; g.add(b1);
  const b2 = new THREE.Mesh(new THREE.BoxGeometry(L, 0.12, 0.08), steel); b2.position.set((x0 + x1) / 2, 0.61, z); b2.castShadow = true; g.add(b2);
  for (let x = x0 + 0.8; x <= x1 - 0.6; x += 2.6) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.94, 0.1), postMat);
    p.position.set(x, 0.47, z + (z >= 0 ? 0.06 : -0.06)); p.castShadow = true; g.add(p);
    /* Retroreflective safety tab */
    const ref = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.03), lampGlowMat(z >= 0 ? 0xfef08a : 0xff4d4d, 0.7));
    ref.position.set(x, 0.96, z); g.add(ref);
  }
}
export function cone(g, x, z) {
  const c = new THREE.Group(); c.position.set(x, 0, z);
  /* Heavy black rubber octagonal base */
  box(c, 0.46, 0.06, 0.46, 0x1b1e23, 0, 0.03, 0, rubberMat());
  /* Glossy high-vis orange tapered cone + twin white reflective collars */
  const orMat = carPaint(0xf96316, { roughness: 0.34, metalness: 0.04, clearcoat: 0.55 });
  const refMat = lampGlowMat(0xf8fafc, 0.35);
  cyl(c, 0.055, 0.19, 0.68, 0xf96316, 0, 0.38, 0, 0, 0, orMat, 14);
  cyl(c, 0.105, 0.132, 0.11, 0xffffff, 0, 0.46, 0, 0, 0, refMat, 14);
  cyl(c, 0.142, 0.165, 0.09, 0xffffff, 0, 0.28, 0, 0, 0, refMat, 14);
  g.add(c); return c;
}

/* ================= SCULPTED ALLOY WHEEL ================= */
export function wheel(g, x, y, z, r = 0.34, w = 0.22) {
  const wg = new THREE.Group(); wg.position.set(x, y, z);
  const rk = `${r.toFixed(2)}:${w.toFixed(2)}`;
  /* Outer rubber tire with subtle beveled shoulders */
  const tireGeo = sharedGeo('tire:' + rk, () => {
    const geo = new THREE.CylinderGeometry(r, r, w, 22);
    geo.rotateZ(PI / 2);
    return geo;
  });
  const tire = new THREE.Mesh(tireGeo, rubberMat());
  tire.castShadow = true; tire.receiveShadow = true;
  wg.add(tire);

  /* Sidewall lip rings */
  const lipGeo = sharedGeo('tlip:' + rk, () => {
    const geo = new THREE.TorusGeometry(r * 0.78, Math.min(r * 0.18, w * 0.28), 8, 22);
    geo.rotateY(PI / 2);
    return geo;
  });
  const sSign = x >= 0 ? 1 : -1;
  const lip = new THREE.Mesh(lipGeo, rubberMat());
  lip.position.x = sSign * (w * 0.36);
  wg.add(lip);

  /* Recessed dark brake cavity + metallic brake rotor */
  const cavGeo = sharedGeo('cav:' + rk, () => {
    const geo = new THREE.CylinderGeometry(r * 0.62, r * 0.62, w + 0.012, 18);
    geo.rotateZ(PI / 2);
    return geo;
  });
  wg.add(new THREE.Mesh(cavGeo, darkTrimMat()));

  /* Outer metallic alloy rim barrel */
  const rimGeo = sharedGeo('rim:' + rk, () => {
    const geo = new THREE.TorusGeometry(r * 0.60, r * 0.065, 8, 20);
    geo.rotateY(PI / 2);
    return geo;
  });
  const rim = new THREE.Mesh(rimGeo, alloyMat());
  rim.position.x = sSign * (w * 0.46);
  wg.add(rim);

  /* 5-spoke sculpted alloy star */
  const spokeGeo = sharedGeo('spk:' + rk, () => new THREE.BoxGeometry(w * 0.14, r * 1.12, r * 0.13));
  for (let i = 0; i < 5; i++) {
    const sp = new THREE.Mesh(spokeGeo, alloyMat());
    sp.position.x = sSign * (w * 0.44);
    sp.rotation.x = (i * PI) / 5;
    wg.add(sp);
  }

  /* Center hubcap */
  const hubGeo = sharedGeo('hub:' + rk, () => {
    const geo = new THREE.CylinderGeometry(r * 0.18, r * 0.18, w + 0.032, 12);
    geo.rotateZ(PI / 2);
    return geo;
  });
  wg.add(new THREE.Mesh(hubGeo, chromeMat()));

  g.add(wg); return wg;
}

/* ================= PHOTOREALISTIC SEDAN / CAR ================= */
export function car(col = 0x3b82f6, o = {}) {
  const g = new THREE.Group(), L = o.len || 4.2, sL = L / 4.2;
  const paint = carPaint(col);
  const paintCut = o.cutaway ? carPaint(col, { transparent: true, opacity: 0.34 }) : paint;
  const trim = darkTrimMat();
  const chrome = chromeMat();
  const gls = autoGlass(0x16263b, o.cutaway ? 0.18 : 0.84);

  /* Soft contact shadow grounding the car onto the asphalt */
  addContactShadow(g, 2.32, L + 0.65, 0, 0, 0.88);

  /* Dark aerodynamic underbody & side rocker skirts */
  const under = new THREE.Mesh(sharedGeo('carUnder', () => new THREE.BoxGeometry(1.76, 0.18, 3.88)), trim);
  under.scale.set(1, 1, sL); under.position.set(0, 0.30, 0); under.castShadow = true; g.add(under);

  /* Sculpted lower sedan chassis body (side profile extruded along X, then rotated to face +Z) */
  const lowerGeo = sharedGeo('carLowerProfile', () => {
    /* Coordinates in 2D shape: X = longitudinal (-2.06 rear .. +2.06 front), Y = vertical (0.28 .. 1.02) */
    const pts = [
      [-2.04, 0.32], [2.02, 0.30], [2.08, 0.46], [2.05, 0.72],
      [1.82, 0.86], [1.02, 0.94], [-1.32, 0.96], [-1.96, 0.92],
      [-2.06, 0.76], [-2.08, 0.48]
    ];
    const geo = buildExtrudedProfile(pts, 1.82, 0.08);
    /* After rotateY(-PI/2): original +X -> +Z (front), original +Y -> +Y, original Z -> X */
    geo.rotateY(-PI / 2);
    return geo;
  });
  const lower = new THREE.Mesh(lowerGeo, paint);
  lower.scale.set(1, 1, sL);
  lower.position.set(0, 0.63, 0);
  lower.castShadow = true; lower.receiveShadow = true;
  g.add(lower);

  /* Subtle sculpted side fender flares / wheel-well arches */
  [-0.90, 0.90].forEach(x => {
    [1.30 * sL, -1.30 * sL].forEach(z => {
      const arch = new THREE.Mesh(sharedGeo('carArch', () => {
        const tg = new THREE.TorusGeometry(0.39, 0.045, 6, 14, PI);
        tg.rotateY(PI / 2);
        return tg;
      }), trim);
      arch.position.set(x, 0.35, z);
      g.add(arch);
    });
  });

  /* Sculpted aerodynamic cabin greenhouse (sloped windshield + curved roof + sloped rear glass) */
  if (!o.cutaway) {
    const cabGeo = sharedGeo('carCabinProfile', () => {
      const pts = [
        [-1.34, 0.0], [0.96, 0.0], [0.40, 0.54], [-0.88, 0.54]
      ];
      const geo = buildExtrudedProfile(pts, 1.54, 0.06);
      geo.rotateY(-PI / 2);
      return geo;
    });
    const cab = new THREE.Mesh(cabGeo, paint);
    cab.scale.set(1, 1, sL);
    cab.position.set(0, 1.22, -0.16 * sL);
    cab.castShadow = true; cab.receiveShadow = true;
    g.add(cab);

    /* Dark-tinted reflective wraparound glass inset (windshield + rear window + side windows) */
    const glassGeo = sharedGeo('carGlassProfile', () => {
      const pts = [
        [-1.26, 0.04], [0.90, 0.04], [0.38, 0.49], [-0.84, 0.49]
      ];
      const geo = buildExtrudedProfile(pts, 1.58, 0.03);
      geo.rotateY(-PI / 2);
      return geo;
    });
    const gMesh = new THREE.Mesh(glassGeo, gls);
    gMesh.scale.set(1, 1, sL);
    gMesh.position.set(0, 1.21, -0.16 * sL);
    g.add(gMesh);

    /* Roof cap painted cleanly on top so glass doesn't cover roof */
    const roof = new THREE.Mesh(sharedGeo('carRoof', () => new THREE.BoxGeometry(1.44, 0.06, 1.28)), paint);
    roof.scale.set(1, 1, sL); roof.position.set(0, 1.49, -0.22 * sL); roof.castShadow = true; g.add(roof);

    /* Glossy B-pillars separating front and rear side glass + chrome window sill trim */
    [-0.79, 0.79].forEach(x => {
      const bp = new THREE.Mesh(sharedGeo('carBPillar', () => new THREE.BoxGeometry(0.03, 0.44, 0.09)), trim);
      bp.position.set(x, 1.22, -0.20 * sL); g.add(bp);
      const sill = new THREE.Mesh(sharedGeo('carSill', () => new THREE.BoxGeometry(0.035, 0.025, 2.02)), chrome);
      sill.scale.set(1, 1, sL); sill.position.set(x, 0.99, -0.16 * sL); g.add(sill);
    });

    /* Subtle dark interior silhouette visible through glass (front seats + dashboard) */
    const dash = new THREE.Mesh(sharedGeo('carDash', () => new THREE.BoxGeometry(1.36, 0.24, 0.36)), trim);
    dash.position.set(0, 1.02, 0.46 * sL); g.add(dash);
    [-0.36, 0.36].forEach(x => {
      const seat = new THREE.Mesh(sharedGeo('carSeat', () => new THREE.BoxGeometry(0.42, 0.46, 0.16)), trim);
      seat.position.set(x, 1.12, -0.18 * sL); seat.rotation.x = -0.16; g.add(seat);
    });

    /* Shark-fin roof antenna */
    const fin = new THREE.Mesh(sharedGeo('carFin', () => new THREE.ConeGeometry(0.04, 0.14, 4)), paint);
    fin.position.set(0, 1.56, -0.76 * sL); fin.rotation.x = -0.35; g.add(fin);
  } else {
    /* Cutaway mode (for Q26, Q52, Q106 showing driver & passenger clearly) */
    const cab = rbox(g, 1.54, 0.56, 2.15 * sL, col, 0, 1.24, -0.16 * sL, 0.08, paintCut);
    cab.castShadow = false;
    /* Interior floor & dashboard */
    box(g, 1.46, 0.14, 0.36, 0x262a33, 0, 0.92, 0.62 * sL, trim);
    const sw = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 8, 16), trim);
    sw.position.set(0.42, 1.05, 0.48 * sL); sw.rotation.x = 0.45; g.add(sw);
  }

  /* Front radiator grille with chrome surround & horizontal slats + brand emblem */
  const zF = L / 2;
  const grille = new THREE.Mesh(sharedGeo('carGrille', () => new THREE.BoxGeometry(0.92, 0.24, 0.08)), trim);
  grille.position.set(0, 0.62, zF - 0.01); g.add(grille);
  for (let i = -1; i <= 1; i++) {
    const slat = new THREE.Mesh(sharedGeo('carSlat', () => new THREE.BoxGeometry(0.86, 0.024, 0.095)), chrome);
    slat.position.set(0, 0.62 + i * 0.068, zF); g.add(slat);
  }
  const badge = new THREE.Mesh(sharedGeo('carBadge', () => new THREE.CylinderGeometry(0.055, 0.055, 0.04, 14)), chrome);
  badge.rotation.x = PI / 2; badge.position.set(0, 0.64, zF + 0.03); g.add(badge);

  /* Lower front air intake + rear diffuser & twin chrome exhaust tips */
  const intake = new THREE.Mesh(sharedGeo('carIntake', () => new THREE.BoxGeometry(1.34, 0.13, 0.07)), trim);
  intake.position.set(0, 0.38, zF + 0.01); g.add(intake);
  const diff = new THREE.Mesh(sharedGeo('carDiff', () => new THREE.BoxGeometry(1.48, 0.16, 0.08)), trim);
  diff.position.set(0, 0.36, -zF - 0.01); g.add(diff);
  [-0.52, 0.52].forEach(x => {
    const ex = new THREE.Mesh(sharedGeo('carExh', () => new THREE.CylinderGeometry(0.048, 0.048, 0.14, 10)), chrome);
    ex.rotation.x = PI / 2; ex.position.set(x, 0.33, -zF - 0.04); g.add(ex);
  });

  /* Sculpted LED headlights + DRL strips + front fog lamps */
  const headMat = lampGlowMat(0xfffbe0, 1.35);
  const heads = [-0.64, 0.64].map(x => {
    const housing = new THREE.Mesh(sharedGeo('carHLHouse', () => new THREE.BoxGeometry(0.38, 0.15, 0.10)), trim);
    housing.position.set(x, 0.68, zF - 0.03); g.add(housing);
    const lens = new THREE.Mesh(sharedGeo('carHLLens', () => new THREE.BoxGeometry(0.34, 0.11, 0.08)), headMat);
    lens.position.set(x, 0.68, zF + 0.01); g.add(lens);
    const fog = new THREE.Mesh(sharedGeo('carFog', () => new THREE.CylinderGeometry(0.05, 0.05, 0.05, 10)), headMat);
    fog.rotation.x = PI / 2; fog.position.set(x * 1.06, 0.42, zF + 0.02); g.add(fog);
    return lens;
  });

  /* Wrap-around LED taillights + bright brake light cluster */
  const tailMat = lampGlowMat(0xdc2626, 0.75);
  const brakeMat = lampGlowMat(0xff2020, 2.2);
  [-0.66, 0.66].forEach(x => {
    const tl = new THREE.Mesh(sharedGeo('carTL', () => new THREE.BoxGeometry(0.42, 0.14, 0.09)), tailMat);
    tl.position.set(x, 0.76, -zF + 0.01); g.add(tl);
  });
  const brake = [-0.66, 0.66].map(x => {
    const brk = new THREE.Mesh(sharedGeo('carBrk', () => new THREE.BoxGeometry(0.44, 0.16, 0.10)), brakeMat);
    brk.position.set(x, 0.76, -zF - 0.01); brk.visible = false; g.add(brk); return brk;
  });

  /* Amber turn indicators (front & rear arrays bl / br for Q265, Q267, Q299 & blink()) */
  const indMat = lampGlowMat(0xffae00, 1.8);
  const blF = new THREE.Mesh(sharedGeo('carInd', () => new THREE.BoxGeometry(0.14, 0.12, 0.10)), indMat);
  blF.position.set(0.84, 0.66, zF - 0.06); blF.visible = false; g.add(blF);
  const blR = new THREE.Mesh(sharedGeo('carInd', () => new THREE.BoxGeometry(0.14, 0.12, 0.10)), indMat);
  blR.position.set(0.84, 0.76, -zF + 0.02); blR.visible = false; g.add(blR);
  const brF = new THREE.Mesh(sharedGeo('carInd', () => new THREE.BoxGeometry(0.14, 0.12, 0.10)), indMat);
  brF.position.set(-0.84, 0.66, zF - 0.06); brF.visible = false; g.add(brF);
  const brR = new THREE.Mesh(sharedGeo('carInd', () => new THREE.BoxGeometry(0.14, 0.12, 0.10)), indMat);
  brR.position.set(-0.84, 0.76, -zF + 0.02); brR.visible = false; g.add(brR);
  const bl = [blF, blR], br = [brF, brR];

  /* Sculpted side wing mirrors & chrome door handles */
  [-0.96, 0.96].forEach(x => {
    const arm = new THREE.Mesh(sharedGeo('carMirArm', () => new THREE.BoxGeometry(0.14, 0.04, 0.06)), trim);
    arm.position.set(x * 0.92, 0.98, 0.44 * sL); g.add(arm);
    const cap = new THREE.Mesh(sharedGeo('carMirCap', () => new THREE.BoxGeometry(0.16, 0.10, 0.11)), paint);
    cap.position.set(x, 1.00, 0.42 * sL); g.add(cap);
    /* Door handles */
    [0.08 * sL, -0.68 * sL].forEach(z => {
      const hdl = new THREE.Mesh(sharedGeo('carHdl', () => new THREE.BoxGeometry(0.03, 0.035, 0.16)), chrome);
      hdl.position.set(x >= 0 ? 0.92 : -0.92, 0.85, z); g.add(hdl);
    });
  });

  /* Vietnamese front & rear license plates */
  addLicensePlate(g, '30A-688.88', 0, 0.47, zF + 0.045, 0, 0.48, 0.13);
  addLicensePlate(g, '30A-688.88', 0, 0.56, -zF - 0.045, PI, 0.48, 0.13);

  /* 4 detailed 5-spoke alloy wheels (front pair returned as array fw for Q15 steering animations) */
  const fw = [
    wheel(g, -0.90, 0.34, 1.30 * sL, 0.34, 0.23),
    wheel(g, 0.90, 0.34, 1.30 * sL, 0.34, 0.23)
  ];
  wheel(g, -0.90, 0.34, -1.30 * sL, 0.34, 0.23);
  wheel(g, 0.90, 0.34, -1.30 * sL, 0.34, 0.23);

  g.userData = { fw, bl, br, brake, heads };
  return g;
}

/* ================= PHOTOREALISTIC TRUCKS & SEMI-TRAILER ================= */
export function truck(kind = 'box', col = 0xd9622b) {
  const g = new THREE.Group();
  const cabCol = kind === 'mil' ? 0x4b5d34 : col;
  const paint = kind === 'mil' ? carPaint(cabCol, { roughness: 0.58, metalness: 0.12, clearcoat: 0.2 }) : carPaint(cabCol);
  const trim = darkTrimMat();
  const chrome = chromeMat();
  const steel = matteMetal(0x3a404a);
  const gls = autoGlass(0x142234, 0.84);

  /* Ground contact shadow */
  if (kind === 'semi') {
    addContactShadow(g, 2.85, 5.2, 0, 1.5, 0.86);
    addContactShadow(g, 2.95, 8.2, 0, -4.8, 0.86);
  } else {
    addContactShadow(g, 2.85, 7.6, 0, 0.25, 0.88);
  }

  /* Heavy steel ladder chassis rails */
  const chLen = kind === 'semi' ? 4.4 : 6.5;
  const chZ = kind === 'semi' ? 1.45 : 0.15;
  box(g, 2.02, 0.26, chLen, 0x262a32, 0, 0.72, chZ, steel);

  /* Sculpted forward-control aerodynamic cab (z = +1.70..+3.68, matches frontLen = 3.72) */
  const cabGeo = sharedGeo('truckCabProfile', () => {
    const pts = [
      [-0.95, 0.0], [0.95, 0.0], [0.98, 0.95], [0.76, 1.72], [0.55, 1.84], [-0.95, 1.84]
    ];
    const geo = buildExtrudedProfile(pts, 2.24, 0.08);
    geo.rotateY(-PI / 2);
    return geo;
  });
  const cab = new THREE.Mesh(cabGeo, paint);
  cab.position.set(0, 1.74, 2.66);
  cab.castShadow = true; cab.receiveShadow = true;
  g.add(cab);

  /* Sun visor brow over windshield */
  box(g, 2.18, 0.12, 0.22, 0x1e2228, 0, 2.58, 3.55, trim);

  /* Panoramic front windshield + twin wiper blades + side cab windows */
  const ws = new THREE.Mesh(sharedGeo('truckWS', () => new THREE.BoxGeometry(2.02, 0.74, 0.08)), gls);
  ws.position.set(0, 2.14, 3.52); ws.rotation.x = -0.18; g.add(ws);
  [-0.45, 0.45].forEach(x => {
    const wp = new THREE.Mesh(sharedGeo('truckWiper', () => new THREE.BoxGeometry(0.42, 0.028, 0.04)), trim);
    wp.position.set(x, 1.82, 3.60); wp.rotation.z = 0.24; g.add(wp);
  });
  [-1.13, 1.13].forEach(x => {
    const sw = new THREE.Mesh(sharedGeo('truckSW', () => new THREE.BoxGeometry(0.04, 0.66, 1.05)), gls);
    sw.position.set(x, 2.14, 2.86); g.add(sw);
    /* Dual-arm truck wing mirrors */
    const s = x > 0 ? 1 : -1;
    box(g, 0.24, 0.03, 0.03, 0x222, x + s * 0.12, 2.38, 3.42, trim);
    box(g, 0.24, 0.03, 0.03, 0x222, x + s * 0.12, 1.98, 3.42, trim);
    box(g, 0.07, 0.42, 0.16, 0x1e2228, x + s * 0.24, 2.18, 3.42, trim);
    /* Side boarding step recess & door handle */
    box(g, 0.06, 0.22, 0.42, 0x1b1e23, x, 0.94, 2.82, trim);
    box(g, 0.04, 0.05, 0.18, 0xd1d5db, x + s * 0.01, 1.56, 2.28, chrome);
  });

  /* Front multi-slat radiator grille, heavy bumper, LED headlights & plate */
  box(g, 1.62, 0.56, 0.08, 0x1b1e24, 0, 1.38, 3.62, trim);
  for (let i = -2; i <= 2; i++) {
    box(g, 1.52, 0.035, 0.09, 0xd8dee6, 0, 1.38 + i * 0.10, 3.64, chrome);
  }
  rbox(g, 2.32, 0.36, 0.24, 0x272c35, 0, 0.88, 3.62, 0.05, trim);
  const hlMat = lampGlowMat(0xfff7cc, 1.45);
  [-0.86, 0.86].forEach(x => {
    box(g, 0.34, 0.16, 0.08, 0xfff6c2, x, 0.90, 3.74, hlMat);
    box(g, 0.12, 0.16, 0.08, 0xf59e0b, x > 0 ? 1.07 : -1.07, 0.90, 3.73, lampGlowMat(0xff9f0a, 1.1));
  });
  addLicensePlate(g, kind === 'mil' ? 'KP-68-88' : '29C-568.88', 0, 0.86, 3.75, 0, 0.54, 0.14, kind === 'mil' ? '#c81e1e' : '#f8fafc', kind === 'mil' ? '#ffffff' : '#0f172a');

  /* Side diesel fuel tank & battery box mounted on chassis */
  cyl(g, 0.22, 0.22, 1.1, 0x94a3b8, -1.02, 0.68, 0.85, PI / 2, 0, matteMetal(0x8a95a5), 14);
  box(g, 0.38, 0.36, 0.58, 0x262a32, 1.02, 0.68, 0.95, trim);

  /* Turn indicators (arrays) */
  const indMat = lampGlowMat(0xffaa00, 1.8);
  const blF = box(g, 0.16, 0.16, 0.12, 0xffaa00, 1.14, 1.08, 3.64, indMat); blF.visible = false;
  const brF = box(g, 0.16, 0.16, 0.12, 0xffaa00, -1.14, 1.08, 3.64, indMat); brF.visible = false;
  const bl = [blF], br = [brF];

  /* Cargo body variants */
  if (kind === 'box') {
    /* Direct child cargo mesh at y=2.16 preserves Q3 oversized height animation */
    const cargo = new THREE.Mesh(new THREE.BoxGeometry(2.44, 2.34, 5.15), corrugatedMat(0xf1f4f8, 5, 1));
    cargo.position.set(0, 2.16, -0.62); cargo.castShadow = true; cargo.receiveShadow = true; g.add(cargo);
    /* Aluminum structural frame edges & corner caps */
    [-1.23, 1.23].forEach(x => {
      box(g, 0.06, 0.08, 5.20, 0xcbd5e1, x, 3.33, -0.62, alloyMat());
      box(g, 0.06, 0.10, 5.20, 0xcbd5e1, x, 1.00, -0.62, alloyMat());
    });
    /* Rear double doors seam + stainless locking bars + rear bumper & taillights */
    box(g, 0.04, 2.26, 0.04, 0x475569, 0, 2.16, -3.21, trim);
    [-0.45, 0.45].forEach(x => cyl(g, 0.022, 0.022, 2.22, 0xd8dee6, x, 2.16, -3.22, 0, 0, chrome, 8));
    box(g, 2.36, 0.16, 0.14, 0x334155, 0, 0.68, -3.24, steel);
    [-0.92, 0.92].forEach(x => box(g, 0.36, 0.14, 0.06, 0xdc2626, x, 0.86, -3.22, lampGlowMat(0xdc2626, 0.9)));
    addLicensePlate(g, '29C-568.88', 0, 0.86, -3.23, PI, 0.52, 0.14);
  } else if (kind === 'mil') {
    /* Military steel bed + curved olive canvas canopy with ribs & red-star emblem */
    const bed = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.92, 4.88), corrugatedMat(0x4a5d34, 4, 1));
    bed.position.set(0, 1.38, -0.58); bed.castShadow = true; bed.receiveShadow = true; g.add(bed);
    const tarpMat = fabricMat(0x3f4e2c);
    rbox(g, 2.38, 1.48, 4.78, 0x3f4e2c, 0, 2.52, -0.58, 0.34, tarpMat);
    for (let z = -2.6; z <= 1.5; z += 1.0) {
      box(g, 2.43, 0.06, 0.08, 0x2e3a20, 0, 2.92, z, tarpMat);
    }
    /* Iconic yellow star in red circle on cab doors */
    [-1.14, 1.14].forEach(x => {
      cyl(g, 0.22, 0.22, 0.03, 0xdc2626, x, 1.42, 2.86, 0, PI / 2, M(0xdc2626, 0.5), 14);
      cyl(g, 0.11, 0.11, 0.04, 0xfacc15, x, 1.42, 2.86, 0, PI / 2, lampGlowMat(0xfacc15, 0.4), 5);
    });
    [-0.92, 0.92].forEach(x => box(g, 0.30, 0.14, 0.06, 0xdc2626, x, 0.88, -3.05, lampGlowMat(0xdc2626, 0.85)));
  } else if (kind === 'flat') {
    /* Flatbed deck with timber planks, drop-side gates & lashed wooden cargo crates */
    box(g, 2.46, 0.22, 5.05, 0x5c432c, 0, 1.00, -0.60, plasterMat(0x6b4f34));
    box(g, 2.48, 0.44, 0.10, 0x475569, 0, 1.30, 1.88, steel);
    [-1.22, 1.22].forEach(x => box(g, 0.08, 0.42, 5.0, 0x475569, x, 1.28, -0.60, steel));
    /* Wooden cargo crates secured with orange straps */
    box(g, 1.9, 0.96, 1.9, 0xb8864c, 0, 1.58, 0.55, plasterMat(0xc49254));
    box(g, 1.85, 0.82, 1.8, 0x9e6f3a, 0, 1.52, -1.65, plasterMat(0xa87842));
    [0.55, -1.65].forEach(z => box(g, 2.0, 0.98, 0.09, 0xf97316, 0, 1.56, z, fabricMat(0xf97316)));
  } else if (kind === 'tank') {
    /* Brushed stainless cylindrical tanker with domed endcaps, top hatches & rear ladder */
    const tankMat = matteMetal(0xdbe2ea);
    tankMat.metalness = 0.78; tankMat.roughness = 0.22;
    cyl(g, 1.06, 1.06, 4.75, 0xdbe2ea, 0, 2.02, -0.62, PI / 2, 0, tankMat, 22);
    sph(g, 1.06, 0xdbe2ea, 0, 2.02, 1.74, tankMat);
    sph(g, 1.06, 0xdbe2ea, 0, 2.02, -2.98, tankMat);
    /* Red hazard band around tank + top hatches & catwalk rails */
    cyl(g, 1.075, 1.075, 0.55, 0xdc2626, 0, 2.02, -0.62, PI / 2, 0, carPaint(0xdc2626), 22);
    [-1.6, -0.5, 0.6].forEach(z => cyl(g, 0.24, 0.26, 0.18, 0x475569, 0, 3.12, z, 0, 0, steel, 12));
    [-0.45, 0.45].forEach(x => box(g, 0.05, 0.14, 4.2, 0x64748b, x, 3.16, -0.62, steel));
    /* Rear ladder */
    [-0.22, 0.22].forEach(x => cyl(g, 0.025, 0.025, 2.1, 0xcbd5e1, x, 1.92, -3.95, 0, 0, chrome, 8));
    for (let y = 1.1; y <= 2.8; y += 0.34) box(g, 0.44, 0.035, 0.035, 0xcbd5e1, 0, y, -3.95, chrome);
  } else if (kind === 'semi') {
    /* Roof aerodynamic deflector + twin chrome vertical exhaust stacks */
    rbox(g, 2.10, 0.56, 1.25, cabCol, 0, 2.94, 2.28, 0.12, paint);
    [-1.12, 1.12].forEach(x => cyl(g, 0.068, 0.068, 2.32, 0xe2e8f0, x, 2.16, 1.48, 0, 0, chrome, 12));
    /* Fifth-wheel hitch + gooseneck beam (clear visible tractor-trailer separation) */
    cyl(g, 0.62, 0.68, 0.14, 0x334155, 0, 0.90, 0.05, 0, 0, steel, 16);
    box(g, 0.52, 0.22, 1.55, 0x262a32, 0, 0.98, -0.65, steel);
    /* Trailer chassis + landing gear legs + corrugated container */
    box(g, 2.40, 0.24, 7.65, 0x2b313a, 0, 1.06, -4.85, steel);
    [-0.95, 0.95].forEach(x => box(g, 0.14, 0.68, 0.14, 0x475569, x, 0.68, -2.05, steel));
    const ctnCol = col === 0x5a3d2b ? 0xb83b28 : col;
    const ctn = new THREE.Mesh(new THREE.BoxGeometry(2.48, 2.48, 7.55), corrugatedMat(ctnCol, 8, 1));
    ctn.position.set(0, 2.42, -4.85); ctn.castShadow = true; ctn.receiveShadow = true; g.add(ctn);
    /* Yellow side reflective strip + rear doors & locking bars */
    [-1.25, 1.25].forEach(x => box(g, 0.03, 0.12, 7.35, 0xfacc15, x, 1.32, -4.85, lampGlowMat(0xfacc15, 0.45)));
    box(g, 2.34, 2.36, 0.06, 0xe2e8f0, 0, 2.42, -8.64, plasterMat(0xdce2e8));
    [-0.55, -0.18, 0.18, 0.55].forEach(x => cyl(g, 0.022, 0.022, 2.32, 0xd1d5db, x, 2.42, -8.67, 0, 0, chrome, 8));
    [-0.92, 0.92].forEach(x => box(g, 0.38, 0.16, 0.06, 0xdc2626, x, 1.04, -8.69, lampGlowMat(0xdc2626, 0.9)));
    addLicensePlate(g, '29R-088.88', 0, 1.04, -8.70, PI, 0.54, 0.14);
    /* Trailer tandem rear axles */
    [[-1.12, -6.45], [1.12, -6.45], [-1.12, -7.65], [1.12, -7.65]].forEach(([x, z]) => wheel(g, x, 0.52, z, 0.52, 0.36));
  }

  /* Tractor / truck axles */
  wheel(g, -1.08, 0.52, 2.65, 0.52, 0.34);
  wheel(g, 1.08, 0.52, 2.65, 0.52, 0.34);
  if (kind === 'semi') {
    [[-1.10, 0.55], [1.10, 0.55], [-1.10, -0.58], [1.10, -0.58]].forEach(([x, z]) => wheel(g, x, 0.52, z, 0.52, 0.36));
  } else {
    wheel(g, -1.10, 0.52, -1.75, 0.52, 0.42);
    wheel(g, 1.10, 0.52, -1.75, 0.52, 0.42);
  }
  g.userData = { bl, br };
  return g;
}

/* ================= PHOTOREALISTIC INTERCITY COACH / BUS ================= */
export function bus(col = 0x268a4d) {
  const g = new THREE.Group();
  const paint = carPaint(col);
  const trim = darkTrimMat();
  const chrome = chromeMat();
  const gls = autoGlass(0x132234, 0.86);

  addContactShadow(g, 3.05, 10.3, 0, 0, 0.88);

  /* Sculpted coach body profile (length 9.6m, height ~3.15m) */
  const bodyGeo = sharedGeo('busBodyProfile', () => {
    const pts = [
      [-4.76, 0.0], [4.76, 0.0], [4.80, 1.15], [4.56, 2.52], [4.28, 2.64], [-4.58, 2.64], [-4.78, 2.48]
    ];
    const geo = buildExtrudedProfile(pts, 2.46, 0.12);
    geo.rotateY(-PI / 2);
    return geo;
  });
  const body = new THREE.Mesh(bodyGeo, paint);
  body.position.set(0, 1.76, 0);
  body.castShadow = true; body.receiveShadow = true;
  g.add(body);

  /* Crisp white/silver livery stripe along lower flank */
  [-1.25, 1.25].forEach(x => {
    box(g, 0.03, 0.24, 9.15, 0xf8fafc, x, 1.28, 0, carPaint(0xf8fafc, { roughness: 0.26, metalness: 0.1 }));
    /* Luggage bay panel seams */
    for (let z = -2.2; z <= 2.2; z += 1.45) {
      box(g, 0.025, 0.68, 0.03, 0x1e293b, x, 0.88, z, trim);
    }
  });

  /* Panoramic front windshield + destination LED display + twin wipers */
  const ws = new THREE.Mesh(sharedGeo('busWS', () => new THREE.BoxGeometry(2.26, 1.18, 0.09)), gls);
  ws.position.set(0, 2.18, 4.72); ws.rotation.x = -0.14; g.add(ws);
  box(g, 1.48, 0.24, 0.05, 0x111827, 0, 2.74, 4.66, trim);
  box(g, 1.32, 0.12, 0.06, 0xfbbf24, 0, 2.74, 4.68, lampGlowMat(0xfbbf24, 1.1));
  [-0.52, 0.52].forEach(x => {
    const wp = new THREE.Mesh(sharedGeo('busWiper', () => new THREE.BoxGeometry(0.54, 0.03, 0.04)), trim);
    wp.position.set(x, 1.66, 4.82); wp.rotation.z = 0.22; g.add(wp);
  });

  /* Continuous dark-tinted panoramic side window band with glossy black pillars */
  [-1.24, 1.24].forEach(x => {
    const win = new THREE.Mesh(sharedGeo('busSideWin', () => new THREE.BoxGeometry(0.05, 0.96, 8.45)), gls);
    win.position.set(x, 2.18, -0.05); g.add(win);
    for (let z = -3.4; z <= 3.6; z += 1.4) {
      box(g, 0.06, 0.98, 0.09, 0x181c22, x, 2.18, z, trim);
    }
  });

  /* Rear window + rear engine louver grille + vertical LED taillights */
  box(g, 2.16, 0.82, 0.06, 0x132234, 0, 2.34, -4.80, gls);
  box(g, 1.72, 0.44, 0.06, 0x1f242c, 0, 1.12, -4.80, trim);
  [-1.02, 1.02].forEach(x => {
    box(g, 0.22, 0.56, 0.08, 0xdc2626, x, 1.24, -4.81, lampGlowMat(0xdc2626, 0.95));
  });

  /* Streamlined roof AC pod */
  rbox(g, 1.66, 0.28, 3.6, 0xf1f5f9, 0, 3.20, 0.1, 0.10, carPaint(0xf1f5f9));

  /* Extended swan-neck side mirrors */
  [-1.24, 1.24].forEach(x => {
    const s = x > 0 ? 1 : -1;
    box(g, 0.26, 0.04, 0.36, 0x1e2228, x + s * 0.14, 2.24, 4.78, trim);
    box(g, 0.10, 0.36, 0.16, 0x1e2228, x + s * 0.26, 2.06, 4.94, trim);
  });

  /* Front bumper, chrome grille, LED headlights & license plates */
  box(g, 2.38, 0.28, 0.14, 0x1e232a, 0, 0.68, 4.80, trim);
  box(g, 1.18, 0.24, 0.06, 0xd8dee6, 0, 1.06, 4.82, chrome);
  const hlMat = lampGlowMat(0xfff7cc, 1.45);
  [-0.94, 0.94].forEach(x => box(g, 0.38, 0.18, 0.08, 0xfff6c2, x, 1.02, 4.83, hlMat));
  addLicensePlate(g, '29B-868.88', 0, 0.68, 4.88, 0, 0.54, 0.14, '#facc15', '#0f172a');
  addLicensePlate(g, '29B-868.88', 0, 0.74, -4.85, PI, 0.54, 0.14, '#facc15', '#0f172a');

  /* Turn indicators (arrays) */
  const indMat = lampGlowMat(0xffaa00, 1.8);
  const blF = box(g, 0.16, 0.18, 0.10, 0xffaa00, 1.16, 1.18, 4.80, indMat); blF.visible = false;
  const brF = box(g, 0.16, 0.18, 0.10, 0xffaa00, -1.16, 1.18, 4.80, indMat); brF.visible = false;
  const bl = [blF], br = [brF];

  /* Coach wheels */
  [[-1.18, 2.95], [1.18, 2.95], [-1.18, -2.65], [1.18, -2.65]].forEach(([x, z]) => wheel(g, x, 0.52, z, 0.52, 0.36));
  g.userData = { bl, br };
  return g;
}

/* ================= ANATOMICALLY PROPORTIONED PEOPLE & CSGT POLICE ================= */
export function person(col = 0x3b82f6, o = {}) {
  const g = new THREE.Group();
  const s = o.kid ? 0.68 : 1;
  const skinCol = o.skin || 0xf0c29e;
  const skin = skinMat(skinCol);
  const shirt = fabricMat(col);
  const pantsCol = o.pants || 0x263244;
  const pants = fabricMat(pantsCol);
  const shoeMat = darkTrimMat();
  const hairMat = fabricMat(o.hair || 0x1c1917);
  const metalMat = chromeMat();

  /* Helper to connect two exact 3D joints with a tapered cylinder (zero floating gaps) */
  const limb = (par, p0, p1, r0, r1, mat, segs = 10) => {
    const a = new THREE.Vector3(...p0), b = new THREE.Vector3(...p1);
    const d = b.clone().sub(a);
    const len = d.length();
    if (len < 1e-4) return null;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, len, segs), mat);
    m.position.copy(a).addScaledVector(d, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    m.castShadow = true; m.receiveShadow = true;
    par.add(m);
    return m;
  };

  /* Soft ground shadow (skip on seated riders to avoid floating disc under saddle) */
  if (!o.seated) addContactShadow(g, 0.72, 0.72, 0, 0, 0.62);

  /* Articulated legs with explicit knee pivot for natural walking stride */
  const knees = [];
  const mkLeg = x => {
    const L = new THREE.Group(); L.position.set(x, 0.82, 0);
    let knee = null;
    if (o.seated === 'moto' || o.seated === 'pillion') {
      const spread = o.seated === 'pillion' ? 1.55 : 1.75;
      const kneeX = x * spread;
      const kneeY = -0.14;
      const kneeZ = o.seated === 'pillion' ? 0.28 : 0.34;
      const ankleX = x * (spread + 0.12);
      const ankleY = -0.52;
      const ankleZ = o.seated === 'pillion' ? 0.16 : 0.20;
      limb(L, [0, 0, 0], [kneeX, kneeY, kneeZ], 0.088, 0.072, pants, 12);
      sph(L, 0.072, pantsCol, kneeX, kneeY, kneeZ, pants);
      limb(L, [kneeX, kneeY, kneeZ], [ankleX, ankleY, ankleZ], 0.068, 0.054, pants, 12);
      rbox(L, 0.13, 0.09, 0.25, 0x1f242b, ankleX, ankleY - 0.04, ankleZ + 0.06, 0.03, shoeMat);
      box(L, 0.135, 0.025, 0.255, 0xf1f5f9, ankleX, ankleY - 0.085, ankleZ + 0.06, fabricMat(0xe2e8f0));
    } else if (o.seated === 'bench') {
      limb(L, [0, 0, 0], [x * 0.25, -0.06, 0.38], 0.088, 0.072, pants, 12);
      sph(L, 0.072, pantsCol, x * 0.25, -0.06, 0.38, pants);
      limb(L, [x * 0.25, -0.06, 0.38], [x * 0.25, -0.48, 0.40], 0.068, 0.054, pants, 12);
      rbox(L, 0.13, 0.09, 0.25, 0x1f242b, x * 0.25, -0.52, 0.46, 0.03, shoeMat);
    } else {
      /* Upper thigh */
      cyl(L, 0.088, 0.072, 0.40, pantsCol, 0, -0.19, 0, 0, 0, pants, 12);
      /* Articulated knee joint + tapered calf + trouser cuff + sculpted shoe */
      knee = new THREE.Group(); knee.position.set(0, -0.39, 0); L.add(knee);
      sph(knee, 0.070, pantsCol, 0, 0, 0, pants);
      cyl(knee, 0.068, 0.054, 0.36, pantsCol, 0, -0.18, 0, 0, 0, pants, 12);
      cyl(knee, 0.060, 0.058, 0.035, pantsCol, 0, -0.34, 0, 0, 0, pants, 12);
      /* Sculpted shoe with toe cap & optional uniform black polish */
      rbox(knee, 0.13, 0.085, 0.26, 0x1f242b, 0, -0.38, 0.055, 0.032, o.dressShoes ? carPaint(0x111827, { roughness: 0.22, clearcoat: 0.6 }) : shoeMat);
      if (!o.dressShoes) {
        box(knee, 0.136, 0.024, 0.265, 0xf1f5f9, 0, -0.422, 0.055, fabricMat(0xe2e8f0));
      }
    }
    knees.push(knee);
    g.add(L); return L;
  };
  const legL = mkLeg(-0.118), legR = mkLeg(0.118);
  const [kneeL, kneeR] = knees;

  /* Upper body group (pivoted cleanly at hip for seated lean & walking sway) */
  const body = new THREE.Group(); g.add(body);
  const hipPivot = new THREE.Group();
  const isHipLean = o.seated === 'moto' || o.seated === 'pillion' || o.seated === 'bench';
  if (isHipLean) {
    hipPivot.position.set(0, 0.86, 0);
    hipPivot.rotation.x = o.seated === 'moto' ? 0.24 : (o.seated === 'pillion' ? 0.12 : 0.05);
    body.add(hipPivot);
  }
  const upperParent = isHipLean ? hipPivot : body;
  const uY = y => isHipLean ? y - 0.86 : y;

  /* Pelvis, belt & metallic buckle */
  cyl(body, 0.185, 0.195, 0.18, pantsCol, 0, 0.86, 0, 0, 0, pants, 14);
  cyl(body, 0.192, 0.192, 0.052, 0x1f242b, 0, 0.94, 0, 0, 0, shoeMat, 14);
  box(body, 0.075, 0.058, 0.025, 0xd8dee6, 0, 0.94, 0.188, metalMat);

  /* Sculpted tapered chest & shoulders */
  const torso = new THREE.Mesh(sharedGeo('persTorso', () => new THREE.CylinderGeometry(0.225, 0.185, 0.62, 16)), shirt);
  torso.scale.set(1.06, 1, 0.66); torso.position.set(0, uY(1.24), 0); torso.castShadow = true; torso.receiveShadow = true;
  upperParent.add(torso);
  /* Shirt placket, subtle buttons & chest pocket */
  box(upperParent, 0.042, 0.50, 0.018, col, 0, uY(1.24), 0.146, shirt);
  for (let i = 0; i < 4; i++) {
    sph(upperParent, 0.011, 0xf8fafc, 0, uY(1.42 - i * 0.11), 0.156, metalMat);
  }
  if (!o.noPocket) {
    box(upperParent, 0.095, 0.095, 0.014, col, -0.105, uY(1.36), 0.142, shirt);
    box(upperParent, 0.098, 0.020, 0.018, col, -0.105, uY(1.40), 0.145, darkTrimMat());
  }
  /* Rounded shoulder yoke & tailored open shirt collar */
  const shld = new THREE.Mesh(sharedGeo('persShld', () => new THREE.SphereGeometry(0.24, 14, 10)), shirt);
  shld.scale.set(1.22, 0.42, 0.68); shld.position.set(0, uY(1.50), 0); shld.castShadow = true;
  upperParent.add(shld);
  const collarM = o.collarMat || fabricMat(0xf8fafc);
  cyl(upperParent, 0.088, 0.106, 0.068, 0xffffff, 0, uY(1.56), 0, 0, 0, collarM, 12);
  [-0.046, 0.046].forEach((cx, ci) => {
    const lap = box(upperParent, 0.056, 0.085, 0.022, 0xffffff, cx, uY(1.515), 0.118, collarM);
    lap.rotation.z = ci === 0 ? 0.34 : -0.34;
    lap.rotation.x = -0.22;
  });

  /* Articulated head group (allows lively head-turn scanning for CSGT & pedestrians) */
  const headG = new THREE.Group();
  headG.position.set(0, uY(1.62), 0);
  upperParent.add(headG);
  cyl(headG, 0.058, 0.068, 0.12, skinCol, 0, 0.02, 0, 0, 0, skin, 12);
  const head = new THREE.Mesh(sharedGeo('persHead', () => new THREE.SphereGeometry(0.152, 16, 14)), skin);
  head.scale.set(0.92, 1.08, 0.98); head.position.set(0, 0.15, 0.01); head.castShadow = true;
  headG.add(head);
  /* Sculpted ears, eyebrows, eyes with crisp scleral contrast, nose bridge & mouth */
  [-0.136, 0.136].forEach(ex => {
    const ear = new THREE.Mesh(sharedGeo('persEar', () => new THREE.SphereGeometry(0.032, 8, 8)), skin);
    ear.scale.set(0.45, 1.05, 0.72); ear.position.set(ex, 0.145, 0.0); headG.add(ear);
  });
  [-0.048, 0.048].forEach(ex => {
    sph(headG, 0.017, 0xf8fafc, ex, 0.165, 0.136, fabricMat(0xf8fafc));
    sph(headG, 0.011, 0x111827, ex, 0.165, 0.148, shoeMat);
    box(headG, 0.042, 0.010, 0.010, 0x1c1917, ex, 0.194, 0.140, hairMat);
  });
  const nose = new THREE.Mesh(sharedGeo('persNose', () => new THREE.ConeGeometry(0.016, 0.042, 8)), skin);
  nose.rotation.x = PI * 0.42; nose.position.set(0, 0.132, 0.152); headG.add(nose);
  box(headG, 0.046, 0.010, 0.008, 0xb87260, 0, 0.095, 0.142, fabricMat(0xb87260));

  /* Hair / Cap / Glossy Motorcycle Helmet with dark visor */
  if (o.helmet) {
    const hPaint = carPaint(o.helmet, { roughness: 0.16, metalness: 0.15, clearcoat: 1.0 });
    const hDome = new THREE.Mesh(sharedGeo('helmDome', () => new THREE.SphereGeometry(0.185, 18, 14, 0, PI * 2, 0, PI * 0.66)), hPaint);
    hDome.position.set(0, 0.16, 0.0); hDome.castShadow = true; headG.add(hDome);
    const visor = new THREE.Mesh(sharedGeo('helmVisor', () => new THREE.CylinderGeometry(0.186, 0.184, 0.095, 16, 1, true, -0.85, 1.7)), autoGlass(0x0f172a, 0.88));
    visor.position.set(0, 0.15, 0.01); headG.add(visor);
    const hRim = new THREE.Mesh(sharedGeo('helmRim', () => new THREE.TorusGeometry(0.175, 0.016, 6, 18)), shoeMat);
    hRim.rotation.x = PI / 2; hRim.position.set(0, 0.08, 0); headG.add(hRim);
  } else if (o.kepi) {
    /* Authentic Vietnamese CSGT peaked kepi cap (flat flared crown, red band, glossy black visor, gold chinstrap & Công an hiệu) */
    const capTopM = fabricMat(o.cap || 0xe2c060);
    const bandM = fabricMat(0xdc2626);
    const visorM = carPaint(0x0f172a, { roughness: 0.14, clearcoat: 0.9 });
    const goldM = carPaint(0xfacc15, { roughness: 0.25, metalness: 0.7 });
    /* Hair at back/sides under kepi */
    const backHair = new THREE.Mesh(sharedGeo('persBackHair', () => new THREE.SphereGeometry(0.156, 12, 10, 0, PI * 2, 0.2, PI * 0.45)), hairMat);
    backHair.position.set(0, 0.155, -0.02); headG.add(backHair);
    /* Red cap band */
    cyl(headG, 0.158, 0.154, 0.056, 0xdc2626, 0, 0.238, 0.005, 0, 0, bandM, 18);
    /* Flared flat kepi crown tilted slightly forward */
    const crown = new THREE.Mesh(sharedGeo('kepiCrown', () => new THREE.CylinderGeometry(0.205, 0.158, 0.075, 18)), capTopM);
    crown.position.set(0, 0.295, 0.006); crown.rotation.x = 0.06; crown.castShadow = true; headG.add(crown);
    const crownTrim = new THREE.Mesh(sharedGeo('kepiTrim', () => new THREE.TorusGeometry(0.202, 0.009, 6, 18)), bandM);
    crownTrim.rotation.x = PI / 2 + 0.06; crownTrim.position.set(0, 0.332, 0.008); headG.add(crownTrim);
    /* Glossy black peaked visor */
    const brim = new THREE.Mesh(sharedGeo('kepiVisor', () => new THREE.CylinderGeometry(0.175, 0.188, 0.018, 16, 1, false, -0.82, 1.64)), visorM);
    brim.position.set(0, 0.214, 0.088); brim.rotation.x = 0.22; headG.add(brim);
    /* Gold braided chinstrap cord across visor base */
    const cord = new THREE.Mesh(sharedGeo('kepiCord', () => new THREE.TorusGeometry(0.158, 0.009, 6, 16, PI)), goldM);
    cord.rotation.x = PI / 2; cord.position.set(0, 0.222, 0.016); headG.add(cord);
    /* National Police Emblem (red shield + gold star) */
    cyl(headG, 0.032, 0.032, 0.016, 0xdc2626, 0, 0.285, 0.178, PI / 2, 0, bandM, 12);
    sph(headG, 0.018, 0xfacc15, 0, 0.285, 0.188, lampGlowMat(0xfacc15, 0.55));
  } else if (o.cap) {
    const capMat = fabricMat(o.cap);
    const capDome = new THREE.Mesh(sharedGeo('capDome', () => new THREE.SphereGeometry(0.164, 16, 10, 0, PI * 2, 0, PI * 0.52)), capMat);
    capDome.position.set(0, 0.18, 0.0); capDome.castShadow = true; headG.add(capDome);
    const brim = new THREE.Mesh(sharedGeo('capBrim', () => new THREE.CylinderGeometry(0.165, 0.17, 0.022, 16, 1, false, -0.75, 1.5)), darkTrimMat());
    brim.position.set(0, 0.20, 0.075); brim.rotation.x = 0.12; headG.add(brim);
  } else {
    const hair = new THREE.Mesh(sharedGeo('persHair', () => new THREE.SphereGeometry(0.162, 14, 10, 0, PI * 2, 0, PI * 0.56)), hairMat);
    hair.scale.set(0.96, 1.04, 1.04); hair.position.set(0, 0.17, -0.01); hair.castShadow = true; headG.add(hair);
  }

  /* Articulated arms with elbow pivot & thumb-shaped hand */
  const elbows = [];
  const mkArm = x => {
    const A = new THREE.Group();
    const sx = isHipLean ? x * 0.92 : x;
    A.position.set(sx, uY(1.50), 0);
    const fMat = o.longSleeve ? shirt : skin;
    const fCol = o.longSleeve ? col : skinCol;
    const handM = o.gloves ? fabricMat(o.gloves) : skin;
    const handC = o.gloves || skinCol;
    let elbow = null;
    sph(A, 0.072, col, 0, -0.02, 0, shirt);
    if (o.seated === 'moto') {
      const elb = [x * 0.18, -0.18, 0.28];
      const hnd = [x * 0.32, -0.17, 0.62];
      limb(A, [0, -0.02, 0], elb, 0.064, 0.054, shirt, 10);
      sph(A, 0.054, fCol, elb[0], elb[1], elb[2], fMat);
      limb(A, elb, hnd, 0.050, 0.042, fMat, 10);
      sph(A, 0.046, 0x1e242c, hnd[0], hnd[1], hnd[2], shoeMat);
    } else if (o.seated === 'pillion') {
      const elb = [x * 0.06, -0.22, 0.16];
      const hnd = [-x * 0.22, -0.34, 0.38];
      limb(A, [0, -0.02, 0], elb, 0.064, 0.054, shirt, 10);
      sph(A, 0.054, fCol, elb[0], elb[1], elb[2], fMat);
      limb(A, elb, hnd, 0.050, 0.042, fMat, 10);
      sph(A, 0.044, skinCol, hnd[0], hnd[1], hnd[2], skin);
    } else if (o.seated === 'bench') {
      const elb = [x * 0.08, -0.22, 0.18];
      const hnd = [x * 0.10, -0.26, 0.44];
      limb(A, [0, -0.02, 0], elb, 0.064, 0.054, shirt, 10);
      sph(A, 0.052, fCol, elb[0], elb[1], elb[2], fMat);
      limb(A, elb, hnd, 0.048, 0.040, fMat, 10);
      sph(A, 0.044, skinCol, hnd[0], hnd[1], hnd[2], skin);
    } else {
      cyl(A, 0.066, 0.054, 0.28, col, 0, -0.16, 0, 0, 0, shirt, 10);
      elbow = new THREE.Group(); elbow.position.set(0, -0.30, 0); A.add(elbow);
      sph(elbow, 0.052, fCol, 0, 0, 0, fMat);
      cyl(elbow, 0.050, 0.042, 0.26, fCol, 0, -0.14, 0, 0, 0, fMat, 10);
      if (o.longSleeve) cyl(elbow, 0.046, 0.044, 0.042, col, 0, -0.255, 0, 0, 0, shirt, 10);
      /* Hand palm + thumb */
      rbox(elbow, 0.052, 0.088, 0.072, handC, 0, -0.30, 0.01, 0.018, handM);
      sph(elbow, 0.022, handC, x < 0 ? 0.028 : -0.028, -0.29, 0.036, handM);
    }
    elbows.push(elbow);
    (isHipLean ? upperParent : g).add(A);
    return A;
  };
  const armL = mkArm(-0.295), armR = mkArm(0.295);
  const [elbowL, elbowR] = elbows;

  g.scale.setScalar(s);
  g.userData = { legL, legR, kneeL, kneeR, armL, armR, elbowL, elbowR, body, headG, hipPivot };
  return g;
}

export function police() {
  /* Authentic Vietnamese CSGT officer: khaki-gold tunic, fluorescent reflective traffic vest, white Sam Browne belt & holster, red collar tabs & epaulettes, peaked kepi cap, white gloves & striped baton */
  const p = person(0xdab24c, {
    pants: 0x9b8036,
    cap: 0xdfc165,
    kepi: true,
    longSleeve: true,
    dressShoes: true,
    gloves: 0xf8fafc,
    noPocket: true,
    collarMat: fabricMat(0xdab24c)
  });
  const body = p.userData.body;
  const whiteMat = fabricMat(0xf8fafc);
  const redMat = fabricMat(0xdc2626);
  const goldMat = carPaint(0xfacc15, { roughness: 0.25, metalness: 0.65 });
  const vestMat = fabricMat(0xbef264);
  const reflMat = carPaint(0xe2e8f0, { roughness: 0.18, metalness: 0.55 });
  const darkM = darkTrimMat();

  /* High-visibility fluorescent lime-yellow CSGT reflective traffic vest + crisp silver reflective bands */
  const vest = new THREE.Mesh(sharedGeo('csgtVest', () => new THREE.CylinderGeometry(0.236, 0.198, 0.48, 16)), vestMat);
  vest.scale.set(1.07, 1, 0.69); vest.position.set(0, 1.24, 0); vest.castShadow = true; body.add(vest);
  [1.12, 1.28].forEach(y => {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.232, 0.222, 0.048, 16), reflMat);
    band.scale.set(1.08, 1, 0.71); band.position.set(0, y, 0); body.add(band);
  });
  [-0.12, 0.12].forEach(x => {
    box(body, 0.045, 0.34, 0.29, 0xe2e8f0, x, 1.38, 0, reflMat);
  });
  /* Chest name badge + silver metal police shield */
  box(body, 0.095, 0.036, 0.018, 0xb91c1c, 0.105, 1.38, 0.165, redMat);
  cyl(body, 0.028, 0.024, 0.014, 0xfacc15, -0.105, 1.38, 0.164, PI / 2, 0, goldMat, 10);

  /* Red collar insignia tabs (tiết cổ áo) + red epaulettes with gold rank bars */
  [-0.068, 0.068].forEach(x => box(body, 0.044, 0.022, 0.018, 0xdc2626, x, 1.525, 0.122, redMat));
  [-0.21, 0.21].forEach(x => {
    box(body, 0.115, 0.028, 0.062, 0xdc2626, x, 1.565, 0, redMat);
    box(body, 0.018, 0.032, 0.064, 0xfacc15, x, 1.568, 0, goldMat);
  });

  /* White Sam Browne utility belt, silver buckle, radio transceiver on left hip */
  cyl(body, 0.204, 0.204, 0.064, 0xf8fafc, 0, 0.94, 0, 0, 0, whiteMat, 14);
  box(body, 0.088, 0.068, 0.028, 0xe2e8f0, 0, 0.94, 0.202, chromeMat());
  rbox(body, 0.065, 0.14, 0.055, 0x111827, -0.22, 0.94, 0.02, 0.012, darkM);
  cyl(body, 0.008, 0.008, 0.16, 0x111827, -0.22, 1.08, 0.02, 0, 0, darkM, 6);

  /* Crisp white-and-black/red striped traffic command baton in right hand */
  const baton = new THREE.Group();
  const batonHost = p.userData.elbowR || p.userData.armR;
  baton.position.set(0, p.userData.elbowR ? -0.32 : -0.62, 0.03);
  cyl(baton, 0.024, 0.024, 0.56, 0xf8fafc, 0, -0.24, 0, 0, 0, whiteMat, 10);
  cyl(baton, 0.026, 0.026, 0.13, 0x111827, 0, -0.02, 0, 0, 0, darkM, 10);
  [-0.18, -0.34, -0.48].forEach(by => {
    cyl(baton, 0.026, 0.026, 0.075, 0xdc2626, 0, by, 0, 0, 0, redMat, 10);
  });
  batonHost.add(baton);
  p.userData.baton = baton;
  return p;
}

export function walk(p, t, spd = 5) {
  const u = p.userData;
  if (!u || !u.legL || !u.legR) return;
  if (spd <= 0.01) {
    u.legL.rotation.x = 0; u.legR.rotation.x = 0;
    if (u.kneeL) u.kneeL.rotation.x = 0;
    if (u.kneeR) u.kneeR.rotation.x = 0;
    if (u.armL) u.armL.rotation.x = 0;
    if (u.armR) u.armR.rotation.x = 0;
    if (u.elbowL) u.elbowL.rotation.x = -0.12;
    if (u.elbowR) u.elbowR.rotation.x = -0.12;
    if (u.body) { u.body.position.y = 0; u.body.rotation.y = 0; }
    return;
  }
  const ph = t * spd;
  const s = Math.sin(ph);
  const a = s * 0.54;
  u.legL.rotation.x = a; u.legR.rotation.x = -a;
  if (u.kneeL) u.kneeL.rotation.x = Math.max(0, -s) * 0.58;
  if (u.kneeR) u.kneeR.rotation.x = Math.max(0, s) * 0.58;
  u.armL.rotation.x = -a * 0.78; u.armR.rotation.x = a * 0.78;
  if (u.elbowL) u.elbowL.rotation.x = -0.22 - Math.max(0, s) * 0.34;
  if (u.elbowR) u.elbowR.rotation.x = -0.22 - Math.max(0, -s) * 0.34;
  if (u.body) {
    u.body.position.y = Math.abs(Math.cos(ph)) * 0.038;
    u.body.rotation.y = -s * 0.085;
  }
}

/* ================= SCULPTED SPORT MOTORCYCLE, MOPED, 3-WHEELERS, BIKE, CYCLO ================= */
export function moto(o = {}) {
  const g = new THREE.Group();
  const bodyCol = o.col || 0xdc2626;
  const paint = carPaint(bodyCol, { roughness: 0.16, metalness: 0.24, clearcoat: 1.0 });
  const darkRed = carPaint(0x991b1b, { roughness: 0.22, clearcoat: 0.9 });
  const trim = darkTrimMat();
  const chrome = chromeMat();
  const goldFork = matteMetal(0xd4a024, 0.24);
  const alloy = matteMetal(0x94a3b8, 0.28);
  const engineMat = matteMetal(0x334155, 0.42);
  const seatMat = fabricMat(0x181a20);
  const accentW = carPaint(0xf8fafc, { roughness: 0.25, clearcoat: 0.8 });

  addContactShadow(g, 0.96, 2.45, 0, 0, 0.82);

  /* Sport motorcycle wheels (wider rear tire) + drilled brake rotors + red calipers */
  wheel(g, 0, 0.34, 0.76, 0.34, 0.13);
  wheel(g, 0, 0.34, -0.74, 0.34, 0.17);
  cyl(g, 0.17, 0.17, 0.02, 0xd8dee6, 0.08, 0.34, 0.76, 0, PI / 2, chrome, 16);
  cyl(g, 0.14, 0.14, 0.02, 0xd8dee6, 0.095, 0.34, -0.74, 0, PI / 2, chrome, 16);
  box(g, 0.05, 0.10, 0.09, 0xdc2626, 0.08, 0.39, 0.62, darkRed);
  box(g, 0.05, 0.09, 0.08, 0xdc2626, 0.095, 0.44, -0.68, darkRed);

  /* Exposed steel trellis frame + subframe + rear swingarm + mono-shock */
  [-0.14, 0.14].forEach(x => {
    cyl(g, 0.026, 0.026, 0.78, 0x1e293b, x, 0.70, 0.16, 1.05, 0, trim, 8);
    cyl(g, 0.020, 0.020, 0.56, 0x1e293b, x, 0.52, 0.22, 1.38, 0, trim, 8);
    cyl(g, 0.018, 0.018, 0.72, 0x1e293b, x * 0.92, 0.72, -0.50, -1.16, 0, trim, 8);
    rbox(g, 0.05, 0.08, 0.64, 0x64748b, x * 0.95, 0.37, -0.44, 0.015, alloy);
    cyl(g, 0.016, 0.016, 0.14, 0xd1d5db, x * 2.0, 0.34, -0.06, 0, PI / 2, chrome, 8);
    cyl(g, 0.014, 0.014, 0.11, 0xd1d5db, x * 1.75, 0.52, -0.50, 0, PI / 2, chrome, 8);
  });
  /* Central rear coil mono-shock (bright red spring) */
  cyl(g, 0.044, 0.044, 0.34, 0xdc2626, 0, 0.54, -0.34, 0.48, 0, paint, 10);
  cyl(g, 0.022, 0.022, 0.40, 0xe2e8f0, 0, 0.54, -0.34, 0.48, 0, chrome, 8);

  /* Detailed metallic motorcycle engine block, cylinder head, clutch covers & radiator */
  rbox(g, 0.30, 0.30, 0.44, 0x334155, 0, 0.46, 0.08, 0.05, engineMat);
  rbox(g, 0.25, 0.26, 0.26, 0x475569, 0, 0.68, 0.20, 0.04, alloy);
  [-0.165, 0.165].forEach(x => cyl(g, 0.12, 0.12, 0.06, 0x64748b, x, 0.44, 0.05, 0, PI / 2, alloy, 14));
  rbox(g, 0.32, 0.24, 0.07, 0x1e293b, 0, 0.58, 0.44, 0.02, trim);

  /* Upswept sport exhaust header + angled black/chrome sport muffler */
  cyl(g, 0.032, 0.032, 0.52, 0xd1d5db, 0.13, 0.34, 0.06, 1.32, 0, chrome, 8);
  cyl(g, 0.052, 0.068, 0.68, 0x1f242c, 0.22, 0.48, -0.46, PI / 2 - 0.34, 0, trim, 12);
  cyl(g, 0.055, 0.055, 0.10, 0xd8dee6, 0.22, 0.59, -0.78, PI / 2 - 0.34, 0, chrome, 12);

  /* Sculpted aerodynamic fuel tank (flush shoulders tapering smoothly toward rider seat) */
  const tankGeo = sharedGeo('motoTankV4', () => {
    const pts = [
      [-0.20, -0.09], [0.16, -0.06], [0.33, 0.04], [0.22, 0.21],
      [0.02, 0.24], [-0.18, 0.11]
    ];
    const geo = buildExtrudedProfile(pts, 0.34, 0.055);
    geo.rotateY(-PI / 2);
    return geo;
  });
  const tank = new THREE.Mesh(tankGeo, paint);
  tank.position.set(0, 0.88, 0.16); tank.castShadow = true; g.add(tank);
  rbox(g, 0.10, 0.035, 0.40, 0x181a20, 0, 1.05, 0.16, 0.015, trim);
  cyl(g, 0.052, 0.052, 0.024, 0xd8dee6, 0, 1.075, 0.24, 0, 0, chrome, 12);
  [-0.185, 0.185].forEach(x => {
    const shroud = rbox(g, 0.045, 0.21, 0.36, bodyCol, x, 0.77, 0.34, 0.018, paint);
    shroud.rotation.x = 0.24;
    const stripe = box(g, 0.016, 0.038, 0.30, 0xf8fafc, x + (x > 0 ? 0.022 : -0.022), 0.78, 0.34, accentW);
    stripe.rotation.x = 0.24;
  });
  rbox(g, 0.26, 0.10, 0.54, bodyCol, 0, 0.26, 0.12, 0.03, paint);

  /* Sharp upswept sport tail section + two-tier split black saddle */
  const tailGeo = sharedGeo('motoTailV3', () => {
    const pts = [
      [-0.38, 0.08], [0.28, -0.04], [0.34, 0.06], [-0.34, 0.22], [-0.46, 0.16]
    ];
    const geo = buildExtrudedProfile(pts, 0.26, 0.035);
    geo.rotateY(-PI / 2);
    return geo;
  });
  const tail = new THREE.Mesh(tailGeo, paint);
  tail.position.set(0, 0.76, -0.62); tail.castShadow = true; g.add(tail);
  rbox(g, 0.28, 0.09, 0.44, 0x181a20, 0, 0.78, -0.24, 0.035, seatMat);
  rbox(g, 0.24, 0.08, 0.34, 0x181a20, 0, 0.90, -0.66, 0.03, seatMat);

  /* Gold Upside-Down (USD) telescopic front forks + triple clamp */
  [-0.105, 0.105].forEach(x => {
    cyl(g, 0.028, 0.026, 0.46, 0xd4a024, x, 0.84, 0.58, -0.38, 0, goldFork, 10);
    cyl(g, 0.020, 0.020, 0.38, 0xe2e8f0, x, 0.50, 0.71, -0.38, 0, chrome, 10);
  });
  rbox(g, 0.28, 0.04, 0.10, 0x1e293b, 0, 1.02, 0.48, 0.015, trim);

  /* Sleek front mudguard + dark rear wheel hugger */
  const fend = new THREE.Mesh(sharedGeo('motoFendV3', () => {
    const tg = new THREE.TorusGeometry(0.37, 0.055, 6, 14, PI * 0.52);
    tg.rotateY(PI / 2);
    return tg;
  }), paint);
  fend.position.set(0, 0.34, 0.76); fend.rotation.x = -0.40; g.add(fend);
  const hugger = new THREE.Mesh(sharedGeo('motoHugV3', () => {
    const tg = new THREE.TorusGeometry(0.38, 0.05, 6, 12, PI * 0.42);
    tg.rotateY(PI / 2);
    return tg;
  }), trim);
  hugger.position.set(0, 0.34, -0.74); hugger.rotation.x = 0.22; g.add(hugger);

  /* Aggressive sport headlight cowl + dual LED eyes + smoked mini-windscreen */
  rbox(g, 0.30, 0.22, 0.26, bodyCol, 0, 0.93, 0.62, 0.05, paint);
  [-0.075, 0.075].forEach(x => box(g, 0.10, 0.065, 0.05, 0xfff8d6, x, 0.92, 0.75, lampGlowMat(0xfff8d6, 1.7)));
  const screen = rbox(g, 0.22, 0.16, 0.03, 0x0f172a, 0, 1.09, 0.60, 0.012, autoGlass(0x0f172a, 0.82));
  screen.rotation.x = -0.58;
  /* Digital instrument pod + tapered handlebars + grips + levers + sport mirrors */
  rbox(g, 0.18, 0.07, 0.10, 0x111827, 0, 1.08, 0.51, 0.015, autoGlass(0x0f172a, 0.9));
  cyl(g, 0.018, 0.018, 0.68, 0x1e293b, 0, 1.04, 0.42, 0, PI / 2, trim, 8);
  [-0.31, 0.31].forEach(x => {
    cyl(g, 0.026, 0.026, 0.14, 0x14161b, x, 1.04, 0.42, 0, PI / 2, rubberMat(), 8);
    cyl(g, 0.010, 0.010, 0.20, 0x334155, x * 0.78, 1.14, 0.44, 0, x > 0 ? -0.42 : 0.42, trim, 6);
    rbox(g, 0.12, 0.065, 0.03, 0x181a20, x * 0.98, 1.23, 0.45, 0.01, trim);
  });

  /* Sharp LED tail light + slim fender eliminator + Vietnamese license plate */
  box(g, 0.18, 0.07, 0.05, 0xef4444, 0, 0.86, -1.03, lampGlowMat(0xef4444, 1.35));
  const tailStay = box(g, 0.07, 0.24, 0.04, 0x1f242c, 0, 0.72, -1.00, trim);
  tailStay.rotation.x = -0.45;
  addLicensePlate(g, '29P1-688', 0, 0.62, -1.04, PI, 0.24, 0.16);

  /* Indicators & brake light (arrays) */
  const indMat = lampGlowMat(0xffaa00, 1.8);
  const blF = sph(g, 0.055, 0xffaa00, 0.22, 0.95, 0.68, indMat); blF.visible = false;
  const brF = sph(g, 0.055, 0xffaa00, -0.22, 0.95, 0.68, indMat); brF.visible = false;
  const bl = [blF], br = [brF];
  const brake = [box(g, 0.20, 0.09, 0.06, 0xff2020, 0, 0.86, -1.05, lampGlowMat(0xff2020, 2.3))];
  brake[0].visible = false;

  /* Anatomically seated rider squarely on the saddle — hip-pivoted lean, hands locked on grips! */
  const rider = person(o.rider || 0x1e293b, { helmet: o.helmet === false ? 0 : (o.helmet || 0xdc2626), seated: 'moto' });
  rider.position.set(0, 0.10, -0.24);
  rider.scale.setScalar(0.84);
  g.add(rider);

  let pillion = null;
  if (o.pillion) {
    pillion = person(o.pillionCol || 0x229954, { helmet: o.pillionHelmet === false ? 0 : 0xf59e0b, kid: o.pillionKid, seated: 'pillion' });
    pillion.position.set(0, 0.22, -0.62);
    pillion.scale.setScalar(o.pillionKid ? 0.64 : 0.82);
    g.add(pillion);
  }
  g.userData = { rider, pillion, bl, br, brake };
  return g;
}

export function moped(o = {}) {
  const g = new THREE.Group();
  const bodyCol = o.col || 0x2b9ed8;
  const paint = carPaint(bodyCol);
  const cream = carPaint(0xf1efe8, { roughness: 0.28, clearcoat: 0.75 });
  const trim = darkTrimMat();
  const chrome = chromeMat();
  const steel = matteMetal(0x475569);

  addContactShadow(g, 0.82, 2.05, 0, 0, 0.72);
  wheel(g, 0, 0.26, 0.62, 0.26, 0.10);
  wheel(g, 0, 0.26, -0.62, 0.26, 0.10);

  /* Classic Vietnamese 50cc Cub step-through body + cream leg-shield apron */
  const bodyGeo = sharedGeo('mopedBodyV2', () => {
    const pts = [
      [-0.64, 0.34], [0.46, 0.30], [0.58, 0.62], [0.44, 0.68],
      [0.24, 0.42], [-0.08, 0.44], [-0.70, 0.62], [-0.76, 0.48]
    ];
    const geo = buildExtrudedProfile(pts, 0.28, 0.035);
    geo.rotateY(-PI / 2);
    return geo;
  });
  const bodyMesh = new THREE.Mesh(bodyGeo, paint);
  bodyMesh.position.set(0, 0.48, 0); bodyMesh.castShadow = true; g.add(bodyMesh);
  rbox(g, 0.36, 0.44, 0.08, 0xf1efe8, 0, 0.54, 0.38, 0.03, cream);
  rbox(g, 0.22, 0.18, 0.40, 0x334155, 0, 0.30, -0.26, 0.03, steel);
  [-0.12, 0.12].forEach(x => cyl(g, 0.02, 0.02, 0.32, 0xd1d5db, x, 0.44, -0.56, 0.22, 0, chrome, 8));
  cyl(g, 0.038, 0.044, 0.66, 0xd8dee6, 0.17, 0.28, -0.32, PI / 2 - 0.10, 0, chrome, 8);

  /* Saddle + rear chrome luggage rack */
  rbox(g, 0.27, 0.11, 0.52, 0x1f2228, 0, 0.72, -0.18, 0.04, fabricMat(0x1f2228));
  rbox(g, 0.26, 0.04, 0.30, 0xd8dee6, 0, 0.68, -0.60, 0.015, chrome);
  /* Fork, handlebars, front fender, wire basket & round headlamp */
  [-0.07, 0.07].forEach(x => cyl(g, 0.018, 0.020, 0.68, 0xd8dee6, x, 0.64, 0.52, -0.26, 0, chrome, 8));
  cyl(g, 0.018, 0.018, 0.56, 0x222, 0, 0.94, 0.42, 0, PI / 2, trim, 8);
  [-0.25, 0.25].forEach(x => cyl(g, 0.024, 0.024, 0.12, 0x16181d, x, 0.94, 0.42, 0, PI / 2, rubberMat(), 8));
  rbox(g, 0.30, 0.20, 0.22, 0x334155, 0, 0.80, 0.62, 0.03, steel);
  cyl(g, 0.072, 0.068, 0.09, 0xd8dee6, 0, 0.92, 0.51, PI / 2, 0, chrome, 12);
  sph(g, 0.062, 0xfff8cc, 0, 0.92, 0.55, lampGlowMat(0xfff8cc, 1.4));
  box(g, 0.12, 0.08, 0.04, 0xdc2626, 0, 0.58, -0.76, lampGlowMat(0xdc2626, 0.9));

  const rider = person(o.rider || 0x2a9d4a, { helmet: o.helmet === false ? 0 : (o.helmet || 0x38bdf8), seated: 'moto' });
  rider.position.set(0, 0.08, -0.18); rider.scale.setScalar(0.76);
  g.add(rider);
  g.userData = { rider };
  return g;
}

/* Authentic Vietnamese 3-wheel cargo motorcycle (Xe mô tô 3 bánh / ba gác máy — true 1+2 wheel layout) */
export function moto3(o = {}) {
  const g = new THREE.Group();
  const bodyCol = o.col || 0x1d4ed8;
  const bedCol = o.bed || 0x1e40af;
  const paint = carPaint(bodyCol, { roughness: 0.22, clearcoat: 0.9 });
  const bedMat = corrugatedMat(bedCol, 4, 1);
  const bedFrame = carPaint(bedCol, { roughness: 0.32, clearcoat: 0.55 });
  const steel = matteMetal(0x334155, 0.45);
  const chrome = chromeMat();
  const trim = darkTrimMat();
  const seatMat = fabricMat(0x181a20);

  addContactShadow(g, 1.56, 3.15, 0, -0.08, 0.80);

  /* True 3-wheel layout: 1 front motorcycle wheel + 2 heavy rear cargo wheels on differential axle */
  wheel(g, 0, 0.33, 1.12, 0.33, 0.13);
  wheel(g, -0.68, 0.34, -0.86, 0.34, 0.18);
  wheel(g, 0.68, 0.34, -0.86, 0.34, 0.18);
  cyl(g, 0.05, 0.05, 1.38, 0x334155, 0, 0.34, -0.86, 0, PI / 2, steel, 10);
  sph(g, 0.13, 0x334155, 0, 0.34, -0.86, steel); /* rear differential */
  [-0.50, 0.50].forEach(x => box(g, 0.08, 0.07, 0.78, 0x1f2937, x, 0.45, -0.86, trim)); /* leaf springs */

  /* Heavy steel ladder chassis connecting front neck to rear cargo bed */
  [-0.22, 0.22].forEach(x => box(g, 0.07, 0.09, 2.25, 0x1f2937, x, 0.50, -0.35, steel));
  rbox(g, 0.32, 0.32, 0.44, 0x475569, 0, 0.54, 0.46, 0.04, steel); /* 200cc engine block */
  cyl(g, 0.036, 0.042, 0.88, 0xd8dee6, 0.24, 0.42, 0.05, PI / 2, 0, chrome, 10); /* exhaust */

  /* Front forks, mudguard, classic round chrome headlamp, turn signals, handlebars, fuel tank & saddle */
  [-0.10, 0.10].forEach(x => {
    cyl(g, 0.026, 0.024, 0.86, 0xd8dee6, x, 0.72, 0.96, -0.34, 0, chrome, 10);
  });
  const fend = new THREE.Mesh(sharedGeo('m3Fend', () => {
    const tg = new THREE.TorusGeometry(0.36, 0.052, 6, 14, PI * 0.52);
    tg.rotateY(PI / 2); return tg;
  }), paint);
  fend.position.set(0, 0.33, 1.12); fend.rotation.x = -0.38; g.add(fend);
  cyl(g, 0.095, 0.085, 0.14, 0xd8dee6, 0, 0.96, 1.04, PI / 2, 0, chrome, 14);
  sph(g, 0.082, 0xfff8d6, 0, 0.96, 1.10, lampGlowMat(0xfff8d6, 1.65));
  [-0.22, 0.22].forEach(x => sph(g, 0.042, 0xf59e0b, x, 0.95, 1.02, lampGlowMat(0xf59e0b, 0.8)));
  /* Handlebar & mirrors */
  cyl(g, 0.018, 0.018, 0.70, 0xd8dee6, 0, 1.08, 0.78, 0, PI / 2, chrome, 8);
  [-0.32, 0.32].forEach(x => {
    cyl(g, 0.026, 0.026, 0.14, 0x14161b, x, 1.08, 0.78, 0, PI / 2, rubberMat(), 8);
    cyl(g, 0.010, 0.010, 0.20, 0x334155, x * 0.78, 1.18, 0.80, 0, x > 0 ? -0.36 : 0.36, trim, 6);
    rbox(g, 0.12, 0.07, 0.03, 0x181a20, x * 0.95, 1.27, 0.80, 0.01, trim);
  });
  /* Teardrop fuel tank + rider bench saddle */
  rbox(g, 0.34, 0.24, 0.48, bodyCol, 0, 0.88, 0.56, 0.07, paint);
  cyl(g, 0.045, 0.045, 0.025, 0xd8dee6, 0, 1.01, 0.62, 0, 0, chrome, 12);
  rbox(g, 0.40, 0.12, 0.46, 0x181a20, 0, 0.82, 0.12, 0.04, seatMat);
  /* Footboards */
  [-0.26, 0.26].forEach(x => box(g, 0.16, 0.03, 0.36, 0x334155, x, 0.36, 0.40, steel));

  /* Ribbed steel drop-side cargo bed + headache rack + rear safety trim & plate */
  box(g, 1.38, 0.08, 1.56, 0x262b33, 0, 0.60, -0.90, steel); /* bed floor */
  /* Left, right, front & rear corrugated drop-side panels */
  [-0.66, 0.66].forEach(x => {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.48, 1.56), bedMat);
    side.position.set(x, 0.88, -0.90); side.castShadow = true; g.add(side);
    box(g, 0.075, 0.045, 1.58, bedCol, x, 1.13, -0.90, bedFrame);
  });
  const frontW = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.52, 0.06), bedMat);
  frontW.position.set(0, 0.90, -0.14); frontW.castShadow = true; g.add(frontW);
  const rearW = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.48, 0.06), bedMat);
  rearW.position.set(0, 0.88, -1.66); rearW.castShadow = true; g.add(rearW);
  /* Tubular steel headache rack behind rider */
  [-0.62, 0.62].forEach(x => cyl(g, 0.022, 0.022, 0.64, 0x1e293b, x, 1.40, -0.15, 0, 0, steel, 8));
  box(g, 1.28, 0.045, 0.045, 0x1e293b, 0, 1.70, -0.15, steel);
  box(g, 1.28, 0.035, 0.035, 0x1e293b, 0, 1.44, -0.15, steel);
  /* Rear safety reflector strip, taillights & license plate */
  box(g, 1.28, 0.07, 0.03, 0xfacc15, 0, 0.66, -1.70, lampGlowMat(0xfacc15, 0.45));
  [-0.50, 0.50].forEach(x => box(g, 0.22, 0.09, 0.05, 0xdc2626, x, 0.54, -1.68, lampGlowMat(0xdc2626, 1.25)));
  addLicensePlate(g, '29BA-108', 0, 0.52, -1.70, PI, 0.28, 0.16);

  /* Indicators & brake lights */
  const indMat = lampGlowMat(0xffaa00, 1.8);
  const bl = [sph(g, 0.06, 0xffaa00, 0.58, 0.54, -1.70, indMat), sph(g, 0.055, 0xffaa00, 0.24, 0.96, 1.06, indMat)];
  const br = [sph(g, 0.06, 0xffaa00, -0.58, 0.54, -1.70, indMat), sph(g, 0.055, 0xffaa00, -0.24, 0.96, 1.06, indMat)];
  bl.concat(br).forEach(m => { m.visible = false; });
  const brake = [-0.50, 0.50].map(x => { const b = box(g, 0.24, 0.11, 0.06, 0xff2020, x, 0.54, -1.71, lampGlowMat(0xff2020, 2.2)); b.visible = false; return b; });

  /* Seated rider gripping handlebars */
  const rider = person(o.rider || 0x334155, { helmet: o.helmet === false ? 0 : (o.helmet || 0x2563eb), seated: 'moto' });
  rider.position.set(0, 0.14, 0.12);
  rider.scale.setScalar(0.84);
  g.add(rider);
  g.userData = { rider, bl, br, brake };
  return g;
}

/* Classic Vietnamese Xe Lam (3-wheel Lambretta passenger cab — iconic green & cream two-tone) */
export function xelam(o = {}) {
  const g = new THREE.Group();
  const lowPaint = carPaint(o.col || 0x1f7a5c, { roughness: 0.22, clearcoat: 0.92 });
  const creamPaint = carPaint(0xf3efe4, { roughness: 0.26, clearcoat: 0.80 });
  const roofPaint = carPaint(0xe2e8f0, { roughness: 0.30, clearcoat: 0.72 });
  const glass = autoGlass(0x1e3a5f, 0.62);
  const chrome = chromeMat();
  const trim = darkTrimMat();
  const steel = matteMetal(0x475569, 0.40);
  const benchMat = fabricMat(0x7c2d12);

  addContactShadow(g, 1.62, 3.15, 0, -0.04, 0.82);

  /* 1 front wheel + 2 rear wheels */
  wheel(g, 0, 0.30, 1.12, 0.30, 0.14);
  wheel(g, -0.66, 0.31, -0.82, 0.31, 0.16);
  wheel(g, 0.66, 0.31, -0.82, 0.31, 0.16);

  /* Sculpted vintage rounded front nose cowl + mudguard + chrome badge + central round headlamp */
  rbox(g, 1.24, 0.86, 0.58, 0x1f7a5c, 0, 0.80, 0.98, 0.14, lowPaint);
  rbox(g, 1.26, 0.12, 0.12, 0xd8dee6, 0, 0.44, 1.30, 0.04, chrome); /* chrome front bumper */
  rbox(g, 0.38, 0.26, 0.40, 0x1f7a5c, 0, 0.54, 1.16, 0.08, lowPaint); /* front fender skirt */
  cyl(g, 0.115, 0.105, 0.10, 0xd8dee6, 0, 0.86, 1.28, PI / 2, 0, chrome, 16);
  sph(g, 0.098, 0xfff8d6, 0, 0.86, 1.32, lampGlowMat(0xfff8d6, 1.65));
  [-0.44, 0.44].forEach(x => sph(g, 0.052, 0xf59e0b, x, 0.82, 1.26, lampGlowMat(0xf59e0b, 0.9)));
  /* Cream waist band wrapping around cab nose */
  rbox(g, 1.26, 0.14, 0.54, 0xf3efe4, 0, 1.12, 0.96, 0.03, creamPaint);

  /* Driver cab windshield frame, glass, wiper, mirrors & roof visor */
  const ws = rbox(g, 1.14, 0.58, 0.05, 0x1e3a5f, 0, 1.50, 1.12, 0.02, glass);
  ws.rotation.x = -0.18;
  [-0.58, 0.58].forEach(x => {
    cyl(g, 0.028, 0.028, 0.66, 0xf3efe4, x, 1.48, 1.10, -0.18, 0, creamPaint, 8);
    rbox(g, 0.05, 0.14, 0.08, 0x181a20, x * 1.14, 1.48, 1.16, 0.015, trim);
  });
  box(g, 0.26, 0.02, 0.02, 0x111827, 0.06, 1.32, 1.18, trim); /* wiper */
  /* Floorboard + rear passenger cabin lower body (two-tone green + cream trim) */
  rbox(g, 1.36, 0.16, 2.38, 0x1f2937, 0, 0.46, -0.18, 0.04, steel);
  [-0.64, 0.64].forEach(x => {
    rbox(g, 0.08, 0.54, 1.72, 0x1f7a5c, x, 0.80, -0.52, 0.03, lowPaint);
    rbox(g, 0.09, 0.14, 1.72, 0xf3efe4, x, 1.10, -0.52, 0.02, creamPaint);
    /* Semi-open side pillars + grab poles */
    [-1.30, -0.45, 0.30].forEach(z => cyl(g, 0.026, 0.026, 0.72, 0xf3efe4, x, 1.48, z, 0, 0, creamPaint, 8));
  });
  /* Cab-to-passenger partition bulkhead */
  rbox(g, 1.24, 0.66, 0.08, 0xf3efe4, 0, 0.86, 0.26, 0.02, creamPaint);
  /* Facing wooden/padded longitudinal passenger benches inside open cabin */
  [-0.44, 0.44].forEach(x => {
    rbox(g, 0.32, 0.10, 1.46, 0x7c2d12, x, 0.74, -0.58, 0.03, benchMat);
    rbox(g, 0.08, 0.30, 1.46, 0x7c2d12, x + (x > 0 ? 0.14 : -0.14), 0.92, -0.58, 0.02, benchMat);
  });
  /* Rounded cabin roof + chrome luggage rack */
  rbox(g, 1.38, 0.14, 2.46, 0xe2e8f0, 0, 1.84, -0.14, 0.06, roofPaint);
  [-0.52, 0.52].forEach(x => cyl(g, 0.016, 0.016, 1.48, 0xd8dee6, x, 1.98, -0.44, PI / 2, 0, chrome, 6));
  [-1.15, 0.28].forEach(z => cyl(g, 0.016, 0.016, 1.06, 0xd8dee6, 0, 1.98, z, 0, PI / 2, chrome, 6));
  /* Rear panel, step bumper, taillights & plate */
  [-0.50, 0.50].forEach(x => box(g, 0.20, 0.09, 0.05, 0xdc2626, x, 0.62, -1.39, lampGlowMat(0xdc2626, 1.25)));
  rbox(g, 1.34, 0.08, 0.14, 0xd8dee6, 0, 0.42, -1.42, 0.03, chrome);
  addLicensePlate(g, '51LA-039', 0, 0.52, -1.41, PI, 0.28, 0.16);

  /* Driver seated inside front cab holding handlebar */
  cyl(g, 0.018, 0.018, 0.56, 0x1e293b, 0, 1.04, 0.88, 0, PI / 2, trim, 8);
  const driver = person(o.rider || 0x2563eb, { cap: 0x334155, seated: 'bench' });
  driver.position.set(0, 0.14, 0.44);
  driver.scale.setScalar(0.80);
  g.add(driver);
  g.userData = { rider: driver };
  return g;
}

/* Classic Vietnamese Xe Xích Lô Máy / Xe Lôi Máy (2-wheel front passenger carriage + motorized rear bike drive) */
export function xeloimay(o = {}) {
  const g = new THREE.Group();
  const tubPaint = carPaint(o.col || 0xc2410c, { roughness: 0.24, clearcoat: 0.88 });
  const hoodMat = fabricMat(0x1e3a5f);
  const seatMat = fabricMat(0x7f1d1d);
  const woodMat = plasterMat(0x9a6b3f);
  const chrome = chromeMat();
  const trim = darkTrimMat();
  const steel = matteMetal(0x374151, 0.42);

  addContactShadow(g, 1.52, 2.75, 0, 0.02, 0.78);

  /* 2 front alloy/spoked carriage wheels + 1 heavier motorized rear drive wheel */
  wheel(g, -0.62, 0.34, 0.66, 0.34, 0.11);
  wheel(g, 0.62, 0.34, 0.66, 0.34, 0.11);
  wheel(g, 0, 0.33, -0.94, 0.33, 0.15);

  /* Tubular steel chassis connecting front passenger tub to rear engine cradle */
  cyl(g, 0.032, 0.032, 1.24, 0x1f2937, 0, 0.34, 0.66, 0, PI / 2, steel, 8);
  [-0.22, 0.22].forEach(x => cyl(g, 0.024, 0.024, 1.55, 0x1f2937, x, 0.48, -0.14, PI / 2, 0, steel, 8));

  /* Sculpted front passenger carriage (orange-terracotta tub, curved fenders, wooden footboard, quilted seat) */
  rbox(g, 1.04, 0.42, 0.96, 0xc2410c, 0, 0.66, 0.64, 0.08, tubPaint);
  rbox(g, 1.00, 0.06, 0.50, 0x9a6b3f, 0, 0.46, 1.12, 0.02, woodMat); /* wooden footboard */
  /* Plush seat cushion & padded backrest facing forward */
  rbox(g, 0.92, 0.14, 0.54, 0x7f1d1d, 0, 0.88, 0.60, 0.05, seatMat);
  rbox(g, 0.92, 0.48, 0.16, 0x7f1d1d, 0, 1.12, 0.26, 0.05, seatMat);
  /* Arched mudguards over front wheels + dual front chrome headlights */
  [-0.62, 0.62].forEach(x => {
    const fg = new THREE.Mesh(sharedGeo('xlmFend', () => {
      const tg = new THREE.TorusGeometry(0.37, 0.046, 6, 14, PI * 0.56);
      tg.rotateY(PI / 2); return tg;
    }), tubPaint);
    fg.position.set(x, 0.34, 0.66); fg.rotation.x = -0.35; g.add(fg);
    cyl(g, 0.062, 0.055, 0.09, 0xd8dee6, x * 0.72, 0.74, 1.14, PI / 2, 0, chrome, 12);
    sph(g, 0.052, 0xfff8d6, x * 0.72, 0.74, 1.18, lampGlowMat(0xfff8d6, 1.5));
  });
  /* Curved folding canvas canopy with chrome side bows */
  const canopy = new THREE.Mesh(sharedGeo('xlmCanopy', () => new THREE.CylinderGeometry(0.54, 0.54, 0.90, 14, 1, true, -PI * 0.48, PI * 0.96)), hoodMat);
  canopy.rotation.z = PI / 2; canopy.rotation.y = PI / 2;
  canopy.scale.set(1.0, 1.16, 0.72);
  canopy.position.set(0, 1.38, 0.52); canopy.castShadow = true; g.add(canopy);
  [-0.50, 0.50].forEach(x => {
    cyl(g, 0.015, 0.015, 0.82, 0xd8dee6, x, 1.16, 0.24, 0.18, 0, chrome, 6);
    cyl(g, 0.014, 0.014, 0.68, 0xd8dee6, x, 1.24, 0.64, -0.32, 0, chrome, 6);
  });

  /* Rear motorized drive unit: engine block, cooling fins, fuel tank, exhaust muffler, saddle & handlebars */
  rbox(g, 0.30, 0.28, 0.42, 0x475569, 0, 0.48, -0.42, 0.04, steel);
  cyl(g, 0.036, 0.044, 0.74, 0xd8dee6, 0.20, 0.38, -0.68, PI / 2 - 0.14, 0, chrome, 10);
  rbox(g, 0.28, 0.18, 0.38, 0xb45309, 0, 0.82, -0.22, 0.05, carPaint(0xb45309));
  rbox(g, 0.30, 0.10, 0.42, 0x181a20, 0, 0.84, -0.64, 0.04, fabricMat(0x181a20));
  cyl(g, 0.018, 0.018, 0.66, 0xd8dee6, 0, 1.12, -0.02, 0, PI / 2, chrome, 8);
  [-0.30, 0.30].forEach(x => cyl(g, 0.024, 0.024, 0.12, 0x14161b, x, 1.12, -0.02, 0, PI / 2, rubberMat(), 8));
  box(g, 0.14, 0.07, 0.04, 0xdc2626, 0, 0.72, -1.26, lampGlowMat(0xdc2626, 1.2));

  /* Seated helmeted driver riding behind the passenger carriage */
  const rider = person(o.rider || 0x4338ca, { helmet: o.helmet === false ? 0 : (o.helmet || 0xf59e0b), seated: 'moto' });
  rider.position.set(0, 0.14, -0.64);
  rider.scale.setScalar(0.84);
  g.add(rider);
  g.userData = { rider };
  return g;
}

export function bike(col = 0x2a9d4a) {
  const g = new THREE.Group();
  const frameMat = carPaint(col);
  const trim = darkTrimMat();
  const chrome = chromeMat();
  addContactShadow(g, 0.62, 1.88, 0, 0, 0.60);
  /* Thin spoked bicycle wheels */
  [-0.64, 0.64].forEach(z => {
    const tire = new THREE.Mesh(sharedGeo('bikeTire', () => { const t = new THREE.TorusGeometry(0.32, 0.032, 8, 22); t.rotateY(PI / 2); return t; }), rubberMat());
    tire.position.set(0, 0.32, z); tire.castShadow = true; g.add(tire);
    const rim = new THREE.Mesh(sharedGeo('bikeRim', () => { const t = new THREE.TorusGeometry(0.285, 0.015, 6, 20); t.rotateY(PI / 2); return t; }), chrome);
    rim.position.set(0, 0.32, z); g.add(rim);
    for (let i = 0; i < 4; i++) {
      const sp = new THREE.Mesh(sharedGeo('bikeSpk', () => new THREE.CylinderGeometry(0.006, 0.006, 0.56, 4)), chrome);
      sp.position.set(0, 0.32, z); sp.rotation.x = (i * PI) / 4; g.add(sp);
    }
  });
  /* Tubular diamond frame */
  cyl(g, 0.022, 0.022, 0.72, col, 0, 0.62, 0.02, PI / 2, 0, frameMat, 8);
  cyl(g, 0.022, 0.022, 0.66, col, 0, 0.56, -0.22, -0.3, 0, frameMat, 8);
  cyl(g, 0.022, 0.022, 0.74, col, 0, 0.66, 0.54, -0.25, 0, frameMat, 8);
  cyl(g, 0.016, 0.016, 0.52, 0x222, 0, 0.98, 0.44, 0, PI / 2, trim, 8);
  rbox(g, 0.16, 0.07, 0.28, 0x1f2228, 0, 0.86, -0.28, 0.03, trim);
  /* Cyclist */
  const rider = person(0xe67e22, { seated: 'moto', helmet: 0 });
  rider.position.set(0, 0.16, -0.24); rider.scale.setScalar(0.80);
  g.add(rider); g.userData = { rider }; return g;
}

/* Authentic Vietnamese Pedal Cyclo (Xe xích lô đạp — spoked wheels, curved carriage, folding ribbed canopy, pedaling driver) */
export function xichlo(o = {}) {
  const g = new THREE.Group();
  const bodyPaint = carPaint(o.col || 0x9f2b1c, { roughness: 0.26, clearcoat: 0.85 });
  const goldTrim = carPaint(0xd97706, { roughness: 0.30, metalness: 0.45 });
  const seatMat = fabricMat(0x7f1d1d);
  const hoodMat = fabricMat(0x1d3557);
  const woodMat = plasterMat(0x9a6b3f);
  const chrome = chromeMat();
  const trim = darkTrimMat();
  const rub = rubberMat();

  addContactShadow(g, 1.38, 2.52, 0, 0.02, 0.72);

  /* Helper for large thin spoked cyclo wheels */
  const spokedW = (x, y, z, r) => {
    const wg = new THREE.Group(); wg.position.set(x, y, z); g.add(wg);
    const tire = new THREE.Mesh(sharedGeo('cycTire_' + r, () => { const t = new THREE.TorusGeometry(r, 0.034, 8, 24); t.rotateY(PI / 2); return t; }), rub);
    tire.castShadow = true; wg.add(tire);
    const rim = new THREE.Mesh(sharedGeo('cycRim_' + r, () => { const t = new THREE.TorusGeometry(r - 0.032, 0.016, 6, 22); t.rotateY(PI / 2); return t; }), chrome);
    wg.add(rim);
    cyl(wg, 0.038, 0.038, 0.08, 0xd8dee6, 0, 0, 0, 0, PI / 2, chrome, 10);
    for (let i = 0; i < 6; i++) {
      const sp = new THREE.Mesh(sharedGeo('cycSpk_' + r, () => new THREE.CylinderGeometry(0.006, 0.006, (r - 0.035) * 2, 4)), chrome);
      sp.rotation.x = (i * PI) / 6; wg.add(sp);
    }
  };
  spokedW(-0.58, 0.36, 0.62, 0.36);
  spokedW(0.58, 0.36, 0.62, 0.36);
  spokedW(0, 0.33, -0.88, 0.33);

  /* Slim tubular steel chassis, front leaf springs & rear bicycle fork + chainstay + crankset */
  cyl(g, 0.024, 0.024, 1.16, 0x1f2937, 0, 0.36, 0.62, 0, PI / 2, trim, 8);
  [-0.24, 0.24].forEach(x => cyl(g, 0.020, 0.020, 1.10, 0x1f2937, x, 0.50, 0.05, PI / 2, 0, trim, 8));
  cyl(g, 0.022, 0.022, 0.92, 0x9f2b1c, 0, 0.52, -0.44, PI / 2 + 0.14, 0, bodyPaint, 8);
  cyl(g, 0.020, 0.020, 0.64, 0x9f2b1c, 0, 0.68, -0.52, -0.26, 0, bodyPaint, 8);
  cyl(g, 0.10, 0.10, 0.03, 0xd8dee6, 0.07, 0.36, -0.34, 0, PI / 2, chrome, 12); /* chainring */

  /* Sculpted traditional Vietnamese cyclo passenger tub with gold pinstripe & wooden footboard */
  rbox(g, 0.96, 0.38, 0.88, 0x9f2b1c, 0, 0.66, 0.60, 0.09, bodyPaint);
  box(g, 0.98, 0.035, 0.86, 0xd97706, 0, 0.72, 0.60, goldTrim); /* decorative gold stripe */
  rbox(g, 0.92, 0.05, 0.44, 0x9a6b3f, 0, 0.48, 1.06, 0.02, woodMat); /* slatted wood footrest */
  /* Quilted crimson cushion + padded backrest + curved chrome armrests */
  rbox(g, 0.84, 0.13, 0.50, 0x7f1d1d, 0, 0.86, 0.56, 0.05, seatMat);
  rbox(g, 0.84, 0.46, 0.16, 0x7f1d1d, 0, 1.08, 0.24, 0.05, seatMat);
  [-0.48, 0.48].forEach(x => {
    cyl(g, 0.015, 0.015, 0.58, 0xd8dee6, x, 0.96, 0.56, PI / 2, 0, chrome, 6);
    const fg = new THREE.Mesh(sharedGeo('cycFend', () => {
      const tg = new THREE.TorusGeometry(0.39, 0.034, 6, 14, PI * 0.54);
      tg.rotateY(PI / 2); return tg;
    }), bodyPaint);
    fg.position.set(x > 0 ? 0.58 : -0.58, 0.36, 0.62); fg.rotation.x = -0.36; g.add(fg);
  });

  /* Arched pleated folding canvas hood with 3 chrome curved bows */
  const canopy = new THREE.Mesh(sharedGeo('cycCanopy', () => new THREE.CylinderGeometry(0.50, 0.50, 0.84, 14, 1, true, -PI * 0.48, PI * 0.96)), hoodMat);
  canopy.rotation.z = PI / 2; canopy.rotation.y = PI / 2;
  canopy.scale.set(1.0, 1.12, 0.74);
  canopy.position.set(0, 1.36, 0.46); canopy.castShadow = true; g.add(canopy);
  [-0.46, 0.46].forEach(x => {
    cyl(g, 0.013, 0.013, 0.78, 0xd8dee6, x, 1.14, 0.22, 0.16, 0, chrome, 6);
    cyl(g, 0.012, 0.012, 0.62, 0xd8dee6, x, 1.24, 0.58, -0.34, 0, chrome, 6);
  });

  /* Cyclo bicycle saddle + swept handlebar behind the hood */
  rbox(g, 0.20, 0.07, 0.28, 0x1f2228, 0, 0.94, -0.58, 0.03, trim);
  cyl(g, 0.016, 0.016, 0.58, 0xd8dee6, 0, 1.20, 0.04, 0, PI / 2, chrome, 8);
  [-0.26, 0.26].forEach(x => cyl(g, 0.022, 0.022, 0.11, 0x16181d, x, 1.20, 0.04, 0, PI / 2, rub, 8));

  /* Pedaling cyclo driver seated cleanly behind the canopy gripping the steering bar */
  const p = person(o.rider || 0x2b6cb0, { cap: 0xd6c7a9, seated: 'moto', helmet: 0 });
  p.position.set(0, 0.22, -0.56);
  p.scale.setScalar(0.84);
  g.add(p);
  g.userData = { rider: p };
  return g;
}

export function wheelchair() {
  const g = new THREE.Group();
  const chrome = chromeMat();
  const seatMat = fabricMat(0x1f2937);
  addContactShadow(g, 0.86, 1.12, 0, 0, 0.60);
  wheel(g, -0.36, 0.32, -0.06, 0.32, 0.06);
  wheel(g, 0.36, 0.32, -0.06, 0.32, 0.06);
  wheel(g, -0.28, 0.11, 0.36, 0.11, 0.05);
  wheel(g, 0.28, 0.11, 0.36, 0.11, 0.05);
  rbox(g, 0.56, 0.08, 0.50, 0x1f2937, 0, 0.52, 0.04, 0.02, seatMat);
  rbox(g, 0.56, 0.56, 0.08, 0x1f2937, 0, 0.80, -0.22, 0.02, seatMat);
  [-0.30, 0.30].forEach(x => cyl(g, 0.018, 0.018, 0.44, 0xd1d5db, x, 0.72, 0.02, PI / 2, 0, chrome, 6));
  const p = person(0x6b7280); p.position.set(0, 0.12, 0.04); p.scale.setScalar(0.76);
  p.userData.legL.rotation.x = p.userData.legR.rotation.x = -1.35;
  g.add(p); return g;
}

/* ================= SCULPTED COW ================= */
export function cow() {
  const g = new THREE.Group();
  const coat = fabricMat(0x8c5c34);
  const patch = fabricMat(0xf5efe6);
  const dark = darkTrimMat();
  const horn = plasterMat(0xefe4cc);
  addContactShadow(g, 1.15, 2.05, 0, 0, 0.70);
  /* Sculpted organic barrel torso */
  const body = new THREE.Mesh(sharedGeo('cowBody', () => new THREE.CapsuleGeometry(0.42, 0.92, 8, 16)), coat);
  body.rotation.x = PI / 2; body.scale.set(0.92, 1.0, 1.05); body.position.set(0, 0.96, 0); body.castShadow = true; g.add(body);
  /* Natural white dairy patch */
  const pt = new THREE.Mesh(sharedGeo('cowPatch', () => new THREE.SphereGeometry(0.36, 12, 10)), patch);
  pt.scale.set(1.12, 0.85, 0.95); pt.position.set(0, 1.00, 0.06); g.add(pt);
  /* Neck, sculpted head, muzzle, ears & curved horns */
  cyl(g, 0.24, 0.30, 0.46, 0x8c5c34, 0, 1.12, 0.74, 0.55, 0, coat, 12);
  rbox(g, 0.36, 0.34, 0.44, 0x7c4e2a, 0, 1.24, 1.04, 0.10, coat);
  rbox(g, 0.28, 0.20, 0.18, 0xe8c3b0, 0, 1.16, 1.28, 0.06, skinMat(0xe5bca6));
  [-0.22, 0.22].forEach(x => {
    sph(g, 0.075, 0x7c4e2a, x, 1.32, 0.96, coat);
    const h = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.24, 8), horn);
    h.position.set(x * 0.78, 1.46, 0.98); h.rotation.z = x > 0 ? -0.48 : 0.48; g.add(h);
  });
  /* 4 tapered legs with dark hooves */
  [[-0.26, 0.56], [0.26, 0.56], [-0.26, -0.56], [0.26, -0.56]].forEach(([x, z]) => {
    cyl(g, 0.085, 0.058, 0.72, 0x7c4e2a, x, 0.42, z, 0, 0, coat, 10);
    cyl(g, 0.062, 0.072, 0.10, 0x1e1b18, x, 0.05, z, 0, 0, dark, 10);
  });
  /* Tail with dark tuft */
  cyl(g, 0.022, 0.015, 0.62, 0x7c4e2a, 0, 0.78, -0.88, -0.22, 0, coat, 6);
  sph(g, 0.055, 0x261d17, 0, 0.48, -0.96, dark);
  return g;
}

/* ================= REALISTIC TREES, ARCHITECTURAL BUILDINGS & STREET PROPS ================= */
export function tree(g, x, z, s = 1) {
  const t = new THREE.Group(); t.position.set(x, 0, z);
  const bMat = barkMat(0x5c3e24);
  const f1 = foliageMat(0x2f7d36);
  const f2 = foliageMat(0x3f9142);
  const f3 = foliageMat(0x23632a);

  /* Soft ground tree shadow */
  addContactShadow(t, 3.6, 3.6, 0, 0, 0.48);

  /* Tapered bark-textured trunk with flared root base & 3 structural branches */
  cyl(t, 0.19, 0.32, 2.35, 0x5c3e24, 0, 1.15, 0, 0, 0, bMat, 10);
  [[-0.36, 0.35, 0.25, -0.55], [0.38, -0.25, -0.32, 0.52], [-0.15, -0.38, 0.45, -0.28]].forEach(([bx, bz, rx, rz]) => {
    cyl(t, 0.07, 0.13, 1.25, 0x5c3e24, bx, 2.25, bz, rx, rz, bMat, 8);
  });

  /* Organic multi-cluster foliage crown using irregular icosahedra (not toy spheres!) */
  const crownGeo = sharedGeo('leafCluster', () => new THREE.IcosahedronGeometry(1, 1));
  const puffs = [
    [0, 3.65, 0, 1.48, 1.18, 1.42, f1],
    [-0.95, 3.12, 0.55, 1.05, 0.88, 1.02, f2],
    [0.98, 3.22, -0.45, 1.12, 0.92, 1.08, f3],
    [0.42, 3.05, 0.88, 0.96, 0.82, 0.96, f2],
    [-0.58, 3.35, -0.82, 1.02, 0.86, 1.0, f3],
    [0.12, 4.35, 0.08, 0.98, 0.78, 0.95, f2]
  ];
  puffs.forEach(([px, py, pz, sx, sy, sz, mat]) => {
    const m = new THREE.Mesh(crownGeo, mat);
    m.position.set(px, py, pz);
    m.scale.set(sx, sy, sz);
    m.rotation.set(px * 0.7, pz * 1.1, py * 0.4);
    m.castShadow = true; m.receiveShadow = true;
    t.add(m);
  });

  t.scale.setScalar(s);
  g.add(t); return t;
}

export function building(g, x, z, w, h, d, col = 0xc8d2de) {
  const b = new THREE.Group(); b.position.set(x, 0, z);
  const floors = Math.max(2, Math.round(h / 2.6));
  const cols = Math.max(2, Math.round(w / 2.4));
  const fMat = officeFacadeMat(col, floors, cols);
  const trimMat = plasterMat(0xe2e8f0);
  const darkM = darkTrimMat();

  /* Main architectural body with procedural curtain-wall / framed window facade */
  const main = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), fMat);
  main.position.y = h / 2; main.castShadow = true; main.receiveShadow = true; b.add(main);

  /* Ground-floor lobby plinth & entrance canopy */
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, 1.4, d + 0.14), plasterMat(0x64748b));
  plinth.position.y = 0.70; plinth.receiveShadow = true; b.add(plinth);
  const lobbyGlass = new THREE.Mesh(new THREE.BoxGeometry(w * 0.56, 1.15, d + 0.18), autoGlass(0x1b344d, 0.86));
  lobbyGlass.position.y = 0.62; b.add(lobbyGlass);
  const awning = new THREE.Mesh(new THREE.BoxGeometry(w * 0.66, 0.14, d + 0.75), darkM);
  awning.position.y = 1.38; awning.castShadow = true; b.add(awning);

  /* Mid-height horizontal architectural cornice band */
  if (h >= 7) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 0.22, d + 0.16), trimMat);
    band.position.y = h * 0.52; b.add(band);
  }

  /* Rooftop parapet cornice + HVAC mechanical penthouse & stainless water tank */
  const para = new THREE.Mesh(new THREE.BoxGeometry(w + 0.28, 0.42, d + 0.28), trimMat);
  para.position.y = h + 0.18; para.castShadow = true; b.add(para);
  const pent = new THREE.Mesh(new THREE.BoxGeometry(w * 0.38, 1.15, d * 0.38), plasterMat(0xcbd5e1));
  pent.position.set(-w * 0.14, h + 0.75, -d * 0.1); pent.castShadow = true; b.add(pent);
  cyl(b, 0.36, 0.36, 1.05, 0xdbe2ea, w * 0.22, h + 0.90, d * 0.12, 0, PI / 2, chromeMat(), 12);

  g.add(b); return b;
}

export function lamp(g, x, z, rotY = 0) {
  const p = new THREE.Group(); p.position.set(x, 0, z); p.rotation.y = -rotY;
  const poleMat = matteMetal(0x94a3b8);
  const headMat = matteMetal(0x475569);
  /* Concrete anchor pedestal */
  cyl(p, 0.18, 0.22, 0.45, 0x9ca3af, 0, 0.225, 0, 0, 0, plasterMat(0x9ca3af), 10);
  /* Tapered galvanized steel mast */
  cyl(p, 0.055, 0.11, 5.45, 0x94a3b8, 0, 2.95, 0, 0, 0, poleMat, 12);
  /* Graceful angled cobra-head cantilever arm */
  cyl(p, 0.042, 0.052, 1.75, 0x94a3b8, 0.74, 5.82, 0, 0, -1.32, poleMat, 10);
  /* Sleek LED luminaire housing + glowing warm-white diffuser lens */
  rbox(p, 0.68, 0.12, 0.26, 0x475569, 1.56, 6.04, 0, 0.04, headMat);
  box(p, 0.50, 0.04, 0.18, 0xfff3c4, 1.56, 5.96, 0, lampGlowMat(0xfff3c4, 1.5));
  g.add(p); return p;
}

export function trafficLight(g, x, z, rotY = 0) {
  const t = new THREE.Group(); t.position.set(x, 0, z); t.rotation.y = rotY;
  const poleMat = matteMetal(0x64748b);
  const caseMat = darkTrimMat();
  cyl(t, 0.14, 0.18, 0.35, 0x94a3b8, 0, 0.175, 0, 0, 0, plasterMat(0x94a3b8), 10);
  cyl(t, 0.08, 0.10, 4.7, 0x64748b, 0, 2.52, 0, 0, 0, poleMat, 12);
  rbox(t, 0.56, 1.48, 0.44, 0x1b1e24, 0, 4.52, 0, 0.05, caseMat);
  const leds = [0xff2e2e, 0xffc60a, 0x22e066].map((c, i) => {
    const ly = 4.98 - i * 0.46;
    /* Sun hood visor above each signal lens */
    const hood = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.22, 14, 1, true, -PI * 0.55, PI * 1.1), caseMat);
    hood.rotation.x = PI / 2; hood.position.set(0, ly + 0.02, 0.28); t.add(hood);
    return sph(t, 0.16, c, 0, ly, 0.20, new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.1, roughness: 0.25 }));
  });
  t.userData = { leds, set(s) { leds.forEach((l, i) => { l.material.emissiveIntensity = (i === s) ? 2.8 : 0.06; }); } };
  g.add(t); return t;
}

export function sign(g, x, z, kind = 'ban', txt = '', rotY = 0, h = 3.2, sc = 1) {
  const p = new THREE.Group(); p.position.set(x, 0, z); p.rotation.y = rotY;
  /* Concrete footing + classic red-white striped Vietnamese sign pole */
  cyl(p, 0.12, 0.15, 0.22, 0x9ca3af, 0, 0.11, 0, 0, 0, plasterMat(0x9ca3af), 10);
  cyl(p, 0.048, 0.054, h, 0xf1f5f9, 0, h / 2, 0, 0, 0, carPaint(0xf1f5f9, { roughness: 0.45, metalness: 0.15 }), 12);
  for (let y = 0.45; y < h - 0.65; y += 0.56) {
    cyl(p, 0.052, 0.052, 0.24, 0xd32020, 0, y, 0, 0, 0, carPaint(0xd32020, { roughness: 0.45 }), 12);
  }
  const isSub = kind === 'sub';
  const isCmd = kind === 'cmd' || kind === 'blue';
  const isInfo = kind === 'info' || kind === 'rect';
  const drawTxt = txt || (kind === 'warn' ? '!' : isCmd ? '↑' : isInfo ? 'P' : isSub ? '500m' : '');
  const t = tex(256, isSub ? 160 : 256, (c, W, H) => {
    c.clearRect(0, 0, W, H);
    if (kind === 'ban' || kind === 'speed') {
      c.beginPath(); c.arc(W / 2, H / 2, 114, 0, PI * 2); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 26; c.strokeStyle = '#d32020'; c.stroke();
      if (kind === 'ban' && !txt) { c.beginPath(); c.moveTo(52, 52); c.lineTo(W - 52, H - 52); c.lineWidth = 22; c.stroke(); }
    } else if (kind === 'warn') {
      c.beginPath(); c.moveTo(W / 2, 16); c.lineTo(W - 18, H - 22); c.lineTo(18, H - 22); c.closePath(); c.fillStyle = '#ffd52e'; c.fill(); c.lineWidth = 22; c.strokeStyle = '#d32020'; c.stroke();
    } else if (isCmd) {
      c.beginPath(); c.arc(W / 2, H / 2, 114, 0, PI * 2); c.fillStyle = '#1560b8'; c.fill();
      c.strokeStyle = '#fff'; c.lineWidth = 10; c.stroke();
    } else if (isInfo) {
      c.fillStyle = '#1560b8'; c.fillRect(14, 14, W - 28, H - 28);
      c.strokeStyle = '#fff'; c.lineWidth = 10; c.strokeRect(22, 22, W - 44, H - 44);
    } else if (isSub) {
      c.fillStyle = '#ffffff'; c.fillRect(10, 10, W - 20, H - 20);
      c.strokeStyle = '#111827'; c.lineWidth = 12; c.strokeRect(16, 16, W - 32, H - 32);
    } else if (kind === 'stop') {
      c.beginPath(); for (let i = 0; i < 8; i++) { const a = PI / 8 + i * PI / 4; c[i ? 'lineTo' : 'moveTo'](W / 2 + Math.cos(a) * 116, H / 2 + Math.sin(a) * 116); } c.closePath(); c.fillStyle = '#d32020'; c.fill(); c.lineWidth = 10; c.strokeStyle = '#fff'; c.stroke();
    }
    if (drawTxt) {
      c.fillStyle = (isCmd || isInfo || kind === 'stop') ? '#fff' : '#111827';
      const fs = isSub ? (drawTxt.length > 5 ? 42 : 56) : (drawTxt.length > 4 ? 46 : drawTxt.length > 2 ? 72 : 108);
      c.font = `bold ${fs}px system-ui,sans-serif`;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      const ls = drawTxt.split('\n');
      ls.forEach((l, i) => c.fillText(l, W / 2, H / 2 + (kind === 'warn' ? 28 : 0) + (i - (ls.length - 1) / 2) * (fs * 0.9)));
    }
  });
  const fw = 1.25 * sc, fh = (isSub ? 0.78 : 1.25) * sc;
  const back = new THREE.Mesh(new THREE.PlaneGeometry(fw, fh), new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.45, color: 0x7c8490, metalness: 0.45, roughness: 0.5, side: THREE.DoubleSide }));
  back.position.set(0, h + 0.1, 0.032); p.add(back);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(fw, fh), new THREE.MeshBasicMaterial({ map: t, alphaTest: 0.45, transparent: true }));
  m.position.set(0, h + 0.1, 0.062); p.add(m);
  g.add(p); return p;
}

export function board(g, txt, x, y, z, w = 5.4, h = 1.6, bg = '#1560b8', fg = '#fff', rotY = 0) {
  const t = tex(1024, Math.round(1024 * h / w), (c, W, H) => {
    c.fillStyle = bg; c.fillRect(0, 0, W, H); c.strokeStyle = fg; c.lineWidth = 20; c.strokeRect(16, 16, W - 32, H - 32);
    c.fillStyle = fg; const ls = txt.split('\n'); let fs = Math.min(108, Math.floor(H / (ls.length * 1.45)));
    const chon = () => { c.font = `bold ${fs}px system-ui,sans-serif`; }; chon();
    const rong = Math.max(...ls.map(l => c.measureText(l).width));
    if (rong > W - 70) { fs = Math.floor(fs * (W - 70) / rong); chon(); }
    c.textAlign = 'center'; c.textBaseline = 'middle';
    ls.forEach((l, i) => c.fillText(l, W / 2, H / 2 + (i - (ls.length - 1) / 2) * fs * 1.25));
  });
  /* hai mặt riêng (không dùng DoubleSide) để nhìn từ phía sau chữ không bị ngược */
  const geo = new THREE.PlaneGeometry(w, h), mat = new THREE.MeshBasicMaterial({ map: t });
  const m = new THREE.Mesh(geo, mat), sau = new THREE.Mesh(geo, mat);
  sau.rotation.y = PI; sau.position.z = -0.012; m.add(sau);
  m.position.set(x, y, z); m.rotation.y = rotY; g.add(m); return m;
}

export function glow(g, w, l, x, z, col = 0x2ee59d, y = 0.06) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l), bas(col, { side: THREE.DoubleSide, transparent: true, opacity: 0.34, depthWrite: false }));
  m.rotation.x = -PI / 2; m.position.set(x, y, z); g.add(m); return m;
}
export function ring(g, x, z, r = 1.6, col = 0x2ee59d, y = 0.06) {
  const m = new THREE.Mesh(new THREE.RingGeometry(r * 0.76, r, 36), bas(col, { side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false }));
  m.rotation.x = -PI / 2; m.position.set(x, y, z); g.add(m); return m;
}
const _LAB_STYLES = {
  ok: ['rgba(20, 128, 62, 0.94)', '#ffffff', 'rgba(134, 239, 172, 0.9)'],
  no: ['rgba(185, 28, 28, 0.94)', '#ffffff', 'rgba(252, 165, 165, 0.9)'],
  warn: ['rgba(202, 138, 4, 0.95)', '#111827', 'rgba(254, 240, 138, 0.95)'],
  info: ['rgba(15, 36, 78, 0.92)', '#ffffff', 'rgba(147, 197, 253, 0.85)']
};
export function lab(g, text, x, y, z, kind = 'info', w = 7) {
  const [bg, fg, bd] = _LAB_STYLES[kind] || _LAB_STYLES.info;
  const rawLines = String(text ?? '').split('\n');
  const lines = [];
  const maxChars = 42;
  rawLines.forEach(rl => {
    const trimmed = rl.trim();
    if (trimmed.length <= maxChars) {
      lines.push(trimmed);
      return;
    }
    const words = trimmed.split(/\s+/);
    let cur = '';
    words.forEach(wd => {
      if (cur && (cur.length + 1 + wd.length) > maxChars) {
        lines.push(cur);
        cur = wd;
      } else {
        cur = cur ? `${cur} ${wd}` : wd;
      }
    });
    if (cur) lines.push(cur);
  });
  const fs = 34, lh = 46, padX = 28, padY = 18;
  let maxW = 140;
  if (typeof document !== 'undefined') {
    const mc = document.createElement('canvas').getContext('2d');
    if (mc) {
      mc.font = `700 ${fs}px system-ui, -apple-system, sans-serif`;
      lines.forEach(l => { maxW = Math.max(maxW, mc.measureText(l).width); });
    }
  } else {
    lines.forEach(l => { maxW = Math.max(maxW, l.length * 20); });
  }
  const cw = Math.max(150, Math.ceil(maxW + padX * 2));
  const ch = Math.ceil(lines.length * lh + padY * 2);
  const t = tex(cw, ch, (c, W, H) => {
    c.clearRect(0, 0, W, H);
    const rad = Math.min(24, H / 2 - 2);
    c.beginPath();
    c.moveTo(rad, 3); c.lineTo(W - rad, 3); c.quadraticCurveTo(W - 3, 3, W - 3, rad);
    c.lineTo(W - 3, H - rad); c.quadraticCurveTo(W - 3, H - 3, W - rad, H - 3);
    c.lineTo(rad, H - 3); c.quadraticCurveTo(3, H - 3, 3, H - rad);
    c.lineTo(3, rad); c.quadraticCurveTo(3, 3, rad, 3);
    c.closePath();
    c.fillStyle = bg; c.fill();
    c.lineWidth = 4; c.strokeStyle = bd; c.stroke();
    c.fillStyle = fg;
    c.font = `700 ${fs}px system-ui, -apple-system, sans-serif`;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    lines.forEach((l, i) => c.fillText(l, W / 2, padY + (i + 0.5) * lh));
  });
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, sizeAttenuation: false }));
  const aspect = cw / ch;
  let sh = Math.max(0.056, Math.min(0.118, 0.036 * lines.length + 0.022));
  let sw = sh * aspect;
  if (sw > 0.44) {
    sw = 0.44;
    sh = sw / aspect;
  }
  sp.scale.set(sw, sh, 1);
  sp.position.set(x, y, z);
  sp.renderOrder = 20;
  sp.userData = { p0: new THREE.Vector3(x, y, z), txt: text };
  g.add(sp);
  return sp;
}
export function show(s, t, a, b) { if (s) s.visible = t >= a && t <= b; }
export function blink(a, b, c = true) {
  if (!a) return;
  if (typeof b === 'string' && a.userData) {
    const on = Math.floor((c || 0) * 4) % 2 === 0;
    const setArr = (arr, vis) => {
      if (!arr) return;
      if (Array.isArray(arr)) arr.forEach(m => { if (m) m.visible = vis; });
      else arr.visible = vis;
    };
    setArr(a.userData.bl, (b === 'L' || b === 'B') && on);
    setArr(a.userData.br, (b === 'R' || b === 'B') && on);
    return;
  }
  const vis = !!c && Math.floor((b || 0) * 4) % 2 === 0;
  if (Array.isArray(a)) a.forEach(m => { if (m) m.visible = vis; });
  else a.visible = vis;
}

export function follow(obj, pts, t, y = 0, turn = true) {
  if (t <= pts[0][0]) {
    obj.position.set(pts[0][1], y, pts[0][2]);
    const dx = pts[1][1] - pts[0][1], dz = pts[1][2] - pts[0][2];
    if (Math.hypot(dx, dz) > 0.001) obj.rotation.y = Math.atan2(dx, dz); return;
  }
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    if (t <= b[0] || i === pts.length - 2) {
      const u = clamp((t - a[0]) / Math.max(0.001, b[0] - a[0]));
      const e = turn ? ss(u) : u;
      obj.position.set(lerp(a[1], b[1], e), y, lerp(a[2], b[2], e));
      const dx = b[1] - a[1], dz = b[2] - a[2];
      if (Math.hypot(dx, dz) > 0.01) obj.rotation.y = Math.atan2(dx, dz);
      return;
    }
  }
}

/* ================= REALISTIC VIETNAMESE RIVER FERRY (PHÀ SÔNG) ================= */
export function buildFerry(g, opts = {}) {
  const xPier = opts.xPier ?? 5.2;          /* Concrete pier waterline edge */
  const rampLen = opts.rampLen ?? 3.4;      /* Articulated bow loading ramp length */
  const hullLen = opts.hullLen ?? 18.0;     /* Main steel ferry deck length */
  const hullW = opts.hullW ?? 10.6;         /* Ferry beam width */
  const deckY = opts.deckY ?? 0.72;         /* Vehicle deck elevation above road zero */
  const pierY = opts.pierY ?? 0.26;         /* Pier lip height */
  const xBow = xPier + rampLen;             /* Front hinge of ferry deck */
  const xMid = xBow + hullLen / 2;
  const xStern = xBow + hullLen;

  const hullNavy = carPaint(0x1e3a5f, { roughness: 0.34, metalness: 0.28, clearcoat: 0.55 });
  const hullRed = carPaint(0xb91c1c, { roughness: 0.42, clearcoat: 0.35 });
  const whitePaint = carPaint(0xf1f5f9, { roughness: 0.32, clearcoat: 0.6 });
  const deckMat = asphaltMat(2, 2);
  const steelMat = matteMetal(0x475569, 0.46);
  const darkIron = matteMetal(0x1f2937, 0.50);
  const glassMat = autoGlass(0x0f2942, 0.84);
  const buoyOrange = carPaint(0xf97316, { roughness: 0.30, clearcoat: 0.5 });
  const concMat = plasterMat(0x9ca3af);
  const rubMat = rubberMat();

  /* Deep shimmering river water plane + moving surface wave crests */
  const river = new THREE.Mesh(
    new THREE.PlaneGeometry(180, 340),
    new THREE.MeshStandardMaterial({ color: 0x1d689c, roughness: 0.20, metalness: 0.16, envMapIntensity: 1.25 })
  );
  river.rotation.x = -PI / 2;
  river.position.set(xPier + 90, 0.215, 0);
  river.receiveShadow = true;
  g.add(river);
  const waves = [];
  for (let i = 0; i < 64; i++) {
    const wv = box(g, 0.14, 0.02, 1.6 + (i % 4) * 0.8, 0xbae6fd,
      xPier + 1.8 + ((i * 7.3) % 44), 0.226, -42 + ((i * 11.9) % 84),
      bas(0xbae6fd, { transparent: true, opacity: 0.45 }));
    wv.userData.z0 = wv.position.z;
    wv.userData.x0 = wv.position.x;
    waves.push(wv);
  }

  /* Sloped concrete ferry terminal pier + seawall + edge hazard stripes + mooring bollards */
  const pierLen = 4.2;
  const pierAng = Math.atan2(pierY - 0.04, pierLen);
  const pierSlope = box(g, Math.hypot(pierLen, pierY - 0.04), 0.24, hullW + 1.8, 0x9ca3af, xPier - pierLen / 2, (pierY + 0.04) / 2 - 0.08, 0, concMat);
  pierSlope.rotation.z = pierAng;
  box(g, 1.4, 1.2, hullW + 2.4, 0x6b7280, xPier - 0.55, -0.34, 0, concMat); /* seawall footing */
  /* Yellow/black safety curb strip at pier edge & heavy mooring bollards */
  for (let i = 0; i < 10; i++) {
    const z = -hullW / 2 + 0.55 + i * (hullW / 10);
    box(g, 0.28, 0.06, hullW / 10 - 0.04, i % 2 ? 0x1e293b : 0xfacc15, xPier - 0.14, pierY + 0.03, z);
  }
  [-hullW / 2 - 0.4, hullW / 2 + 0.4].forEach(z => {
    cyl(g, 0.22, 0.26, 0.62, 0x1f2937, xPier - 0.8, pierY + 0.28, z, 0, 0, darkIron, 12);
    cyl(g, 0.30, 0.30, 0.10, 0xfacc15, xPier - 0.8, pierY + 0.58, z, 0, 0, carPaint(0xfacc15), 12);
    /* Pier rubber dock bumper */
    rbox(g, 0.26, 0.55, 0.55, 0x16181c, xPier + 0.08, 0.0, z * 0.72, 0.06, rubMat);
  });

  /* Main Ferry Group (subtle buoyancy bobbing in water) */
  const ferryGrp = new THREE.Group();
  g.add(ferryGrp);

  /* Tapered steel hull: red anti-fouling lower waterline + navy steel upper hull + white sheer trim */
  box(ferryGrp, hullLen - 0.8, 0.52, hullW - 0.35, 0xb91c1c, xMid, -0.18, 0, hullRed);
  rbox(ferryGrp, hullLen, 0.66, hullW, 0x1e3a5f, xMid, 0.34, 0, 0.08, hullNavy);
  box(ferryGrp, hullLen + 0.12, 0.11, hullW + 0.10, 0xf1f5f9, xMid, 0.64, 0, whitePaint);
  /* Angled stern hull apron */
  rbox(ferryGrp, 1.4, 0.62, hullW - 0.3, 0x1e3a5f, xStern + 0.55, 0.34, 0, 0.08, hullNavy);

  /* Vehicle deck surface with anti-slip steel deck, painted yellow lane divider & deck curbs */
  box(ferryGrp, hullLen - 0.1, 0.08, hullW - 0.5, 0x3b414a, xMid, deckY - 0.03, 0, deckMat);
  for (let dx = xBow + 1.4; dx < xStern - 1.2; dx += 2.6) {
    box(ferryGrp, 1.4, 0.02, 0.16, 0xfacc15, dx, deckY + 0.02, 0, bas(0xfacc15));
  }
  [-hullW / 2 + 0.62, hullW / 2 - 0.62].forEach(z => {
    box(ferryGrp, hullLen - 0.4, 0.22, 0.26, 0xfacc15, xMid, deckY + 0.11, z, carPaint(0xfacc15));
  });

  /* Rubber tire fenders hung along port & starboard hull sides */
  [-hullW / 2 - 0.08, hullW / 2 + 0.08].forEach(z => {
    for (let x = xBow + 2.2; x <= xStern - 1.8; x += 3.4) {
      const tire = new THREE.Mesh(sharedGeo('ferryTire', () => new THREE.TorusGeometry(0.32, 0.11, 8, 16)), rubMat);
      tire.position.set(x, 0.26, z);
      ferryGrp.add(tire);
    }
  });

  /* White steel safety guardrails along both sides & stern + orange/white life buoys */
  [-hullW / 2 + 0.14, hullW / 2 - 0.14].forEach(z => {
    box(ferryGrp, hullLen - 0.6, 0.07, 0.07, 0xf8fafc, xMid, deckY + 1.05, z, whitePaint);
    box(ferryGrp, hullLen - 0.6, 0.05, 0.05, 0xf8fafc, xMid, deckY + 0.56, z, whitePaint);
    for (let x = xBow + 0.6; x <= xStern - 0.4; x += 2.1) {
      cyl(ferryGrp, 0.035, 0.035, 1.06, 0xf8fafc, x, deckY + 0.53, z, 0, 0, whitePaint, 8);
    }
    /* Bright orange rescue life buoys */
    [xBow + 4.4, xBow + 10.8].forEach(bx => {
      const buoy = new THREE.Mesh(sharedGeo('lifeBuoy', () => new THREE.TorusGeometry(0.28, 0.075, 8, 18)), buoyOrange);
      buoy.position.set(bx, deckY + 0.72, z + (z > 0 ? 0.11 : -0.11));
      ferryGrp.add(buoy);
    });
  });
  /* Stern rear safety barrier gate */
  box(ferryGrp, 0.08, 0.08, hullW - 0.4, 0xf8fafc, xStern - 0.14, deckY + 1.02, 0, whitePaint);
  box(ferryGrp, 0.08, 0.24, hullW - 0.4, 0x1e3a5f, xStern - 0.14, deckY + 0.36, 0, hullNavy);

  /* Offset 2-story Vietnamese river ferry wheelhouse / captain's bridge on far side (z = -hullW/2, NEVER blocking vehicle lanes!) */
  const cabX = xMid + 1.6, cabZ = -hullW / 2 + 0.95;
  rbox(ferryGrp, 6.2, 2.15, 1.95, 0xf1f5f9, cabX, deckY + 1.08, cabZ, 0.08, whitePaint);
  box(ferryGrp, 6.28, 0.24, 2.02, 0x1d4ed8, cabX, deckY + 0.55, cabZ, hullNavy); /* blue stripe */
  /* Upper captain's bridge overhanging slightly with panoramic tinted windows */
  rbox(ferryGrp, 4.6, 1.55, 2.45, 0xf8fafc, cabX + 0.2, deckY + 2.92, cabZ + 0.12, 0.08, whitePaint);
  box(ferryGrp, 4.70, 0.64, 2.52, 0x0f2942, cabX + 0.2, deckY + 3.04, cabZ + 0.12, glassMat);
  rbox(ferryGrp, 5.1, 0.18, 2.85, 0x1e3a5f, cabX + 0.2, deckY + 3.74, cabZ + 0.12, 0.05, hullNavy);
  /* Navigation lights (red port, green starboard), radar mast, funnel & Vietnam flag */
  sph(ferryGrp, 0.11, 0xef4444, cabX - 2.1, deckY + 3.62, cabZ + 1.38, lampGlowMat(0xef4444, 1.8));
  sph(ferryGrp, 0.11, 0x22c55e, cabX - 2.1, deckY + 3.62, cabZ - 1.15, lampGlowMat(0x22c55e, 1.8));
  cyl(ferryGrp, 0.36, 0.44, 1.45, 0xdc2626, cabX + 1.5, deckY + 4.45, cabZ, 0, 0, hullRed, 14);
  cyl(ferryGrp, 0.38, 0.38, 0.28, 0x1f2937, cabX + 1.5, deckY + 5.12, cabZ, 0, 0, darkIron, 14);
  cyl(ferryGrp, 0.045, 0.065, 2.15, 0xe2e8f0, cabX - 0.6, deckY + 4.82, cabZ, 0, 0, whitePaint, 8);
  box(ferryGrp, 1.15, 0.10, 0.10, 0xe2e8f0, cabX - 0.6, deckY + 5.38, cabZ, whitePaint); /* radar bar */
  const flag = box(ferryGrp, 0.96, 0.60, 0.04, 0xdc2626, cabX - 0.10, deckY + 5.56, cabZ, carPaint(0xdc2626));
  box(flag, 0.24, 0.24, 0.055, 0xfacc15, 0, 0, 0, lampGlowMat(0xfacc15, 0.9));
  /* Ferry name board on cabin side facing camera */
  board(ferryGrp, 'PHÀ CÁT LÁI · 60T', cabX, deckY + 1.55, cabZ + 1.02, 4.4, 0.68, '#1e3a5f', '#fef08a', 0);

  /* Bow hydraulic A-frame ramp gantry towers (at x = xBow, outside vehicle lanes at z = ±4.55) */
  [-hullW / 2 + 0.72, hullW / 2 - 0.72].forEach(z => {
    cyl(ferryGrp, 0.14, 0.18, 3.35, 0x1e3a5f, xBow + 0.35, deckY + 1.68, z, 0, 0, hullNavy, 10);
    cyl(ferryGrp, 0.09, 0.09, 2.4, 0x1e3a5f, xBow + 1.15, deckY + 1.2, z, 0, 0.55, hullNavy, 8);
    sph(ferryGrp, 0.14, 0xf59e0b, xBow + 0.35, deckY + 3.42, z, lampGlowMat(0xf59e0b, 1.4));
  });

  /* Articulated Hydraulic Bow Loading Ramp (pivots smoothly at x = xBow, y = deckY — ZERO wall blocking!) */
  const rampPivot = new THREE.Group();
  rampPivot.position.set(xBow, deckY, 0);
  ferryGrp.add(rampPivot);
  const rampW = hullW - 2.2;
  const rampDeck = box(rampPivot, rampLen + 0.25, 0.14, rampW, 0x475569, -rampLen / 2, -0.06, 0, steelMat);
  /* Anti-slip steel grip ribs + yellow/black side curbs on ramp */
  for (let i = 0; i < 7; i++) {
    box(rampPivot, 0.10, 0.03, rampW - 0.5, 0x94a3b8, -0.35 - i * (rampLen / 7), 0.02, 0, steelMat);
  }
  [-rampW / 2 + 0.12, rampW / 2 - 0.12].forEach(z => {
    box(rampPivot, rampLen + 0.15, 0.24, 0.18, 0xfacc15, -rampLen / 2, 0.08, z, carPaint(0xfacc15));
  });
  /* Twin steel hoist cables from bow gantry to ramp tip */
  const cables = [-rampW / 2 + 0.18, rampW / 2 - 0.18].map(z => {
    const c = cyl(ferryGrp, 0.024, 0.024, 3.8, 0x1f2937, xBow - 1.2, deckY + 1.9, z, 0, 0, darkIron, 6);
    return { m: c, z };
  });

  const downAngle = Math.atan2(deckY - pierY, rampLen); /* positive rotation.z dips -X tip DOWN to pierY */
  const setRamp = openFrac => {
    const f = clamp(openFrac, 0, 1);
    /* openFrac=0: raised gate (+0.62 rad up -> negative z rot); openFrac=1: resting flush on pier (+downAngle) */
    const ang = lerp(-0.68, downAngle, f);
    rampPivot.rotation.z = ang;
    /* Update hoist cables from gantry top (xBow+0.35, deckY+3.3) to ramp attachment point */
    const tipX = xBow - Math.cos(ang) * (rampLen * 0.85);
    const tipY = deckY - Math.sin(ang) * (rampLen * 0.85);
    const topX = xBow + 0.35, topY = deckY + 3.25;
    const dx = tipX - topX, dy = tipY - topY, len = Math.hypot(dx, dy);
    cables.forEach(({ m, z }) => {
      m.position.set((topX + tipX) / 2, (topY + tipY) / 2, z);
      m.scale.set(1, len / 3.8, 1);
      m.rotation.z = Math.atan2(dy, dx) - PI / 2;
    });
  };
  setRamp(opts.rampDown ? 1 : 0);

  /* Elevation & pitch functions for vehicles moving across road <-> pier <-> ramp <-> ferry deck */
  const xApron = xPier - pierLen;
  const yAt = x => {
    if (x >= xBow) return deckY;
    if (x >= xPier) return lerp(pierY, deckY, (x - xPier) / rampLen);
    if (x >= xApron) return lerp(0.04, pierY, (x - xApron) / pierLen);
    return 0.04;
  };
  /* For vehicles facing -X (disembarking): positive rotation.x pitches nose down; for +X: negative pitches nose up */
  const pitchAt = (x, dirX = -1) => {
    let slope = 0;
    if (x > xPier + 0.1 && x < xBow - 0.1) slope = Math.atan2(deckY - pierY, rampLen);
    else if (x > xApron + 0.1 && x < xPier - 0.1) slope = Math.atan2(pierY - 0.04, pierLen);
    return dirX < 0 ? slope : -slope;
  };

  return {
    group: ferryGrp,
    ramp: rampPivot,
    deckY, pierY, xPier, xBow, xStern,
    setRamp, yAt, pitchAt,
    update(t, rampFrac) {
      if (rampFrac != null) setRamp(rampFrac);
      ferryGrp.position.y = Math.sin(t * 1.6) * 0.028;
      flag.rotation.y = Math.sin(t * 4.5) * 0.18;
      waves.forEach((wv, i) => {
        wv.position.z = wv.userData.z0 + Math.sin(t * 1.4 + i) * 0.6;
        wv.position.x = wv.userData.x0 + Math.cos(t * 0.9 + i * 0.7) * 0.3;
      });
    }
  };
}

