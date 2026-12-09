import type {
  CameraMode,
  CoachHintLevel,
  GraphicsQuality,
  LicenseClass,
  MirrorConfig,
  TransmissionType,
  WeatherPreset,
} from './types';
import type { CourseLayoutKind, StationId } from '../course/types';
import type { ExamSummary, PracticeSettings } from '../rules/examEngine';
import { DEFAULT_PRACTICE_SETTINGS } from '../rules/examEngine';

const THEORY_STORAGE_KEY = 'gplx3d_v2';
const SAHINH_STORAGE_KEY = 'sahinh_v1';
const MAX_HISTORY_RUNS = 30;

const SUPPORTED_CLASSES: readonly LicenseClass[] = ['B', 'C1', 'C', 'D1', 'D2', 'D'];

export interface TheoryProfile {
  rawClass: string | null;
  supportedClass: LicenseClass | null;
  reg: 'now' | 'y27';
}

export interface SavedExamRecord {
  id: string;
  timestamp: number;
  cls: LicenseClass;
  mode: 'exam' | 'practice';
  passed: boolean;
  score: number;
  elapsedSec: number;
  completedStations: number;
  totalStations: number;
  faultCount: number;
  disqualifyReason: string | null;
}

export interface SahinhSettings {
  courseLayout: CourseLayoutKind;
  transmissionB: TransmissionType;
  cameraMode: CameraMode;
  easyMode: boolean;
  showTouchOnDesktop: boolean;
  autoCenterSteer: boolean;
  autoCreep: boolean;
  steerSensitivity: number;
  hudCollapsed: boolean;
  audioEnabled: boolean;
  voiceVolume: number;
  engineVolume: number;
  sfxVolume: number;
  voiceRate: number;
  graphicsQuality: GraphicsQuality;
  weather: WeatherPreset;
  mirrors: MirrorConfig;
  showHudMirrorsInCockpit: boolean;
  coachHintLevel: CoachHintLevel;
  showTrajectory: boolean;
  practice: PracticeSettings;
}

export interface SahinhStoreData {
  version: 1;
  /** Đánh dấu đã chuyển mặc định sang bản đồ SVG mới để không kẹt ở bản đồ cũ trong localStorage cũ */
  layoutMigratedToSvg?: boolean;
  settings: SahinhSettings;
  history: SavedExamRecord[];
  completedCoachStations: StationId[];
}

export const DEFAULT_MIRROR_CONFIG: MirrorConfig = {
  left: true,
  center: true,
  right: true,
  rearWheel: true,
};

export const DEFAULT_SETTINGS: SahinhSettings = {
  courseLayout: 'svg',
  transmissionB: 'MT',
  cameraMode: 2,
  easyMode: false,
  showTouchOnDesktop: false,
  autoCenterSteer: true,
  autoCreep: false,
  steerSensitivity: 1.0,
  hudCollapsed: false,
  audioEnabled: true,
  voiceVolume: 0.9,
  engineVolume: 0.72,
  sfxVolume: 0.82,
  voiceRate: 1.04,
  graphicsQuality: 'auto',
  weather: 'sunny',
  mirrors: { ...DEFAULT_MIRROR_CONFIG },
  showHudMirrorsInCockpit: false,
  coachHintLevel: 'full',
  showTrajectory: true,
  practice: { ...DEFAULT_PRACTICE_SETTINGS },
};

/**
 * Chỉ đọc (read-only) khóa gplx3d_v2 của app lý thuyết để lấy sẵn hạng và quy định.
 * Không bao giờ ghi đè vào gplx3d_v2.
 */
export function readTheoryProfile(): TheoryProfile {
  try {
    const raw = localStorage.getItem(THEORY_STORAGE_KEY);
    if (!raw) {
      return { rawClass: null, supportedClass: 'B', reg: 'now' };
    }
    const parsed = JSON.parse(raw) as { set?: { cls?: string; reg?: string } };
    const rawClass = typeof parsed?.set?.cls === 'string' ? parsed.set.cls : null;
    const reg: 'now' | 'y27' = parsed?.set?.reg === 'y27' ? 'y27' : 'now';
    const supportedClass =
      rawClass && (SUPPORTED_CLASSES as readonly string[]).includes(rawClass)
        ? (rawClass as LicenseClass)
        : null;
    return { rawClass, supportedClass, reg };
  } catch {
    return { rawClass: null, supportedClass: 'B', reg: 'now' };
  }
}

export function loadSahinhStore(): SahinhStoreData {
  try {
    const raw = localStorage.getItem(SAHINH_STORAGE_KEY);
    if (!raw) {
      return {
        version: 1,
        layoutMigratedToSvg: true,
        settings: {
          ...DEFAULT_SETTINGS,
          mirrors: { ...DEFAULT_MIRROR_CONFIG },
          practice: { ...DEFAULT_PRACTICE_SETTINGS },
        },
        history: [],
        completedCoachStations: [],
      };
    }
    const parsed = JSON.parse(raw) as Partial<SahinhStoreData>;
    const rawCam = parsed.settings?.cameraMode;
    const validCam: CameraMode =
      rawCam === 1 || rawCam === 2 || rawCam === 3 || rawCam === 4 || rawCam === 5 ? rawCam : 2;
    // Nếu dữ liệu cũ chưa từng chuyển sang mặc định SVG thì tự nâng sang 'svg';
    // sau khi đã nâng cấp, lựa chọn 'qcvn' hay 'svg' của người dùng trong Cài đặt vẫn được giữ nguyên.
    const alreadyMigrated = parsed.layoutMigratedToSvg === true;
    const validLayout: CourseLayoutKind = !alreadyMigrated
      ? 'svg'
      : parsed.settings?.courseLayout === 'qcvn'
        ? 'qcvn'
        : 'svg';
    return {
      version: 1,
      layoutMigratedToSvg: true,
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings ?? {}),
        courseLayout: validLayout,
        cameraMode: validCam,
        mirrors: {
          ...DEFAULT_MIRROR_CONFIG,
          ...(parsed.settings?.mirrors ?? {}),
        },
        practice: {
          ...DEFAULT_PRACTICE_SETTINGS,
          ...(parsed.settings?.practice ?? {}),
        },
      },
      history: Array.isArray(parsed.history) ? parsed.history.slice(0, MAX_HISTORY_RUNS) : [],
      completedCoachStations: Array.isArray(parsed.completedCoachStations) ? parsed.completedCoachStations : [],
    };
  } catch {
    return {
      version: 1,
      layoutMigratedToSvg: true,
      settings: {
        ...DEFAULT_SETTINGS,
        mirrors: { ...DEFAULT_MIRROR_CONFIG },
        practice: { ...DEFAULT_PRACTICE_SETTINGS },
      },
      history: [],
      completedCoachStations: [],
    };
  }
}

export function saveSahinhStore(data: SahinhStoreData): void {
  try {
    localStorage.setItem(SAHINH_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Bỏ qua nếu trình duyệt chặn localStorage
  }
}

export function appendExamHistory(store: SahinhStoreData, summary: ExamSummary): void {
  const entry: SavedExamRecord = {
    id: summary.id,
    timestamp: summary.timestamp,
    cls: summary.cls,
    mode: summary.mode,
    passed: summary.passed,
    score: summary.score,
    elapsedSec: Math.round(summary.elapsedSec),
    completedStations: summary.completedStations,
    totalStations: summary.totalStations,
    faultCount: summary.faults.length,
    disqualifyReason: summary.disqualifyReason,
  };
  store.history = [entry, ...store.history].slice(0, MAX_HISTORY_RUNS);
  saveSahinhStore(store);
}
