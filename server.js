const express = require('express');
const path = require('node:path');
const fs = require('node:fs');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

const appDir = path.join(__dirname, 'cau-1-600-glass');
const indexFile = path.join(appDir, 'index.html');

function computeSrcHash() {
  const h = crypto.createHash('sha1');
  for (const f of ['template.html', 'build.mjs']) {
    const p = path.join(appDir, f);
    if (fs.existsSync(p)) { h.update(f); h.update(fs.readFileSync(p)); }
  }
  const srcDir = path.join(appDir, 'src');
  if (fs.existsSync(srcDir)) {
    for (const f of fs.readdirSync(srcDir).sort()) {
      const p = path.join(srcDir, f);
      h.update(`src/${f}`);
      h.update(fs.readFileSync(p));
    }
  }
  return h.digest('hex').slice(0, 12);
}

function ensureFreshBundle() {
  const expectedTag = `<!--SRC_HASH:${computeSrcHash()}-->`;
  let isFresh = false;
  if (fs.existsSync(indexFile)) {
    // Tag lives near the top/body of index.html; read file and check exact marker
    const html = fs.readFileSync(indexFile, 'utf8');
    isFresh = html.includes(expectedTag);
  }
  if (!isFresh) {
    console.log('Detected stale or missing index.html; rebuilding bundle...');
    execFileSync(process.execPath, ['build.mjs', '--web-only'], {
      cwd: appDir,
      stdio: 'inherit'
    });
  }
}

try {
  ensureFreshBundle();
} catch (err) {
  console.error('Auto-build failed:', err);
}

app.disable('x-powered-by');
app.use(express.json({ limit: '16kb' }));

const { MsEdgeTTS, OUTPUT_FORMAT } = require('msedge-tts');

const TTS_PRESETS = {
  nu_bac: {
    voiceName: 'Kore',
    style: 'Read clearly, warmly, and naturally in standard Vietnamese like a helpful female driving instructor at a steady, easy-to-follow pace.',
    edgeVoice: 'vi-VN-HoaiMyNeural',
    edgeOpts: { pitch: '+2Hz', rate: '+0%' }
  },
  nu_diu: {
    voiceName: 'Zephyr',
    style: 'Read gently, smoothly, and expressively in natural Vietnamese with a soft, soothing female voice and clear pronunciation.',
    edgeVoice: 'vi-VN-HoaiMyNeural',
    edgeOpts: { pitch: '-4Hz', rate: '-6%' }
  },
  nam_tre: {
    voiceName: 'Puck',
    style: 'Read clearly, naturally, and engagingly in standard Vietnamese with a bright, pleasant youthful male voice.',
    edgeVoice: 'vi-VN-NamMinhNeural',
    edgeOpts: { pitch: '+5Hz', rate: '+3%' }
  },
  nam_tram: {
    voiceName: 'Charon',
    style: 'Read calmly, warmly, and clearly in natural Vietnamese with a deep, composed male broadcaster voice.',
    edgeVoice: 'vi-VN-NamMinhNeural',
    edgeOpts: { pitch: '-6Hz', rate: '-5%' }
  },
  nam_manh: {
    voiceName: 'Fenrir',
    style: 'Read clearly, briskly, and decisively in natural Vietnamese with a confident, articulate male trainer voice.',
    edgeVoice: 'vi-VN-NamMinhNeural',
    edgeOpts: { pitch: '-2Hz', rate: '+6%' }
  }
};

let ttsAiPromise = null;
async function getTtsClient() {
  const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
  if (!apiKey) return null;
  if (!ttsAiPromise) {
    ttsAiPromise = import('@google/genai').then(({ GoogleGenAI }) => new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build'
        }
      }
    }));
  }
  return ttsAiPromise;
}

function wrapPcmAsWav(pcmBuf, sampleRate = 24000, numChannels = 1, bitsPerSample = 16) {
  const byteRate = sampleRate * numChannels * (bitsPerSample / 8);
  const blockAlign = numChannels * (bitsPerSample / 8);
  const dataSize = pcmBuf.length - (pcmBuf.length % blockAlign);
  const header = Buffer.alloc(44);
  header.write('RIFF', 0, 'ascii');
  header.writeUInt32LE(36 + dataSize, 4);
  header.write('WAVE', 8, 'ascii');
  header.write('fmt ', 12, 'ascii');
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36, 'ascii');
  header.writeUInt32LE(dataSize, 40);
  return Buffer.concat([header, dataSize === pcmBuf.length ? pcmBuf : pcmBuf.subarray(0, dataSize)]);
}

function ensurePlayableAudio(rawBuf, rawMime = '') {
  if (!rawBuf || rawBuf.length < 4) return null;
  const head4 = rawBuf.subarray(0, 4).toString('ascii');
  if (head4 === 'RIFF' && rawBuf.length >= 12 && rawBuf.subarray(8, 12).toString('ascii') === 'WAVE') {
    return { buffer: rawBuf, mimeType: 'audio/wav' };
  }
  if (head4.startsWith('ID3') || (rawBuf[0] === 0xff && (rawBuf[1] & 0xe0) === 0xe0)) {
    return { buffer: rawBuf, mimeType: 'audio/mpeg' };
  }
  if (head4 === 'OggS') {
    return { buffer: rawBuf, mimeType: 'audio/ogg' };
  }
  if (head4 === 'fLaC') {
    return { buffer: rawBuf, mimeType: 'audio/flac' };
  }
  const mime = String(rawMime || '');
  const rateMatch = mime.match(/rate=(\d+)/i);
  const chMatch = mime.match(/channels?=(\d+)/i);
  const sampleRate = rateMatch ? Math.max(8000, Math.min(96000, Number(rateMatch[1]))) : 24000;
  const numChannels = chMatch ? Math.max(1, Math.min(2, Number(chMatch[1]))) : 1;
  return { buffer: wrapPcmAsWav(rawBuf, sampleRate, numChannels, 16), mimeType: 'audio/wav' };
}

function sanitizeForSsml(raw) {
  return String(raw || '')
    .replace(/≤/g, ' nhỏ hơn hoặc bằng ')
    .replace(/≥/g, ' lớn hơn hoặc bằng ')
    .replace(/cm³/gi, ' phân khối ')
    .replace(/km\/h/gi, ' ki lô mét trên giờ ')
    .replace(/&/g, ' và ')
    .replace(/</g, ' dưới ')
    .replace(/>/g, ' trên ')
    .replace(/["'`]/g, ' ')
    .replace(/[\u0000-\u001f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function synthesizeEdgeOnce(voice, text, opts) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const tts = new MsEdgeTTS();
    const finish = (err, buf) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try { tts.close(); } catch (_e) {}
      if (err) reject(err);
      else resolve(buf);
    };
    const timer = setTimeout(() => finish(new Error('Edge TTS timeout')), 12000);

    tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3)
      .then(() => {
        if (settled) return;
        const { audioStream } = tts.toStream(text, opts || {});
        const chunks = [];
        audioStream.on('data', chunk => { chunks.push(chunk); });
        audioStream.on('end', () => {
          const buf = Buffer.concat(chunks);
          if (buf.length < 128) finish(new Error('Empty Edge TTS audio'));
          else finish(null, buf);
        });
        audioStream.on('error', err => finish(err || new Error('Edge TTS stream error')));
      })
      .catch(err => finish(err));
  });
}

async function generateEdgeTtsAudio(text, preset) {
  const cleanText = sanitizeForSsml(text);
  if (!cleanText) return null;
  const attempts = [
    preset.edgeOpts || {},
    preset.edgeOpts || {},
    {},
    {}
  ];
  let lastErr = null;
  for (let i = 0; i < attempts.length; i++) {
    try {
      const buf = await synthesizeEdgeOnce(preset.edgeVoice, cleanText, attempts[i]);
      const playable = ensurePlayableAudio(buf, 'audio/mpeg');
      if (playable) return playable;
    } catch (err) {
      lastErr = err;
      await new Promise(r => setTimeout(r, 250 * (i + 1)));
    }
  }
  if (lastErr) throw lastErr;
  return null;
}

const ttsCache = new Map();
const TTS_CACHE_MAX = 80;
function getCachedAudio(key) {
  if (!ttsCache.has(key)) return null;
  const entry = ttsCache.get(key);
  ttsCache.delete(key);
  ttsCache.set(key, entry);
  return entry;
}
function setCachedAudio(key, entry) {
  if (ttsCache.has(key)) ttsCache.delete(key);
  ttsCache.set(key, entry);
  if (ttsCache.size > TTS_CACHE_MAX) {
    const oldest = ttsCache.keys().next().value;
    ttsCache.delete(oldest);
  }
}

async function generateGeminiTtsAudio(ttsAi, text, preset) {
  const response = await ttsAi.models.generateContent({
    model: 'gemini-3.8-flash-lite-tts',
    contents: [
      {
        role: 'user',
        parts: [
          {
            text,
            speechMetadata: { style: preset.style }
          }
        ]
      }
    ],
    config: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: preset.voiceName }
        }
      }
    }
  });
  const parts = response?.candidates?.[0]?.content?.parts || [];
  const audioPart = parts.find(p => p?.inlineData?.data);
  if (!audioPart?.inlineData?.data) return null;
  const rawBuf = Buffer.from(audioPart.inlineData.data, 'base64');
  return ensurePlayableAudio(rawBuf, audioPart.inlineData.mimeType);
}

app.post('/api/tts', async (req, res) => {
  try {
    const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    const voiceId = typeof req.body?.voice === 'string' && Object.prototype.hasOwnProperty.call(TTS_PRESETS, req.body.voice)
      ? req.body.voice
      : 'nu_bac';

    if (!rawText) {
      return res.status(400).json({ error: 'Thiếu nội dung cần đọc.' });
    }
    const text = rawText.slice(0, 1200);
    const cacheKey = `${voiceId}:${crypto.createHash('sha1').update(text).digest('hex')}`;
    const cached = getCachedAudio(cacheKey);
    if (cached) {
      res.setHeader('Content-Type', cached.mimeType);
      res.setHeader('Content-Length', String(cached.buffer.length));
      res.setHeader('Cache-Control', 'private, max-age=3600');
      return res.send(cached.buffer);
    }

    const preset = TTS_PRESETS[voiceId];
    let audio = null;

    const ttsAi = await getTtsClient();
    if (ttsAi) {
      try {
        audio = await generateGeminiTtsAudio(ttsAi, text, preset);
      } catch (gemErr) {
        console.warn('Gemini TTS failed, falling back to Edge Neural TTS:', gemErr?.message || gemErr);
      }
    }

    if (!audio) {
      audio = await generateEdgeTtsAudio(text, preset);
    }

    if (!audio) {
      return res.status(500).json({ error: 'Không nhận được dữ liệu âm thanh từ máy chủ giọng đọc.' });
    }

    setCachedAudio(cacheKey, audio);
    res.setHeader('Content-Type', audio.mimeType);
    res.setHeader('Content-Length', String(audio.buffer.length));
    res.setHeader('Cache-Control', 'private, max-age=3600');
    return res.send(audio.buffer);
  } catch (err) {
    console.error('TTS error:', err?.message || err);
    // Avoid 502/503/504 because reverse proxies may rewrite them to 200 HTML
    const status = err?.status === 429 ? 429 : 500;
    return res.status(status).json({
      error: status === 429
        ? 'Hệ thống đọc đang bận, vui lòng thử lại sau giây lát.'
        : 'Không thể tạo giọng đọc lúc này, vui lòng thử lại.'
    });
  }
});

app.use('/img', express.static(path.join(appDir, 'img'), { maxAge: '1h' }));
app.use('/assets', express.static(path.join(appDir, 'assets'), { maxAge: '1h' }));
app.use(
  '/sahinh',
  express.static(path.join(appDir, 'sahinh'), {
    etag: true,
    maxAge: 0,
    setHeaders: (res) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
    },
  }),
);

function sendFreshIndex(res) {
  if (!fs.existsSync(indexFile)) {
    return res.status(503).send('App bundle not built yet. Run "npm run build".');
  }
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  res.sendFile(indexFile);
}

app.get(['/', '/index.html'], (_req, res) => {
  sendFreshIndex(res);
});

app.use((req, res) => {
  if (
    req.path.startsWith('/img/') ||
    req.path.startsWith('/assets/') ||
    req.path.startsWith('/api/') ||
    req.path.startsWith('/sahinh/')
  ) {
    return res.status(404).send('Not found');
  }
  sendFreshIndex(res);
});

app.listen(PORT, HOST, () => {
  console.log(`Server listening on http://${HOST}:${PORT}`);
});
