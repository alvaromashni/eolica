// Build first, then: node scripts/verify-t14.mjs. Isolated browser profiles only.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { createServer, preview } from 'vite';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); }
catch {
  ({ chromium } = require(path.join(process.env.USERPROFILE, '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright')));
}
const source = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
let fixtures;
try {
  const { gameData: data, saveConfig } = await source.ssrLoadModule('/src/data/index.ts');
  const { createProfile } = await source.ssrLoadModule('/src/engine/profile.ts');
  const { createCityState, openCityMenu } = await source.ssrLoadModule('/src/engine/city.ts');
  const { startRun } = await source.ssrLoadModule('/src/engine/run.ts');
  const { startCombat } = await source.ssrLoadModule('/src/engine/combat.ts');
  const { startShop, isGameDataWithShop, placeItem } = await source.ssrLoadModule('/src/engine/shop.ts');
  const { serializeSave } = await source.ssrLoadModule('/src/engine/save.ts');
  const profile = { ...createProfile(data), gold: 500, stock: ['pocao_menor'],
    unlockedDungeons: [...data.dungeonsById.keys()], gameCompleted: true };
  const city = openCityMenu(createCityState(), 'gate');
  const snapshot = { profile, city, shop: null, run: null };
  const encode = (changes) => serializeSave({ ...snapshot, ...changes }, data, saveConfig);
  const run = startRun(14, 'floresta_viva', data, profile);
  const combat = startCombat({ seed: 14, deck: Array(10).fill('golpe+'), enemyIds: ['esqueleto'], playerHp: 70, data }).state;
  combat.hand = Array.from({ length: 10 }, (_, i) => ({ uid: `juice-${i}`, cardId: 'golpe+' }));
  combat.drawPile = [];
  combat.player.energy = 99;
  combat.enemies[0].hp = combat.enemies[0].maxHp = 999;
  const battleRun = { ...run, phase: 'combat', pending: { kind: 'combat', combat, initialEvents: [] } };
  let shop = startShop(14, profile, isGameDataWithShop(data));
  shop = placeItem(shop, 'pocao_menor', isGameDataWithShop(data)).state;
  shop.prices.pocao_menor = 1; // Guarantee an accepted sale in this test fixture.
  fixtures = { key: saveConfig.key, city: encode({}), combat: encode({ run: battleRun }),
    victory: encode({ run: { ...battleRun, pending: { ...battleRun.pending, combat: {
      ...combat, enemies: combat.enemies.map((enemy) => ({ ...enemy, hp: 1 })),
    } } } }), shop: encode({ shop }) };
} finally { await source.close(); }

const server = await preview({ preview: { host: '127.0.0.1', port: 4184, strictPort: true } });
const output = path.resolve('art/screens/t14');
await mkdir(output, { recursive: true });
const bundled = path.join(process.env.USERPROFILE, 'AppData/Local/ms-playwright/chromium-1194/chrome-win/chrome.exe');
const browser = await chromium.launch({ headless: true,
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH ?? (existsSync(bundled) ? bundled : undefined),
  args: ['--use-gl=angle', '--use-angle=swiftshader'] });
const results = [];
try {
  for (const [width, height, device] of [[1280, 800, 'desktop'], [390, 844, 'phone']]) {
    for (const reduced of [false, true]) {
      const context = await browser.newContext({ viewport: { width, height }, reducedMotion: reduced ? 'reduce' : 'no-preference' });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      // External jam analytics and fonts are unrelated to this local verification.
      await context.route('https://vibejam.dev/**', (route) => route.abort());
      const name = `${device}-${reduced ? 'reduced' : 'motion'}`;
      async function load(fixture, mode = '2d') {
        await page.goto('http://127.0.0.1:4184/?mundo=2d');
        await page.evaluate(({ key, save }) => localStorage.setItem(key, save), { key: fixtures.key, save: fixtures[fixture] });
        await page.goto(`http://127.0.0.1:4184/?mundo=${mode}&seed=14`);
        await page.waitForSelector('.run-shell');
        await page.waitForTimeout(350);
      }
      async function noHorizontalOverflow() {
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `Horizontal overflow: ${name}`);
      }
      await load('combat');
      assert.match(await page.locator('.tag-floor').innerText(), /Floresta/);
      assert.equal(await page.locator('.hand-card[data-upgraded="true"]').count(), 10);
      await page.screenshot({ path: path.join(output, `combat-${name}.png`) });
      // Keyboard path avoids hover waiting; all ten cards resolve immediately.
      await page.keyboard.press('1');
      assert.equal(await page.locator('.hand-card').count(), 9);
      await page.screenshot({ path: path.join(output, `impact-${name}.png`) });
      const effectKinds = await page.locator('.juice-effect').evaluateAll((nodes) => nodes.map((n) => n.className));
      if (reduced) assert.equal(effectKinds.some((s) => /flight|spark|coin|vignette/.test(s)), false);
      for (let i = 0; i < 9; i++) await page.keyboard.press('1');
      assert.equal(await page.locator('.hand-card').count(), 0);
      assert.ok(await page.locator('.juice-effect').count() <= 64);
      assert.equal(await page.locator('.juice-layer').evaluateAll((nodes) => nodes.every((node) => getComputedStyle(node).pointerEvents === 'none')), true);
      await page.waitForTimeout(1000);
      assert.equal(await page.locator('.juice-effect').count(), 0);
      await noHorizontalOverflow();
      await page.getByRole('button', { name: 'Fim do turno' }).click();
      await page.waitForTimeout(1000);
      assert.equal(await page.locator('.juice-effect').count(), 0);
      await load('victory');
      await page.keyboard.press('1');
      await page.waitForSelector('.outcome-title.is-victory');
      await page.screenshot({ path: path.join(output, `victory-${name}.png`) });
      await load('shop');
      await page.locator('[data-action="serve-customer"]').click();
      await page.waitForTimeout(30);
      assert.match(await page.locator('[data-role="gold-earned"]').innerText(), /1/);
      await page.screenshot({ path: path.join(output, `sale-${name}.png`) });
      await page.waitForTimeout(1000);
      assert.equal(await page.locator('.juice-effect').count(), 0);
      await noHorizontalOverflow();
      await load('shop', '3d');
      await page.waitForFunction(() => document.querySelector('[data-role="world-loading"]')?.hidden);
      await page.locator('[data-action="finish-shop"]').click();
      await page.waitForSelector('[data-role="shop-panel"][data-panel-kind="confirmFinish"]');
      await page.screenshot({ path: path.join(output, `shop-panel-3d-${name}.png`) });
      await noHorizontalOverflow();
      await load('city');
      await page.waitForSelector('[data-summary="game-completed"]');
      await page.screenshot({ path: path.join(output, `city-${name}.png`), fullPage: true });
      await noHorizontalOverflow();
      await page.locator('[data-action="start-dungeon"][data-dungeon-id="cripta"]').click();
      await page.waitForSelector('.map-screen');
      await load('city', '3d');
      await page.waitForFunction(() => document.querySelector('[data-role="world-loading"]')?.hidden);
      await page.screenshot({ path: path.join(output, `gate-3d-${name}.png`) });
      await page.locator('[data-action="start-dungeon"][data-dungeon-id="cripta"]').click();
      if (!reduced) {
        await page.waitForTimeout(250);
        assert.equal(await page.locator('[data-phase="city-3d"]').count(), 1);
        assert.equal(await page.locator('.juice-transition').count(), 1);
      }
      await page.waitForSelector('.map-screen');
      await page.waitForTimeout(350);
      assert.equal(await page.locator('.juice-layer').count(), 0);
      await noHorizontalOverflow();
      assert.deepEqual(errors, [], `${name}: console errors`);
      results.push({ name, errors, tenRapidCards: 'passed', cleanup: 'passed', sale: 'passed', gate3d: 'passed', overflow: 'none' });
      await context.close();
    }
  }
  await writeFile(path.join(output, 'results.json'), JSON.stringify(results, null, 2));
  console.log(JSON.stringify(results, null, 2));
} finally {
  await browser.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
}
