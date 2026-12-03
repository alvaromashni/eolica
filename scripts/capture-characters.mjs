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

const port = 4175;
const baseUrl = `http://127.0.0.1:${port}`;
const projectDir = fileURLToPath(new URL('..', import.meta.url));
const outputDir = path.join(projectDir, 'art', 'screens', 'characters-v3');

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
  const chromiumPath = process.env.PLAYWRIGHT_CHROMIUM_PATH ?? path.join(process.env.LOCALAPPDATA, 'ms-playwright/chromium-1194/chrome-win/chrome.exe');
  const browser = await chromium.launch({ headless: true, executablePath: chromiumPath, args: ['--use-gl=angle','--use-angle=swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    page.on('pageerror', error => { throw error; });
    const id = process.argv.find(arg => arg.startsWith('--character='))?.split('=')[1] ?? (process.argv.includes('--prototype') ? 'aventureiro' : 'todos');
    for (const [name, angle, pose, time] of [['frente','front','idle',0],['tres-quartos','three','idle',0],['perfil','side','walk',.26],['costas','back','idle',0]]) {
      await page.goto(`${baseUrl}/?cena=personagens&versao=3&personagem=${id}&angle=${angle}&pose=${pose}&time=${time}&paused=1`);
      await page.waitForSelector('#app[data-ready="true"]');
      await page.screenshot({ path: path.join(outputDir,`${id}-${name}.png`) });
      console.log(name, await page.locator('[data-role="metrics"]').textContent());
    }
    if (!process.argv.includes('--quick')) {
    await page.evaluate(async () => {
      const { CHARACTER_IDS, loadCharacter, createCharacter, disposeCharacterAsset } = await import('/src/ui/world/characters.ts');
      const { Vector3 } = await import('/node_modules/three/build/three.module.js');
      for (const id of CHARACTER_IDS) {
        const asset = await loadCharacter(id);
        const first = createCharacter(asset, id), second = createCharacter(asset, id);
        first.sample('Walk', .15); second.sample('Idle', 0);
        const bones = root => { const result = []; root.traverse(node => { if(node.isBone) result.push(node); }); return result; };
        const moving = bones(first.root), resting = bones(second.root);
        if (moving.length < 16 || moving[0] === resting[0]) throw new Error(`${id}: skeleton is missing or shared`);
        if (!moving.some((bone,i) => bone.matrixWorld.elements.some((v,k) => Math.abs(v-resting[i].matrixWorld.elements[k]) > .001))) throw new Error(`${id}: animation does not deform the skeleton`);
        const point = new Vector3();
        for(let frame=0;frame<16;frame++) {
          first.sample('Walk',frame/16);
          first.root.traverse(node => {
            if(!node.isSkinnedMesh || !node.name.startsWith('LOD_near')) return;
            let bottom=Infinity;
            for(let vertex=0;vertex<node.geometry.attributes.position.count;vertex++) {
              node.getVertexPosition(vertex,point); point.applyMatrix4(node.matrixWorld);
              if(!Number.isFinite(point.lengthSq())) throw new Error(`${id}: invalid deformed vertex`);
              bottom=Math.min(bottom,point.y);
            }
            if(bottom < -.06) throw new Error(`${id}: foot/cloth below floor (${bottom}) at ${frame}/16`);
          });
        }
        for (const distance of [2,20]) {
          first.setDistance(distance); let visible = 0;
          first.root.traverse(node => { if(node.isMesh && node.visible) { visible++; if(!node.material.map) throw new Error(`${id}: missing albedo`); } });
          if(visible !== 1) throw new Error(`${id}: invalid LOD visibility ${visible}`);
        }
        first.dispose(); second.sample('Walk', .7); second.dispose(); disposeCharacterAsset(asset);
      }
    });
    console.log('Rig, clips, independent clones, texture and LOD: passed');
    }
    const frameDir = path.join(outputDir,'walk-frames'); await mkdir(frameDir,{recursive:true});
    for (let i=0;i<(process.argv.includes('--quick') ? 0 : 16);i++) {
      await page.goto(`${baseUrl}/?cena=personagens&versao=3&personagem=aventureiro&angle=three&pose=walk&time=${i/16}&paused=1`);
      await page.waitForSelector('#app[data-ready="true"]');
      await page.screenshot({ path: path.join(frameDir,`${String(i).padStart(2,'0')}.png`) });
    }
  } finally { await browser.close(); }
} finally { server.kill(); if(serverOutput.trim()) console.error(serverOutput.trim()); }
