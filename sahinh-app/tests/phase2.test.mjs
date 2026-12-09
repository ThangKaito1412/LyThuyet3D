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
const luatPath = path.resolve(appRoot, '../sahinh/du-lieu/luat-sahinh.json');
const require = createRequire(import.meta.url);
const esbuild = require(path.join(theoryNodeModules, 'esbuild'));

const FIXED_DT = 1 / 120;

async function loadCourseBundle() {
  const tmpFile = path.join(os.tmpdir(), `sahinh-phase2-test-${Date.now()}.mjs`);
  await esbuild.build({
    stdin: {
      contents: `
        export { buildCourse } from './src/course/builder.ts';
        export { TrafficLightController, DEFAULT_TRAFFIC_LIGHT_CYCLE } from './src/course/trafficLight.ts';
        export { VehiclePhysics } from './src/vehicle/physics.ts';
        export { getVehicleSpec } from './src/vehicle/specs.ts';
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

function boxesOverlap(a, b, eps = 0.01) {
  return (
    a.minX < b.maxX - eps &&
    a.maxX > b.minX + eps &&
    a.minZ < b.maxZ - eps &&
    a.maxZ > b.minZ + eps
  );
}

function pointInBox(p, b, pad = 0) {
  return (
    p.x >= b.minX - pad &&
    p.x <= b.maxX + pad &&
    p.z >= b.minZ - pad &&
    p.z <= b.maxZ + pad
  );
}

function near(actual, expected, tol = 0.015, label = '') {
  const diff = Math.abs(actual - expected);
  assert.ok(
    diff <= tol,
    `${label}: thuc te=${actual.toFixed(4)}, ky vong=${expected.toFixed(4)}, lech=${diff.toFixed(4)} > ${tol}`,
  );
}

function wrapAngle(a) {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}

/**
 * Rải đều điểm dọc polyline theo bước stepM để xe mô phỏng bám mượt bằng bộ điều khiển pure-pursuit.
 */
function resamplePolyline(pts, stepM = 0.75) {
  const out = [];
  if (pts.length === 0) return out;
  out.push({ x: pts[0].x, z: pts[0].z });
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const d = Math.hypot(b.x - a.x, b.z - a.z);
    if (d < 1e-4) continue;
    const n = Math.max(1, Math.ceil(d / stepM));
    for (let k = 1; k <= n; k++) {
      const t = k / n;
      out.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
    }
  }
  return out;
}

async function runTests() {
  const luat = JSON.parse(fs.readFileSync(luatPath, 'utf8'));
  const { mod, tmpFile } = await loadCourseBundle();
  const { buildCourse, TrafficLightController, VehiclePhysics, getVehicleSpec } = mod;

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
    const layoutB = buildCourse('B');
    const byId = new Map(layoutB.stations.map((s) => [s.id, s]));

    // 1. Đủ 11 bài Hạng B theo đúng thứ tự QCVN 15:2026 & đúng công thức hình học
    test('1. Kich thuoc 11 bai Hang B dung cong thuc QCVN 15:2026', () => {
      const expectedOrder = luat.thu_tu_chay_tren_san.de_xuat_B;
      assert.equal(layoutB.stations.length, 11, `Hang B phai co 11 bai, nhan ${layoutB.stations.length}`);
      assert.deepEqual(
        layoutB.stations.map((s) => s.id),
        expectedOrder,
        'Thu tu 11 bai Hang B khong khop luat-sahinh.json',
      );

      const xB = luat.xe.B.de_xuat;
      const a = xB.a; // 4.43
      const b = xB.b; // 1.73
      const B1 = xB.B1; // 0.19
      const Rqv = xB.Rqv; // 5.10

      // Quy chuẩn chung: vạch giới hạn 0.10 m, bó vỉa cao >= 0.15 m
      for (const ll of layoutB.limitLines) {
        if (ll.kind === 'limit' || ll.kind === 'wheel_track') {
          near(ll.width, 0.10, 0.001, `limitLine ${ll.id} width`);
        }
      }
      for (const cb of layoutB.curbLines) {
        assert.ok(cb.height >= 0.15 - 1e-6, `Bo via ${cb.id} cao ${cb.height} < 0.15 m`);
      }

      // Bài 3: Dốc 10%
      const ramp = layoutB.ramp;
      near(ramp.upLength, 15.0, 0.01, 'docLenDai');
      near(ramp.upGrade, 0.10, 0.001, 'doDoc');
      near(ramp.crestLength, 10.0, 0.01, 'dinhDocDai');
      near(ramp.crestHeight, 1.50, 0.01, 'caoDinhDoc');
      assert.ok(ramp.stopLineOffsetFromFoot >= 6.0, `Vach dung cach chan doc ${ramp.stopLineOffsetFromFoot} < 6 m`);

      // Bài 4: Vệt bánh xe & đường hẹp vuông góc
      const b4 = byId.get('vet_banh_vuong_goc');
      near(layoutB.wheelTrackZone.width, B1 + 0.2, 0.005, 'Bvb');
      near(layoutB.wheelTrackZone.length, a, 0.005, 'Lvb');
      near(b4.measuredDimensions.Bv, 2.2 * b, 0.005, 'Bv');
      near(b4.measuredDimensions.Lv, 2.0 * a, 0.005, 'Lv');
      near(b4.measuredDimensions.Sv, 1.5 * a, 0.005, 'Sv');

      // Bài 6: Đường vòng quanh co (chữ S)
      const b6 = byId.get('quanh_co');
      const expectedBqc = 2.2 * b;
      const expectedRn = Rqv + 1.2;
      const expectedRtr = expectedRn - expectedBqc;
      near(b6.measuredDimensions.Bqc, expectedBqc, 0.005, 'Bqc');
      near(b6.measuredDimensions.Rn, expectedRn, 0.005, 'Rn');
      near(b6.measuredDimensions.Rtr, expectedRtr, 0.005, 'Rtr');
      near(b6.measuredDimensions.Sqc, expectedRn + expectedRtr, 0.005, 'Sqc');
      near(b6.measuredDimensions.gocNoiTamDo, 45, 0.1, 'goc O1-O2');

      // Bài 7: Ghép xe dọc
      const pzDoc = layoutB.parkingZones.find((p) => p.stationId === 'ghep_doc');
      const b7 = byId.get('ghep_doc');
      assert.ok(pzDoc, 'Thieu o do ghep doc');
      near(pzDoc.length, a + 1.0, 0.005, 'Ld');
      near(pzDoc.width, b + 0.6, 0.005, 'Rd');
      near(b7.measuredDimensions.Ed, 1.2 * a, 0.005, 'Ed');

      // Bài 8: Đường sắt
      near(layoutB.railCrossing.distanceStopToOuterRail, 5.0, 0.01, 'Vach dung cach ray ngoai cung');
      near(layoutB.railCrossing.railGauge, 1.435, 0.005, 'Kho duong sat');

      // Bài 9: Đổi số đường bằng
      const b9 = byId.get('doi_so');
      assert.ok(b9.measuredDimensions.duongThangDai >= 100, `Doan thang doi so ${b9.measuredDimensions.duongThangDai} < 100 m`);
      assert.ok(b9.measuredDimensions.bien1CachDau >= 20, `Bien 1 cach dau ${b9.measuredDimensions.bien1CachDau} < 20 m`);
      near(b9.measuredDimensions.bien1DenBien2, 25, 0.01, 'bien1->bien2');
      near(b9.measuredDimensions.bien2DenBien3, 25, 0.01, 'bien2->bien3');
      near(b9.measuredDimensions.tocDoBienKmh, 24, 0.01, 'tocDoBien B');

      // Bài 10: Ghép xe ngang
      const pzNgang = layoutB.parkingZones.find((p) => p.stationId === 'ghep_ngang');
      assert.ok(pzNgang, 'Thieu o do ghep ngang');
      near(pzNgang.length, 1.5 * a, 0.005, 'Lg');
      near(pzNgang.width, 1.25 * b, 0.005, 'Rg');

      return `11 bai khop cong thuc (Bvb=${layoutB.wheelTrackZone.width.toFixed(2)}m, Bqc=${expectedBqc.toFixed(2)}m, Ld=${pzDoc.length.toFixed(2)}m, Lg=${pzNgang.length.toFixed(2)}m)`;
    });

    // 2. Không có bất kỳ 2 bài nào chồng lấn nhau + 5 vùng tình huống nguy hiểm nằm ngoài mọi bài
    test('2. Khong chong lan 11 bai & 5 tinh huong nguy hiem nam ngoai moi bai', () => {
      const overlaps = [];
      for (let i = 0; i < layoutB.stations.length; i++) {
        for (let j = i + 1; j < layoutB.stations.length; j++) {
          const sa = layoutB.stations[i];
          const sb = layoutB.stations[j];
          if (boxesOverlap(sa.bounds, sb.bounds, 0.01)) {
            overlaps.push(`${sa.id} <-> ${sb.id}`);
          }
        }
      }
      assert.equal(overlaps.length, 0, `Co bai chong lan nhau: ${overlaps.join(', ')}`);

      assert.equal(layoutB.hazardZones.length, 5, `Phai co 5 vi tri tinh huong nguy hiem, nhan ${layoutB.hazardZones.length}`);
      for (const hz of layoutB.hazardZones) {
        for (const st of layoutB.stations) {
          assert.equal(
            pointInBox(hz.position, st.bounds, 0),
            false,
            `Vung nguy hiem ${hz.id} (${hz.position.x.toFixed(1)}, ${hz.position.z.toFixed(1)}) nam trong bai ${st.id}`,
          );
        }
      }

      const wb = layoutB.worldBounds;
      const spanX = wb.maxX - wb.minX;
      const spanZ = wb.maxZ - wb.minZ;
      return `0 cap chong lan, 5/5 vung nguy hiem ngoai bai, kich thuoc san ${spanX.toFixed(0)}x${spanZ.toFixed(0)}m`;
    });

    // 3. Ngã tư 4 lượt chuẩn sân thật (thẳng/thẳng/trái/phải) & bộ điều khiển đèn 3 màu an toàn
    test('3. Nga tu 4 luot (thang/thang/trai/phai) & den 3 mau dem nguoc an toan', () => {
      const inter = layoutB.intersection;
      assert.equal(inter.passes.length, 4, 'Nga tu san that phai co du 4 luot qua');
      assert.deepEqual(
        inter.passes.map((p) => p.maneuver),
        ['straight', 'straight', 'left', 'right'],
      );
      assert.equal(inter.poles.length, 4, 'Nga tu phai co 4 cot den');

      const ctrl = new TrafficLightController({ greenSec: 12, yellowSec: 3, redSec: 15 });
      const seenNS = new Set();
      const seenEW = new Set();
      let allRedSeen = false;

      for (let t = 0; t < 80; t += 0.25) {
        const s = ctrl.getState();
        seenNS.add(s.NS.color);
        seenEW.add(s.EW.color);
        assert.ok(s.NS.remainingSec >= 1 && Number.isInteger(s.NS.remainingSec));
        assert.ok(s.EW.remainingSec >= 1 && Number.isInteger(s.EW.remainingSec));

        // Tuyệt đối không bao giờ cả NS và EW cùng xanh/vàng
        const nsGo = s.NS.color === 'green' || s.NS.color === 'yellow';
        const ewGo = s.EW.color === 'green' || s.EW.color === 'yellow';
        assert.equal(nsGo && ewGo, false, `Loi den: NS=${s.NS.color}, EW=${s.EW.color} cung mo tai t=${t}s`);
        if (s.NS.color === 'red' && s.EW.color === 'red') allRedSeen = true;

        ctrl.step(0.25);
      }

      assert.equal(seenNS.size, 3, 'NS phai di qua du 3 mau xanh/vang/do');
      assert.equal(seenEW.size, 3, 'EW phai di qua du 3 mau xanh/vang/do');
      assert.equal(allRedSeen, true, 'Phai co khoang toan do chuyen giao');
      return `4 luot hop le (thang/thang/trai/phai), chu ky 3 mau NS/EW lech pha an toan`;
    });

    // 4. Tham số hóa hoàn toàn cho mọi hạng xe (B, C1, C, D1, D2, D) — đổi hạng tự sinh sân khớp công thức, 0 chồng lấn
    test('4. Tham so hoa da hang (B, C1, C, D1, D2, D): 0 chong lan & dung cong thuc', () => {
      const classes = ['B', 'C1', 'C', 'D1', 'D2', 'D'];
      const summaries = [];
      for (const cls of classes) {
        const l = buildCourse(cls);
        const x = luat.xe[cls].de_xuat;
        const a = x.a;
        const b = x.b;
        const B1 = x.B1;

        // Kiểm tra không chồng lấn cho từng hạng
        for (let i = 0; i < l.stations.length; i++) {
          for (let j = i + 1; j < l.stations.length; j++) {
            assert.equal(
              boxesOverlap(l.stations[i].bounds, l.stations[j].bounds, 0.01),
              false,
              `Hang ${cls}: ${l.stations[i].id} chong lan ${l.stations[j].id}`,
            );
          }
        }

        // Kiểm tra tỷ lệ co giãn theo thông số xe
        near(l.wheelTrackZone.width, B1 + 0.2, 0.005, `${cls} Bvb`);
        near(l.wheelTrackZone.length, a, 0.005, `${cls} Lvb`);
        const pzNgang = l.parkingZones.find((p) => p.stationId === 'ghep_ngang');
        const expectedLg = cls === 'B' ? 1.5 * a : (5 / 3) * a;
        near(pzNgang.length, expectedLg, 0.01, `${cls} Lg`);
        near(pzNgang.width, 1.25 * b, 0.01, `${cls} Rg`);
        summaries.push(`${cls}(Lg=${pzNgang.length.toFixed(1)}m)`);
      }
      return summaries.join(', ');
    });

    // 5. Thử lái liên tục bằng bộ vật lý 120 Hz từ Bài 1 (Xuất phát) qua hết 11 bài tới Bài 11 (Kết thúc)
    test('5. Lai xe vat ly 120 Hz xuyen suot vong san tu Bai 1 den Bai 11', () => {
      const pathPts = resamplePolyline(layoutB.referenceLoop, 0.75);
      assert.ok(pathPts.length > 300, `Duong tham chieu qua ngan (${pathPts.length} diem)`);

      const start = layoutB.stations[0].spawnPose;
      const phys = new VehiclePhysics(
        'B',
        'AT',
        { x: start.x, z: start.z, yaw: start.yaw, handbrake: false },
        layoutB.ground,
      );
      assert.equal(phys.setAutoSelector('D', 1.0).ok, true);
      const spec = phys.spec;
      const L = spec.dimensions.wheelbase;

      let cursor = 0;
      let maxElevation = 0;
      let maxCrossTrackErr = 0;
      const visitedStations = new Set();
      const maxSimSteps = 120 * 360; // Tối đa 360 giây mô phỏng (sân thật ~1,1 km)

      for (let step = 0; step < maxSimSteps; step++) {
        const st = phys.state;
        if (st.y > maxElevation) maxElevation = st.y;

        // Đánh dấu các bài xe đã đi qua
        for (const station of layoutB.stations) {
          if (pointInBox({ x: st.x, z: st.z }, station.bounds, 1.2)) {
            visitedStations.add(station.id);
          }
        }

        // Tìm điểm gần nhất phía trước trên đường mẫu
        let bestIdx = cursor;
        let bestDist = Infinity;
        const searchEnd = Math.min(pathPts.length - 1, cursor + 45);
        for (let i = cursor; i <= searchEnd; i++) {
          const d = Math.hypot(pathPts[i].x - st.x, pathPts[i].z - st.z);
          if (d < bestDist) {
            bestDist = d;
            bestIdx = i;
          }
        }
        cursor = bestIdx;
        if (bestDist > maxCrossTrackErr) maxCrossTrackErr = bestDist;

        // Dừng sớm khi tới đích cuối Bài 11
        if (cursor >= pathPts.length - 3) {
          break;
        }

        // Pure-pursuit lookahead thích ứng (nhỏ ở đoạn cua hẹp để bám sát tâm đường)
        const lookaheadSteps = 5; // ~3.75 m
        const targetIdx = Math.min(pathPts.length - 1, cursor + lookaheadSteps);
        const tgt = pathPts[targetIdx];
        const dx = tgt.x - st.x;
        const dz = tgt.z - st.z;
        const ld = Math.max(1.2, Math.hypot(dx, dz));

        // Đổi sang hệ tọa độ xe: forward = (sin yaw, cos yaw), left = (cos yaw, -sin yaw)
        const sinY = Math.sin(st.yaw);
        const cosY = Math.cos(st.yaw);
        const localFwd = dx * sinY + dz * cosY;
        const localLeft = dx * cosY - dz * sinY;
        const alpha = Math.atan2(localLeft, Math.max(0.25, localFwd));

        const desiredWheelRad = Math.atan2(2 * L * Math.sin(alpha), ld);
        const clampedWheelRad = Math.max(-spec.maxSteerRad, Math.min(spec.maxSteerRad, desiredWheelRad));
        const steerTargetDeg = (clampedWheelRad / spec.maxSteerRad) * spec.maxSteeringWheelDeg;

        // Điều tiết tốc độ: cua gắt chạy ~9 km/h, đường thẳng chạy ~17 km/h, leo dốc thêm ga
        const sharpTurn = Math.abs(steerTargetDeg) > 220;
        const targetSpeedMs = sharpTurn ? 2.6 : 4.8;
        const gradeBonus = Math.max(0, st.slopeGrade * 2.4);
        const speedErr = targetSpeedMs - st.speed;
        const throttle = speedErr > 0 ? Math.min(0.65, speedErr * 0.25 + 0.12 + gradeBonus) : 0;
        const brake = speedErr < -0.6 ? Math.min(0.5, -speedErr * 0.25) : 0;

        phys.step(
          FIXED_DT,
          {
            throttle,
            brake,
            clutch: 0,
            steerAxis: 0,
            steerTargetDeg,
            autoCenterSteer: false,
          },
          layoutB.ground,
        );
      }

      const progressPct = (cursor / (pathPts.length - 1)) * 100;
      assert.ok(progressPct >= 99.0, `Xe khong chay het vong san (dung tai ${progressPct.toFixed(1)}%)`);
      assert.ok(maxElevation >= 1.45, `Xe chua leo len dinh doc 10% (maxY=${maxElevation.toFixed(2)}m)`);
      assert.equal(
        visitedStations.size,
        11,
        `Xe moi di qua ${visitedStations.size}/11 bai (thieu: ${layoutB.stations
          .filter((s) => !visitedStations.has(s.id))
          .map((s) => s.id)
          .join(', ')})`,
      );
      return `hoan thanh ${progressPct.toFixed(1)}% (${visitedStations.size}/11 bai), maxY=${maxElevation.toFixed(2)}m, maxLech=${maxCrossTrackErr.toFixed(2)}m`;
    });

    console.log(`\nTONG KET KIEM THU GIAI DOAN 2: ${passed}/${results.length} DAT.`);
  } finally {
    if (fs.existsSync(tmpFile)) {
      fs.unlinkSync(tmpFile);
    }
  }
}

runTests().catch((err) => {
  console.error('\nKIEM THU GIAI DOAN 2 THAT BAI:', err?.message || err);
  process.exit(1);
});
