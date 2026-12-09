import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from '../../cau-1-600-glass/node_modules/esbuild/lib/main.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const appRoot = path.resolve(__dirname, '..');

// Stub nhẹ DOM canvas/document cho Node để dựng thật scene graph Three.js (đo draw-call & kiểm tra tên node)
function installNodeDomStubs() {
  const noop = () => {};
  const makeCtx2D = () => ({
    fillStyle: '#000',
    strokeStyle: '#000',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    font: '12px sans-serif',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    globalAlpha: 1,
    shadowColor: 'transparent',
    shadowBlur: 0,
    fillRect: noop,
    strokeRect: noop,
    clearRect: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    arc: noop,
    ellipse: noop,
    quadraticCurveTo: noop,
    bezierCurveTo: noop,
    roundRect: noop,
    fill: noop,
    stroke: noop,
    clip: noop,
    save: noop,
    restore: noop,
    translate: noop,
    rotate: noop,
    scale: noop,
    setLineDash: noop,
    fillText: noop,
    strokeText: noop,
    measureText: (t) => ({ width: String(t).length * 8 }),
    createLinearGradient: () => ({ addColorStop: noop }),
    createRadialGradient: () => ({ addColorStop: noop }),
    getImageData: (_x, _y, w, h) => ({ data: new Uint8ClampedArray(Math.max(4, w * h * 4)) }),
    putImageData: noop,
  });

  if (typeof globalThis.document === 'undefined') {
    globalThis.document = {
      createElement: (tag) => {
        if (tag === 'canvas') {
          return {
            width: 256,
            height: 256,
            style: {},
            getContext: () => makeCtx2D(),
            addEventListener: noop,
            removeEventListener: noop,
            setPointerCapture: noop,
            releasePointerCapture: noop,
          };
        }
        return {
          style: {},
          classList: { add: noop, remove: noop, toggle: noop },
          addEventListener: noop,
          removeEventListener: noop,
          appendChild: noop,
        };
      },
    };
  }
  if (typeof globalThis.window === 'undefined') {
    globalThis.window = {
      innerWidth: 1280,
      innerHeight: 720,
      devicePixelRatio: 1,
      addEventListener: noop,
      removeEventListener: noop,
    };
  }
}

installNodeDomStubs();

async function loadBundle() {
  const entry = `
    export * as THREE from 'three';
    export { buildCourse } from './src/course/builder.ts';
    export { buildCourse3D } from './src/view/courseMesh.ts';
    export { getVehicleSpec } from './src/vehicle/specs.ts';
    export { buildSedanMesh } from './src/vehicle/mesh.ts';
    export { VehiclePhysics } from './src/vehicle/physics.ts';
    export {
      WEATHER_CONFIGS,
      QUALITY_PARAMS,
      resolveInitialQuality,
      stepAutoQuality,
    } from './src/view/renderer.ts';
    export { getMirrorResolution } from './src/view/mirrors.ts';
    export { CameraRig } from './src/view/camera.ts';
    export { DEFAULT_SETTINGS, DEFAULT_MIRROR_CONFIG, loadSahinhStore } from './src/core/storage.ts';
  `;
  const result = await esbuild.build({
    stdin: { contents: entry, resolveDir: appRoot, loader: 'ts' },
    bundle: true,
    platform: 'node',
    format: 'esm',
    nodePaths: [path.resolve(appRoot, '..', 'cau-1-600-glass', 'node_modules')],
    write: false,
  });
  const code = result.outputFiles[0].text;
  const dataUrl = `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`;
  return import(dataUrl);
}

const {
  THREE,
  buildCourse,
  buildCourse3D,
  getVehicleSpec,
  buildSedanMesh,
  VehiclePhysics,
  WEATHER_CONFIGS,
  QUALITY_PARAMS,
  resolveInitialQuality,
  stepAutoQuality,
  getMirrorResolution,
  CameraRig,
  DEFAULT_SETTINGS,
  DEFAULT_MIRROR_CONFIG,
  loadSahinhStore,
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

console.log('=== Giai đoạn 5: Kiểm thử đồ họa, cabin 3D, gương, 5 góc nhìn & ngân sách draw-call ===');

// 1. 4 bối cảnh thời tiết
test('1. Đủ 4 bối cảnh thời tiết (Nắng, Âm u đường ướt, Chiều tà, Đêm bật đèn)', () => {
  const presets = ['sunny', 'overcast', 'sunset', 'night'];
  for (const p of presets) {
    assert.ok(WEATHER_CONFIGS[p], `Thiếu cấu hình thời tiết ${p}`);
    assert.ok(WEATHER_CONFIGS[p].exposure > 0, `Thiếu thông số phơi sáng cho ${p}`);
  }
  assert.equal(WEATHER_CONFIGS.overcast.isWet, true, 'Trời âm u phải bật cờ đường ướt isWet');
  assert.equal(WEATHER_CONFIGS.night.isNight, true, 'Bối cảnh đêm phải bật cờ isNight (đèn đường + pha)');
  assert.equal(WEATHER_CONFIGS.sunny.isNight, false, 'Ban ngày không bật đèn đêm');
  assert.ok(WEATHER_CONFIGS.sunny.sunIntensity > WEATHER_CONFIGS.night.sunIntensity);
});

// 2. Chất lượng đồ họa & tự động hạ mức theo FPS
test('2. 4 mức đồ họa (Thấp/Vừa/Cao/Tự động) và bộ tự điều chỉnh FPS', () => {
  assert.ok(QUALITY_PARAMS.low.shadowMapSize < QUALITY_PARAMS.high.shadowMapSize);
  assert.equal(resolveInitialQuality('auto', true), 'low', 'Software WebGL phải tự hạ về mức Thấp');
  assert.equal(resolveInitialQuality('auto', false), 'high', 'WebGL phần cứng mặc định khởi đầu mức Cao');
  assert.equal(resolveInitialQuality('medium', true), 'medium', 'Giữ nguyên mức người dùng tự chọn');

  // FPS tụt dưới 34 -> hạ dần Cao -> Vừa -> Thấp
  assert.equal(stepAutoQuality('high', 28, false), 'medium');
  assert.equal(stepAutoQuality('medium', 29, false), 'low');
  assert.equal(stepAutoQuality('low', 25, false), 'low');

  // FPS ổn định > 55 -> nâng dần Thấp -> Vừa -> Cao (khi không phải Software GL)
  assert.equal(stepAutoQuality('low', 59, false), 'medium');
  assert.equal(stepAutoQuality('medium', 59, false), 'high');
  assert.equal(stepAutoQuality('low', 60, true), 'low', 'Software GL không tự nâng lên Vừa/Cao');
});

// 3. Độ phân giải gương chiếu hậu thời gian thực theo chất lượng
test('3. Độ phân giải gương thời gian thực tối ưu theo mức đồ họa', () => {
  const hi = getMirrorResolution('high', false);
  const med = getMirrorResolution('medium', false);
  const lo = getMirrorResolution('low', false);
  const sw = getMirrorResolution('high', true);

  assert.ok(hi.width >= 384 && hi.height >= 256, `Gương mức Cao phải sắc nét, nhận được ${hi.width}x${hi.height}`);
  assert.ok(med.width >= lo.width, 'Mức Vừa >= mức Thấp');
  assert.ok(sw.width <= 256, 'Software GL phải giữ độ phân giải gương nhẹ để tránh tụt FPS');
});

// 4. Lưu cấu hình Giai đoạn 5 (góc nhìn 1..5, gương, thời tiết, 3 kênh âm lượng)
test('4. Cấu hình mặc định & khôi phục lưu trữ đầy đủ các tùy chọn GĐ5', () => {
  assert.equal(DEFAULT_MIRROR_CONFIG.left, true);
  assert.equal(DEFAULT_MIRROR_CONFIG.center, true);
  assert.equal(DEFAULT_MIRROR_CONFIG.right, true);
  assert.equal(DEFAULT_MIRROR_CONFIG.rearWheel, true);

  assert.equal(DEFAULT_SETTINGS.graphicsQuality, 'auto');
  assert.equal(DEFAULT_SETTINGS.weather, 'sunny');
  assert.ok(DEFAULT_SETTINGS.voiceVolume > 0 && DEFAULT_SETTINGS.voiceVolume <= 1);
  assert.ok(DEFAULT_SETTINGS.engineVolume > 0 && DEFAULT_SETTINGS.engineVolume <= 1);
  assert.ok(DEFAULT_SETTINGS.sfxVolume > 0 && DEFAULT_SETTINGS.sfxVolume <= 1);
  assert.ok(DEFAULT_SETTINGS.voiceRate >= 0.75 && DEFAULT_SETTINGS.voiceRate <= 1.35);

  const loaded = loadSahinhStore();
  assert.ok([1, 2, 3, 4, 5].includes(loaded.settings.cameraMode));
  assert.equal(loaded.settings.mirrors.rearWheel, true);
});

// 5. Dựng xe + buồng lái 3D và kiểm tra chuẩn tên node GLB
const specB = getVehicleSpec('B');
const vehicleRig = buildSedanMesh(specB);

test('5. Ngoại thất & buồng lái 3D giữ nguyên đủ tên node chuẩn GLB', () => {
  const requiredNames = [
    'body',
    'wheel_FL',
    'wheel_FR',
    'wheel_RL',
    'wheel_RR',
    'steering_wheel',
    'mirror_L',
    'mirror_R',
    'mirror_C',
    'lamp_roof_green',
    'lamp_roof_yellow',
    'lamp_roof_red',
  ];
  for (const name of requiredNames) {
    const node = vehicleRig.root.getObjectByName(name);
    assert.ok(node, `Thiếu node bắt buộc "${name}" trong cây mô hình xe`);
  }

  assert.ok(vehicleRig.mirrorLGlass && vehicleRig.mirrorRGlass && vehicleRig.mirrorCGlass, 'Đủ 3 mặt kính gương 3D');

  // Chuyển qua lại giữa góc ghế lái (cam 1) và ngoài xe + đèn pha đêm
  vehicleRig.setCockpitMode(true);
  vehicleRig.setCockpitMode(false);
  vehicleRig.setHeadlightsActive(true);
  vehicleRig.setHeadlightsActive(false);
});

// 6. Kiểm tra tổng draw-call toàn cảnh sân 11 bài + xe + cabin + cảnh quan < 300
test('6. Tổng draw-call toàn cảnh sân sát hạch + xe + cabin < 300 (chuẩn mục 14)', () => {
  const layoutB = buildCourse('B');
  const courseRig = buildCourse3D(layoutB, 4);

  const countDrawCalls = (root) => {
    let meshes = 0;
    let instanced = 0;
    let lines = 0;
    root.traverse((obj) => {
      if (obj.isInstancedMesh) instanced++;
      else if (obj.isMesh) meshes++;
      else if (obj.isLine || obj.isLineSegments) lines++;
    });
    return { meshes, instanced, lines, total: meshes + instanced + lines };
  };

  const courseDC = countDrawCalls(courseRig.root);
  const vehicleDC = countDrawCalls(vehicleRig.root);
  const skyAndExtras = 3; // sky dome + trajectory ribbon + ground plane
  const totalDC = courseDC.total + vehicleDC.total + skyAndExtras;

  console.log(
    `        [Đo draw-call] Sân+Cảnh quan: ${courseDC.total} (Mesh: ${courseDC.meshes}, Instanced: ${courseDC.instanced}, Line: ${courseDC.lines}) | Xe+Cabin: ${vehicleDC.total} | Tổng ước tính: ${totalDC} / 300`,
  );

  assert.ok(
    totalDC < 300,
    `Tổng draw-call quá ngân sách 300: hiện tại ${totalDC} (Sân=${courseDC.total}, Xe=${vehicleDC.total})`,
  );
  assert.ok(
    courseDC.instanced >= 8,
    `Cảnh quan phải dùng InstancedMesh để tối ưu (hiện có ${courseDC.instanced} nhóm InstancedMesh)`,
  );

  // Kiểm tra chuyển trạng thái thời tiết trên sân không phát sinh lỗi
  courseRig.setWeatherVisuals('overcast', true);
  courseRig.setWeatherVisuals('night', false);
  courseRig.setWeatherVisuals('sunset', false);
  courseRig.setWeatherVisuals('sunny', false);
});

// 7. Hệ thống 5 góc máy ETS2 & chuyển mượt FOV
test('7. Hệ thống 5 góc nhìn ETS2 (1..5), liếc nhanh và chuyển mượt FOV 62° <-> 50°', () => {
  const layoutB = buildCourse('B');
  const phys = new VehiclePhysics('B', 'AT', layoutB.stations[0].spawnPose, layoutB.ground);
  const cam = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 500);
  const canvasStub = globalThis.document.createElement('canvas');
  const rig = new CameraRig(cam, canvasStub, 2);

  rig.snapToVehicle(phys.state, phys.spec, layoutB.ground);
  assert.equal(rig.currentMode, 2);
  assert.ok(Math.abs(cam.fov - 50) < 0.5);

  // Chuyển sang góc 1 (Ghế lái) -> chạy 0.5 giây -> FOV tiến về 62°
  rig.setMode(1);
  assert.equal(rig.currentMode, 1);
  for (let i = 0; i < 30; i++) {
    rig.update(1 / 60, phys.state, phys.spec, layoutB.ground);
  }
  assert.ok(cam.fov > 60, `FOV góc ghế lái phải tiến về ~62°, hiện tại ${cam.fov.toFixed(1)}`);

  // Liếc nhanh Trái / Phải / Sau / Giữa
  rig.setQuickLook('left');
  assert.equal(rig.currentQuickLook, 'left');
  rig.update(1 / 60, phys.state, phys.spec, layoutB.ground);
  rig.setQuickLook('right');
  rig.update(1 / 60, phys.state, phys.spec, layoutB.ground);
  rig.setQuickLook('rear');
  rig.update(1 / 60, phys.state, phys.spec, layoutB.ground);
  rig.setQuickLook('center');

  // Chuyển đủ các góc 3, 4, 5
  for (const m of [3, 4, 5, 2]) {
    rig.setMode(m);
    assert.equal(rig.currentMode, m);
    for (let i = 0; i < 20; i++) {
      rig.update(1 / 60, phys.state, phys.spec, layoutB.ground);
    }
    assert.ok(Number.isFinite(cam.position.x) && Number.isFinite(cam.position.y) && Number.isFinite(cam.position.z));
  }
});

// 8. Kiểm tra nguyên tắc thiết kế (không backdrop-filter trên canvas, không thương hiệu xe có bản quyền)
test('8. Tuân thủ chuẩn sạch: không backdrop-filter, không logo hãng xe có bản quyền', () => {
  const css = fs.readFileSync(path.join(appRoot, 'styles', 'main.css'), 'utf8');
  assert.equal(
    /backdrop-filter\s*:/i.test(css),
    false,
    'Không được dùng backdrop-filter đè lên canvas WebGL',
  );

  const srcDir = path.join(appRoot, 'src');
  const bannedBrands = /\b(toyota|vios|hyundai|mercedes|bmw|vinfast|mazda|honda|lexus|audi|ford)\b/i;
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.ts')) {
        const content = fs.readFileSync(full, 'utf8');
        const match = content.match(bannedBrands);
        assert.equal(match, null, `Phát hiện tên hãng xe có bản quyền "${match?.[0]}" trong ${entry.name}`);
      }
    }
  };
  walk(srcDir);
});

console.log(`\nKết quả Giai đoạn 5: ${passed} đạt, ${failed} lỗi.`);
if (failed > 0) {
  process.exit(1);
}
