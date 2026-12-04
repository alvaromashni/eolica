// Production UI checks and screenshots. Run npm run build first.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { createServer, preview } from 'vite';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); }
catch { ({ chromium } = require(path.join(process.env.USERPROFILE, '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'))); }
const source = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
const fixtures = {};
let saveKey;
let creatureGallery;
try {
  const { gameData: data, saveConfig } = await source.ssrLoadModule('/src/data/index.ts');
  const { createProfile } = await source.ssrLoadModule('/src/engine/profile.ts');
  const { createCityState } = await source.ssrLoadModule('/src/engine/city.ts');
  const { startRun } = await source.ssrLoadModule('/src/engine/run.ts');
  const { startCombat } = await source.ssrLoadModule('/src/engine/combat.ts');
  const { serializeSave } = await source.ssrLoadModule('/src/engine/save.ts');
  const { enemySprite } = await source.ssrLoadModule('/src/ui/art/sprites.ts');
  const { cardArt } = await source.ssrLoadModule('/src/ui/art/cardArt.ts');
  const { FOREST_SCENE, LAIR_SCENE } = await source.ssrLoadModule('/src/ui/art/scene.ts');
  const palette = await readFile('src/ui/palette.css', 'utf8');
  const artwork = [...data.cardsById.values()].map((card) => cardArt(card.id, card.type)).join('')
    + [...data.enemiesById.values()].filter((enemy) => enemy.dungeon !== 'cripta').map((enemy) => enemySprite(enemy.id).body).join('')
    + FOREST_SCENE + LAIR_SCENE;
  for (const [, token] of artwork.matchAll(/var\((--[\w-]+)\)/g)) assert.ok(palette.includes(token + ':'), 'Unknown color: ' + token);
  saveKey = saveConfig.key;
  const cardIds = [...data.cardsById.values()].filter((card) => !card.upgraded).map((card) => card.id);
  const profile = { ...createProfile(data), deck: cardIds, unlockedDungeons: [...data.dungeonsById.keys()] };
  for (const [dungeonId, enemyId, hand] of [
    ['cripta', 'rei_ossudo', ['golpe+', 'defesa', 'adaga_envenenada', 'foco', 'decreto_real']],
    ['floresta_viva', 'mae_raiz', ['couraca_de_musgo', 'nuvem_de_esporos', 'bencao_da_raiz', 'muralha_viva', 'frasco_toxico']],
    ['covil_do_dragao', 'dragao_anciao', ['furia_do_dragao', 'escudo_ignifugo', 'chama_interior', 'onda_de_chamas', 'chuva_de_brasas']],
  ]) {
    const run = startRun(404, dungeonId, data, profile);
    const combat = startCombat({ seed: 404, deck: cardIds, enemyIds: [enemyId], playerHp: 60, data }).state;
    combat.hand = hand.map((cardId, i) => ({ uid: 'a04-' + i, cardId }));
    fixtures[dungeonId] = serializeSave({ profile, city: createCityState(), shop: null,
      run: { ...run, phase: 'combat', pending: { kind: 'combat', combat, initialEvents: [] } } }, data, saveConfig);
  }
  creatureGallery = [...data.enemiesById.values()].filter((enemy) => enemy.dungeon !== 'cripta')
    .map((enemy) => ({ id: enemy.id, name: enemy.name, dungeon: enemy.dungeon, ...enemySprite(enemy.id) }));
} finally { await source.close(); }

const server = await preview({ preview: { host: '127.0.0.1', port: 4187, strictPort: true } });
const output = path.resolve('art/screens/a04');
await mkdir(output, { recursive: true });
const bundled = path.join(process.env.USERPROFILE, 'AppData/Local/ms-playwright/chromium-1194/chrome-win/chrome.exe');
let browser;
const report = [];
try {
  browser = await chromium.launch({ headless: true,
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH ?? (existsSync(bundled) ? bundled : undefined) });
  for (const [width, height, name] of [[1280, 800, 'desktop'], [390, 844, 'phone']]) {
    const context = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce' });
    await context.route('https://vibejam.dev/**', (route) => route.fulfill({ status: 200, body: '' }));
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error' && /<path>|attribute d|<svg>|Error:/.test(message.text())) errors.push(message.text());
    });
    await page.goto('http://127.0.0.1:4187/?mundo=2d');
    for (const dungeon of ['cripta', 'floresta_viva', 'covil_do_dragao']) {
      await page.evaluate(({ key, value }) => localStorage.setItem(key, value), { key: saveKey, value: fixtures[dungeon] });
      await page.reload();
      await page.waitForSelector('.combat-screen');
      await page.waitForTimeout(300);
      await page.evaluate(() => window.scrollTo(0, 0));
      assert.equal(await page.locator('.combat-screen').getAttribute('data-dungeon-id'), dungeon);
      assert.equal(await page.locator('.hand-card').count(), 5);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      assert.equal(await page.evaluate(() => document.documentElement.scrollHeight > innerHeight), false);
      const boss = page.locator('.enemy-card.tier-boss');
      const box = await boss.boundingBox();
      assert.ok(box && box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y + box.height <= height, 'Boss must fit in viewport');
      await page.screenshot({ path: path.join(output, dungeon + '-' + name + '.png') });
      const hud = await page.locator('.run-topbar').boundingBox();
      report.push({ viewport: name, dungeon, scene: 'correct', boss: 'visible', hand: 5, overflow: false, hud });
    }
    // Use the real card faces from the game deck dialog, rather than a second renderer.
    await page.getByRole('button', { name: 'Baralho (25)' }).click();
    await page.waitForSelector('.deck-card-preview');
    const faces = await page.locator('.deck-card-preview').evaluateAll((nodes) => nodes.map((node) => node.outerHTML));
    assert.equal(faces.length, 25);
    await page.evaluate((faces) => {
      const root = document.getElementById('app');
      root.innerHTML = '<main class="a04-gallery"><header><h1>Cartas de combate</h1><p>25 cartas · direção v2</p></header><section></section></main>';
      root.querySelector('section').innerHTML = faces.join('');
      root.querySelectorAll('button').forEach((node) => { node.disabled = false; node.classList.remove('deck-card-preview'); });
      const style = document.createElement('style');
      style.textContent = '.a04-gallery{width:100%;padding:24px;background:var(--page);color:var(--steel)}.a04-gallery header{margin:0 0 24px}.a04-gallery h1{margin:0}.a04-gallery section{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:24px}.a04-gallery .card-face{width:100%;font-size:20px;cursor:default}.a04-gallery .card-art{min-height:5em}@media(max-width:540px){.a04-gallery{padding:16px}.a04-gallery section{grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}.a04-gallery .card-face{font-size:16px}}';
      document.head.append(style);
    }, faces);
    assert.equal(await page.locator('.card-face').count(), 25);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    await page.screenshot({ path: path.join(output, 'cartas-galeria-' + name + '.png'), fullPage: true });
    // Nine distinct real sprites, with the same CSS palette and ink as combat.
    await page.evaluate((sprites) => {
      const root = document.getElementById('app');
      root.innerHTML = '<main class="a04-gallery"><header><h1>Habitantes das dungeons</h1><p>Floresta Viva · Covil do Dragão</p></header><section class="a04-creatures"></section></main>';
      root.querySelector('section').innerHTML = sprites.map((sprite) =>
        '<article data-biome="' + sprite.dungeon + '"><svg class="ink" viewBox="' + sprite.viewBox + '">' + sprite.body + '</svg><h2>' + sprite.name + '</h2></article>').join('');
      const style = document.createElement('style');
      style.textContent = '.a04-creatures{grid-template-columns:repeat(3,minmax(0,1fr))!important}.a04-creatures article{background:var(--town-musgo-escuro);border-radius:16px;padding:16px;text-align:center}.a04-creatures article[data-biome=covil_do_dragao]{background:var(--stone-mid)}.a04-creatures svg{display:block;width:100%;height:280px}.a04-creatures h2{font-size:22px}.a04-creatures article{min-width:0}@media(max-width:540px){.a04-creatures{grid-template-columns:1fr!important}.a04-creatures svg{height:240px}}';
      document.head.append(style);
    }, creatureGallery);
    await page.screenshot({ path: path.join(output, 'inimigos-galeria-' + name + '.png'), fullPage: true });
    assert.deepEqual(errors, []);
    await context.close();
  }
  await writeFile(path.join(output, 'report.json'), JSON.stringify({ errors: [], cards: 25, newEnemies: 9, checks: report }, null, 2));
  console.log(JSON.stringify(report, null, 2));
} finally {
  await browser?.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
}
