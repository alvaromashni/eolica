import { createRequire } from 'node:module';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); }
catch (error) {
  const runtime = path.join(process.env.USERPROFILE ?? '', '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
  if (!existsSync(runtime)) throw error;
  ({ chromium } = require(runtime));
}
const directory = fileURLToPath(new URL('..', import.meta.url));
const output = path.join(directory, 'art/screens/characters-v4');
const url = 'http://127.0.0.1:4180';
const server = spawn(process.execPath, [path.join(directory, 'node_modules/vite/bin/vite.js'), '--config', 'scripts/vite-world-qa.config.mjs', '--configLoader', 'runner', '--host', '127.0.0.1', '--port', '4180'], { cwd: directory, stdio: ['ignore', 'pipe', 'pipe'] });
let logs = ''; server.stdout.on('data', chunk => { logs += chunk; }); server.stderr.on('data', chunk => { logs += chunk; });
let browser;
try {
  await mkdir(output, { recursive: true });
  for (let attempt = 0; ; attempt++) {
    if (server.exitCode !== null || attempt > 60) throw new Error(logs);
    try { if ((await fetch(url)).ok) break; } catch { /* wait for local review server */ }
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH ?? path.join(process.env.LOCALAPPDATA, 'ms-playwright/chromium-1194/chrome-win/chrome.exe'), args: ['--use-gl=angle', '--use-angle=swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  const errors = []; page.on('pageerror', error => errors.push(error.message));
  const ids = ['mago', 'nobre', 'aventureira', 'colecionador', 'elfo', 'goblin', 'orc'];
  for (const id of ['todos', ...(process.argv.includes('--quick') ? ['aventureira', 'orc', 'mago', 'colecionador'] : ids)]) {
    await page.setViewportSize({ width: id === 'todos' ? 2400 : 1280, height: 900 });
    for (const angle of id === 'todos' ? ['front', 'three', 'back', 'rear'] : ['front', 'three', 'side', 'back', 'rear']) {
      await page.goto(`${url}/?cena=modelos&personagem=${id}&angle=${angle}&animacao=nenhuma`);
      await page.waitForSelector('#app[data-ready="true"]');
      await page.screenshot({ path: path.join(output, `${id}-${angle}.png`) });
      console.log(id, angle, await page.locator('[data-role=metrics]').textContent());
    }
  }
  const hairCoverage = JSON.parse(await readFile(path.join(output,'hair-coverage.json'),'utf8'));
  const validation = await page.evaluate(async (hairCoverage) => {
    const { GLTFLoader } = await import('/node_modules/three/examples/jsm/loaders/GLTFLoader.js');
    const { Box3, Raycaster, Vector3 } = await import('/node_modules/three/build/three.module.js');
    const manifest = await fetch('/models/characters-v4/manifest.json').then(r => r.json());
    const results = [];
    for (const entry of manifest.characters) {
      const asset = await new GLTFLoader().loadAsync(`/models/characters-v4/${entry.file}`);
      if (asset.animations.length) throw new Error(`${entry.id}: unexpected animation`);
      const bounds = new Box3().setFromObject(asset.scene);
      asset.scene.updateMatrixWorld(true);
      if (Math.abs(bounds.min.y) > .0001 || Math.abs(bounds.max.y - entry.overallHeight) > .001) throw new Error(`${entry.id}: invalid metric scale/floor`);
      const width = bounds.max.x - bounds.min.x;
      if (width > entry.bodyHeight * .95) throw new Error(`${entry.id}: silhouette is unexpectedly wider than its approved proportions`);
      let triangles = 0, meshes = 0;
      asset.scene.traverse(node => {
        if (!node.isMesh) return;
        if (node.isSkinnedMesh) throw new Error(`${entry.id}: unexpected skin`);
        if (!node.geometry.attributes.color || node.material.map) throw new Error(`${entry.id}: palette missing or textured`);
        const positions = node.geometry.attributes.position.array;
        if (positions.some(value => !Number.isFinite(value))) throw new Error(`${entry.id}: invalid coordinate`);
        triangles += node.geometry.index.count / 3; meshes++;
      });
      if (triangles !== entry.triangles || triangles > 5000 || meshes !== (entry.id === 'mago' ? 2 : 1)) throw new Error(`${entry.id}: invalid topology/part budget`);
      const hair = hairCoverage.characters.find(row => row.id === entry.id);
      for (const height of hair.exportCheckHeights) for (const angle of [-Math.PI/6,0,Math.PI/6]) {
        const origin = new Vector3(Math.sin(angle)*2,height,-Math.cos(angle)*2);
        const direction = new Vector3(0,height,0).sub(origin).normalize();
        const hit = new Raycaster(origin,direction).intersectObject(asset.scene,true)[0];
        if (!hit?.face) throw new Error(`${entry.id}: missing rear head surface`);
        const colors = hit.object.geometry.attributes.color;
        const distance = Math.hypot(colors.getX(hit.face.a)-hair.skinColor[0],colors.getY(hit.face.a)-hair.skinColor[1],colors.getZ(hit.face.a)-hair.skinColor[2]);
        if(distance < .015) throw new Error(`${entry.id}: visible bare scalp in exported GLB at ${height}/${angle}`);
      }
      results.push({ id: entry.id, overallHeight: bounds.max.y, bodyHeight: entry.bodyHeight, width, triangles, meshes });
    }
    const staff = await new GLTFLoader().loadAsync('/models/characters-v4/bastao_mago.glb');
    const staffBounds = new Box3().setFromObject(staff.scene);
    if (Math.abs(staffBounds.min.y) > .001 || Math.abs((staffBounds.min.x + staffBounds.max.x) / 2) > .05) throw new Error('Standalone staff has an invalid local pivot');
    const orc = results.find(row => row.id === 'orc'), goblin = results.find(row => row.id === 'goblin');
    if (orc.bodyHeight / goblin.bodyHeight < 2) throw new Error('Orc/goblin scale is inconsistent');
    return { checks: 'Seven static meshes, metre scale, floor pivots, vertex palette, triangle budget, independent staff, orc/goblin ratio and rear scalp coverage: passed', characters: results };
  }, hairCoverage);
  if (errors.length) throw new Error(errors.join('\n'));
  await writeFile(path.join(output, 'validation.json'), JSON.stringify(validation, null, 2));
  console.log(validation.checks);
} finally { if (browser) await browser.close(); server.kill(); }
