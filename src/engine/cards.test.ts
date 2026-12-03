import { describe, expect, it } from 'vitest';
import {
  buildCardsMap,
  createUpgradedCard,
  getUpgradedCardId,
  isCardUpgradable,
  isCardUpgraded,
  upgradeCardInDeck,
} from './cards';
import type { Card } from './types';

const BASE_STRIKE: Card = {
  id: 'golpe',
  name: 'Golpe',
  type: 'attack',
  cost: 1,
  rarity: 'common',
  target: 'enemy',
  effects: [{ kind: 'damage', value: 6 }],
  source: 'starter',
  description: 'Causa 6 de dano.',
  upgrade: {
    effects: [{ kind: 'damage', value: 9 }],
    description: 'Causa 9 de dano.',
  },
};

const BASE_COST_REDUCTION: Card = {
  id: 'grito',
  name: 'Grito',
  type: 'skill',
  cost: 1,
  rarity: 'uncommon',
  target: 'self',
  effects: [{ kind: 'strength', value: 2 }],
  source: 'shop',
  description: 'Ganha 2 de Força.',
  upgrade: {
    cost: 0,
    description: 'Ganha 2 de Força.',
  },
};

const LEGENDARY_NO_UPGRADE: Card = {
  id: 'decreto',
  name: 'Decreto',
  type: 'skill',
  cost: 1,
  rarity: 'legendary',
  target: 'self',
  effects: [{ kind: 'block', value: 8 }],
  source: 'item',
  description: 'Ganha 8 de bloqueio.',
};

describe('melhoria de cartas (cards)', () => {
  it('gera versão melhorada com id+, nome+, custo/efeitos/descrição, upgraded e baseId', () => {
    const upgraded = createUpgradedCard(BASE_STRIKE);
    expect(upgraded).not.toBeNull();
    expect(upgraded).toEqual({
      id: 'golpe+',
      name: 'Golpe+',
      type: 'attack',
      cost: 1,
      rarity: 'common',
      target: 'enemy',
      effects: [{ kind: 'damage', value: 9 }],
      source: 'starter',
      description: 'Causa 9 de dano.',
      upgraded: true,
      baseId: 'golpe',
    });
    expect(isCardUpgraded(upgraded!)).toBe(true);
    expect(isCardUpgradable(upgraded!)).toBe(false);

    const cheaper = createUpgradedCard(BASE_COST_REDUCTION);
    expect(cheaper?.cost).toBe(0);
    expect(cheaper?.effects).toEqual([{ kind: 'strength', value: 2 }]);
  });

  it('carta sem upgrade não gera variante +', () => {
    expect(createUpgradedCard(LEGENDARY_NO_UPGRADE)).toBeNull();
    const map = buildCardsMap([BASE_STRIKE, LEGENDARY_NO_UPGRADE]);
    expect(map.has(getUpgradedCardId('golpe'))).toBe(true);
    expect(map.has(getUpgradedCardId('decreto'))).toBe(false);
  });

  it('upgradeCardInDeck troca apenas o índice alvo sem mutar o baralho e retorna motivos de falha', () => {
    const cardsById = buildCardsMap([BASE_STRIKE, LEGENDARY_NO_UPGRADE]);
    const deck = ['golpe', 'golpe', 'decreto'];
    const snapshot = [...deck];

    const ok = upgradeCardInDeck(deck, 1, { cardsById });
    expect(ok).toEqual({ ok: true, deck: ['golpe', 'golpe+', 'decreto'], upgradedCardId: 'golpe+' });
    expect(deck).toEqual(snapshot);

    expect(upgradeCardInDeck(ok.deck, 1, { cardsById })).toEqual({
      ok: false,
      deck: ok.deck,
      reason: 'already_upgraded',
    });
    expect(upgradeCardInDeck(deck, 2, { cardsById })).toEqual({
      ok: false,
      deck,
      reason: 'not_upgradable',
    });
    expect(upgradeCardInDeck(deck, 99, { cardsById })).toEqual({
      ok: false,
      deck,
      reason: 'invalid_index',
    });
    expect(upgradeCardInDeck(['fantasma'], 0, { cardsById })).toEqual({
      ok: false,
      deck: ['fantasma'],
      reason: 'unknown_card',
    });
  });
});
