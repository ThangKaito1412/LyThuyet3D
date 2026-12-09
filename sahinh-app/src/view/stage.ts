import * as THREE from 'three';
import { PHASE1_TEST_RAMP, rampProfileHeight } from '../course/ground';
import { getVehicleSpec } from '../vehicle/specs';

function createAsphaltTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#3a3f46';
  ctx.fillRect(0, 0, size, size);

  // Hạt đá nhựa đường tự nhiên (deterministic seed để ổn định)
  let seed = 1337;
  const rand = (): number => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 6500; i++) {
    const x = Math.floor(rand() * size);
    const y = Math.floor(rand() * size);
    const v = 42 + Math.floor(rand() * 38);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(x, y, rand() > 0.7 ? 2 : 1, rand() > 0.7 ? 2 : 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(34, 34);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createGrassTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#5c7c48';
  ctx.fillRect(0, 0, size, size);

  let seed = 4242;
  const rand = (): number => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 4800; i++) {
    const x = Math.floor(rand() * size);
    const y = Math.floor(rand() * size);
    const g = 104 + Math.floor(rand() * 36);
    const r = Math.floor(g * 0.74);
    const b = Math.floor(g * 0.52);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(x, y, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(60, 60);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createCurbStripeTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 32;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#d32f2f';
  ctx.fillRect(0, 0, 128, 32);
  ctx.fillStyle = '#f2f4f7';
  ctx.fillRect(128, 0, 128, 32);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createRoadMarkingTexture(
  text: string,
  widthPx = 512,
  heightPx = 128,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = widthPx;
  c.height = heightPx;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, widthPx, heightPx);
  ctx.fillStyle = 'rgba(245, 248, 252, 0.92)';
  ctx.font = '800 64px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, widthPx / 2, heightPx / 2);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBlueBoardSign(
  line1: string,
  line2: string,
  maxAnisotropy: number,
): THREE.Group {
  const g = new THREE.Group();

  const poleMat = new THREE.MeshStandardMaterial({ color: 0xbac4cf, metalness: 0.7, roughness: 0.35 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.042, 2.5, 10), poleMat);
  pole.position.y = 1.25;
  pole.castShadow = true;
  g.add(pole);

  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#1554a6';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 12;
  ctx.strokeRect(12, 12, 488, 232);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 54px system-ui, sans-serif';
  ctx.fillText(line1, 256, 92);
  ctx.font = '600 38px system-ui, sans-serif';
  ctx.fillText(line2, 256, 174);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;

  const board = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 0.75, 0.05),
    [
      poleMat,
      poleMat,
      poleMat,
      poleMat,
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35 }),
      poleMat,
    ],
  );
  board.position.set(0, 2.2, 0);
  board.castShadow = true;
  g.add(board);
  return g;
}

function createStopSign(maxAnisotropy: number): THREE.Group {
  const g = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0xbac4cf, metalness: 0.7, roughness: 0.35 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.035, 2.1, 10), poleMat);
  pole.position.y = 1.05;
  pole.castShadow = true;
  g.add(pole);

  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);
  const drawOct = (r: number, color: string): void => {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const ang = (i * Math.PI) / 4 + Math.PI / 8;
      const x = 128 + Math.cos(ang) * r;
      const y = 128 + Math.sin(ang) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  };
  drawOct(120, '#ffffff');
  drawOct(108, '#c62828');
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 72px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('STOP', 128, 134);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;

  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(0.72, 0.72),
    new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide }),
  );
  face.position.set(0, 2.1, 0.03);
  g.add(face);
  return g;
}

/**
 * Dựng toàn bộ mặt dốc thử 10% khớp 100% với PHASE1_TEST_RAMP trong course/ground.ts.
 */
function buildTestRampMesh(
  asphaltMat: THREE.Material,
  curbTex: THREE.CanvasTexture,
  maxAnisotropy: number,
): THREE.Group {
  const ramp = PHASE1_TEST_RAMP;
  const group = new THREE.Group();
  group.name = 'test_ramp_10pct';

  const halfW = ramp.roadWidth * 0.5;
  const z0 = ramp.startZ;
  const z1 = ramp.startZ + ramp.upLength;
  const z2 = z1 + ramp.crestLength;
  const z3 = ramp.endZ;
  const h = ramp.crestHeight;

  // Khối thân dốc bê tông nhựa (Extrude theo mặt cắt bên Z-Y)
  const sideShape = new THREE.Shape();
  sideShape.moveTo(z0, 0);
  sideShape.lineTo(z1, h);
  sideShape.lineTo(z2, h);
  sideShape.lineTo(z3, 0);
  sideShape.closePath();

  const totalW = ramp.roadWidth + ramp.shoulderWidth * 2;
  const rampGeo = new THREE.ExtrudeGeometry(sideShape, {
    depth: totalW,
    bevelEnabled: false,
  });
  rampGeo.translate(0, 0, -totalW * 0.5);
  rampGeo.rotateY(-Math.PI / 2);

  const concreteSideMat = new THREE.MeshStandardMaterial({ color: 0x8e959c, roughness: 0.9 });
  const rampBody = new THREE.Mesh(rampGeo, [concreteSideMat, concreteSideMat]);
  rampBody.position.x = ramp.centerX;
  rampBody.receiveShadow = true;
  rampBody.castShadow = true;
  group.add(rampBody);

  // 3 dải mặt đường nhựa trên dốc (lên, đỉnh, xuống) có UV khớp nhựa đường
  const makeRoadStrip = (
    zStart: number,
    zEnd: number,
    yStart: number,
    yEnd: number,
  ): THREE.Mesh => {
    const dz = zEnd - zStart;
    const dy = yEnd - yStart;
    const len = Math.hypot(dz, dy);
    const pitch = Math.atan2(dy, dz);
    const geo = new THREE.PlaneGeometry(ramp.roadWidth, len);
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, asphaltMat);
    mesh.position.set(ramp.centerX, (yStart + yEnd) * 0.5 + 0.015, (zStart + zEnd) * 0.5);
    mesh.rotation.x = -pitch;
    mesh.receiveShadow = true;
    return mesh;
  };

  group.add(makeRoadStrip(z0, z1, 0, h));
  group.add(makeRoadStrip(z1, z2, h, h));
  group.add(makeRoadStrip(z2, z3, h, 0));

  // Vạch dừng trắng rộng 0,2 m trên dốc lên (tại ramp.stopLineZ)
  const stopY = rampProfileHeight(ramp.stopLineZ, ramp);
  const upPitch = Math.atan(ramp.upGrade);
  const whitePaintMat = new THREE.MeshStandardMaterial({
    color: 0xf4f6fa,
    roughness: 0.72,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });

  const stopLine = new THREE.Mesh(new THREE.PlaneGeometry(ramp.roadWidth - 0.3, 0.22), whitePaintMat);
  stopLine.rotation.order = 'YXZ';
  stopLine.rotation.x = -Math.PI / 2 - upPitch;
  stopLine.position.set(ramp.centerX, stopY + 0.025, ramp.stopLineZ);
  group.add(stopLine);

  // Vạch giới hạn trắng 0,1 m hai bên làn trên dốc
  const makeEdgeLine = (xOff: number, zA: number, zB: number, yA: number, yB: number): THREE.Mesh => {
    const len = Math.hypot(zB - zA, yB - yA);
    const pitch = Math.atan2(yB - yA, zB - zA);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.10, len), whitePaintMat);
    m.rotation.x = -Math.PI / 2 - pitch;
    m.position.set(ramp.centerX + xOff, (yA + yB) * 0.5 + 0.024, (zA + zB) * 0.5);
    return m;
  };
  for (const side of [-1, 1]) {
    const xLine = side * (halfW - 0.15);
    group.add(makeEdgeLine(xLine, z0, z1, 0, h));
    group.add(makeEdgeLine(xLine, z1, z2, h, h));
    group.add(makeEdgeLine(xLine, z2, z3, h, 0));
  }

  // Bó vỉa đỏ-trắng cao 0,15 m + lan can an toàn hai bên cầu dốc
  const rampCurbTex = curbTex.clone();
  rampCurbTex.needsUpdate = true;
  rampCurbTex.repeat.set(14, 1);
  const rampCurbMat = new THREE.MeshStandardMaterial({ map: rampCurbTex, roughness: 0.78 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0xd0d7df, metalness: 0.75, roughness: 0.32 });

  const makeCurbAndRail = (zA: number, zB: number, yA: number, yB: number): void => {
    const len = Math.hypot(zB - zA, yB - yA);
    const pitch = Math.atan2(yB - yA, zB - zA);
    const midZ = (zA + zB) * 0.5;
    const midY = (yA + yB) * 0.5;

    for (const side of [-1, 1]) {
      const curbX = ramp.centerX + side * (halfW + 0.12);
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.15, len), rampCurbMat);
      curb.position.set(curbX, midY + 0.075, midZ);
      curb.rotation.x = -pitch;
      curb.castShadow = true;
      curb.receiveShadow = true;
      group.add(curb);

      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.07, len), railMat);
      rail.position.set(curbX + side * 0.14, midY + 0.78, midZ);
      rail.rotation.x = -pitch;
      rail.castShadow = true;
      group.add(rail);
    }
  };

  makeCurbAndRail(z0, z1, 0, h);
  makeCurbAndRail(z1, z2, h, h);
  makeCurbAndRail(z2, z3, h, 0);

  // Trụ lan can dọc theo dốc
  const postGeo = new THREE.BoxGeometry(0.06, 0.85, 0.06);
  for (let z = z0; z <= z3; z += 4) {
    const y = rampProfileHeight(z, ramp);
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(postGeo, railMat);
      post.position.set(ramp.centerX + side * (halfW + 0.26), y + 0.42, z);
      post.castShadow = true;
      group.add(post);
    }
  }

  // Biển STOP đúng vị trí vạch dừng và biển xanh đầu dốc (lề phải = -X khi đi theo +Z)
  const stopSign = createStopSign(maxAnisotropy);
  stopSign.position.set(ramp.centerX - halfW - 0.85, stopY, ramp.stopLineZ);
  stopSign.rotation.y = Math.PI;
  group.add(stopSign);

  const infoSign = createBlueBoardSign('DỐC THỬ 10%', 'Lên 15m · Đỉnh 10m', maxAnisotropy);
  infoSign.position.set(ramp.centerX - halfW - 1.35, 0, z0 - 2.5);
  infoSign.rotation.y = Math.PI;
  group.add(infoSign);

  return group;
}

/**
 * Dựng sân thử phẳng GĐ1 với vạch lưới đo mét, vòng tròn kiểm chuẩn Rqv = 5,1 m,
 * đoạn dốc 10% chuẩn QCVN và bối cảnh sân sát hạch Việt Nam thoáng đãng.
 */
export function buildPhase1Stage(scene: THREE.Scene, maxAnisotropy: number): THREE.Group {
  const stage = new THREE.Group();
  stage.name = 'phase1_stage';

  const asphaltTex = createAsphaltTexture(maxAnisotropy);
  const asphaltMat = new THREE.MeshStandardMaterial({
    map: asphaltTex,
    roughness: 0.86,
    metalness: 0.04,
  });

  const grassTex = createGrassTexture(maxAnisotropy);
  const grassMat = new THREE.MeshStandardMaterial({
    map: grassTex,
    roughness: 0.95,
    metalness: 0.0,
  });

  // 1. Cánh đồng cỏ rộng kéo dài đến chân trời sương mù (không tạo hộp kín lơ lửng)
  const grassGeo = new THREE.PlaneGeometry(760, 760);
  grassGeo.rotateX(-Math.PI / 2);
  const grass = new THREE.Mesh(grassGeo, grassMat);
  grass.position.y = -0.04;
  grass.receiveShadow = true;
  stage.add(grass);

  // 2. Sân bê tông nhựa phẳng 140m x 140m
  const apronSize = 140;
  const apronGeo = new THREE.PlaneGeometry(apronSize, apronSize);
  apronGeo.rotateX(-Math.PI / 2);
  const apron = new THREE.Mesh(apronGeo, asphaltMat);
  apron.position.set(6, 0, 22);
  apron.receiveShadow = true;
  stage.add(apron);

  // 3. Lưới đo mét trên mặt sân phẳng (mỗi ô 5m, nhấn mỗi 10m) để dễ ước lượng khoảng cách & quỹ đạo
  const grid = new THREE.GridHelper(120, 24, 0x8ea0b5, 0x525a66);
  grid.position.set(6, 0.008, 22);
  const gridMats = Array.isArray(grid.material) ? grid.material : [grid.material];
  for (const gm of gridMats) {
    gm.transparent = true;
    gm.opacity = 0.28;
  }
  stage.add(grid);

  // 4. Vạch xuất phát & làn chạy thử tại (0, 0)
  const whiteMat = new THREE.MeshStandardMaterial({
    color: 0xf4f7fb,
    roughness: 0.72,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const yellowMat = new THREE.MeshStandardMaterial({
    color: 0xf2c138,
    roughness: 0.7,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });

  const startLine = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 0.22), whiteMat);
  startLine.rotation.x = -Math.PI / 2;
  startLine.position.set(0, 0.014, 3.6);
  stage.add(startLine);

  const startLabel = new THREE.Mesh(
    new THREE.PlaneGeometry(3.8, 0.95),
    new THREE.MeshStandardMaterial({
      map: createRoadMarkingTexture('XUẤT PHÁT'),
      transparent: true,
      roughness: 0.75,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  );
  startLabel.rotation.x = -Math.PI / 2;
  startLabel.position.set(0, 0.016, 4.7);
  stage.add(startLabel);

  // Hai vạch làn thẳng dẫn tới khu vực thử lái
  for (const x of [-2.1, 2.1]) {
    const laneLine = new THREE.Mesh(new THREE.PlaneGeometry(0.10, 54), whiteMat);
    laneLine.rotation.x = -Math.PI / 2;
    laneLine.position.set(x, 0.012, 22);
    stage.add(laneLine);
  }

  // Vạch vàng nối từ làn phẳng sang chân dốc thử 10%
  const guideToRamp = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 16), yellowMat);
  guideToRamp.rotation.x = -Math.PI / 2;
  guideToRamp.position.set(PHASE1_TEST_RAMP.centerX, 0.012, 6);
  stage.add(guideToRamp);

  // 5. Vòng tròn chuẩn Rqv = 5,10 m (nạp từ luat-sahinh.json) để kiểm tra trực quan quay vòng hết lái
  const specB = getVehicleSpec('B');
  const rqv = specB.dimensions.turningRadiusOuter;
  const ringGeo = new THREE.RingGeometry(rqv - 0.08, rqv + 0.08, 64);
  ringGeo.rotateX(-Math.PI / 2);
  const ring = new THREE.Mesh(ringGeo, yellowMat);
  ring.position.set(-14, 0.015, 16);
  stage.add(ring);

  const ringLabel = new THREE.Mesh(
    new THREE.PlaneGeometry(5.2, 1.3),
    new THREE.MeshStandardMaterial({
      map: createRoadMarkingTexture(`Rqv = ${rqv.toFixed(2)} m`),
      transparent: true,
      roughness: 0.75,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  );
  ringLabel.rotation.x = -Math.PI / 2;
  ringLabel.position.set(-14, 0.017, 16);
  stage.add(ringLabel);

  // 6. Bó vỉa đỏ-trắng viền quanh sân nhựa
  const curbTex = createCurbStripeTexture(maxAnisotropy);
  const perimeterCurbTex = curbTex.clone();
  perimeterCurbTex.needsUpdate = true;
  perimeterCurbTex.repeat.set(60, 1);
  const perimeterCurbMat = new THREE.MeshStandardMaterial({ map: perimeterCurbTex, roughness: 0.8 });

  const halfA = apronSize * 0.5;
  const cx = 6;
  const cz = 22;
  const curbSpecs: [number, number, number, number][] = [
    [cx, cz - halfA, apronSize, 0.25],
    [cx, cz + halfA, apronSize, 0.25],
    [cx - halfA, cz, 0.25, apronSize],
    [cx + halfA, cz, 0.25, apronSize],
  ];
  for (const [x, z, w, l] of curbSpecs) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, l), perimeterCurbMat);
    m.position.set(x, 0.08, z);
    m.receiveShadow = true;
    stage.add(m);
  }

  // 7. Cầu dốc thử 10% chuẩn QCVN (từ PHASE1_TEST_RAMP)
  stage.add(buildTestRampMesh(asphaltMat, curbTex, maxAnisotropy));

  // 8. Nhà điều hành 2 tầng đặc trưng sân sát hạch Việt Nam (mốc định hướng xa)
  const building = new THREE.Group();
  building.position.set(-34, 0, -18);
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xe6e4dc, roughness: 0.85 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x3b4d63, roughness: 0.6 });
  const winMat = new THREE.MeshStandardMaterial({ color: 0x243b52, roughness: 0.2, metalness: 0.4 });

  const mainBlk = new THREE.Mesh(new THREE.BoxGeometry(20, 7.6, 10), wallMat);
  mainBlk.position.y = 3.8;
  mainBlk.castShadow = true;
  mainBlk.receiveShadow = true;
  building.add(mainBlk);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(21.4, 0.6, 11.4), roofMat);
  roof.position.y = 7.9;
  roof.castShadow = true;
  building.add(roof);

  for (let row = 0; row < 2; row++) {
    const winStrip = new THREE.Mesh(new THREE.BoxGeometry(16.8, 1.5, 0.2), winMat);
    winStrip.position.set(0, 2.2 + row * 3.4, 5.02);
    building.add(winStrip);
  }
  const buildingSign = new THREE.Mesh(
    new THREE.PlaneGeometry(11.5, 1.4),
    new THREE.MeshStandardMaterial({
      map: createRoadMarkingTexture('TRUNG TÂM SÁT HẠCH LÁI XE', 1024, 160),
      color: 0xffffff,
      roughness: 0.5,
    }),
  );
  buildingSign.position.set(0, 8.9, 5.2);
  building.add(buildingSign);
  const signBack = new THREE.Mesh(new THREE.BoxGeometry(12, 1.6, 0.25), new THREE.MeshStandardMaterial({ color: 0x164a96, roughness: 0.5 }));
  signBack.position.set(0, 8.9, 5.06);
  building.add(signBack);
  stage.add(building);

  // 9. Hàng cây xanh bao quanh mép ngoài sân (InstancedMesh -> chỉ 2 lệnh vẽ cho cả 48 cây!)
  const treePositions: [number, number][] = [];
  for (let i = -72; i <= 84; i += 13) {
    treePositions.push([i, -58]);
    treePositions.push([i, 104]);
  }
  for (let j = -44; j <= 90; j += 15) {
    treePositions.push([-74, j]);
    treePositions.push([88, j]);
  }

  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.26, 2.8, 7);
  trunkGeo.translate(0, 1.4, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4e38, roughness: 0.95 });
  const crownGeo = new THREE.IcosahedronGeometry(2.3, 1);
  crownGeo.translate(0, 4.2, 0);
  const crownMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88 });

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treePositions.length);
  trunks.castShadow = true;
  crowns.castShadow = true;

  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  treePositions.forEach(([tx, tz], idx) => {
    const scale = 0.85 + ((idx * 37) % 30) / 100;
    dummy.position.set(tx, -0.04, tz);
    dummy.rotation.y = (idx * 1.1) % (Math.PI * 2);
    dummy.scale.set(scale, scale * (0.95 + (idx % 5) * 0.05), scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(idx, dummy.matrix);
    crowns.setMatrixAt(idx, dummy.matrix);
    tint.setHSL(0.28 + ((idx % 7) - 3) * 0.012, 0.38, 0.34 + (idx % 4) * 0.03);
    crowns.setColorAt(idx, tint);
  });
  trunks.computeBoundingSphere();
  crowns.computeBoundingSphere();
  stage.add(trunks);
  stage.add(crowns);

  scene.add(stage);
  return stage;
}
