import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(__dirname, '..');
const repoRoot = path.resolve(appRoot, '..');
const require = createRequire(import.meta.url);
const esbuild = require(path.join(repoRoot, 'cau-1-600-glass/node_modules/esbuild'));

const tmpFile = path.join(appRoot, '.phase3-test-bundle.mjs');
const luat = JSON.parse(fs.readFileSync(path.join(repoRoot, 'sahinh/du-lieu/luat-sahinh.json'), 'utf8'));

const GREEN_TL = {
  NS: { color: 'green', remainingSec: 12 },
  EW: { color: 'green', remainingSec: 12 },
};

const RED_TL = {
  NS: { color: 'red', remainingSec: 12 },
  EW: { color: 'red', remainingSec: 12 },
};

// Tìm 1 điểm nằm giữa đoạn đường thẳng dài, cách xa mọi bài & ngã tư, kèm hướng xe dọc theo đường
function openRoadPose(layout) {
  const loop = layout.referenceLoop;
  const farFromStations = (p) =>
    layout.stations.every(
      (s) => p.x < s.bounds.minX - 8 || p.x > s.bounds.maxX + 8 || p.z < s.bounds.minZ - 8 || p.z > s.bounds.maxZ + 8,
    );
  for (let i = 0; i + 1 < loop.length; i++) {
    const a = loop[i];
    const b = loop[i + 1];
    if (Math.hypot(b.x - a.x, b.z - a.z) < 14) continue;
    const mid = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
    if (!farFromStations(mid) || Math.hypot(mid.x, mid.z) < 25) continue;
    return { x: mid.x, z: mid.z, yaw: Math.atan2(b.x - a.x, b.z - a.z) };
  }
  throw new Error('Không tìm được đoạn đường thẳng ngoài bài');
}

function makeState(spec, overrides = {}) {
  const x = overrides.x ?? 0;
  const z = overrides.z ?? 0;
  const yaw = overrides.yaw ?? 0;
  const sinY = Math.sin(yaw);
  const cosY = Math.cos(yaw);
  const fx = sinY;
  const fz = cosY;
  const lx = cosY;
  const lz = -sinY;
  const L = spec.dimensions.wheelbase;
  const hft = spec.dimensions.frontTrack * 0.5;
  const hrt = spec.dimensions.rearTrack * 0.5;
  const tw = spec.dimensions.rearTireWidth;

  const wheels = overrides.wheels ?? [
    { id: 'FL', x: x + fx * L + lx * hft, y: 0, z: z + fz * L + lz * hft, yaw, steerAngle: 0, contactWidth: tw, contactLength: 0.18 },
    { id: 'FR', x: x + fx * L - lx * hft, y: 0, z: z + fz * L - lz * hft, yaw, steerAngle: 0, contactWidth: tw, contactLength: 0.18 },
    { id: 'RL', x: x + lx * hrt, y: 0, z: z + lz * hrt, yaw, steerAngle: 0, contactWidth: tw, contactLength: 0.18 },
    { id: 'RR', x: x - lx * hrt, y: 0, z: z - lz * hrt, yaw, steerAngle: 0, contactWidth: tw, contactLength: 0.18 },
  ];

  return {
    cls: spec.cls,
    transmission: overrides.transmission ?? 'MT',
    x,
    y: overrides.y ?? 0,
    z,
    yaw,
    pitch: 0,
    visualPitchOffset: 0,
    visualRoll: 0,
    clutchVibration: 0,
    speed: overrides.speed ?? 0,
    accel: 0,
    slopeGrade: overrides.slopeGrade ?? 0,
    steeringWheelDeg: 0,
    steerRad: 0,
    steerFL: 0,
    steerFR: 0,
    wheelSpinRad: 0,
    engineRunning: overrides.engineRunning ?? true,
    stalled: overrides.stalled ?? false,
    stallCount: 0,
    rpm: overrides.rpm ?? 900,
    manualGear: overrides.manualGear ?? 1,
    autoSelector: overrides.autoSelector ?? 'D',
    autoActiveGear: 1,
    handbrake: overrides.handbrake ?? false,
    seatbelt: overrides.seatbelt ?? true,
    blinker: overrides.blinker ?? 0,
    hazard: overrides.hazard ?? false,
    braking: false,
    throttle: 0,
    brake: 0,
    clutch: 0,
    rollingBack: false,
    wheels,
  };
}

function positionForStopDistance(spec, stopLine, distanceM) {
  // Mép gần vạch dừng = center - forward * (lineWidth / 2)
  // Cản trước ở khoảng frontLen = wheelbase + frontOverhang phía trước trục sau
  const frontLen = spec.dimensions.wheelbase + spec.dimensions.frontOverhang;
  const rearOffset = stopLine.lineWidth * 0.5 + distanceM + frontLen;
  return {
    x: stopLine.center.x - stopLine.forward.x * rearOffset,
    z: stopLine.center.z - stopLine.forward.z * rearOffset,
    yaw: stopLine.yaw,
  };
}

function stepSeconds(engine, totalSec, dt, stateFactory, tl = GREEN_TL, meta = {}) {
  const steps = Math.round(totalSec / dt);
  const allFaults = [];
  for (let i = 0; i < steps; i++) {
    const st = stateFactory(i, (i + 1) * dt);
    const out = engine.step(dt, st, tl, typeof meta === 'function' ? meta(i) : meta);
    allFaults.push(...out.newFaults);
  }
  return allFaults;
}

async function runTests() {
  const entryCode = `
    export { buildCourse } from './src/course/builder.ts';
    export { getVehicleSpec } from './src/vehicle/specs.ts';
    export { ExamEngine, buildFaultCatalog } from './src/rules/examEngine.ts';
    export {
      wheelToRibbonClearance,
      measureStopLineDistance,
      evaluateParkingZone,
      LineTouchTracker,
    } from './src/rules/sensors.ts';
  `;

  await esbuild.build({
    stdin: {
      contents: entryCode,
      resolveDir: appRoot,
      loader: 'ts',
    },
    bundle: true,
    platform: 'node',
    format: 'esm',
    outfile: tmpFile,
    logLevel: 'silent',
  });

  try {
    const mod = await import(`${pathToFileURL(tmpFile).href}?t=${Date.now()}`);
    const {
      buildCourse,
      getVehicleSpec,
      ExamEngine,
      wheelToRibbonClearance,
      measureStopLineDistance,
      evaluateParkingZone,
    } = mod;

    const layout = buildCourse('B');
    const spec = getVehicleSpec('B');
    const stById = new Map(layout.stations.map((s) => [s.id, s]));

    // Thu thập MỌI id lỗi duy nhất từ sahinh/du-lieu/luat-sahinh.json
    const allFaultIdsInJson = new Set();
    for (const entries of Object.values(luat.loi)) {
      if (!Array.isArray(entries)) continue;
      for (const e of entries) allFaultIdsInJson.add(e.id);
    }

    const coveredFaults = new Map(); // faultId -> testName
    let passed = 0;
    const totalResults = [];

    function testFault(faultIds, name, fn) {
      const ids = Array.isArray(faultIds) ? faultIds : [faultIds];
      const detail = fn();
      for (const id of ids) {
        coveredFaults.set(id, name);
      }
      passed++;
      totalResults.push({ ids, name, detail });
      console.log(`PASS | ${name}${detail ? ` — ${detail}` : ''}`);
    }

    // ------------------------------------------------------------------
    // 1. NHÓM LỖI CHUNG (6 lỗi): chet_may, vong_tua, qua_toc_do, qua_tong_gio, len_via, tai_nan
    // ------------------------------------------------------------------
    testFault('chet_may', 'chung.chet_may: chet may tru 5d vs no may binh thuong 0 loi', () => {
      const eng = new ExamEngine(layout, spec, { disableRandomHazard: true });
      const sp = stById.get('xuat_phat').spawnPose;
      eng.startExam(makeState(spec, { ...sp }));

      // Đạt ngưỡng: máy nổ bình thường -> không trừ điểm
      const okOut = eng.step(0.05, makeState(spec, { ...sp, engineRunning: true }), GREEN_TL);
      assert.equal(okOut.newFaults.length, 0);

      // Gây lỗi: chết máy
      const badOut = eng.step(
        0.05,
        makeState(spec, { ...sp, engineRunning: false, stalled: true }),
        GREEN_TL,
        { stalledThisStep: true },
      );
      assert.ok(badOut.newFaults.some((f) => f.id === 'chet_may' && f.actualDeduct === 5));
      assert.equal(eng.getScore(), 95);
      return '95d (-5d)';
    });

    testFault('vong_tua', 'chung.vong_tua: 3990 v/p dat vs 4010 v/p tru 5d', () => {
      const eng = new ExamEngine(layout, spec, { disableRandomHazard: true });
      const sp = stById.get('xuat_phat').spawnPose;
      eng.startExam(makeState(spec, { ...sp }));

      const okOut = eng.step(0.05, makeState(spec, { ...sp, rpm: 3990 }), GREEN_TL);
      assert.equal(okOut.newFaults.length, 0);

      const badOut = eng.step(0.05, makeState(spec, { ...sp, rpm: 4010 }), GREEN_TL);
      assert.ok(badOut.newFaults.some((f) => f.id === 'vong_tua' && f.actualDeduct === 5));
      return '3990 OK / 4010 -5d';
    });

    testFault('qua_toc_do', 'chung.qua_toc_do: <=24 km/h dat vs >24 km/h moi 3s tru 1d (mien o bai doi_so)', () => {
      const eng = new ExamEngine(layout, spec, { disableRandomHazard: true });
      const pos = { x: 0, z: 65, yaw: Math.PI / 2 }; // ngoài bài
      eng.startPracticeAtStation('nguoi_di_bo', makeState(spec, pos));

      // 23.8 km/h trong 4s -> 0 lỗi
      const okFaults = stepSeconds(eng, 4.0, 0.1, () => makeState(spec, { ...pos, speed: 23.8 / 3.6 }));
      assert.equal(okFaults.filter((f) => f.id === 'qua_toc_do').length, 0);

      // 27 km/h trong 3.1s -> 1 lỗi (-1d)
      const badFaults = stepSeconds(eng, 3.1, 0.1, () => makeState(spec, { ...pos, speed: 27 / 3.6 }));
      assert.equal(badFaults.filter((f) => f.id === 'qua_toc_do' && f.actualDeduct === 1).length, 1);

      // Miễn tại bài doi_so
      const eng9 = new ExamEngine(layout, spec, { disableRandomHazard: true });
      const sp9 = stById.get('doi_so').spawnPose;
      eng9.startPracticeAtStation('doi_so', makeState(spec, sp9));
      const exemptFaults = stepSeconds(eng9, 3.5, 0.1, () => makeState(spec, { ...sp9, speed: 30 / 3.6 }));
      assert.equal(exemptFaults.filter((f) => f.id === 'qua_toc_do').length, 0);
      return '23.8 OK / 27 -1d / doi_so mien';
    });

    testFault('qua_tong_gio', 'chung.qua_tong_gio: <=18 phut dat vs >18 phut moi 3s tru 1d', () => {
      const eng = new ExamEngine(layout, spec, { disableRandomHazard: true });
      const sp = stById.get('quanh_co').spawnPose;
      eng.startPracticeAtStation('quanh_co', makeState(spec, { ...sp, speed: 1.0 }));
      // Chạy tới 1079s (trước ngưỡng 1080s) -> không có lỗi qua_tong_gio
      eng.step(1079, makeState(spec, { ...sp, speed: 1.0 }), GREEN_TL);
      assert.equal(eng.getFaults().filter((f) => f.id === 'qua_tong_gio').length, 0);

      // Vượt qua 1080s thêm 3.1s -> trừ 1 điểm qua_tong_gio
      stepSeconds(eng, 4.2, 0.1, () => makeState(spec, { ...sp, speed: 1.0 }));
      assert.ok(eng.getFaults().some((f) => f.id === 'qua_tong_gio' && f.actualDeduct === 1));
      return '1079s OK / 1083s -1d';
    });

    testFault('len_via', 'chung.len_via: banh cach bo via 5cm dat vs banh leo bo via truat quyen', () => {
      const curb = layout.curbLines[0];
      const p0 = curb.points[0];
      const p1 = curb.points[1];
      const dx = p1.x - p0.x;
      const dz = p1.z - p0.z;
      const len = Math.hypot(dx, dz);
      const nx = dz / len;
      const nz = -dx / len;
      const mid = { x: (p0.x + p1.x) * 0.5, z: (p0.z + p1.z) * 0.5 };
      const yaw = Math.atan2(dx, dz);

      // Kiểm tra cảm biến trực tiếp: cách mép bó vỉa +5cm -> clearance > 0
      const halfCurb = curb.width * 0.5;
      const halfTire = spec.dimensions.rearTireWidth * 0.5;
      const safeWheel = {
        id: 'FR',
        x: mid.x + nx * (halfCurb + halfTire + 0.05),
        y: 0,
        z: mid.z + nz * (halfCurb + halfTire + 0.05),
        yaw,
        steerAngle: 0,
        contactWidth: spec.dimensions.rearTireWidth,
        contactLength: 0.18,
      };
      assert.ok(wheelToRibbonClearance(safeWheel, curb.points, curb.width) > 0.04);

      // Leo lên bó vỉa -> truất quyền len_via
      const eng = new ExamEngine(layout, spec, { disableRandomHazard: true });
      const sp = stById.get('quanh_co').spawnPose;
      eng.startExam(makeState(spec, sp));
      const badState = makeState(spec, sp);
      badState.wheels[1] = { ...safeWheel, x: mid.x, z: mid.z };
      const out = eng.step(0.05, badState, GREEN_TL);
      assert.ok(out.newFaults.some((f) => f.id === 'len_via' && f.disqualify === true));
      assert.equal(eng.getPhase(), 'failed');
      return '+5cm OK / leo via truat quyen';
    });

    testFault('tai_nan', 'chung.tai_nan: trong san an toan dat vs va cham/lao ra ngoai san truat quyen', () => {
      const eng = new ExamEngine(layout, spec, { disableRandomHazard: true });
      const sp = stById.get('xuat_phat').spawnPose;
      eng.startExam(makeState(spec, sp));
      assert.equal(eng.getPhase(), 'running');

      const out = eng.triggerCollision(makeState(spec, sp), 'Va cham rao chan');
      assert.ok(out.newFaults.some((f) => f.id === 'tai_nan' && f.disqualify === true));
      assert.equal(eng.getPhase(), 'failed');
      return 'va cham -> truat quyen';
    });

    // ------------------------------------------------------------------
    // 2. NHÓM NGOÀI BÀI & TÌNH HUỐNG NGUY HIỂM (6 lỗi)
    // ------------------------------------------------------------------
    testFault('khong_xinhan_chuyen_huong', 'ngoai_bai.khong_xinhan_chuyen_huong: re 40 do co xi-nhan dat vs khong xi-nhan -5d', () => {
      const hz = layout.hazardZones[0]; // đảm bảo nằm ngoài mọi bài
      const openPos = { x: layout.worldBounds.minX + 12, z: layout.worldBounds.minZ + 12 }; // khoảng trống an toàn ngoài bài, không sát bó vỉa
      const runTurn = (blinker) => {
        const eng = new ExamEngine(layout, spec, { disableRandomHazard: true });
        eng.startPracticeAtStation('nguoi_di_bo', makeState(spec, { ...openPos, yaw: hz.yaw }));
        // Bước đầu thoát ra ngoài bài
        eng.step(0.05, makeState(spec, { ...openPos, yaw: hz.yaw, speed: 2.0 }), GREEN_TL);
        // Rẽ trái 45 độ (yaw tăng dần +45°)
        return stepSeconds(eng, 1.5, 0.05, (i) =>
          makeState(spec, {
            ...openPos,
            yaw: hz.yaw + ((i + 1) / 30) * ((45 * Math.PI) / 180),
            speed: 2.5,
            blinker,
          }),
        );
      };

      assert.equal(runTurn(-1).filter((f) => f.id === 'khong_xinhan_chuyen_huong').length, 0);
      assert.ok(runTurn(0).some((f) => f.id === 'khong_xinhan_chuyen_huong' && f.actualDeduct === 5));
      return 'co xi-nhan OK / khong xi-nhan -5d';
    });

    testFault('dung_sai_cho', 'ngoai_bai.dung_sai_cho: dung 2s ngoai bai dat vs dung >=4s ngoai bai -5d', () => {
      // Điểm trên tim đường chạy mẫu, cách xa mọi bài & ngã tư; xe đỗ dọc theo đường (sân nay có bó vỉa bao mọi mép đường)
      const hzPos = openRoadPose(layout);
      const eng = new ExamEngine(layout, spec, { disableRandomHazard: true });
      eng.startPracticeAtStation('nguoi_di_bo', makeState(spec, hzPos));
      // Bước đầu thoát ra khỏi nguoi_di_bo sang ngoài bài
      eng.step(0.05, makeState(spec, { ...hzPos, speed: 2.0 }), GREEN_TL);
      // Dừng 2.5s (chưa đủ 1s hold + 3s) -> 0 lỗi
      const ok = stepSeconds(eng, 2.5, 0.1, () => makeState(spec, { ...hzPos, speed: 0 }));
      assert.equal(ok.filter((f) => f.id === 'dung_sai_cho').length, 0);
      // Tiếp tục dừng thêm 2.0s -> vượt ngưỡng 3s -> -5d
      const bad = stepSeconds(eng, 2.0, 0.1, () => makeState(spec, { ...hzPos, speed: 0 }));
      assert.ok(bad.some((f) => f.id === 'dung_sai_cho' && f.actualDeduct === 5));
      return '2.5s OK / 4.5s -5d';
    });

    testFault(
      ['nh_khong_phanh', 'nh_khong_bat_den', 'nh_khong_tat_den', 'nh_khong_thuc_hien'],
      'ngoai_bai.tinh_huong_nguy_hiem: dat chuan (<=3s phanh, <=5s den, tat truoc khi di) + 4 loi rieng (khong cong don)',
      () => {
        const doiSoSt = layout.stations.find((s) => s.id === 'doi_so');
        // Xe nằm dọc đường Bài 9 (hướng Đông) để không đè lên bó vỉa bên đường
        const hzPos = { x: 0, z: doiSoSt.entryPose.z, yaw: Math.PI / 2 };

        // (A) Đạt chuẩn: phanh dừng ở 2.5s, bật đèn ở 4.0s, hết 10.5s tắt đèn rồi mới đi -> 0 lỗi
        {
          const eng = new ExamEngine(layout, spec, { disableRandomHazard: true, hazardDurationSec: 10.5 });
          eng.startPracticeAtStation('quanh_co', makeState(spec, hzPos));
          eng.triggerHazardNow('hz_1', makeState(spec, { ...hzPos, speed: 4.0 }));
          const f = stepSeconds(eng, 11.2, 0.1, (_i, t) =>
            makeState(spec, {
              ...hzPos,
              speed: t < 2.5 ? 4.0 : t < 10.8 ? 0 : 2.0,
              hazard: t >= 4.0 && t < 10.7,
            }),
          );
          assert.equal(f.filter((x) => x.id.startsWith('nh_')).length, 0);
        }

        // (B) nh_khong_phanh: bật đèn sớm (2s) nhưng dừng muộn (3.6s > 3s) -> -10d
        {
          const eng = new ExamEngine(layout, spec, { disableRandomHazard: true, hazardDurationSec: 10.5 });
          eng.startPracticeAtStation('quanh_co', makeState(spec, hzPos));
          eng.triggerHazardNow('hz_1', makeState(spec, { ...hzPos, speed: 4.0 }));
          const f = stepSeconds(eng, 11.0, 0.1, (_i, t) =>
            makeState(spec, { ...hzPos, speed: t < 3.6 ? 4.0 : 0, hazard: t >= 2.0 && t < 10.6 }),
          );
          assert.ok(f.some((x) => x.id === 'nh_khong_phanh' && x.actualDeduct === 10));
          assert.equal(f.some((x) => x.id === 'nh_khong_thuc_hien'), false);
        }

        // (C) nh_khong_bat_den: dừng sớm (1.5s) nhưng bật đèn muộn (5.5s > 5s) -> -10d
        {
          const eng = new ExamEngine(layout, spec, { disableRandomHazard: true, hazardDurationSec: 10.5 });
          eng.startPracticeAtStation('quanh_co', makeState(spec, hzPos));
          eng.triggerHazardNow('hz_1', makeState(spec, { ...hzPos, speed: 4.0 }));
          const f = stepSeconds(eng, 11.0, 0.1, (_i, t) =>
            makeState(spec, { ...hzPos, speed: t < 1.5 ? 4.0 : 0, hazard: t >= 5.5 && t < 10.6 }),
          );
          assert.ok(f.some((x) => x.id === 'nh_khong_bat_den' && x.actualDeduct === 10));
        }

        // (D) nh_khong_tat_den: dừng sớm + bật đèn sớm, nhưng hết còi vẫn để đèn bật mà di chuyển -> -10d
        {
          const eng = new ExamEngine(layout, spec, { disableRandomHazard: true, hazardDurationSec: 10.5 });
          eng.startPracticeAtStation('quanh_co', makeState(spec, hzPos));
          eng.triggerHazardNow('hz_1', makeState(spec, { ...hzPos, speed: 4.0 }));
          const f = stepSeconds(eng, 11.5, 0.1, (_i, t) =>
            makeState(spec, {
              x: hzPos.x + (t > 10.6 ? (t - 10.6) * 2.0 : 0),
              z: hzPos.z,
              yaw: hzPos.yaw,
              speed: t < 1.5 ? 4.0 : t < 10.6 ? 0 : 2.0,
              hazard: t >= 2.0, // không tắt đèn!
            }),
          );
          assert.ok(f.some((x) => x.id === 'nh_khong_tat_den' && x.actualDeduct === 10));
        }

        // (E) nh_khong_thuc_hien: không dừng và không bật đèn -> CHỈ 1 lỗi -10d (không cộng dồn!)
        {
          const eng = new ExamEngine(layout, spec, { disableRandomHazard: true, hazardDurationSec: 10.5 });
          eng.startPracticeAtStation('quanh_co', makeState(spec, hzPos));
          eng.triggerHazardNow('hz_1', makeState(spec, { ...hzPos, speed: 4.0 }));
          const f = stepSeconds(eng, 11.0, 0.1, () => makeState(spec, { ...hzPos, speed: 4.0, hazard: false }));
          const nhFaults = f.filter((x) => x.id.startsWith('nh_'));
          assert.equal(nhFaults.length, 1);
          assert.equal(nhFaults[0].id, 'nh_khong_thuc_hien');
          assert.equal(nhFaults[0].actualDeduct, 10);
        }

        return 'dat chuan 0 loi + 4 loi -10d khong cong don';
      },
    );

    // ------------------------------------------------------------------
    // 3. BÀI 1 · XUẤT PHÁT (6 lỗi)
    // ------------------------------------------------------------------
    testFault(
      ['khong_day_an_toan', 'khong_xinhan_trai', 'khong_tat_xinhan', 'xinhan_khong_kip', 'xp_qua_20s', 'xp_qua_30s'],
      'bai1.xuat_phat: day an toan, xi-nhan trai/tat 5m/khong kip, qua 20s (-5d) & 30s (truat quyen)',
      () => {
        const xp = stById.get('xuat_phat');
        const sl = layout.stopLines.find((s) => s.stationId === 'xuat_phat');

        const driveStart = ({ seatbelt = true, blinkBefore = -1, blinkAfter = 0, waitSec = 2 }) => {
          const eng = new ExamEngine(layout, spec, { disableRandomHazard: true });
          const startPose = positionForStopDistance(spec, sl, 2.0);
          eng.startExam(makeState(spec, { ...startPose, seatbelt, blinker: blinkBefore }));
          const faults = [];
          faults.push(...stepSeconds(eng, waitSec, 0.1, () => makeState(spec, { ...startPose, seatbelt, blinker: blinkBefore })));
          if (eng.getPhase() !== 'running') return { eng, faults };
          // Tiến 10 m qua vạch xuất phát
          faults.push(
            ...stepSeconds(eng, 2.5, 0.05, (i) => {
              const dist = (i + 1) * 0.2; // 0..10 m
              const crossed = dist > 2.2;
              return makeState(spec, {
                x: startPose.x + sl.forward.x * dist,
                z: startPose.z + sl.forward.z * dist,
                yaw: startPose.yaw,
                speed: 4.0,
                seatbelt,
                blinker: crossed ? blinkAfter : blinkBefore,
              });
            }),
          );
          return { eng, faults };
        };

        // Đạt chuẩn: thắt dây, bật trái trước vạch, tắt trong 5m, đi trong 2s -> 0 lỗi
        const ok = driveStart({ seatbelt: true, blinkBefore: -1, blinkAfter: 0, waitSec: 2 });
        assert.equal(ok.faults.length, 0);

        // Không thắt dây an toàn -> -5d
        const noBelt = driveStart({ seatbelt: false, blinkBefore: -1, blinkAfter: 0, waitSec: 2 });
        assert.ok(noBelt.faults.some((f) => f.id === 'khong_day_an_toan' && f.actualDeduct === 5));

        // Không bật xi-nhan trái -> -5d
        const noBlink = driveStart({ seatbelt: true, blinkBefore: 0, blinkAfter: 0, waitSec: 2 });
        assert.ok(noBlink.faults.some((f) => f.id === 'khong_xinhan_trai' && f.actualDeduct === 5));

        // Có bật nhưng không tắt trong 5m -> -5d
        const noOff = driveStart({ seatbelt: true, blinkBefore: -1, blinkAfter: -1, waitSec: 2 });
        assert.ok(noOff.faults.some((f) => f.id === 'khong_tat_xinhan' && f.actualDeduct === 5));

        // Bật muộn sau khi qua vạch (không kịp) -> CHỈ 1 lỗi xinhan_khong_kip (-5d)
        const lateBlink = driveStart({ seatbelt: true, blinkBefore: 0, blinkAfter: -1, waitSec: 2 });
        assert.ok(lateBlink.faults.some((f) => f.id === 'xinhan_khong_kip' && f.actualDeduct === 5));
        assert.equal(lateBlink.faults.some((f) => f.id === 'khong_xinhan_trai'), false);

        // Quá 20s -> -5d (vẫn thi tiếp)
        const over20 = driveStart({ seatbelt: true, blinkBefore: -1, blinkAfter: 0, waitSec: 20.5 });
        assert.ok(over20.faults.some((f) => f.id === 'xp_qua_20s' && f.actualDeduct === 5));

        // Quá 30s -> truất quyền
        const over30 = driveStart({ seatbelt: true, blinkBefore: -1, blinkAfter: 0, waitSec: 30.5 });
        assert.ok(over30.faults.some((f) => f.id === 'xp_qua_30s' && f.disqualify === true));
        assert.equal(over30.eng.getPhase(), 'failed');
        return 'dat 0 loi + du 6 loi xuat phat';
      },
    );

    // ------------------------------------------------------------------
    // 4. BÀI 2 & BÀI 8 · DỪNG VẠCH (NGƯỜI ĐI BỘ & ĐƯỜNG SẮT): khong_dung_vach, dung_chua_den, dung_qua
    // ------------------------------------------------------------------
    testFault(
      ['khong_dung_vach', 'dung_chua_den', 'dung_qua'],
      'bai2_va_bai8.dung_vach: 0.49m dat vs 0.51m chua den (-5d) vs -0.02m qua vach (-5d) vs khong dung (-5d)',
      () => {
        for (const sid of ['nguoi_di_bo', 'duong_sat']) {
          const st = stById.get(sid);
          const sl = layout.stopLines.find((s) => s.stationId === sid);

          // Kiểm tra biên 0.49m -> ĐẠT
          {
            const eng = new ExamEngine(layout, spec, { disableRandomHazard: true });
            const p = positionForStopDistance(spec, sl, 0.49);
            assert.ok(Math.abs(measureStopLineDistance(p, spec, sl).distanceM - 0.49) < 0.002);
            eng.startPracticeAtStation(sid, makeState(spec, p));
            const f = stepSeconds(eng, 1.3, 0.1, () => makeState(spec, { ...p, speed: 0 }));
            assert.equal(f.length, 0);
          }

          // Biên 0.51m -> dung_chua_den (-5d)
          {
            const eng = new ExamEngine(layout, spec, { disableRandomHazard: true });
            const p = positionForStopDistance(spec, sl, 0.51);
            eng.startPracticeAtStation(sid, makeState(spec, p));
            const f = stepSeconds(eng, 1.3, 0.1, () => makeState(spec, { ...p, speed: 0 }));
            assert.ok(f.some((x) => x.id === 'dung_chua_den' && x.actualDeduct === 5));
          }

          // Biên -0.02m -> dung_qua (-5d)
          {
            const eng = new ExamEngine(layout, spec, { disableRandomHazard: true });
            const p = positionForStopDistance(spec, sl, -0.02);
            eng.startPracticeAtStation(sid, makeState(spec, p));
            const f = stepSeconds(eng, 1.3, 0.1, () => makeState(spec, { ...p, speed: 0 }));
            assert.ok(f.some((x) => x.id === 'dung_qua' && x.actualDeduct === 5));
          }

          // Không dừng chạy thẳng qua cổng ra -> khong_dung_vach (-5d)
          {
            const eng = new ExamEngine(layout, spec, { disableRandomHazard: true });
            eng.startPracticeAtStation(sid, makeState(spec, { ...st.entryPose, speed: 3.5 }));
            const exitTarget = {
              x: st.exitPose.x + sl.forward.x * 4,
              z: st.exitPose.z + sl.forward.z * 4,
              yaw: st.exitPose.yaw,
            };
            const f = stepSeconds(eng, 2.0, 0.1, (i) => {
              const alpha = (i + 1) / 20;
              return makeState(spec, {
                x: st.entryPose.x + (exitTarget.x - st.entryPose.x) * alpha,
                z: st.entryPose.z + (exitTarget.z - st.entryPose.z) * alpha,
                yaw: st.entryPose.yaw,
                speed: 3.5,
              });
            });
            assert.ok(f.some((x) => x.id === 'khong_dung_vach' && x.actualDeduct === 5));
          }
        }
        return 'Bai 2 & Bai 8: 0.49m OK / 0.51m -5d / -0.02m -5d / khong dung -5d';
      },
    );

    // ------------------------------------------------------------------
    // 5. BÀI 3 · DỐC 10% (5 lỗi): doc_khong_dung, doc_chua_den, doc_qua_vach, doc_qua_30s, tut_doc
    // ------------------------------------------------------------------
    testFault(
      ['doc_khong_dung', 'doc_chua_den', 'doc_qua_vach', 'doc_qua_30s', 'tut_doc'],
      'bai3.doc: 0.45m dat vs chua den (-5d), qua vach (DQ), khong dung (DQ), >30s (DQ), tut >50cm (DQ)',
      () => {
        const st = stById.get('doc');
        const sl = layout.stopLines.find((s) => s.stationId === 'doc');
        const ramp = layout.ramp;

        // Đạt chuẩn: dừng cách 0.45m, tụt 0.40m (<=0.50m), khởi hành trong 5s -> 0 lỗi
        {
          const eng = new ExamEngine(layout, spec, { disableRandomHazard: true });
          const p = positionForStopDistance(spec, sl, 0.45);
          eng.startPracticeAtStation('doc', makeState(spec, p));
          let f = stepSeconds(eng, 1.3, 0.1, () => makeState(spec, { ...p, speed: 0 }));
          assert.equal(f.length, 0);
          // Tụt 0.40 m (vẫn <= 0.50 m) rồi tiến lên 3 m
          f = eng.step(0.1, makeState(spec, { x: p.x - ramp.forward.x * 0.4, z: p.z - ramp.forward.z * 0.4, yaw: p.yaw, speed: -0.2 }), GREEN_TL).newFaults;
          assert.equal(f.length, 0);
        }

        // doc_chua_den (0.55m -> -5d)
        {
          const eng = new ExamEngine(layout, spec, { disableRandomHazard: true });
          const p = positionForStopDistance(spec, sl, 0.55);
          eng.startPracticeAtStation('doc', makeState(spec, p));
          const f = stepSeconds(eng, 1.3, 0.1, () => makeState(spec, { ...p, speed: 0 }));
          assert.ok(f.some((x) => x.id === 'doc_chua_den' && x.actualDeduct === 5));
        }

        // doc_qua_vach (-0.02m -> DQ)
        {
          const eng = new ExamEngine(layout, spec, { disableRandomHazard: true });
          const p = positionForStopDistance(spec, sl, -0.02);
          eng.startPracticeAtStation('doc', makeState(spec, p));
          const f = stepSeconds(eng, 1.3, 0.1, () => makeState(spec, { ...p, speed: 0 }));
          assert.ok(f.some((x) => x.id === 'doc_qua_vach' && x.disqualify === true));
        }

        // tut_doc (0.52m > 0.50m -> DQ)
        {
          const eng = new ExamEngine(layout, spec, { disableRandomHazard: true });
          const p = positionForStopDistance(spec, sl, 0.3);
          eng.startPracticeAtStation('doc', makeState(spec, p));
          stepSeconds(eng, 1.3, 0.1, () => makeState(spec, { ...p, speed: 0 }));
          const out = eng.step(
            0.1,
            makeState(spec, { x: p.x - ramp.forward.x * 0.52, z: p.z - ramp.forward.z * 0.52, yaw: p.yaw, speed: -0.5 }),
            GREEN_TL,
          );
          assert.ok(out.newFaults.some((x) => x.id === 'tut_doc' && x.disqualify === true));
        }

        // doc_qua_30s (>30s -> DQ)
        {
          const eng = new ExamEngine(layout, spec, { disableRandomHazard: true });
          const p = positionForStopDistance(spec, sl, 0.3);
          eng.startPracticeAtStation('doc', makeState(spec, p));
          stepSeconds(eng, 1.3, 0.1, () => makeState(spec, { ...p, speed: 0 }));
          const f = stepSeconds(eng, 30.5, 0.5, () => makeState(spec, { ...p, speed: 0 }));
          assert.ok(f.some((x) => x.id === 'doc_qua_30s' && x.disqualify === true));
        }

        // doc_khong_dung (chạy thẳng qua dốc -> DQ)
        {
          const eng = new ExamEngine(layout, spec, { disableRandomHazard: true });
          eng.startPracticeAtStation('doc', makeState(spec, { ...st.entryPose, speed: 3.5 }));
          // Chạy thẳng qua cổng ra của dốc (nhớ đánh dấu đã vào dốc bằng cách bước qua chân dốc)
          const f = stepSeconds(eng, 3.0, 0.1, (i) => {
            const a = (i + 1) / 30;
            return makeState(spec, {
              x: st.entryPose.x + (st.exitPose.x + ramp.forward.x * 4 - st.entryPose.x) * a,
              z: st.entryPose.z + (st.exitPose.z + ramp.forward.z * 4 - st.entryPose.z) * a,
              yaw: st.entryPose.yaw,
              speed: 3.5,
            });
          });
          assert.ok(f.some((x) => x.id === 'doc_khong_dung' && x.disqualify === true));
        }

        return 'du 5 loi bai doc + bien 0.45m / tut 0.40m OK';
      },
    );

    // ------------------------------------------------------------------
    // 6. BÀI 4, 6, 7, 10 · CẢM BIẾN ĐÈ VẠCH (1mm / hysteresis 2cm / 5s), VỆT BÁNH XE, SAI HÌNH, QUÁ 2 PHÚT
    // ------------------------------------------------------------------
    testFault(
      ['de_vach', 'de_vach_5s', 'khong_qua_vet', 'sai_hinh', 'bai_qua_2p'],
      'bai4_va_6.cam_bien: 1mm de vach (-5d), hysteresis 2cm, giu 5s (-5d), khong qua vet (DQ), sai hinh (DQ), qua 2p (-5d)',
      () => {
        const line = layout.limitLines.find((l) => l.stationId === 'vet_banh_vuong_goc' && l.kind === 'limit');
        const p0 = line.points[0];
        const p1 = line.points[1];
        const dx = p1.x - p0.x;
        const dz = p1.z - p0.z;
        const len = Math.hypot(dx, dz);
        const nx = dz / len;
        const nz = -dx / len;
        const mid = { x: (p0.x + p1.x) * 0.5, z: (p0.z + p1.z) * 0.5 };
        const yaw = Math.atan2(dx, dz);
        const halfLine = line.width * 0.5;
        const halfTire = spec.dimensions.rearTireWidth * 0.5;

        const makeWheelOffset = (clearM) => ({
          id: 'FL',
          x: mid.x + nx * (halfLine + halfTire + clearM),
          y: 0,
          z: mid.z + nz * (halfLine + halfTire + clearM),
          yaw,
          steerAngle: 0,
          contactWidth: spec.dimensions.rearTireWidth,
          contactLength: 0.18,
        });

        // Kiểm tra chính xác 1mm ngoài vạch (+0.001m) vs 1mm đè vạch (-0.001m), hysteresis 2cm, và giữ 5s
        const eng = new ExamEngine(layout, spec, { disableRandomHazard: true });
        const sp4 = stById.get('vet_banh_vuong_goc').spawnPose;
        eng.startPracticeAtStation('vet_banh_vuong_goc', makeState(spec, sp4));

        const stateWithFL = (clearM) => {
          const st = makeState(spec, sp4);
          st.wheels[0] = makeWheelOffset(clearM);
          // Đẩy 3 bánh kia ra xa vạch để cô lập bánh FL
          st.wheels[1] = { ...st.wheels[0], id: 'FR', x: sp4.x, z: sp4.z };
          st.wheels[2] = { ...st.wheels[0], id: 'RL', x: sp4.x, z: sp4.z };
          st.wheels[3] = { ...st.wheels[0], id: 'RR', x: sp4.x, z: sp4.z };
          return st;
        };

        // +1 mm ngoài vạch -> KHÔNG lỗi
        assert.equal(eng.step(0.05, stateWithFL(0.001), GREEN_TL).newFaults.length, 0);
        // -1 mm đè lên vạch -> de_vach (-5d)
        const hit1 = eng.step(0.05, stateWithFL(-0.001), GREEN_TL).newFaults;
        assert.ok(hit1.some((f) => f.id === 'de_vach' && f.actualDeduct === 5));

        // Nhả ra chỉ +1 cm (< 2 cm hysteresis) rồi chạm lại -> KHÔNG trừ thêm de_vach
        eng.step(0.05, stateWithFL(0.01), GREEN_TL);
        const noDouble = eng.step(0.05, stateWithFL(-0.001), GREEN_TL).newFaults;
        assert.equal(noDouble.filter((f) => f.id === 'de_vach').length, 0);

        // Giữ liên tục 5.05s trên vạch -> de_vach_5s (-5d)
        const holdFaults = stepSeconds(eng, 5.05, 0.1, () => stateWithFL(-0.005));
        assert.ok(holdFaults.some((f) => f.id === 'de_vach_5s' && f.actualDeduct === 5));

        // Nhả ra hẳn >= 2.5 cm rồi chạm lại -> tính lần chạm mới (-5d)
        eng.step(0.05, stateWithFL(0.025), GREEN_TL);
        const hit2 = eng.step(0.05, stateWithFL(-0.002), GREEN_TL).newFaults;
        assert.ok(hit2.some((f) => f.id === 'de_vach' && f.actualDeduct === 5));

        // bai_qua_2p: ở trong bài quá 120s -> -5d
        const eng2p = new ExamEngine(layout, spec, { disableRandomHazard: true });
        const sp6 = stById.get('quanh_co').spawnPose;
        eng2p.startPracticeAtStation('quanh_co', makeState(spec, sp6));
        eng2p.step(119.5, makeState(spec, sp6), GREEN_TL);
        assert.equal(eng2p.getFaults().filter((f) => f.id === 'bai_qua_2p').length, 0);
        const f2p = eng2p.step(1.0, makeState(spec, sp6), GREEN_TL).newFaults;
        assert.ok(f2p.some((f) => f.id === 'bai_qua_2p' && f.actualDeduct === 5));

        // khong_qua_vet: bánh FR/RR đi lệch hẳn ra ngoài vệt bánh xe -> DQ
        const engVet = new ExamEngine(layout, spec, { disableRandomHazard: true });
        const zone = layout.wheelTrackZone;
        engVet.startPracticeAtStation('vet_banh_vuong_goc', makeState(spec, sp4));
        const lx = zone.forward.z;
        const lz = -zone.forward.x;
        // Đi song song lệch 1.2 m bên trái vệt bánh -> bánh FR/RR bỏ lọt ngoài dải
        const fVet = stepSeconds(engVet, 2.0, 0.1, (i) => {
          const s = -1 + ((i + 1) / 20) * (zone.length + 2.5);
          return makeState(spec, {
            x: zone.start.x + zone.forward.x * s + lx * 2.0,
            z: zone.start.z + zone.forward.z * s + lz * 2.0,
            yaw: Math.atan2(zone.forward.x, zone.forward.z),
            speed: 2.5,
          });
        });
        assert.ok(fVet.some((f) => f.id === 'khong_qua_vet' && f.disqualify === true));

        // sai_hinh: bỏ qua bài 2/3/4 lao thẳng vào Bài 6 trong chế độ Thi thử -> DQ
        const engSeq = new ExamEngine(layout, spec, { disableRandomHazard: true });
        engSeq.startExam(makeState(spec, stById.get('xuat_phat').spawnPose));
        // Nhảy ra ngoài bài rồi bước thẳng vào Bài 6 (quanh_co)
        const st6 = stById.get('quanh_co');
        const hzPos = openRoadPose(layout);
        engSeq.step(0.05, makeState(spec, { ...stById.get('xuat_phat').exitPose }), GREEN_TL);
        engSeq.step(0.05, makeState(spec, hzPos), GREEN_TL);
        const fSeq = engSeq.step(0.05, makeState(spec, st6.entryPose), GREEN_TL).newFaults;
        assert.ok(fSeq.some((f) => f.id === 'sai_hinh' && f.disqualify === true));

        // sai_hinh (vào nhầm cửa): lái xe vào "ngón" vệt bánh của hạng khác (cửa C) ở Bài 4 -> DQ
        const gateC = layout.auxiliaryRoads.find((r) => r.id === 'aux_b4_C_1');
        assert.ok(gateC, 'Thiếu cửa phụ aux_b4_C_1');
        const gcMid = {
          x: (gateC.points[0].x + gateC.points[1].x) / 2,
          z: (gateC.points[0].z + gateC.points[1].z) / 2,
        };
        const gcYaw = Math.atan2(gateC.points[1].x - gateC.points[0].x, gateC.points[1].z - gateC.points[0].z);
        const engGate = new ExamEngine(layout, spec, { disableRandomHazard: true });
        engGate.startExam(makeState(spec, stById.get('xuat_phat').spawnPose));
        const fGate = engGate.step(0.05, makeState(spec, { ...gcMid, yaw: gcYaw, speed: 2 }), GREEN_TL).newFaults;
        assert.ok(fGate.some((f) => f.id === 'sai_hinh' && f.disqualify === true));

        return '+1mm OK / -1mm -5d / hyst 2cm / 5s -5d / vet & sai_hinh DQ / vao nham cua DQ';
      },
    );

    // ------------------------------------------------------------------
    // 7. BÀI 5 · NGÃ TƯ ĐÈN TÍN HIỆU (5 lỗi đặc thù: den_do, khong_xinhan_re, nt_qua_20s, nt_qua_30s, nt_de_vach_ke)
    // ------------------------------------------------------------------
    testFault(
      ['den_do', 'khong_xinhan_re', 'nt_qua_20s', 'nt_qua_30s', 'nt_de_vach_ke'],
      'bai5.nga_tu: vuot den do (-10d), khong xi-nhan re (-5d), qua 20s (-5d) & 30s (DQ), de vach ke (DQ)',
      () => {
        const passLeft = layout.intersection.passes.find((p) => p.maneuver === 'left');
        const passStraight = layout.intersection.passes[0];

        const enterPass = (pass, tl) => {
          const eng = new ExamEngine(layout, spec, { disableRandomHazard: true });
          const prePos = {
            x: pass.entryPose.x - pass.stopLine.forward.x * 3.0,
            z: pass.entryPose.z - pass.stopLine.forward.z * 3.0,
            yaw: pass.entryPose.yaw,
          };
          const hzPos = layout.hazardZones[0].position;
          eng.startPracticeAtStation('quanh_co', makeState(spec, hzPos));
          eng.step(0.05, makeState(spec, prePos), tl); // ngoài bài tại cửa ngã tư
          // Bước qua entryGate để kích hoạt lượt ngã tư
          const inPos = {
            x: pass.entryPose.x + pass.stopLine.forward.x * 1.5,
            z: pass.entryPose.z + pass.stopLine.forward.z * 1.5,
            yaw: pass.entryPose.yaw,
          };
          eng.step(0.05, makeState(spec, { ...inPos, speed: 2.0 }), tl);
          assert.equal(eng.getCurrentStationId(), 'nga_tu');
          return eng;
        };

        // den_do: vượt vạch dừng khi đèn đỏ -> -10d vs đèn xanh -> 0 lỗi
        {
          const engOk = enterPass(passStraight, GREEN_TL);
          const pastStop = positionForStopDistance(spec, passStraight.stopLine, -0.5);
          assert.equal(engOk.step(0.05, makeState(spec, { ...pastStop, speed: 3.0 }), GREEN_TL).newFaults.length, 0);

          const engRed = enterPass(passStraight, RED_TL);
          const fRed = engRed.step(0.05, makeState(spec, { ...pastStop, speed: 3.0 }), RED_TL).newFaults;
          assert.ok(fRed.some((f) => f.id === 'den_do' && f.actualDeduct === 10));
        }

        // khong_xinhan_re: lượt rẽ trái có xi-nhan trái -> 0 lỗi vs không xi-nhan -> -5d
        {
          const runLeft = (blinker) => {
            const eng = enterPass(passLeft, GREEN_TL);
            const exDir = passLeft.exitGate.normal;
            const beforeExit = {
              x: passLeft.exitPose.x - exDir.x * 1.5,
              z: passLeft.exitPose.z - exDir.z * 1.5,
              yaw: passLeft.exitPose.yaw,
            };
            const afterExit = {
              x: passLeft.exitPose.x + exDir.x * 2.5,
              z: passLeft.exitPose.z + exDir.z * 2.5,
              yaw: passLeft.exitPose.yaw,
            };
            eng.step(0.05, makeState(spec, { ...beforeExit, speed: 3.0, blinker }), GREEN_TL);
            return eng.step(0.05, makeState(spec, { ...afterExit, speed: 3.0, blinker }), GREEN_TL).newFaults;
          };
          assert.equal(runLeft(-1).filter((f) => f.id === 'khong_xinhan_re').length, 0);
          assert.ok(runLeft(0).some((f) => f.id === 'khong_xinhan_re' && f.actualDeduct === 5));
        }

        // nt_qua_20s (-5d) & nt_qua_30s (DQ)
        {
          const eng = enterPass(passStraight, GREEN_TL);
          const stopPos = positionForStopDistance(spec, passStraight.stopLine, 0.3);
          const f20 = stepSeconds(eng, 20.5, 0.5, () => makeState(spec, { ...stopPos, speed: 0 }), GREEN_TL);
          assert.ok(f20.some((f) => f.id === 'nt_qua_20s' && f.actualDeduct === 5));
          const f30 = stepSeconds(eng, 10.5, 0.5, () => makeState(spec, { ...stopPos, speed: 0 }), GREEN_TL);
          assert.ok(f30.some((f) => f.id === 'nt_qua_30s' && f.disqualify === true));
        }

        // nt_de_vach_ke: đè vạch chia làn liền ở ngã tư -> DQ
        {
          const eng = enterPass(passStraight, GREEN_TL);
          const divider = layout.limitLines.find((l) => l.stationId === 'nga_tu' && l.kind === 'center_divider');
          const mid = {
            x: (divider.points[0].x + divider.points[1].x) * 0.5,
            z: (divider.points[0].z + divider.points[1].z) * 0.5,
          };
          const badSt = makeState(spec, passStraight.entryPose);
          badSt.wheels[0] = { ...badSt.wheels[0], x: mid.x, z: mid.z };
          const fDiv = eng.step(0.05, badSt, GREEN_TL).newFaults;
          assert.ok(fDiv.some((f) => f.id === 'nt_de_vach_ke' && f.disqualify === true));
        }

        return 'du 5 loi nga tu + xanh/xi-nhan OK';
      },
    );

    // ------------------------------------------------------------------
    // 8. BÀI 7 & 10 · GHÉP XE DỌC / NGANG (ghep_sai_vi_tri, chua_ghep_duoc)
    // ------------------------------------------------------------------
    testFault(
      ['ghep_sai_vi_tri', 'chua_ghep_duoc'],
      'bai7_va_10.ghep_xe: lot 4 goc cho tin hieu dat vs vao mot phan roi ra (-5d) vs bo qua khong ghep (DQ)',
      () => {
        for (const sid of ['ghep_doc', 'ghep_ngang']) {
          const st = stById.get(sid);
          const pz = layout.parkingZones.find((p) => p.stationId === sid);
          const fx = Math.sin(pz.yaw);
          const fz = Math.cos(pz.yaw);
          // Tâm trục sau để 4 góc thân xe nằm đúng giữa ô đỗ
          const front = spec.dimensions.wheelbase + spec.dimensions.frontOverhang;
          const rear = spec.dimensions.rearOverhang;
          const shift = (front - rear) * 0.5;
          const perfectPose = { x: pz.center.x - fx * shift, z: pz.center.z - fz * shift, yaw: pz.yaw };
          assert.equal(evaluateParkingZone(perfectPose, spec, pz).allInside, true);

          // (A) Đạt chuẩn: đưa 4 góc lọt gọn ô đỗ, dừng 0.5s nhận tín hiệu rồi đi ra -> 0 lỗi
          {
            const eng = new ExamEngine(layout, spec, { disableRandomHazard: true });
            eng.startPracticeAtStation(sid, makeState(spec, st.spawnPose));
            const okIn = stepSeconds(eng, 0.5, 0.1, () => makeState(spec, { ...perfectPose, speed: 0 }));
            assert.equal(okIn.length, 0);
            const exDir = st.exitGate.normal;
            eng.step(0.05, makeState(spec, { x: st.exitPose.x - exDir.x * 1, z: st.exitPose.z - exDir.z * 1, yaw: st.exitPose.yaw }), GREEN_TL);
            const okOut = eng.step(0.05, makeState(spec, { x: st.exitPose.x + exDir.x * 2, z: st.exitPose.z + exDir.z * 2, yaw: st.exitPose.yaw }), GREEN_TL).newFaults;
            assert.equal(okOut.length, 0);
          }

          // (B) ghep_sai_vi_tri (-5d): thân xe đã vào trong ô đỗ nhưng không dừng chờ tín hiệu báo kết thúc đã đi ra
          {
            const eng = new ExamEngine(layout, spec, { disableRandomHazard: true });
            eng.startPracticeAtStation(sid, makeState(spec, st.spawnPose));
            // Đi ngang qua ô đỗ ở tốc độ 1.2 m/s (4 góc lọt vào ô nhưng không dừng đủ 0.35s để nhận tín hiệu báo xong)
            eng.step(0.1, makeState(spec, { ...perfectPose, speed: 1.2 }), GREEN_TL);
            const exDir = st.exitGate.normal;
            eng.step(0.05, makeState(spec, { x: st.exitPose.x - exDir.x * 1, z: st.exitPose.z - exDir.z * 1, yaw: st.exitPose.yaw }), GREEN_TL);
            const f = eng.step(0.05, makeState(spec, { x: st.exitPose.x + exDir.x * 2, z: st.exitPose.z + exDir.z * 2, yaw: st.exitPose.yaw }), GREEN_TL).newFaults;
            assert.ok(f.some((x) => x.id === 'ghep_sai_vi_tri' && x.actualDeduct === 5));
          }

          // (C) chua_ghep_duoc (DQ): chạy thẳng ra cổng mà không hề ghép vào ô đỗ
          {
            const eng = new ExamEngine(layout, spec, { disableRandomHazard: true });
            eng.startPracticeAtStation(sid, makeState(spec, st.spawnPose));
            const exDir = st.exitGate.normal;
            eng.step(0.05, makeState(spec, { x: st.exitPose.x - exDir.x * 1, z: st.exitPose.z - exDir.z * 1, yaw: st.exitPose.yaw }), GREEN_TL);
            const f = eng.step(0.05, makeState(spec, { x: st.exitPose.x + exDir.x * 2, z: st.exitPose.z + exDir.z * 2, yaw: st.exitPose.yaw }), GREEN_TL).newFaults;
            assert.ok(f.some((x) => x.id === 'chua_ghep_duoc' && x.disqualify === true));
          }
        }
        return 'Bai 7 & 10: 4 goc dat / sai vi tri -5d / chua ghep DQ';
      },
    );

    // ------------------------------------------------------------------
    // 9. BÀI 9 · ĐỔI SỐ ĐƯỜNG BẰNG (khong_doi_so, khong_doi_toc_do, sai_so_va_toc_do)
    // ------------------------------------------------------------------
    testFault(
      ['khong_doi_so', 'khong_doi_toc_do', 'sai_so_va_toc_do'],
      'bai9.doi_so: MT len so+toc do dat, AT chi xet toc do, 3 loi khong cong don',
      () => {
        const st = stById.get('doi_so');
        const fx = Math.sin(st.entryPose.yaw);
        const fz = Math.cos(st.entryPose.yaw);

        const runDoiSo = ({ tx = 'MT', gearMid = 2, gearEnd = 1, kmhMid = 28, kmhEnd = 18 }) => {
          const eng = new ExamEngine(layout, spec, { disableRandomHazard: true });
          eng.startPracticeAtStation('doi_so', makeState(spec, { ...st.entryPose, transmission: tx, manualGear: 1 }));
          // Chạy từ s=0 tới s=80 m (qua cả 3 biển 20m / 45m / 70m)
          return stepSeconds(eng, 4.0, 0.1, (i) => {
            const s = ((i + 1) / 40) * 80;
            const inSeg1 = s >= 22 && s <= 44;
            const inSeg2 = s >= 48;
            const gear = inSeg1 ? gearMid : inSeg2 ? gearEnd : 1;
            const kmh = inSeg1 ? kmhMid : inSeg2 ? kmhEnd : 16;
            return makeState(spec, {
              x: st.entryPose.x + fx * s,
              z: st.entryPose.z + fz * s,
              yaw: st.entryPose.yaw,
              transmission: tx,
              manualGear: gear,
              speed: kmh / 3.6,
            });
          });
        };

        // MT đạt chuẩn (lên số 2 >24km/h rồi về số 1 <24km/h) -> 0 lỗi
        assert.equal(runDoiSo({ tx: 'MT', gearMid: 2, gearEnd: 1, kmhMid: 28, kmhEnd: 18 }).length, 0);
        // AT đạt chuẩn (không đổi số sàn, chỉ xét tốc độ theo gia_dinh) -> 0 lỗi
        assert.equal(runDoiSo({ tx: 'AT', gearMid: 1, gearEnd: 1, kmhMid: 28, kmhEnd: 18 }).length, 0);
        // MT đạt tốc độ nhưng không lên số -> khong_doi_so (-5d)
        assert.ok(runDoiSo({ tx: 'MT', gearMid: 1, gearEnd: 1, kmhMid: 28, kmhEnd: 18 }).some((f) => f.id === 'khong_doi_so' && f.actualDeduct === 5));
        // MT lên/về số đúng nhưng không đạt >24km/h -> khong_doi_toc_do (-5d)
        assert.ok(runDoiSo({ tx: 'MT', gearMid: 2, gearEnd: 1, kmhMid: 20, kmhEnd: 16 }).some((f) => f.id === 'khong_doi_toc_do' && f.actualDeduct === 5));
        // MT sai cả số lẫn tốc độ -> CHỈ 1 lỗi sai_so_va_toc_do (-5d, không cộng dồn!)
        const both = runDoiSo({ tx: 'MT', gearMid: 1, gearEnd: 1, kmhMid: 20, kmhEnd: 16 });
        assert.equal(both.length, 1);
        assert.equal(both[0].id, 'sai_so_va_toc_do');
        assert.equal(both[0].actualDeduct, 5);
        return 'MT/AT OK + 3 loi khong cong don';
      },
    );

    // ------------------------------------------------------------------
    // 10. BÀI 11 · KẾT THÚC (khong_qua_vach_kt, khong_xinhan_phai, duoi_80)
    // ------------------------------------------------------------------
    testFault(
      ['khong_qua_vach_kt', 'khong_xinhan_phai', 'duoi_80'],
      'bai11.ket_thuc: qua vach co xi-nhan phai & >=80d DAT vs khong xi-nhan (-5d), khong qua vach (DQ), <80d (DQ)',
      () => {
        const st = stById.get('ket_thuc');
        const exDir = st.exitGate.normal;
        const gateMid = {
          x: (st.exitGate.a.x + st.exitGate.b.x) * 0.5,
          z: (st.exitGate.a.z + st.exitGate.b.z) * 0.5,
        };

        // (A) Đạt chuẩn (xi-nhan phải + 100 điểm) -> passed
        {
          const engKt = new ExamEngine(layout, spec, { disableRandomHazard: true, mode: 'exam' });
          engKt.startPracticeAtStation('ket_thuc', makeState(spec, st.spawnPose));
          engKt.setMode('exam');
          engKt.step(0.05, makeState(spec, { x: gateMid.x - exDir.x * 1, z: gateMid.z - exDir.z * 1, yaw: st.exitPose.yaw, blinker: 1, speed: 3.0 }), GREEN_TL);
          const out = engKt.step(0.05, makeState(spec, { x: gateMid.x + exDir.x * 2, z: gateMid.z + exDir.z * 2, yaw: st.exitPose.yaw, blinker: 1, speed: 3.0 }), GREEN_TL);
          assert.equal(out.newFaults.length, 0);
          assert.equal(engKt.getPhase(), 'passed');
        }

        // (B) khong_xinhan_phai (-5d) -> 95 điểm vẫn ĐẠT
        {
          const engKt = new ExamEngine(layout, spec, { disableRandomHazard: true });
          engKt.startPracticeAtStation('ket_thuc', makeState(spec, st.spawnPose));
          engKt.setMode('exam');
          engKt.step(0.05, makeState(spec, { x: gateMid.x - exDir.x * 1, z: gateMid.z - exDir.z * 1, yaw: st.exitPose.yaw, blinker: 0, speed: 3.0 }), GREEN_TL);
          const out = engKt.step(0.05, makeState(spec, { x: gateMid.x + exDir.x * 2, z: gateMid.z + exDir.z * 2, yaw: st.exitPose.yaw, blinker: 0, speed: 3.0 }), GREEN_TL);
          assert.ok(out.newFaults.some((f) => f.id === 'khong_xinhan_phai' && f.actualDeduct === 5));
          assert.equal(engKt.getScore(), 95);
          assert.equal(engKt.getPhase(), 'passed');
        }

        // (C) khong_qua_vach_kt (rời bài kết thúc mà không đi qua vạch kết thúc -> DQ)
        {
          const engKt = new ExamEngine(layout, spec, { disableRandomHazard: true });
          engKt.startPracticeAtStation('ket_thuc', makeState(spec, st.spawnPose));
          engKt.setMode('exam');
          // Bước vào vùng kết thúc rồi nhảy ra ngoài mà không cắt exitGate
          engKt.step(0.05, makeState(spec, st.entryPose), GREEN_TL);
          const hzPos = openRoadPose(layout);
          const out = engKt.step(0.05, makeState(spec, hzPos), GREEN_TL);
          assert.ok(out.newFaults.some((f) => f.id === 'khong_qua_vach_kt' && f.disqualify === true));
          assert.equal(engKt.getPhase(), 'failed');
        }

        // (D) duoi_80 (tổng điểm tụt xuống 75 < 80 -> truất quyền duoi_80)
        {
          const eng = new ExamEngine(layout, spec, { disableRandomHazard: true });
          const sp = stById.get('xuat_phat').spawnPose;
          eng.startExam(makeState(spec, sp));
          // Gây 5 lần chết máy liên tiếp (-25 điểm => 75 điểm < 80)
          for (let i = 0; i < 5; i++) {
            eng.step(0.05, makeState(spec, { ...sp, engineRunning: false, stalled: true }), GREEN_TL, { stalledThisStep: true });
            if (eng.getPhase() === 'running') {
              eng.step(0.05, makeState(spec, { ...sp, engineRunning: true, stalled: false }), GREEN_TL);
            }
          }
          assert.equal(eng.getScore(), 75);
          assert.ok(eng.getFaults().some((f) => f.id === 'duoi_80' && f.disqualify === true));
          assert.equal(eng.getPhase(), 'failed');
        }

        return 'DAT 100d / khong xi-nhan phai -5d / khong qua vach DQ / <80d DQ';
      },
    );

    // ------------------------------------------------------------------
    // 11. XÁC NHẬN PHỦ 100% MỌI ID LỖI TRONG sahinh/du-lieu/luat-sahinh.json & IN BẢNG ÁNH XẠ
    // ------------------------------------------------------------------
    const missing = [...allFaultIdsInJson].filter((id) => !coveredFaults.has(id));
    assert.equal(
      missing.length,
      0,
      `THIEU KIEM THU CHO CAC ID LOI TRONG luat-sahinh.json: ${missing.join(', ')}`,
    );

    console.log(`\n=== BANG ANH XA ID LOI -> TEN KIEM THU (${coveredFaults.size}/${allFaultIdsInJson.size} ID LOI — 100%) ===`);
    for (const id of [...allFaultIdsInJson].sort()) {
      console.log(`  ${id.padEnd(28)} -> ${coveredFaults.get(id)}`);
    }
    console.log(`\nTONG KET KIEM THU GIAI DOAN 3: ${passed}/${totalResults.length} NHOM DAT, PHU ${coveredFaults.size}/${allFaultIdsInJson.size} ID LOI (100%).`);
  } finally {
    if (fs.existsSync(tmpFile)) {
      fs.unlinkSync(tmpFile);
    }
  }
}

runTests().catch((err) => {
  console.error('\nKIEM THU GIAI DOAN 3 THAT BAI:', err?.message || err);
  process.exit(1);
});
