import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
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
const outputDir = path.join(projectDir, 'art', 'screens', 'world-v2');
const shots = process.argv.includes('--geometry') ? ['planta'] : ['fachada', 'avenida', 'portao', 'ferreiro', 'torre', 'vitrine', 'planta', 'interior', 'balcao', 'personagens'];
const results = {};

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
  '--config',
  path.join(projectDir, 'scripts', 'vite-world-qa.config.mjs'),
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
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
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
      results[shot] = metrics;
      // World geometry stays below 60k; close skinned characters add up to 80k.
      if (Number(metrics.calls.replace(/\D/g, '')) > 50 || Number(metrics.triangles.replace(/\D/g, '')) > 140_000) {
        throw new Error(`${shot}: scene exceeds draw/triangle budget`);
      }
    }
    const geometry = await page.evaluate(async () => {
      const { createVillage } = await import('/src/ui/world/village.ts');
      const group = createVillage(), counts = [];
      group.traverse(node => {
        if (!node.isMesh) return;
        counts.push({ name: node.name, triangles: node.geometry.getAttribute('position').count / 3 });
        node.geometry.dispose(); node.material.dispose();
      });
      return counts.sort((a,b) => b.triangles-a.triangles);
    });
    results.geometry = geometry;
    if (process.argv.includes('--geometry')) console.log(JSON.stringify(geometry));
    const regression = await page.evaluate(async () => {
      const { createWorldScene } = await import('/src/ui/world/scene.ts');
      const { createFpState, stepFp } = await import('/src/engine/firstPerson.ts');
      const { worldConfig, controlsConfig } = await import('/src/data/index.ts');
      const forward = { move: { x: 0, y: 1 }, look: { dx: 0, dy: 0 }, run: false, interact: false };
      const walk = (x, z) => {
        let state = { ...createFpState(worldConfig, controlsConfig), position: { x, z } };
        for (let i = 0; i < 60; i++) state = stepFp(state, forward, 1 / 60, worldConfig, controlsConfig).state;
        return state.position;
      };
      if (walk(3, 1.4).z >= 0) throw new Error('New decorations block the shop entrance');
      if (walk(0.85, 1.4).z < 1.09) throw new Error('Player walked through the flower planter');
      const canvas = document.createElement('canvas');
      const scene = await createWorldScene(canvas);
      try {
        scene.resize(640, 360);
        const first = scene.spawnNpc('aventureiro');
        const second = scene.spawnNpc('aventureiro');
        if (first.id === second.id) throw new Error('Visitors share an ID');
        scene.moveNpc(first, { x: 2, z: 2 }, 0, true);
        scene.moveNpc(second, { x: 4, z: 2 }, 0, false);
        scene.setCamera({ x: 2, y: 1.3, z: 4 }, 0, 0);
        await new Promise(resolve => setTimeout(resolve, 200));
        if (scene.pick()?.id !== first.id) throw new Error('First visitor is missing');
        scene.removeNpc(first);
        scene.setCamera({ x: 4, y: 1.3, z: 4 }, 0, 0);
        if (scene.pick()?.id !== second.id) throw new Error('Removing visitor removed its duplicate');
        scene.removeNpc(second);
        scene.setCamera({ x: 3, y: 1.3, z: 2.6 }, 0, 0);
        if (scene.pick()?.kind !== 'door') throw new Error('Shop door is not pickable');
        scene.setDoorOpen(true);
        for (let frame = 0; frame < 30; frame++) await new Promise(requestAnimationFrame);
        if (scene.pick()?.kind === 'door') throw new Error('Shop door did not open');
        scene.setShelfItem(0, 'pocao_menor');
        scene.setShelfItem(0, 'espada_flamejante_item');
        scene.setShelfItem(0, null);
        for (let slot = 0; slot < 9; slot++) scene.setShelfItem(slot, 'pocao_menor');
        scene.setCamera({ x: 3, y: 18, z: 20 }, 0, -Math.atan2(17, 17.5));
        for (let frame = 0; frame < 4; frame++) await new Promise(requestAnimationFrame);
        // Another preview renderer is still active; only the GPU workload is comparable here.
        const workload = scene.getStats();
        const fullInventory = { calls: workload.calls, triangles: workload.triangles };
        if (fullInventory.calls > 50 || fullInventory.triangles > 60_000) throw new Error(`Full inventory exceeds budget: ${JSON.stringify(fullInventory)}`);
        return { checks: 'Duplicate visitors, removal, picking, animated door, shelf replacement, entrance and prop collisions: passed', fullInventory };
      } finally { scene.dispose(); }
    });
    if (errors.length) throw new Error(errors.join('\n'));
    results.regression = regression;
    await writeFile(path.join(outputDir, 'metrics.json'), JSON.stringify(results, null, 2));
    console.log(regression);
    await browser.close();
  } finally {
    if (browser) await browser.close().catch(() => {});
  }
} finally {
  server.kill();
  if (serverOutput.trim()) console.error(serverOutput.trim());
}
