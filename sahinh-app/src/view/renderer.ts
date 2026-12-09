import * as THREE from 'three';
import type { GraphicsQuality, ResolvedQuality, WeatherPreset } from '../core/types';

export interface RenderStats {
  drawCalls: number;
  triangles: number;
  fps: number;
  resolvedQuality: ResolvedQuality;
  weather: WeatherPreset;
}

export interface WeatherLightingConfig {
  sunColor: number;
  sunIntensity: number;
  sunOffset: [number, number, number];
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  rimColor: number;
  rimIntensity: number;
  fogColor: number;
  fogNear: number;
  fogFar: number;
  exposure: number;
  envIntensity: number;
  isNight: boolean;
  isWet: boolean;
}

export const WEATHER_CONFIGS: Record<WeatherPreset, WeatherLightingConfig> = {
  sunny: {
    sunColor: 0xfff5e0,
    sunIntensity: 2.35,
    sunOffset: [-48, 74, 42],
    hemiSky: 0xd8ecff,
    hemiGround: 0x626b5c,
    hemiIntensity: 0.88,
    rimColor: 0x9fcaf7,
    rimIntensity: 0.36,
    fogColor: 0xcbe2f4,
    fogNear: 115,
    fogFar: 340,
    exposure: 1.08,
    envIntensity: 0.82,
    isNight: false,
    isWet: false,
  },
  overcast: {
    sunColor: 0xdfe9f5,
    sunIntensity: 1.25,
    sunOffset: [-26, 86, 28],
    hemiSky: 0xc4d3e0,
    hemiGround: 0x555e66,
    hemiIntensity: 1.08,
    rimColor: 0x9fb2c4,
    rimIntensity: 0.25,
    fogColor: 0xb6c3cf,
    fogNear: 82,
    fogFar: 265,
    exposure: 1.02,
    envIntensity: 0.78,
    isNight: false,
    isWet: true,
  },
  sunset: {
    sunColor: 0xffa654,
    sunIntensity: 2.15,
    sunOffset: [-82, 26, 36],
    hemiSky: 0xffbd85,
    hemiGround: 0x443b4a,
    hemiIntensity: 0.72,
    rimColor: 0x7c93d6,
    rimIntensity: 0.42,
    fogColor: 0xd99e75,
    fogNear: 90,
    fogFar: 285,
    exposure: 1.04,
    envIntensity: 0.76,
    isNight: false,
    isWet: false,
  },
  night: {
    sunColor: 0x8bb0ed,
    sunIntensity: 0.52,
    sunOffset: [42, 62, -38],
    hemiSky: 0x263d66,
    hemiGround: 0x161c26,
    hemiIntensity: 0.46,
    rimColor: 0x38588c,
    rimIntensity: 0.22,
    fogColor: 0x0b1629,
    fogNear: 68,
    fogFar: 235,
    exposure: 1.15,
    envIntensity: 0.44,
    isNight: true,
    isWet: false,
  },
};

export interface QualityRuntimeParams {
  pixelRatioCap: number;
  shadowsEnabled: boolean;
  shadowMapSize: number;
  mirrorWidth: number;
  mirrorHeight: number;
  mirrorUpdateEveryNFrames: number;
  wetReflectionEnabled: boolean;
  fogMultiplier: number;
}

export const QUALITY_PARAMS: Record<ResolvedQuality, QualityRuntimeParams> = {
  low: {
    pixelRatioCap: 1.0,
    shadowsEnabled: false,
    shadowMapSize: 512,
    mirrorWidth: 256,
    mirrorHeight: 128,
    mirrorUpdateEveryNFrames: 3,
    wetReflectionEnabled: false,
    fogMultiplier: 0.85,
  },
  medium: {
    pixelRatioCap: 1.5,
    shadowsEnabled: true,
    shadowMapSize: 1024,
    mirrorWidth: 384,
    mirrorHeight: 192,
    mirrorUpdateEveryNFrames: 2,
    wetReflectionEnabled: false,
    fogMultiplier: 1.0,
  },
  high: {
    pixelRatioCap: 2.0,
    shadowsEnabled: true,
    shadowMapSize: 2048,
    mirrorWidth: 512,
    mirrorHeight: 256,
    mirrorUpdateEveryNFrames: 1,
    wetReflectionEnabled: true,
    fogMultiplier: 1.15,
  },
};

export function resolveInitialQuality(
  requested: GraphicsQuality,
  isSoftwareGl: boolean,
): ResolvedQuality {
  if (requested !== 'auto') {
    if (isSoftwareGl && requested === 'high') return 'medium';
    return requested;
  }
  return isSoftwareGl ? 'low' : 'high';
}

export function stepAutoQuality(
  current: ResolvedQuality,
  avgFps: number,
  isSoftwareGl: boolean,
): ResolvedQuality {
  if (isSoftwareGl) return 'low';
  if (avgFps < 34) {
    if (current === 'high') return 'medium';
    if (current === 'medium') return 'low';
  } else if (avgFps > 55) {
    if (current === 'low') return 'medium';
    if (current === 'medium') return 'high';
  }
  return current;
}

export interface SceneContext {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  sunLight: THREE.DirectionalLight;
  isSoftwareGl: boolean;
  maxAnisotropy: number;
  getWeather(): WeatherPreset;
  getQualitySetting(): GraphicsQuality;
  getResolvedQuality(): ResolvedQuality;
  getQualityParams(): QualityRuntimeParams;
  setWeather(weather: WeatherPreset): void;
  setQuality(quality: GraphicsQuality): void;
  recordFrame(frameDt: number): ResolvedQuality | null;
  getRenderStats(): RenderStats;
  updateSunTarget(x: number, y: number, z: number): void;
  scheduleFrame(cb: () => void): () => void;
  resize(): void;
  dispose(): void;
}

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

/**
 * Sinh bầu trời equirectangular 1024x512 có mây tích nhiệt đới sống động (hoặc hoàng hôn / âm u / đêm sao).
 * Dùng chung cho cả skyDome lẫn PMREMGenerator để thân xe bóng & kính phản chiếu chính xác mây trời!
 */
function createProceduralSkyTexture(weather: WeatherPreset): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  if (weather === 'sunny') {
    grad.addColorStop(0.0, '#144fa6');
    grad.addColorStop(0.18, '#2b74c9');
    grad.addColorStop(0.36, '#6cb0e8');
    grad.addColorStop(0.47, '#bfe0f7');
    grad.addColorStop(0.505, '#e8f3fb');
    grad.addColorStop(0.55, '#a8b7a0');
    grad.addColorStop(0.75, '#647259');
    grad.addColorStop(1.0, '#454e3e');
  } else if (weather === 'overcast') {
    grad.addColorStop(0.0, '#6a7a8c');
    grad.addColorStop(0.24, '#8898a8');
    grad.addColorStop(0.45, '#b6c4d1');
    grad.addColorStop(0.51, '#cfd9e2');
    grad.addColorStop(0.58, '#8a948c');
    grad.addColorStop(1.0, '#4c5450');
  } else if (weather === 'sunset') {
    grad.addColorStop(0.0, '#1b2f63');
    grad.addColorStop(0.18, '#3f5285');
    grad.addColorStop(0.34, '#a6625d');
    grad.addColorStop(0.45, '#eb9759');
    grad.addColorStop(0.505, '#ffd48a');
    grad.addColorStop(0.56, '#876c5b');
    grad.addColorStop(1.0, '#362e2b');
  } else {
    grad.addColorStop(0.0, '#040814');
    grad.addColorStop(0.26, '#0a162e');
    grad.addColorStop(0.46, '#182b4a');
    grad.addColorStop(0.51, '#243a59');
    grad.addColorStop(0.58, '#141d26');
    grad.addColorStop(1.0, '#0a0f14');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Bộ sinh ngẫu nhiên xác định để mây đều đẹp không chớp
  let seed = weather === 'sunny' ? 104729 : weather === 'overcast' ? 204803 : weather === 'sunset' ? 309123 : 409911;
  const rand = (): number => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  if (weather === 'night') {
    // Các vì sao lấp lánh ở bán cầu trên
    for (let i = 0; i < 420; i++) {
      const sx = rand() * w;
      const sy = rand() * (h * 0.44);
      const r = 0.6 + rand() * 1.4;
      const alpha = 0.35 + rand() * 0.65;
      ctx.fillStyle = `rgba(226, 238, 255, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Mặt trăng sáng dịu
    const mx = w * 0.72;
    const my = h * 0.22;
    const mGlow = ctx.createRadialGradient(mx, my, 4, mx, my, 58);
    mGlow.addColorStop(0, 'rgba(235, 244, 255, 0.95)');
    mGlow.addColorStop(0.25, 'rgba(180, 210, 255, 0.35)');
    mGlow.addColorStop(1, 'rgba(120, 160, 220, 0)');
    ctx.fillStyle = mGlow;
    ctx.beginPath();
    ctx.arc(mx, my, 58, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Vầng mặt trời (vị trí khớp với sunOffset)
    const sunX = weather === 'sunset' ? w * 0.31 : w * 0.34;
    const sunY = weather === 'sunset' ? h * 0.43 : weather === 'overcast' ? h * 0.24 : h * 0.20;
    const sunRadius = weather === 'sunset' ? 145 : weather === 'overcast' ? 110 : 120;
    const sGrad = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, sunRadius);
    if (weather === 'sunny') {
      sGrad.addColorStop(0, 'rgba(255, 253, 240, 1.0)');
      sGrad.addColorStop(0.16, 'rgba(255, 248, 215, 0.72)');
      sGrad.addColorStop(0.45, 'rgba(255, 242, 200, 0.18)');
      sGrad.addColorStop(1, 'rgba(255, 242, 200, 0)');
    } else if (weather === 'sunset') {
      sGrad.addColorStop(0, 'rgba(255, 244, 205, 1.0)');
      sGrad.addColorStop(0.2, 'rgba(255, 186, 102, 0.78)');
      sGrad.addColorStop(0.55, 'rgba(242, 128, 72, 0.26)');
      sGrad.addColorStop(1, 'rgba(242, 128, 72, 0)');
    } else {
      sGrad.addColorStop(0, 'rgba(245, 250, 255, 0.48)');
      sGrad.addColorStop(0.5, 'rgba(220, 232, 242, 0.18)');
      sGrad.addColorStop(1, 'rgba(220, 232, 242, 0)');
    }
    ctx.fillStyle = sGrad;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunRadius, 0, Math.PI * 2);
    ctx.fill();

    // Lớp mây tích (cumulus) nổi khối 2 tầng: đáy mát + đỉnh nắng sáng (chuẩn video mẫu ETS2!)
    const cloudCount = weather === 'overcast' ? 88 : weather === 'sunny' ? 54 : 46;
    for (let i = 0; i < cloudCount; i++) {
      const cx = rand() * w;
      const cy = h * (0.14 + rand() * 0.30);
      const puffs = 4 + Math.floor(rand() * 5);
      const scaleX = (weather === 'overcast' ? 42 : 24) + rand() * 44;
      const scaleY = (weather === 'overcast' ? 14 : 11) + rand() * 16;

      // Vẽ quấn vòng sang hai mép (wrap-around) để đường nối seam = 0
      for (const wrapOff of [-w, 0, w]) {
        const bx = cx + wrapOff;
        if (bx < -160 || bx > w + 160) continue;

        // Bóng đáy mây
        for (let p = 0; p < puffs; p++) {
          const px = bx + (p - puffs * 0.5) * (scaleX * 0.36);
          const py = cy + scaleY * 0.28 + Math.sin(p * 1.4) * 3;
          const r = scaleY * (0.85 + rand() * 0.55);
          const g = ctx.createRadialGradient(px, py, r * 0.1, px, py, r);
          if (weather === 'sunny') {
            g.addColorStop(0, 'rgba(182, 204, 226, 0.55)');
            g.addColorStop(1, 'rgba(182, 204, 226, 0)');
          } else if (weather === 'sunset') {
            g.addColorStop(0, 'rgba(130, 86, 98, 0.58)');
            g.addColorStop(1, 'rgba(130, 86, 98, 0)');
          } else {
            g.addColorStop(0, 'rgba(136, 150, 166, 0.52)');
            g.addColorStop(1, 'rgba(136, 150, 166, 0)');
          }
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.ellipse(px, py, r * 1.65, r * 0.72, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        // Đỉnh mây sáng
        for (let p = 0; p < puffs; p++) {
          const px = bx + (p - puffs * 0.5) * (scaleX * 0.34);
          const arch = 1 - Math.abs(p / (puffs - 1 || 1) - 0.5) * 1.3;
          const py = cy - arch * scaleY * 0.45;
          const r = scaleY * (0.75 + arch * 0.55);
          const g = ctx.createRadialGradient(px, py - r * 0.25, r * 0.1, px, py, r);
          if (weather === 'sunny') {
            g.addColorStop(0, 'rgba(255, 255, 255, 0.90)');
            g.addColorStop(0.55, 'rgba(246, 251, 255, 0.55)');
            g.addColorStop(1, 'rgba(246, 251, 255, 0)');
          } else if (weather === 'sunset') {
            g.addColorStop(0, 'rgba(255, 214, 152, 0.85)');
            g.addColorStop(0.55, 'rgba(242, 152, 102, 0.45)');
            g.addColorStop(1, 'rgba(242, 152, 102, 0)');
          } else {
            g.addColorStop(0, 'rgba(222, 232, 240, 0.62)');
            g.addColorStop(0.6, 'rgba(196, 208, 220, 0.32)');
            g.addColorStop(1, 'rgba(196, 208, 220, 0)');
          }
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.ellipse(px, py, r * 1.48, r * 0.82, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export function createSceneContext(
  container: HTMLElement,
  initialQuality: GraphicsQuality = 'auto',
  initialWeather: WeatherPreset = 'sunny',
): SceneContext {
  const isSoftwareGl = detectSoftwareWebGL();
  const canvas = document.createElement('canvas');
  canvas.className = 'sim-canvas';
  container.appendChild(canvas);

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const skyGeo = new THREE.SphereGeometry(460, 32, 20);
  const skyMat = new THREE.MeshBasicMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  skyDome.renderOrder = -10;
  skyDome.frustumCulled = false;
  scene.add(skyDome);

  // Hệ đèn ngoài trời 3 điểm (Bán cầu trời/đất + Mặt trời đổ bóng + Đèn viền phản xạ)
  const hemi = new THREE.HemisphereLight(0xd8ecff, 0x626b5c, 0.88);
  scene.add(hemi);

  const sunLight = new THREE.DirectionalLight(0xfff5e0, 2.35);
  sunLight.shadow.camera.left = -44;
  sunLight.shadow.camera.right = 44;
  sunLight.shadow.camera.top = 44;
  sunLight.shadow.camera.bottom = -44;
  sunLight.shadow.camera.near = 8;
  sunLight.shadow.camera.far = 195;
  sunLight.shadow.bias = -0.00032;
  sunLight.shadow.normalBias = 0.026;
  sunLight.shadow.radius = 2.4;
  scene.add(sunLight);
  scene.add(sunLight.target);

  const rimLight = new THREE.DirectionalLight(0x9fcaf7, 0.36);
  rimLight.position.set(48, 24, -40);
  scene.add(rimLight);

  const camera = new THREE.PerspectiveCamera(52, 1, 0.08, 560);

  let currentWeather: WeatherPreset = initialWeather;
  let qualitySetting: GraphicsQuality = initialQuality;
  let resolvedQuality: ResolvedQuality = resolveInitialQuality(initialQuality, isSoftwareGl);
  let sunOffset: [number, number, number] = [...WEATHER_CONFIGS[initialWeather].sunOffset];

  const skyCache = new Map<WeatherPreset, { skyTex: THREE.CanvasTexture; envRT: THREE.WebGLRenderTarget }>();

  const getSkyBundle = (weather: WeatherPreset): { skyTex: THREE.CanvasTexture; envRT: THREE.WebGLRenderTarget } => {
    const existing = skyCache.get(weather);
    if (existing) return existing;
    const skyTex = createProceduralSkyTexture(weather);
    const envRT = pmrem.fromEquirectangular(skyTex);
    const bundle = { skyTex, envRT };
    skyCache.set(weather, bundle);
    return bundle;
  };

  const applyQualityNow = (): void => {
    const qp = QUALITY_PARAMS[resolvedQuality];
    const dpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, qp.pixelRatioCap);
    renderer.setPixelRatio(dpr);
    const enableShadows = !isSoftwareGl && qp.shadowsEnabled;
    renderer.shadowMap.enabled = enableShadows;
    sunLight.castShadow = enableShadows;
    if (enableShadows && sunLight.shadow.mapSize.x !== qp.shadowMapSize) {
      sunLight.shadow.mapSize.set(qp.shadowMapSize, qp.shadowMapSize);
      sunLight.shadow.map?.dispose();
      sunLight.shadow.map = null;
    }
    renderer.shadowMap.needsUpdate = true;

    const cfg = WEATHER_CONFIGS[currentWeather];
    scene.fog = new THREE.Fog(cfg.fogColor, cfg.fogNear * qp.fogMultiplier, cfg.fogFar * qp.fogMultiplier);
  };

  const applyWeatherNow = (): void => {
    const cfg = WEATHER_CONFIGS[currentWeather];
    const qp = QUALITY_PARAMS[resolvedQuality];
    const { skyTex, envRT } = getSkyBundle(currentWeather);

    skyMat.map = skyTex;
    skyMat.needsUpdate = true;
    scene.environment = envRT.texture;
    scene.environmentIntensity = cfg.envIntensity;
    scene.background = new THREE.Color(cfg.fogColor);
    scene.fog = new THREE.Fog(cfg.fogColor, cfg.fogNear * qp.fogMultiplier, cfg.fogFar * qp.fogMultiplier);

    sunLight.color.setHex(cfg.sunColor);
    sunLight.intensity = cfg.sunIntensity;
    sunOffset = [...cfg.sunOffset];

    hemi.color.setHex(cfg.hemiSky);
    hemi.groundColor.setHex(cfg.hemiGround);
    hemi.intensity = cfg.hemiIntensity;

    rimLight.color.setHex(cfg.rimColor);
    rimLight.intensity = cfg.rimIntensity;

    renderer.toneMappingExposure = cfg.exposure;
  };

  applyQualityNow();
  applyWeatherNow();

  const resize = (): void => {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    if (w <= 0 || h <= 0) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  resize();
  window.addEventListener('resize', resize);

  const onContextLost = (ev: Event): void => {
    ev.preventDefault();
  };
  canvas.addEventListener('webglcontextlost', onContextLost, false);

  const updateSunTarget = (x: number, y: number, z: number): void => {
    sunLight.target.position.set(x, y, z);
    sunLight.position.set(x + sunOffset[0], y + sunOffset[1], z + sunOffset[2]);
    skyDome.position.set(x, 0, z);
  };

  // Theo dõi FPS thực tế để tự điều chỉnh chất lượng ở chế độ 'auto'
  let fpsAccumTime = 0;
  let fpsAccumFrames = 0;
  let smoothedFps = 60;
  let lastDrawCalls = 0;
  let lastTriangles = 0;

  const recordFrame = (frameDt: number): ResolvedQuality | null => {
    lastDrawCalls = renderer.info.render.calls;
    lastTriangles = renderer.info.render.triangles;
    fpsAccumTime += frameDt;
    fpsAccumFrames++;
    if (fpsAccumTime >= 2.2) {
      smoothedFps = Math.round(fpsAccumFrames / fpsAccumTime);
      fpsAccumTime = 0;
      fpsAccumFrames = 0;
      if (qualitySetting === 'auto') {
        const next = stepAutoQuality(resolvedQuality, smoothedFps, isSoftwareGl);
        if (next !== resolvedQuality) {
          resolvedQuality = next;
          applyQualityNow();
          return next;
        }
      }
    }
    return null;
  };

  const setWeather = (weather: WeatherPreset): void => {
    if (weather === currentWeather) return;
    currentWeather = weather;
    applyWeatherNow();
  };

  const setQuality = (quality: GraphicsQuality): void => {
    qualitySetting = quality;
    const next = resolveInitialQuality(quality, isSoftwareGl);
    resolvedQuality = next;
    applyQualityNow();
  };

  // Khi chạy Software WebGL, đợi lệnh vẽ GPU xong mới hẹn khung tiếp
  const scheduleFrame = (cb: () => void): (() => void) => {
    if (!isSoftwareGl) {
      const id = requestAnimationFrame(cb);
      return () => cancelAnimationFrame(id);
    }
    const gl = renderer.getContext() as WebGL2RenderingContext;
    let timerId = 0;
    let cancelled = false;
    const sync = typeof gl.fenceSync === 'function' ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
    if (sync) gl.flush();

    const poll = (): void => {
      if (cancelled) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      if (!sync) {
        timerId = window.setTimeout(cb, 80);
        return;
      }
      const status = gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (status === gl.UNSIGNALED) {
        timerId = window.setTimeout(poll, 5);
      } else {
        gl.deleteSync(sync);
        timerId = window.setTimeout(cb, 80);
      }
    };
    timerId = window.setTimeout(poll, 5);
    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
    };
  };

  const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const dispose = (): void => {
    window.removeEventListener('resize', resize);
    canvas.removeEventListener('webglcontextlost', onContextLost);
    for (const bundle of skyCache.values()) {
      bundle.skyTex.dispose();
      bundle.envRT.dispose();
    }
    skyCache.clear();
    pmrem.dispose();
    skyGeo.dispose();
    skyMat.dispose();
    renderer.dispose();
    canvas.remove();
  };

  return {
    renderer,
    scene,
    camera,
    sunLight,
    isSoftwareGl,
    maxAnisotropy,
    getWeather: () => currentWeather,
    getQualitySetting: () => qualitySetting,
    getResolvedQuality: () => resolvedQuality,
    getQualityParams: () => QUALITY_PARAMS[resolvedQuality],
    setWeather,
    setQuality,
    recordFrame,
    getRenderStats: () => ({
      drawCalls: lastDrawCalls,
      triangles: lastTriangles,
      fps: smoothedFps,
      resolvedQuality,
      weather: currentWeather,
    }),
    updateSunTarget,
    scheduleFrame,
    resize,
    dispose,
  };
}
