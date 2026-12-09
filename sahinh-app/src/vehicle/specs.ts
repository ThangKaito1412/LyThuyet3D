import luatData from '../../../sahinh/du-lieu/luat-sahinh.json';
import type {
  DrivetrainParams,
  LicenseClass,
  TransmissionType,
  VehicleDimensions,
  VehicleSpec,
} from '../core/types';

/**
 * Thông số truyền động khởi điểm theo mục 7.2 của PROMPT_SaHinh.md.
 * Tập trung tại một file duy nhất để dễ tinh chỉnh cảm giác lái.
 */
const DRIVETRAIN_BY_CLASS: Record<LicenseClass, DrivetrainParams> = {
  B: {
    massKg: 1100,
    maxTorqueNm: 140,
    fuelType: 'petrol',
    idleRpm: 800,
    stallRpm: 500,
    warningRpm: luatData.quy_dinh_chung.rpm_toi_da,
    redlineRpm: 6000,
    wheelRadiusM: 0.30,
    finalDrive: 4.10,
    forwardGears: [3.55, 1.90, 1.31, 0.97, 0.80],
    reverseGear: 3.25,
    maxBrakeForceN: 8800,
    maxHandbrakeForceN: 5800,
    rollingResistance: 0.015,
    aeroDragCoeff: 0.38,
    atCreepSpeedMs: 1.72, // ~6.2 km/h (trong khoảng 5–7 km/h)
  },
  C1: {
    massKg: 4000,
    maxTorqueNm: 300,
    fuelType: 'diesel',
    idleRpm: 650,
    stallRpm: 420,
    warningRpm: luatData.quy_dinh_chung.rpm_toi_da,
    redlineRpm: 4500,
    wheelRadiusM: 0.38,
    finalDrive: 4.88,
    forwardGears: [4.98, 2.77, 1.66, 1.00, 0.78],
    reverseGear: 4.65,
    maxBrakeForceN: 26000,
    maxHandbrakeForceN: 18000,
    rollingResistance: 0.014,
    aeroDragCoeff: 1.65,
    atCreepSpeedMs: 1.6,
  },
  C: {
    massKg: 11000,
    maxTorqueNm: 1100,
    fuelType: 'diesel',
    idleRpm: 650,
    stallRpm: 420,
    warningRpm: luatData.quy_dinh_chung.rpm_toi_da,
    redlineRpm: 3800,
    wheelRadiusM: 0.50,
    finalDrive: 5.12,
    forwardGears: [6.20, 3.60, 2.15, 1.35, 1.00],
    reverseGear: 5.80,
    maxBrakeForceN: 68000,
    maxHandbrakeForceN: 45000,
    rollingResistance: 0.012,
    aeroDragCoeff: 2.8,
    atCreepSpeedMs: 1.5,
  },
  D1: {
    massKg: 2500,
    maxTorqueNm: 330,
    fuelType: 'diesel',
    idleRpm: 650,
    stallRpm: 420,
    warningRpm: luatData.quy_dinh_chung.rpm_toi_da,
    redlineRpm: 4500,
    wheelRadiusM: 0.34,
    finalDrive: 4.30,
    forwardGears: [4.35, 2.40, 1.50, 1.00, 0.80],
    reverseGear: 4.05,
    maxBrakeForceN: 18000,
    maxHandbrakeForceN: 12000,
    rollingResistance: 0.014,
    aeroDragCoeff: 1.4,
    atCreepSpeedMs: 1.65,
  },
  D2: {
    massKg: 4500,
    maxTorqueNm: 420,
    fuelType: 'diesel',
    idleRpm: 650,
    stallRpm: 420,
    warningRpm: luatData.quy_dinh_chung.rpm_toi_da,
    redlineRpm: 4200,
    wheelRadiusM: 0.39,
    finalDrive: 4.62,
    forwardGears: [5.10, 2.85, 1.72, 1.00, 0.78],
    reverseGear: 4.75,
    maxBrakeForceN: 32000,
    maxHandbrakeForceN: 20000,
    rollingResistance: 0.013,
    aeroDragCoeff: 2.1,
    atCreepSpeedMs: 1.55,
  },
  D: {
    massKg: 11000,
    maxTorqueNm: 1100,
    fuelType: 'diesel',
    idleRpm: 650,
    stallRpm: 420,
    warningRpm: luatData.quy_dinh_chung.rpm_toi_da,
    redlineRpm: 3800,
    wheelRadiusM: 0.50,
    finalDrive: 4.88,
    forwardGears: [6.05, 3.50, 2.08, 1.32, 1.00],
    reverseGear: 5.65,
    maxBrakeForceN: 70000,
    maxHandbrakeForceN: 46000,
    rollingResistance: 0.012,
    aeroDragCoeff: 2.9,
    atCreepSpeedMs: 1.5,
  },
};

function loadDimensionsFromJson(cls: LicenseClass): VehicleDimensions {
  const raw = luatData.xe[cls].de_xuat;
  return {
    length: raw.a,
    width: raw.b,
    wheelbase: raw.truc,
    turningRadiusOuter: raw.Rqv,
    frontOverhang: raw.nhoTruoc,
    rearOverhang: raw.nhoSau,
    frontTrack: raw.vetTruoc,
    rearTrack: raw.vetSau,
    rearTireWidth: raw.B1,
    height: raw.cao,
  };
}

const SPEC_CACHE = new Map<LicenseClass, VehicleSpec>();

/**
 * Trả về thông số đầy đủ của xe theo hạng, nạp kích thước trực tiếp từ luat-sahinh.json.
 * Tính chính xác R_sau_min và δ_max theo công thức mục 7.1.
 */
export function getVehicleSpec(cls: LicenseClass): VehicleSpec {
  const cached = SPEC_CACHE.get(cls);
  if (cached) return cached;

  const dimensions = loadDimensionsFromJson(cls);
  const drivetrain = DRIVETRAIN_BY_CLASS[cls];
  const hangInfo = luatData.hang[cls];
  const xeInfo = luatData.xe[cls];

  const L = dimensions.wheelbase;
  const t = dimensions.frontTrack;
  const Rqv = dimensions.turningRadiusOuter;

  // R_sau_min = sqrt(Rqv² - L²) - t/2
  const outerFrontOffset = Math.sqrt(Math.max(0.01, Rqv * Rqv - L * L));
  const rearMinRadius = Math.max(0.5, outerFrontOffset - t * 0.5);
  const maxSteerRad = Math.atan(L / rearMinRadius);

  const spec: VehicleSpec = {
    cls,
    label: xeInfo.loai,
    supportedTransmissions: hangInfo.hop_so as readonly TransmissionType[],
    dimensions,
    drivetrain,
    rearMinRadius,
    maxSteerRad,
    maxSteeringWheelDeg: 540,
    keySteerRateDegPerSec: 360,
  };

  SPEC_CACHE.set(cls, spec);
  return spec;
}

export function getClassSpeedLimitKmh(cls: LicenseClass): number {
  return luatData.hang[cls].toc_do_kmh;
}

export const RAW_LUAT = luatData;
