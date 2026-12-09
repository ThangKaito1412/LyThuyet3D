export type LicenseClass = 'B' | 'C1' | 'C' | 'D1' | 'D2' | 'D';
export type TransmissionType = 'AT' | 'MT';
export type AutomaticGear = 'P' | 'R' | 'N' | 'D';
export type ManualGear = -1 | 0 | 1 | 2 | 3 | 4 | 5;
export type CameraMode = 1 | 2 | 3 | 4 | 5;
export type BlinkerState = -1 | 0 | 1; // -1 = trái, 0 = tắt, 1 = phải
export type GraphicsQuality = 'low' | 'medium' | 'high' | 'auto';
export type ResolvedQuality = 'low' | 'medium' | 'high';
export type WeatherPreset = 'sunny' | 'overcast' | 'sunset' | 'night';
export type QuickLookDirection = 'center' | 'left' | 'right' | 'rear';

export interface MirrorConfig {
  left: boolean;
  center: boolean;
  right: boolean;
  rearWheel: boolean;
}

export interface Vec2 {
  x: number;
  z: number;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface WheelPose {
  id: 'FL' | 'FR' | 'RL' | 'RR';
  /** Tâm tiếp xúc bánh xe trên mặt đường (mét) */
  x: number;
  y: number;
  z: number;
  /** Hướng bánh xe trong hệ tọa độ thế giới (rad) */
  yaw: number;
  /** Góc lái cục bộ so với thân xe (rad, bánh sau = 0) */
  steerAngle: number;
  /** Bề rộng vệt tiếp xúc lốp (mét, gồm cả bánh đôi nếu có) */
  contactWidth: number;
  /** Chiều dài vệt tiếp xúc lốp (mét, chuẩn 0,18 m) */
  contactLength: number;
}

export interface ControlInput {
  /** Ga 0..1 */
  throttle: number;
  /** Phanh chân 0..1 */
  brake: number;
  /** Côn 0..1 (1 = đạp hết côn / ngắt truyền động, 0 = nhả hết côn) */
  clutch: number;
  /** Mục tiêu tốc độ đánh lái bằng phím (-1 phải .. +1 trái) */
  steerAxis: number;
  /** Nếu khác null, đặt trực tiếp góc vô lăng theo độ (-540..+540, dùng cho cảm ứng/vô lăng) */
  steerTargetDeg: number | null;
  /** Tự trả lái về 0 khi không giữ phím lái */
  autoCenterSteer: boolean;
  /** Cho phép xe tự bò khi nhả ga (mặc định tắt với người chơi để thả ga xe giảm tốc dần về 0) */
  autoCreep?: boolean;
}

export interface VehicleDimensions {
  /** Chiều dài toàn bộ a (m) */
  length: number;
  /** Chiều rộng toàn bộ b (m) */
  width: number;
  /** Chiều dài cơ sở L (m) */
  wheelbase: number;
  /** Bán kính quay vòng nhỏ nhất bánh trước ngoài Rqv (m) */
  turningRadiusOuter: number;
  /** Nhô trước (m) */
  frontOverhang: number;
  /** Nhô sau (m) */
  rearOverhang: number;
  /** Vết bánh trước (m) */
  frontTrack: number;
  /** Vết bánh sau (m) */
  rearTrack: number;
  /** Chiều rộng bánh sau bên phụ B1 (m) */
  rearTireWidth: number;
  /** Chiều cao xe (m) */
  height: number;
}

export interface DrivetrainParams {
  massKg: number;
  maxTorqueNm: number;
  fuelType: 'petrol' | 'diesel';
  idleRpm: number;
  stallRpm: number;
  warningRpm: number;
  redlineRpm: number;
  wheelRadiusM: number;
  finalDrive: number;
  forwardGears: readonly number[];
  reverseGear: number;
  /** Lực phanh chân tối đa (N) */
  maxBrakeForceN: number;
  /** Lực phanh tay tối đa (N) */
  maxHandbrakeForceN: number;
  /** Hệ số cản lăn */
  rollingResistance: number;
  /** Hệ số cản gió 0.5 * rho * Cd * A */
  aeroDragCoeff: number;
  /** Vận tốc bò xe AT ở D/R trên đường bằng (m/s, ~5–7 km/h) */
  atCreepSpeedMs: number;
}

export interface VehicleSpec {
  cls: LicenseClass;
  label: string;
  supportedTransmissions: readonly TransmissionType[];
  dimensions: VehicleDimensions;
  drivetrain: DrivetrainParams;
  /** Bán kính trục sau nhỏ nhất tính từ Rqv, L, t */
  rearMinRadius: number;
  /** Góc lái trung bình lớn nhất (rad) */
  maxSteerRad: number;
  /** Số độ quay tối đa của vô lăng mỗi bên (540° = 1,5 vòng) */
  maxSteeringWheelDeg: number;
  /** Tốc độ xoay vô lăng tối đa bằng phím (độ/giây) */
  keySteerRateDegPerSec: number;
}

export interface VehicleState {
  cls: LicenseClass;
  transmission: TransmissionType;
  /** Vị trí điểm gốc (tâm trục sau trên mặt đất) */
  x: number;
  y: number;
  z: number;
  /** Góc hướng ngang (rad, 0 hướng +Z, dương quay trái về +X) */
  yaw: number;
  /** Góc dốc dọc của mặt đường dưới thân xe (rad, dương = lên dốc) */
  pitch: number;
  /** Góc chúi/ngửa thân xe do tăng tốc/phanh (rad, chỉ hiển thị) */
  visualPitchOffset: number;
  /** Góc nghiêng thân xe khi cua (rad, chỉ hiển thị) */
  visualRoll: number;
  /** Độ rung nhẹ khi ở điểm bám côn MT (0..1, chỉ hiển thị) */
  clutchVibration: number;
  /** Vận tốc dọc theo hướng xe (m/s, âm = lùi) */
  speed: number;
  /** Gia tốc dọc tức thời (m/s²) */
  accel: number;
  /** Độ dốc mặt đường hiện tại (dạng thập phân, 0.10 = 10%) */
  slopeGrade: number;
  /** Góc vô lăng hiện tại (độ, -540..+540, dương = quay trái) */
  steeringWheelDeg: number;
  /** Góc lái tương đương mô hình 2 bánh (rad) */
  steerRad: number;
  /** Góc lái từng bánh trước theo Ackermann (rad) */
  steerFL: number;
  steerFR: number;
  /** Tổng góc lăn bánh xe (rad) */
  wheelSpinRad: number;
  /** Trạng thái động cơ */
  engineRunning: boolean;
  /** Cờ vừa chết máy trong bước gần nhất */
  stalled: boolean;
  /** Số lần chết máy */
  stallCount: number;
  /** Vòng tua động cơ (vòng/phút) */
  rpm: number;
  /** Số hiện tại đối với MT (-1..5) */
  manualGear: ManualGear;
  /** Cần số đối với AT */
  autoSelector: AutomaticGear;
  /** Cấp số nội bộ đang chạy của hộp số AT (1..5 hoặc -1/0) */
  autoActiveGear: number;
  /** Phanh tay */
  handbrake: boolean;
  /** Dây an toàn */
  seatbelt: boolean;
  /** Xi-nhan (-1 trái, 0 tắt, 1 phải) */
  blinker: BlinkerState;
  /** Đèn cảnh báo nguy hiểm */
  hazard: boolean;
  /** Đang đạp phanh (để bật đèn phanh) */
  braking: boolean;
  /** Giá trị bàn đạp hiện tại (để HUD hiển thị) */
  throttle: number;
  brake: number;
  clutch: number;
  /** Đang tụt dốc ngược chiều mong muốn */
  rollingBack: boolean;
  /** 4 bánh xe trong hệ tọa độ thế giới */
  wheels: [WheelPose, WheelPose, WheelPose, WheelPose];
}

export type AppMode = 'demo' | 'coach' | 'practice' | 'exam';
export type CoachHintLevel = 'full' | 'medium' | 'errors_only';

export interface Bounds2D {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface CurbObstaclePolygon {
  /** Đa giác kín của đảo cỏ / bờ lề không được phép chạy xuyên qua */
  points: readonly Vec2[];
  /** Bề rộng mép lề mở rộng ra phía lòng đường (m), mặc định ~0,15 m */
  margin: number;
}

export interface GroundSampler {
  heightAt(x: number, z: number): number;
  /** Giới hạn hàng rào bao quanh sân để xe không bao giờ vượt ra khỏi map */
  fenceBounds?: Bounds2D;
  /** Danh sách đảo cỏ / bó vỉa cứng chặn xe không cho chạy xuyên lên lề */
  curbPolygons?: readonly CurbObstaclePolygon[];
}

