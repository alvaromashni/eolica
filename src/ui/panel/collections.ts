// Conteúdo dos painéis de Baralho e Mochila/Estoque.
import type { Card, CardType, Item } from '../../engine/types';
import { createItemFace } from '../art/itemFace';
import { createCardFace } from '../combat/render';
import { el } from './panel';

const FILTERS: ReadonlyArray<{ value: 'all' | CardType; label: string }> = [
  { value: 'all', label: 'Todas' },
  { value: 'attack', label: 'Ataque' },
  { value: 'defense', label: 'Defesa' },
  { value: 'skill', label: 'Habilidade' },
];

export function renderDeckBody(
  deck: readonly string[],
  cardsById: ReadonlyMap<string, Card>,
): HTMLElement {
  const root = el('div');
  root.dataset.role = 'deck-panel';
  root.style.display = 'grid';
  root.style.gap = '0.85rem';

  const groups = new Map<string, { card: Card; count: number }>();
  for (const cardId of deck) {
    const card = cardsById.get(cardId);
    if (!card) continue;
    const found = groups.get(cardId);
    if (found) found.count += 1;
    else groups.set(cardId, { card, count: 1 });
  }
  const entries = [...groups.values()];

  const lead = el('p', 'game-panel-lead', `${deck.length} cartas no baralho. Elas são sorteadas a cada turno de combate.`);
  const filters = el('div', 'game-panel-filters');
  filters.setAttribute('role', 'group');
  filters.setAttribute('aria-label', 'Filtrar baralho por tipo');
  const grid = el('ul', 'game-panel-grid');
  grid.dataset.role = 'deck-grid';

  let filter: 'all' | CardType = 'all';
  function paint(): void {
    for (const btn of filters.querySelectorAll<HTMLButtonElement>('button')) {
      btn.setAttribute('aria-pressed', String(btn.dataset.value === filter));
    }
    grid.replaceChildren();
    const shown = entries.filter((e) => filter === 'all' || e.card.type === filter);
    if (shown.length === 0) {
      const empty = el('li', 'game-panel-empty', 'Nenhuma carta desse tipo.');
      empty.style.gridColumn = '1 / -1';
      grid.append(empty);
      return;
    }
    for (const { card, count } of shown) {
      const li = el('li', 'deck-slot');
      li.dataset.cardId = card.id;
      const face = createCardFace(card, 'deck-card-preview');
      face.disabled = true;
      if (card.upgraded) face.dataset.upgraded = 'true';
      li.append(face);
      if (count > 1) {
        const badge = el('span', 'deck-slot-count', `×${count}`);
        badge.setAttribute('aria-label', `${count} cópias`);
        li.append(badge);
      }
      grid.append(li);
    }
  }
  for (const opt of FILTERS) {
    const btn = el('button', 'settings-pill-btn', opt.label);
    btn.type = 'button';
    btn.dataset.value = opt.value;
    btn.dataset.filter = opt.value;
    btn.addEventListener('click', () => {
      filter = opt.value;
      paint();
    });
    filters.append(btn);
  }
  paint();
  root.append(lead, filters, grid);
  return root;
}

export interface ItemsBodyOptions {
  items: readonly string[];
  itemsById: ReadonlyMap<string, Item>;
  lead: string;
  emptyText: string;
  /** Agrupa itens iguais num cartão com contagem (estoque). */
  grouped?: boolean;
  role: string;
}

export function renderItemsBody(options: ItemsBodyOptions): HTMLElement {
  const root = el('div');
  root.dataset.role = options.role;
  root.style.display = 'grid';
  root.style.gap = '0.85rem';
  root.append(el('p', 'game-panel-lead', options.lead));

  if (options.items.length === 0) {
    root.append(el('p', 'game-panel-empty', options.emptyText));
    return root;
  }
  const list = el('ul', 'game-panel-items');
  const counts = new Map<string, number>();
  const order: Array<{ id: string; slot: number }> = [];
  options.items.forEach((id, slot) => {
    if (options.grouped) {
      if (!counts.has(id)) order.push({ id, slot });
      counts.set(id, (counts.get(id) ?? 0) + 1);
    } else {
      order.push({ id, slot });
    }
  });
  for (const { id, slot } of order) {
    const item = options.itemsById.get(id);
    if (!item) continue;
    const li = el('li');
    li.dataset.slotIndex = String(slot);
    const face = createItemFace(item, { compact: true, extraClass: 'backpack-item' });
    const count = counts.get(id) ?? 1;
    if (options.grouped && count > 1) {
      const name = face.querySelector('.item-name');
      if (name) name.append(el('span', 'item-stack-count', `×${count}`));
    }
    li.append(face);
    list.append(li);
  }
  root.append(list);
  return root;
}
