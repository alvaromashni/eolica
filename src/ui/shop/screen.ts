import {
  finishShop,
  getActiveEvent,
  getCurrentCustomer,
  getShowcaseSize,
  placeItem,
  removeItem,
  resolveHaggle,
  serveCustomer,
  setPrice,
} from '../../engine/shop';
import type { ShopResult, ShopState } from '../../engine/shop';
import type { Customer, Item, ShopData } from '../../engine/types';
import { ensureArtDefs } from '../art/icons';
import { createItemFace } from '../art/itemFace';
import { useEl } from '../art/svg';
import type { AudioController, ShopAudioEvent } from '../audio/audio';

export interface ShopScreenHandle {
  destroy(): void;
}

export interface ShopScreenOptions {
  onChange?: (state: ShopState) => void;
  audio?: AudioController;
}

function createItemRow(
  item: Item,
  price: number,
  action: 'stock' | 'showcase',
  onAction: (action: 'place' | 'remove' | 'increase' | 'decrease' | 'select') => void,
): HTMLElement {
  const row = createItemFace(item, {
    price,
    compact: true,
    extraClass: action === 'showcase' ? 'showcase-item' : 'stock-item',
  });
  row.classList.add('deck-list-item');
  row.dataset.location = action;

  const actions = document.createElement('div');
  actions.dataset.role = 'item-actions';

  if (action === 'stock') {
    const expose = document.createElement('button');
    expose.type = 'button';
    expose.dataset.action = 'place-item';
    expose.dataset.itemId = item.id;
    expose.textContent = 'Expor';
    expose.addEventListener('click', () => onAction('place'));
    actions.append(expose);
  } else {
    const select = document.createElement('button');
    select.type = 'button';
    select.dataset.action = 'select-item';
    select.dataset.itemId = item.id;
    select.textContent = 'Selecionar';
    select.addEventListener('click', () => onAction('select'));

    const increase = document.createElement('button');
    increase.type = 'button';
    increase.dataset.action = 'increase-price';
    increase.dataset.itemId = item.id;
    increase.textContent = 'Aumentar preço';
    increase.addEventListener('click', () => onAction('increase'));

    const decrease = document.createElement('button');
    decrease.type = 'button';
    decrease.dataset.action = 'decrease-price';
    decrease.dataset.itemId = item.id;
    decrease.textContent = 'Diminuir preço';
    decrease.addEventListener('click', () => onAction('decrease'));

    const remove = document.createElement('button');
    remove.type = 'button';
    remove.dataset.action = 'remove-item';
    remove.dataset.itemId = item.id;
    remove.textContent = 'Retirar';
    remove.addEventListener('click', () => onAction('remove'));

    actions.append(select, increase, decrease, remove);
  }

  row.append(actions);
  return row;
}

function createCustomerLabel(customer: Customer | null): HTMLElement {
  const label = document.createElement('p');
  label.dataset.role = 'current-customer';
  if (customer) {
    label.dataset.customerId = customer.id;
    label.textContent = `Cliente atual: ${customer.name}`;
  } else {
    label.textContent = 'Não há mais clientes na fila.';
  }
  return label;
}

import { createJuice } from '../juice';

export function createShopScreen(
  root: HTMLElement,
  data: ShopData,
  initialState: ShopState,
  onFinish: (result: ShopResult) => void,
  options?: ShopScreenOptions,
): ShopScreenHandle {
  let state = initialState;
  let selectedItemId: string | null = state.showcase[0] ?? null;
  let errorMessage: string | null = null;
  const juice = createJuice();
  let displayedGold = state.goldEarned;
  let displayedInteraction = state.lastInteraction;

  function itemById(itemId: string): Item | undefined {
    return data.itemsById.get(itemId);
  }

  function runAction(action: 'place' | 'remove' | 'increase' | 'decrease', itemId: string): void {
    const item = itemById(itemId);
    if (!item) return;
    let result;
    if (action === 'place') {
      result = placeItem(state, itemId, data);
    } else if (action === 'remove') {
      result = removeItem(state, itemId);
    } else {
      const currentPrice = state.prices[itemId] ?? item.baseValue;
      const delta = action === 'increase' ? data.shop.priceRange.step : -data.shop.priceRange.step;
      result = setPrice(state, itemId, currentPrice + delta, data);
    }
    if (!result.ok) {
      errorMessage = 'Não foi possível alterar esse item.';
      redraw();
      return;
    }
    state = result.state;
    const actionEvent: ShopAudioEvent =
      action === 'place'
        ? { kind: 'item_placed' }
        : action === 'remove'
          ? { kind: 'item_removed' }
          : { kind: 'price_changed' };
    options?.audio?.handleEvents('shop', [actionEvent]);
    options?.onChange?.(state);
    selectedItemId = action === 'remove' ? state.showcase[0] ?? null : itemId;
    errorMessage = null;
    redraw();
  }

  function handleServe(itemId: string): void {
    selectedItemId = itemId;
    const prevGold = state.goldEarned;
    const result = serveCustomer(state, itemId, data);
    if (!result.ok) {
      errorMessage = 'Escolha um item exposto para atender o cliente.';
      redraw();
      return;
    }
    state = result.state;
    const shopEvents: ShopAudioEvent[] = [];
    if (state.lastInteraction) {
      shopEvents.push({ kind: 'reaction', reaction: state.lastInteraction.reaction });
    }
    if (state.goldEarned > prevGold) {
      shopEvents.push({ kind: 'sale' });
    }
    options?.audio?.handleEvents('shop', shopEvents);
    options?.onChange?.(state);
    errorMessage = null;
    redraw();
  }

  function handleHaggle(accept: boolean): void {
    const prevGold = state.goldEarned;
    const result = resolveHaggle(state, accept, data);
    if (!result.ok) return;
    state = result.state;
    const shopEvents: ShopAudioEvent[] = [];
    if (state.lastInteraction) {
      shopEvents.push({ kind: 'reaction', reaction: state.lastInteraction.reaction });
    }
    if (state.goldEarned > prevGold) {
      shopEvents.push({ kind: 'sale' });
    }
    options?.audio?.handleEvents('shop', shopEvents);
    options?.onChange?.(state);
    errorMessage = null;
    redraw();
  }

  function render(): void {
    ensureArtDefs();
    const panel = document.createElement('main');
    panel.className = 'encounter-panel shop-screen';
    panel.dataset.phase = 'shop';

    const title = document.createElement('h1');
    title.className = 'encounter-title';
    title.textContent = 'Loja';

    const intro = document.createElement('p');
    intro.className = 'encounter-text';
    intro.textContent = 'Exponha seus itens, defina os preços e atenda os clientes um por vez.';
    panel.append(title, intro);

    const event = getActiveEvent(state, data);
    const eventBox = document.createElement('section');
    eventBox.dataset.role = 'demand-event';
    if (event) {
      eventBox.dataset.eventId = event.id;
      const eventTitle = document.createElement('h2');
      eventTitle.textContent = event.name;
      const eventText = document.createElement('p');
      eventText.textContent = event.text;
      eventBox.append(eventTitle, eventText);
    } else {
      eventBox.textContent = 'Sem evento de demanda hoje.';
    }
    panel.append(eventBox);

    const customerSection = document.createElement('section');
    customerSection.dataset.role = 'customer';
    customerSection.append(createCustomerLabel(getCurrentCustomer(state, data)));

    const queue = document.createElement('ol');
    queue.dataset.role = 'customer-queue';
    for (const customerId of state.customerQueue) {
      const customer = data.customers.find((candidate) => candidate.id === customerId);
      if (!customer) continue;
      const entry = document.createElement('li');
      entry.dataset.customerId = customer.id;
      entry.textContent = customer.name;
      queue.append(entry);
    }
    customerSection.append(queue);

    const interaction = document.createElement('output');
    interaction.dataset.role = 'reaction';
    interaction.dataset.reaction = state.lastInteraction?.reaction ?? 'none';
    interaction.textContent = state.lastInteraction?.message ?? 'Aguardando atendimento.';
    customerSection.append(interaction);

    if (state.lastInteraction?.ceiling !== null && state.lastInteraction?.ceiling !== undefined) {
      const ceiling = document.createElement('p');
      ceiling.dataset.role = 'price-ceiling';
      ceiling.textContent = `Teto: ${state.lastInteraction.ceiling} ouro`;
      customerSection.append(ceiling);
    }
    if (state.lastInteraction?.counterOffer !== null && state.lastInteraction?.counterOffer !== undefined) {
      const counter = document.createElement('p');
      counter.dataset.role = 'counteroffer';
      counter.textContent = `Contraproposta: ${state.lastInteraction.counterOffer} ouro`;
      customerSection.append(counter);
    }

    if (state.pendingHaggle) {
      const accept = document.createElement('button');
      accept.type = 'button';
      accept.dataset.action = 'accept-counteroffer';
      accept.textContent = 'Aceitar contraproposta';
      accept.addEventListener('click', () => handleHaggle(true));
      const refuse = document.createElement('button');
      refuse.type = 'button';
      refuse.dataset.action = 'refuse-counteroffer';
      refuse.textContent = 'Recusar contraproposta';
      refuse.addEventListener('click', () => handleHaggle(false));
      customerSection.append(accept, refuse);
    } else {
      const selected = selectedItemId ?? state.showcase[0] ?? null;
      const serve = document.createElement('button');
      serve.type = 'button';
      serve.dataset.action = 'serve-customer';
      serve.dataset.itemId = selected ?? '';
      serve.disabled = selected === null || state.currentCustomerId === null;
      serve.textContent = 'Atender cliente';
      serve.addEventListener('click', () => {
        if (selected) handleServe(selected);
      });
      customerSection.append(serve);
    }
    panel.append(customerSection);

    const inventory = document.createElement('section');
    inventory.dataset.role = 'shop-inventory';
    const stockTitle = document.createElement('h2');
    stockTitle.textContent = `Estoque (${state.stock.length})`;
    const stockList = document.createElement('ul');
    for (const itemId of state.stock) {
      const item = itemById(itemId);
      if (!item) continue;
      stockList.append(createItemRow(item, state.prices[item.id] ?? item.baseValue, 'stock', (action) => {
        if (action === 'place') runAction('place', item.id);
      }));
    }
    if (state.stock.length === 0) {
      const empty = document.createElement('li');
      empty.textContent = 'Nenhum item guardado no estoque.';
      stockList.append(empty);
    }
    inventory.append(stockTitle, stockList);

    const showcaseTitle = document.createElement('h2');
    showcaseTitle.textContent = `Vitrine (${state.showcase.length}/${getShowcaseSize(state, data)})`;
    const showcaseList = document.createElement('div');
    showcaseList.dataset.role = 'showcase';
    for (const itemId of state.showcase) {
      const item = itemById(itemId);
      if (!item) continue;
      showcaseList.append(createItemRow(item, state.prices[item.id] ?? item.baseValue, 'showcase', (action) => {
        if (action === 'select') selectedItemId = item.id;
        if (action === 'remove' || action === 'increase' || action === 'decrease') runAction(action, item.id);
        if (action === 'select') redraw();
      }));
    }
    if (state.showcase.length === 0) {
      const empty = document.createElement('p');
      empty.textContent = 'A vitrine está vazia.';
      showcaseList.append(empty);
    }
    inventory.append(showcaseTitle, showcaseList);
    panel.append(inventory);

    const gold = document.createElement('p');
    gold.dataset.role = 'gold-earned';
    gold.append(useEl('i-coin'), document.createTextNode(`Ouro ganho na loja: ${state.goldEarned}`));
    panel.append(gold);

    if (errorMessage) {
      const error = document.createElement('p');
      error.dataset.role = 'shop-error';
      error.textContent = errorMessage;
      panel.append(error);
    }

    const finish = document.createElement('button');
    finish.type = 'button';
    finish.dataset.action = 'finish-shop';
    finish.disabled = state.pendingHaggle !== null;
    finish.textContent = 'Encerrar loja';
    finish.addEventListener('click', () => onFinish(finishShop(state)));
    panel.append(finish);

    root.replaceChildren(panel);
  }

  function redraw(): void {
    render();
    const reaction = root.querySelector('[data-role="reaction"]');
    if (state.lastInteraction !== displayedInteraction && reaction) juice.pop(reaction);
    displayedInteraction = state.lastInteraction;
    const earned = state.goldEarned - displayedGold;
    displayedGold = state.goldEarned;
    const counter = root.querySelector('[data-role="customer"]');
    const gold = root.querySelector('[data-role="gold-earned"]');
    if (earned > 0 && counter && gold) {
      juice.spawnCoinBurst(counter, gold);
      juice.spawnFloatingNumber(counter, `+${earned} ouro`, 'gold');
    }
  }

  redraw();

  return {
    destroy(): void {
      juice.destroy();
    },
  };
}
