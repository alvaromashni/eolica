import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { spawn } from 'node:child_process';
import process from 'node:process';

const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require('playwright'));
} catch (error) {
  const runtimePackage = process.env.USERPROFILE
    ? path.join(process.env.USERPROFILE, '.cache', 'codex-runtimes', 'codex-primary-runtime', 'dependencies', 'node', 'node_modules', 'playwright')
    : undefined;
  if (!runtimePackage || !existsSync(runtimePackage)) throw error;
  ({ chromium } = require(runtimePackage));
}

const port = 4174;
const baseUrl = `http://127.0.0.1:${port}`;
const projectDir = fileURLToPath(new URL('..', import.meta.url));
const outputDir = path.join(projectDir, 'art', 'screens', 'a02');
const shots = ['fachada', 'interior', 'balcao', 'avenida', 'planta'];

async function waitForServer(child) {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`Vite encerrou com código ${child.exitCode}.`);
    try {
      const response = await fetch(`${baseUrl}/`);
      if (response.ok) return;
    } catch {
      // O servidor ainda está subindo.
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error('Tempo excedido esperando o Vite.');
}

await mkdir(outputDir, { recursive: true });
const server = spawn(process.execPath, [
  path.join(projectDir, 'node_modules', 'vite', 'bin', 'vite.js'),
  '--configLoader',
  'runner',
  '--host',
  '127.0.0.1',
  '--port',
  String(port),
], { cwd: projectDir, stdio: ['ignore', 'pipe', 'pipe'] });
let serverOutput = '';
server.stdout.on('data', (chunk) => { serverOutput += chunk.toString(); });
server.stderr.on('data', (chunk) => { serverOutput += chunk.toString(); });

try {
  await waitForServer(server);
  const bundledChromium = process.env.LOCALAPPDATA
    ? path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1194', 'chrome-win', 'chrome.exe')
    : undefined;
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_PATH
    ?? (bundledChromium && existsSync(bundledChromium) ? bundledChromium : undefined);
  const browser = await chromium.launch({
    headless: true,
    executablePath,
    args: ['--use-gl=angle', '--use-angle=swiftshader'],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    page.on('pageerror', (error) => console.error(`[pageerror] ${error.message}`));
    for (const shot of shots) {
      await page.goto(`${baseUrl}/?cena=loja&shot=${shot}`, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('canvas');
      await page.waitForFunction(() => {
        const value = document.querySelector('[data-stat="calls"]')?.textContent ?? '';
        return value.includes('draw') && !value.endsWith('—');
      }, { timeout: 30_000 });
      await page.waitForTimeout(900);
      const metrics = await page.evaluate(() => ({
        fps: document.querySelector('[data-stat="fps"]')?.textContent ?? '',
        calls: document.querySelector('[data-stat="calls"]')?.textContent ?? '',
        triangles: document.querySelector('[data-stat="triangles"]')?.textContent ?? '',
      }));
      await page.screenshot({ path: path.join(outputDir, `${shot}.png`), fullPage: false });
      console.log(`${shot}: ${metrics.fps}; ${metrics.calls}; ${metrics.triangles}`);
    }
    await browser.close();
  } finally {
    if (browser) await browser.close().catch(() => {});
  }
} finally {
  server.kill();
  if (serverOutput.trim()) console.error(serverOutput.trim());
}
