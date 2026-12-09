import * as THREE from 'three';
import type { VehicleSpec, VehicleState } from '../core/types';
import { mergeStaticMeshesByMaterial } from '../view/meshBatcher';

export interface CockpitExamTelemetry {
  stationLabel: string;
  score: number;
  elapsedSec: number;
  statusText: string;
  lampState: 'ok' | 'warn' | 'fault';
}

export type CockpitActionId = 'hazard' | 'engine' | 'handbrake' | 'horn' | 'blinker';

export interface CockpitRig {
  group: THREE.Group;
  steeringWheel: THREE.Group;
  mirrorCGroup: THREE.Group;
  mirrorCGlass: THREE.Mesh;
  interactables: THREE.Object3D[];
  update(
    state: VehicleState,
    elapsedSec: number,
    examInfo: CockpitExamTelemetry,
    isCockpitActive: boolean,
  ): void;
  setMirrorCTexture(tex: THREE.Texture | null): void;
  dispose(): void;
}

function createMirroredPlaneGeometry(w: number, h: number): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(w, h);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setX(i, 1 - uv.getX(i));
  }
  uv.needsUpdate = true;
  return geo;
}

function formatMMSS(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

/**
 * Dựng buồng lái sedan hạng B siêu chi tiết cho góc nhìn 1 (Ghế lái):
 * - Trần nỉ màu kem sáng, tấm che nắng đôi, cụm cảm biến kính lái, tay nắm trần bên phụ
 * - Trụ A/B bọc nỉ kem, táp-lô 2 tông khâu chỉ + nẹp bạc satin + cửa gió điều hòa
 * - Cụm đồng hồ phát sáng xanh-trắng trực tiếp (vòng tua có vạch đỏ 4000, tốc độ số + kim, số, đèn báo)
 * - Màn hình trung tâm nổi (`man_hinh_tren_xe`) hiện điểm/bài/thời gian + đèn 2 màu QCVN trong xe
 * - Cụm điều hòa 2 vùng + nút tam giác khẩn cấp phát sáng đỏ
 * - Vô lăng 3 chấu thể thao bọc da (`steering_wheel`, xoay ±540°, KHÔNG logo hãng xe thật) + cần xi-nhan động
 * - Cần số động (MT/AT), cần phanh tay động, ghế phụ, ốp cửa 2 bên, gương chiếu hậu trong (`mirror_C`) soi thật!
 */
export function buildCockpitMesh(spec: VehicleSpec): CockpitRig {
  const d = spec.dimensions;
  const L = d.wheelbase; // 2.55 m
  const halfW = d.width * 0.5; // ~0.87 m
  const roofY = d.height - 0.04; // ~1.44 m
  const cabinHalfW = halfW * 0.78;
  const driverX = 0.35; // Ghế lái bên trái (+X)

  const group = new THREE.Group();
  group.name = 'cockpit_interior';

  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(x: T): T => {
    disposables.push(x);
    return x;
  };

  // === Vật liệu nội thất PBR ===
  const headlinerMat = track(
    new THREE.MeshStandardMaterial({ color: 0xdad3c5, roughness: 0.94, metalness: 0.0 }),
  );
  const visorMat = track(
    new THREE.MeshStandardMaterial({ color: 0xcfc7b8, roughness: 0.9, metalness: 0.0 }),
  );
  const dashMat = track(
    new THREE.MeshStandardMaterial({ color: 0x1b1f26, roughness: 0.78, metalness: 0.06 }),
  );
  const dashSoftMat = track(
    new THREE.MeshStandardMaterial({ color: 0x242a34, roughness: 0.84, metalness: 0.04 }),
  );
  const pianoBlackMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x0b0e14,
      roughness: 0.14,
      metalness: 0.12,
      clearcoat: 0.9,
      clearcoatRoughness: 0.1,
    }),
  );
  const satinSilverMat = track(
    new THREE.MeshStandardMaterial({ color: 0xbcc6d2, roughness: 0.28, metalness: 0.82 }),
  );
  const leatherMat = track(
    new THREE.MeshStandardMaterial({ color: 0x15181e, roughness: 0.62, metalness: 0.05 }),
  );
  const seatFabricMat = track(
    new THREE.MeshStandardMaterial({ color: 0x262c36, roughness: 0.92, metalness: 0.0 }),
  );
  const seatInsertMat = track(
    new THREE.MeshStandardMaterial({ color: 0x353d4a, roughness: 0.94, metalness: 0.0 }),
  );
  const carpetMat = track(
    new THREE.MeshStandardMaterial({ color: 0x14171d, roughness: 0.98, metalness: 0.0 }),
  );
  // Texture nút đèn khẩn cấp tam giác đôi sắc nét
  const hzCanvas = document.createElement('canvas');
  hzCanvas.width = 128;
  hzCanvas.height = 96;
  const hzCtx = hzCanvas.getContext('2d')!;
  hzCtx.fillStyle = '#3f0d12';
  hzCtx.fillRect(0, 0, 128, 96);
  hzCtx.strokeStyle = '#ef4444';
  hzCtx.lineWidth = 4;
  hzCtx.strokeRect(4, 4, 120, 88);
  hzCtx.strokeStyle = '#ffffff';
  hzCtx.lineWidth = 6;
  hzCtx.lineJoin = 'round';
  hzCtx.beginPath();
  hzCtx.moveTo(64, 18);
  hzCtx.lineTo(100, 76);
  hzCtx.lineTo(28, 76);
  hzCtx.closePath();
  hzCtx.stroke();
  hzCtx.strokeStyle = '#fca5a5';
  hzCtx.lineWidth = 3.5;
  hzCtx.beginPath();
  hzCtx.moveTo(64, 34);
  hzCtx.lineTo(84, 68);
  hzCtx.lineTo(44, 68);
  hzCtx.closePath();
  hzCtx.stroke();
  const hzTex = track(new THREE.CanvasTexture(hzCanvas));
  hzTex.colorSpace = THREE.SRGBColorSpace;

  const hazardBtnMat = track(
    new THREE.MeshStandardMaterial({
      map: hzTex,
      emissiveMap: hzTex,
      color: 0xffffff,
      emissive: 0xff3b3b,
      emissiveIntensity: 0.85,
      roughness: 0.28,
    }),
  );

  // Texture nút đề nổ ENGINE START / STOP
  const engCanvas = document.createElement('canvas');
  engCanvas.width = 128;
  engCanvas.height = 128;
  const engCtx = engCanvas.getContext('2d')!;
  engCtx.fillStyle = '#0f172a';
  engCtx.fillRect(0, 0, 128, 128);
  engCtx.beginPath();
  engCtx.arc(64, 64, 54, 0, Math.PI * 2);
  engCtx.fillStyle = '#1e293b';
  engCtx.fill();
  engCtx.lineWidth = 6;
  engCtx.strokeStyle = '#cbd5e1';
  engCtx.stroke();
  engCtx.fillStyle = '#f8fafc';
  engCtx.font = '800 18px system-ui, sans-serif';
  engCtx.textAlign = 'center';
  engCtx.textBaseline = 'middle';
  engCtx.fillText('ENGINE', 64, 44);
  engCtx.fillStyle = '#4ade80';
  engCtx.font = '900 20px system-ui, sans-serif';
  engCtx.fillText('START', 64, 68);
  engCtx.fillStyle = '#94a3b8';
  engCtx.font = '700 14px system-ui, sans-serif';
  engCtx.fillText('STOP', 64, 90);
  const engTex = track(new THREE.CanvasTexture(engCanvas));
  engTex.colorSpace = THREE.SRGBColorSpace;

  const startStopMat = track(
    new THREE.MeshStandardMaterial({
      map: engTex,
      emissiveMap: engTex,
      color: 0xffffff,
      emissive: 0x22c55e,
      emissiveIntensity: 0.7,
      roughness: 0.25,
      metalness: 0.25,
    }),
  );
  const inCarLampMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x14532d,
      emissive: 0x22c55e,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    }),
  );

  // === 1. Trần nỉ màu kem, tấm che nắng đôi, đèn trần & cảm biến kính lái ===
  const ceilingGeo = track(new THREE.BoxGeometry(cabinHalfW * 1.94, 0.04, 1.85));
  const ceiling = new THREE.Mesh(ceilingGeo, headlinerMat);
  ceiling.position.set(0, roofY - 0.03, 0.95);
  group.add(ceiling);

  // Viền trước trần nối đỉnh kính lái
  const headerBar = new THREE.Mesh(track(new THREE.BoxGeometry(cabinHalfW * 1.9, 0.075, 0.16)), headlinerMat);
  headerBar.position.set(0, roofY - 0.055, L - 0.80);
  group.add(headerBar);

  // Tấm che nắng trái & phải (nằm gọn trên mép kính lái giống video mẫu)
  const visorGeo = track(new THREE.BoxGeometry(0.46, 0.024, 0.17));
  for (const side of [1, -1]) {
    const visor = new THREE.Mesh(visorGeo, visorMat);
    visor.position.set(side * 0.34, roofY - 0.085, L - 0.86);
    visor.rotation.x = 0.22;
    group.add(visor);
  }

  // Cụm đèn trần + hộp đựng kính ở giữa
  const domeConsole = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.045, 0.22)), headlinerMat);
  domeConsole.position.set(0, roofY - 0.068, L - 0.98);
  group.add(domeConsole);

  // Cụm cảm biến ADAS màu đen sát đỉnh kính lái
  const sensorBox = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.12, 0.13)), dashMat);
  sensorBox.position.set(0, roofY - 0.11, L - 0.72);
  sensorBox.rotation.x = 0.42;
  group.add(sensorBox);

  // Tay nắm trần bên phụ (-X)
  const grabHandle = new THREE.Mesh(track(new THREE.BoxGeometry(0.03, 0.03, 0.22)), visorMat);
  grabHandle.position.set(-(cabinHalfW - 0.06), roofY - 0.09, 1.32);
  group.add(grabHandle);

  // === 2. Trụ A (trái & phải) bọc nỉ kem + trụ B tối màu ===
  const aPillarGeo = track(new THREE.BoxGeometry(0.078, 0.72, 0.092));
  for (const side of [1, -1]) {
    const aPillar = new THREE.Mesh(aPillarGeo, headlinerMat);
    aPillar.position.set(side * (cabinHalfW - 0.015), 1.15, L - 0.56);
    aPillar.rotation.x = -0.78;
    aPillar.rotation.z = side * 0.11;
    group.add(aPillar);

    const bPillar = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.62, 0.12)), headlinerMat);
    bPillar.position.set(side * (cabinHalfW + 0.02), 1.13, 0.88);
    group.add(bPillar);
  }

  // === 3. Táp-lô 2 tầng, vòm đồng hồ, nẹp bạc satin & cửa gió điều hòa ===
  const dashUpper = new THREE.Mesh(track(new THREE.BoxGeometry(halfW * 1.82, 0.20, 0.54)), dashMat);
  dashUpper.position.set(0, 0.88, L - 0.68);
  group.add(dashUpper);

  const dashLower = new THREE.Mesh(track(new THREE.BoxGeometry(halfW * 1.78, 0.30, 0.42)), dashSoftMat);
  dashLower.position.set(0, 0.65, L - 0.72);
  group.add(dashLower);

  // Vòm che nắng cụm đồng hồ bên ghế lái (+X)
  const binnacleHood = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.16, 0.24)), dashMat);
  binnacleHood.position.set(driverX, 1.00, L - 0.78);
  group.add(binnacleHood);

  // Nẹp trang trí bạc satin chạy ngang táp-lô
  const dashTrim = new THREE.Mesh(track(new THREE.BoxGeometry(halfW * 1.72, 0.024, 0.03)), satinSilverMat);
  dashTrim.position.set(0, 0.84, L - 0.94);
  group.add(dashTrim);

  // 4 cửa gió điều hòa viền bạc
  const ventGeo = track(new THREE.BoxGeometry(0.14, 0.07, 0.035));
  const ventPositions: [number, number, number][] = [
    [halfW - 0.16, 0.87, L - 0.93],
    [0.10, 0.86, L - 0.93],
    [-0.10, 0.86, L - 0.93],
    [-(halfW - 0.16), 0.87, L - 0.93],
  ];
  for (const [vx, vy, vz] of ventPositions) {
    const ventBezel = new THREE.Mesh(ventGeo, satinSilverMat);
    ventBezel.position.set(vx, vy, vz);
    group.add(ventBezel);
    const ventCore = new THREE.Mesh(track(new THREE.BoxGeometry(0.115, 0.048, 0.04)), pianoBlackMat);
    ventCore.position.set(vx, vy, vz - 0.004);
    group.add(ventCore);
  }

  // === 4. Cụm đồng hồ phát sáng trực tiếp (CanvasTexture 512x256) ===
  const clusterCanvas = document.createElement('canvas');
  clusterCanvas.width = 512;
  clusterCanvas.height = 256;
  const clusterCtx = clusterCanvas.getContext('2d')!;
  const clusterTex = track(new THREE.CanvasTexture(clusterCanvas));
  clusterTex.colorSpace = THREE.SRGBColorSpace;
  const clusterMat = track(
    new THREE.MeshBasicMaterial({
      map: clusterTex,
      toneMapped: false,
    }),
  );
  const clusterScreen = new THREE.Mesh(track(new THREE.PlaneGeometry(0.39, 0.145)), clusterMat);
  clusterScreen.position.set(driverX, 0.955, L - 0.89);
  clusterScreen.rotation.y = Math.PI;
  clusterScreen.rotation.x = 0.14;
  group.add(clusterScreen);

  // === 5. Màn hình trung tâm nổi (`man_hinh_tren_xe`) + đèn 2 màu QCVN + cụm điều hòa ===
  const infoBezel = new THREE.Mesh(track(new THREE.BoxGeometry(0.31, 0.175, 0.022)), pianoBlackMat);
  infoBezel.position.set(0, 1.00, L - 0.88);
  infoBezel.rotation.x = 0.08;
  group.add(infoBezel);

  const infoCanvas = document.createElement('canvas');
  infoCanvas.width = 512;
  infoCanvas.height = 256;
  const infoCtx = infoCanvas.getContext('2d')!;
  const infoTex = track(new THREE.CanvasTexture(infoCanvas));
  infoTex.colorSpace = THREE.SRGBColorSpace;
  const infoScreenMat = track(
    new THREE.MeshBasicMaterial({
      map: infoTex,
      toneMapped: false,
    }),
  );
  const infoScreen = new THREE.Mesh(track(new THREE.PlaneGeometry(0.285, 0.152)), infoScreenMat);
  infoScreen.position.set(0, 1.00, L - 0.893);
  infoScreen.rotation.y = Math.PI;
  infoScreen.rotation.x = 0.08;
  infoScreen.name = 'man_hinh_tren_xe';
  group.add(infoScreen);

  // Đèn báo 2 màu QCVN trong xe đặt ngay mép trên màn hình sát hạch
  const inCarLamp = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.022, 0.024)), inCarLampMat);
  inCarLamp.position.set(0, 1.095, L - 0.88);
  group.add(inCarLamp);

  // Nút đèn khẩn cấp tam giác đỏ nổi bật ở giữa táp-lô (bấm trực tiếp bằng chuột được!)
  const hazardBtn = new THREE.Mesh(track(new THREE.BoxGeometry(0.058, 0.038, 0.026)), hazardBtnMat);
  hazardBtn.position.set(0, 0.808, L - 0.948);
  hazardBtn.name = 'cockpit_hazard_btn';
  hazardBtn.userData = {
    cockpitAction: 'hazard' as CockpitActionId,
    cockpitLabel: 'Nút đèn khẩn cấp ▲ (phím X)',
  };
  group.add(hazardBtn);

  // Nút Khởi động / Tắt máy ENGINE START/STOP cạnh vô-lăng (bấm trực tiếp bằng chuột được!)
  const startStopBtn = new THREE.Mesh(track(new THREE.CylinderGeometry(0.022, 0.024, 0.016, 20)), startStopMat);
  startStopBtn.rotation.x = Math.PI / 2;
  startStopBtn.position.set(0.165, 0.838, L - 0.946);
  startStopBtn.name = 'cockpit_engine_btn';
  startStopBtn.userData = {
    cockpitAction: 'engine' as CockpitActionId,
    cockpitLabel: 'Khởi động / Tắt máy (phím F)',
  };
  group.add(startStopBtn);

  // Cụm điều hòa 2 vùng (CanvasTexture sắc nét có số 23.0°C phát sáng xanh)
  const acCanvas = document.createElement('canvas');
  acCanvas.width = 256;
  acCanvas.height = 128;
  const acCtx = acCanvas.getContext('2d')!;
  acCtx.fillStyle = '#0d121a';
  acCtx.fillRect(0, 0, 256, 128);
  acCtx.strokeStyle = '#334155';
  acCtx.lineWidth = 4;
  acCtx.strokeRect(4, 4, 248, 120);
  // 2 núm xoay nhiệt độ
  for (const cx of [52, 204]) {
    acCtx.beginPath();
    acCtx.arc(cx, 66, 30, 0, Math.PI * 2);
    acCtx.fillStyle = '#1e293b';
    acCtx.fill();
    acCtx.strokeStyle = '#94a3b8';
    acCtx.lineWidth = 3;
    acCtx.stroke();
    acCtx.fillStyle = '#38bdf8';
    acCtx.font = 'bold 17px monospace';
    acCtx.textAlign = 'center';
    acCtx.fillText('23.0°', cx, 72);
  }
  acCtx.fillStyle = '#60a5fa';
  acCtx.font = 'bold 15px system-ui, sans-serif';
  acCtx.textAlign = 'center';
  acCtx.fillText('AUTO   A/C', 128, 44);
  acCtx.fillStyle = '#94a3b8';
  acCtx.font = 'bold 13px system-ui, sans-serif';
  acCtx.fillText('SYNC  •  FAN', 128, 92);
  const acTex = track(new THREE.CanvasTexture(acCanvas));
  acTex.colorSpace = THREE.SRGBColorSpace;
  const acPanel = new THREE.Mesh(
    track(new THREE.PlaneGeometry(0.24, 0.11)),
    track(new THREE.MeshBasicMaterial({ map: acTex })),
  );
  acPanel.position.set(0, 0.72, L - 0.945);
  acPanel.rotation.y = Math.PI;
  acPanel.rotation.x = 0.25;
  group.add(acPanel);

  // === 6. Bệ trung tâm, cần số động, cần phanh tay động & sàn xe ===
  const floorMesh = new THREE.Mesh(track(new THREE.BoxGeometry(halfW * 1.74, 0.05, 1.85)), carpetMat);
  floorMesh.position.set(0, 0.25, 1.15);
  group.add(floorMesh);

  const consoleBase = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.26, 1.24)), dashSoftMat);
  consoleBase.position.set(0, 0.44, 1.24);
  group.add(consoleBase);

  const consoleTop = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.025, 0.78)), pianoBlackMat);
  consoleTop.position.set(0, 0.58, 1.38);
  group.add(consoleTop);

  // Bệ tỳ tay trung tâm
  const armrest = new THREE.Mesh(track(new THREE.BoxGeometry(0.23, 0.12, 0.42)), leatherMat);
  armrest.position.set(0, 0.64, 0.84);
  group.add(armrest);

  // Cần số động (nghiêng theo cấp số thực tế!)
  const shifterPivot = new THREE.Group();
  shifterPivot.position.set(0.01, 0.58, 1.46);
  group.add(shifterPivot);

  const shiftBoot = new THREE.Mesh(track(new THREE.CylinderGeometry(0.032, 0.058, 0.08, 10)), leatherMat);
  shiftBoot.position.y = 0.04;
  shifterPivot.add(shiftBoot);
  const shiftShaft = new THREE.Mesh(track(new THREE.CylinderGeometry(0.01, 0.012, 0.11, 8)), satinSilverMat);
  shiftShaft.position.y = 0.11;
  shifterPivot.add(shiftShaft);
  const shiftKnob = new THREE.Mesh(track(new THREE.SphereGeometry(0.032, 12, 10)), leatherMat);
  shiftKnob.scale.set(1, 1.15, 1.05);
  shiftKnob.position.y = 0.17;
  shifterPivot.add(shiftKnob);

  // Cần phanh tay động (nằm bên phải bệ cần số)
  const handbrakePivot = new THREE.Group();
  handbrakePivot.position.set(-0.075, 0.57, 1.16);
  group.add(handbrakePivot);

  const hbLever = new THREE.Mesh(track(new THREE.BoxGeometry(0.032, 0.036, 0.25)), leatherMat);
  hbLever.position.set(0, 0.02, 0.11);
  hbLever.userData = {
    cockpitAction: 'handbrake' as CockpitActionId,
    cockpitLabel: 'Kéo / Hạ phanh tay (Space)',
  };
  handbrakePivot.add(hbLever);
  const hbButton = new THREE.Mesh(track(new THREE.CylinderGeometry(0.01, 0.01, 0.024, 8)), satinSilverMat);
  hbButton.rotation.x = Math.PI / 2;
  hbButton.position.set(0, 0.02, 0.238);
  hbButton.userData = hbLever.userData;
  handbrakePivot.add(hbButton);

  // === 7. Vô lăng 3 chấu thể thao (`steering_wheel`) + trụ lái + cần xi-nhan động ===
  const steeringMount = new THREE.Group();
  steeringMount.position.set(driverX, 0.915, L - 1.01);
  steeringMount.rotation.x = 0.29;
  group.add(steeringMount);

  // Trụ lái & chụp cổ lái
  const columnShroud = new THREE.Mesh(track(new THREE.CylinderGeometry(0.068, 0.078, 0.24, 14)), dashMat);
  columnShroud.rotation.x = Math.PI / 2;
  columnShroud.position.z = 0.12;
  steeringMount.add(columnShroud);

  // Cần xi-nhan bên trái trụ lái (động theo trạng thái xi-nhan!)
  const stalkPivot = new THREE.Group();
  stalkPivot.position.set(0.055, 0.01, 0.08);
  steeringMount.add(stalkPivot);
  const turnStalk = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.022, 0.022)), dashSoftMat);
  turnStalk.position.set(0.068, 0, 0);
  turnStalk.userData = {
    cockpitAction: 'blinker' as CockpitActionId,
    cockpitLabel: 'Bật / Tắt xi-nhan (Z / C)',
  };
  stalkPivot.add(turnStalk);

  // Cần gạt mưa bên phải
  const wiperStalk = new THREE.Mesh(track(new THREE.BoxGeometry(0.12, 0.015, 0.016)), dashSoftMat);
  wiperStalk.position.set(-0.11, 0.01, 0.08);
  steeringMount.add(wiperStalk);

  // Nút chuẩn GLB: steering_wheel
  const steeringWheel = new THREE.Group();
  steeringWheel.name = 'steering_wheel';
  steeringMount.add(steeringWheel);

  // Vành vô lăng bọc da dày 17.8 cm bán kính
  const swRim = new THREE.Mesh(track(new THREE.TorusGeometry(0.178, 0.021, 14, 36)), leatherMat);
  steeringWheel.add(swRim);

  // Dải đánh dấu tâm 12 giờ tinh tế (giúp học viên canh thẳng lái như xe tập lái thật!)
  const swTopMark = new THREE.Mesh(track(new THREE.BoxGeometry(0.016, 0.044, 0.044)), satinSilverMat);
  swTopMark.position.set(0, 0.178, 0);
  steeringWheel.add(swTopMark);

  // Bầu túi khí trung tâm 3D
  const swBoss = new THREE.Mesh(track(new THREE.CylinderGeometry(0.074, 0.082, 0.048, 18)), leatherMat);
  swBoss.rotation.x = Math.PI / 2;
  swBoss.position.z = -0.008;
  steeringWheel.add(swBoss);

  // Vòng trang trí trung tâm trung lập (KHÔNG dùng logo thương hiệu xe thật!) + vùng bấm còi trực tiếp
  const swEmblemRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.022, 0.0038, 8, 20)), satinSilverMat);
  swEmblemRing.position.z = -0.034;
  steeringWheel.add(swEmblemRing);

  const swHornHit = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.068, 0.068, 0.016, 16)),
    track(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.001, depthWrite: false })),
  );
  swHornHit.rotation.x = Math.PI / 2;
  swHornHit.position.z = -0.032;
  swHornHit.userData = {
    cockpitAction: 'horn' as CockpitActionId,
    cockpitLabel: 'Bấm còi xe (phím G)',
  };
  steeringWheel.add(swHornHit);

  // 2 chấu ngang có cụm nút bấm + chấu dưới chữ V mạ bạc
  const swHorizSpoke = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.042, 0.024)), dashSoftMat);
  swHorizSpoke.position.set(0, -0.006, 0.006);
  steeringWheel.add(swHorizSpoke);

  const swSilverTrimL = new THREE.Mesh(track(new THREE.BoxGeometry(0.082, 0.014, 0.028)), satinSilverMat);
  swSilverTrimL.position.set(0.115, -0.024, 0.004);
  const swSilverTrimR = new THREE.Mesh(track(new THREE.BoxGeometry(0.082, 0.014, 0.028)), satinSilverMat);
  swSilverTrimR.position.set(-0.115, -0.024, 0.004);
  steeringWheel.add(swSilverTrimL, swSilverTrimR);

  const swBotSpokeL = new THREE.Mesh(track(new THREE.BoxGeometry(0.024, 0.155, 0.024)), satinSilverMat);
  swBotSpokeL.position.set(0.028, -0.095, 0.006);
  swBotSpokeL.rotation.z = -0.15;
  const swBotSpokeR = new THREE.Mesh(track(new THREE.BoxGeometry(0.024, 0.155, 0.024)), satinSilverMat);
  swBotSpokeR.position.set(-0.028, -0.095, 0.006);
  swBotSpokeR.rotation.z = 0.15;
  steeringWheel.add(swBotSpokeL, swBotSpokeR);

  // === 8. Ốp cửa trong hai bên (táp-pi cửa + tay nắm mở cửa mạ bạc + bệ tỳ tay) ===
  const doorCardGeo = track(new THREE.BoxGeometry(0.075, 0.56, 1.18));
  const doorArmGeo = track(new THREE.BoxGeometry(0.095, 0.065, 0.62));
  const doorHandleGeo = track(new THREE.BoxGeometry(0.025, 0.032, 0.11));
  for (const side of [1, -1]) {
    const card = new THREE.Mesh(doorCardGeo, dashSoftMat);
    card.position.set(side * (halfW - 0.06), 0.62, 1.32);
    group.add(card);

    const doorArm = new THREE.Mesh(doorArmGeo, leatherMat);
    doorArm.position.set(side * (halfW - 0.095), 0.67, 1.30);
    group.add(doorArm);

    const doorHandle = new THREE.Mesh(doorHandleGeo, satinSilverMat);
    doorHandle.position.set(side * (halfW - 0.095), 0.78, 1.48);
    group.add(doorHandle);
  }

  // === 9. Ghế phụ phía trước (nhìn sang phải trong góc 1 thấy rõ như video mẫu) ===
  const passSeat = new THREE.Group();
  passSeat.position.set(-driverX, 0.30, 1.14);
  group.add(passSeat);

  const cushion = new THREE.Mesh(track(new THREE.BoxGeometry(0.50, 0.14, 0.48)), seatFabricMat);
  cushion.position.set(0, 0.14, 0.06);
  passSeat.add(cushion);

  const backrest = new THREE.Mesh(track(new THREE.BoxGeometry(0.48, 0.62, 0.13)), seatFabricMat);
  backrest.position.set(0, 0.46, -0.17);
  backrest.rotation.x = -0.18;
  passSeat.add(backrest);

  const backInsert = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.46, 0.14)), seatInsertMat);
  backInsert.position.set(0, 0.46, -0.165);
  backInsert.rotation.x = -0.18;
  passSeat.add(backInsert);

  const headrest = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.20, 0.10)), seatFabricMat);
  headrest.position.set(0, 0.87, -0.23);
  passSeat.add(headrest);

  // === 10. Gương chiếu hậu trong xe (`mirror_C`) với mặt kính phản chiếu thời gian thực ===
  const mirrorCGroup = new THREE.Group();
  mirrorCGroup.name = 'mirror_C';
  mirrorCGroup.position.set(0, roofY - 0.175, L - 0.82);
  // Nghiêng nhẹ hướng về mắt người lái (+X)
  mirrorCGroup.rotation.y = 0.16;
  group.add(mirrorCGroup);

  const mStalk = new THREE.Mesh(track(new THREE.CylinderGeometry(0.009, 0.011, 0.08, 8)), dashMat);
  mStalk.position.set(0, 0.055, 0.03);
  mStalk.rotation.x = 0.45;
  mirrorCGroup.add(mStalk);

  const mHousing = new THREE.Mesh(track(new THREE.BoxGeometry(0.272, 0.076, 0.026)), dashMat);
  mirrorCGroup.add(mHousing);

  const mirrorCGlassMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      toneMapped: false,
    }),
  );
  const mirrorCGlass = new THREE.Mesh(track(createMirroredPlaneGeometry(0.254, 0.062)), mirrorCGlassMat);
  mirrorCGlass.position.set(0, 0, -0.0145);
  mirrorCGlass.rotation.y = Math.PI;
  mirrorCGroup.add(mirrorCGlass);

  // Gộp các phần tử tĩnh trong buồng lái & vô-lăng theo vật liệu để giảm draw-call GPU
  mergeStaticMeshesByMaterial(steeringWheel, {
    skipObjects: new Set<THREE.Object3D>([swHornHit]),
  });
  mergeStaticMeshesByMaterial(group, {
    skipObjects: new Set<THREE.Object3D>([
      steeringWheel,
      stalkPivot,
      shifterPivot,
      handbrakePivot,
      mirrorCGroup,
      hazardBtn,
      startStopBtn,
    ]),
  });

  const interactables: THREE.Object3D[] = [hazardBtn, startStopBtn, hbLever, hbButton, turnStalk, swHornHit];

  // === Hàm vẽ Canvas đồng hồ & màn hình trung tâm (tối ưu tần suất ~20 Hz) ===
  let lastClusterDraw = -1;
  let lastInfoHash = '';

  const drawCluster = (state: VehicleState, elapsedSec: number): void => {
    const ctx = clusterCtx;
    const w = 512;
    const h = 256;
    ctx.fillStyle = '#070b13';
    ctx.fillRect(0, 0, w, h);

    // Viền xanh neon mềm hai vòng đồng hồ giống xe sedan hiện đại trong video mẫu
    const drawDial = (
      cx: number,
      cy: number,
      r: number,
      valueNorm: number,
      redStart: number | null,
      labels: string[],
      subLabel: string,
    ): void => {
      // Vòng sáng xanh
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = '#0c1322';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#38bdf8';
      ctx.stroke();

      const startAng = Math.PI * 0.76;
      const sweep = Math.PI * 1.48;

      if (redStart !== null) {
        ctx.beginPath();
        ctx.arc(cx, cy, r - 11, startAng + sweep * redStart, startAng + sweep);
        ctx.lineWidth = 8;
        ctx.strokeStyle = '#ef4444';
        ctx.stroke();
      }

      const steps = labels.length - 1;
      for (let i = 0; i <= steps; i++) {
        const frac = i / steps;
        const ang = startAng + frac * sweep;
        const x0 = cx + Math.cos(ang) * (r - 16);
        const y0 = cy + Math.sin(ang) * (r - 16);
        const x1 = cx + Math.cos(ang) * (r - 6);
        const y1 = cy + Math.sin(ang) * (r - 6);
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = redStart !== null && frac >= redStart ? '#f87171' : '#e2e8f0';
        ctx.stroke();

        const tx = cx + Math.cos(ang) * (r - 30);
        const ty = cy + Math.sin(ang) * (r - 30);
        ctx.fillStyle = redStart !== null && frac >= redStart ? '#fca5a5' : '#cbd5e1';
        ctx.font = 'bold 14px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(labels[i], tx, ty);
      }

      ctx.fillStyle = '#64748b';
      ctx.font = '600 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(subLabel, cx, cy + 36);

      // Kim phát sáng đỏ-trắng
      const nAng = startAng + Math.max(0, Math.min(1, valueNorm)) * sweep;
      ctx.beginPath();
      ctx.moveTo(cx - Math.cos(nAng) * 14, cy - Math.sin(nAng) * 14);
      ctx.lineTo(cx + Math.cos(nAng) * (r - 18), cy + Math.sin(nAng) * (r - 18));
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = '#f97316';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, 8, 0, Math.PI * 2);
      ctx.fillStyle = '#e2e8f0';
      ctx.fill();
      ctx.restore();
    };

    const rpmNorm = Math.min(1, state.rpm / 6000);
    const kmh = Math.abs(state.speed) * 3.6;
    const speedNorm = Math.min(1, kmh / 120);

    drawDial(108, 134, 86, rpmNorm, 4 / 6, ['0', '1', '2', '3', '4', '5', '6'], 'x1000 RPM');
    drawDial(404, 134, 86, speedNorm, null, ['0', '20', '40', '60', '80', '100', '120'], 'km/h');

    // Màn hình đa thông tin giữa cụm đồng hồ
    ctx.fillStyle = '#0e172a';
    ctx.fillRect(204, 48, 104, 168);
    ctx.strokeStyle = '#1e3a5f';
    ctx.lineWidth = 2;
    ctx.strokeRect(204, 48, 104, 168);

    // Tốc độ số lớn
    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 44px ui-monospace, SFMono-Regular, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(Math.round(kmh)), 256, 104);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText('km/h', 256, 134);

    // Cấp số đang gài
    const gearLabel =
      state.transmission === 'AT'
        ? state.autoSelector === 'D' && state.autoActiveGear > 0
          ? `D${state.autoActiveGear}`
          : state.autoSelector
        : state.manualGear === -1
          ? 'R'
          : state.manualGear === 0
            ? 'N'
            : String(state.manualGear);
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(228, 152, 56, 38);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 26px ui-monospace, SFMono-Regular, monospace';
    ctx.fillText(gearLabel, 256, 173);

    // Xi-nhan trái/phải nhấp nháy
    const blinkOn = Math.floor(elapsedSec * 3.2) % 2 === 0;
    const leftOn = (state.blinker === -1 || state.hazard) && blinkOn;
    const rightOn = (state.blinker === 1 || state.hazard) && blinkOn;
    ctx.font = '900 22px system-ui, sans-serif';
    ctx.fillStyle = leftOn ? '#4ade80' : '#1e293b';
    ctx.fillText('◀', 218, 30);
    ctx.fillStyle = rightOn ? '#4ade80' : '#1e293b';
    ctx.fillText('▶', 294, 30);

    // Đèn cảnh báo phanh tay / dây an toàn / chết máy
    ctx.font = '800 12px system-ui, sans-serif';
    ctx.fillStyle = state.handbrake ? '#ef4444' : '#1e293b';
    ctx.fillText('(P)', 226, 204);
    ctx.fillStyle = !state.seatbelt ? '#ef4444' : '#22c55e';
    ctx.fillText('AT', 256, 204);
    ctx.fillStyle = state.engineRunning ? '#22c55e' : '#ef4444';
    ctx.fillText('ENG', 286, 204);

    clusterTex.needsUpdate = true;
  };

  const drawInfoScreen = (info: CockpitExamTelemetry): void => {
    const hash = `${info.stationLabel}|${info.score}|${Math.floor(info.elapsedSec)}|${info.statusText}|${info.lampState}`;
    if (hash === lastInfoHash) return;
    lastInfoHash = hash;

    const ctx = infoCtx;
    const w = 512;
    const h = 256;
    ctx.fillStyle = '#091221';
    ctx.fillRect(0, 0, w, h);

    // Thanh tiêu đề xanh đậm
    ctx.fillStyle = '#123a7a';
    ctx.fillRect(0, 0, w, 52);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 22px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('THI SÁT HẠCH · HẠNG B', 18, 27);

    ctx.fillStyle = '#fde047';
    ctx.textAlign = 'right';
    ctx.font = '800 22px ui-monospace, SFMono-Regular, monospace';
    ctx.fillText(formatMMSS(info.elapsedSec), w - 18, 27);

    // Điểm số nổi bật bên trái
    ctx.fillStyle = '#0f1d34';
    ctx.fillRect(16, 68, 152, 118);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ĐIỂM SỐ', 92, 92);
    ctx.fillStyle = info.score >= 80 ? '#4ade80' : '#f87171';
    ctx.font = '900 58px ui-monospace, SFMono-Regular, monospace';
    ctx.fillText(String(info.score), 92, 145);

    // Bài hiện tại & trạng thái bên phải
    ctx.fillStyle = '#93c5fd';
    ctx.font = '700 18px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('BÀI HIỆN TẠI', 186, 86);

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 24px system-ui, sans-serif';
    const stText = info.stationLabel.length > 22 ? `${info.stationLabel.slice(0, 21)}…` : info.stationLabel;
    ctx.fillText(stText, 186, 122);

    ctx.fillStyle = info.lampState === 'fault' ? '#fca5a5' : info.lampState === 'warn' ? '#fde68a' : '#cbd5e1';
    ctx.font = '600 17px system-ui, sans-serif';
    const msg = info.statusText.length > 30 ? `${info.statusText.slice(0, 29)}…` : info.statusText;
    ctx.fillText(msg, 186, 162);

    // Thanh chân trạng thái
    ctx.fillStyle = '#111c2f';
    ctx.fillRect(0, 204, w, 52);
    ctx.fillStyle = info.lampState === 'fault' ? '#ef4444' : '#22c55e';
    ctx.beginPath();
    ctx.arc(32, 230, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '700 18px system-ui, sans-serif';
    ctx.fillText(
      info.lampState === 'fault' ? 'CẢNH BÁO LỖI / NGUY HIỂM' : 'CHẤM ĐIỂM TỰ ĐỘNG QCVN 15',
      54,
      231,
    );

    infoTex.needsUpdate = true;

    // Cập nhật màu đèn 2 màu QCVN trong xe
    if (info.lampState === 'fault') {
      inCarLampMat.color.setHex(0x7f1d1d);
      inCarLampMat.emissive.setHex(0xef4444);
      inCarLampMat.emissiveIntensity = 2.0;
    } else if (info.lampState === 'warn') {
      inCarLampMat.color.setHex(0x78350f);
      inCarLampMat.emissive.setHex(0xf59e0b);
      inCarLampMat.emissiveIntensity = 1.6;
    } else {
      inCarLampMat.color.setHex(0x14532d);
      inCarLampMat.emissive.setHex(0x22c55e);
      inCarLampMat.emissiveIntensity = 1.4;
    }
  };

  const update = (
    state: VehicleState,
    elapsedSec: number,
    examInfo: CockpitExamTelemetry,
    isCockpitActive: boolean,
  ): void => {
    // Vô lăng xoay đúng góc ±540°
    steeringWheel.rotation.z = -(state.steeringWheelDeg * Math.PI) / 180;

    if (!isCockpitActive) return;

    // Cần xi-nhan nghiêng theo hướng bật
    stalkPivot.rotation.z = state.blinker === -1 ? -0.18 : state.blinker === 1 ? 0.18 : 0;

    // Cần số nghiêng thực tế theo số AT/MT
    if (state.transmission === 'AT') {
      const idx = state.autoSelector === 'P' ? -0.22 : state.autoSelector === 'R' ? -0.07 : state.autoSelector === 'N' ? 0.08 : 0.22;
      shifterPivot.rotation.set(idx, 0, 0);
    } else {
      const g = state.manualGear;
      const pitch = g === 1 || g === 3 || g === 5 ? 0.20 : g === 2 || g === 4 || g === -1 ? -0.20 : 0;
      const roll = g === 1 || g === 2 ? 0.16 : g === 5 || g === -1 ? -0.16 : 0;
      shifterPivot.rotation.set(pitch, 0, roll);
    }

    // Cần phanh tay dựng lên khi kéo
    handbrakePivot.rotation.x = state.handbrake ? -0.42 : -0.04;

    // Nút đèn khẩn cấp sáng nhấp nháy nổi bật khi bật hoặc có tình huống nguy hiểm
    const blinkOn = Math.floor(elapsedSec * 3.4) % 2 === 0;
    const isUrgent = state.hazard || examInfo.lampState === 'fault';
    hazardBtnMat.emissiveIntensity = isUrgent ? (blinkOn ? 2.6 : 0.75) : 0.55;

    // Đèn nút đề nổ Start/Stop sáng xanh khi nổ máy, vàng cam khi tắt máy
    startStopMat.emissive.setHex(state.engineRunning ? 0x22c55e : 0xf59e0b);
    startStopMat.emissiveIntensity = state.engineRunning ? 0.85 : 1.25;

    // Cập nhật đồng hồ ~20 Hz để cực mượt mà không tốn CPU
    if (elapsedSec - lastClusterDraw >= 0.05 || lastClusterDraw < 0) {
      lastClusterDraw = elapsedSec;
      drawCluster(state, elapsedSec);
      drawInfoScreen(examInfo);
    }
  };

  const setMirrorCTexture = (tex: THREE.Texture | null): void => {
    mirrorCGlassMat.map = tex;
    mirrorCGlassMat.color.setHex(tex ? 0xffffff : 0x8ea4bc);
    mirrorCGlassMat.needsUpdate = true;
  };

  const dispose = (): void => {
    for (const item of disposables) {
      item.dispose();
    }
  };

  return {
    group,
    steeringWheel,
    mirrorCGroup,
    mirrorCGlass,
    interactables,
    update,
    setMirrorCTexture,
    dispose,
  };
}
