// Ponto único de conversão de item para poder do jogador (atualmente: carta no baralho).
// Se a decisão mudar para relíquia passiva, só este arquivo precisa mudar.

import type { Item } from './types';

export function isEquippable(item: Item): boolean {
  return item.cardId !== null;
}

export function equipItem(deck: readonly string[], item: Item): string[] {
  if (item.cardId === null) {
    throw new Error(`Item "${item.id}" não é convertível em carta.`);
  }
  return [...deck, item.cardId];
}
