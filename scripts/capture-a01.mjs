import { chromium } from 'playwright';

const baseUrl = process.env.A01_BASE_URL ?? 'http://127.0.0.1:4173';
const outputDir = 'art/screens/a01';
const viewports = [
  { name: 'desktop', width: 1280, height: 720 },
  { name: 'phone', width: 390, height: 844 },
];

const itemIds = [
  'pocao_menor',
  'escudo_rachado',
  'anel_de_cobre',
  'adaga_de_osso',
  'elmo_do_cavaleiro',
  'coroa_do_rei_ossudo',
];

async function renderHarness(page, mode) {
  await page.evaluate(async ({ screenMode, ids }) => {
    const d = await import('/src/data/index.ts');
    const shopEngine = await import('/src/engine/shop.ts');
    const profileEngine = await import('/src/engine/profile.ts');
    const shopUi = await import('/src/ui/shop/screen.ts');
    const itemUi = await import('/src/ui/art/itemFace.ts');
    const combatUi = await import('/src/ui/combat/render.ts');
    const { ensureArtDefs } = await import('/src/ui/art/icons.ts');

    ensureArtDefs();
    const root = document.querySelector('#app');
    if (!root) throw new Error('app root not found');
    root.replaceChildren();

    const makeButton = (text, className, dataset = {}) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = className;
      button.textContent = text;
      for (const [key, value] of Object.entries(dataset)) button.dataset[key] = value;
      return button;
    };

    const makeTopbar = () => {
      const bar = document.createElement('header');
      bar.className = 'run-topbar';
      bar.innerHTML = `
        <div class="run-topbar-stats">
          <span class="run-stat run-stat-hp">❤ 42/60</span>
          <span class="run-stat run-stat-gold">● 180 ouro</span>
        </div>
        <div class="run-topbar-actions">
          <button type="button" class="run-deck-btn">Mochila 6/6</button>
          <button type="button" class="run-deck-btn">Baralho (10)</button>
          <span class="seed-badge">seed: 4242</span>
        </div>`;
      return bar;
    };

    const makeShell = () => {
      const shell = document.createElement('div');
      shell.className = 'run-shell';
      shell.append(makeTopbar());
      const content = document.createElement('div');
      content.className = 'run-content';
      shell.append(content);
      root.append(shell);
      return content;
    };

    const items = ids.map((id) => d.itemsById.get(id)).filter(Boolean);

    if (screenMode === 'shop') {
      const content = makeShell();
      const profile = profileEngine.createProfile(d.gameData);
      profile.stock = ids.slice(0, 5);
      const shopData = { itemsById: d.itemsById, customers: d.customers, shop: d.shop };
      let state = shopEngine.startShop(42, profile, shopData);
      for (const id of profile.stock.slice(0, 3)) {
        const placed = shopEngine.placeItem(state, id, shopData);
        if (placed.ok) state = placed.state;
      }
      shopUi.createShopScreen(content, shopData, state, () => {});
      return;
    }

    if (screenMode === 'backpack-modal') {
      const content = makeShell();
      const overlay = document.createElement('div');
      overlay.className = 'outcome-overlay';
      const dialog = document.createElement('div');
      dialog.className = 'deck-dialog backpack-dialog';
      dialog.dataset.modal = 'backpack';
      dialog.setAttribute('role', 'dialog');
      dialog.setAttribute('aria-label', 'Mochila');
      const header = document.createElement('div');
      header.className = 'deck-dialog-header';
      const title = document.createElement('h2');
      title.className = 'deck-dialog-title';
      title.textContent = 'Mochila (6/6)';
      header.append(title, makeButton('Fechar', 'run-deck-btn'));
      const list = document.createElement('ul');
      list.className = 'deck-list';
      items.forEach((item, index) => {
        const face = itemUi.createItemFace(item, { compact: true, extraClass: 'backpack-item' });
        face.classList.add('deck-list-item');
        face.dataset.slotIndex = String(index);
        list.append(face);
      });
      dialog.append(header, list);
      overlay.append(dialog);
      content.parentElement.append(overlay);
      return;
    }

    const panel = document.createElement('section');
    panel.className = `encounter-panel ${screenMode === 'backpack-full' ? 'backpack-full-screen' : 'loot-screen'}`;
    panel.dataset.phase = screenMode === 'backpack-full' ? 'backpack_full' : 'loot';
    const title = document.createElement('h1');
    title.className = 'encounter-title';
    title.textContent = screenMode === 'backpack-full' ? 'Mochila cheia' : 'Vender ou Equipar';
    const text = document.createElement('p');
    text.className = 'encounter-text';
    text.textContent = screenMode === 'backpack-full'
      ? 'Escolha um item da mochila para trocar pelo novo, ou largue o item novo.'
      : 'Você voltou vivo! Decida o destino de cada tesouro: vender na loja ou equipar no seu baralho permanente.';
    panel.append(title, text);

    if (screenMode === 'backpack-full') {
      const newBox = document.createElement('div');
      newBox.dataset.role = 'new-item';
      const label = document.createElement('h2');
      label.textContent = 'Item encontrado';
      newBox.append(label, itemUi.createItemFace(d.itemsById.get('espada_flamejante_item'), { compact: true, extraClass: 'new-item-face' }));
      const list = document.createElement('ul');
      list.className = 'deck-list';
      list.dataset.role = 'current-items';
      items.forEach((item, index) => {
        const face = itemUi.createItemFace(item, { compact: true, extraClass: 'replace-item' });
        face.classList.add('deck-list-item');
        face.dataset.slotIndex = String(index);
        face.append(makeButton('Trocar', 'secondary-btn', { action: 'replace', replaceIndex: String(index) }));
        list.append(face);
      });
      panel.append(newBox, list, makeButton('Largar o novo', 'restart-btn', { action: 'drop-new' }));
    } else {
      const list = document.createElement('div');
      list.dataset.role = 'loot-list';
      items.slice(0, 2).forEach((item, index) => {
        const row = itemUi.createItemFace(item, { compact: true, extraClass: 'loot-item-face' });
        row.classList.add('deck-list-item');
        row.dataset.lootIndex = String(index);
        row.dataset.decision = index === 1 ? 'equip' : 'sell';
        if (item.cardId) {
          const card = d.cardsById.get(item.cardId);
          if (card) {
            const preview = combatUi.createCardFace(card, 'loot-card-preview');
            preview.disabled = true;
            row.append(preview);
          }
        }
        const actions = document.createElement('div');
        actions.dataset.role = 'loot-actions';
        actions.append(
          makeButton(`Vender (${item.baseValue} ouro)`, index === 1 ? 'secondary-btn' : 'restart-btn', { decision: 'sell' }),
          ...(item.cardId ? [makeButton('Equipar', index === 1 ? 'restart-btn' : 'secondary-btn', { decision: 'equip' })] : []),
        );
        row.append(actions);
        list.append(row);
      });
      panel.append(list, makeButton('Confirmar', 'restart-btn', { action: 'confirm-loot' }));
    }

    makeShell().append(panel);
  }, { screenMode: mode, ids: itemIds });
}

const browser = await chromium.launch({ headless: true });
try {
  for (const viewport of viewports) {
    const page = await browser.newPage({ viewport });
    await page.goto(`${baseUrl}/?seed=4242`);
    await page.waitForLoadState('networkidle');
    for (const mode of ['shop', 'backpack-full', 'loot', 'backpack-modal']) {
      await renderHarness(page, mode);
      await page.screenshot({
        path: `${outputDir}/${mode}-${viewport.name}.png`,
        fullPage: true,
      });
    }
    await page.close();
  }
} finally {
  await browser.close();
}
