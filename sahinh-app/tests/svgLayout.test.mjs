import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(__dirname, '..');
const require = createRequire(import.meta.url);
const esbuild = require(path.join(appRoot, '../cau-1-600-glass/node_modules/esbuild'));

// Giả lập tối thiểu document/canvas để kiểm thử buildCourse3D trên Node
if (typeof globalThis.document === 'undefined') {
  const noop = () => {};
  const fakeGrad = { addColorStop: noop };
  const fakeCtx = new Proxy(
    {
      fillStyle: '#000',
      strokeStyle: '#000',
      lineWidth: 1,
      font: '12px sans-serif',
      textAlign: 'center',
      textBaseline: 'middle',
      createLinearGradient: () => fakeGrad,
      createRadialGradient: () => fakeGrad,
      measureText: (t) => ({ width: String(t).length * 8 }),
      getImageData: () => ({ data: new Uint8ClampedArray(16) }),
    },
    {
      get(target, prop) {
        if (prop in target) return target[prop];
        return noop;
      },
    },
  );
  globalThis.document = {
    createElement: () => ({
      width: 256,
      height: 256,
      getContext: () => fakeCtx,
    }),
  };
}

const bundleOut = path.join(os.tmpdir(), `sahinh-svglayout-test-${Date.now()}.mjs`);
await esbuild.build({
  stdin: {
    contents: `
      export { buildCourseFromSvg, createCourseLayout } from './src/course/buildFromSvg.ts';
      export { buildCourse } from './src/course/builder.ts';
      export { loadSvgMap } from './src/course/svgMap.ts';
      export { getVehicleSpec } from './src/vehicle/specs.ts';
      export { VehiclePhysics } from './src/vehicle/physics.ts';
      export { ExamEngine } from './src/rules/examEngine.ts';
      export { AutopilotController } from './src/auto/autopilot.ts';
      export { CoachController } from './src/coach/coachController.ts';
      export { TrafficLightController } from './src/course/trafficLight.ts';
      export { buildCourse3D, buildMergedCurbsGeometry } from './src/view/courseMesh.ts';
      export { DEFAULT_SETTINGS, loadSahinhStore } from './src/core/storage.ts';
    `,
    resolveDir: appRoot,
    loader: 'ts',
  },
  outfile: bundleOut,
  bundle: true,
  format: 'esm',
  platform: 'node',
  nodePaths: [path.join(appRoot, '../cau-1-600-glass/node_modules')],
  logLevel: 'silent',
});

const mod = await import(pathToFileURL(bundleOut).href);

function boxesOverlap(a, b) {
  return a.minX < b.maxX && a.maxX > b.minX && a.minZ < b.maxZ && a.maxZ > b.minZ;
}

function pointInsideBoxStrict(p, b, eps = 0.05) {
  return p.x > b.minX + eps && p.x < b.maxX - eps && p.z > b.minZ + eps && p.z < b.maxZ - eps;
}

function signedArea(pts) {
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    sum += a.x * b.z - b.x * a.z;
  }
  return sum * 0.5;
}

// 1. Mặc định createCourseLayout('B') giữ bố cục QCVN cũ (không làm thay đổi builder.ts)
const defLayout = mod.createCourseLayout('B');
const qcvnLayout = mod.buildCourse('B');
assert.equal(defLayout.layoutKind, 'qcvn');
assert.equal(defLayout.stations.length, qcvnLayout.stations.length);
assert.deepEqual(
  defLayout.stations.map((s) => s.id),
  qcvnLayout.stations.map((s) => s.id),
);

// 2. Dựng bố cục SVG qua createCourseLayout('B', { layout: 'svg' }) & buildCourseFromSvg('B')
const svgLayout = mod.createCourseLayout('B', { layout: 'svg' });
assert.equal(svgLayout.layoutKind, 'svg');

// 3. Giữ nguyên thứ tự 11 bài bắt buộc
const expectedOrder = [
  'xuat_phat',
  'nguoi_di_bo',
  'doc',
  'vet_banh_vuong_goc',
  'nga_tu',
  'quanh_co',
  'ghep_doc',
  'duong_sat',
  'doi_so',
  'ghep_ngang',
  'ket_thuc',
];
assert.deepEqual(
  svgLayout.stations.map((s) => s.id),
  expectedOrder,
  'Thứ tự 11 bài không khớp',
);
assert.deepEqual(
  svgLayout.stations.map((s) => s.order),
  [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
);

// 4. Không có 2 bài nào chồng khung bounds lên nhau
for (let i = 0; i < svgLayout.stations.length; i++) {
  for (let j = i + 1; j < svgLayout.stations.length; j++) {
    const a = svgLayout.stations[i];
    const b = svgLayout.stations[j];
    assert.ok(
      !boxesOverlap(a.bounds, b.bounds),
      `Khung bài ${a.id} và ${b.id} bị chồng lên nhau`,
    );
  }
}

// 5. Đủ 4 lượt ngã tư đúng hướng và thao tác bắt buộc
assert.equal(svgLayout.intersection.passes.length, 4);
const [p1, p2, p3, p4] = svgLayout.intersection.passes;
assert.equal(p1.orderAfterStation, 'vet_banh_vuong_goc');
assert.equal(p1.maneuver, 'straight');
assert.equal(p1.axis, 'NS');
assert.ok(p1.exitPose.z < p1.entryPose.z, 'Lượt 1 phải đi Nam -> Bắc');

assert.equal(p2.orderAfterStation, 'quanh_co');
assert.equal(p2.maneuver, 'straight');
assert.equal(p2.axis, 'EW');
assert.ok(p2.exitPose.x < p2.entryPose.x, 'Lượt 2 phải đi Đông -> Tây');

assert.equal(p3.orderAfterStation, 'ghep_doc');
assert.equal(p3.maneuver, 'left');
assert.equal(p3.axis, 'NS');
assert.ok(p3.exitPose.x > p3.entryPose.x, 'Lượt 3 phải đi Bắc -> Đông (rẽ trái)');

assert.equal(p4.orderAfterStation, 'ghep_ngang');
assert.equal(p4.maneuver, 'right');
assert.equal(p4.axis, 'EW');
assert.ok(p4.exitPose.z > p4.entryPose.z, 'Lượt 4 phải đi Tây -> Nam (rẽ phải)');
assert.equal(svgLayout.intersection.poles.length, 4);

// 6. Không để cỏ hoặc bó vỉa lấn vào lòng đường ngã tư
const intBox = svgLayout.stations.find((s) => s.id === 'nga_tu').bounds;
for (const g of svgLayout.grassPolygons) {
  for (let i = 0; i < g.outer.length; i++) {
    const a = g.outer[i];
    const b = g.outer[(i + 1) % g.outer.length];
    const mid = { x: (a.x + b.x) * 0.5, z: (a.z + b.z) * 0.5 };
    assert.ok(!pointInsideBoxStrict(a, intBox, 0.1), `Đỉnh cỏ lấn ngã tư: (${a.x}, ${a.z})`);
    assert.ok(!pointInsideBoxStrict(mid, intBox, 0.1), `Cạnh cỏ lấn ngã tư: (${mid.x}, ${mid.z})`);
  }
}
for (const curb of svgLayout.curbLines) {
  assert.ok(curb.height >= 0.15, `Bó vỉa ${curb.id} thấp hơn 0,15 m`);
  for (const pt of curb.points) {
    assert.ok(!pointInsideBoxStrict(pt, intBox, 0.2), `Bó vỉa ${curb.id} lấn ngã tư`);
  }
}

// 7. Hành lang giữa bài 11 (zone4_co6) và bài 4 (zone4_co1..4) rộng >= 6 m
const rawMap = mod.loadSvgMap();
const b11Grass = rawMap.grassPolygons.find((g) => g.id === 'zone4_co6');
const b4Grasses = rawMap.grassPolygons.filter((g) => /^zone4_co[1-4]$/.test(g.id));
const b11MaxX = Math.max(...b11Grass.outer.map((p) => p.x));
const b4MinX = Math.min(...b4Grasses.flatMap((g) => g.outer.map((p) => p.x)));
assert.ok(b4MinX - b11MaxX >= 6.0, `Hành lang bài 11–4 hẹp: ${(b4MinX - b11MaxX).toFixed(2)} m`);

// 8. Đường chữ S rộng đều >= 3,5 m và đủ 4 đa giác bê tông chữ S
for (const sr of rawMap.sRoads) {
  assert.ok(sr.width >= 3.5, `Đường chữ S ${sr.id} hẹp: ${sr.width} m`);
}
assert.equal(svgLayout.concretePolygons.length, 4);

// 9. Đủ vạch dừng, vạch canh dừng, vạch đi bộ, ô đỗ 4 góc CCW đúng công thức QCVN, biển báo & 5 vùng nguy hiểm ngoài bài
for (const stId of ['xuat_phat', 'nguoi_di_bo', 'doc', 'nga_tu', 'duong_sat', 'ket_thuc']) {
  assert.ok(
    svgLayout.stopLines.some((sl) => sl.stationId === stId),
    `Thiếu vạch dừng cho bài ${stId}`,
  );
}
for (const stId of ['nguoi_di_bo', 'doc', 'duong_sat', 'nga_tu']) {
  assert.ok(
    svgLayout.stopGuides.some((sg) => sg.stationId === stId),
    `Thiếu vạch canh dừng cho bài ${stId}`,
  );
}
assert.ok(svgLayout.crosswalks.length >= 5, 'Phải có ít nhất 5 vạch đi bộ (Bài 2 + 4 nhánh ngã tư)');

const specB = mod.getVehicleSpec('B').dimensions;
const pzDoc = svgLayout.parkingZones.find((z) => z.stationId === 'ghep_doc');
const pzNgang = svgLayout.parkingZones.find((z) => z.stationId === 'ghep_ngang');
assert.ok(pzDoc && pzNgang, 'Thiếu ô đỗ ghép dọc hoặc ghép ngang');
assert.ok(Math.abs(pzDoc.length - (specB.length + 1.0)) < 0.01);
assert.ok(Math.abs(pzDoc.width - (specB.width + 0.6)) < 0.01);
assert.ok(Math.abs(pzNgang.length - 1.5 * specB.length) < 0.01);
assert.ok(Math.abs(pzNgang.width - 1.25 * specB.width) < 0.01);
assert.ok(signedArea(pzDoc.corners) > 0, '4 góc ghép dọc phải ngược chiều kim đồng hồ');
assert.ok(signedArea(pzNgang.corners) > 0, '4 góc ghép ngang phải ngược chiều kim đồng hồ');

// Đủ 3 biển bài đổi số cách nhau 25 m
const sign1 = svgLayout.signs.find((s) => s.stationId === 'doi_so' && s.kind === 'shift_start');
const sign2 = svgLayout.signs.find((s) => s.stationId === 'doi_so' && s.kind === 'speed_min');
const sign3 = svgLayout.signs.find((s) => s.stationId === 'doi_so' && s.kind === 'speed_max');
assert.ok(sign1 && sign2 && sign3, 'Thiếu biển báo Bài 9');
assert.ok(Math.abs(Math.abs(sign1.position.x - sign2.position.x) - 25) < 0.01);
assert.ok(Math.abs(Math.abs(sign2.position.x - sign3.position.x) - 25) < 0.01);

// 5 vùng nguy hiểm nằm hoàn toàn ngoài khung 11 bài
assert.equal(svgLayout.hazardZones.length, 5);
for (const hz of svgLayout.hazardZones) {
  for (const st of svgLayout.stations) {
    assert.ok(
      !pointInsideBoxStrict(hz.position, st.bounds, 0),
      `Vùng nguy hiểm ${hz.id} nằm trong bài ${st.id}`,
    );
  }
}

// 10. Kiểm tra cao độ dốc (> 15%, đỉnh ~2,4 m, thả dốc dài thoáng) & tùy chọn rampMode / railGaugeMode
const flatY = svgLayout.ground.heightAt(0, 0);
const crestX = svgLayout.ramp.startCenter.x + svgLayout.ramp.upLength + svgLayout.ramp.crestLength * 0.5;
const crestY = svgLayout.ground.heightAt(crestX, svgLayout.ramp.startCenter.z);
assert.equal(flatY, 0);
assert.ok(svgLayout.ramp.upGrade > 0.15, `Độ dốc cầu phải > 15%, nhận ${(svgLayout.ramp.upGrade * 100).toFixed(1)}%`);
assert.ok(Math.abs(crestY - 2.4) < 0.08, `Cao đỉnh dốc 16% phải ~2,4 m, nhận ${crestY}`);
assert.ok(svgLayout.ramp.downLength >= 20, `Đoạn thả dốc xuống phải đủ dài (>= 20 m), nhận ${svgLayout.ramp.downLength}`);
const rampEndX = svgLayout.ramp.startCenter.x + svgLayout.ramp.upLength + svgLayout.ramp.crestLength + svgLayout.ramp.downLength;
assert.ok(58.6 - rampEndX >= 15.0, `Đoạn đường bằng sau chân dốc phải thoáng (>= 15 m), nhận ${(58.6 - rampEndX).toFixed(2)} m`);
assert.equal(svgLayout.railCrossing.railGauge, 1.435);

const svgOptLayout = mod.buildCourseFromSvg('B', { rampMode: 'svg', railGaugeMode: 'svg' });
assert.ok(Math.abs(svgOptLayout.ramp.upLength - rawMap.ramp.upLength) < 0.01);
assert.ok(Math.abs(svgOptLayout.railCrossing.railGauge - 1.2) < 0.01);

// 11. Kiểm tra dựng được cho đủ 6 hạng xe (B, C1, C, D1, D2, D)
for (const cls of ['B', 'C1', 'C', 'D1', 'D2', 'D']) {
  const lay = mod.buildCourseFromSvg(cls);
  assert.equal(lay.stations.length, 11);
  assert.equal(lay.parkingZones.length, 2);
}

// 12. Tích hợp với vật lý xe, chấm điểm, autopilot, coach và dựng lưới 3D (ngân sách draw call < 300)
const tl = new mod.TrafficLightController(svgLayout.intersection.defaultCycle);
const physics = new mod.VehiclePhysics(
  'B',
  'AT',
  {
    x: svgLayout.stations[0].spawnPose.x,
    z: svgLayout.stations[0].spawnPose.z,
    yaw: svgLayout.stations[0].spawnPose.yaw,
    handbrake: false,
  },
  svgLayout.ground,
);
const engine = new mod.ExamEngine(svgLayout, physics.spec, { mode: 'exam' });
const startOut = engine.startExam(physics.state);
assert.ok(startOut.voiceCues.length > 0);
const auto = new mod.AutopilotController(svgLayout, physics.spec);
auto.startStation('xuat_phat', 1);
const coach = new mod.CoachController(svgLayout, physics.spec, 'full', []);
coach.startStation('xuat_phat', physics.state);

for (let i = 0; i < 30; i++) {
  tl.step(1 / 60);
  const ctrl = auto.step(1 / 60, physics, tl.getState());
  const stepEv = physics.step(1 / 60, ctrl, svgLayout.ground);
  engine.step(1 / 60, physics.state, tl.getState(), { stalledThisStep: stepEv.stalledThisStep });
}
assert.ok(Number.isFinite(physics.state.x) && Number.isFinite(physics.state.z));

const visual = mod.buildCourse3D(svgLayout, 1);
let meshCount = 0;
visual.root.traverse((obj) => {
  if (obj.isMesh || obj.isInstancedMesh) meshCount++;
});
assert.ok(meshCount > 10 && meshCount < 300, `Số lượng mesh 3D ngoài ngưỡng: ${meshCount}`);
visual.dispose();

// 13. Kiểm tra mặc định giao diện mở bản đồ SVG và tự nâng cấp localStorage cũ
assert.equal(mod.DEFAULT_SETTINGS.courseLayout, 'svg', 'Ứng dụng phải mặc định mở bản đồ SVG mới');
{
  const mem = new Map();
  globalThis.localStorage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
    removeItem: (k) => mem.delete(k),
  };
  // Dữ liệu lưu cũ chưa có layoutMigratedToSvg -> tự chuyển sang 'svg'
  mem.set('sahinh_v1', JSON.stringify({ version: 1, settings: { courseLayout: 'qcvn' } }));
  assert.equal(mod.loadSahinhStore().settings.courseLayout, 'svg');
  // Sau khi đã nâng cấp, người dùng chủ động chọn 'qcvn' vẫn được giữ nguyên
  mem.set(
    'sahinh_v1',
    JSON.stringify({ version: 1, layoutMigratedToSvg: true, settings: { courseLayout: 'qcvn' } }),
  );
  assert.equal(mod.loadSahinhStore().settings.courseLayout, 'qcvn');
}

// 14. Kiểm tra UV sọc đỏ-trắng trên bó vỉa 3D: mặt đứng trái/phải, mép vát trái/phải và mặt đỉnh phải đồng pha 100%
{
  const testLen = 7.3; // Độ dài lẻ không phải bội 2 m (dễ lộ lỗi ngược pha u0/u1 ở thành phải!)
  const geo = mod.buildMergedCurbsGeometry(
    [
      {
        id: 'test_open_curb',
        stationId: 'connector',
        width: 0.34,
        height: 0.22,
        points: [
          { x: 0, z: 0 },
          { x: 0, z: testLen },
        ],
      },
    ],
    0.34,
  );
  const pos = geo.getAttribute('position');
  const uv = geo.getAttribute('uv');
  // 5 mặt chính = 20 đỉnh đầu tiên (mỗi quad 4 đỉnh): mọi đỉnh có z ≈ 0 phải có u === 0, z ≈ testLen phải có u === testLen * 0.5
  const expectedU1 = testLen * 0.5;
  for (let vi = 0; vi < 20; vi++) {
    const z = pos.getZ(vi);
    const u = uv.getX(vi);
    if (Math.abs(z) < 0.05) {
      assert.ok(Math.abs(u - 0) < 1e-5, `Đỉnh #${vi} tại đầu đoạn (z=${z}) bị lệch pha u=${u} != 0`);
    } else if (Math.abs(z - testLen) < 0.05) {
      assert.ok(
        Math.abs(u - expectedU1) < 1e-5,
        `Đỉnh #${vi} tại cuối đoạn (z=${z}) bị lệch pha u=${u} != ${expectedU1}`,
      );
    }
  }
  geo.dispose();

  // Kiểm tra vòng bó vỉa khép kín: tổng chu kỳ u ở cuối vòng phải là số nguyên dương (khớp màu liền mạch góc nối)
  const closedGeo = mod.buildMergedCurbsGeometry(
    [
      {
        id: 'test_closed_curb',
        stationId: 'connector',
        width: 0.34,
        height: 0.22,
        points: [
          { x: 0, z: 0 },
          { x: 5.3, z: 0 },
          { x: 5.3, z: 4.1 },
          { x: 0, z: 4.1 },
          { x: 0, z: 0 },
        ],
      },
    ],
    0.34,
  );
  const closedUv = closedGeo.getAttribute('uv');
  let maxU = 0;
  for (let vi = 0; vi < closedUv.count; vi++) {
    maxU = Math.max(maxU, closedUv.getX(vi));
  }
  assert.ok(Math.abs(maxU - Math.round(maxU)) < 1e-5, `Vòng bó vỉa khép kín phải khép đủ chu kỳ nguyên, nhận maxU=${maxU}`);
  closedGeo.dispose();
}

// 15. Kiểm tra tuyến tham chiếu (referenceLoop) và toàn bộ vạch Bài 6 không cắt qua bất kỳ mảng cỏ nào
{
  const pointInRing = (x, z, ring) => {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const xi = ring[i].x;
      const zi = ring[i].z;
      const xj = ring[j].x;
      const zj = ring[j].z;
      const intersect = zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi || 1e-12) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
  };
  const isInsideAnyGrass = (x, z) => {
    for (const gp of svgLayout.grassPolygons || []) {
      const ring = gp.outer || gp.points || [];
      if (ring.length < 3) continue;
      if (pointInRing(x, z, ring)) {
        const inHole = (gp.holes || []).some((h) => pointInRing(x, z, h));
        if (!inHole) return true;
      }
    }
    return false;
  };

  let loopGrassHits = 0;
  for (let i = 0; i < svgLayout.referenceLoop.length - 1; i++) {
    const a = svgLayout.referenceLoop[i];
    const b = svgLayout.referenceLoop[i + 1];
    const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.5));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      if (isInsideAnyGrass(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) {
        loopGrassHits++;
      }
    }
  }
  assert.equal(loopGrassHits, 0, `referenceLoop không được cắt qua mảng cỏ (phát hiện ${loopGrassHits} điểm)`);

  let b6LineGrassHits = 0;
  const b6Lines = [
    ...(svgLayout.limitLines || []).filter((l) => l.stationId === 'quanh_co'),
    ...(svgLayout.auxiliaryMarkings || []).filter((l) => l.stationId === 'quanh_co' || (l.id && l.id.startsWith('s_'))),
  ];
  assert.ok(b6Lines.length >= 2, 'Bài 6 phải có đủ vạch giới hạn 2 bên đường chữ S');
  for (const line of b6Lines) {
    for (let i = 0; i < line.points.length - 1; i++) {
      const a = line.points[i];
      const b = line.points[i + 1];
      const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.4));
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        if (isInsideAnyGrass(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) {
          b6LineGrassHits++;
        }
      }
    }
  }
  assert.equal(b6LineGrassHits, 0, `Vạch giới hạn Bài 6 không được lấn vào cỏ (phát hiện ${b6LineGrassHits} điểm)`);
}

// 16. Kiểm tra Autopilot đạt 100/100 (0 lỗi) ở các bài đơn lẻ (AT & MT) và chạy trọn 11 bài trên mọi pha đèn đỏ
{
  const dt = 1 / 60;
  for (const sid of ['nguoi_di_bo', 'doc', 'vet_banh_vuong_goc', 'quanh_co', 'ghep_doc', 'duong_sat', 'doi_so', 'ghep_ngang', 'ket_thuc']) {
    for (const trans of ['AT', 'MT']) {
      if (trans === 'MT' && !['doc', 'ghep_doc', 'doi_so', 'ghep_ngang'].includes(sid)) continue;
      const st = svgLayout.stations.find((s) => s.id === sid);
      const phys = new mod.VehiclePhysics(
        'B',
        trans,
        { x: st.spawnPose.x, z: st.spawnPose.z, yaw: st.spawnPose.yaw, handbrake: true },
        svgLayout.ground,
      );
      const tlRun = new mod.TrafficLightController(svgLayout.intersection.defaultCycle);
      const engRun = new mod.ExamEngine(svgLayout, phys.spec, { mode: 'practice', disableRandomHazard: true });
      engRun.startPracticeAtStation(sid, phys.state, null);
      const autoRun = new mod.AutopilotController(svgLayout, phys.spec);
      autoRun.startStation(sid, 1);

      for (let i = 0; i < 60 * 90; i++) {
        tlRun.step(dt);
        const ctrl = autoRun.step(dt, phys, tlRun.getState());
        const ev = phys.step(dt, ctrl, svgLayout.ground);
        engRun.step(dt, phys.state, tlRun.getState(), { stalledThisStep: ev.stalledThisStep });
        if (autoRun.isFinished) break;
      }
      assert.equal(autoRun.isFinished, true, `Autopilot SVG (${trans}) bài ${sid} phải hoàn thành`);
      assert.equal(engRun.getScore(), 100, `Autopilot SVG (${trans}) bài ${sid} phải đạt 100 điểm`);
      assert.equal(
        engRun.getFaults().length,
        0,
        `Autopilot SVG (${trans}) bài ${sid} không được mắc lỗi: ${engRun.getFaults().map((f) => `${f.id}(${f.detail ?? ''})`).join(', ')}`,
      );
    }
  }

  // Chạy trọn bộ 11 bài liên hoàn trên bản đồ SVG cho cả AT (4 pha đèn lệch 0s/10s/20s/30s) và MT (0s)
  const fullRuns = [
    { trans: 'AT', lightOffsetSec: 0 },
    { trans: 'AT', lightOffsetSec: 10 },
    { trans: 'AT', lightOffsetSec: 20 },
    { trans: 'AT', lightOffsetSec: 30 },
    { trans: 'MT', lightOffsetSec: 0 },
  ];
  const st1 = svgLayout.stations.find((s) => s.id === 'xuat_phat');
  for (const run of fullRuns) {
    const physFull = new mod.VehiclePhysics(
      'B',
      run.trans,
      { x: st1.spawnPose.x, z: st1.spawnPose.z, yaw: st1.spawnPose.yaw, handbrake: true },
      svgLayout.ground,
    );
    const tlFull = new mod.TrafficLightController(svgLayout.intersection.defaultCycle);
    if (run.lightOffsetSec > 0) tlFull.step(run.lightOffsetSec);
    const engFull = new mod.ExamEngine(svgLayout, physFull.spec, { mode: 'exam', disableRandomHazard: true });
    engFull.startExam(physFull.state, null);
    const autoFull = new mod.AutopilotController(svgLayout, physFull.spec);
    autoFull.startFullCourse();

    for (let i = 0; i < 60 * 650; i++) {
      tlFull.step(dt);
      const ctrl = autoFull.step(dt, physFull, tlFull.getState());
      const ev = physFull.step(dt, ctrl, svgLayout.ground);
      engFull.step(dt, physFull.state, tlFull.getState(), { stalledThisStep: ev.stalledThisStep });
      const phase = engFull.getSummary().phase;
      if (phase === 'passed' || phase === 'failed') break;
    }
    assert.equal(
      engFull.getSummary().phase,
      'passed',
      `Autopilot SVG trọn 11 bài (${run.trans}, đèn +${run.lightOffsetSec}s) phải ĐẠT, lỗi: ${engFull.getFaults().map((f) => `${f.id}:${f.detail ?? ''}`).join(', ')}`,
    );
    assert.equal(
      engFull.getScore(),
      100,
      `Autopilot SVG trọn 11 bài (${run.trans}, đèn +${run.lightOffsetSec}s) phải đạt 100/100 điểm, lỗi: ${engFull.getFaults().map((f) => `${f.id}:${f.detail ?? ''}`).join(', ')}`,
    );
    assert.equal(
      engFull.getFaults().length,
      0,
      `Autopilot SVG trọn 11 bài (${run.trans}, đèn +${run.lightOffsetSec}s) không được mắc lỗi`,
    );
  }
}

// 17. Kiểm tra chi tiết 11 hạng mục chỉnh sửa hình học, vạch kẻ, biển hạng và va chạm lề cứng
{
  // (a) Bài 5: đủ 2 vạch trắng + vàng tách rời 1,2 m trên cả 4 lượt
  for (const p of svgLayout.intersection.passes) {
    assert.equal(p.stopLine.color, 'yellow', `Vạch dừng ngã tư lượt ${p.passIndex} phải là vạch vàng`);
    assert.ok(p.stopLine.secondaryWhiteCenter, `Thiếu vạch trắng phía trước vạch vàng ở lượt ${p.passIndex}`);
    const sep = Math.hypot(
      p.stopLine.center.x - p.stopLine.secondaryWhiteCenter.x,
      p.stopLine.center.z - p.stopLine.secondaryWhiteCenter.z,
    );
    assert.ok(Math.abs(sep - 1.2) < 0.05, `Khoảng cách vạch trắng-vàng lượt ${p.passIndex} phải ~1,2 m, nhận ${sep}`);
  }

  // (b) Bài 2, 3, 8: vạch vàng canh dừng đặt đúng vị trí 2 bánh sau khi cản trước nằm giữa vùng đạt 0..50 cm
  const expectedRearOff = specB.wheelbase + specB.frontOverhang + 0.10 + 0.25;
  for (const sid of ['nguoi_di_bo', 'doc', 'duong_sat']) {
    const sl = svgLayout.stopLines.find((l) => l.stationId === sid);
    const sg = svgLayout.stopGuides.find((g) => g.stationId === sid);
    assert.ok(sl && sg, `Thiếu stopLine/stopGuide cho ${sid}`);
    const fx = Math.sin(sl.yaw);
    const fz = Math.cos(sl.yaw);
    const along = (sg.shoulderLineCenter.x - sl.center.x) * fx + (sg.shoulderLineCenter.z - sl.center.z) * fz;
    assert.ok(
      Math.abs(along + expectedRearOff) < 0.08,
      `Vạch vàng bánh sau bài ${sid} sai vị trí: ${along.toFixed(2)} m (cần ${(-expectedRearOff).toFixed(2)} m)`,
    );
  }

  // (c) Bài 7: Hạng B mặc định vào chuồng đầu tiên phía Tây (x < -30)
  assert.ok(pzDoc.center.x < -30, `Ghép dọc hạng B phải vào chuồng đầu tiên bên Tây, nhận x=${pzDoc.center.x}`);

  // (d) Bài 4: có đủ vệt vàng bánh xe + vạch dẫn hướng và biển báo hạng xe (class_lane) ở Bài 4, 6, 7, 10
  const wtLines = [
    ...svgLayout.limitLines.filter((l) => l.kind === 'wheel_track'),
    ...svgLayout.auxiliaryMarkings.filter((l) => l.kind === 'wheel_track'),
  ];
  assert.ok(wtLines.length >= 16, `Thiếu dải vệt vàng & vạch dẫn hướng Bài 4 (chỉ có ${wtLines.length})`);
  const classSigns = svgLayout.signs.filter((s) => s.kind === 'class_lane');
  assert.ok(classSigns.length >= 10, `Thiếu biển hạng xe trên sân (chỉ có ${classSigns.length})`);

  // (e) Bài 8: mép Đông đảo zone6_co5 phải thẳng đều (<= 57,55), không còn đoạn lồi
  const z6Co5 = svgLayout.grassPolygons.find((g) => g.id === 'zone6_co5');
  assert.ok(z6Co5, 'Thiếu đảo cỏ zone6_co5');
  const maxEastRail = Math.max(
    ...z6Co5.outer.filter((p) => p.z >= -37.5 && p.z <= -13.0).map((p) => p.x),
  );
  assert.ok(maxEastRail <= 57.55, `Lề Bài 8 (zone6_co5) vẫn còn lồi ra x=${maxEastRail.toFixed(2)}`);

  // (f) Góc 90° sau Bài 3 dốc cầu: zone4_co5 & zone4_co1 thẳng hàng ở x <= 54,70 (xóa đoạn lồi)
  for (const id of ['zone4_co5', 'zone4_co1']) {
    const gp = svgLayout.grassPolygons.find((g) => g.id === id);
    assert.ok(gp, `Thiếu ${id}`);
    const maxX = Math.max(...gp.outer.map((p) => p.x));
    assert.ok(maxX <= 54.72, `Đảo ${id} vẫn còn đoạn lồi phía Đông x=${maxX.toFixed(2)}`);
  }

  // (g) Bài 11 Kết thúc nằm ở bờ Nam của Bài 10 (z ≈ 6,0, đi hướng Tây yaw = -PI/2)
  const st11 = svgLayout.stations.find((s) => s.id === 'ket_thuc');
  assert.ok(st11.spawnPose.z > 3.5 && st11.spawnPose.z < 8.5, `Bài 11 phải ở hành lang bờ Nam Bài 10, nhận z=${st11.spawnPose.z}`);
  assert.ok(Math.abs(st11.spawnPose.yaw + Math.PI * 0.5) < 0.05, 'Bài 11 phải đi hướng Tây');

  // (h) Va chạm lề cứng: lái xe đâm thẳng vào đảo cỏ không được xuyên lên cỏ
  assert.ok(svgLayout.ground.curbPolygons && svgLayout.ground.curbPolygons.length > 0, 'Thiếu dữ liệu va chạm bó vỉa');
  const physCurb = new mod.VehiclePhysics(
    'B',
    'AT',
    { x: -30.0, z: 6.0, yaw: Math.PI, handbrake: false }, // Hướng thẳng Bắc vào đảo zone10_co1 (z <= 3,0)
    svgLayout.ground,
  );
  physCurb.setAutoSelector('D', 0.8);
  for (let i = 0; i < 180; i++) {
    physCurb.step(1 / 60, { throttle: 0.7, brake: 0, clutch: 0, steerAxis: 0 }, svgLayout.ground);
  }
  assert.ok(
    physCurb.state.z > 4.2,
    `Xe không được đâm xuyên qua bó vỉa lên đảo cỏ zone10_co1 (z=${physCurb.state.z.toFixed(2)})`,
  );
}

console.log(
  'svgLayout OK:',
  svgLayout.stations.length,
  'bài,',
  svgLayout.curbLines.length,
  'đoạn bó vỉa,',
  svgLayout.signs.length,
  'biển báo,',
  meshCount,
  'draw calls 3D',
);

