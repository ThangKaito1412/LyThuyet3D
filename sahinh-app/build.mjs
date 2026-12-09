import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const require = createRequire(import.meta.url);

const theoryNodeModules = path.resolve(__dirname, '../cau-1-600-glass/node_modules');
const esbuild = require(path.join(theoryNodeModules, 'esbuild'));

const outDir = path.resolve(__dirname, '../cau-1-600-glass/sahinh');
fs.mkdirSync(outDir, { recursive: true });

async function runBuild() {
  const startMs = Date.now();

  await esbuild.build({
    entryPoints: [path.join(__dirname, 'src/main.ts')],
    outfile: path.join(outDir, 'app.js'),
    bundle: true,
    format: 'esm',
    target: ['es2020'],
    minify: true,
    sourcemap: false,
    nodePaths: [theoryNodeModules],
    define: {
      'process.env.NODE_ENV': '"production"',
    },
    logLevel: 'info',
  });

  await esbuild.build({
    entryPoints: [path.join(__dirname, 'styles/main.css')],
    outfile: path.join(outDir, 'app.css'),
    bundle: true,
    minify: true,
    logLevel: 'info',
  });

  const jsHash = crypto
    .createHash('sha1')
    .update(fs.readFileSync(path.join(outDir, 'app.js')))
    .digest('hex')
    .slice(0, 10);
  const cssHash = crypto
    .createHash('sha1')
    .update(fs.readFileSync(path.join(outDir, 'app.css')))
    .digest('hex')
    .slice(0, 10);

  const rawHtml = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  const stampedHtml = rawHtml
    .replace('./app.css', `./app.css?v=${cssHash}`)
    .replace('./app.js', `./app.js?v=${jsHash}`);
  fs.writeFileSync(path.join(outDir, 'index.html'), stampedHtml, 'utf8');

  const files = ['index.html', 'app.css', 'app.js'];
  let totalBytes = 0;
  for (const f of files) {
    const stat = fs.statSync(path.join(outDir, f));
    totalBytes += stat.size;
    console.log(`  - sahinh/${f}: ${(stat.size / 1024).toFixed(1)} KB`);
  }
  console.log(
    `Build sahinh-app hoan tat trong ${Date.now() - startMs} ms (tong ${(totalBytes / 1024).toFixed(1)} KB, v=${jsHash} -> ${outDir})`,
  );
}

runBuild().catch((err) => {
  console.error('Build sahinh-app that bai:', err);
  process.exit(1);
});
