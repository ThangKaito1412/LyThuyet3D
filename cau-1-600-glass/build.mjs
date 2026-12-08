// Tạo hai bản (Windows/macOS/Linux):
//   index.html   bản web: cần img/ và assets/ đi kèm, ảnh chỉ tải khi cần
//   offline.html bản một file ~14 MB, chứa đủ mọi thứ
// Ở bản offline, thứ tự trong file quyết định thứ tự tải: app -> ảnh nền -> ảnh biển báo -> từng ảnh đề.
// Nhờ vậy mạng chậm vẫn mở được app sau vài trăm KB, không phải đợi đủ ~14 MB.
import { build } from 'esbuild';
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
process.chdir(fileURLToPath(new URL('.', import.meta.url)));

// Ảnh đề lấy thẳng từ img/. Không cần chạy gen50.py: bảng chia chương trong đó đã cũ, chạy lại sẽ ghi đè sai src/data50.js
if (!existsSync('img')) { console.error('Thiếu thư mục img/: hãy giải nén assets/img.zip trước.'); process.exit(1); }
const nums = readdirSync('img').filter(f => /^\d+\.jpg$/.test(f)).map(f => parseInt(f)).sort((a, b) => a - b);
const b64 = f => readFileSync(f).toString('base64');

// Tách mảng ảnh biển báo (IM) khỏi mã chạy app; src/signdata.js giữ nguyên
let signs = '';
const splitSigns = { name: 'split-signs', setup(b) {
  b.onLoad({ filter: /signdata\.js$/ }, a => {
    const s = readFileSync(a.path, 'utf8'), k = 'export const IM=', i = s.indexOf(k);
    if (i < 0) throw new Error('Không tìm thấy "' + k + '" trong signdata.js');
    signs = s.slice(i + k.length).trim().replace(/;$/, '');
    return { contents: s.slice(0, i) + 'export const IM=window.__SIGN;', loader: 'js' };
  });
} };
await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', outfile: 'dist.js', logLevel: 'warning', plugins: [splitSigns] });
if (JSON.parse(signs).length < 1) throw new Error('Thiếu ảnh biển báo');

const esc = s => s.replace(/<\/script/gi, '<\\/script');
const makeBg = web => {
const bg = (sel, f) => `${sel}{background-image:url(${web ? `assets/bg/${f}.webp` : 'data:image/webp;base64,' + b64('assets/bg/' + f + '.webp')})}`;
const L = ':root[data-th=light] #bg::before';
return '<style>#bg::before{animation:bgin .6s}' +
  '@media (orientation:landscape){' + bg('#bg::before', 'ngang-toi') + bg(L, 'ngang-sang') + '}' +
  '@media (orientation:portrait){' + bg('#bg::before', 'doc-toi') + bg(L, 'doc-sang') + '}</style>';
};
const signJs = `__SIGN.push(...${signs})`;
writeFileSync('assets/signs.js', signJs);
const ver = createHash('sha1').update(signJs).digest('hex').slice(0, 8); // đổi ảnh biển báo thì trình duyệt tự tải bản mới
const app = `<script>${esc(readFileSync('dist.js', 'utf8'))}</script>`;
const data0 = `window.__SIGN=[];window.__IMG={};window.__IMGN=${JSON.stringify(nums)};`;

function computeSrcHash() {
  const h = createHash('sha1');
  for (const f of ['template.html', 'build.mjs']) {
    if (existsSync(f)) { h.update(f); h.update(readFileSync(f)); }
  }
  if (existsSync('src')) {
    for (const f of readdirSync('src').sort()) {
      const p = `src/${f}`;
      h.update(p);
      h.update(readFileSync(p));
    }
  }
  return h.digest('hex').slice(0, 12);
}
const srcHash = computeSrcHash();
const webOnly = process.argv.includes('--web-only');

function write(file, parts) {
  let html = readFileSync('template.html', 'utf8');
  for (const [k, v] of Object.entries(parts)) {
    if (html.split(k).length !== 2) throw new Error('template.html phải có đúng một ' + k);
    html = html.replace(k, () => v);
  }
  writeFileSync(file, html);
  console.log(`${file}: ${(html.length / 1048576).toFixed(1)} MB`);
}
write('index.html', {
  '<!--DATA0-->': `<!--SRC_HASH:${srcHash}--><script>${data0}window.__WEB={img:'img/',signs:'assets/signs.js?v=${ver}'}</script>`,
  '<!--BUNDLE-->': app, '<!--BG-->': makeBg(true), '<!--SIGNS-->': '', '<!--IMGS-->': ''
});
if (!webOnly) {
  write('offline.html', {
    '<!--DATA0-->': `<!--SRC_HASH:${srcHash}--><script>${data0}</script>`,
    '<!--BUNDLE-->': app, '<!--BG-->': makeBg(false), '<!--SIGNS-->': `<script>${signJs}</script>`,
    '<!--IMGS-->': nums.map(n => `<script>__IMG[${n}]="data:image/jpeg;base64,${b64(`img/${n}.jpg`)}"</script>`).join('\n')
  });
}
