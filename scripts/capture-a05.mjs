// Build first. Uses isolated saves and a local review page; never touches a real save.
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
const source = await createServer({ appType: 'custom', server: { host: '127.0.0.1', port: 4189, strictPort: true, hmr: false, watch: null } });
source.middlewares.use('/a05-review', (_req, res) => {
  res.setHeader('Content-Type', 'text/html');
  res.end('<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0"><main id="app"></main></body></html>');
});
const fixtures = {};
let itemData, saveKey;
let browser, production;
const report = { errors: [], items: 20, views: [], budgets: [] };
const output = path.resolve('art/screens/a05');
await mkdir(output, { recursive: true });
try {
  const { gameData: data, saveConfig } = await source.ssrLoadModule('/src/data/index.ts');
  const { createProfile } = await source.ssrLoadModule('/src/engine/profile.ts');
  const { createCityState } = await source.ssrLoadModule('/src/engine/city.ts');
  const { startRun } = await source.ssrLoadModule('/src/engine/run.ts');
  const { serializeSave } = await source.ssrLoadModule('/src/engine/save.ts');
  const { startShop, placeItem, isGameDataWithShop } = await source.ssrLoadModule('/src/engine/shop.ts');
  const { itemArt } = await source.ssrLoadModule('/src/ui/art/itemArt.ts');
  const { createWorldMerchandise } = await source.ssrLoadModule('/src/ui/world/worldMerchandise.ts');
  itemData = [...data.itemsById.values()];
  const costs = itemData.map((item) => {
    const model = createWorldMerchandise(item.id);
    const mesh = model.children[0];
    const triangles = mesh.geometry.getAttribute('position').count / 3;
    mesh.geometry.dispose(); mesh.material.dispose();
    return { id: item.id, triangles };
  });
  report.models = costs;
  const heaviest = costs.reduce((a, b) => a.triangles > b.triangles ? a : b).id;
  const palette = await readFile('src/ui/palette.css', 'utf8');
  for (const item of itemData) for (const [, token] of itemArt(item.id).matchAll(/var\((--[\w-]+)\)/g)) assert.ok(palette.includes(token + ':'), 'Unknown token: ' + token);
  saveKey = saveConfig.key;
  const profile = { ...createProfile(data), stock: itemData.map((item) => item.id), showcaseSlots: 9 };
  const snapshot = { profile, city: createCityState(), shop: null, run: null };
  const shopData = isGameDataWithShop(data);
  let shop = startShop(505, profile, shopData);
  for (const id of ['pocao_menor', 'broquel_de_casca', 'coracao_do_dragao']) shop = placeItem(shop, id, shopData).state;
  fixtures.shop = serializeSave({ ...snapshot, shop }, data, saveConfig);
  const run = startRun(505, 'covil_do_dragao', data, profile);
  const loot = ['pocao_menor', 'amuleto_de_osso', 'coroa_do_rei_ossudo', 'broquel_de_casca', 'escama_rubra', 'coracao_do_dragao'];
  fixtures.loot = serializeSave({ ...snapshot, run: { ...run, phase: 'loot',
    backpack: { capacity: 6, items: loot }, lootDecisions: loot.map(() => 'sell'), pending: { kind: 'loot' } } }, data, saveConfig);
  await source.listen();
  production = await preview({ preview: { host: '127.0.0.1', port: 4190, strictPort: true } });
  const bundled = path.join(process.env.USERPROFILE, 'AppData/Local/ms-playwright/chromium-1194/chrome-win/chrome.exe');
  browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH ?? (existsSync(bundled) ? bundled : undefined),
    args: ['--use-gl=angle', '--use-angle=swiftshader'] });
  for (const [width, height, name] of [[1280, 800, 'desktop'], [390, 844, 'phone']]) {
    const context = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce' });
    await context.route('https://vibejam.dev/**', (route) => route.fulfill({ status: 200, body: '' }));
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => { if (message.type() === 'error' && /attribute d|<path>|<svg>/.test(message.text())) errors.push(message.text()); });
    for (const fixture of ['shop', 'loot']) {
      await page.goto('http://127.0.0.1:4190/?mundo=2d');
      await page.evaluate(({ key, save }) => localStorage.setItem(key, save), { key: saveKey, save: fixtures[fixture] });
      await page.reload();
      await page.waitForSelector('.item-face');
      await page.waitForTimeout(350);
      await page.evaluate(() => scrollTo(0, 0));
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
      assert.equal(overflow, false, fixture + ' horizontal overflow');
      if (fixture === 'shop') {
        assert.equal(await page.locator('.item-face').count(), 20);
        for (const item of itemData) {
          const face = page.locator('.item-face[data-item-id="' + item.id + '"]');
          assert.equal(await face.count(), 1);
          assert.equal(await face.locator('[data-role=item-set]').count(), item.set ? 1 : 0);
          assert.equal(await face.locator('[data-role=item-conversion]').count(), item.cardId ? 1 : 0);
          assert.match(await face.locator('.item-rarity').innerText(), /Comum|Incomum|Raro|Lendário/i);
        }
        const faces = await page.locator('.item-face').evaluateAll((nodes) => nodes.map((node) => node.outerHTML));
        await page.screenshot({ path: path.join(output, 'loja-2d-' + name + '.png'), fullPage: true });
        // A review composition using real production faces, with only shop actions removed.
        await page.evaluate((faces) => {
          document.getElementById('app').innerHTML = '<main class="a05-gallery"><h1>Relíquias · 20 itens v2</h1><section>' + faces.join('') + '</section></main>';
          document.querySelectorAll('[data-role=item-actions],.item-price-tag').forEach((node) => node.remove());
          document.querySelectorAll('.item-face').forEach((node) => node.className = 'item-face');
          const style = document.createElement('style');
          style.textContent = '.a05-gallery{padding:24px;width:100%;background:var(--page);color:var(--steel)}.a05-gallery section{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:24px}.a05-gallery .item-face{width:100%;grid-template-rows:auto 1fr;align-content:start}.a05-gallery .item-name{font-size:1.4rem}.a05-gallery h1{margin:0 0 24px}@media(max-width:540px){.a05-gallery{padding:16px}.a05-gallery section{grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}.a05-gallery .item-name{font-size:1.05rem}}';
          document.head.append(style);
        }, faces);
        await page.screenshot({ path: path.join(output, 'itens-galeria-' + name + '.png'), fullPage: true });
      } else {
        assert.equal(await page.locator('.loot-item-face').count(), 6);
        assert.ok(await page.locator('[data-role=loot-actions] button').count() > 6);
        await page.screenshot({ path: path.join(output, 'loot-' + name + '.png'), fullPage: true });
      }
      report.views.push({ viewport: name, fixture, overflow });
    }
    await page.goto('http://127.0.0.1:4189/a05-review');
    await page.evaluate(async () => {
      await import('/src/ui/theme.css');
      const { createWorldScene } = await import('/src/ui/world/scene.ts');
      const root = document.getElementById('app');
      root.innerHTML = '<canvas style="display:block;width:100vw;height:100dvh"></canvas>';
      window.a05Scene = await createWorldScene(root.querySelector('canvas'));
      window.a05Scene.resize(innerWidth, innerHeight);
    });
    const ids = ['pocao_menor', 'espada_flamejante_item', 'broquel_de_casca', 'coroa_do_rei_ossudo',
      'coracao_da_mae_raiz', 'coracao_do_dragao', 'brasa_eterna', 'escama_rubra', 'lanca_incandescente',
      ...itemData.map((item) => item.id).filter((id) => !['pocao_menor','espada_flamejante_item','broquel_de_casca','coroa_do_rei_ossudo','coracao_da_mae_raiz','coracao_do_dragao','brasa_eterna','escama_rubra','lanca_incandescente'].includes(id))];
    for (let batch = 0; batch < 4; batch++) {
      const batchIds = batch === 3 ? Array(9).fill(heaviest) : ids.slice(batch * 9, batch * 9 + 9);
      while (batchIds.length < 9) batchIds.push('brasa_eterna');
      const metrics = await page.evaluate(async (ids) => {
        ids.forEach((id, slot) => window.a05Scene.setShelfItem(slot, id));
        window.a05Scene.setCamera({ x: 3, y: 18, z: 20 }, 0, -Math.atan2(17, 17.5));
        for (let i = 0; i < 8; i++) await new Promise(requestAnimationFrame);
        return window.a05Scene.getStats();
      }, batchIds);
      assert.ok(metrics.calls <= 50, 'Draw call budget exceeded: ' + JSON.stringify(metrics));
      assert.ok(metrics.triangles <= 60000, 'Triangle budget exceeded: ' + JSON.stringify(metrics));
      report.budgets.push({ viewport: name, batch, ids: batchIds, ...metrics });
      await page.evaluate(async () => {
        window.a05Scene.setCamera({ x: 3, y: 1.5, z: -.1 }, 0, 0);
        for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
      });
      assert.equal(await page.locator('#app > canvas').count(), 1, 'Review renderer was replaced');
      assert.ok(await page.locator('#app > canvas').isVisible());
      await page.screenshot({ path: path.join(output, 'vitrine-3d-' + name + '-' + (batch + 1) + '.png') });
    }
    await page.evaluate(() => { window.a05Scene.dispose(); delete window.a05Scene; });
    // Catalog inspection of all real meshes, including props occluded by the counter.
    await page.evaluate(async (items) => {
      const { Scene, OrthographicCamera, WebGLRenderer, AmbientLight, DirectionalLight } = await import('/node_modules/three/build/three.module.js');
      const { createWorldMerchandise } = await import('/src/ui/world/worldMerchandise.ts');
      const { TOWN } = await import('/src/ui/palette.ts');
      const columns = innerWidth > 600 ? 5 : 2, rows = Math.ceil(items.length / columns);
      const h = rows * 240, worldWidth = columns * .8, worldHeight = h * worldWidth / innerWidth;
      const root = document.getElementById('app');
      root.style.cssText = 'display:block;position:relative;width:100%;height:' + h + 'px';
      root.replaceChildren();
      const renderer = new WebGLRenderer({ antialias: true });
      renderer.setSize(innerWidth, h);
      renderer.setClearColor(TOWN.ferro);
      root.append(renderer.domElement);
      const scene = new Scene();
      scene.add(new AmbientLight(TOWN.osso, 1.2));
      const light = new DirectionalLight(TOWN.osso, 3);
      light.position.set(-3, 5, 7); scene.add(light);
      const camera = new OrthographicCamera(-worldWidth / 2, worldWidth / 2, worldHeight / 2, -worldHeight / 2, .1, 30);
      camera.position.z = 10;
      items.forEach((item, i) => {
        const col = i % columns, row = Math.floor(i / columns);
        const model = createWorldMerchandise(item.id);
        model.position.set((col - (columns - 1) / 2) * .8, worldHeight / 2 - (row + .5) * worldHeight / rows - .27, 0);
        model.rotation.y = .25;
        scene.add(model);
        const label = document.createElement('div'); label.textContent = item.name;
        label.style.cssText = 'position:absolute;text-align:center;color:var(--steel);font:800 14px var(--font-body);left:' + col * 100 / columns + '%;width:' + 100 / columns + '%;top:' + ((row + 1) * 240 - 30) + 'px';
        root.append(label);
      });
      renderer.render(scene, camera);
      window.a05Catalog = { renderer, scene };
    }, itemData);
    await page.screenshot({ path: path.join(output, 'modelos-3d-galeria-' + name + '.png'), fullPage: true });
    await page.evaluate(() => {
      window.a05Catalog.scene.traverse((node) => { if (node.isMesh) { node.geometry.dispose(); node.material.dispose(); } });
      window.a05Catalog.renderer.dispose(); delete window.a05Catalog;
    });
    assert.deepEqual(errors, []);
    await context.close();
  }
  await writeFile(path.join(output, 'report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
} finally {
  await browser?.close();
  if (production) await new Promise((resolve) => production.httpServer.close(resolve));
  await source.close();
}
