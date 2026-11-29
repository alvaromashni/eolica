import { cards } from '../data';
import type { Card } from '../engine/types';

function createCardElement(card: Card): HTMLLIElement {
  const item = document.createElement('li');
  item.className = `card-item rarity-${card.rarity}`;

  const header = document.createElement('div');
  header.className = 'card-header';

  const title = document.createElement('strong');
  title.textContent = card.name;

  const cost = document.createElement('span');
  cost.className = 'card-cost';
  cost.textContent = `Custo: ${card.cost}`;

  header.append(title, cost);

  const meta = document.createElement('div');
  meta.className = 'card-meta';
  meta.textContent = `${card.type} · ${card.rarity} · origem: ${card.source}`;

  const desc = document.createElement('p');
  desc.className = 'card-description';
  desc.textContent = card.description;

  item.append(header, meta, desc);
  return item;
}

function render(): void {
  const root = document.getElementById('app');
  if (!root) {
    return;
  }

  root.innerHTML = '';

  const loading = document.createElement('p');
  loading.id = 'loading';
  loading.textContent = 'Carregando...';
  root.append(loading);

  queueMicrotask(() => {
    root.innerHTML = '';

    const heading = document.createElement('h1');
    heading.textContent = 'Cartas carregadas';

    const list = document.createElement('ul');
    list.className = 'card-list';

    for (const card of cards) {
      list.append(createCardElement(card));
    }

    root.append(heading, list);
  });
}

render();
