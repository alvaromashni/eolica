import type { Item } from '../../engine/types';
import { ensureArtDefs } from './icons';
import { itemArt } from './itemArt';
import { svgEl, useEl } from './svg';

export interface ItemFaceOptions {
  price?: number;
  compact?: boolean;
  extraClass?: string;
}

const RARITY_LABEL: Record<Item['rarity'], string> = {
  common: 'Comum',
  uncommon: 'Incomum',
  rare: 'Raro',
  legendary: 'Lendário',
};

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = '',
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function coinLine(className: string, label: string, value: number): HTMLElement {
  const line = el('span', className);
  line.append(useEl('i-coin'), document.createTextNode(`${label}: ${value} ouro`));
  return line;
}

/** Cria a face ilustrada de uma relíquia, sem incluir suas ações. */
export function createItemFace(item: Item, opts: ItemFaceOptions = {}): HTMLElement {
  ensureArtDefs();

  const classes = ['item-face'];
  if (opts.compact) classes.push('is-compact');
  if (opts.extraClass) classes.push(opts.extraClass);

  const face = el('article', classes.join(' '));
  face.tabIndex = 0;
  face.dataset.itemId = item.id;
  face.dataset.rarity = item.rarity;
  if (item.set) face.dataset.itemSet = item.set;
  if (item.cardId) face.dataset.cardId = item.cardId;
  face.setAttribute('aria-label', `${item.name}. Raridade: ${RARITY_LABEL[item.rarity]}. ${item.description}${item.set ? ' Peça de conjunto.' : ''}${item.cardId ? ' Pode virar carta.' : ''}`);

  const art = el('div', 'item-art');
  art.append(svgEl('0 0 100 100', itemArt(item.id), 'ink'));

  const rarity = el('span', 'item-rarity', `Raridade: ${RARITY_LABEL[item.rarity]}`);
  const name = el('h3', 'item-name', item.name);
  const description = el('p', 'item-description', item.description);
  const value = coinLine('item-value', 'Valor', item.baseValue);
  value.dataset.role = 'item-value';

  const details = el('div', 'item-details');
  details.append(rarity, name, description, value);
  const badges = el('div', 'item-badges');
  if (item.set) {
    const set = el('span', 'item-set-seal', 'Conjunto');
    set.dataset.role = 'item-set';
    const label = item.set.replace(/_/g, ' ');
    set.title = `Conjunto: ${label}`;
    set.setAttribute('aria-label', `Peça do conjunto ${label}`);
    badges.append(set);
  }
  if (item.cardId) {
    const badge = el('span', 'item-card-seal item-conversion-badge', 'Vira carta');
    badge.dataset.role = 'item-conversion';
    badge.title = `Vira carta: ${item.cardId}`;
    badges.append(badge);
  }
  if (badges.childElementCount > 0) details.append(badges);
  face.append(art, details);

  if (opts.price !== undefined) {
    const priceTag = el('div', 'item-price-tag');
    priceTag.append(el('span', 'item-price-string', `Preço atual: ${opts.price} ouro`), useEl('i-coin'));
    face.append(priceTag);
  }

  return face;
}
