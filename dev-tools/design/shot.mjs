// Design-only screenshot helper: drives installed Chrome over CDP so we can
// capture exact viewport widths and full-page images (headless --window-size
// clamps to the desktop minimum and crops below it).
import { spawn } from 'node:child_process';
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [, , url, out, widthArg = '1440', heightArg = '900', mobileArg = 'false', evalFile = ''] = process.argv;
if (!url || !out) {
  console.error('usage: node shot.mjs <url> <out.png> [width] [height] [mobile]');
  process.exit(1);
}
const width = Number(widthArg);
const height = Number(heightArg);
const mobile = mobileArg === 'true';
const port = 9323;
const profile = await mkdtemp(join(tmpdir(), 'arpis-shot-'));
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', [
  '--headless=new',
  '--disable-gpu',
  '--hide-scrollbars',
  '--no-first-run',
  '--no-default-browser-check',
  `--remote-debugging-port=${port}`,
  `--user-data-dir=${profile}`,
  'about:blank',
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws;
let nextId = 1;
const pending = new Map();

async function waitForEndpoint() {
  for (let i = 0; i < 80; i += 1) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/json/version`);
      if (r.ok) return;
    } catch {}
    await sleep(100);
  }
  throw new Error('Chrome debugging endpoint did not start');
}

function send(method, params = {}) {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
}

try {
  await waitForEndpoint();
  const targetRes = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' });
  const target = await targetRes.json();
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });
  ws.addEventListener('message', (event) => {
    const msg = JSON.parse(String(event.data));
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message));
      else resolve(msg.result);
    }
  });

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: 1,
    mobile,
    screenWidth: width,
    screenHeight: height,
  });
  if (mobile) await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await send('Page.navigate', { url });
  await sleep(1800);
  try {
    await send('Runtime.evaluate', {
      expression: 'document.fonts && document.fonts.ready ? document.fonts.ready.then(() => true) : true',
      awaitPromise: true,
    });
  } catch {}
  await sleep(400);
  if (evalFile) {
    const expression = await readFile(evalFile, 'utf8');
    const result = await send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (result?.result?.value !== undefined) console.log('eval:', result.result.value);
    await sleep(500);
  }
  const metrics = await send('Page.getLayoutMetrics');
  const content = metrics.cssContentSize;
  const shot = await send('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: true,
    fromSurface: true,
    clip: { x: 0, y: 0, width: Math.ceil(content.width), height: Math.ceil(content.height), scale: 1 },
  });
  await writeFile(out, Buffer.from(shot.data, 'base64'));
  console.log(`captured ${out} — ${Math.ceil(content.width)}x${Math.ceil(content.height)} (viewport ${width}x${height}, mobile=${mobile})`);
} finally {
  try { ws?.close(); } catch {}
  chrome.kill();
  await sleep(200);
  try { await rm(profile, { recursive: true, force: true }); } catch {}
}
