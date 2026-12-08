import * as THREE from 'three';

const PI = Math.PI;
const HAS_DOM = typeof document !== 'undefined' && typeof document.createElement === 'function';

function markShared(obj) {
  if (!obj) return obj;
  obj.userData = obj.userData || {};
  obj.userData.shared = true;
  return obj;
}

function makeCanvas(w, h, draw) {
  if (!HAS_DOM) return null;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  if (ctx) draw(ctx, w, h);
  return c;
}

function makeTex(w, h, draw, opts = {}) {
  const c = makeCanvas(w, h, draw);
  const t = c ? new THREE.CanvasTexture(c) : new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1);
  if (opts.srgb !== false) t.colorSpace = THREE.SRGBColorSpace;
  if (opts.repeat) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(opts.repeat[0], opts.repeat[1]);
  }
  t.anisotropy = opts.anisotropy ?? 8;
  t.needsUpdate = true;
  return markShared(t);
}

/* Deterministic pseudo-random for crisp repeatable procedural textures */
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const CACHE = new Map();
function cached(key, fn) {
  if (!CACHE.has(key)) CACHE.set(key, fn());
  return CACHE.get(key);
}

/* ================= SHARED GEOMETRIES & BASE PBR MATERIALS ================= */
export function sharedGeo(key, fn) {
  return cached('geo:' + key, () => markShared(fn()));
}

export function carPaint(hex, opts = {}) {
  const k = `paint:${hex}:${opts.roughness ?? 0.22}:${opts.metalness ?? 0.32}:${opts.clearcoat ?? 0.95}:${opts.transparent ? opts.opacity : 1}`;
  return cached(k, () => markShared(new THREE.MeshPhysicalMaterial({
    color: hex,
    metalness: opts.metalness ?? 0.32,
    roughness: opts.roughness ?? 0.22,
    clearcoat: opts.clearcoat ?? 0.95,
    clearcoatRoughness: opts.clearcoatRoughness ?? 0.08,
    envMapIntensity: opts.envMapIntensity ?? 1.15,
    transparent: !!opts.transparent,
    opacity: opts.opacity ?? 1
  })));
}

export function autoGlass(tint = 0x162436, opacity = 0.84) {
  const k = `glass:${tint}:${opacity}`;
  return cached(k, () => markShared(new THREE.MeshPhysicalMaterial({
    color: tint,
    metalness: 0.12,
    roughness: 0.06,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.55,
    transparent: opacity < 0.99,
    opacity
  })));
}

export const chromeMat = () => cached('mat:chrome', () => markShared(new THREE.MeshStandardMaterial({
  color: 0xe8edf4, metalness: 0.92, roughness: 0.14, envMapIntensity: 1.35
})));

export const alloyMat = () => cached('mat:alloy', () => markShared(new THREE.MeshStandardMaterial({
  color: 0xd1d7e0, metalness: 0.82, roughness: 0.24, envMapIntensity: 1.2
})));

export const rubberMat = () => cached('mat:rubber', () => markShared(new THREE.MeshStandardMaterial({
  color: 0x1b1e23, metalness: 0.04, roughness: 0.88
})));

export const darkTrimMat = () => cached('mat:darkTrim', () => markShared(new THREE.MeshStandardMaterial({
  color: 0x20242b, metalness: 0.15, roughness: 0.52
})));

export const matteMetal = (hex = 0x4b5563) => cached('mat:mmetal:' + hex, () => markShared(new THREE.MeshStandardMaterial({
  color: hex, metalness: 0.62, roughness: 0.42
})));

export const fabricMat = (hex = 0x3b82f6) => cached('mat:fab:' + hex, () => markShared(new THREE.MeshStandardMaterial({
  color: hex, metalness: 0.0, roughness: 0.86
})));

export const skinMat = (hex = 0xf0c29e) => cached('mat:skin:' + hex, () => markShared(new THREE.MeshStandardMaterial({
  color: hex, metalness: 0.0, roughness: 0.62
})));

export const lampGlowMat = (hex = 0xfff4c2, intensity = 1.6) => cached(`mat:glow:${hex}:${intensity}`, () => markShared(new THREE.MeshStandardMaterial({
  color: hex, emissive: hex, emissiveIntensity: intensity, roughness: 0.18, metalness: 0.05
})));

/* ================= CONTACT SHADOW DECAL ================= */
export function contactShadowTex() {
  return cached('tex:cshadow', () => makeTex(128, 128, (c, W, H) => {
    const g = c.createRadialGradient(W / 2, H / 2, W * 0.12, W / 2, H / 2, W * 0.48);
    g.addColorStop(0, 'rgba(6, 10, 18, 0.56)');
    g.addColorStop(0.55, 'rgba(6, 10, 18, 0.28)');
    g.addColorStop(1, 'rgba(6, 10, 18, 0.0)');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
  }));
}

export function addContactShadow(parent, w, l, x = 0, z = 0, opacity = 0.88) {
  const mat = cached('mat:cshadow:' + opacity, () => markShared(new THREE.MeshBasicMaterial({
    map: contactShadowTex(),
    transparent: true,
    opacity,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1
  })));
  const geo = sharedGeo('plane1x1', () => new THREE.PlaneGeometry(1, 1));
  const m = new THREE.Mesh(geo, mat);
  m.rotation.x = -PI / 2;
  m.scale.set(w, l, 1);
  m.position.set(x, 0.028, z);
  m.renderOrder = 1;
  parent.add(m);
  return m;
}

/* ================= VIETNAMESE LICENSE PLATE ================= */
export function licensePlateTex(text = '30A-688.88', bg = '#f8fafc', fg = '#0f172a') {
  return cached(`tex:plate:${text}:${bg}:${fg}`, () => makeTex(256, 80, (c, W, H) => {
    c.fillStyle = bg;
    c.fillRect(0, 0, W, H);
    c.strokeStyle = fg;
    c.lineWidth = 6;
    c.strokeRect(4, 4, W - 8, H - 8);
    c.fillStyle = fg;
    c.font = 'bold 42px system-ui, -apple-system, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(text, W / 2, H / 2 + 2);
  }));
}

export function addLicensePlate(parent, text, x, y, z, rotY = 0, w = 0.52, h = 0.14, bg = '#f8fafc', fg = '#0f172a') {
  const mat = cached(`mat:plate:${text}:${bg}:${fg}`, () => markShared(new THREE.MeshStandardMaterial({
    map: licensePlateTex(text, bg, fg),
    roughness: 0.35,
    metalness: 0.12
  })));
  const geo = sharedGeo(`plateGeo:${w.toFixed(2)}:${h.toFixed(2)}`, () => new THREE.PlaneGeometry(w, h));
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.y = rotY;
  parent.add(m);
  return m;
}

/* ================= HIGH-RES ROAD, SIDEWALK, GRASS & WATER PBR ================= */
function baseAsphaltMaps() {
  return cached('maps:asphalt', () => {
    const r = rng(4201);
    const albedo = makeTex(512, 512, (c, W, H) => {
      c.fillStyle = '#363b42';
      c.fillRect(0, 0, W, H);
      /* Subtle longitudinal tire-wear polished lanes */
      const wg = c.createLinearGradient(0, 0, 0, H);
      wg.addColorStop(0.0, 'rgba(20,23,28,0.0)');
      wg.addColorStop(0.22, 'rgba(18,20,24,0.22)');
      wg.addColorStop(0.35, 'rgba(20,23,28,0.0)');
      wg.addColorStop(0.68, 'rgba(18,20,24,0.22)');
      wg.addColorStop(0.82, 'rgba(20,23,28,0.0)');
      c.fillStyle = wg;
      c.fillRect(0, 0, W, H);
      /* Fine mineral aggregate stone grain */
      for (let i = 0; i < 14000; i++) {
        const v = 38 + Math.floor(r() * 44);
        const warm = r() > 0.7 ? 4 : 0;
        c.fillStyle = `rgb(${v + warm},${v + 2},${v + 5})`;
        const sz = r() > 0.85 ? 2.2 : 1.3;
        c.fillRect(r() * W, r() * H, sz, sz);
      }
      /* Subtle hairline tar seams */
      c.strokeStyle = 'rgba(22,24,28,0.38)';
      c.lineWidth = 1.2;
      for (let i = 0; i < 4; i++) {
        c.beginPath();
        let x = r() * W, y = r() * H;
        c.moveTo(x, y);
        for (let s = 0; s < 6; s++) {
          x += (r() - 0.5) * 45;
          y += (r() - 0.5) * 45;
          c.lineTo(x, y);
        }
        c.stroke();
      }
    }, { repeat: [1, 1] });

    const r2 = rng(4202);
    const bump = makeTex(256, 256, (c, W, H) => {
      c.fillStyle = '#808080';
      c.fillRect(0, 0, W, H);
      for (let i = 0; i < 7000; i++) {
        const v = 90 + Math.floor(r2() * 90);
        c.fillStyle = `rgb(${v},${v},${v})`;
        c.fillRect(r2() * W, r2() * H, 1.5, 1.5);
      }
    }, { srgb: false, repeat: [1, 1] });

    return { albedo, bump };
  });
}

export function asphaltMat(w, l) {
  const rx = Math.max(1, Math.round(w / 7));
  const ry = Math.max(1, Math.round(l / 7));
  return cached(`mat:asphalt:${rx}:${ry}`, () => {
    const { albedo, bump } = baseAsphaltMaps();
    const map = markShared(albedo.clone());
    map.needsUpdate = true;
    map.repeat.set(rx, ry);
    const bmap = markShared(bump.clone());
    bmap.needsUpdate = true;
    bmap.repeat.set(rx, ry);
    return markShared(new THREE.MeshStandardMaterial({
      map,
      bumpMap: bmap,
      bumpScale: 0.035,
      roughness: 0.86,
      metalness: 0.04
    }));
  });
}

function baseGrassMaps() {
  return cached('maps:grass', () => {
    const r = rng(9101);
    const albedo = makeTex(512, 512, (c, W, H) => {
      c.fillStyle = '#4c7b35';
      c.fillRect(0, 0, W, H);
      /* Soft organic meadow tonal variation */
      for (let i = 0; i < 80; i++) {
        const x = r() * W, y = r() * H, rad = 24 + r() * 68;
        const g = c.createRadialGradient(x, y, 2, x, y, rad);
        const col = r() > 0.5 ? 'rgba(54,96,34,0.24)' : 'rgba(92,130,52,0.16)';
        g.addColorStop(0, col);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = g;
        c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      }
      /* Crisp layered grass blades */
      for (let i = 0; i < 12000; i++) {
        const x = r() * W, y = r() * H;
        const gCol = 88 + Math.floor(r() * 46);
        const rCol = Math.floor(gCol * (0.56 + r() * 0.14));
        const bCol = Math.floor(gCol * 0.34);
        c.fillStyle = `rgb(${rCol},${gCol},${bCol})`;
        c.fillRect(x, y, 1.5, 4 + r() * 4);
      }
    }, { repeat: [1, 1] });

    const r2 = rng(9102);
    const bump = makeTex(256, 256, (c, W, H) => {
      c.fillStyle = '#808080';
      c.fillRect(0, 0, W, H);
      for (let i = 0; i < 5500; i++) {
        const v = 70 + Math.floor(r2() * 115);
        c.fillStyle = `rgb(${v},${v},${v})`;
        c.fillRect(r2() * W, r2() * H, 1.5, 3);
      }
    }, { srgb: false, repeat: [1, 1] });

    return { albedo, bump };
  });
}

export function grassMat(col = 0xffffff, rep = 22) {
  return cached(`mat:grass:${col}:${rep}`, () => {
    const { albedo, bump } = baseGrassMaps();
    const map = markShared(albedo.clone());
    map.needsUpdate = true;
    map.repeat.set(rep, rep);
    const bmap = markShared(bump.clone());
    bmap.needsUpdate = true;
    bmap.repeat.set(rep, rep);
    return markShared(new THREE.MeshStandardMaterial({
      color: col,
      map,
      bumpMap: bmap,
      bumpScale: 0.05,
      roughness: 0.94,
      metalness: 0.0
    }));
  });
}

function baseSidewalkMaps() {
  return cached('maps:sidewalk', () => {
    const r = rng(3301);
    const albedo = makeTex(512, 512, (c, W, H) => {
      /* Authentic Vietnamese terrazzo concrete paving tiles (balanced mid-gray to avoid glare) */
      c.fillStyle = '#a4a29b';
      c.fillRect(0, 0, W, H);
      const step = 64;
      for (let gx = 0; gx < W; gx += step) {
        for (let gy = 0; gy < H; gy += step) {
          const shade = 152 + Math.floor(r() * 16);
          c.fillStyle = `rgb(${shade},${shade - 2},${shade - 6})`;
          c.fillRect(gx + 2, gy + 2, step - 4, step - 4);
          /* Subtle terrazzo inner border */
          c.strokeStyle = 'rgba(104,102,96,0.26)';
          c.lineWidth = 1.5;
          c.strokeRect(gx + 8, gy + 8, step - 16, step - 16);
        }
      }
      /* Concrete speckles */
      for (let i = 0; i < 4500; i++) {
        const v = 115 + Math.floor(r() * 58);
        c.fillStyle = `rgba(${v},${v},${v},0.32)`;
        c.fillRect(r() * W, r() * H, 1.5, 1.5);
      }
      /* Tile grout lines */
      c.strokeStyle = 'rgba(72,70,66,0.55)';
      c.lineWidth = 2.5;
      for (let gx = 0; gx <= W; gx += step) { c.beginPath(); c.moveTo(gx, 0); c.lineTo(gx, H); c.stroke(); }
      for (let gy = 0; gy <= H; gy += step) { c.beginPath(); c.moveTo(0, gy); c.lineTo(W, gy); c.stroke(); }
    }, { repeat: [1, 1] });

    const bump = makeTex(256, 256, (c, W, H) => {
      c.fillStyle = '#c8c8c8';
      c.fillRect(0, 0, W, H);
      const step = 32;
      c.strokeStyle = '#353535';
      c.lineWidth = 2;
      for (let gx = 0; gx <= W; gx += step) { c.beginPath(); c.moveTo(gx, 0); c.lineTo(gx, H); c.stroke(); }
      for (let gy = 0; gy <= H; gy += step) { c.beginPath(); c.moveTo(0, gy); c.lineTo(W, gy); c.stroke(); }
    }, { srgb: false, repeat: [1, 1] });

    return { albedo, bump };
  });
}

export function sidewalkMat(w, l) {
  const rx = Math.max(1, Math.round(w / 2.2));
  const ry = Math.max(1, Math.round(l / 2.2));
  return cached(`mat:swk:${rx}:${ry}`, () => {
    const { albedo, bump } = baseSidewalkMaps();
    const map = markShared(albedo.clone());
    map.needsUpdate = true;
    map.repeat.set(rx, ry);
    const bmap = markShared(bump.clone());
    bmap.needsUpdate = true;
    bmap.repeat.set(rx, ry);
    return markShared(new THREE.MeshStandardMaterial({
      map,
      bumpMap: bmap,
      bumpScale: 0.03,
      roughness: 0.84,
      metalness: 0.02
    }));
  });
}

export function waterMat(tint = 0x1d7ea8, rx = 14, ry = 4) {
  return cached(`mat:water:${tint}:${rx}:${ry}`, () => {
    const bump = cached('tex:waterBump', () => {
      const r = rng(7741);
      return makeTex(256, 256, (c, W, H) => {
        c.fillStyle = '#808080';
        c.fillRect(0, 0, W, H);
        for (let i = 0; i < 180; i++) {
          const x = r() * W, y = r() * H;
          const rw = 16 + r() * 44, rh = 3 + r() * 6;
          const g = c.createRadialGradient(x, y, 1, x, y, rw * 0.5);
          g.addColorStop(0, r() > 0.5 ? 'rgba(215,215,215,0.42)' : 'rgba(45,45,45,0.42)');
          g.addColorStop(1, 'rgba(128,128,128,0)');
          c.save();
          c.translate(x, y);
          c.scale(1, rh / rw);
          c.fillStyle = g;
          c.beginPath(); c.arc(0, 0, rw * 0.5, 0, PI * 2); c.fill();
          c.restore();
        }
      }, { srgb: false, repeat: [1, 1] });
    });
    const bmap = markShared(bump.clone());
    bmap.needsUpdate = true;
    bmap.repeat.set(rx, ry);
    return markShared(new THREE.MeshPhysicalMaterial({
      color: tint,
      roughness: 0.14,
      metalness: 0.08,
      clearcoat: 0.85,
      clearcoatRoughness: 0.08,
      bumpMap: bmap,
      bumpScale: 0.06,
      envMapIntensity: 1.45
    }));
  });
}

/* ================= ARCHITECTURAL FACADES, ROOFS & BARK ================= */
export function roofTileMat(hex = 0xb8432b, rx = 4, ry = 3) {
  return cached(`mat:rooftile:${hex}:${rx}:${ry}`, () => {
    const tex = cached('tex:rooftile:' + hex, () => {
      const col = new THREE.Color(hex);
      const base = `#${col.getHexString()}`;
      const dark = `#${col.clone().multiplyScalar(0.68).getHexString()}`;
      const hi = `#${col.clone().lerp(new THREE.Color(0xffffff), 0.18).getHexString()}`;
      return makeTex(256, 256, (c, W, H) => {
        c.fillStyle = base;
        c.fillRect(0, 0, W, H);
        const rows = 8, cols = 8;
        const rw = W / cols, rh = H / rows;
        for (let r = 0; r < rows; r++) {
          for (let cl = 0; cl < cols; cl++) {
            const x = cl * rw, y = r * rh;
            const g = c.createLinearGradient(x, y, x, y + rh);
            g.addColorStop(0, hi);
            g.addColorStop(0.75, base);
            g.addColorStop(1, dark);
            c.fillStyle = g;
            c.fillRect(x + 1, y + 1, rw - 2, rh - 2);
            c.fillStyle = dark;
            c.fillRect(x, y + rh - 3, rw, 3);
            c.fillStyle = 'rgba(0,0,0,0.18)';
            c.fillRect(x, y, 2, rh);
          }
        }
      }, { repeat: [1, 1] });
    });
    const map = markShared(tex.clone());
    map.needsUpdate = true;
    map.repeat.set(rx, ry);
    return markShared(new THREE.MeshStandardMaterial({
      map, roughness: 0.78, metalness: 0.04
    }));
  });
}

export function corrugatedMat(hex = 0x2563eb, rx = 4, ry = 1) {
  return cached(`mat:corrug:${hex}:${rx}:${ry}`, () => {
    const bump = cached('tex:corrugBump', () => makeTex(128, 128, (c, W, H) => {
      for (let x = 0; x < W; x++) {
        const v = Math.floor(128 + Math.sin((x / W) * PI * 2 * 8) * 105);
        c.fillStyle = `rgb(${v},${v},${v})`;
        c.fillRect(x, 0, 1, H);
      }
    }, { srgb: false, repeat: [1, 1] }));
    const bmap = markShared(bump.clone());
    bmap.needsUpdate = true;
    bmap.repeat.set(rx, ry);
    return markShared(new THREE.MeshStandardMaterial({
      color: hex,
      bumpMap: bmap,
      bumpScale: 0.08,
      roughness: 0.48,
      metalness: 0.55
    }));
  });
}

export function plasterMat(hex = 0xf4ead8) {
  return cached('mat:plaster:' + hex, () => {
    const bump = cached('tex:plasterBump', () => {
      const r = rng(5512);
      return makeTex(256, 256, (c, W, H) => {
        c.fillStyle = '#808080';
        c.fillRect(0, 0, W, H);
        for (let i = 0; i < 4500; i++) {
          const v = 100 + Math.floor(r() * 55);
          c.fillStyle = `rgb(${v},${v},${v})`;
          c.fillRect(r() * W, r() * H, 2, 2);
        }
      }, { srgb: false, repeat: [2, 2] });
    });
    return markShared(new THREE.MeshStandardMaterial({
      color: hex,
      bumpMap: bump,
      bumpScale: 0.025,
      roughness: 0.88,
      metalness: 0.02
    }));
  });
}

export function officeFacadeMat(baseHex = 0x64748b, floors = 6, cols = 4) {
  const fC = Math.max(2, Math.min(12, Math.round(floors)));
  const cC = Math.max(2, Math.min(8, Math.round(cols)));
  return cached(`mat:office:${baseHex}:${fC}:${cC}`, () => {
    const r = rng(baseHex ^ (fC * 31) ^ (cC * 17));
    const base = '#' + new THREE.Color(baseHex).getHexString();
    const map = makeTex(512, 512, (c, W, H) => {
      c.fillStyle = base;
      c.fillRect(0, 0, W, H);
      const cw = W / cC, ch = H / fC;
      for (let fl = 0; fl < fC; fl++) {
        /* Floor spandrel concrete band */
        c.fillStyle = 'rgba(255,255,255,0.12)';
        c.fillRect(0, fl * ch, W, ch * 0.14);
        c.fillStyle = 'rgba(15,23,42,0.22)';
        c.fillRect(0, fl * ch + ch * 0.88, W, ch * 0.12);
        for (let cl = 0; cl < cC; cl++) {
          const x = cl * cw + cw * 0.12;
          const y = fl * ch + ch * 0.18;
          const ww = cw * 0.76, wh = ch * 0.64;
          /* Window recess frame */
          c.fillStyle = '#1e293b';
          c.fillRect(x - 3, y - 3, ww + 6, wh + 6);
          /* Cohesive modern architectural slate-blue glass (no noisy checkerboard colors) */
          const g = c.createLinearGradient(x, y, x, y + wh);
          g.addColorStop(0, '#5a7ea3');
          g.addColorStop(0.48, '#365578');
          g.addColorStop(1, '#223854');
          c.fillStyle = g;
          c.fillRect(x, y, ww, wh);
          /* Subtle floor-level interior curtain hint */
          if (r() > 0.65) {
            c.fillStyle = 'rgba(210,228,245,0.10)';
            c.fillRect(x, y, ww, wh * 0.34);
          }
          /* Clean sky reflection highlight */
          c.fillStyle = 'rgba(255,255,255,0.11)';
          c.beginPath();
          c.moveTo(x, y); c.lineTo(x + ww * 0.52, y); c.lineTo(x, y + wh * 0.58); c.closePath();
          c.fill();
          /* Slim dark-aluminum mullion */
          c.fillStyle = '#94a3b8';
          c.fillRect(x + ww * 0.49, y, 2, wh);
        }
      }
    });
    return markShared(new THREE.MeshStandardMaterial({
      map, roughness: 0.44, metalness: 0.24, envMapIntensity: 0.9
    }));
  });
}

export function vietnamFlagTex() {
  return cached('tex:vnFlag', () => makeTex(512, 342, (c, W, H) => {
    /* Chuẩn Quốc kỳ Việt Nam tỉ lệ 3:2, nền đỏ cờ tươi + sao vàng 5 cánh chính giữa */
    c.fillStyle = '#da251d';
    c.fillRect(0, 0, W, H);
    /* Sóng vải nhẹ tạo độ chân thực 3D */
    const fold = c.createLinearGradient(0, 0, W, 0);
    fold.addColorStop(0.0, 'rgba(0,0,0,0.08)');
    fold.addColorStop(0.24, 'rgba(255,255,255,0.08)');
    fold.addColorStop(0.52, 'rgba(0,0,0,0.07)');
    fold.addColorStop(0.78, 'rgba(255,255,255,0.07)');
    fold.addColorStop(1.0, 'rgba(0,0,0,0.10)');
    c.fillStyle = fold;
    c.fillRect(0, 0, W, H);
    /* Ngôi sao vàng 5 cánh chuẩn hình học (R = 0.3 * H, r = R * sin(18°)/sin(54°)) */
    const cx = W * 0.5, cy = H * 0.5;
    const R = H * 0.31, rIn = R * 0.381966;
    c.fillStyle = '#ffff00';
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const ang = -PI / 2 + i * PI / 5;
      const rad = i % 2 === 0 ? R : rIn;
      const px = cx + Math.cos(ang) * rad;
      const py = cy + Math.sin(ang) * rad;
      if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
    }
    c.closePath();
    c.fill();
  }));
}

export function barkMat(hex = 0x5c3e26) {
  return cached('mat:bark:' + hex, () => {
    const r = rng(8812);
    const col = new THREE.Color(hex);
    const base = '#' + col.getHexString();
    const dark = '#' + col.clone().multiplyScalar(0.55).getHexString();
    const map = makeTex(256, 256, (c, W, H) => {
      c.fillStyle = base;
      c.fillRect(0, 0, W, H);
      for (let i = 0; i < 420; i++) {
        c.fillStyle = r() > 0.45 ? dark : 'rgba(255,240,220,0.12)';
        c.fillRect(r() * W, r() * H, 2 + r() * 4, 14 + r() * 34);
      }
    }, { repeat: [1, 3] });
    return markShared(new THREE.MeshStandardMaterial({
      map, roughness: 0.94, metalness: 0.0
    }));
  });
}

export function foliageMat(hex = 0x2a6e32) {
  return cached('mat:leaf:' + hex, () => {
    const r = rng(hex ^ 6103);
    const col = new THREE.Color(hex);
    const base = '#' + col.getHexString();
    const hi = '#' + col.clone().lerp(new THREE.Color(0x5f9c42), 0.22).getHexString();
    const lo = '#' + col.clone().multiplyScalar(0.68).getHexString();
    const map = makeTex(256, 256, (c, W, H) => {
      c.fillStyle = base;
      c.fillRect(0, 0, W, H);
      for (let i = 0; i < 950; i++) {
        const x = r() * W, y = r() * H, rx = 3 + r() * 5, ry = 1.8 + r() * 3;
        c.save();
        c.translate(x, y);
        c.rotate(r() * PI);
        c.fillStyle = r() > 0.52 ? hi : lo;
        c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, PI * 2); c.fill();
        c.restore();
      }
    });
    return markShared(new THREE.MeshStandardMaterial({
      map, roughness: 0.86, metalness: 0.01
    }));
  });
}

/* ================= PROCEDURAL SKY DOME & DISTANT HORIZON ================= */
export function buildSkyDome(isNight = false) {
  const texKey = isNight ? 'tex:skyNight' : 'tex:skyDay';
  const skyTex = cached(texKey, () => {
    const r = rng(isNight ? 2029 : 2026);
    return makeTex(1024, 512, (c, W, H) => {
      const g = c.createLinearGradient(0, 0, 0, H);
      if (isNight) {
        g.addColorStop(0.0, '#040814');
        g.addColorStop(0.32, '#0b1530');
        g.addColorStop(0.50, '#16284c');
        g.addColorStop(0.56, '#1f355c');
        g.addColorStop(1.0, '#0a1020');
      } else {
        g.addColorStop(0.0, '#2a6cb8');
        g.addColorStop(0.24, '#4c94d8');
        g.addColorStop(0.42, '#8bc3ed');
        g.addColorStop(0.50, '#d8eefc');
        g.addColorStop(0.54, '#eef6fc');
        g.addColorStop(1.0, '#7a9672');
      }
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);

      if (isNight) {
        /* Crisp twinkling starfield */
        for (let i = 0; i < 650; i++) {
          const x = r() * W, y = r() * (H * 0.48);
          const a = 0.25 + r() * 0.75;
          const sz = r() > 0.9 ? 2.1 : (r() > 0.5 ? 1.3 : 0.8);
          c.fillStyle = `rgba(235,244,255,${a})`;
          c.beginPath(); c.arc(x, y, sz, 0, PI * 2); c.fill();
        }
        /* Luminous moon & halo */
        const mx = W * 0.72, my = H * 0.20;
        const mg = c.createRadialGradient(mx, my, 4, mx, my, 65);
        mg.addColorStop(0, 'rgba(255,250,228,0.95)');
        mg.addColorStop(0.22, 'rgba(218,234,255,0.38)');
        mg.addColorStop(1, 'rgba(120,160,220,0)');
        c.fillStyle = mg;
        c.fillRect(mx - 65, my - 65, 130, 130);
      } else {
        /* Warm sunlit sky halo */
        const sx = W * 0.22, sy = H * 0.24;
        const sg = c.createRadialGradient(sx, sy, 6, sx, sy, 130);
        sg.addColorStop(0, 'rgba(255,252,232,0.95)');
        sg.addColorStop(0.18, 'rgba(255,246,208,0.45)');
        sg.addColorStop(0.55, 'rgba(255,242,215,0.12)');
        sg.addColorStop(1, 'rgba(255,242,215,0)');
        c.fillStyle = sg;
        c.fillRect(sx - 130, sy - 130, 260, 260);

        /* Soft volumetric cumulus clouds */
        for (let i = 0; i < 28; i++) {
          const cx = r() * W;
          const cy = H * (0.18 + r() * 0.26);
          const puffs = 4 + Math.floor(r() * 5);
          for (let p = 0; p < puffs; p++) {
            const px = cx + (p - puffs / 2) * (18 + r() * 14);
            const py = cy + (r() - 0.5) * 14;
            const pr = 18 + r() * 28;
            const cg = c.createRadialGradient(px, py - pr * 0.2, pr * 0.1, px, py, pr);
            cg.addColorStop(0, 'rgba(255,255,255,0.72)');
            cg.addColorStop(0.55, 'rgba(244,249,255,0.36)');
            cg.addColorStop(1, 'rgba(235,245,255,0)');
            c.save();
            c.translate(px, py);
            c.scale(1.65, 0.58);
            c.fillStyle = cg;
            c.beginPath(); c.arc(0, 0, pr, 0, PI * 2); c.fill();
            c.restore();
          }
        }
      }
    }, { anisotropy: 2 });
  });

  const geo = sharedGeo('skyDome260', () => new THREE.SphereGeometry(260, 32, 20));
  const mat = cached('mat:sky:' + (isNight ? 'N' : 'D'), () => markShared(new THREE.MeshBasicMaterial({
    map: skyTex,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false
  })));
  const dome = new THREE.Mesh(geo, mat);
  dome.renderOrder = -10;
  dome.userData.isSky = true;
  return dome;
}

/* Distant subtle treeline/hills horizon band so scenes never cut off into an empty void */
export function buildHorizonBand(isNight = false) {
  const texKey = isNight ? 'tex:horizN' : 'tex:horizD';
  const hTex = cached(texKey, () => {
    const r = rng(4411);
    return makeTex(1024, 128, (c, W, H) => {
      c.clearRect(0, 0, W, H);
      /* Far misty mountain ridge */
      c.beginPath();
      c.moveTo(0, H);
      for (let x = 0; x <= W; x += 16) {
        const y = H * 0.42 + Math.sin(x * 0.018) * 18 + Math.sin(x * 0.052 + 1.4) * 10 + Math.cos(x * 0.11) * 4;
        c.lineTo(x, y);
      }
      c.lineTo(W, H); c.closePath();
      c.fillStyle = isNight ? 'rgba(20,34,62,0.72)' : 'rgba(148,184,212,0.52)';
      c.fill();
      /* Closer soft treeline silhouette */
      c.beginPath();
      c.moveTo(0, H);
      for (let x = 0; x <= W; x += 8) {
        const y = H * 0.68 + Math.sin(x * 0.07) * 6 + (r() - 0.5) * 9;
        c.lineTo(x, y);
      }
      c.lineTo(W, H); c.closePath();
      c.fillStyle = isNight ? 'rgba(14,24,44,0.82)' : 'rgba(104,142,102,0.58)';
      c.fill();
    }, { anisotropy: 2 });
  });
  const geo = sharedGeo('horizCyl155', () => new THREE.CylinderGeometry(155, 155, 22, 48, 1, true));
  const mat = cached('mat:horiz:' + (isNight ? 'N' : 'D'), () => markShared(new THREE.MeshBasicMaterial({
    map: hTex,
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    fog: true
  })));
  const cyl = new THREE.Mesh(geo, mat);
  cyl.position.y = 8.5;
  cyl.renderOrder = -5;
  return cyl;
}

/* ================= SCULPTED AUTOMOTIVE HELPERS ================= */
export function buildExtrudedProfile(pts, depth, bevel = 0.06, steps = 1) {
  const sh = new THREE.Shape();
  sh.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) sh.lineTo(pts[i][0], pts[i][1]);
  sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, {
    depth: Math.max(0.05, depth - bevel * 2),
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    steps
  });
  geo.center();
  return geo;
}
