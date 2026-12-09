import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from '../../cau-1-600-glass/node_modules/esbuild/lib/main.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const appRoot = path.resolve(__dirname, '..');

async function loadBundle() {
  const entry = `
    export { buildCourse } from './src/course/builder.ts';
    export { TrafficLightController } from './src/course/trafficLight.ts';
    export { VehiclePhysics } from './src/vehicle/physics.ts';
    export { ExamEngine } from './src/rules/examEngine.ts';
    export { AutopilotController } from './src/auto/autopilot.ts';
    export { CoachController } from './src/coach/coachController.ts';
  `;
  const result = await esbuild.build({
    stdin: { contents: entry, resolveDir: appRoot, loader: 'ts' },
    bundle: true,
    platform: 'node',
    format: 'esm',
    write: false,
  });
  const code = result.outputFiles[0].text;
  const dataUrl = `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`;
  return import(dataUrl);
}

const {
  buildCourse,
  TrafficLightController,
  VehiclePhysics,
  ExamEngine,
  AutopilotController,
  CoachController,
} = await loadBundle();

let passed = 0;
let failed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  PASS: ${name}`);
  } catch (err) {
    failed++;
    console.error(`  FAIL: ${name}\n        ${err instanceof Error ? err.message : String(err)}`);
  }
}

console.log('=== Giai đoạn 4 + Cập nhật sơ đồ sân: Kiểm thử tự động ===');

const layoutB = buildCourse('B');
const dt = 1 / 120;

// 1. Kiểm tra hàng rào chặn cứng 4 hướng (không bao giờ lọt ra khỏi map)
test('1. Hàng rào bao quanh chặn cứng xe cả 4 hướng Đông/Tây/Nam/Bắc', () => {
  const fb = layoutB.fenceBounds;
  const cx = (fb.minX + fb.maxX) * 0.5;
  const cz = (fb.minZ + fb.maxZ) * 0.5;
  const dirs = [
    { label: 'Bắc (-Z)', x: cx, z: fb.minZ + 6, yaw: Math.PI },
    { label: 'Nam (+Z)', x: cx, z: fb.maxZ - 6, yaw: 0 },
    { label: 'Đông (+X)', x: fb.maxX - 6, z: cz, yaw: Math.PI / 2 },
    { label: 'Tây (-X)', x: fb.minX + 6, z: cz, yaw: -Math.PI / 2 },
  ];

  for (const d of dirs) {
    const phys = new VehiclePhysics('B', 'AT', { x: d.x, z: d.z, yaw: d.yaw, handbrake: false }, layoutB.ground);
    phys.setAutoSelector('D', 0.5);
    for (let i = 0; i < 600; i++) {
      phys.step(
        dt,
        { throttle: 0.9, brake: 0, clutch: 0, steerAxis: 0, steerTargetDeg: 0, autoCenterSteer: true },
        layoutB.ground,
      );
    }
    const s = phys.state;
    const dim = phys.spec.dimensions;
    const fx = Math.sin(s.yaw);
    const fz = Math.cos(s.yaw);
    const lx = Math.cos(s.yaw);
    const lz = -Math.sin(s.yaw);
    const uF = dim.wheelbase + dim.frontOverhang;
    const uR = -dim.rearOverhang;
    const hw = dim.width * 0.5;
    const corners = [
      [s.x + fx * uF + lx * hw, s.z + fz * uF + lz * hw],
      [s.x + fx * uF - lx * hw, s.z + fz * uF - lz * hw],
      [s.x + fx * uR + lx * hw, s.z + fz * uR + lz * hw],
      [s.x + fx * uR - lx * hw, s.z + fz * uR - lz * hw],
    ];
    for (const [kx, kz] of corners) {
      assert.ok(kx >= fb.minX && kx <= fb.maxX, `${d.label}: góc X=${kx} vượt hàng rào [${fb.minX}, ${fb.maxX}]`);
      assert.ok(kz >= fb.minZ && kz <= fb.maxZ, `${d.label}: góc Z=${kz} vượt hàng rào [${fb.minZ}, ${fb.maxZ}]`);
    }
  }
});

// 2. Kiểm tra sân nền đường lộ + đảo cỏ không đè đường + nền bê tông + bãi xe chờ trên cả 6 hạng
test('2. Bố cục sân thực tế (đảo cỏ, nền bê tông, bãi chờ, hàng rào) sạch không chồng lấn trên 6 hạng', () => {
  for (const cls of ['B', 'C1', 'C', 'D1', 'D2', 'D']) {
    const lo = buildCourse(cls);
    assert.ok(lo.grassPolygons.length >= 3, `Hạng ${cls}: chỉ có ${lo.grassPolygons.length} đảo cỏ (< 3)`);
    assert.equal(lo.concretePads.length, 3, `Hạng ${cls}: thiếu 3 nền bê tông Bài 4/7/10`);
    assert.ok(lo.fenceBounds.maxX > lo.fenceBounds.minX + 100);
    assert.ok(lo.waitingLot.maxX > lo.waitingLot.minX + 10);

    // Đảo cỏ sinh từ khoảng trống giữa các đường: tim đường, vạch dừng không được nằm trong cỏ
    const inRing = (px, pz, ring) => {
      let inside = false;
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const a = ring[i];
        const b = ring[j];
        if (a.z > pz !== b.z > pz && px < ((b.x - a.x) * (pz - a.z)) / (b.z - a.z) + a.x) inside = !inside;
      }
      return inside;
    };
    const inGrass = (p) =>
      lo.grassPolygons.some((isl) => inRing(p.x, p.z, isl.outer) && !isl.holes.some((h) => inRing(p.x, p.z, h)));
    for (const p of lo.referenceLoop) {
      assert.equal(inGrass(p), false, `Hạng ${cls}: tim đường chạy mẫu (${p.x.toFixed(1)}, ${p.z.toFixed(1)}) nằm trong đảo cỏ`);
    }
    for (const st of lo.stations) {
      assert.equal(inGrass(st.spawnPose), false, `Hạng ${cls}: điểm xuất phát bài ${st.id} nằm trong đảo cỏ`);
    }
  }
});

// Helper chạy 1 bài bằng Autopilot thuần vật lý ở 120 Hz qua ExamEngine
function runAutopilotStation(stationId, tx = 'AT', passIndex = 1, maxSec = 75) {
  const st = layoutB.stations.find((s) => s.id === stationId);
  assert.ok(st, `Không thấy bài ${stationId}`);

  let spawn = st.spawnPose;
  if (stationId === 'nga_tu') {
    const pass = layoutB.intersection.passes.find((p) => p.passIndex === passIndex);
    assert.ok(pass, `Không thấy lượt ngã tư ${passIndex}`);
    const fx = Math.sin(pass.entryPose.yaw);
    const fz = Math.cos(pass.entryPose.yaw);
    spawn = {
      x: pass.entryPose.x - fx * 4.8,
      z: pass.entryPose.z - fz * 4.8,
      yaw: pass.entryPose.yaw,
    };
  }

  const phys = new VehiclePhysics(
    'B',
    tx,
    { x: spawn.x, z: spawn.z, yaw: spawn.yaw, handbrake: true },
    layoutB.ground,
  );
  const tl = new TrafficLightController(layoutB.intersection.defaultCycle);
  const engine = new ExamEngine(layoutB, phys.spec, { mode: 'practice', disableRandomHazard: true });
  engine.startPracticeAtStation(stationId, phys.state, null);

  const auto = new AutopilotController(layoutB, phys.spec);
  auto.startStation(stationId, passIndex);

  let usedReverse = false;
  let reachedHighSpeed = 0;
  const maxSteps = Math.round(maxSec / dt);
  for (let i = 0; i < maxSteps; i++) {
    tl.step(dt);
    const ctrl = auto.step(dt, phys, tl.getState());
    const ev = phys.step(dt, ctrl, layoutB.ground);
    if (phys.state.speed < -0.2) usedReverse = true;
    const kmh = Math.abs(phys.state.speed) * 3.6;
    if (kmh > reachedHighSpeed) reachedHighSpeed = kmh;
    engine.step(dt, phys.state, tl.getState(), { stalledThisStep: ev.stalledThisStep });
    if (auto.isFinished) break;
  }

  return {
    finished: auto.isFinished,
    score: engine.getScore(),
    faults: engine.getFaults(),
    usedReverse,
    reachedHighSpeed,
    stationState: engine.getStationStatus(stationId),
  };
}

// 3. Kiểm thử Autopilot đạt 100/100 (0 lỗi) trên TẤT CẢ 11 bài Hạng B
const stationChecks = [
  { id: 'xuat_phat', tx: 'AT', label: 'Bài 1 · Xuất phát (AT)' },
  { id: 'xuat_phat', tx: 'MT', label: 'Bài 1 · Xuất phát (MT)' },
  { id: 'nguoi_di_bo', tx: 'AT', label: 'Bài 2 · Người đi bộ (AT)' },
  { id: 'doc', tx: 'AT', label: 'Bài 3 · Dừng & khởi hành ngang dốc 10% (AT)' },
  { id: 'doc', tx: 'MT', label: 'Bài 3 · Dừng & khởi hành ngang dốc 10% (MT)' },
  { id: 'vet_banh_vuong_goc', tx: 'AT', label: 'Bài 4 · Vệt bánh xe & Đường vòng vuông góc (AT)' },
  { id: 'nga_tu', tx: 'AT', pass: 1, label: 'Bài 5 · Ngã tư Lượt 1 (Đi thẳng B-N)' },
  { id: 'nga_tu', tx: 'AT', pass: 2, label: 'Bài 5 · Ngã tư Lượt 2 (Đi thẳng Đ-T)' },
  { id: 'nga_tu', tx: 'AT', pass: 3, label: 'Bài 5 · Ngã tư Lượt 3 (Rẽ trái)' },
  { id: 'nga_tu', tx: 'AT', pass: 4, label: 'Bài 5 · Ngã tư Lượt 4 (Rẽ phải)' },
  { id: 'quanh_co', tx: 'AT', label: 'Bài 6 · Đường vòng quanh co chữ S (AT)' },
  { id: 'ghep_doc', tx: 'AT', label: 'Bài 7 · Ghép xe dọc vào nơi đỗ (AT, số lùi R thật)', requireRev: true },
  { id: 'duong_sat', tx: 'AT', label: 'Bài 8 · Tạm dừng đường sắt (AT)' },
  { id: 'doi_so', tx: 'AT', label: 'Bài 9 · Thay đổi số trên đường bằng (AT)' },
  { id: 'doi_so', tx: 'MT', label: 'Bài 9 · Thay đổi số trên đường bằng (MT)' },
  { id: 'ghep_ngang', tx: 'AT', label: 'Bài 10 · Ghép xe ngang vào nơi đỗ (AT, số lùi R thật)', requireRev: true },
  { id: 'ket_thuc', tx: 'AT', label: 'Bài 11 · Kết thúc (AT)' },
];

for (const c of stationChecks) {
  test(`3. Autopilot 100/100: ${c.label}`, () => {
    const r = runAutopilotStation(c.id, c.tx, c.pass ?? 1, 80);
    const faultSummary = r.faults.map((f) => `${f.id}(${f.detail ?? f.name})`).join(', ');
    assert.equal(r.finished, true, `${c.label}: chưa hoàn thành bài trong 80s (lỗi: ${faultSummary})`);
    assert.equal(r.score, 100, `${c.label}: điểm = ${r.score}/100, lỗi: [${faultSummary}]`);
    assert.equal(r.faults.length, 0, `${c.label}: phát sinh lỗi [${faultSummary}]`);
    if (c.requireRev) {
      assert.equal(r.usedReverse, true, `${c.label}: phải thực sự lùi bằng số R`);
    }
  });
}

// 4. Kiểm tra CoachController (tiến bước, cảnh báo <10 cm không tự phanh, Làm lại bước)
test('4. Tập có thầy: tiến bước Bài 1, cảnh báo <10cm không tự phanh, Làm lại bước khôi phục tư thế', () => {
  const st1 = layoutB.stations[0];
  const phys = new VehiclePhysics(
    'B',
    'AT',
    { x: st1.spawnPose.x, z: st1.spawnPose.z, yaw: st1.spawnPose.yaw, handbrake: true },
    layoutB.ground,
  );
  const coach = new CoachController(layoutB, phys.spec, 'full', []);
  const firstCue = coach.startStation('xuat_phat', phys.state);
  assert.ok(firstCue && firstCue.includes('dây an toàn'));
  assert.equal(coach.getStatus().stepIndex, 1);

  // Bước 1 xong khi thắt dây an toàn
  phys.toggleSeatbelt();
  const r1 = coach.update(dt, phys.state);
  assert.ok(r1.voiceText && r1.voiceText.includes('số D'));
  assert.equal(coach.getStatus().stepIndex, 2);

  // Di chuyển nhẹ rồi bấm "Làm lại bước" -> phải quay về đúng tọa độ bước 2
  const snapX = phys.state.x;
  phys.setHandbrake(false);
  phys.setAutoSelector('D', 0.6);
  for (let i = 0; i < 60; i++) {
    phys.step(
      dt,
      { throttle: 0.4, brake: 0, clutch: 0, steerAxis: 0, steerTargetDeg: 0, autoCenterSteer: true },
      layoutB.ground,
    );
  }
  assert.notEqual(phys.state.x, snapX);
  coach.retryCurrentStep(phys);
  assert.ok(Math.abs(phys.state.x - snapX) < 0.05, 'Làm lại bước phải khôi phục vị trí đầu bước');

  // Kiểm tra cảnh báo < 10 cm ở Bài 6 (quanh_co) KHÔNG làm phanh xe
  const st6 = layoutB.stations.find((s) => s.id === 'quanh_co');
  const b6LimL = layoutB.limitLines.find((l) => l.id === 'b6_lim_L');
  const p0 = b6LimL.points[0];
  const f6x = Math.sin(st6.entryPose.yaw);
  const f6z = Math.cos(st6.entryPose.yaw);
  const l6x = Math.cos(st6.entryPose.yaw);
  const l6z = -Math.sin(st6.entryPose.yaw);
  const latOff =
    phys.spec.dimensions.frontTrack * 0.5 +
    phys.spec.dimensions.rearTireWidth * 0.5 +
    b6LimL.width * 0.5 +
    0.05;
  // Đặt xe sao cho mép bánh FL cách mép vạch b6_lim_L đúng ~5 cm (< 10 cm)
  const phys6 = new VehiclePhysics(
    'B',
    'AT',
    {
      x: p0.x + f6x * 0.5 - l6x * latOff,
      z: p0.z + f6z * 0.5 - l6z * latOff,
      yaw: st6.entryPose.yaw,
      handbrake: false,
    },
    layoutB.ground,
  );
  coach.startStation('quanh_co', phys6.state);
  const speedBefore = phys6.state.speed;
  const nearRes = coach.update(dt, phys6.state);
  assert.ok(nearRes.nearLineWarning && nearRes.nearLineWarning.includes('sắp đè vạch'), 'Phải nhắc khi cách vạch < 10 cm');
  assert.equal(phys6.state.speed, speedBefore, 'Thầy dạy chỉ nhắc, KHÔNG tự phanh thay người lái');
});

if (failed > 0) {
  console.error(`\nGiai đoạn 4: ${passed} ĐẠT, ${failed} THẤT BẠI.`);
  process.exit(1);
}
console.log(`\nHoàn tất Giai đoạn 4: ${passed} bài kiểm thử ĐẠT 100%.`);
