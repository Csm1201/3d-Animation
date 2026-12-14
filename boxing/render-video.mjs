// Renders the animation to MP4 (with synthesized audio) using headless Chromium + ffmpeg.
//   node render-video.mjs [out.mp4] [--fps 30] [--w 1280 --h 720] [--stills 1,5,12.5]
// --stills writes PNGs at the given times instead of a video.
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile, rm } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { join, extname, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const out = resolve(args.find((a, i) => !a.startsWith('--') && !(args[i - 1] || '').startsWith('--')) || join(here, 'sins-of-the-ring.mp4'));
const fps = +opt('fps', 30), W = +opt('w', 1280), H = +opt('h', 720);
const stills = opt('stills', null);

const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.mp3': 'audio/mpeg' };
const server = createServer(async (req, res) => {
  try {
    const p = join(here, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (!p.startsWith(here)) throw new Error('nope');
    const body = await readFile(p);
    res.writeHead(200, { 'content-type': types[extname(p)] || 'application/octet-stream' });
    res.end(body);
  } catch { res.writeHead(404); res.end(); }
}).listen(0);
const port = server.address().port;

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('[page]', m.text()); });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(`http://localhost:${port}/index.html?capture=1&w=${W}&h=${H}`);
await page.waitForFunction(() => window.READY === true, null, { timeout: 60000 });
const duration = await page.evaluate(() => window.DURATION);

async function shot(t, file) {
  await page.evaluate((tt) => window.renderAt(tt), t);
  await page.screenshot({ path: file, type: file.endsWith('.png') ? 'png' : 'jpeg', quality: file.endsWith('.png') ? undefined : 92 });
}

const audioOnly = args.includes('--audio-only');
if (audioOnly) {
  // re-render just the soundtrack and swap it into an existing video (frames are untouched)
  const tmpWav = out.replace(/\.mp4$/, '') + '.audio.wav';
  await writeFile(tmpWav, Buffer.from(await page.evaluate(() => window.renderAudioWav()), 'base64'));
  const tmpOut = out.replace(/\.mp4$/, '') + '.remux.mp4';
  await new Promise((ok, bad) => {
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-i', out, '-i', tmpWav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-shortest', '-movflags', '+faststart', tmpOut], { stdio: 'inherit' });
    ff.on('exit', (c) => (c === 0 ? ok() : bad(new Error('ffmpeg ' + c))));
  });
  await rm(tmpWav); await rm(out); await (await import('node:fs/promises')).rename(tmpOut, out);
  console.log('replaced audio in', out);
} else if (stills) {
  const dir = dirname(out); await mkdir(dir, { recursive: true });
  for (const t of stills.split(',').map(Number)) {
    const f = join(dir, `still-${t.toFixed(2)}.png`); await shot(t, f); console.log('wrote', f);
  }
} else {
  const tmp = join(dirname(out), '.frames'); await rm(tmp, { recursive: true, force: true }); await mkdir(tmp, { recursive: true });
  const wav = await page.evaluate(() => window.renderAudioWav());
  await writeFile(join(tmp, 'audio.wav'), Buffer.from(wav, 'base64'));
  const n = Math.round(duration * fps);
  const t0 = Date.now();
  for (let i = 0; i < n; i++) {
    await shot(i / fps, join(tmp, `f${String(i).padStart(5, '0')}.jpg`));
    if (i % 60 === 0) console.log(`frame ${i}/${n}  (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
  }
  await new Promise((ok, bad) => {
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', join(tmp, 'f%05d.jpg'), '-i', join(tmp, 'audio.wav'),
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-preset', 'medium', '-c:a', 'aac', '-b:a', '160k', '-shortest', '-movflags', '+faststart', out], { stdio: 'inherit' });
    ff.on('exit', (c) => (c === 0 ? ok() : bad(new Error('ffmpeg ' + c))));
  });
  await rm(tmp, { recursive: true, force: true });
  console.log('wrote', out);
}
await browser.close();
server.close();
