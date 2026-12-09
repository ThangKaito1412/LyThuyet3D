import * as THREE from 'three';
import { AudioSfxEngine } from './audio/sfx';
import { PriorityVoiceQueue } from './audio/voice';
import { AutopilotController, type DemoSpeedMultiplier } from './auto/autopilot';
import { CoachController } from './coach/coachController';
import { EventBus } from './core/events';
import { FixedStepLoop } from './core/loop';
import { appendExamHistory, loadSahinhStore, readTheoryProfile, saveSahinhStore } from './core/storage';
import type {
  AppMode,
  AutomaticGear,
  CameraMode,
  CoachHintLevel,
  GraphicsQuality,
  MirrorConfig,
  QuickLookDirection,
  TransmissionType,
  WeatherPreset,
} from './core/types';
import { createCourseLayout } from './course/buildFromSvg';
import { TrafficLightController } from './course/trafficLight';
import type { CourseLayoutKind, StationBlock, StationId } from './course/types';
import { InputController } from './input/controller';
import { ExamEngine, type ExamStepOutput, type FaultRecord } from './rules/examEngine';
import { Phase1Hud } from './ui/hud';
import { SchematicMapModal } from './ui/mapModal';
import { ResultModal } from './ui/resultModal';
import { SettingsModal } from './ui/settingsModal';
import type { CockpitActionId } from './vehicle/cockpitMesh';
import { buildSedanMesh } from './vehicle/mesh';
import { VehiclePhysics } from './vehicle/physics';
import { CameraRig } from './view/camera';
import { buildCourse3D } from './view/courseMesh';
import { GuideOverlayRig } from './view/guideOverlay';
import { RealTimeMirrorSystem, type MirrorSlotId, type MirrorViewportRect } from './view/mirrors';
import { createSceneContext } from './view/renderer';

const WEATHER_ORDER: readonly WeatherPreset[] = ['sunny', 'overcast', 'sunset', 'night'];

function isTouchCapableDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(pointer: coarse)').matches ||
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0
  );
}

function isCompactMobileViewport(coarse: boolean): boolean {
  if (typeof window === 'undefined') return false;
  const minSide = Math.min(window.innerWidth, window.innerHeight);
  const maxSide = Math.max(window.innerWidth, window.innerHeight);
  return (coarse && maxSide <= 1180) || minSide <= 540;
}

async function requestLandscapeFullscreen(): Promise<void> {
  try {
    const docEl = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void>;
    };
    if (!document.fullscreenElement) {
      if (docEl.requestFullscreen) {
        await docEl.requestFullscreen();
      } else if (docEl.webkitRequestFullscreen) {
        await docEl.webkitRequestFullscreen();
      }
    }
  } catch {
    // Bỏ qua nếu trình duyệt chặn toàn màn hình (ví dụ iOS Safari)
  }
  try {
    const orient = screen.orientation as ScreenOrientation & {
      lock?: (orientation: string) => Promise<void>;
    };
    if (orient && typeof orient.lock === 'function') {
      await orient.lock('landscape');
    }
  } catch {
    // Người dùng trên iOS sẽ xoay máy trực tiếp để tắt màn hình nhắc
  }
}

function findContainingStation(stations: StationBlock[], x: number, z: number): StationBlock | null {
  for (const st of stations) {
    if (x >= st.bounds.minX && x <= st.bounds.maxX && z >= st.bounds.minZ && z <= st.bounds.maxZ) {
      return st;
    }
  }
  return null;
}

function bootstrap(): void {
  const appRoot = document.getElementById('app');
  if (!appRoot) return;

  const events = new EventBus();
  const store = loadSahinhStore();
  const theoryProfile = readTheoryProfile();
  const coarsePointer = isTouchCapableDevice();

  if (store.settings.easyMode && store.settings.transmissionB !== 'AT') {
    store.settings.transmissionB = 'AT';
  }

  // 1. Dựng bối cảnh 3D (trời mây PMREM + 4 thời tiết + 4 mức đồ họa tự động) & sân 11 bài Hạng B
  // Hỗ trợ tham số URL `?layout=svg` / `?layout=qcvn` hoặc cấu hình lưu trong Cài đặt (mặc định 'svg')
  const urlLayoutParam = new URLSearchParams(window.location.search).get('layout');
  const activeCourseLayout: CourseLayoutKind =
    urlLayoutParam === 'svg' || urlLayoutParam === 'qcvn'
      ? urlLayoutParam
      : store.settings.courseLayout;

  const sceneCtx = createSceneContext(
    appRoot,
    store.settings.graphicsQuality,
    store.settings.weather,
  );
  const layout = createCourseLayout('B', { layout: activeCourseLayout });
  const courseVisual = buildCourse3D(layout, sceneCtx.maxAnisotropy);
  sceneCtx.scene.add(courseVisual.root);

  // 2. Bộ điều khiển đèn tín hiệu ngã tư (Bài 5 — 4 lượt qua)
  const trafficLights = new TrafficLightController(layout.intersection.defaultCycle);

  // 3. Khởi tạo bộ vật lý xe Hạng B (120 Hz) + Mô hình sedan & buồng lái 3D siêu chi tiết
  let activeStation: StationBlock = layout.stations[0];
  let appMode: AppMode = 'exam';
  const physics = new VehiclePhysics(
    'B',
    store.settings.transmissionB,
    {
      x: activeStation.spawnPose.x,
      z: activeStation.spawnPose.z,
      yaw: activeStation.spawnPose.yaw,
      handbrake: true,
    },
    layout.ground,
  );
  const vehicleRig = buildSedanMesh(physics.spec);
  sceneCtx.scene.add(vehicleRig.root);

  // 3b. Hệ thống gương chiếu hậu thời gian thực (3 gương 3D trong buồng lái + gương HUD ETS2 + cam bánh sau)
  const mirrorSystem = new RealTimeMirrorSystem(
    physics.spec,
    sceneCtx.getResolvedQuality(),
    sceneCtx.isSoftwareGl,
  );
  const cockpitMirTex = mirrorSystem.getCockpitTextures();
  vehicleRig.setMirrorTextures(cockpitMirTex.left, cockpitMirTex.right, cockpitMirTex.center);

  // Áp dụng ánh sáng thời tiết & đèn pha/đèn đường/đường ướt ban đầu
  const applyVisualWeatherAndQuality = (): void => {
    const weather = sceneCtx.getWeather();
    const qp = sceneCtx.getQualityParams();
    courseVisual.setWeatherVisuals(weather, qp.wetReflectionEnabled);
    vehicleRig.setHeadlightsActive(weather === 'night' || weather === 'sunset');
    mirrorSystem.setQuality(sceneCtx.getResolvedQuality());
  };
  applyVisualWeatherAndQuality();

  // Lớp dẫn đường 3D (dải xanh lá + vệt dự đoán quỹ đạo 4 bánh — tự động ẩn trong Thi thử)
  const guideOverlay = new GuideOverlayRig(layout, physics.spec);
  sceneCtx.scene.add(guideOverlay.root);

  // 4. Bộ máy chấm điểm + Autopilot + Coach + Web Audio 3 kênh + Giọng nói ưu tiên
  const examEngine = new ExamEngine(layout, physics.spec, {
    mode: 'exam',
    practiceSettings: store.settings.practice,
  });
  const autopilot = new AutopilotController(layout, physics.spec);
  const coach = new CoachController(
    layout,
    physics.spec,
    store.settings.coachHintLevel,
    store.completedCoachStations,
  );

  const sfx = new AudioSfxEngine(
    store.settings.audioEnabled,
    store.settings.engineVolume,
    store.settings.sfxVolume,
  );
  const unlockAudio = (): void => {
    sfx.unlock();
  };
  window.addEventListener('pointerdown', unlockAudio, { once: true });
  window.addEventListener('keydown', unlockAudio, { once: true });

  let hud!: Phase1Hud;
  let lastCaptionText = 'Sẵn sàng xuất phát';

  const voice = new PriorityVoiceQueue(
    {
      onCaption: (text, priority) => {
        lastCaptionText = text;
        if (hud) hud.showVoiceCaption(text, priority);
      },
    },
    store.settings.audioEnabled,
    store.settings.voiceVolume,
    store.settings.voiceRate,
  );

  // 5. Hệ thống 5 góc máy ETS2 (1: Ghế lái, 2: Sau xe, 3: Trên cao, 4: Chéo sân, 5: Tự do)
  let mobileCompact = isCompactMobileViewport(coarsePointer);
  let touchVisible = coarsePointer || mobileCompact || store.settings.showTouchOnDesktop;
  let hudCollapsed = store.settings.hudCollapsed;
  let mobileAdvisorCollapsed = true;
  let cachedMirrorRects: Partial<Record<MirrorSlotId, MirrorViewportRect>> = {};
  let mirrorRectsDirty = true;

  const updateViewportOrientationClasses = (): void => {
    mobileCompact = isCompactMobileViewport(coarsePointer);
    const isPortrait = window.innerHeight > window.innerWidth && window.innerWidth <= 920;
    const isMobilePortrait = mobileCompact && isPortrait;
    const isMobileLandscape = mobileCompact && !isPortrait;
    appRoot.classList.toggle('is-portrait-mobile', isMobilePortrait);
    appRoot.classList.toggle('is-mobile-landscape', isMobileLandscape);
    touchVisible = coarsePointer || mobileCompact || store.settings.showTouchOnDesktop;
    mirrorRectsDirty = true;
  };
  updateViewportOrientationClasses();

  // Cố gắng khóa xoay ngang ngay khi vào sa hình trên điện thoại (hỗ trợ Android Chrome / PWA)
  if (coarsePointer) {
    try {
      const orient = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
      orient?.lock?.('landscape')?.catch(() => {});
    } catch {
      // ignore
    }
  }

  const cameraRig = new CameraRig(
    sceneCtx.camera,
    sceneCtx.renderer.domElement,
    store.settings.cameraMode,
    (mode) => {
      store.settings.cameraMode = mode;
      saveSahinhStore(store);
      vehicleRig.setCockpitMode(mode === 1);
      mirrorRectsDirty = true;
      events.emit('cameraChanged', { mode });
    },
  );
  vehicleRig.setCockpitMode(cameraRig.currentMode === 1);
  cameraRig.snapToVehicle(physics.state, physics.spec, layout.ground);

  const onViewportChange = (): void => {
    updateViewportOrientationClasses();
    if (hud) {
      syncAllUi();
    }
  };
  window.addEventListener('resize', onViewportChange);
  window.addEventListener('orientationchange', onViewportChange);

  const persistSettings = (): void => {
    saveSahinhStore(store);
  };

  const handleEngineOutput = (res: ExamStepOutput): void => {
    for (const cue of res.sfxCues) {
      sfx.playCue(cue);
    }
    for (const v of res.voiceCues) {
      voice.enqueue(v);
    }
    if (res.stopFeedback) {
      const tone = res.stopFeedback.status === 'ok' ? 'ok' : res.stopFeedback.status === 'short' ? 'warn' : 'danger';
      hud.showNotice(res.stopFeedback.text, tone, 3600);
    }
    if (res.finishedNow && appMode !== 'demo') {
      const summary = examEngine.getSummary();
      appendExamHistory(store, summary);
      window.setTimeout(() => {
        resultModal.show(summary, store.history.length);
      }, 650);
    }
  };

  const refreshMirrorLayout = (): void => {
    const st = physics.state;
    const inRev =
      (st.transmission === 'MT' && st.manualGear === -1) ||
      (st.transmission === 'AT' && st.autoSelector === 'R');
    cachedMirrorRects = hud.syncMirrorFrames(
      cameraRig.currentMode,
      store.settings.mirrors,
      store.settings.showHudMirrorsInCockpit,
      inRev,
    );
    appRoot.classList.remove('mirrors-top-left');
    appRoot.classList.toggle('mirrors-top-center', Boolean(cachedMirrorRects.center));
    mirrorRectsDirty = false;
  };

  const syncAllUi = (): void => {
    const m = store.settings.mirrors;
    const mirrorsAnyOn = m.left || m.center || m.right;
    hud.syncButtons({
      mode: appMode,
      transmission: physics.state.transmission,
      cameraMode: cameraRig.currentMode,
      quickLook: cameraRig.currentQuickLook,
      weather: store.settings.weather,
      mirrorsAnyOn,
      showTrajectory: store.settings.showTrajectory,
      audioEnabled: store.settings.audioEnabled,
      mapOpen: mapModal.isOpen,
      coachHintLevel: coach.getHintLevel(),
    });
    hud.setCollapsed(mobileCompact ? mobileAdvisorCollapsed : hudCollapsed, mobileCompact);
    hud.setCurrentStation(activeStation);
    settingsModal.sync(
      { ...store.settings, courseLayout: activeCourseLayout },
      appMode === 'practice' || appMode === 'coach',
    );
    input.touch.setVisible(touchVisible && appMode !== 'demo');
    input.touch.setTransmission(physics.state.transmission);
    input.touch.setEasyMode(store.settings.easyMode);
    appRoot.classList.toggle('touch-active', touchVisible && appMode !== 'demo');
    mirrorRectsDirty = true;
  };

  const resetVehicleAt = (station: StationBlock): void => {
    activeStation = station;
    physics.reset(
      {
        x: station.spawnPose.x,
        z: station.spawnPose.z,
        yaw: station.spawnPose.yaw,
        handbrake: true,
        gear: 0,
        autoSelector: 'P',
      },
      layout.ground,
    );
    cameraRig.clearFlyTarget();
    cameraRig.snapToVehicle(physics.state, physics.spec, layout.ground);
    hud.setCurrentStation(station);
    mirrorRectsDirty = true;
  };

  const startExamRun = (): void => {
    appMode = 'exam';
    autopilot.stop();
    coach.setDemoingStep(false);
    voice.clear();
    const startSt = layout.stations[0];
    resetVehicleAt(startSt);
    const out = examEngine.startExam(physics.state);
    syncAllUi();
    handleEngineOutput(out);
  };

  const spawnPracticeAtStation = (station: StationBlock): void => {
    appMode = 'practice';
    autopilot.stop();
    coach.setDemoingStep(false);
    voice.clear();
    resetVehicleAt(station);
    const out = examEngine.startPracticeAtStation(station.id, physics.state);
    syncAllUi();
    handleEngineOutput(out);
    events.emit('notice', {
      text: `Luyện tự do · Bài ${station.order}: ${station.name}`,
      tone: 'info',
    });
  };

  const startEmergencyStopDrill = (immediate = false): void => {
    sfx.unlock();
    appMode = 'practice';
    autopilot.stop();
    coach.setDemoingStep(false);
    voice.clear();
    const drillStation = layout.stations.find((s) => s.id === 'doi_so') ?? layout.stations[0];
    activeStation = drillStation;
    physics.reset(
      {
        x: drillStation.entryPose.x,
        z: drillStation.entryPose.z,
        yaw: drillStation.entryPose.yaw,
        handbrake: false,
        gear: physics.state.transmission === 'MT' ? 1 : 0,
        autoSelector: physics.state.transmission === 'AT' ? 'D' : 'P',
      },
      layout.ground,
    );
    physics.state.seatbelt = true;
    cameraRig.clearFlyTarget();
    cameraRig.snapToVehicle(physics.state, physics.spec, layout.ground);
    hud.setEmergencyDrillSelected();
    mirrorRectsDirty = true;
    const out = examEngine.startEmergencyDrill(physics.state, immediate);
    syncAllUi();
    handleEngineOutput(out);
  };

  const handleEmergencyQuickButton = (): void => {
    sfx.unlock();
    const hz = examEngine.getHazardState();
    if (hz.active || (hz.triggered && !hz.completed) || appMode === 'exam') {
      const on = physics.toggleHazard();
      events.emit('notice', {
        text: on ? 'Đã bật đèn cảnh báo nguy hiểm ▲' : 'Đã tắt đèn cảnh báo nguy hiểm ▲',
        tone: on ? 'warn' : 'ok',
      });
      return;
    }
    if (Math.abs(physics.state.speed) > 0.5) {
      const out = examEngine.triggerHazardNow('emergency_drill', physics.state);
      handleEngineOutput(out);
    } else {
      startEmergencyStopDrill(false);
    }
  };

  const startCoachAtStation = (station: StationBlock): void => {
    appMode = 'coach';
    autopilot.stop();
    voice.clear();
    resetVehicleAt(station);
    const out = examEngine.startPracticeAtStation(station.id, physics.state);
    const firstCue = coach.startStation(station.id, physics.state);
    syncAllUi();
    handleEngineOutput(out);
    if (firstCue) {
      voice.enqueue({ priority: 'thay_day', text: firstCue });
    }
  };

  const startDemoAtStation = (station: StationBlock, fullCourse = false): void => {
    appMode = 'demo';
    coach.setDemoingStep(false);
    voice.clear();
    const targetSt = fullCourse ? layout.stations[0] : station;
    resetVehicleAt(targetSt);
    const out = examEngine.startPracticeAtStation(targetSt.id, physics.state, null);
    if (fullCourse) {
      autopilot.startFullCourse();
    } else {
      autopilot.startStation(targetSt.id, 1);
    }
    syncAllUi();
    handleEngineOutput(out);
  };

  const takeOverFromDemo = (): void => {
    if (appMode !== 'demo') return;
    autopilot.stop();
    appMode = 'practice';
    syncAllUi();
    events.emit('notice', {
      text: 'Đã chuyển sang Luyện tự do tại vị trí hiện tại — bạn tiếp tục cầm lái!',
      tone: 'ok',
    });
  };

  const spawnAtStationById = (id: StationId): void => {
    const found = layout.stations.find((s) => s.id === id);
    if (!found) return;
    if (appMode === 'demo') startDemoAtStation(found, false);
    else if (appMode === 'coach') startCoachAtStation(found);
    else if (appMode === 'exam' && found.id === 'xuat_phat') startExamRun();
    else spawnPracticeAtStation(found);
  };

  const resetCurrentMode = (): void => {
    if (appMode === 'exam') startExamRun();
    else if (appMode === 'demo') startDemoAtStation(activeStation, autopilot.getSnapshot().fullCourse);
    else if (appMode === 'coach') startCoachAtStation(activeStation);
    else spawnPracticeAtStation(activeStation);
  };

  const flyToStation = (station: StationBlock): void => {
    const cx = (station.bounds.minX + station.bounds.maxX) * 0.5;
    const cz = (station.bounds.minZ + station.bounds.maxZ) * 0.5;
    const cy = layout.ground.heightAt(cx, cz) + 0.5;
    const radius = Math.hypot(
      (station.bounds.maxX - station.bounds.minX) * 0.5,
      (station.bounds.maxZ - station.bounds.minZ) * 0.5,
    );
    vehicleRig.setCockpitMode(false);
    cameraRig.flyToTarget(cx, cy, cz, radius);
    events.emit('notice', {
      text: `Đang quan sát Bài ${station.order}: ${station.name} — nhấn 1–5 hoặc đạp ga để quay lại xe`,
      tone: 'info',
    });
  };

  const flyToFault = (fault: FaultRecord): void => {
    const cy = layout.ground.heightAt(fault.position.x, fault.position.z) + 0.5;
    vehicleRig.setCockpitMode(false);
    cameraRig.flyToTarget(fault.position.x, cy, fault.position.z, 9.5);
    hud.showNotice(
      `Vị trí lỗi: ${fault.name}${fault.detail ? ` (${fault.detail})` : ''} — nhấn 1–5 để quay lại xe`,
      fault.disqualify ? 'danger' : 'warn',
      4500,
    );
  };

  const selectMode = (mode: AppMode): void => {
    if (mode === 'exam') startExamRun();
    else if (mode === 'demo') startDemoAtStation(activeStation, false);
    else if (mode === 'coach') startCoachAtStation(activeStation);
    else spawnPracticeAtStation(activeStation);
  };

  const selectTransmission = (tx: TransmissionType): void => {
    if (tx === 'MT' && store.settings.easyMode) {
      store.settings.easyMode = false;
      input.updateSettings({ easyMode: false });
    }
    physics.setTransmission(tx);
    store.settings.transmissionB = tx;
    persistSettings();
    if (appMode === 'coach') {
      coach.startStation(activeStation.id, physics.state);
    }
    syncAllUi();
    events.emit('transmissionChanged', { transmission: tx });
    events.emit('notice', {
      text:
        tx === 'MT'
          ? 'Đã chuyển sang xe số sàn (MT): đạp Shift vào số 1 bằng E, giữ V điểm bám côn để khởi hành'
          : 'Đã chuyển sang xe số tự động (AT): đạp phanh S rồi nhấn E để chuyển P → R → N → D',
      tone: 'info',
    });
  };

  const selectCamera = (mode: CameraMode): void => {
    if (mode === 3 && cameraRig.currentMode === 3 && !cameraRig.isFlyingOverview) {
      const northUp = cameraRig.toggleTopOrientation();
      events.emit('notice', {
        text: northUp ? 'Góc nhìn từ trên xuống: cố định hướng Bắc' : 'Góc nhìn từ trên xuống: xoay theo đầu xe',
        tone: 'info',
      });
      return;
    }
    cameraRig.setMode(mode);
    vehicleRig.setCockpitMode(mode === 1);
    if (mode !== 1) {
      hud.setCockpitTooltip(null);
      sceneCtx.renderer.domElement.style.cursor = '';
    }
    syncAllUi();
  };

  const handleQuickLook = (dir: QuickLookDirection): void => {
    cameraRig.setQuickLook(dir);
    vehicleRig.setCockpitMode(cameraRig.currentMode === 1);
    syncAllUi();
  };

  const applyWeather = (weather: WeatherPreset): void => {
    store.settings.weather = weather;
    sceneCtx.setWeather(weather);
    applyVisualWeatherAndQuality();
    persistSettings();
    syncAllUi();
  };

  const applyQuality = (quality: GraphicsQuality): void => {
    store.settings.graphicsQuality = quality;
    sceneCtx.setQuality(quality);
    applyVisualWeatherAndQuality();
    persistSettings();
    syncAllUi();
  };

  const updateMirrors = (patch: Partial<MirrorConfig>): void => {
    store.settings.mirrors = { ...store.settings.mirrors, ...patch };
    persistSettings();
    syncAllUi();
  };

  const handleToggleAllMirrors = (): void => {
    const m = store.settings.mirrors;
    const anyOn = m.left || m.center || m.right;
    if (cameraRig.currentMode === 1) {
      store.settings.showHudMirrorsInCockpit = !store.settings.showHudMirrorsInCockpit;
      if (store.settings.showHudMirrorsInCockpit && !anyOn) {
        store.settings.mirrors = { ...m, left: true, center: true, right: true };
      }
      events.emit('notice', {
        text: store.settings.showHudMirrorsInCockpit
          ? 'Đã hiện thêm khung gương HUD trong buồng lái'
          : 'Đã ẩn gương HUD (dùng trực tiếp 3 gương 3D trong buồng lái)',
        tone: 'info',
      });
    } else {
      const next = !anyOn;
      store.settings.mirrors = { ...m, left: next, center: next, right: next };
    }
    persistSettings();
    syncAllUi();
  };

  const handleShiftUp = (): void => {
    const res = physics.shiftUp(physics.state.clutch, physics.state.brake);
    if (res.ok) {
      sfx.playGearShift();
      mirrorRectsDirty = true;
    } else if (res.reason) {
      events.emit('gearRejected', { reason: res.reason });
    }
  };

  const handleShiftDown = (): void => {
    const res = physics.shiftDown(physics.state.clutch, physics.state.brake);
    if (res.ok) {
      sfx.playGearShift();
      mirrorRectsDirty = true;
    } else if (res.reason) {
      events.emit('gearRejected', { reason: res.reason });
    }
  };

  const handleSelectReverse = (): void => {
    const res =
      physics.state.transmission === 'AT'
        ? physics.setAutoSelector('R', physics.state.brake)
        : physics.setManualGear(-1, physics.state.clutch);
    if (res.ok) {
      sfx.playGearShift();
      mirrorRectsDirty = true;
    } else if (res.reason) {
      events.emit('gearRejected', { reason: res.reason });
    }
  };

  const handleAutoSelector = (gear: AutomaticGear): void => {
    const res = physics.setAutoSelector(gear, physics.state.brake);
    if (res.ok) {
      sfx.playGearShift();
      mirrorRectsDirty = true;
    } else if (res.reason) {
      events.emit('gearRejected', { reason: res.reason });
    }
  };

  const handleToggleHandbrake = (): void => {
    const on = physics.toggleHandbrake();
    sfx.playHandbrake(on);
    events.emit('notice', {
      text: on ? 'Đã kéo phanh tay' : 'Đã hạ phanh tay',
      tone: on ? 'warn' : 'ok',
    });
  };

  const handleToggleSeatbelt = (): void => {
    const on = physics.toggleSeatbelt();
    events.emit('notice', {
      text: on ? 'Đã thắt dây an toàn' : 'Đã tháo dây an toàn',
      tone: on ? 'ok' : 'warn',
    });
  };

  const handleToggleEngine = (): void => {
    const running = physics.toggleEngine();
    events.emit('notice', {
      text: running ? 'Đã khởi động động cơ' : 'Đã tắt máy',
      tone: running ? 'ok' : 'info',
    });
  };

  const handleToggleHud = (): void => {
    if (mobileCompact) {
      mobileAdvisorCollapsed = !mobileAdvisorCollapsed;
      hud.setCollapsed(mobileAdvisorCollapsed, true);
      return;
    }
    hudCollapsed = !hudCollapsed;
    store.settings.hudCollapsed = hudCollapsed;
    persistSettings();
    hud.setCollapsed(hudCollapsed, false);
  };

  const handleToggleMap = (): void => {
    mapModal.toggle(physics.state);
    syncAllUi();
  };

  const handleEscape = (): void => {
    if (resultModal.isOpen) {
      resultModal.close();
      return;
    }
    if (mapModal.isOpen) {
      mapModal.close();
      syncAllUi();
      return;
    }
    if (settingsModal.isOpen) {
      settingsModal.setOpen(false);
      return;
    }
    if (hud.isHelpOpen) {
      hud.toggleHelp(false);
      return;
    }
    if (cameraRig.isFlyingOverview) {
      cameraRig.clearFlyTarget();
      vehicleRig.setCockpitMode(cameraRig.currentMode === 1);
    }
  };

  // 6. Hộp thoại Cài đặt GĐ5 toàn diện
  const settingsModal = new SettingsModal(appRoot, {
    onChangeCourseLayout: (nextLayout) => {
      if (nextLayout === activeCourseLayout) return;
      store.settings.courseLayout = nextLayout;
      persistSettings();
      const nextUrl = new URL(window.location.href);
      if (nextLayout === 'qcvn') {
        nextUrl.searchParams.delete('layout');
      } else {
        nextUrl.searchParams.set('layout', nextLayout);
      }
      window.location.href = nextUrl.toString();
    },
    onChangeGraphicsQuality: applyQuality,
    onChangeWeather: applyWeather,
    onChangeMirrors: updateMirrors,
    onChangeHudMirrorsInCockpit: (show) => {
      store.settings.showHudMirrorsInCockpit = show;
      persistSettings();
      syncAllUi();
    },
    onChangeAudio: (patch) => {
      if (patch.audioEnabled !== undefined) {
        store.settings.audioEnabled = patch.audioEnabled;
        sfx.setEnabled(patch.audioEnabled);
        voice.setEnabled(patch.audioEnabled);
      }
      if (patch.voiceVolume !== undefined) store.settings.voiceVolume = patch.voiceVolume;
      if (patch.engineVolume !== undefined) store.settings.engineVolume = patch.engineVolume;
      if (patch.sfxVolume !== undefined) store.settings.sfxVolume = patch.sfxVolume;
      if (patch.voiceRate !== undefined) store.settings.voiceRate = patch.voiceRate;
      sfx.setVolumes(store.settings.engineVolume, store.settings.sfxVolume);
      voice.setVoiceParams(store.settings.voiceVolume, store.settings.voiceRate);
      persistSettings();
      syncAllUi();
    },
    onChangeControls: (patch) => {
      if (patch.steerSensitivity !== undefined) store.settings.steerSensitivity = patch.steerSensitivity;
      if (patch.autoCenterSteer !== undefined) store.settings.autoCenterSteer = patch.autoCenterSteer;
      if (patch.autoCreep !== undefined) store.settings.autoCreep = patch.autoCreep;
      if (patch.easyMode !== undefined) {
        store.settings.easyMode = patch.easyMode;
        if (patch.easyMode && physics.state.transmission !== 'AT') {
          physics.setTransmission('AT');
          store.settings.transmissionB = 'AT';
        }
      }
      if (patch.showTouchOnDesktop !== undefined) {
        store.settings.showTouchOnDesktop = patch.showTouchOnDesktop;
        touchVisible = coarsePointer || patch.showTouchOnDesktop;
      }
      input.updateSettings({
        easyMode: store.settings.easyMode,
        autoCenterSteer: store.settings.autoCenterSteer,
        autoCreep: store.settings.autoCreep,
        steerSensitivity: store.settings.steerSensitivity,
      });
      persistSettings();
      syncAllUi();
    },
    onChangePractice: (patch) => {
      store.settings.practice = { ...store.settings.practice, ...patch };
      examEngine.updatePracticeSettings(store.settings.practice);
      persistSettings();
      syncAllUi();
    },
    onTriggerPracticeHazard: () => {
      if (appMode === 'exam' || appMode === 'demo') return;
      const out = examEngine.triggerHazardNow('manual_practice', physics.state);
      handleEngineOutput(out);
    },
    onOpenCurrentResult: () => {
      resultModal.show(examEngine.getSummary(), store.history.length);
    },
  });

  // 7. Bảng kết quả sau thi / luyện tập
  const resultModal = new ResultModal(appRoot, layout, {
    onRetryExam: () => startExamRun(),
    onPracticeFaultStations: (stationIds) => {
      const targetId = stationIds[0] ?? activeStation.id;
      const st = layout.stations.find((s) => s.id === targetId) ?? layout.stations[0];
      spawnPracticeAtStation(st);
    },
    onFlyToFault: flyToFault,
    onBlinker: (dir) => {
      sfx.unlock();
      const next = physics.state.blinker === dir ? 0 : dir;
      physics.setBlinker(next);
      events.emit('notice', {
        text: next === -1 ? 'Bật xi-nhan TRÁI' : next === 1 ? 'Bật xi-nhan PHẢI' : 'Đã tắt xi-nhan',
        tone: 'info',
      });
    },
    onToggleHazard: () => {
      sfx.unlock();
      const on = physics.toggleHazard();
      events.emit('notice', {
        text: on ? 'Đã bật đèn cảnh báo nguy hiểm ▲' : 'Đã tắt đèn cảnh báo nguy hiểm ▲',
        tone: on ? 'warn' : 'ok',
      });
    },
    onToggleHandbrake: () => {
      sfx.unlock();
      handleToggleHandbrake();
    },
    onToggleSeatbelt: () => {
      sfx.unlock();
      handleToggleSeatbelt();
    },
    onToggleEngine: () => {
      sfx.unlock();
      handleToggleEngine();
    },
    onClose: () => {},
  });

  // 8. Chế độ xem sơ đồ toàn sân 11 bài
  const mapModal = new SchematicMapModal(appRoot, layout, {
    onFlyToStation: (st) => {
      syncAllUi();
      flyToStation(st);
    },
    onSpawnAtStation: (st) => {
      syncAllUi();
      if (appMode === 'demo') startDemoAtStation(st, false);
      else if (appMode === 'coach') startCoachAtStation(st);
      else spawnPracticeAtStation(st);
    },
    onClose: () => {
      syncAllUi();
    },
  });

  // 9. Bộ điều khiển hợp nhất (bàn phím + cảm ứng đa điểm + Chế độ Dễ)
  const input = new InputController(
    appRoot,
    {
      onShiftUp: handleShiftUp,
      onShiftDown: handleShiftDown,
      onSelectReverse: handleSelectReverse,
      onToggleHandbrake: handleToggleHandbrake,
      onToggleSeatbelt: handleToggleSeatbelt,
      onToggleEngine: handleToggleEngine,
      onBlinker: (dir) => physics.setBlinker(dir),
      onToggleHazard: () => physics.toggleHazard(),
      onCameraMode: selectCamera,
      onQuickLook: handleQuickLook,
      onToggleMirrors: handleToggleAllMirrors,
      onCycleAdvisorTab: () => hud.cycleAdvisorTab(),
      onHorn: () => sfx.playHorn(),
      onToggleHud: handleToggleHud,
      onToggleMap: handleToggleMap,
      onEscape: handleEscape,
      onResetFlat: resetCurrentMode,
    },
    {
      onShiftUp: handleShiftUp,
      onShiftDown: handleShiftDown,
      onAutoSelector: handleAutoSelector,
      onToggleHandbrake: handleToggleHandbrake,
      onToggleSeatbelt: handleToggleSeatbelt,
      onToggleEngine: handleToggleEngine,
      onBlinker: (dir) => physics.setBlinker(dir),
      onToggleHazard: () => physics.toggleHazard(),
    },
    {
      easyMode: store.settings.easyMode,
      autoCenterSteer: store.settings.autoCenterSteer,
      autoCreep: store.settings.autoCreep,
      steerSensitivity: store.settings.steerSensitivity,
    },
  );

  // 10. HUD ETS2 GĐ5 (Gương soi thật + GPS Route Advisor + 5 góc máy + 4 chế độ + thanh nhóm thông minh)
  hud = new Phase1Hud(appRoot, layout, {
    onExitToTheory: () => {
      window.location.href = '../';
    },
    onOpenMap: handleToggleMap,
    onOpenSettings: () => settingsModal.setOpen(true),
    onSelectStation: spawnAtStationById,
    onStartEmergencyDrill: () => startEmergencyStopDrill(false),
    onEmergencyQuickButton: handleEmergencyQuickButton,
    onResetStation: resetCurrentMode,
    onSelectMode: selectMode,
    onSelectTransmission: selectTransmission,
    onSelectCamera: selectCamera,
    onQuickLook: handleQuickLook,
    onCycleWeather: () => {
      const idx = WEATHER_ORDER.indexOf(store.settings.weather);
      const next = WEATHER_ORDER[(idx + 1) % WEATHER_ORDER.length];
      applyWeather(next);
    },
    onToggleMirrorSlot: (slot: MirrorSlotId) => {
      updateMirrors({ [slot]: !store.settings.mirrors[slot] });
    },
    onToggleAllMirrors: handleToggleAllMirrors,
    onToggleTrajectory: () => {
      if (appMode === 'exam') return;
      store.settings.showTrajectory = !store.settings.showTrajectory;
      persistSettings();
      syncAllUi();
    },
    onToggleAudio: () => {
      store.settings.audioEnabled = !store.settings.audioEnabled;
      sfx.setEnabled(store.settings.audioEnabled);
      voice.setEnabled(store.settings.audioEnabled);
      persistSettings();
      syncAllUi();
    },
    onToggleCollapse: handleToggleHud,
    onRequestLandscape: () => {
      void requestLandscapeFullscreen().then(() => {
        updateViewportOrientationClasses();
        syncAllUi();
      });
    },
    onFlyToFault: flyToFault,
    onDemoTogglePause: () => autopilot.togglePaused(),
    onDemoSetSpeed: (mult: DemoSpeedMultiplier) => autopilot.setSpeedMultiplier(mult),
    onDemoToggleLoop: () => autopilot.setLoopStation(!autopilot.isLooping),
    onDemoFullCourse: () => startDemoAtStation(layout.stations[0], true),
    onDemoTakeOver: takeOverFromDemo,
    onCoachSetHintLevel: (level: CoachHintLevel) => {
      coach.setHintLevel(level);
      store.settings.coachHintLevel = level;
      persistSettings();
      syncAllUi();
    },
    onCoachRetryStep: () => {
      autopilot.stop();
      const msg = coach.retryCurrentStep(physics);
      if (msg) voice.enqueue({ priority: 'thay_day', text: msg });
      cameraRig.snapToVehicle(physics.state, physics.spec, layout.ground);
    },
    onCoachToggleDemoStep: () => {
      if (coach.isDemoingStep) {
        coach.setDemoingStep(false);
        autopilot.stop();
        events.emit('notice', { text: 'Đã trả lại quyền lái cho bạn', tone: 'info' });
      } else {
        coach.setDemoingStep(true);
        autopilot.startStation(activeStation.id, 1);
        events.emit('notice', { text: 'Thầy đang chạy mẫu bài này — bấm lần nữa để tự lái', tone: 'ok' });
      }
    },
  });

  events.on('notice', ({ text, tone }) => hud.showNotice(text, tone ?? 'info'));
  events.on('stalled', ({ reason }) => hud.showNotice(`${reason} — nhấn F để nổ máy lại`, 'danger'));
  events.on('gearRejected', ({ reason }) => hud.showNotice(reason, 'warn'));

  // 10b. Tương tác bấm trực tiếp các nút 3D trong buồng lái khi ở Góc 1 (Đèn khẩn cấp ▲, Đề nổ, Phanh tay, Còi, Xi-nhan)
  const cockpitRaycaster = new THREE.Raycaster();
  const cockpitNdc = new THREE.Vector2();
  const canvasEl = sceneCtx.renderer.domElement;
  let cockpitDownX = 0;
  let cockpitDownY = 0;
  let cockpitLastHoverTs = 0;

  const pickCockpitHit = (clientX: number, clientY: number): { action: CockpitActionId; label: string } | null => {
    if (cameraRig.currentMode !== 1 || cameraRig.isFlyingOverview || mapModal.isOpen || resultModal.isOpen) {
      return null;
    }
    const rect = canvasEl.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    cockpitNdc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    cockpitRaycaster.setFromCamera(cockpitNdc, sceneCtx.camera);
    const hits = cockpitRaycaster.intersectObjects(vehicleRig.cockpitInteractables, false);
    if (hits.length === 0) return null;
    const data = hits[0].object.userData as { cockpitAction?: CockpitActionId; cockpitLabel?: string };
    if (!data.cockpitAction) return null;
    return { action: data.cockpitAction, label: data.cockpitLabel ?? '' };
  };

  canvasEl.addEventListener('pointerdown', (e) => {
    cockpitDownX = e.clientX;
    cockpitDownY = e.clientY;
  });

  canvasEl.addEventListener('pointermove', (e) => {
    if (cameraRig.currentMode !== 1) return;
    const now = performance.now();
    if (now - cockpitLastHoverTs < 45) return;
    cockpitLastHoverTs = now;
    const hit = pickCockpitHit(e.clientX, e.clientY);
    canvasEl.style.cursor = hit ? 'pointer' : '';
    hud.setCockpitTooltip(hit ? hit.label : null);
  });

  canvasEl.addEventListener('pointerup', (e) => {
    if (cameraRig.currentMode !== 1) return;
    if (Math.hypot(e.clientX - cockpitDownX, e.clientY - cockpitDownY) > 6) return;
    const hit = pickCockpitHit(e.clientX, e.clientY);
    if (!hit) return;
    sfx.unlock();
    switch (hit.action) {
      case 'hazard': {
        const on = physics.toggleHazard();
        events.emit('notice', {
          text: on ? 'Đã bật đèn cảnh báo nguy hiểm ▲' : 'Đã tắt đèn cảnh báo nguy hiểm ▲',
          tone: on ? 'warn' : 'ok',
        });
        break;
      }
      case 'engine':
        handleToggleEngine();
        break;
      case 'handbrake':
        handleToggleHandbrake();
        break;
      case 'horn':
        sfx.playHorn();
        break;
      case 'blinker': {
        const next = physics.state.blinker === 0 ? -1 : physics.state.blinker === -1 ? 1 : 0;
        physics.setBlinker(next);
        events.emit('notice', {
          text: next === -1 ? 'Bật xi-nhan TRÁI' : next === 1 ? 'Bật xi-nhan PHẢI' : 'Đã tắt xi-nhan',
          tone: 'info',
        });
        break;
      }
    }
  });

  const bootExamOut = examEngine.startExam(physics.state);
  syncAllUi();
  refreshMirrorLayout();
  handleEngineOutput(bootExamOut);

  if (theoryProfile.rawClass && !theoryProfile.supportedClass) {
    events.emit('notice', {
      text: `Hạng ${theoryProfile.rawClass} chưa có bài sa hình ô tô trong bản này — đang mở sân 11 bài Hạng B`,
      tone: 'info',
    });
  }

  // 11. Vòng lặp vật lý 120 Hz + Render 3D & Gương thời gian thực
  let elapsedSec = 0;
  let hudAccum = 0;
  let demoHalfToggle = false;
  let lastRecommendedSteerDeg = 0;
  let lastInReverse = false;

  const stepPhysicsAndExam = (dt: number): void => {
    const isAutoDriving = appMode === 'demo' || (appMode === 'coach' && coach.isDemoingStep);
    const tlState = trafficLights.getState();

    const ctrl = isAutoDriving ? autopilot.step(dt, physics, tlState) : input.sample(dt, physics);

    if (
      !isAutoDriving &&
      cameraRig.isFlyingOverview &&
      (ctrl.throttle > 0.08 || ctrl.brake > 0.08 || Math.abs(ctrl.steerAxis) > 0.15)
    ) {
      cameraRig.clearFlyTarget();
      vehicleRig.setCockpitMode(cameraRig.currentMode === 1);
    }

    const stepEv = physics.step(dt, ctrl, layout.ground);
    if (stepEv.stalledThisStep) {
      events.emit('stalled', { reason: stepEv.stallReason ?? 'Xe bị chết máy' });
    }

    const examOut = examEngine.step(dt, physics.state, tlState, {
      stalledThisStep: stepEv.stalledThisStep,
    });
    if (
      examOut.newFaults.length > 0 ||
      examOut.voiceCues.length > 0 ||
      examOut.sfxCues.length > 0 ||
      examOut.stopFeedback !== null ||
      examOut.finishedNow
    ) {
      handleEngineOutput(examOut);
    }

    if (appMode === 'demo' && autopilot.isFinished) {
      if (autopilot.isLooping) {
        startDemoAtStation(activeStation, autopilot.getSnapshot().fullCourse);
      }
    }

    if (appMode === 'coach') {
      if (coach.isDemoingStep && autopilot.isFinished) {
        coach.setDemoingStep(false);
        autopilot.stop();
      }
      const cRes = coach.update(dt, physics.state);
      if (cRes.nearLineWarning) {
        voice.enqueue({ priority: 'thay_day', text: cRes.nearLineWarning });
      } else if (cRes.voiceText) {
        voice.enqueue({ priority: 'thay_day', text: cRes.voiceText });
      }
      if (cRes.stationJustCompleted) {
        store.completedCoachStations = coach.getCompletedStations();
        persistSettings();
      }
    }
  };

  const loop = new FixedStepLoop(
    {
      onFixedStep: (dt) => {
        if (mapModal.isOpen || resultModal.isOpen) return;

        if (appMode === 'demo') {
          if (autopilot.isPaused) return;
          const mult = autopilot.currentSpeedMultiplier;
          if (mult === 0.5) {
            demoHalfToggle = !demoHalfToggle;
            if (!demoHalfToggle) return;
            trafficLights.step(dt);
            stepPhysicsAndExam(dt);
          } else if (mult === 2) {
            for (let k = 0; k < 2; k++) {
              trafficLights.step(dt);
              stepPhysicsAndExam(dt);
            }
          } else {
            trafficLights.step(dt);
            stepPhysicsAndExam(dt);
          }
          return;
        }

        trafficLights.step(dt);
        stepPhysicsAndExam(dt);
      },
      onRender: (_alpha, frameDt) => {
        elapsedSec += frameDt;
        const st = physics.state;
        const tlState = trafficLights.getState();
        const roofMode = examEngine.getRoofLampMode();
        const hz = examEngine.getHazardState();
        const inRev =
          (st.transmission === 'MT' && st.manualGear === -1) ||
          (st.transmission === 'AT' && st.autoSelector === 'R');
        if (inRev !== lastInReverse) {
          lastInReverse = inRev;
          mirrorRectsDirty = true;
        }

        vehicleRig.update(st, elapsedSec, roofMode, {
          stationLabel: `Bài ${activeStation.order} · ${activeStation.shortName}`,
          score: examEngine.getScore(),
          elapsedSec: examEngine.getElapsedSec(),
          statusText: lastCaptionText,
          lampState: hz.active || st.stalled ? 'fault' : examEngine.getScore() < 90 ? 'warn' : 'ok',
        });
        courseVisual.updateTrafficLights(tlState);

        const showGuideRibbon =
          appMode === 'demo' || (appMode === 'coach' && coach.getHintLevel() !== 'errors_only');
        const showTraj = appMode !== 'exam' && store.settings.showTrajectory;
        guideOverlay.setGuide(showGuideRibbon, activeStation.id, 1);
        guideOverlay.updateTrajectory(showTraj, st);

        sfx.update(st, elapsedSec, frameDt, hz.active);
        sceneCtx.updateSunTarget(st.x, st.y, st.z);
        cameraRig.update(frameDt, st, physics.spec, layout.ground);

        // 1. Vẽ khung hình 3D chính
        sceneCtx.renderer.render(sceneCtx.scene, sceneCtx.camera);

        // Đo draw calls khung hình chính + tự động điều chỉnh chất lượng nếu đang ở Auto
        const autoScaled = sceneCtx.recordFrame(frameDt);
        if (autoScaled !== null) {
          applyVisualWeatherAndQuality();
        }

        // 2. Cập nhật gương chiếu hậu thời gian thực (cho cả gương 3D trong buồng lái & gương HUD)
        if (!mapModal.isOpen && !resultModal.isOpen) {
          if (mirrorRectsDirty) {
            refreshMirrorLayout();
          }
          mirrorSystem.updateTargets(
            sceneCtx.renderer,
            sceneCtx.scene,
            vehicleRig.root,
            st,
            cameraRig.currentMode,
            store.settings.mirrors,
            store.settings.showHudMirrorsInCockpit,
          );
          const vpW = appRoot.clientWidth || window.innerWidth;
          const vpH = appRoot.clientHeight || window.innerHeight;
          mirrorSystem.renderHudOverlay(sceneCtx.renderer, vpW, vpH, cachedMirrorRects);
        }

        // 3. Cập nhật HUD, GPS minimap & bảng Cài đặt ở ~30 Hz
        hudAccum += frameDt;
        if (hudAccum >= 1 / 30) {
          hudAccum = 0;
          hud.update(st, elapsedSec);
          hud.updateTrafficLight(tlState);
          hud.updateExam({
            score: examEngine.getScore(),
            elapsedSec: examEngine.getElapsedSec(),
            maxTimeSec: examEngine.getMaxTotalTimeSec(),
            completedStations: examEngine.getCompletedStationCount(),
            totalStations: layout.stations.length,
            phase: examEngine.getPhase(),
            tasks: examEngine.getCurrentTasks(st),
            faults: examEngine.getFaults(),
            hazard: hz,
          });
          settingsModal.updatePerfStats(sceneCtx.getRenderStats());

          if (appMode === 'demo') {
            hud.updateDemoBar(autopilot.getSnapshot());
          } else if (appMode === 'coach') {
            lastRecommendedSteerDeg = coach.isDemoingStep
              ? autopilot.getSnapshot().recommendedSteerDeg
              : autopilot.computeAdvisorySteerDeg(st, activeStation.id, 1);
            hud.updateCoachCard(
              coach.getStatus(),
              coach.getCompletedStations().length,
              layout.stations.length,
              lastRecommendedSteerDeg,
              st.steeringWheelDeg,
            );
          }

          input.touch.syncVisual(st);
          if (mapModal.isOpen) {
            mapModal.updateVehicle(st);
          }

          const currentId = examEngine.getCurrentStationId();
          const inside = currentId
            ? layout.stations.find((s) => s.id === currentId) ?? null
            : findContainingStation(layout.stations, st.x, st.z);
          if (inside && inside.id !== activeStation.id) {
            activeStation = inside;
            hud.setCurrentStation(inside);
          }
        }
      },
    },
    { scheduleNext: sceneCtx.scheduleFrame },
  );

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      loop.resetClock();
    }
  });

  const initTl = trafficLights.getState();
  vehicleRig.update(physics.state, 0, examEngine.getRoofLampMode());
  courseVisual.updateTrafficLights(initTl);
  hud.update(physics.state, 0);
  hud.updateTrafficLight(initTl);
  input.touch.syncVisual(physics.state);
  loop.start();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap, { once: true });
} else {
  bootstrap();
}
