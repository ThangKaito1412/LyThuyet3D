import * as K from './kit.js';
import { kit, env } from './sc_a.js';
import { night, beam } from './sc_x.js';
import { slopeScene } from './sc_l.js';
import {
  dashCluster, sceneFourStroke, sceneScissorJack, sceneGlassHammer, sceneExtinguisher,
  sceneSmartStart, sceneSeatbelt, sceneAirbag, sceneDipstick, sceneDiesel, sceneLubrication,
  sceneDrivetrain, sceneClutch, sceneGearbox, sceneSteering, sceneBrakeSystem,
  sceneElectrical, sceneInspectionBay
} from './mech3d.js';

const { THREE, PI, lerp, clamp, seg, ss, M, box, cyl, car, truck, moto, bike, person, follow, asphalt, mark, dashX, glow, cone, bas, blink, walk } = K;
export const S = {};
const R = (o, a, b, x0, x1, z, t) => follow(o, [[a, x0, z], [b, x1, z]], t, 0, false);

/* 251: Vượt xe kéo rơ-moóc dài - tránh vùng điểm mù đỏ quanh đầu kéo */
S[251] = g => {
  env(g, { z0: -10.8, z1: 10.8, theme: 1 });
  dashX(g, 3.6, -60, 60, 0xffffff, 5, 2.6); dashX(g, -3.6, -60, 60, 0xf2d03a, 5, 2.6);
  const semi = truck('semi', 0x2f6fb0); g.add(semi);
  const blind = glow(g, 9.5, 2.6, 0, 5.2, 0xef4444, 0.06);
  const c = car(0x2563eb); g.add(c); const k = kit(g);
  k.T('Vượt xe kéo rơ-moóc: giữ khoảng cách tránh điểm mù, báo xi-nhan + đèn, vượt dứt khoát và đủ khoảng trống an toàn mới vào lại làn ✔ → đáp án 4', 0, 7.6, 0, 'ok', 15, 0.3, 12);
  return {
    cam: [-8, 13, 24, 0, 1, 3], zf: 0.78, dur: 12,
    update(t) {
      R(semi, 0, 12, -8, 8, 7.2, t);
      blind.position.set(semi.position.x - 1.5, 0.06, 4.2);
      follow(c, [[0, -22, 7.2], [3, -13, 1.8], [8, 10, 1.8], [10.5, 16, 7.2], [12, 22, 7.2]], t, 0, false);
      blink(c.userData.bl, t, t < 5); blink(c.userData.br, t, t > 7.5 && t < 10.5);
      k.upd(t);
    }
  };
};

/* 252: Xe số tự động xuống dốc dài */
S[252] = slopeScene({ up: false, vehFn: () => car(0x2563eb), explain: 'Xe SỐ TỰ ĐỘNG xuống dốc dài: nhả ga, về SỐ THẤP (L/1/2), kết hợp phanh chân; tuyệt đối KHÔNG về N hay kéo phanh tay ✔ → đáp án 1' });

/* 253: Từ đường nhánh ra đường chính nhường mọi xe trên đường chính */
S[253] = g => {
  env(g, { theme: 4 }); dashX(g, 0, -60, 60, 0xf2d03a, 5, 2.6);
  asphalt(g, 0, 18, 7.6, 22);
  box(g, 7.6, 0.22, 3.2, 0x3a3e45, 0, 0.09, 8.2);
  mark(g, 1.9, 8.2, 3.6, 0.45, 0xffffff, 0.045);
  K.sign(g, 4.5, 9.2, 'warn', '▽', PI, 3.2);
  const sub = car(0x2563eb), m1 = truck('box', 0xd97706), m2 = moto({ rider: 0x16a34a }); g.add(sub, m1, m2);
  const k = kit(g);
  k.T('Từ đường nhánh ra đường chính: giảm tốc, quan sát và NHƯỜNG ĐƯỜNG cho mọi xe đi trên đường chính từ bất kỳ hướng nào tới ✔ → đáp án 1', 0, 7.6, 0, 'ok', 15, 0.3, 12);
  return {
    cam: [-6, 14, 25, 0, 0.5, 4], zf: 0.78, dur: 12,
    update(t) {
      R(m1, 0, 7, -22, 36, 3.6, t); R(m2, 1, 8, 22, -22, -3.6, t);
      follow(sub, [[0, 1.9, 20], [3, 1.9, 10.8], [7.8, 1.9, 10.8], [10, 5, 3.6], [12, 18, 3.6]], t, 0, true);
      sub.userData.brake.forEach(b => { b.visible = t > 2.2 && t < 7.8; });
      k.upd(t);
    }
  };
};

/* 254: Muốn dùng điện thoại phải giảm tốc dừng xe nơi cho phép */
S[254] = g => {
  env(g, { theme: 0 }); dashX(g, 0, -60, 60, 0xffffff, 5, 2.6);
  asphalt(g, 4, 9.0, 12, 3.4); K.board(g, 'P', 9.5, 3.2, 9.8, 1.1, 1.1, '#1d4ed8', '#fff');
  const c = car(0x2563eb); g.add(c); const k = kit(g);
  k.T('Có điện thoại/tin nhắn khi đang lái: giảm tốc, DỪNG XE hẳn ở nơi cho phép rồi mới sử dụng điện thoại ✔ → đáp án 2', 0, 7.4, 0, 'ok', 15, 0.3, 11);
  return {
    cam: [-5, 10, 21, 2, 1, 5], zf: 0.76, dur: 11,
    update(t) {
      follow(c, [[0, -14, 3.6], [4, 0, 6.5], [6.5, 4, 8.8], [11, 4, 8.8]], t, 0, true);
      blink(c.userData.br, t, t < 6.5);
      k.upd(t);
    }
  };
};

/* 255: Mô tô tay ga chỉ bóp phanh trước gây trượt ngã nguy hiểm */
S[255] = g => {
  env(g, { theme: 5 }); dashX(g, 0, -60, 60, 0xffffff, 5, 2.6);
  const bad = moto({ col: 0xdc2626, rider: 0xd97706 }), ok = moto({ col: 0x2563eb, rider: 0x16a34a }); g.add(bad, ok);
  const k = kit(g);
  k.T('Xe tay ga: CHỈ bóp phanh trước gấp dễ khóa bánh dẫn hướng gây trượt ngã nguy hiểm ✘ → đáp án 3', 0, 7.4, 0, 'ok', 15, 0.3, 11);
  return {
    cam: [-5, 9.5, 20, 0, 1, 1], zf: 0.76, dur: 11,
    update(t) {
      follow(bad, [[0, -14, 3.6], [4, -1, 3.6], [6, 2, 4.4], [11, 2, 4.4]], t, 0, true);
      if (t > 4.2) { bad.rotation.z = 0.85 * ss(seg(t, 4.2, 5.2)); } else bad.rotation.z = 0;
      follow(ok, [[0, -14, -3.6], [5.5, 2, -3.6], [11, 2, -3.6]], t, 0, true);
      k.upd(t);
    }
  };
};

/* 256: Hành khách trên xe mở cửa xuống an toàn */
S[256] = g => {
  env(g, { theme: 0 }); dashX(g, 0, -60, 60, 0xffffff, 5, 2.6);
  const c = car(0x2563eb); c.position.set(0, 0, 6.0); c.rotation.y = PI / 2; g.add(c);
  const bk = bike(), ps = person(0x16a34a); g.add(bk, ps);
  const door = box(g, 1.1, 0.88, 0.08, 0x2563eb, -0.5, 0.85, 6.95);
  const k = kit(g);
  k.T('Hành khách mở cửa xuống xe: quan sát trước, sau & bên mở cửa; thấy không có xe tới gần mới mở cửa ✔ → đáp án 1', 0, 7.4, 0, 'ok', 15, 0.3, 11);
  return {
    cam: [-5, 9.5, 21, 0, 1, 5], zf: 0.76, dur: 11,
    update(t) {
      R(bk, 0.5, 5.5, -12, 10, 3.4, t);
      const op = ss(seg(t, 6.0, 7.8));
      door.rotation.y = op * 0.8; door.position.set(-0.5 + op * 0.3, 0.85, 6.95 + op * 0.4);
      ps.visible = t > 7.8; ps.position.set(-0.8, 0, 8.0);
      k.upd(t);
    }
  };
};

/* 257–261: Kỹ thuật điều khiển mô tô (quay đầu, tay ga, gương chiếu hậu, đường xấu hẹp) */
S[257] = g => {
  env(g, { theme: 4 }); dashX(g, 0, -60, 60, 0xf2d03a, 5, 2.6);
  K.sign(g, -4, 8.4, 'info', '↶', -PI / 2, 3.2);
  const m = moto({ rider: 0x2563eb }); g.add(m); const k = kit(g);
  k.T('Mô tô quay đầu: bật xi-nhan, giảm tốc tại nơi cho phép, quan sát toàn diện & nhường xe bên phải ✔ → đáp án 4', 0, 7.4, 0, 'ok', 15, 0.3, 10);
  return { cam: [-4, 12, 20, 0, 0.8, 0], zf: 0.78, dur: 10, update(t) { follow(m, [[0, -12, 3.6], [3, -1, 3.2], [5, 1.5, 0], [7, -1, -3.2], [10, -12, -3.6]], t, 0, true); blink(m.userData.bl, t, t < 7); k.upd(t); } };
};

/* 258 & 260: Mô hình cận cảnh cụm tay ga + đồng hồ tốc độ + xe mô tô trên đường */
function motoThrottleScene(mode, explain) {
  return g => {
    env(g, { theme: 4 }); dashX(g, 0, -60, 60, 0xffffff, 5, 2.6);
    const k = kit(g);
    const hb = new THREE.Group(); hb.position.set(0, 2.25, 8.2); g.add(hb);
    /* Ghi-đông thép + đồng hồ công-tơ-mét trung tâm + cụm công tắc hai bên */
    cyl(hb, 0.08, 0.08, 3.5, 0x475569, 0, 0, 0, 0, PI / 2, M(0x94a3b8, 0.25, 0.85));
    cyl(hb, 0.42, 0.44, 0.16, 0x1e293b, 0, 0.38, -0.15, PI / 2.4, 0);
    cyl(hb, 0.36, 0.36, 0.18, 0xf8fafc, 0, 0.39, -0.14, PI / 2.4, 0);
    const needle = new THREE.Group(); needle.position.set(0, 0.41, -0.06); needle.rotation.x = -0.22; hb.add(needle);
    box(needle, 0.035, 0.28, 0.02, 0xef4444, 0, 0.11, 0, bas(0xef4444));
    /* Tay nắm trái cố định + cụm công tắc */
    cyl(hb, 0.14, 0.14, 0.95, 0x1f2937, -1.32, 0, 0, 0, PI / 2);
    K.rbox(hb, 0.36, 0.42, 0.4, 0x334155, -0.72, 0.04, 0, 0.07);
    K.rbox(hb, 0.38, 0.46, 0.42, 0x1e293b, 0.72, 0.04, 0, 0.07);
    /* Ống tay ga bên phải vặn xoay mượt + vòng mũi tên chỉ chiều vặn + tay phanh trước */
    const grip = new THREE.Group(); grip.position.set(1.36, 0, 0); hb.add(grip);
    cyl(grip, 0.155, 0.155, 1.02, 0x111827, 0, 0, 0, 0, PI / 2);
    for (let x = -0.38; x <= 0.38; x += 0.19) box(grip, 0.055, 0.34, 0.055, 0xfacc15, x, 0, 0);
    const brakeLv = box(hb, 0.88, 0.055, 0.07, 0xcbd5e1, 1.32, 0, -0.34); brakeLv.rotation.y = -0.18;

    /* Xe mô tô minh họa chạy tiến về phía trước trên mặt đường theo mức ga */
    const m = moto({ rider: 0x2563eb }); g.add(m);
    if (mode === 'safe') {
      k.T('Tăng ga TỪ TỪ êm ái', 1.35, 3.25, 8.2, 'info', 6, 0.2, 3.4);
      k.T('Giảm ga THẬT NHANH khi cần giảm tốc!', 1.35, 3.25, 8.2, 'warn', 6, 3.5, 5.0);
    } else {
      k.T('Vặn tay ga: điều tiết công suất & tốc độ giúp xe tiến về phía trước', 0, 3.4, 8.2, 'info', 7, 0.2, 9.8);
    }
    k.T(explain, 0, 7.4, 0, 'ok', 15, 0.3, 10);
    return {
      cam: [0.3, 4.3, 12.6, 0.2, 1.9, 3.5], zf: 0.86, dur: 10,
      update(t) {
        const u = (t % 5) / 5;
        const twist = mode === 'safe'
          ? (u < 0.7 ? ss(u / 0.7) : (1 - ss(clamp((u - 0.7) / 0.11, 0, 1))))
          : (0.25 + 0.75 * (0.5 - 0.5 * Math.cos(u * PI * 2)));
        grip.rotation.x = -twist * 0.9;
        needle.rotation.z = 1.1 - twist * 2.2;
        m.position.set(-9 + u * 18, 0, 3.6);
        m.rotation.y = PI / 2;
        k.upd(t);
      }
    };
  };
}
S[258] = motoThrottleScene('power', 'Tay ga mô tô: điều khiển xe chạy về phía trước & điều tiết công suất động cơ/tốc độ (không dùng để lùi) ✔ → đáp án 4');
S[260] = motoThrottleScene('safe', 'Sử dụng tay ga mô tô an toàn: TĂNG ga từ từ êm ái, GIẢM ga thật nhanh khi gặp tình huống cần giảm tốc ✔ → đáp án 3');

/* 259: Gương chiếu hậu mô tô quan sát phía sau cả bên trái và bên phải */
S[259] = g => {
  env(g, { theme: 4 }); dashX(g, 0, -60, 60, 0xffffff, 5, 2.6);
  const m = moto({ rider: 0x2563eb }), cLeft = car(0xd97706), mRight = moto({ col: 0x16a34a, rider: 0xdc2626 });
  g.add(m, cLeft, mRight);
  /* 2 gương chiếu hậu trái & phải + 2 vùng quan sát phía sau hai bên rõ nét */
  [-0.46, 0.46].forEach(x => {
    cyl(m, 0.022, 0.022, 0.38, 0x334155, x, 1.32, 0.58, 0, x > 0 ? -0.38 : 0.38);
    cyl(m, 0.14, 0.14, 0.04, 0x93c5fd, x * 1.28, 1.48, 0.58, PI / 2, 0, bas(0xbae6fd));
    const fov = new THREE.Mesh(
      new THREE.ConeGeometry(2.1, 8.2, 18, 1, true),
      bas(0x38bdf8, { transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false })
    );
    fov.rotation.x = PI / 2; fov.position.set(x * 2.5, 1.1, -3.7); m.add(fov);
  });
  const k = kit(g);
  k.T('Quan sát phía sau BÊN TRÁI & BÊN PHẢI qua 2 gương', 0, 4.2, 3.2, 'info', 7, 0.3, 10.8);
  k.T('Gương chiếu hậu mô tô: dùng để quan sát an toàn phía SAU cả bên trái và bên phải trước khi chuyển hướng ✔ → đáp án 3', 0, 7.4, 0, 'ok', 15, 0.3, 11);
  return {
    cam: [-9.5, 6.2, 12.8, 0, 1.3, 3.2], zf: 0.82, dur: 11,
    update(t) {
      R(m, 0, 11, -5, 9, 3.4, t);
      R(cLeft, 0, 11, -13, 2, 1.1, t);
      R(mRight, 0, 11, -11, 4, 5.6, t);
      blink(m.userData.bl, t, t > 6.5);
      k.upd(t);
    }
  };
};

/* 261: Mô tô đi đường xấu, nhỏ, hẹp */
S[261] = g => {
  K.ground(g); const k = kit(g);
  /* Đường đất làng nhỏ hẹp gồ ghề */
  asphalt(g, 0, 0, 60, 4.2); mark(g, 0, 0, 60, 3.8, 0x7c5e42, 0.03);
  [-12, -4, 5, 14].forEach((x, i) => K.tree(g, x, i % 2 ? 4.8 : -4.8, 0.95));
  const m = moto({ rider: 0x2563eb }); g.add(m);
  k.T('Mô tô đi đường xấu hẹp: đi tốc độ thấp nhìn xa 5–10m, không phanh gấp bánh trước, giữ trọng tâm trùng xe ✔ → đáp án 4', 0, 7.4, 0, 'ok', 15, 0.3, 10);
  return { cam: [-4, 7.5, 15, 0, 1, 0], zf: 0.78, dur: 10, update(t) { R(m, 0, 10, -12, 12, 0, t); k.upd(t); } };
};

/* 262–263: Ô tô điện xuống dốc dài & qua vùng ngập nước */
S[262] = slopeScene({ up: false, vehFn: () => car(0x16a34a), explain: 'Ô tô ĐIỆN xuống dốc dài: kiểm tra pin/an toàn, nhả ga để phanh tái sinh hoạt động & rà phanh chân sẵn sàng ✔ → đáp án 4' });
S[263] = g => {
  env(g, { theme: 5 }); dashX(g, 0, -60, 60, 0xffffff, 5, 2.6);
  const w = new THREE.Mesh(new THREE.PlaneGeometry(14, 14.2), bas(0x38bdf8, { transparent: true, opacity: 0.6 }));
  w.rotation.x = -PI / 2; w.position.set(0, 0.06, 0); g.add(w);
  const c = car(0x16a34a); g.add(c); const k = kit(g);
  k.T('Ô tô ĐIỆN qua chỗ ngập: nắm khả năng lội nước của xe, đi chậm đều ga không tạo sóng & giữ khoảng cách ✔ → đáp án 4', 0, 7.4, 0, 'ok', 15, 0.3, 11);
  return { cam: [-6, 9.5, 20, 0, 1, 3.6], zf: 0.74, dur: 11, update(t) { R(c, 0, 11, -13, 13, 3.6, t); k.upd(t); } };
};

/* ==================== CƯƠNG 4: CẤU TẠO & SỬA CHỮA (264–300) ==================== */
S[264] = sceneDipstick('Kiểm tra dầu bôi trơn: rút que thăm lau sạch → cắm kịch vào các-te rồi rút ra xem, vệt dầu nằm giữa MIN và MAX ✔ → đáp án 3');
S[265] = sceneInspectionBay('safetyAll', 'Điều kiện an toàn ô tô: kính an toàn tầm nhìn tốt, đủ phanh/lái/lốp, đủ hệ thống đèn, giảm thanh & giảm khói ✔ → đáp án 3');
S[266] = sceneInspectionBay('exhaust', 'Xe mô tô và xe ô tô tham gia giao thông BẮT BUỘC phải có đủ bộ phận giảm thanh ✔ → đáp án 2');
S[267] = sceneInspectionBay('lights', 'Đèn bắt buộc trên ô tô: đèn chiếu sáng gần/xa, đèn soi biển số, đèn báo hãm & đèn tín hiệu (không cần dàn pha nóc) ✔ → đáp án 4');
S[268] = sceneInspectionBay('windshield', 'Kính chắn gió ô tô: phải là loại kính AN TOÀN nhiều lớp, không rạn nứt, hình ảnh trong rõ không méo mó ✔ → đáp án 1');
S[269] = sceneInspectionBay('wheel', 'Bánh xe & lốp ô tô: kết cấu chắc chắn lắp đúng quy cách; lốp đủ số lượng, đủ áp suất, đúng cỡ, không phồng nứt ✔ → đáp án 3');
S[270] = sceneSteering('Yêu cầu hệ thống lái: chuyển hướng chính xác, nhẹ nhàng, an toàn ở mọi tốc độ & không va quệt bộ phận khác ✔ → đáp án 3');
S[271] = sceneInspectionBay('lift', 'Bảo dưỡng thường xuyên: duy trì tính năng tốt, giảm hao mòn chi tiết, phát hiện sớm hư hỏng & giữ ngoại hình xe ✔ → đáp án 3');
S[272] = sceneDiesel('Động cơ DIESEL không nổ: do hết nhiên liệu, tắc lõi lọc dầu/lọc gió hoặc nhiên liệu lẫn không khí, tạp chất (diesel không dùng bu-gi) ✔ → đáp án 1');
S[273] = sceneInspectionBay('exhaust', 'Ống xả ô tô: không gây cháy hay ảnh hưởng người ngồi; miệng xả KHÔNG hướng về phía trước và KHÔNG hướng sang bên phải ✔ → đáp án 3');
S[274] = sceneSeatbelt('Dây đai an toàn đạt chuẩn: đủ số lượng, không rách, khóa cài nhẹ không tự mở, cơ cấu hãm giữ chặt người khi giật dây ✔ → đáp án 1');
S[275] = sceneFourStroke();
S[276] = sceneLubrication('Công dụng hệ thống bôi trơn: đưa dầu ĐỦ và SẠCH tới bề mặt ma sát để giảm mài mòn, làm mát, làm sạch, làm kín & chống gỉ ✔ → đáp án 1');
S[277] = sceneInspectionBay('truckLife', 'Niên hạn sử dụng ô tô TẢI chở hàng: không quá 25 năm tính từ năm sản xuất ✔ → đáp án 3');
S[278] = sceneInspectionBay('busLife', 'Niên hạn sử dụng ô tô chở người trên 8 chỗ: không quá 20 năm tính từ năm sản xuất ✔ → đáp án 2');
S[279] = sceneDrivetrain('Công dụng động cơ ô tô: biến NHIỆT NĂNG thành CƠ NĂNG làm trục khuỷu quay, truyền tới bánh xe chủ động ✔ → đáp án 1');
S[280] = sceneDrivetrain('Hệ thống TRUYỀN LỰC ô tô: dùng để truyền mô-men quay từ động cơ tới các bánh xe chủ động ✔ → đáp án 1');
S[281] = sceneClutch('Công dụng LY HỢP (côn): dùng để TRUYỀN hoặc NGẮT truyền động từ động cơ đến hộp số ✔ → đáp án 2');
S[282] = sceneGearbox('Công dụng HỘP SỐ ô tô: truyền & thay đổi mô-men, cắt truyền động tạm thời và đảm bảo cho xe CHUYỂN ĐỘNG LÙI ✔ → đáp án 3');
S[283] = sceneSteering('Công dụng HỆ THỐNG LÁI: dùng để thay đổi hướng chuyển động hoặc giữ cho xe chạy ổn định theo hướng xác định ✔ → đáp án 3');
S[284] = sceneBrakeSystem('Công dụng HỆ THỐNG PHANH: giảm tốc độ, dừng chuyển động của xe và giữ cho xe đứng yên trên dốc ✔ → đáp án 1');

/* 285: Đèn phanh xe mô tô (cảnh báo giảm tốc + định vị ban đêm) */
S[285] = g => {
  env(g, { theme: 4 }); dashX(g, 0, -60, 60, 0xffffff, 5, 2.6); night(g);
  const k = kit(g), a = moto({ col: 0x2563eb, rider: 0xd0432a }), b = moto({ col: 0x16a34a, rider: 0xf59e0b }); g.add(a, b);
  beam(a, 6, 1.6, 0xfff3b0, 0.35, 0.6); beam(b, 6, 1.6, 0xfff3b0, 0.35, 0.6);
  /* Đèn hậu định vị đỏ luôn sáng ban đêm + vầng sáng đèn phanh rực lên khi bóp phanh */
  const tailPos = K.sph(a, 0.1, 0xef4444, 0, 0.78, -0.95, bas(0xef4444));
  const brakeHalo = K.sph(a, 0.28, 0xff2222, 0, 0.78, -0.98, bas(0xff2222, { transparent: true, opacity: 0.58 }));
  k.T('Đèn hậu/đèn phanh sáng đỏ định vị ban đêm & báo hiệu xe đang giảm tốc', 0, 4.2, 3.6, 'warn', 8, 2.8, 8.2);
  k.T('Đèn phanh mô tô: cảnh báo xe phía sau biết xe đang giảm tốc VÀ giúp định vị vào ban đêm ✔ → đáp án 3', 0, 7.4, 0, 'ok', 15, 0.3, 12);
  return {
    cam: [-8.5, 6.2, 13.5, -1, 1.1, 3.6], zf: 0.82, dur: 12, night: true,
    update(t) {
      follow(a, [[0, -7, 3.6], [3.2, 1.0, 3.6], [7.5, 2.8, 3.6], [12, 11, 3.6]], t, 0, false);
      follow(b, [[0, -14, 3.6], [3.8, -5.5, 3.6], [8.0, -3.2, 3.6], [12, 4.5, 3.6]], t, 0, false);
      const braking = t > 3.0 && t < 7.8;
      tailPos.visible = true;
      brakeHalo.visible = braking;
      a.userData.brake.forEach(x => { x.visible = braking; });
      b.userData.brake.forEach(x => { x.visible = t > 3.6 && t < 8.0; });
      k.upd(t);
    }
  };
};

S[286] = dashCluster('temp', 'Ký hiệu cảnh báo: NHIỆT ĐỘ NƯỚC LÀM MÁT động cơ quá ngưỡng cho phép ✔ → đáp án 1');
S[287] = dashCluster('engine', 'Ký hiệu cảnh báo: CẦN KIỂM TRA ĐỘNG CƠ (hệ thống động cơ gặp lỗi) ✔ → đáp án 4');
S[288] = dashCluster('tire', 'Ký hiệu cảnh báo: ÁP SUẤT LỐP KHÔNG ĐỦ (lốp non hơi) ✔ → đáp án 2');
S[289] = dashCluster('abs', 'Ký hiệu cảnh báo: HỆ THỐNG CHỐNG BÓ CỨNG KHI PHANH (ABS) bị lỗi ✔ → đáp án 1');
S[290] = sceneSmartStart('Khởi động xe số tự động có chìa khóa thông minh: PHẢI đạp hết hành trình bàn đạp chân phanh rồi bấm nút Start ✔ → đáp án 1');
S[291] = sceneElectrical('Công dụng ẮC QUY: dùng để TÍCH TRỮ điện năng, cấp điện cho phụ tải khi máy phát chưa làm việc ✔ → đáp án 4', false);
S[292] = sceneElectrical('Công dụng MÁY PHÁT ĐIỆN: phát điện năng cung cấp cho các phụ tải VÀ nạp điện cho ắc quy ✔ → đáp án 1', true);
S[293] = sceneSeatbelt('Tác dụng DÂY ĐAI AN TOÀN: giữ chặt người lái và hành khách trên ghế ngồi khi xe ô tô đột ngột dừng lại ✔ → đáp án 2');
S[294] = sceneAirbag('Tác dụng TÚI KHÍ: giảm khả năng va đập của cơ thể với các vật thể trong xe & hấp thụ một phần lực va đập ✔ → đáp án 4');
S[295] = dashCluster('steer', 'Ký hiệu vô lăng (!) sáng không tắt báo hiệu: HỆ THỐNG TRỢ LỰC LÁI GẶP SỰ CỐ ✔ → đáp án 4');
S[296] = sceneScissorJack('Thiết bị kích chữ A trong hình dùng để: KÍCH (hay nâng) xe ô tô khi thay lốp, sửa chữa ✔ → đáp án 1');
S[297] = sceneGlassHammer('Thiết bị búa thoát hiểm trên xe dùng để: PHÁ CỬA KÍNH xe ô tô trong trường hợp khẩn cấp ✔ → đáp án 3');
S[298] = sceneExtinguisher('Bình chữa cháy mini trang bị trên ô tô dùng để: CHỮA CHÁY trong các trường hợp hỏa hoạn ✔ → đáp án 2');
S[299] = dashCluster('hazard', 'Nút tam giác đôi màu đỏ dùng để báo hiệu: xe đang ở TÌNH HUỐNG NGUY HIỂM / khẩn cấp ✔ → đáp án 3');
S[300] = dashCluster('eco', 'Đèn chữ ECO màu xanh báo hiệu: chế độ lái TIẾT KIỆM NHIÊN LIỆU đã được bật ✔ → đáp án 3');
