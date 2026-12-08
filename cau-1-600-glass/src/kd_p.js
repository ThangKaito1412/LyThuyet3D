import { E } from './env_o.js';
import './env_p.js';
const T_ = (v, ch, mv, txt, o) => [v, ch, mv, txt, o || {}];
export const KD2 = {
  disPark: [T_('car', 'P', 'park', 'Xe của người khuyết tật được đỗ ở đây')], halfCurb: [T_('car', 'P', 'park', 'Đỗ xe: từ 1/2 thân xe trở lên trên hè phố', { curb: 1 })],
  police: [T_('car', 'W', 'straight', 'Gặp biển CSGT: giảm tốc độ đến mức an toàn khi qua trạm cảnh sát giao thông')],
  round: [T_('car', 'P', 'round', 'Bắt buộc chạy vòng theo đảo an toàn, theo hướng mũi tên', { round: 1 })],
  dirBoard: [T_('car', 'P', 'straight', 'Biển chỉ hướng: phía trước tách đường đi Nam Định (30 km) và Ninh Bình (34 km)')],
  boundary: [T_('car', 'P', 'straight', 'Qua biển: vào địa phận tỉnh Hà Nam (biển chỉ địa giới hành chính)')], place: [T_('car', 'P', 'straight', 'Biển địa danh Vịnh Hạ Long: không phải biển địa giới hành chính')],
  flyInter: [T_('car', 'P', 'straight', 'Cầu vượt liên thông: đường dưới và cầu vượt nối liên thông qua nhánh dẫn')],
  fSR: [T_('car', 'P', 'straight', 'Đi thẳng: ĐƯỢC'), T_('car', 'P', 'right', 'Rẽ phải: ĐƯỢC'), T_('car', 'B', 'left', 'Rẽ trái: KHÔNG được')],
  fSL: [T_('car', 'P', 'straight', 'Đi thẳng qua cầu vượt: ĐƯỢC'), T_('car', 'P', 'straight', 'Theo nhánh cầu vượt rẽ trái: ĐƯỢC', { rampUp: -1 }), T_('car', 'B', 'right', 'Rẽ phải: KHÔNG được')],
  fSR2: [T_('car', 'P', 'straight', 'Đi thẳng qua cầu vượt: ĐƯỢC'), T_('car', 'P', 'straight', 'Theo nhánh cầu vượt rẽ phải: ĐƯỢC', { rampUp: 1 }), T_('car', 'B', 'left', 'Rẽ trái: KHÔNG được')],
  fcL: [T_('car', 'P', 'straight', 'Tuyến đường cầu vượt cắt qua phía trên: xe dưới đường đi thẳng')], fcR: [T_('car', 'P', 'straight', 'Tuyến đường cầu vượt cắt qua phía trên: xe dưới đường đi thẳng')],
  escape300: [T_('truck', 'P', 'left', 'Xe mất phanh rẽ vào làn thoát xe khẩn cấp (cách 300 m)')],
  lnBus: [T_('bus', 'P', 'straight', 'Làn dành riêng cho ô tô khách: xe khách đi đúng làn', { z: -5.4 })], lnCar: [T_('car', 'P', 'straight', 'Làn dành riêng cho ô tô con: đi đúng làn', { z: -1.8 }), T_('car', 'P', 'straight', 'Vạch đứt: ĐƯỢC chuyển sang làn khác khi an toàn', { z: -1.8, lc: 1.8 })],
  lnTruck: [T_('truck', 'P', 'straight', 'Làn dành riêng cho ô tô tải: xe tải đi đúng làn', { z: 1.8 })], lnMoto: [T_('moto', 'P', 'straight', 'Làn dành riêng cho mô tô: mô tô đi đúng làn', { z: 5.4 })],
  carRdAll: [T_('truck', 'P', 'straight', 'Xe tải: ĐƯỢC đi vào đường dành cho ô tô'), T_('bus', 'P', 'straight', 'Xe khách: ĐƯỢC đi vào')], carOnly: [T_('truck', 'B', 'straight', 'Xe tải: KHÔNG được đi vào'), T_('bus', 'B', 'straight', 'Xe khách: KHÔNG được đi vào')],
  hwEndSign: [T_('car', 'P', 'straight', 'Kết thúc đường cao tốc: ra khỏi đường cao tốc, áp dụng quy định đường thường')],
  merge250: [T_('car', 'P', 'straight', 'Còn 250 m tới vị trí nhập làn: chú ý xe từ đường nhánh nhập vào')], mergeLane: [T_('car', 'P', 'straight', 'Vị trí nhập làn xe: chú ý xe từ đường nhánh nhập vào')],
  hwName: [T_('car', 'P', 'straight', 'Đường cao tốc CT.01 (TP.HCM – Trung Lương), tốc độ tối đa 100 km/h, tối thiểu 60 km/h')],
  restArea: [T_('car', 'P', 'right', 'Trạm dừng nghỉ cách 750 m: xăng dầu, ăn uống, thông tin, sửa chữa xe')], weigh: [T_('truck', 'P', 'straight', 'Xe tải vào trạm kiểm tra tải trọng (cách 750 m)')],
  obL: [T_('car', 'P', 'straight', 'Chướng ngại vật phía trước: đi theo hướng BÊN TRÁI để tránh', { z0: 1.5, shift: -4.2 })],
  obR: [T_('car', 'P', 'straight', 'Chướng ngại vật phía trước: đi theo hướng BÊN PHẢI để tránh', { z0: -1.5, shift: 4.2 })],
  obB: [T_('car', 'P', 'straight', 'Tránh sang BÊN TRÁI chướng ngại vật: ĐƯỢC', { z0: 0, shift: -4.4 }), T_('car', 'P', 'straight', 'Tránh sang BÊN PHẢI chướng ngại vật: ĐƯỢC', { z0: 0, shift: 4.4 })],
  chevR: [T_('car', 'W', 'straight', 'Sắp vào đường cong nguy hiểm vòng sang PHẢI: giảm tốc, ôm cua phải', { curveS: 1 })],
  chevL: [T_('car', 'W', 'straight', 'Sắp vào đường cong nguy hiểm vòng sang TRÁI: giảm tốc, ôm cua trái', { curveS: -1 })],
  arR: [T_('car', 'P', 'right', 'Rẽ phải: ĐƯỢC'), T_('car', 'B', 'straight', 'Đi thẳng: KHÔNG được')], arSL: [T_('car', 'P', 'straight', 'Đi thẳng: ĐƯỢC'), T_('car', 'P', 'left', 'Rẽ trái: ĐƯỢC'), T_('car', 'B', 'right', 'Rẽ phải: KHÔNG được')], arSR: [T_('car', 'P', 'straight', 'Đi thẳng: ĐƯỢC'), T_('car', 'P', 'right', 'Rẽ phải: ĐƯỢC'), T_('car', 'B', 'left', 'Rẽ trái: KHÔNG được')],
  dW: [T_('car', 'P', 'straight', 'Vạch trắng đứt: ĐƯỢC đè vạch, chuyển làn khi an toàn', { lc: -3.6 })], sW: [T_('car', 'B', 'straight', 'Vạch trắng liền: KHÔNG được đè vạch', { try: 1 })],
  dbY: [T_('car', 'B', 'straight', 'Vạch vàng liền đôi (tim đường): KHÔNG được đè vạch', { try: 1 })], sY: [T_('car', 'B', 'straight', 'Vạch vàng liền (tim đường): KHÔNG được đè vạch', { try: 1 })], dY: [T_('car', 'P', 'ot', 'Vạch vàng đứt (tim đường): ĐƯỢC đè vạch để vượt xe khi an toàn')],
  chev50: [T_('car', 'P', 'straight', 'Hai chữ V cách nhau 50 m: dùng để giữ khoảng cách giữa các xe', { lead: 1 })], diam: [T_('car', 'S', 'straight', 'Vạch hình thoi: sắp đến vạch đi bộ qua đường, giảm tốc, nhường người đi bộ', { ped: 1, long: 1 })],
  zig: [T_('bus', 'P', 'park', 'Vạch zích zắc vàng: chỗ dừng đỗ của xe buýt đón trả khách')],
};
const LB = (a) => ['board3', { b: a }];
export const EK2 = {
  disPark: ['disPark'], halfCurb: ['halfCurb'], police: ['policePost'], round: ['round'],
  dirBoard: LB([['NAM ĐỊNH 30 km', -4.5, '#1f6fd6', '#fff', 4, 1.3], ['NINH BÌNH 34 km', 4.5, '#1f6fd6', '#fff', 4, 1.3]]), boundary: LB([['ĐỊA PHẬN HÀ NAM', 0, '#1f6fd6', '#fff', 7, 1.8]]), place: ['board3', { b: [['VỊNH HẠ LONG', 0, '#1f6fd6', '#fff', 6, 1.8]], water: 1 }],
  flyInter: ['flyover', { inter: 1 }], fSR: ['cross'], fSL: ['flyover', { rampL: 1 }], fSR2: ['flyover', { rampR: 1 }], fcL: ['flyover'], fcR: ['flyover'], escape300: ['escape'],
  lnBus: ['lanes4'], lnCar: ['lanes4'], lnTruck: ['lanes4'], lnMoto: ['lanes4'], carRdAll: ['highway'], carOnly: ['highway'], hwEndSign: ['hwEnd'], merge250: ['merge'], mergeLane: ['merge'], hwName: ['hwName'], restArea: ['restArea'], weigh: ['weigh'],
  obL: ['obst', { kind: 'L' }], obB: ['obst', { kind: 'B' }], obR: ['obst', { kind: 'R' }], chevR: ['curveRY'], chevL: ['curveL'],
  arR: ['arrow', { t: 'R' }], arSL: ['arrow', { t: 'SL' }], arSR: ['arrow', { t: 'SR' }], dW: ['line', { style: 'dash', col: 'w' }], sW: ['line', { style: 'solid', col: 'w' }], dbY: ['line', { style: 'double', col: 'y' }], sY: ['line', { style: 'solid', col: 'y' }], dY: ['line', { style: 'dash', col: 'y' }],
  chev50: ['chev50'], diam: ['diam'], zig: ['zig'],
};
