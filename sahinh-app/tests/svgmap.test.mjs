import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(__dirname, '..');
const require = createRequire(import.meta.url);
const esbuild = require(path.join(appRoot, '../cau-1-600-glass/node_modules/esbuild'));

const out = path.join(os.tmpdir(), `sahinh-svgmap-test-${Date.now()}.mjs`);
await esbuild.build({
  entryPoints: [path.join(appRoot, 'src/course/svgMap.ts')],
  outfile: out,
  bundle: true,
  format: 'esm',
  platform: 'node',
  logLevel: 'silent',
});
const m = await import(pathToFileURL(out).href);
const map = m.loadSvgMap();

// 11 bài đúng thứ tự đề xuất trong luat-sahinh.json
const order = ['xuat_phat', 'nguoi_di_bo', 'doc', 'vet_banh_vuong_goc', 'nga_tu', 'quanh_co', 'ghep_doc', 'duong_sat', 'doi_so', 'ghep_ngang', 'ket_thuc'];
assert.deepEqual(map.stations.map((s) => s.id), order);
assert.deepEqual(map.stations.map((s) => s.order), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);

// Mọi đa giác cỏ có >= 3 điểm và nằm trong hàng rào
const f = map.fenceBounds;
for (const g of map.grassPolygons) {
  assert.ok(g.outer.length >= 3, g.id);
  for (const p of g.outer) {
    assert.ok(p.x >= f.minX && p.x <= f.maxX && p.z >= f.minZ && p.z <= f.maxZ, `${g.id} ngoài rào`);
  }
}
// Quy mô sân ~ 125 x 94 m
assert.ok(Math.abs(f.maxX - f.minX - 124.8) < 1 && Math.abs(f.maxZ - f.minZ - 93.6) < 1);
// Đủ 4 lượt ngã tư, 4 đoạn chữ S, 4 vạch vệt bánh (E, C, D, B)
assert.equal(map.intersection.passes.length, 4);
assert.equal(map.sRoads.length, 4);
assert.deepEqual(map.wheelTracks.map((w) => w.lane).sort(), ['B', 'C', 'D', 'E']);
// Đường chữ S rộng >= 3,5 m (làn tối thiểu theo QCVN)
for (const r of map.sRoads) assert.ok(r.width >= 3.5, `${r.id} hẹp ${r.width}`);
// Hành lang Bắc–Nam giữa bài 11 và bài 4 rộng >= 6 m
const corridor = map.roads.find((r) => r.id === 'duong_doc_giua');
assert.ok(corridor && corridor.width >= 6);
// Tuyến tham chiếu đi qua đủ 11 bài
const seen = new Set(map.referenceRoute.map((r) => r.bai).filter(Boolean));
for (let i = 1; i <= 11; i++) assert.ok(seen.has(i), `tuyến thiếu bài ${i}`);
// Hàm đổi kiểu
assert.ok(m.svgRoadSurfaces(map).length >= 19);
assert.equal(m.svgGrassPolygons(map).length, map.grassPolygons.length);
console.log('svgmap OK:', map.grassPolygons.length, 'đảo cỏ,', map.roads.length, 'đường,', map.stations.length, 'bài');
