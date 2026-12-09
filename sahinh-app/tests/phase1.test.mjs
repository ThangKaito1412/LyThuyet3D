import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const appRoot = path.resolve(__dirname, '..');
const theoryNodeModules = path.resolve(appRoot, '../cau-1-600-glass/node_modules');
const require = createRequire(import.meta.url);
const esbuild = require(path.join(theoryNodeModules, 'esbuild'));

const FIXED_DT = 1 / 120;

async function loadPhysicsBundle() {
  const tmpFile = path.join(os.tmpdir(), `sahinh-phase1-test-${Date.now()}.mjs`);
  await esbuild.build({
    stdin: {
      contents: `
        export { VehiclePhysics, computeAckermannAngles, computeWheelPoses } from './src/vehicle/physics.ts';
        export { getVehicleSpec } from './src/vehicle/specs.ts';
        export { PHASE1_TEST_RAMP, Phase1TestGround, FLAT_GROUND, createUniformSlopeGround } from './src/course/ground.ts';
      `,
      resolveDir: appRoot,
      loader: 'ts',
    },
    outfile: tmpFile,
    bundle: true,
    format: 'esm',
    platform: 'node',
    nodePaths: [theoryNodeModules],
  });

  const mod = await import(pathToFileURL(tmpFile).href);
  return { mod, tmpFile };
}

function makeInput(overrides = {}) {
  return {
    throttle: 0,
    brake: 0,
    clutch: 0,
    steerAxis: 0,
    steerTargetDeg: null,
    autoCenterSteer: false,
    ...overrides,
  };
}

/**
 * Tìm tâm và bán kính đường tròn khớp theo phương pháp bình phương tối thiểu cho một tập điểm (x, z).
 */
function fitCircleRadius(points) {
  let sx = 0;
  let sz = 0;
  for (const p of points) {
    sx += p.x;
    sz += p.z;
  }
  const cx = sx / points.length;
  const cz = sz / points.length;
  let sumR = 0;
  for (const p of points) {
    sumR += Math.hypot(p.x - cx, p.z - cz);
  }
  return sumR / points.length;
}

async function runTests() {
  const { mod, tmpFile } = await loadPhysicsBundle();
  const { VehiclePhysics, getVehicleSpec, PHASE1_TEST_RAMP, Phase1TestGround, FLAT_GROUND, createUniformSlopeGround } =
    mod;

  let passed = 0;
  const results = [];

  function test(name, fn) {
    try {
      const detail = fn();
      passed += 1;
      results.push({ name, ok: true, detail });
      console.log(`PASS | ${name}${detail ? ` — ${detail}` : ''}`);
    } catch (err) {
      results.push({ name, ok: false, detail: err?.message || String(err) });
      console.error(`FAIL | ${name} — ${err?.message || err}`);
      throw err;
    }
  }

  try {
    // 1. Kiểm tra bán kính quay vòng nhỏ nhất Rqv = 5,1 m (sai số <= 2%) cho cả rẽ trái và rẽ phải
    test('1. Ban kinh quay vong Rqv hang B (re trai & re phai, sai so <= 2%)', () => {
      const spec = getVehicleSpec('B');
      const expectedRqv = spec.dimensions.turningRadiusOuter; // 5.1 m từ luat-sahinh.json

      const measureTurn = (steerDeg, outerWheelId) => {
        const phys = new VehiclePhysics('B', 'AT', { x: 0, z: 0, yaw: 0, handbrake: false }, FLAT_GROUND);
        const shiftRes = phys.setAutoSelector('D', 1.0);
        assert.equal(shiftRes.ok, true);

        // Chạy ổn định tốc độ chậm ~5-6 km/h trong 1 vòng tròn hoàn chỉnh với vô lăng khóa hết lái
        const outerPts = [];
        let yawAccum = 0;
        let prevYaw = phys.state.yaw;

        for (let step = 0; step < 120 * 35; step++) {
          phys.step(
            FIXED_DT,
            makeInput({ throttle: 0.04, brake: 0, steerTargetDeg: steerDeg }),
            FLAT_GROUND,
          );
          if (step >= 120 * 2) {
            let dy = phys.state.yaw - prevYaw;
            if (dy > Math.PI) dy -= Math.PI * 2;
            if (dy < -Math.PI) dy += Math.PI * 2;
            yawAccum += Math.abs(dy);
            const wheel = phys.state.wheels.find((w) => w.id === outerWheelId);
            outerPts.push({ x: wheel.x, z: wheel.z });
            if (yawAccum >= Math.PI * 2) break;
          }
          prevYaw = phys.state.yaw;
        }

        assert.ok(yawAccum >= Math.PI * 2 * 0.99, `Xe chua quay du 1 vong (${yawAccum.toFixed(2)} rad)`);
        return fitCircleRadius(outerPts);
      };

      const leftR = measureTurn(540, 'FR'); // Rẽ trái -> bánh ngoài là trước phải (FR)
      const rightR = measureTurn(-540, 'FL'); // Rẽ phải -> bánh ngoài là trước trái (FL)
      const leftErrPct = (Math.abs(leftR - expectedRqv) / expectedRqv) * 100;
      const rightErrPct = (Math.abs(rightR - expectedRqv) / expectedRqv) * 100;

      assert.ok(leftErrPct <= 2.0, `Sai so Rqv re trai ${leftErrPct.toFixed(2)}% > 2%`);
      assert.ok(rightErrPct <= 2.0, `Sai so Rqv re phai ${rightErrPct.toFixed(2)}% > 2%`);
      return `chuan=${expectedRqv.toFixed(2)}m, trai=${leftR.toFixed(3)}m (${leftErrPct.toFixed(2)}%), phai=${rightR.toFixed(3)}m (${rightErrPct.toFixed(2)}%)`;
    });

    // 2. Số sàn (MT): nhả côn đột ngột không ga ở số 1 -> PHẢI chết máy
    test('2. So san (MT): nha con dot ngot o so 1 -> chet may', () => {
      const phys = new VehiclePhysics('B', 'MT', { x: 0, z: 0, yaw: 0, handbrake: false }, FLAT_GROUND);

      // Không đạp côn không cho vào số 1
      assert.equal(phys.setManualGear(1, 0).ok, false);

      // Đạp hết côn -> vào số 1
      phys.step(FIXED_DT, makeInput({ clutch: 1.0 }), FLAT_GROUND);
      assert.equal(phys.setManualGear(1, 1.0).ok, true);

      // Giữ côn hết 0.2 s rồi buông đột ngột về 0 trong 0.05 s không ga
      let stalled = false;
      for (let i = 0; i < 24; i++) {
        phys.step(FIXED_DT, makeInput({ clutch: 1.0 }), FLAT_GROUND);
      }
      for (let i = 0; i < 40; i++) {
        const clutch = Math.max(0, 1.0 - (i + 1) / 6);
        const ev = phys.step(FIXED_DT, makeInput({ clutch, throttle: 0 }), FLAT_GROUND);
        if (ev.stalledThisStep) stalled = true;
      }

      assert.equal(stalled, true, 'Phai kich hoat su kien chet may khi nha con dot ngot');
      assert.equal(phys.state.engineRunning, false);
      assert.equal(phys.state.stalled, true);
      return `stallCount=${phys.state.stallCount}, rpm=${phys.state.rpm.toFixed(0)}`;
    });

    // 3. Số sàn (MT): nhả côn từ từ qua điểm bám 35–60% + ga nhẹ -> khởi hành mượt không chết máy
    test('3. So san (MT): nha con em qua diem bam 35-60% -> khoi hanh khong chet may', () => {
      const phys = new VehiclePhysics('B', 'MT', { x: 0, z: 0, yaw: 0, handbrake: false }, FLAT_GROUND);
      phys.step(FIXED_DT, makeInput({ clutch: 1.0 }), FLAT_GROUND);
      assert.equal(phys.setManualGear(1, 1.0).ok, true);

      let maxVib = 0;
      for (let i = 0; i < 120 * 3; i++) {
        const t = i / 120;
        // Nhả côn dần từ 1.0 về 0 trong 1.8 giây (đi qua vùng bám 0.65 -> 0.40) kèm ga nhẹ
        const clutch = Math.max(0, 1.0 - t / 1.8);
        const throttle = 0.24;
        phys.step(FIXED_DT, makeInput({ clutch, throttle }), FLAT_GROUND);
        if (phys.state.clutchVibration > maxVib) maxVib = phys.state.clutchVibration;
      }

      assert.equal(phys.state.engineRunning, true, 'Khoi hanh dung ky thuat khong duoc chet may');
      assert.ok(maxVib > 0.15, `Khong ghi nhan rung diem bam con (maxVib=${maxVib.toFixed(2)})`);
      assert.ok(phys.state.speed > 2.0, `Xe chay qua cham sau 3s (${phys.state.speed.toFixed(2)} m/s)`);
      return `v=${(phys.state.speed * 3.6).toFixed(1)} km/h, maxVib=${maxVib.toFixed(2)}, z=${phys.state.z.toFixed(2)}m`;
    });

    // 4. Dốc 10%: phanh tay giữ cứng + thả phanh tay sẽ trôi ngược rõ rệt
    test('4. Doc 10%: phanh tay giu dung yen & tha phanh tay bi troi nguoc', () => {
      const rampGround = new Phase1TestGround(PHASE1_TEST_RAMP);
      const startZ = PHASE1_TEST_RAMP.stopLineZ - 2.0;
      const phys = new VehiclePhysics(
        'B',
        'MT',
        { x: PHASE1_TEST_RAMP.centerX, z: startZ, yaw: 0, handbrake: true },
        rampGround,
      );

      assert.ok(Math.abs(phys.state.slopeGrade - 0.1) < 0.005, `Do doc thuc te ${phys.state.slopeGrade}`);

      // A. Phanh tay đang kéo -> đứng yên tuyệt đối trong 3 giây
      for (let i = 0; i < 120 * 3; i++) {
        phys.step(FIXED_DT, makeInput({ clutch: 0, brake: 0, throttle: 0 }), rampGround);
      }
      const driftWithHandbrake = Math.abs(phys.state.z - startZ);
      assert.ok(driftWithHandbrake < 0.005, `Xe bi troi khi keo phanh tay (${driftWithHandbrake.toFixed(4)}m)`);

      // B. Hạ phanh tay, số N (hoặc đạp côn), không đạp phanh -> trôi ngược theo trọng lực 10%
      phys.setHandbrake(false);
      let sawRollbackFlag = false;
      for (let i = 0; i < 120 * 2.5; i++) {
        phys.step(FIXED_DT, makeInput({ clutch: 1, brake: 0, throttle: 0 }), rampGround);
        if (phys.state.rollingBack) sawRollbackFlag = true;
      }
      const rolledDist = startZ - phys.state.z;
      assert.equal(sawRollbackFlag, true, 'Phai bat co rollingBack khi troi doc 10%');
      assert.ok(rolledDist > 1.5, `Quang duong troi nguoc qua it (${rolledDist.toFixed(2)}m)`);
      return `doDoc=${(phys.state.slopeGrade * 100).toFixed(1)}%, lechKhiPhanhTay=${driftWithHandbrake.toFixed(4)}m, troiNguoc2.5s=${rolledDist.toFixed(2)}m`;
    });

    // 5. Đề-pa dốc 10% bằng xe số sàn (MT): giữ điểm bám côn + ga -> hạ phanh tay leo lên không tụt
    test('5. De-pa doc 10% so san (MT): leo len khong tut doc, khong chet may', () => {
      const slope10 = createUniformSlopeGround(0.10);
      const phys = new VehiclePhysics('B', 'MT', { x: 0, z: 0, yaw: 0, handbrake: true }, slope10);
      phys.step(FIXED_DT, makeInput({ clutch: 1.0 }), slope10);
      assert.equal(phys.setManualGear(1, 1.0).ok, true);

      // Giai đoạn 1 (0.6s): giữ phanh tay, mớm ga 45%, nhả côn về điểm bám 0.48
      for (let i = 0; i < 72; i++) {
        const clutch = Math.max(0.48, 1.0 - (i / 60) * 0.52);
        phys.step(FIXED_DT, makeInput({ clutch, throttle: 0.45 }), slope10);
      }
      // Giai đoạn 2: hạ phanh tay, tiếp tục nhả hết côn trong 1.2s + ga 50% (tổng 3.0s)
      phys.setHandbrake(false);
      let minZ = phys.state.z;
      for (let i = 0; i < 120 * 3.0; i++) {
        const clutch = Math.max(0, 0.48 - (i / 144) * 0.48);
        phys.step(FIXED_DT, makeInput({ clutch, throttle: 0.50 }), slope10);
        if (phys.state.z < minZ) minZ = phys.state.z;
      }

      assert.equal(phys.state.engineRunning, true, 'De-pa dung ky thuat khong duoc chet may');
      assert.ok(minZ > -0.10, `Xe bi tut doc qua sau khi de-pa (${minZ.toFixed(3)}m)`);
      assert.ok(phys.state.z > 3.5, `Xe leo doc qua it (${phys.state.z.toFixed(2)}m)`);
      return `minZ=${minZ.toFixed(3)}m, leoDuoc=${phys.state.z.toFixed(2)}m, v=${(phys.state.speed * 3.6).toFixed(1)} km/h`;
    });

    // 6. Số tự động (AT): bắt buộc đạp phanh rời P, tự bò 5–7 km/h ở D & R, số P giữ cứng trên dốc 10%
    test('6. So tu dong (AT): khoa P, bo 5-7 km/h o D & R, sang so tu dong', () => {
      const phys = new VehiclePhysics('B', 'AT', { x: 0, z: 0, yaw: 0, handbrake: false }, FLAT_GROUND);

      // Không đạp phanh -> từ chối ra khỏi P
      assert.equal(phys.setAutoSelector('D', 0).ok, false);

      // Đạp phanh -> vào D thành công
      assert.equal(phys.setAutoSelector('D', 0.8).ok, true);

      // Nhả cả phanh lẫn ga trong 6 giây -> tốc độ tự bò ổn định trong 5–7 km/h
      for (let i = 0; i < 120 * 6; i++) {
        phys.step(FIXED_DT, makeInput({ throttle: 0, brake: 0 }), FLAT_GROUND);
      }
      const creepDKmh = phys.state.speed * 3.6;
      assert.ok(creepDKmh >= 5.0 && creepDKmh <= 7.0, `Toc do bo D nam ngoai 5-7 km/h: ${creepDKmh.toFixed(2)} km/h`);

      // Đạp ga tăng tốc -> tự lên số cao hơn số 1
      for (let i = 0; i < 120 * 4; i++) {
        phys.step(FIXED_DT, makeInput({ throttle: 0.7, brake: 0 }), FLAT_GROUND);
      }
      assert.ok(phys.state.autoActiveGear >= 2, `AT khong tu len so (dang o D${phys.state.autoActiveGear})`);
      const highGear = phys.state.autoActiveGear;

      // Dừng hẳn -> thử bò lùi ở số R
      phys.reset({ x: 0, z: 0, yaw: 0, handbrake: false, autoSelector: 'R' }, FLAT_GROUND);
      for (let i = 0; i < 120 * 6; i++) {
        phys.step(FIXED_DT, makeInput({ throttle: 0, brake: 0 }), FLAT_GROUND);
      }
      const creepRKmh = Math.abs(phys.state.speed) * 3.6;
      assert.ok(phys.state.speed < 0, 'So R phai di lui');
      assert.ok(creepRKmh >= 5.0 && creepRKmh <= 7.0, `Toc do bo R nam ngoai 5-7 km/h: ${creepRKmh.toFixed(2)} km/h`);

      // Số P trên dốc 10% không phanh tay vẫn giữ đứng yên
      const slope10 = createUniformSlopeGround(0.10);
      phys.reset({ x: 0, z: 0, yaw: 0, handbrake: false, autoSelector: 'P' }, slope10);
      for (let i = 0; i < 120 * 2; i++) {
        phys.step(FIXED_DT, makeInput(), slope10);
      }
      assert.ok(Math.abs(phys.state.z) < 0.002, `So P bi troi tren doc 10% (${phys.state.z})`);

      return `boD=${creepDKmh.toFixed(2)} km/h, boR=${creepRKmh.toFixed(2)} km/h, autoGear=D${highGear}`;
    });

    // 7. Tính xác định tuyệt đối của vòng lặp 120 Hz (cùng đầu vào -> cùng tọa độ & góc)
    test('7. Tinh xac dinh buoc co dinh 120 Hz (determinism)', () => {
      const runOnce = () => {
        const p = new VehiclePhysics('B', 'AT', { x: 0, z: 0, yaw: 0, handbrake: false }, FLAT_GROUND);
        p.setAutoSelector('D', 1);
        for (let i = 0; i < 600; i++) {
          const steerAxis = i < 240 ? 0.65 : i < 420 ? -0.4 : 0;
          const throttle = i < 480 ? 0.35 : 0;
          const brake = i >= 480 ? 0.5 : 0;
          p.step(FIXED_DT, makeInput({ throttle, brake, steerAxis }), FLAT_GROUND);
        }
        return { x: p.state.x, z: p.state.z, yaw: p.state.yaw, speed: p.state.speed };
      };

      const a = runOnce();
      const b = runOnce();
      assert.deepEqual(a, b);
      return `x=${a.x.toFixed(4)}m, z=${a.z.toFixed(4)}m, yaw=${a.yaw.toFixed(4)}rad`;
    });

    console.log(`\nTONG KET KIEM THU GIAI DOAN 1: ${passed}/${results.length} DAT.`);
  } finally {
    if (fs.existsSync(tmpFile)) {
      fs.unlinkSync(tmpFile);
    }
  }
}

runTests().catch((err) => {
  console.error('\nKIEM THU THAT BAI:', err?.message || err);
  process.exit(1);
});
