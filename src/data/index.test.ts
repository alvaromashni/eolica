import { describe, expect, it } from 'vitest';
import { cards, cardsById, config, enemies, items } from './index';

describe('integridade dos dados JSON', () => {
  it('carrega os lotes iniciais de dados', () => {
    expect(cards.length).toBeGreaterThan(0);
    expect(enemies.length).toBeGreaterThan(0);
    expect(items.length).toBeGreaterThan(0);
    expect(config.startingDeck.length).toBeGreaterThan(0);
  });

  it('todo cardId de item existe em cards.json', () => {
    for (const item of items) {
      if (item.cardId !== null) {
        expect(
          cardsById.has(item.cardId),
          `Item "${item.id}" referencia cardId inexistente "${item.cardId}"`,
        ).toBe(true);
      }
    }
  });

  it('todo id do startingDeck existe em cards.json', () => {
    for (const cardId of config.startingDeck) {
      expect(
        cardsById.has(cardId),
        `startingDeck referencia carta inexistente "${cardId}"`,
      ).toBe(true);
    }
  });

  it('não existem IDs duplicados em cards, enemies ou items', () => {
    expect(new Set(cards.map((c) => c.id)).size).toBe(cards.length);
    expect(new Set(enemies.map((e) => e.id)).size).toBe(enemies.length);
    expect(new Set(items.map((i) => i.id)).size).toBe(items.length);
  });
});
