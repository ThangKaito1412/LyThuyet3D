import * as K from './kit.js';
import { IM } from './signdata.js';

const { THREE, PI, cyl, box } = K;

/* Danh mục biển báo QCVN 41:2019 ảnh thật từ bộ đề gốc (src/signdata.js -> IM[]) */
export const REAL_SIGNS = {
  /* Biển báo cấm */
  noCar: { img: 0, dim: [194, 197] },          // P.103a Cấm ô tô
  noBusTruck: { img: 1, dim: [195, 196] },     // P.107 Cấm ô tô khách và tải
  noTrailer: { img: 2, dim: [194, 195] },      // P.108 Cấm ô tô kéo rơ moóc
  noMoto: { img: 6, dim: [194, 194] },         // P.104 Cấm mô tô
  noTruck: { img: 7, dim: [195, 194] },        // P.106a Cấm ô tô tải
  noTractor: { img: 8, dim: [198, 194] },      // P.109 Cấm máy kéo
  noLeft: { img: 28, dim: [194, 195] },        // P.123a Cấm rẽ trái
  noUturn: { img: 29, dim: [195, 195] },       // P.124a Cấm quay đầu
  noLeftUturn: { img: 36, dim: [197, 200] },   // P.124c Cấm rẽ trái và quay đầu xe
  noRight: { img: 32, dim: [194, 198] },       // P.123b Cấm rẽ phải
  noRoad: { img: 47, dim: [197, 199] },        // P.101 Đường cấm
  noEntry: { img: 48, dim: [196, 194] },       // P.102 Cấm đi ngược chiều
  noPark: { img: 49, dim: [196, 195] },        // P.131a Cấm đỗ xe
  noStopPark: { img: 93, dim: [149, 146], cropH: 146 }, // P.130 Cấm dừng xe và đỗ xe (cắt phần biển tròn thật)
  stop: { img: 54, dim: [147, 145] },          // R.122 STOP
  noLam: { img: 61, dim: [144, 149] },         // P.103c/xe lam 3 bánh
  noXichLoMay: { img: 62, dim: [154, 144] },   // Cấm xe xích lô máy
  noXichLo: { img: 63, dim: [145, 141] },      // Cấm xe xích lô
  noHorn500: { img: 81, dim: [155, 209] },     // Cấm bóp còi + biển phụ 500m
  gap800: { img: 91, dim: [149, 217] },        // Cự ly tối thiểu + biển phụ ↑800m↑
  gap200: { img: 92, dim: [150, 217] },        // Cự ly tối thiểu + biển phụ 200m
  noBus: { img: 95, dim: [149, 147] },         // P.107a Cấm ô tô khách
  max50: { img: 102, dim: [156, 161] },        // P.127 Tốc độ tối đa 50 km/h
  min60: { img: 101, dim: [180, 174] },        // R.306 Tốc độ tối thiểu 60 km/h

  /* Biển khu đông dân cư & cao tốc */
  urbanStart: { img: 99, dim: [116, 95] },     // R.420 Bắt đầu khu đông dân cư
  urbanEnd: { img: 100, dim: [117, 96] },      // R.421 Hết khu đông dân cư
  hwLanes: { img: 108, dim: [182, 160] },      // Cao tốc phân làn 120 / 60
  laneSpeed3: { img: 232, dim: [221, 234] },   // Tốc độ tối đa theo làn 80-60-50

  /* Biển nguy hiểm & ưu tiên */
  warnGen: { img: 107, dim: [156, 155] },      // W.245 / cảnh báo nguy hiểm
  crossNoPri: { img: 145, dim: [169, 149] },   // W.207a Giao nhau đường không ưu tiên
  give: { img: 146, dim: [168, 149] },         // W.208 Giao nhau đường ưu tiên (nhường đường)
  prioRoad: { img: 147, dim: [148, 148] },     // I.401 Bắt đầu đường ưu tiên
  crossEqual: { img: 154, dim: [167, 146] },   // W.205a Giao nhau cùng cấp
  narrowYield: { img: 161, dim: [149, 149] },  // P.132 Nhường đường qua đường hẹp
  narrowPri: { img: 162, dim: [149, 149] },    // I.406 Được ưu tiên qua đường hẹp
  railBarrier: { img: 116, dim: [169, 159] },  // W.210 Giao nhau đường sắt có rào chắn
  noBike: { img: 114, dim: [149, 149] },       // P.110a Cấm xe đạp
  bikePath: { img: 284, dim: [148, 159] },     // R.305 Đường dành cho xe thô sơ

  /* Biển hiệu lệnh R.301 & vòng xuyến */
  dirS: { img: 241, dim: [150, 148] },         // R.301a Đi thẳng
  dirT: { img: 242, dim: [149, 147] },         // R.301h Rẽ trái hoặc phải
  dirL: { img: 254, dim: [148, 149] },         // R.301e Rẽ trái
  dirR: { img: 254, dim: [148, 149], mirrorX: true }, // R.301d Rẽ phải (ảnh thật lật đối xứng ngang)
  dirLR: { img: 255, dim: [149, 159] },        // R.301h Rẽ trái hoặc phải (sau ngã 3, 4)
  dirSL: { img: 256, dim: [149, 149] },        // R.301f Đi thẳng hoặc rẽ trái
  dirSR: { img: 259, dim: [148, 159] },        // R.301g Đi thẳng hoặc rẽ phải
  round: { img: 289, dim: [109, 109] },        // R.303 Giao nhau chạy theo vòng xuyến

  /* Biển chỉ dẫn ô tô / ô tô con / đỗ xe */
  carRoad: { img: 307, dim: [116, 152] },      // I.403a Đường dành cho ô tô
  carOnlyRoad: { img: 308, dim: [115, 151] },  // Đường dành cho ô tô con
  laneBus: { img: 303, dim: [117, 151] },      // R.412a Làn dành riêng ô tô khách
  laneCar: { img: 304, dim: [115, 151] },      // R.412b Làn dành riêng ô tô con
  laneTruck: { img: 305, dim: [116, 152] },    // R.412c Làn dành riêng ô tô tải
  laneMoto: { img: 306, dim: [117, 152] },     // R.412d Làn dành riêng mô tô
  parkInfo: { img: 285, dim: [149, 159] },     // I.408/P Nơi đỗ xe
};

const TEX_SIZE = 256;
const _canvasCache = new Map();

/* Các ảnh biển chữ X giao nhau đường sắt W.211b (nền trong suốt giữa các cánh là đúng thiết kế, không lấp kín) */
const XCROSS_IMGS = new Set([124, 127, 134, 135, 136, 137]);

/**
 * Xử lý vá nền trắng cho các vùng trong suốt BÊN TRONG mặt biển (lỗi cắt nền khiến mũi tên / vạch trắng
 * bị nhìn xuyên qua, ví dụ câu 432, 440, 441, 442 biển 2, câu 469, 470...) mà vẫn giữ nguyên nền trong suốt bên ngoài viền biển.
 */
function fillInteriorHoles(ctx, W, H, imgIdx = -1) {
  const imgData = ctx.getImageData(0, 0, W, H);
  const d = imgData.data;
  const total = W * H;
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0, tail = 0;

  const isBg = idx => d[idx * 4 + 3] < 160;
  const enqueue = idx => {
    if (!visited[idx] && isBg(idx)) {
      visited[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < W; x++) {
    enqueue(x);
    enqueue((H - 1) * W + x);
  }
  for (let y = 1; y < H - 1; y++) {
    enqueue(y * W);
    enqueue(y * W + (W - 1));
  }

  while (head < tail) {
    const cur = queue[head++];
    const x = cur % W, y = (cur - x) / W;
    if (x > 0) enqueue(cur - 1);
    if (x < W - 1) enqueue(cur + 1);
    if (y > 0) enqueue(cur - W);
    if (y < H - 1) enqueue(cur + W);
  }

  const paintWhite = idx => {
    const a = d[idx * 4 + 3];
    if (a < 250) {
      const k = a / 255;
      d[idx * 4] = Math.round(d[idx * 4] * k + 255 * (1 - k));
      d[idx * 4 + 1] = Math.round(d[idx * 4 + 1] * k + 255 * (1 - k));
      d[idx * 4 + 2] = Math.round(d[idx * 4 + 2] * k + 255 * (1 - k));
      d[idx * 4 + 3] = 255;
      return true;
    }
    return false;
  };

  let fixed = false;
  /* Bước 1: Vá tất cả lỗ trong suốt khép kín bên trong mặt biển */
  for (let i = 0; i < total; i++) {
    if (!visited[i] && paintWhite(i)) fixed = true;
  }

  /* Bước 2: Vá các khe mũi tên / vạch trắng chạm sát mép biển (nơi BFS từ viền ngoài bị rò vào bên trong) */
  if (!XCROSS_IMGS.has(imgIdx)) {
    let bx0 = W, by0 = H, bx1 = -1, by1 = -1;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (d[(y * W + x) * 4 + 3] >= 160) {
          if (x < bx0) bx0 = x;
          if (x > bx1) bx1 = x;
          if (y < by0) by0 = y;
          if (y > by1) by1 = y;
        }
      }
    }
    const bw = bx1 - bx0 + 1, bh = by1 - by0 + 1;
    if (bw > 24 && bh > 24) {
      const ix = Math.max(2, Math.round(bw * 0.08));
      const iy = Math.max(2, Math.round(bh * 0.08));
      const isOp = (x, y) => x >= 0 && x < W && y >= 0 && y < H && d[(y * W + x) * 4 + 3] >= 160;
      const cOp = [
        isOp(bx0 + ix, by0 + iy),
        isOp(bx1 - ix, by0 + iy),
        isOp(bx0 + ix, by1 - iy),
        isOp(bx1 - ix, by1 - iy)
      ].filter(Boolean).length;

      if (cOp >= 3) {
        /* Biển hình chữ nhật / hình vuông: lấp nền trắng đặc bên trong khung (chừa nhẹ 4 góc bo 5%) */
        const cr = Math.max(2, Math.min(bw, bh) * 0.05);
        for (let y = by0 + 1; y < by1; y++) {
          for (let x = bx0 + 1; x < bx1; x++) {
            const dxL = x - (bx0 + cr), dxR = (bx1 - cr) - x;
            const dyT = y - (by0 + cr), dyB = (by1 - cr) - y;
            if (dxL < 0 && dyT < 0 && dxL * dxL + dyT * dyT > cr * cr) continue;
            if (dxR < 0 && dyT < 0 && dxR * dxR + dyT * dyT > cr * cr) continue;
            if (dxL < 0 && dyB < 0 && dxL * dxL + dyB * dyB > cr * cr) continue;
            if (dxR < 0 && dyB < 0 && dxR * dxR + dyB * dyB > cr * cr) continue;
            if (paintWhite(y * W + x)) fixed = true;
          }
        }
      } else {
        const aspect = bw / bh;
        if (aspect >= 0.82 && aspect <= 1.22 && cOp <= 1) {
          const cx = (bx0 + bx1) / 2, cy = (by0 + by1) / 2;
          const rx = bw * 0.45, ry = bh * 0.45;
          let hits = 0;
          for (let a = 0; a < 36; a++) {
            const ang = (a * Math.PI * 2) / 36;
            const sx = Math.round(cx + Math.cos(ang) * rx);
            const sy = Math.round(cy + Math.sin(ang) * ry);
            if (isOp(sx, sy)) hits++;
          }
          if (hits >= 26) {
            /* Biển hình tròn (hiệu lệnh R.301h, biển cấm, biển tròn xanh): lấp nền trắng đặc bên trong đĩa tròn */
            const erx = bw * 0.485, ery = bh * 0.485;
            for (let y = by0; y <= by1; y++) {
              const ny = (y - cy) / ery;
              const ny2 = ny * ny;
              if (ny2 > 1) continue;
              for (let x = bx0; x <= bx1; x++) {
                const nx = (x - cx) / erx;
                if (nx * nx + ny2 <= 1 && paintWhite(y * W + x)) fixed = true;
              }
            }
          }
        }
      }
    }
  }

  if (fixed) ctx.putImageData(imgData, 0, 0);
}

/**
 * Tải texture biển báo ảnh thật từ IM[imgIdx] kèm xử lý chống nhìn xuyên qua lỗ trắng bên trong.
 * Lưu cache canvas cố định kích thước 256×256 (không bao giờ đổi width/height sau khi tạo CanvasTexture để tránh lỗi
 * WebGL2 texStorage2D) và trả về CanvasTexture mới cho mỗi scene để disposeScene() không phá hỏng cache.
 */
export function loadRealSignTex(imgIdx, opts = {}) {
  const mirrorX = !!opts.mirrorX;
  const cropH = opts.cropH || 0;
  const key = `${imgIdx}_${mirrorX ? 'mx' : 'n'}_${cropH}`;
  let entry = _canvasCache.get(key);

  if (!entry) {
    const canvas = document.createElement('canvas');
    canvas.width = TEX_SIZE;
    canvas.height = TEX_SIZE;
    entry = { canvas, loaded: false, listeners: new Set() };
    _canvasCache.set(key, entry);

    const paintSrc = src => {
      if (!src) return false;
      const im = new Image();
      im.onload = () => {
        const W = im.naturalWidth || im.width || 160;
        const fullH = im.naturalHeight || im.height || 160;
        const H = cropH > 0 ? Math.min(fullH, cropH) : fullH;
        const tmp = document.createElement('canvas');
        tmp.width = W;
        tmp.height = H;
        const tctx = tmp.getContext('2d', { willReadFrequently: true });
        tctx.clearRect(0, 0, W, H);
        if (mirrorX) {
          tctx.save();
          tctx.translate(W, 0);
          tctx.scale(-1, 1);
          tctx.drawImage(im, 0, 0, W, H, 0, 0, W, H);
          tctx.restore();
        } else {
          tctx.drawImage(im, 0, 0, W, H, 0, 0, W, H);
        }
        fillInteriorHoles(tctx, W, H, imgIdx);

        const ctx = entry.canvas.getContext('2d');
        ctx.clearRect(0, 0, TEX_SIZE, TEX_SIZE);
        ctx.drawImage(tmp, 0, 0, TEX_SIZE, TEX_SIZE);
        entry.loaded = true;
        entry.listeners.forEach(t => { t.needsUpdate = true; });
        entry.listeners.clear();
      };
      im.src = src;
      return true;
    };

    if (!paintSrc(IM && IM[imgIdx])) {
      let tries = 0;
      const poll = setInterval(() => {
        tries++;
        if (paintSrc(IM && IM[imgIdx]) || tries > 120) clearInterval(poll);
      }, 80);
    }
  }

  const tex = new THREE.CanvasTexture(entry.canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  if (entry.loaded) {
    tex.needsUpdate = true;
  } else {
    entry.listeners.add(tex);
  }
  return tex;
}

/**
 * Cắm biển báo QCVN 41 ảnh thật lên cột sọc đỏ-trắng chuẩn 3D.
 * @param {THREE.Group} g Nhóm cha
 * @param {string|object} spec Key trong REAL_SIGNS hoặc { img, dim, mirrorX }
 * @param {number} x Tọa độ X
 * @param {number} z Tọa độ Z
 * @param {object} opts { rotY, maxW, maxH, poleH, base, scale }
 */
export function plantRealSign(g, spec, x, z, opts = {}) {
  const s = typeof spec === 'string' ? REAL_SIGNS[spec] : spec;
  if (!s) return null;
  const [dw, dh] = s.dim || [150, 150];
  const maxW = opts.maxW ?? 2.15;
  const maxH = opts.maxH ?? 2.35;
  const sc = Math.min(maxW / dw, maxH / dh) * (opts.scale ?? 1);
  const wid = dw * sc, ht = dh * sc;
  const poleH = opts.poleH ?? 2.35;
  const py = poleH + ht / 2;

  const t = loadRealSignTex(s.img, { mirrorX: !!s.mirrorX, cropH: s.cropH || 0 });
  const root = new THREE.Group();
  root.position.set(x, 0, z);
  root.rotation.y = opts.rotY ?? 0;

  /* Cột biển sọc đỏ trắng cắm xuống nền */
  const hPole = py - ht * 0.14;
  const segs = 6, sh = hPole / segs;
  for (let i = 0; i < segs; i++) {
    cyl(root, 0.062, 0.062, sh + 0.01, i % 2 ? 0xf8fafc : 0xd32020, 0, sh * (i + 0.5), -0.06);
  }
  cyl(root, 0.2, 0.25, 0.14, 0x94a3b8, 0, 0.07, -0.06);
  box(root, Math.min(0.4, wid * 0.45), 0.11, 0.05, 0x64748b, 0, py, -0.03);

  /* Mặt sau kim loại + mặt trước ảnh thật QCVN 41 */
  const bk = new THREE.Mesh(
    new THREE.PlaneGeometry(wid, ht),
    new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.45, color: 0x7c8490, metalness: 0.45, roughness: 0.55, side: THREE.DoubleSide })
  );
  bk.position.set(0, py, -0.02);
  root.add(bk);

  const front = new THREE.Mesh(
    new THREE.PlaneGeometry(wid, ht),
    new THREE.MeshBasicMaterial({ map: t, alphaTest: 0.45 })
  );
  front.position.set(0, py, 0.02);
  root.add(front);

  root.userData = { wid, ht, py, topY: py + ht / 2, front };
  g.add(root);
  return root;
}
