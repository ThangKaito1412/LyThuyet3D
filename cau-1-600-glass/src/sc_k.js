import * as K from './kit.js';
import { kit, env } from './sc_a.js';
import { road, cross, driver, xmark, flash, ambulance, policeCar } from './sc_x.js';
import { speedZoneStage, carTrailer, mixerTruck, miniCargo4 } from './sc_j.js';
const { THREE, PI, lerp, seg, ss, M, police, box, rbox, cyl, sph, car, truck, bus, moto, bike, person, follow, asphalt, mark, dashX, solidX, median, barrierRail, cone, board, bas, blink, walk, sign, trafficLight, wheelchair } = K;
export const S = {};
const R = (o, a, b, x0, x1, z, t) => follow(o, [[a, x0, z], [b, x1, z]], t, 0, false);
const C = c => () => car(c), TK = (kd, c = 0xd9622b) => () => truck(kd, c), BS = c => () => bus(c), MO = (o = {}) => () => moto(o);
const lines = (k, arr) => arr.forEach(a => k.T(...a));

/* --- 151–157: Tốc độ tối đa ngoài khu vực đông dân cư --- */
S[151] = speedZoneStage({
  urban: false, dual: true,
  vehs: [{ v: BS(0x2563eb), z: 3.1, x0: -22, x1: 18 }, { v: TK('semi', 0xd9622b), z: 7.3, x0: -28, x1: 12 }, { v: MO({ rider: 0x16a34a }), z: 3.1, x0: -8, x1: 28 }],
  notes: [['Ngoài khu đông dân cư, ĐƯỜNG ĐÔI: buýt, đầu kéo sơ mi rơ moóc, mô tô, chuyên dùng → tối đa 70 km/h ✔', 'ok', 0.4, 12]],
  fin: 'Đáp án 3: 70 km/h ✔'
});
S[152] = speedZoneStage({
  urban: false, dual: true,
  vehs: [{ v: () => mixerTruck(), z: 3.1, x0: -20, x1: 16 }, { v: TK('tank', 0xd23b2f), z: 7.3, x0: -28, x1: 8 }],
  notes: [['Ngoài khu đông dân cư, ĐƯỜNG ĐÔI: ô tô kéo rơ moóc, kéo xe khác, xi téc, trộn bê tông → tối đa 60 km/h ✔', 'ok', 0.4, 12]],
  fin: 'Đáp án 4: 60 km/h ✔'
});
S[153] = speedZoneStage({
  urban: false, dual: false,
  vehs: [{ v: C(0x2563eb), z: 3.6, x0: -24, x1: 20 }, { v: TK('box', 0x0d9488), z: 3.6, x0: -10, x1: 30 }],
  notes: [['Ngoài khu đông dân cư, ĐƯỜNG HAI CHIỀU: ô tô đến 28 chỗ (trừ buýt), tải ≤ 3,5 tấn → tối đa 80 km/h ✔', 'ok', 0.4, 12]],
  fin: 'Đáp án 1: 80 km/h ✔'
});
S[154] = speedZoneStage({
  urban: false, dual: false,
  vehs: [{ v: BS(0x7c3aed), z: 3.6, x0: -24, x1: 16 }, { v: TK('dump', 0xd9622b), z: 3.6, x0: -8, x1: 26 }],
  notes: [['Ngoài khu đông dân cư, ĐƯỜNG HAI CHIỀU: ô tô trên 28 chỗ (trừ buýt), tải > 3,5 tấn → tối đa 70 km/h ✔', 'ok', 0.4, 12]],
  fin: 'Đáp án 2: 70 km/h ✔'
});
S[155] = speedZoneStage({
  urban: false, dual: false,
  vehs: [{ v: BS(0x2563eb), z: 3.6, x0: -24, x1: 14 }, { v: MO({ rider: 0xd97706 }), z: 5.0, x0: -12, x1: 24 }],
  notes: [['Ngoài khu đông dân cư, ĐƯỜNG HAI CHIỀU: buýt, đầu kéo sơ mi rơ moóc, mô tô → tối đa 60 km/h ✔', 'ok', 0.4, 12]],
  fin: 'Đáp án 3: 60 km/h ✔'
});
S[156] = speedZoneStage({
  urban: false, dual: false,
  vehs: [{ v: () => carTrailer(0x2563eb), z: 3.6, x0: -22, x1: 14 }, { v: () => mixerTruck(), z: 3.6, x0: -6, x1: 26 }],
  notes: [['Ngoài khu đông dân cư, ĐƯỜNG HAI CHIỀU: ô tô kéo rơ moóc, xi téc, trộn bê tông → tối đa 50 km/h ✔', 'ok', 0.4, 12]],
  fin: 'Đáp án 4: 50 km/h ✔'
});
S[157] = speedZoneStage({
  urban: false, dual: false,
  vehs: [{ v: () => miniCargo4(), z: 3.6, x0: -20, x1: 18 }],
  notes: [['Xe chở hàng bốn bánh có gắn động cơ (ngoài khu đông dân cư, đường hai chiều): tối đa 50 km/h ✔', 'ok', 0.4, 12]],
  fin: 'Đáp án 3: xe chở hàng bốn bánh có gắn động cơ ✔'
});

/* --- 158–162: Cự ly an toàn tối thiểu trên đường đôi / cao tốc --- */
const gap = (sp, m, ansTxt) => g => {
  env(g, { z0: -9.6, z1: 9.6, sidewalk: false, theme: 1 });
  median(g, -60, 60, 0, 1.4);
  solidX(g, 0.95, -60, 60, 0xf2d03a, 0.12); solidX(g, -0.95, -60, 60, 0xf2d03a, 0.12);
  dashX(g, 5.2, -60, 60, 0xffffff, 5, 2.6); dashX(g, -5.2, -60, 60, 0xffffff, 5, 2.6);
  barrierRail(g, -60, 60, 9.8); barrierRail(g, -60, 60, -9.8);
  /* Cọc mốc cự ly màu xanh lá ven đường (0m, 50m, 100m) */
  [-12, 0, 12].forEach((x, idx) => {
    cyl(g, 0.05, 0.05, 1.8, 0xe2e8f0, x, 0.9, 10.6);
    board(g, `${idx * 50}m`, x, 1.9, 10.6, 1.5, 0.65, '#15803d', '#ffffff', -PI / 2);
  });
  const k = kit(g);
  const a = car(0x2563eb), b = car(0xd23b2f), opp = car(0xe2e8f0); g.add(a, b, opp);
  const span = 6.2 + (m - 35) * 0.055;
  const bar = box(g, span - 4.2, 0.08, 0.28, 0x22c55e, 0, 0.16, 3.1, bas(0x22c55e));
  const e1 = box(g, 0.14, 0.65, 0.28, 0xfacc15, 0, 0.35, 3.1, bas(0xfacc15));
  const e2 = box(g, 0.14, 0.65, 0.28, 0xfacc15, 0, 0.35, 3.1, bas(0xfacc15));
  lines(k, [
    [`Tốc độ lưu hành: ${sp} ⚠`, -4, 6.4, 3.1, 'info', 10, 0.3, 12],
    [`Khoảng cách an toàn TỐI THIỂU: ${m} m ✔ ${ansTxt || ''}`, 2, 8.2, 3.1, 'ok', 13, 1, 12]
  ]);
  return {
    cam: [-8, 12, 24, 2, 1, 2], zf: 0.74, dur: 12,
    update(t) {
      const x = lerp(-12, 8, seg(t, 0, 12));
      b.position.set(x, 0, 3.1); b.rotation.y = PI / 2;
      a.position.set(x + span, 0, 3.1); a.rotation.y = PI / 2;
      bar.position.x = x + span / 2;
      e1.position.x = x + 2.15; e2.position.x = x + span - 2.15;
      follow(opp, [[0, 28, -3.1], [12, -28, -3.1]], t, 0, false); opp.rotation.y = -PI / 2;
      k.upd(t);
    }
  };
};
S[158] = gap('trên 80 đến 100 km/h', 70, '→ đáp án 3');
S[159] = gap('trên 100 đến 120 km/h', 100, '→ đáp án 3');
S[160] = gap('trên 60 đến 80 km/h', 55, '→ đáp án 2');
S[161] = gap('60 km/h', 35, '→ đáp án 1');
S[162] = g => {
  env(g, { theme: 0 }); dashX(g, 0, -60, 60, 0xffffff, 5, 2.6);
  const cs = [car(0x2563eb), car(0xd23b2f), car(0xf59e0b), moto({ rider: 0x16a34a })];
  cs.forEach(v => g.add(v));
  const bar = box(g, 4.4, 0.08, 0.24, 0x22c55e, 0, 0.14, 3.6, bas(0x22c55e));
  const k = kit(g);
  lines(k, [
    ['Dưới 60 km/h: chủ động giữ khoảng cách an toàn tùy mật độ phương tiện & thực tế ✔', 0, 7.2, 3.6, 'ok', 14, 0.4, 12],
    ['→ đáp án 3: cả hai ý ✔', 0, 9.8, 0, 'ok', 9, 7.5, 12]
  ]);
  return {
    cam: [-8, 11.5, 23, 0, 1, 2], zf: 0.74, dur: 12,
    update(t) {
      const x = lerp(-14, 10, seg(t, 0, 12));
      cs[0].position.set(x + 8.5, 0, 3.4); cs[0].rotation.y = PI / 2;
      cs[1].position.set(x, 0, 3.4); cs[1].rotation.y = PI / 2;
      cs[2].position.set(16 - t * 2.8, 0, -3.6); cs[2].rotation.y = -PI / 2;
      cs[3].position.set(x + 4, 0, 5.6); cs[3].rotation.y = PI / 2;
      bar.position.set(x + 4.25, 0.14, 3.4);
      k.upd(t);
    }
  };
};

/* --- 163, 165, 166: Giảm tốc độ khi gặp biển nguy hiểm / khu đông người / không có biển --- */
S[163] = g => {
  env(g, { theme: 2 }); dashX(g, 0, -60, 60, 0xffffff, 5, 2.6);
  sign(g, -6, 8.6, 'warn', '!', -PI / 2, 3.4);
  cone(g, 4, 4.8); cone(g, 7, 5.2);
  const c = car(0x2563eb); g.add(c);
  const k = kit(g);
  lines(k, [
    ['Gặp biển báo NGUY HIỂM / cảnh báo: phải giảm tốc độ, chú ý quan sát ✔', 0, 7.2, 3.6, 'ok', 14, 0.4, 12],
    ['→ đáp án 1 ✔', 6, 9.6, 0, 'ok', 6, 7.5, 12]
  ]);
  return {
    cam: [-8, 11, 22, 0, 1, 3], zf: 0.74, dur: 12,
    update(t) {
      follow(c, [[0, -26, 3.6], [4.5, -9, 3.6], [8.5, 2, 2.4], [12, 18, 3.6]], t, 0, true);
      c.userData.brake.forEach(b => { b.visible = t > 2.8 && t < 6.5; });
      k.upd(t);
    }
  };
};

/* --- Sân cổng trường học & xe đưa đón học sinh (Câu 164, 174) --- */
function schoolSignW225(g, x, z) {
  const p = new THREE.Group(); p.position.set(x, 0, z); g.add(p);
  cyl(p, 0.06, 0.07, 3.5, 0xd1d5db, 0, 1.75, 0);
  const triTex = K.tex(256, 256, (c, W, H) => {
    c.clearRect(0, 0, W, H);
    c.beginPath(); c.moveTo(128, 18); c.lineTo(240, 224); c.lineTo(16, 224); c.closePath();
    c.fillStyle = '#ffd400'; c.fill();
    c.lineWidth = 18; c.lineJoin = 'round'; c.strokeStyle = '#d32020'; c.stroke();
    /* Hình 2 học sinh qua đường chuẩn biển W.225 */
    c.fillStyle = '#111827'; c.strokeStyle = '#111827'; c.lineCap = 'round';
    c.beginPath(); c.arc(104, 114, 13, 0, PI * 2); c.fill();
    c.lineWidth = 11;
    c.beginPath(); c.moveTo(104, 128); c.lineTo(100, 166); c.lineTo(86, 202); c.moveTo(100, 166); c.lineTo(116, 202); c.moveTo(86, 146); c.lineTo(124, 152); c.stroke();
    c.beginPath(); c.arc(148, 128, 11, 0, PI * 2); c.fill();
    c.lineWidth = 9;
    c.beginPath(); c.moveTo(148, 140); c.lineTo(146, 172); c.lineTo(134, 202); c.moveTo(146, 172); c.lineTo(160, 202); c.moveTo(126, 152); c.lineTo(164, 158); c.stroke();
  });
  const tm = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 1.55), new THREE.MeshBasicMaterial({ map: triTex, transparent: true, side: THREE.DoubleSide }));
  tm.position.set(0, 3.85, 0.08); p.add(tm);
  /* Biển phụ ghi rõ chữ TRƯỜNG HỌC bên dưới */
  board(p, 'TRƯỜNG HỌC', 0, 2.65, 0.08, 1.85, 0.62, '#ffffff', '#111827');
}

function schoolBusStage(qNum) {
  return g => {
    env(g, { theme: 6 }); dashX(g, 0, -60, 60, 0xffffff, 5, 2.6);
    /* Cổng trường học nằm phía bên kia đường (-Z), quay mặt chữ TRƯỜNG HỌC thẳng về phía camera (+Z) */
    box(g, 0.6, 4.6, 0.6, 0xfbbf24, -4.5, 2.3, -9.8);
    box(g, 0.6, 4.6, 0.6, 0xfbbf24, 5.5, 2.3, -9.8);
    box(g, 10.8, 1.15, 0.5, 0x1d4ed8, 0.5, 4.6, -9.8);
    board(g, 'TRƯỜNG HỌC', 0.5, 4.6, -9.48, 7.6, 0.95, '#1d4ed8', '#fde047');
    /* Biển cảnh báo trẻ em + biển phụ TRƯỜNG HỌC rõ nét */
    schoolSignW225(g, 8.6, -8.3);
    /* Vịnh đỗ ưu tiên sơn vàng trước cổng trường */
    mark(g, 0.5, -6.1, 14, 2.2, 0xfacc15, 0.035);
    K.zebra(g, -6.8, -6.8, 6.8, 2.6);

    const sb = bus(0xfacc15); g.add(sb);
    board(sb, 'XE HỌC SINH', 1.18, 1.45, -0.2, 3.4, 0.45, '#facc15', '#1e293b', PI / 2);
    const camDome = sph(sb, 0.22, 0x22c55e, 0, 2.95, 1.8, bas(0x22c55e));
    const kids = [-1.2, 0.3, 1.8].map((dx, i) => {
      const kd = person([0xf97316, 0xec4899, 0x0ea5e9][i], { kid: true });
      kd.position.set(dx, 0, -8.8); g.add(kd); return kd;
    });
    const passCar = car(0x2563eb); g.add(passCar);
    const k = kit(g);
    if (qNum === 164) {
      lines(k, [
        ['Xe đưa đón trẻ mầm non, học sinh: ĐƯỢC ưu tiên phân luồng, bố trí nơi dừng đỗ tại trường và trên lộ trình ✔', 0, 7.4, 0, 'ok', 15, 0.4, 12],
        ['→ đáp án 1 ✔', 0, 9.8, 0, 'ok', 6, 7.5, 12]
      ]);
    } else {
      lines(k, [
        ['Xe chở trẻ mầm non, học sinh: có thiết bị CẢNH BÁO CHỐNG BỎ QUÊN TRẺ + dây đai/ghế phù hợp lứa tuổi ✔', 0, 7.4, 0, 'ok', 15, 0.4, 12],
        ['→ đáp án 4: cả ba ý ✔', 0, 9.8, 0, 'ok', 8, 7.5, 12]
      ]);
    }
    return {
      cam: [-5, 10.5, 22, 0.5, 1.6, -3], zf: 0.78, dur: 12,
      update(t) {
        follow(sb, [[0, 22, -4.0], [4, 0.5, -5.4], [12, 0.5, -5.4]], t, 0, true);
        follow(passCar, [[0, -26, 3.6], [3.5, -9.8, 3.6], [8.5, -9.8, 3.6], [12, 18, 3.6]], t, 0, true);
        camDome.material = bas(Math.floor(t * 3) % 2 ? 0x22c55e : 0xfacc15);
        kids.forEach((kd, i) => {
          const u = seg(t, 4.5 + i * 0.8, 7.5 + i * 0.8);
          kd.position.set(lerp(-1.2 + i * 1.5, -0.5, u), 0, lerp(-8.8, -6.5, u));
          kd.rotation.y = 0;
          kd.visible = u < 0.96;
          walk(kd, t, u > 0 && u < 0.96 ? 5 : 0);
        });
        k.upd(t);
      }
    };
  };
}
S[164] = schoolBusStage(164);

S[165] = g => {
  cross(g, { theme: 0 });
  const p = person(0xd0432a), wc = wheelchair(); g.add(p, wc);
  const c = car(0x2563eb), tk = truck('box', 0xd97706); g.add(c, tk);
  const k = kit(g);
  lines(k, [
    ['① Vạch người đi bộ / xe lăn ② Nơi giao nhau, đèo dốc ③ Trường học, bệnh viện, khu thi công → GIẢM tốc hoặc dừng ✔', 0, 7.6, 0, 'ok', 15, 0.4, 12],
    ['→ đáp án 4: cả ba ý ✔', 0, 10.2, 0, 'ok', 9, 7.5, 12]
  ]);
  return {
    cam: [-14, 16, 26, 0, 1, 2], zf: 0.74, dur: 12,
    update(t) {
      follow(c, [[0, -34, 3.6], [4, -14.8, 3.6], [8.5, -14.8, 3.6], [12, 16, 3.6]], t, 0, true);
      follow(tk, [[0, 36, -3.6], [4.5, 16.0, -3.6], [8.5, 16.0, -3.6], [12, -16, -3.6]], t, 0, true);
      p.position.set(-9.6, 0, lerp(7.5, -7.5, seg(t, 1.5, 7.8))); p.rotation.y = PI; walk(p, t);
      wc.position.set(9.6, 0, lerp(-7.0, 7.0, seg(t, 1.8, 8.0)));
      k.upd(t);
    }
  };
};
S[166] = speedZoneStage({
  urban: false, dual: false,
  vehs: [{ v: C(0x2563eb), z: 3.6, x0: -22, x1: 12 }, { v: C(0x0d9488), z: 3.6, x0: -8, x1: 26 }],
  notes: [['Không có biển hạn chế tốc độ / cự ly vẫn phải CHẤP HÀNH quy định chung về tốc độ, khoảng cách an toàn ✔', 'ok', 0.4, 12]],
  fin: 'Đáp án 3 ✔'
});

/* 167 */ S[167] = g => { road(g); const k = kit(g); const b = bus(); b.position.set(0, 0, 4.8); b.rotation.y = PI / 2; g.add(b); const m = moto({ rider: 0xd0432a }); g.add(m); const ps = [0, 1].map(i => { const p = person([0x2a7bd0, 0xd04a2a][i]); g.add(p); return p; });
  lines(k, [['Xe buýt đang dừng đón, trả khách ⚠', -6, 6.6, 3.6, 'info', 11, 0.3, 4], ['Mô tô: quan sát, GIẢM tốc độ khi đi qua hoặc dừng lại nhường ✔ → đáp án 2', 0, 6.6, 5.6, 'ok', 14, 4, 12]]);
  return { cam: [-6, 10, 22, 0, 1, 3], zf: 0.7, dur: 12, update(t) { follow(m, [[0, -18, 2.0], [5, -6, 2.0], [8, 2, 2.0], [12, 16, 3.6]], t, 0, true); ps.forEach((p, i) => { p.position.set(-1.5 + i * 1.6, 0, lerp(6.2, 8.6, seg(t, 1 + i, 4 + i))); walk(p, t, t < 5 ? 4 : 0); }); k.upd(t); } }; };

/* --- Nhà chờ xe buýt & vận tải hành khách (Câu 168, 170, 173, 181, 183, 184) --- */
function busStopStage(spec) {
  return g => {
    env(g, { theme: spec.theme ?? 4 }); dashX(g, 0, -60, 60, 0xffffff, 5, 2.6);
    /* Vịnh đỗ + nhà chờ xe buýt bên phía -Z quay thẳng mặt vào camera (+Z), không bao giờ che tầm nhìn */
    mark(g, 2, -6.1, 14, 2.0, 0x4b5563, 0.03);
    box(g, 5.6, 2.5, 0.14, 0x93c5fd, 2, 1.25, -10.2);
    box(g, 6.0, 0.2, 2.4, 0x1d4ed8, 2, 2.55, -9.2);
    board(g, 'TRẠM XE BUÝT', 2, 2.95, -8.0, 4.6, 0.65, '#1d4ed8', '#ffffff');
    box(g, 3.8, 0.45, 0.5, 0x64748b, 2, 0.35, -9.6);
    sign(g, 7.2, -8.4, 'info', 'BUS', 0, 3.2);

    const bs = bus(spec.col || 0x2563eb); g.add(bs);
    const rogue = spec.rogue ? bus(0xdc2626) : null; if (rogue) g.add(rogue);
    const xm = spec.rogue ? xmark(g, -6, 3.6, 4.8) : null;
    const p1 = person(0x0ea5e9), p2 = person(0xf97316);
    p1.position.set(1.2, 0, -8.5); p2.position.set(3.0, 0, -8.5); g.add(p1, p2);
    const wc = spec.assist ? wheelchair() : null;
    if (wc) { wc.position.set(-0.6, 0, -8.3); wc.rotation.y = 0; g.add(wc); }
    const drv = spec.inspect ? person(0x1e3a8a, { cap: 0x1e3a8a }) : null;
    if (drv) { drv.position.set(-1.8, 0, -7.2); g.add(drv); }

    const k = kit(g);
    (spec.notes || []).forEach(([txt, kind, a, b]) => k.T(txt, 0, 7.4, 0, kind || 'ok', 14, a, b));
    if (spec.fin) k.T(spec.fin, 0, 9.8, 0, 'ok', 10, 7.5, 12);
    return {
      cam: [-6, 10.8, 22, 1, 1.4, -3], zf: 0.78, dur: 12,
      update(t) {
        follow(bs, [[0, 22, -3.8], [4, 2, -5.4], [12, 2, -5.4]], t, 0, true);
        if (rogue) {
          follow(rogue, [[0, -26, 3.6], [4.5, -6, 3.6], [9, -6, 3.6], [12, 18, 3.6]], t, 0, true);
          xm.visible = !!window.__REV && t > 4 && t < 9.5;
          xm.position.set(rogue.position.x, 4.8, 3.6);
        }
        if (drv) {
          drv.visible = t > 4.2;
          drv.position.set(lerp(-2.2, 3.8, seg(t, 4.5, 9)), 0, -7.1);
          walk(drv, t, t > 4.5 && t < 9 ? 4 : 0);
        } else {
          const u = seg(t, 4.5, 8.0);
          p1.position.set(lerp(1.2, 0.8, u), 0, lerp(-8.5, -6.6, u)); p1.visible = u < 0.95;
          walk(p1, t, u > 0 && u < 0.95 ? 4 : 0);
        }
        k.upd(t);
      }
    };
  };
}

S[168] = busStopStage({
  rogue: true,
  notes: [
    ['Đón, trả khách ĐÚNG NƠI quy định; hướng dẫn thiết bị an toàn ✔', 'ok', 0.3, 6],
    ['Đón trả khách tùy tiện giữa lòng đường ✘', 'no', 6, 12]
  ],
  fin: 'Đáp án 1 ✔'
});
S[169] = g => {
  env(g, { theme: 8 }); dashX(g, 0, -60, 60, 0xffffff, 5, 2.6);
  const tk1 = truck('box', 0x475569), tk2 = truck('tank', 0xdc2626), tk3 = truck('flat', 0x8a5a2c);
  const cw = K.cow(); cw.position.set(0, 1.15, -0.5); tk3.add(cw);
  g.add(tk1, tk2, tk3);
  const xm = xmark(g, 0, 3.6, 4.8);
  const k = kit(g);
  lines(k, [
    ['Nghiêm cấm: vận chuyển hàng CẤM lưu hành, hàng nguy hiểm trái phép, động vật hoang dã trái phép ✘', 0, 7.4, 3.6, 'no', 15, 0.4, 12],
    ['→ đáp án 4: cả ba ý ✔', 0, 9.8, 0, 'ok', 9, 7.5, 12]
  ]);
  return {
    cam: [-8, 11.5, 24, 0, 1.2, 3], zf: 0.74, dur: 12,
    update(t) {
      R(tk1, 0, 12, -26, 8, 3.6, t);
      R(tk2, 0, 12, -14, 20, 3.6, t);
      follow(tk3, [[0, 24, -3.6], [12, -20, -3.6]], t, 0, false); tk3.rotation.y = -PI / 2;
      xm.visible = !!window.__REV && t > 2.5; xm.position.set(tk2.position.x, 4.8, 3.6);
      k.upd(t);
    }
  };
};
S[170] = busStopStage({
  rogue: true, theme: 0,
  notes: [
    ['Nghiêm cấm: đe dọa, tranh giành, ép khách, sang nhượng / xuống khách dọc đường trái phép ✘', 'no', 0.4, 12]
  ],
  fin: 'Đáp án 3 ✔'
});

/* --- Trạm dừng nghỉ & thời gian lái xe kinh doanh vận tải (Câu 171, 172) --- */
function restStopStage(maxHrs, ansTxt) {
  return g => {
    env(g, { theme: 9 }); dashX(g, 0, -60, 60, 0xffffff, 5, 2.6);
    /* Sân trạm dừng nghỉ nằm phía bên kia đường (-Z), quay thẳng mặt bảng tên & đồng hồ về phía camera */
    asphalt(g, 0, -11.5, 28, 7.8);
    rbox(g, 9.2, 3.6, 4.2, 0xfef3c7, -5.5, 1.8, -14.8, 0.08);
    box(g, 9.8, 0.38, 4.8, 0xb45309, -5.5, 3.75, -14.8);
    board(g, 'TRẠM DỪNG NGHỈ', -5.5, 4.65, -12.35, 7.2, 0.95, '#15803d', '#ffffff');
    const bs = bus(0x0284c7); bs.position.set(4.5, 0, -10.4); bs.rotation.y = -PI / 2; g.add(bs);
    const drv = person(0x1e3a8a); drv.position.set(0.2, 0, -11.6); g.add(drv);
    /* Đồng hồ 3D lớn cạnh trạm hướng thẳng về camera */
    const clk = new THREE.Group(); clk.position.set(6.5, 3.8, -14.2); g.add(clk);
    cyl(clk, 1.45, 1.45, 0.16, 0x1e293b, 0, 0, 0, PI / 2, 0);
    cyl(clk, 1.28, 1.28, 0.18, 0xf8fafc, 0, 0, 0.02, PI / 2, 0);
    const hand = box(clk, 0.09, 0.88, 0.06, 0xdc2626, 0, 0.36, 0.14);
    const passCar = car(0x3b82f6); g.add(passCar);
    const k = kit(g);
    const msg = maxHrs === 4
      ? 'Thời gian lái xe ô tô kinh doanh vận tải LIÊN TỤC: KHÔNG quá 4 giờ ✔'
      : 'Tổng thời gian làm việc của người lái xe trong MỘT NGÀY: KHÔNG quá 10 giờ ✔';
    lines(k, [[msg, 0, 7.6, 0, 'ok', 14, 0.4, 12], [ansTxt, 0, 10, 0, 'ok', 9, 7.5, 12]]);
    return {
      cam: [-5, 10.8, 22, 0, 1.8, -6], zf: 0.78, dur: 12,
      update(t) {
        const ang = -lerp(0, (maxHrs / 12) * PI * 2, seg(t, 0.5, 8));
        hand.rotation.z = ang;
        hand.position.set(-Math.sin(ang) * 0.38, Math.cos(ang) * 0.38, 0.14);
        drv.userData.armL.rotation.z = 0.6 + Math.sin(t * 2.5) * 0.4;
        R(passCar, 0, 12, -26, 26, 3.6, t);
        k.upd(t);
      }
    };
  };
}
S[171] = restStopStage(4, 'Đáp án 1: không quá 4 giờ ✔');
S[172] = restStopStage(10, 'Đáp án 3: không quá 10 giờ ✔');

S[173] = busStopStage({
  inspect: true, theme: 6,
  notes: [['Trước khi khởi hành: kiểm tra điều kiện an toàn của xe & hướng dẫn hành khách thoát hiểm, an toàn ✔', 'ok', 0.4, 12]],
  fin: 'Đáp án 4: ý 1 và ý 2 ✔'
});
S[174] = schoolBusStage(174);

/* --- 175: Xe tải chở động vật sống --- */
S[175] = g => {
  env(g, { theme: 3 }); dashX(g, 0, -60, 60, 0xffffff, 5, 2.6);
  const tk = truck('flat', 0x8a5a2c);
  /* Thành thùng rào thoáng chuyên dụng chở gia súc */
  [-1.12, 1.12].forEach(x => [1.35, 1.75, 2.15].forEach(y => box(tk, 0.06, 0.08, 4.4, 0xd97706, x, y, -0.8)));
  [-0.9, 0.9].forEach(z => { const c = K.cow(); c.scale.setScalar(0.82); c.position.set(0, 1.05, -0.8 + z); tk.add(c); });
  g.add(tk);
  const k = kit(g);
  lines(k, [
    ['Chở động vật sống: đủ giấy tờ, kết cấu thùng xe phù hợp, tuân thủ vệ sinh thú y & bảo vệ môi trường ✔', 0, 7.2, 3.6, 'ok', 15, 0.4, 12],
    ['→ đáp án 4: cả ba ý ✔', 0, 9.8, 0, 'ok', 9, 7.5, 12]
  ]);
  return { cam: [-7, 10.5, 22, 0, 1.2, 3.6], zf: 0.74, dur: 12, update(t) { R(tk, 0, 12, -20, 18, 3.6, t); k.upd(t); } };
};

/* --- 176: Vận chuyển hàng hóa nguy hiểm --- */
S[176] = g => {
  env(g, { theme: 8 }); dashX(g, 0, -60, 60, 0xffffff, 5, 2.6);
  const tk = truck('tank', 0xdc2626);
  /* Biển cảnh báo hàng nguy hiểm màu cam hai bên bồn */
  [-1.22, 1.22].forEach(x => box(tk, 0.05, 0.55, 0.75, 0xf97316, x, 1.95, -0.8, bas(0xf97316)));
  const esc = policeCar(); g.add(tk, esc);
  const k = kit(g);
  lines(k, [
    ['Vận chuyển hàng nguy hiểm: phải có GIẤY PHÉP; trường hợp bắt buộc phải có người ÁP TẢI ✔', 0, 7.2, 3.6, 'ok', 14, 0.4, 12],
    ['→ đáp án 1 ✔', 0, 9.8, 0, 'ok', 6, 7.5, 12]
  ]);
  return {
    cam: [-8, 11, 23, 0, 1.2, 3.6], zf: 0.74, dur: 12,
    update(t) { R(esc, 0, 12, -10, 22, 3.6, t); R(tk, 0, 12, -20, 12, 3.6, t); flash(esc, t); k.upd(t); }
  };
};

/* --- 177: Xe nước ngoài tay lái bên phải đi theo đoàn dẫn đường --- */
S[177] = g => {
  env(g, { theme: 4 }); dashX(g, 0, -60, 60, 0xffffff, 5, 2.6);
  const lead = policeCar();
  const rhd = car(0x0d9488, { cutaway: true });
  /* Vô lăng & người lái nằm ở BÊN PHẢI (-0.42) của cabin */
  driver(rhd, 0xf97316, -0.42);
  const sw = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.025, 8, 18), M(0x111827, 0.5));
  sw.position.set(-0.42, 1.0, 0.55); sw.rotation.x = -0.5; rhd.add(sw);
  g.add(lead, rhd);
  const k = kit(g);
  lines(k, [
    ['Xe nước ngoài tay lái BÊN PHẢI: đi theo đoàn có xe dẫn đường, đúng tuyến & thời gian ĐƯỢC phép ✔', 0, 7.2, 3.6, 'ok', 15, 0.4, 12],
    ['→ đáp án 4: cả ba ý ✔', 0, 9.8, 0, 'ok', 9, 7.5, 12]
  ]);
  return {
    cam: [-7, 9.5, 20, 0, 1.1, 3.6], zf: 0.74, dur: 12,
    update(t) { R(lead, 0, 12, -10, 20, 3.6, t); R(rhd, 0, 12, -18, 12, 3.6, t); flash(lead, t); k.upd(t); }
  };
};

/* --- 178: Xe mô tô, gắn máy chở hàng đúng giới hạn --- */
S[178] = g => {
  env(g, { theme: 3 }); dashX(g, 0, -60, 60, 0xffffff, 5, 2.6);
  const mOk = moto({ col: 0x2563eb, rider: 0x16a34a });
  rbox(mOk, 0.46, 0.36, 0.44, 0xd97706, 0, 1.08, -0.78, 0.04);
  const mBad = moto({ col: 0xdc2626, rider: 0x475569 });
  rbox(mBad, 1.65, 1.35, 1.1, 0xb45309, 0, 1.48, -0.85, 0.06);
  const xm = xmark(g, 0, 5.4, 4.4);
  g.add(mOk, mBad);
  const k = kit(g);
  lines(k, [
    ['Mô tô, xe gắn máy chở hàng: kiểm tra an toàn xe, mang đủ giấy tờ, xếp hàng gọn KHÔNG vượt khổ giới hạn ✔', 0, 7.2, 3.6, 'ok', 15, 0.4, 12],
    ['→ đáp án 3: cả hai ý ✔', 0, 9.8, 0, 'ok', 9, 7.5, 12]
  ]);
  return {
    cam: [-7, 10, 21, 0, 1.2, 3.6], zf: 0.74, dur: 12,
    update(t) {
      R(mOk, 0, 12, -16, 18, 2.6, t);
      R(mBad, 0, 12, -24, 8, 5.4, t);
      xm.visible = !!window.__REV && t > 2.5; xm.position.set(mBad.position.x, 4.4, 5.4);
      k.upd(t);
    }
  };
};

/* --- 179: Xe chở hàng siêu trường, siêu trọng --- */
S[179] = g => {
  env(g, { theme: 8 }); dashX(g, 0, -60, 60, 0xffffff, 5, 2.6);
  const pilot = car(0xfacc15);
  const beacon = sph(pilot, 0.18, 0xf59e0b, 0, 1.72, -0.1, bas(0xf59e0b));
  const heavy = truck('flat', 0x334155);
  cyl(heavy, 1.05, 1.05, 4.8, 0x94a3b8, 0, 1.85, -0.9, PI / 2, 0);
  [[-1.2, 1.4], [1.2, 1.4], [-1.2, -3.2], [1.2, -3.2]].forEach(([x, z]) => box(heavy, 0.24, 0.28, 0.04, 0xef4444, x, 1.25, z, bas(0xef4444)));
  g.add(pilot, heavy);
  const k = kit(g);
  lines(k, [
    ['Hàng siêu trường, siêu trọng: chạy đúng tốc độ trong giấy phép, có báo hiệu kích thước & xe hỗ trợ dẫn đường ✔', 0, 7.4, 3.6, 'ok', 15, 0.4, 12],
    ['→ đáp án 1 ✔', 0, 9.8, 0, 'ok', 6, 7.5, 12]
  ]);
  return {
    cam: [-8, 11, 24, 0, 1.4, 3.6], zf: 0.74, dur: 12,
    update(t) {
      R(pilot, 0, 12, -8, 22, 3.6, t);
      R(heavy, 0, 12, -20, 10, 3.6, t);
      beacon.visible = Math.floor(t * 6) % 2 === 0;
      k.upd(t);
    }
  };
};

/* --- 180: Xe cứu hộ giao thông đường bộ --- */
S[180] = g => {
  env(g, { theme: 4 }); dashX(g, 0, -60, 60, 0xffffff, 5, 2.6);
  const tow = truck('flat', 0xf59e0b);
  const arm = box(tow, 0.22, 0.22, 2.8, 0x1e293b, 0, 1.9, -1.2); arm.rotation.x = 0.45;
  const lb = box(tow, 0.9, 0.18, 0.28, 0xfbbf24, 0, 2.7, 2.2, bas(0xfbbf24));
  const brk = car(0x3b82f6); brk.position.set(0, 0.85, -1.0); tow.add(brk);
  g.add(tow);
  const k = kit(g);
  lines(k, [
    ['Xe cứu hộ giao thông: có nhận diện, niêm yết, giám sát hành trình + ghi hình, đúng tải trọng kiểm định ✔', 0, 7.4, 3.6, 'ok', 15, 0.4, 12],
    ['→ đáp án 3: cả hai ý ✔', 0, 9.8, 0, 'ok', 9, 7.5, 12]
  ]);
  return {
    cam: [-7, 10.5, 22, 0, 1.4, 3.6], zf: 0.74, dur: 12,
    update(t) { R(tow, 0, 12, -20, 18, 3.6, t); lb.visible = Math.floor(t * 6) % 2 === 0; k.upd(t); }
  };
};

/* --- 181, 183, 184: Đạo đức nghề nghiệp lái xe vận tải hành khách --- */
S[181] = busStopStage({
  theme: 4, col: 0x0284c7,
  notes: [['Rèn luyện đạo đức nghề nghiệp: ĐƯỢC khách hàng, xã hội tôn trọng, doanh nghiệp tin dùng ✔', 'ok', 0.4, 12]],
  fin: 'Đáp án 1 ✔'
});
S[183] = busStopStage({
  inspect: true, theme: 5, col: 0x0d9488,
  notes: [['Bảo dưỡng xe tốt, tiết kiệm nhiên liệu, chấp hành luật, làm tròn trách nhiệm với hành khách ✔', 'ok', 0.4, 12]],
  fin: 'Đáp án 3: cả hai ý ✔'
});
S[184] = busStopStage({
  assist: true, theme: 0, col: 0x2563eb,
  notes: [['Lịch sự, giúp đỡ người già, người khuyết tật, phụ nữ mang thai, trẻ em; sống lành mạnh ✔', 'ok', 0.4, 12]],
  fin: 'Đáp án 3: cả hai ý ✔'
});

/* --- Ngã tư văn hóa giao thông (Câu 182, 185, 187, 189, 190) --- */
function cultureCrossStage(spec) {
  return g => {
    cross(g, { theme: spec.theme ?? 0 });
    const tl = trafficLight(g, -11.2, 8.5, -PI / 2);
    const good = car(0x2563eb), bad = spec.onlyBad ? null : car(0xdc2626);
    const reckless = spec.onlyBad ? car(0xdc2626) : bad;
    if (good && !spec.onlyBad) g.add(good);
    if (reckless) g.add(reckless);
    const ped = person(0x16a34a); g.add(ped);
    const xm = xmark(g, 0, -1.8, 4.8);
    const k = kit(g);
    (spec.notes || []).forEach(([txt, kind, a, b]) => k.T(txt, 0, 7.8, 0, kind || 'ok', 15, a, b));
    if (spec.fin) k.T(spec.fin, 0, 10.4, 0, 'ok', 10, 7.5, 12);
    return {
      cam: [-16, 17, 26, -2, 1, 2], zf: 0.74, dur: 12,
      update(t) {
        tl.userData.set(t < 8 ? 0 : 2);
        if (!spec.onlyBad) {
          follow(good, [[0, -32, 3.6], [3.5, -14.8, 3.6], [8.2, -14.8, 3.6], [12, 16, 3.6]], t, 0, true);
        }
        if (reckless) {
          follow(reckless, [[0, -36, -1.8], [6, 8, -1.8], [12, 32, 3.6]], t, 0, true);
          xm.visible = !!window.__REV && t > 2.5 && t < 8.5;
          xm.position.set(reckless.position.x, 4.8, reckless.position.z);
        }
        ped.position.set(-9.6, 0, lerp(7.4, -7.4, seg(t, 1.5, 7.5))); ped.rotation.y = PI; walk(ped, t, t > 1.5 && t < 7.5 ? 5 : 0);
        k.upd(t);
      }
    };
  };
}
S[182] = cultureCrossStage({
  theme: 0,
  notes: [['Có văn hóa giao thông: tuân thủ pháp luật, dừng trước vạch, nhường người đi bộ ✔ (vượt đèn đỏ, giành đường ✘)', 'ok', 0.4, 12]],
  fin: 'Đáp án 1 ✔'
});
S[185] = cultureCrossStage({
  theme: 4,
  notes: [['Văn hóa giao thông = hiểu biết, chấp hành pháp luật + trách nhiệm, tôn trọng, nhường nhịn, giúp đỡ ✔', 'ok', 0.4, 12]],
  fin: 'Đáp án 3: cả hai ý ✔'
});

/* 186 */ S[186] = g => { road(g); const k = kit(g); const pud = new THREE.Mesh(new THREE.CircleGeometry(2.6, 24), K.bas(0x4a7aa8, { transparent: true, opacity: 0.8 })); pud.rotation.x = -PI / 2; pud.position.set(0, 0.04, 3.6); pud.scale.set(1.6, 1, 0.7); g.add(pud); const c = car(0x3b82f6), m = moto({ rider: 0xd0432a }); g.add(c, m); const sp = Array.from({ length: 8 }, () => sph(g, 0.12, 0xaed0ee, 0, 0, 0, K.bas(0xaed0ee)));
  lines(k, [['Vũng nước lớn, bên cạnh có nhiều xe mô tô ⚠', -6, 6.6, 3.6, 'warn', 11, 0.3, 4], ['GIẢM tốc độ, chạy chậm qua vũng nước ✔ → đáp án 2', 0, 6.6, 3.6, 'ok', 14, 4, 12]]);
  return { cam: [-6, 10, 22, 0, 1, 3], zf: 0.7, dur: 12, update(t) { follow(c, [[0, -14, 3.6], [4, -4, 3.6], [10, 5, 3.6], [12, 14, 3.6]], t, 0, true); R(m, 0, 12, -14, 14, 6.2, t); sp.forEach((s, i) => { const u = ((t * 0.8 + i / 8) % 1); s.visible = Math.abs(c.position.x) < 3.2; s.position.set(c.position.x - 0.5 + (i - 4) * 0.12, 0.2 + Math.sin(u * PI) * 0.5, 3.6 + 1.2 * (i % 2 ? 1 : -1) * u); s.scale.setScalar(0.5 * (1 - u * 0.4)); }); k.upd(t); } }; };

S[187] = cultureCrossStage({
  onlyBad: true, theme: 6,
  notes: [['Đi sai làn, phóng nhanh, vượt ẩu, vượt đèn đỏ: THIẾU văn hóa giao thông VÀ vi phạm pháp luật ✘', 'no', 0.4, 12]],
  fin: 'Đáp án 1 ✔'
});

/* 188 */ S[188] = g => { road(g); const k = kit(g); const v = person(0xd04a2a); v.rotation.x = -PI / 2; v.position.set(0, 0.28, 3.6); g.add(v); const h = person(0x2a7bd0); h.position.set(1.2, 0, 4.6); h.rotation.y = -PI / 2; g.add(h); const blood = [0, 1, 2, 3, 4].map(() => sph(g, 0.07, 0xc41e1e, 0, 0, 0, K.bas(0xc41e1e)));
  lines(k, [['Vết thương chảy máu phun THÀNH TIA theo nhịp mạch (động mạch) ⚠', -4, 6.4, 3.6, 'warn', 13, 0.3, 5], ['Cầm máu KHÔNG trực tiếp: chặn động mạch phía trên vết thương ✔ → đáp án 2', 0, 6.4, 3.6, 'ok', 14, 5, 12]]);
  return { cam: [-4, 8, 16, 0, 0.5, 3.6], zf: 0.7, dur: 12, update(t) { blood.forEach((b, i) => { const u = (t * 1.5 + i / 5) % 1; b.visible = t < 6; b.position.set(0.2 + u * 0.7, 0.5 + Math.sin(u * PI) * 0.7, 3.8); }); h.userData.armL.rotation.x = t > 5 ? -1.4 : 0; k.upd(t); } }; };

S[189] = cultureCrossStage({
  theme: 5,
  notes: [['Hiểu biết, chấp hành luật; có trách nhiệm cộng đồng; tôn trọng, nhường nhịn, giúp đỡ ✔', 'ok', 0.4, 12]],
  fin: 'Đáp án 1 ✔'
});
S[190] = cultureCrossStage({
  theme: 7,
  notes: [['Chấp hành hiệu lệnh, tốc độ, đèn, biển báo, vạch kẻ đường; nhường đường đúng quy định ✔', 'ok', 0.4, 12]],
  fin: 'Đáp án 2 ✔'
});

/* --- 191: Văn hóa giao thông người lái xe mô tô --- */
S[191] = g => {
  env(g, { theme: 0 }); dashX(g, 0, -60, 60, 0xffffff, 5, 2.6);
  const tl = trafficLight(g, 6, 8.4, -PI / 2); mark(g, 4.4, 3.6, 0.5, 7, 0xffffff, 0.04);
  const m = moto({ col: 0x2563eb, helmet: 0x16a34a, rider: 0x1e3a8a });
  const c = car(0xe2e8f0); g.add(m, c);
  const k = kit(g);
  lines(k, [
    ['Người lái mô tô có văn hóa: đi bên phải đúng làn, đội mũ bảo hiểm cài quai chuẩn, chấp hành đèn tín hiệu ✔', 0, 7.2, 3.6, 'ok', 15, 0.4, 12],
    ['→ đáp án 1 ✔', 0, 9.8, 0, 'ok', 6, 7.5, 12]
  ]);
  return {
    cam: [-8, 10, 21, 0, 1.2, 3.6], zf: 0.74, dur: 12,
    update(t) {
      tl.userData.set(t < 5 ? 0 : 2);
      follow(m, [[0, -18, 4.8], [4, 1.8, 4.8], [5.4, 1.8, 4.8], [12, 22, 4.8]], t, 0, true);
      follow(c, [[0, 24, -3.6], [12, -24, -3.6]], t, 0, false); c.rotation.y = -PI / 2;
      k.upd(t);
    }
  };
};

/* --- 192: Đã uống rượu bia thì KHÔNG lái xe --- */
S[192] = g => {
  env(g, { theme: 4 }); dashX(g, 0, -60, 60, 0xffffff, 5, 2.6);
  /* Bàn quán ven hè + chai bia gạch chéo */
  box(g, 2.2, 0.85, 1.4, 0x78350f, -6, 0.42, 9.6);
  cyl(g, 0.12, 0.12, 0.5, 0x15803d, -6, 1.1, 9.6);
  const xm = xmark(g, -6, 9.6, 2.3);
  const soberCar = car(0x2563eb); g.add(soberCar);
  const parked = car(0xfacc15); parked.position.set(8, 0, 6.0); parked.rotation.y = PI / 2; g.add(parked);
  const k = kit(g);
  lines(k, [
    ['Đi bên phải đúng làn, dừng đỗ đúng nơi quy định; ĐÃ UỐNG RƯỢU BIA THÌ KHÔNG LÁI XE ✔', 0, 7.2, 3.6, 'ok', 15, 0.4, 12],
    ['→ đáp án 1 ✔', 0, 9.8, 0, 'ok', 6, 7.5, 12]
  ]);
  return {
    cam: [-7, 10.5, 22, 0, 1.2, 4], zf: 0.74, dur: 12,
    update(t) { xm.visible = true; R(soberCar, 0, 12, -22, 22, 3.4, t); k.upd(t); }
  };
};

/* --- 193: Văn hóa sử dụng còi xe (khu vực bệnh viện / đông dân cư) --- */
S[193] = g => {
  env(g, { theme: 0 }); dashX(g, 0, -60, 60, 0xffffff, 5, 2.6);
  K.building(g, 4, -15, 14, 10, 8, 0xf8fafc);
  board(g, '+ BỆNH VIỆN', 4, 8.6, -10.8, 6.8, 1.3, '#15803d', '#ffffff');
  const good = car(0x2563eb), noisy = car(0xdc2626); g.add(good, noisy);
  const waves = [0, 1, 2].map(() => {
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.05, 6, 24), bas(0xef4444, { transparent: true }));
    r.rotation.y = PI / 2; g.add(r); return r;
  });
  const xm = xmark(g, 0, 3.6, 4.6);
  const k = kit(g);
  lines(k, [
    ['Văn hóa dùng còi: chỉ bấm khi THẬT CẦN THIẾT, đúng âm lượng; KHÔNG bấm liên tục, kéo dài ✔', 0, 7.2, 3.6, 'ok', 15, 0.4, 12],
    ['→ đáp án 1 ✔', 0, 9.8, 0, 'ok', 6, 7.5, 12]
  ]);
  return {
    cam: [-8, 11, 23, 2, 1.4, 1], zf: 0.74, dur: 12,
    update(t) {
      R(good, 0, 12, -10, 22, 3.6, t);
      R(noisy, 0, 12, -24, 8, 3.6, t);
      waves.forEach((w, i) => {
        const u = (t * 1.8 + i / 3) % 1;
        w.position.set(noisy.position.x + 2.3 + u * 1.4, 1.2, 3.6);
        w.scale.setScalar(0.5 + u * 2.5);
        w.material.opacity = (1 - u) * 0.85;
      });
      xm.visible = !!window.__REV && t > 2.5; xm.position.set(noisy.position.x, 4.6, 3.6);
      k.upd(t);
    }
  };
};

/* --- 194–200: Ứng xử tai nạn, sơ cứu, nhường người đi bộ & ùn tắc --- */
const crash = (g) => { road(g); const a = car(0xd23b2f), b = car(0x3b82f6); a.position.set(-1, 0, 3.6); a.rotation.y = PI / 2 + 0.3; b.position.set(2.2, 0, 4.4); b.rotation.y = PI / 2 - 0.4; g.add(a, b); const v = person(0xd04a2a); v.rotation.x = -PI / 2; v.position.set(-0.5, 0.28, 6.4); g.add(v); cone(g, -6, 3.6); cone(g, -8, 3.6); return { a, b, v }; };
S[194] = g => { crash(g); const k = kit(g); const p = police(), d = person(0x2a7bd0); g.add(p, d); const pc = policeCar(); g.add(pc);
  lines(k, [['Gây tai nạn: ① dừng ngay, cảnh báo nguy hiểm, giữ hiện trường, cứu người, báo Công an/y tế ⚠', -2, 6.8, 3.6, 'warn', 15, 0.3, 5], ['② ở lại hiện trường đến khi Công an đến; ③ cung cấp thông tin ✔ → đáp án 4', 0, 6.8, 3.6, 'ok', 15, 5, 12]]);
  return { cam: [-6, 10, 22, 0, 0.5, 4], zf: 0.7, dur: 12, update(t) { d.position.set(-3, 0, 6); d.rotation.y = PI; pc.visible = p.visible = t > 5; R(pc, 5, 9, -12, 4, 8.2, t); flash(pc, t); p.position.set(3.5, 0, 6.5); k.upd(t); } }; };
S[195] = g => { crash(g); const k = kit(g); const h = person(0x2a7bd0); g.add(h);
  lines(k, [['Người có mặt tại nơi xảy ra tai nạn ⚠', -2, 6.8, 3.6, 'info', 11, 0.3, 4], ['Giúp đỡ, cứu chữa kịp thời; báo ngay Công an, y tế, UBND gần nhất; bảo vệ hiện trường ✔ → đáp án 1', 0, 6.8, 3.6, 'ok', 15, 4, 12]]);
  return { cam: [-6, 10, 22, 0, 0.5, 4], zf: 0.7, dur: 12, update(t) { h.position.set(lerp(-6, -1.2, seg(t, 0, 3)), 0, 6.8); h.rotation.y = PI / 2; walk(h, t); k.upd(t); } }; };
S[196] = g => {
  road(g);
  const k = kit(g);
  /* Safe roadside rescue perimeter: hazard car back, safety cones, rescue mat & medical kit */
  const aidCar = car(0xf8fafc); aidCar.position.set(-7.6, 0, 4.4); aidCar.rotation.y = PI / 2; g.add(aidCar);
  cone(g, -4.4, 3.2); cone(g, -3.2, 5.2); cone(g, 3.2, 4.4);
  /* Clean teal first-aid mat + white-and-red medical kit beside victim */
  rbox(g, 2.55, 0.05, 1.65, 0x0f766e, -0.1, 0.055, 4.15, 0.02);
  rbox(g, 0.44, 0.24, 0.30, 0xf8fafc, -1.55, 0.16, 4.65, 0.03);
  box(g, 0.18, 0.05, 0.04, 0xdc2626, -1.55, 0.18, 4.81);
  box(g, 0.05, 0.16, 0.04, 0xdc2626, -1.55, 0.18, 4.81);

  /* Victim lying flat face-up (nằm ngửa) along X axis on mat: head at -X (-0.95), sternum at x=-0.38, feet at +X (+0.82) */
  const vWrap = new THREE.Group();
  vWrap.position.set(0.82, 0.20, 3.82);
  vWrap.rotation.y = PI / 2;
  const v = person(0xe05a3a, { pants: 0x334155 });
  v.rotation.x = -PI / 2;
  v.userData.armL.rotation.z = 0.16;
  v.userData.armR.rotation.z = -0.16;
  vWrap.add(v);
  g.add(vWrap);

  /* Dedicated anatomically accurate KNEELING RESCUER beside victim's chest (z = 4.64, facing -Z toward sternum!) */
  const rescuer = new THREE.Group();
  rescuer.position.set(-0.38, 0.08, 4.66);
  g.add(rescuer);
  const shirtM = M(0x2563eb, 0.72), pantsM = M(0x1e293b, 0.78), skinM = M(0xf0c29e, 0.65), shoeM = M(0x181a20, 0.8), hairM = M(0x1c1917, 0.85);
  /* Kneeling legs: shins & shoes resting flat on mat behind knees, thighs angled up from knees to hips */
  [-0.15, 0.15].forEach(lx => {
    /* Shins flat on mat pointing +Z */
    cyl(rescuer, 0.068, 0.055, 0.44, 0x1e293b, lx, 0.075, 0.02, PI / 2, 0, pantsM, 10);
    rbox(rescuer, 0.12, 0.14, 0.18, 0x181a20, lx, 0.08, 0.28, 0.03, shoeM);
    /* Knees touching mat at z = -0.20 */
    sph(rescuer, 0.076, 0x1e293b, lx, 0.085, -0.20, pantsM);
    /* Thighs rising steeply from knees (z=-0.20, y=0.09) to hips (z=+0.02, y=0.48) */
    cyl(rescuer, 0.084, 0.072, 0.45, 0x1e293b, lx, 0.29, -0.09, 0.48, 0, pantsM, 12);
  });
  /* Pelvis anchored at (0, 0.50, 0.02) */
  cyl(rescuer, 0.185, 0.195, 0.18, 0x1e293b, 0, 0.50, 0.02, 0, 0, pantsM, 14);
  /* Upper torso + head + locked vertical CPR arms hinged cleanly at hips so press motion is strictly vertical onto sternum! */
  const cprPivot = new THREE.Group();
  cprPivot.position.set(0, 0.52, 0.0);
  rescuer.add(cprPivot);
  /* Torso leaned forward over victim's sternum */
  const torsoGrp = new THREE.Group();
  torsoGrp.rotation.x = -0.78; /* leans -Z toward victim's chest */
  cprPivot.add(torsoGrp);
  const torsoM = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.58, 16), shirtM);
  torsoM.scale.set(1.06, 1, 0.66); torsoM.position.set(0, 0.30, 0); torsoM.castShadow = true; torsoGrp.add(torsoM);
  const shldM = new THREE.Mesh(new THREE.SphereGeometry(0.23, 14, 10), shirtM);
  shldM.scale.set(1.22, 0.42, 0.68); shldM.position.set(0, 0.56, 0); torsoGrp.add(shldM);
  cyl(torsoGrp, 0.056, 0.066, 0.11, 0xf0c29e, 0, 0.68, 0, 0, 0, skinM, 12);
  const rHead = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 14), skinM);
  rHead.scale.set(0.92, 1.08, 0.98); rHead.position.set(0, 0.82, -0.02); rHead.castShadow = true; torsoGrp.add(rHead);
  const rHair = new THREE.Mesh(new THREE.SphereGeometry(0.156, 14, 10, 0, PI * 2, 0, PI * 0.58), hairM);
  rHair.position.set(0, 0.84, 0.01); torsoGrp.add(rHair);

  /* Two straight, locked CPR arms dropping vertically from shoulders (~y=0.92, z=-0.42) directly onto victim sternum (y=0.28, z=-0.84) */
  const mkLimb = (par, p0, p1, r0, r1, mat) => {
    const a = new THREE.Vector3(...p0), b = new THREE.Vector3(...p1);
    const d = b.clone().sub(a), len = d.length();
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, len, 10), mat);
    m.position.copy(a).addScaledVector(d, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    m.castShadow = true; par.add(m); return m;
  };
  const armsGrp = new THREE.Group();
  cprPivot.add(armsGrp);
  const handPos = [0, -0.22, -0.82]; /* directly over victim sternum at world (-0.38, 0.38, 3.84) */
  [-0.25, 0.25].forEach(sx => {
    const sh = [sx, 0.38, -0.40];
    const el = [sx * 0.52, 0.08, -0.62];
    sph(armsGrp, 0.068, 0x2563eb, sh[0], sh[1], sh[2], shirtM);
    mkLimb(armsGrp, sh, el, 0.062, 0.052, shirtM);
    sph(armsGrp, 0.050, 0xf0c29e, el[0], el[1], el[2], skinM);
    mkLimb(armsGrp, el, handPos, 0.048, 0.040, skinM);
  });
  /* Interlocked hands resting squarely on the center of the sternum */
  rbox(armsGrp, 0.14, 0.06, 0.11, 0xf0c29e, handPos[0], handPos[1], handPos[2], 0.02, skinM);

  /* Clean visual cues: sky-blue airway ring (Phase 1) + green compression rhythm ring on sternum (Phase 2) */
  const airRing = K.ring(g, -0.92, 3.82, 0.32, 0x38bdf8, 0.14);
  const cprRing = K.ring(g, -0.38, 3.82, 0.28, 0x22c55e, 0.14);
  cprRing.visible = false;

  lines(k, [
    ['Bước 1: Đặt nạn nhân NẰM NGỬA, khai thông đường thở (ngửa đầu nâng cằm) ✔', -0.2, 3.6, 3.8, 'info', 13, 0.3, 4.3],
    ['Bước 2: Quỳ bên cạnh, ấn ép tim ngoài lồng ngực nhịp đều (~100–120 lần/phút) ✔', -0.2, 3.6, 3.8, 'ok', 13, 4.4, 12],
    ['→ đáp án 1: Nằm ngửa, khai thông đường thở & hô hấp nhân tạo ✔', 0, 5.2, 3.8, 'ok', 12, 8.6, 12]
  ]);
  return {
    cam: [-2.6, 4.2, 8.8, -0.3, 0.55, 3.9], zf: 0.78, dur: 12,
    update(t) {
      blink(aidCar, 'B', t);
      if (t < 4.2) {
        /* Phase 1: Rescuer gently checks/opens victim airway near head */
        rescuer.position.x = lerp(-0.74, -0.68, Math.sin(t * 2.2) * 0.5 + 0.5);
        cprPivot.position.y = 0.54 + Math.sin(t * 2.0) * 0.015;
        cprPivot.rotation.x = -0.05;
        airRing.visible = true;
        airRing.scale.setScalar(0.9 + Math.sin(t * 4) * 0.12);
        cprRing.visible = false;
      } else {
        /* Phase 2: Smooth shift beside sternum & crisp vertical CPR chest compressions (~105 bpm) */
        const blend = ss(Math.min(1, (t - 4.2) / 0.55));
        rescuer.position.x = lerp(-0.71, -0.38, blend);
        const cyc = (t - 4.2) * 11.0; /* ~105 compressions/min */
        const press = blend * Math.pow(0.5 - 0.5 * Math.cos(cyc), 1.6);
        /* Vertical downward press from shoulders onto sternum (6 cm stroke) */
        cprPivot.position.y = 0.52 - press * 0.075;
        cprPivot.rotation.x = -press * 0.09;
        airRing.visible = false;
        cprRing.visible = true;
        cprRing.scale.setScalar(0.85 + press * 0.35);
      }
      k.upd(t);
    }
  };
};
S[197] = g => {
  const { a } = crash(g);
  const xm = xmark(g, 0, 3.6, 4.8);
  const pc = policeCar(); g.add(pc);
  const k = kit(g);
  lines(k, [
    ['Bỏ trốn sau khi gây tai nạn / cố ý KHÔNG cứu giúp người bị nạn: BỊ NGHIÊM CẤM ✘', 0, 7.2, 3.6, 'no', 15, 0.4, 12],
    ['→ đáp án 3: bị nghiêm cấm ✔', 0, 9.8, 0, 'ok', 9, 7.5, 12]
  ]);
  return {
    cam: [-6, 10.5, 22, 2, 0.8, 4], zf: 0.72, dur: 12,
    update(t) {
      follow(a, [[0, -1.6, 3.0], [1.6, -1.6, 3.0], [3.2, 0.4, 0.2], [5.4, 6.0, 0.6], [7.8, 13.5, 2.2], [12, 13.5, 2.2]], t, 0, true);
      pc.visible = t > 4.5; follow(pc, [[4.5, -16, 0.6], [8.8, 6.8, 1.6], [12, 6.8, 1.6]], t, 0, true); flash(pc, t);
      xm.visible = !!window.__REV && t > 2.5; xm.position.set(a.position.x, 4.8, a.position.z);
      k.upd(t);
    }
  };
};
S[198] = g => { road(g); K.zebra(g, 0, -7.0, 7.0, 2.8); mark(g, -2.6, 3.6, 0.5, 7, 0xffffff, 0.04); const k = kit(g); const c = car(0x3b82f6), p = person(0x2a7bd0); g.add(c, p);
  lines(k, [['Người đi bộ đang sang đường trên vạch kẻ ⚠', 4, 6.4, 3.6, 'info', 11, 0.3, 4], ['GIẢM tốc độ và NHƯỜNG đường ✔ → đáp án 1', -4, 6.4, 3.6, 'ok', 11, 4, 12]]);
  return { cam: [-6, 10, 22, 0, 1, 3], zf: 0.7, dur: 12, update(t) { follow(c, [[0, -16, 3.6], [3.2, -5.4, 3.6], [8.8, -5.4, 3.6], [12, 14, 3.6]], t, 0, true); p.position.set(0, 0, lerp(-6.5, 8, seg(t, 1.5, 8.5))); p.rotation.y = 0; walk(p, t, t > 1.5 && t < 8.5 ? 5 : 0); c.userData.brake && c.userData.brake.forEach(b => b.visible = t > 2 && t < 8.8); k.upd(t); } }; };
S[199] = g => { crash(g); const k = kit(g); const c = car(0x2a9d4a), h = person(0x2a7bd0); g.add(c, h);
  lines(k, [['Gặp tai nạn giao thông ⚠', -4, 6.8, 3.6, 'info', 10, 0.3, 4], ['DỪNG xe, hỗ trợ nạn nhân, báo cơ quan chức năng ✔ → đáp án 2', 0, 6.8, 3.6, 'ok', 14, 4, 12]]);
  return { cam: [-6, 10, 22, 0, 0.5, 4], zf: 0.7, dur: 12, update(t) { follow(c, [[0, -16, 5.8], [3, -10, 5.8], [12, -10, 5.8]], t, 0, true); h.visible = t > 3.5; h.position.set(lerp(-8, -1.5, seg(t, 3.5, 6)), 0, 6.8); h.rotation.y = PI / 2; walk(h, t, t > 3.5 && t < 6 ? 4 : 0); k.upd(t); } }; };
S[200] = g => { road(g); const k = kit(g); [-12, -6, 0, 6, 12].map((x, i) => { const c = car([0x3b82f6, 0xd23b2f, 0xf2b01e][i % 3]); c.position.set(x, 0, 3.6); c.rotation.y = PI / 2; g.add(c); return c; }); const m = moto({ rider: 0xd0432a }); g.add(m); const po = K.police(); po.position.set(7, 0, 8.2); g.add(po);
  lines(k, [['Ùn tắc trong khu đông dân cư ⚠', -4, 6.4, 3.6, 'warn', 10, 0.3, 4], ['Kiên nhẫn chờ, tuân thủ hiệu lệnh, đi đúng phần đường bên phải; KHÔNG lấn làn ngược chiều, KHÔNG lên vỉa hè ✔ → đáp án 3', 0, 6.4, 5.6, 'ok', 16, 4, 12]]);
  return { cam: [-6, 11, 22, 0, 1, 3], zf: 0.7, dur: 12, update(t) { follow(m, [[0, -15, 5.8], [12, -3, 5.8]], t, 0, true); k.upd(t); } }; };
