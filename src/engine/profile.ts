import { equipItem, isEquippable } from './equip';
import type { LootDecision, RunState } from './run';
import type { ShopResult } from './shop';
import type { Config, Item } from './types';

export interface ProfileState {
  deck: string[];
  gold: number;
  stock: string[];
  backpackSlots: number;
  showcaseSlots?: number;
  unlockedDungeons?: string[];
  upgradeLevels?: Record<string, number>;
}

export interface RunResultSummary {
  outcome: 'victory' | 'defeat';
  goldEarned: number;
  equippedCardIds: string[];
  soldItemIds: string[];
}

export interface ApplyRunOutput {
  profile: ProfileState;
  summary: RunResultSummary;
}

export function cloneProfile(profile: ProfileState): ProfileState {
  const next: ProfileState = {
    deck: [...profile.deck],
    gold: profile.gold,
    stock: [...profile.stock],
    backpackSlots: profile.backpackSlots,
  };
  if (profile.showcaseSlots !== undefined) {
    next.showcaseSlots = profile.showcaseSlots;
  }
  if (profile.unlockedDungeons !== undefined) {
    next.unlockedDungeons = [...profile.unlockedDungeons];
  }
  if (profile.upgradeLevels !== undefined) {
    next.upgradeLevels = { ...profile.upgradeLevels };
  }
  return next;
}

export function createProfile(data: { config: Config; shop?: { showcaseSize: number } }): ProfileState {
  const profile: ProfileState = {
    deck: [...data.config.startingDeck],
    gold: 0,
    stock: [],
    backpackSlots: data.config.backpack.startSlots,
  };
  if (data.shop) {
    profile.showcaseSlots = data.shop.showcaseSize;
  }
  return profile;
}

export function applyRunResult(
  profile: ProfileState,
  run: RunState,
  decisions: readonly LootDecision[],
  data: { itemsById: ReadonlyMap<string, Item> },
): ApplyRunOutput {
  if (run.phase === 'defeat') {
    return {
      profile: { ...cloneProfile(profile), gold: profile.gold + run.gold },
      summary: {
        outcome: 'defeat',
        goldEarned: run.gold,
        equippedCardIds: [],
        soldItemIds: [],
      },
    };
  }

  if (run.phase !== 'victory') {
    throw new Error(`Resultado de run inválido para aplicar: fase "${run.phase}".`);
  }

  if (decisions.length !== run.backpack.items.length) {
    throw new Error('Cada item da mochila precisa de uma decisão de loot.');
  }

  let nextDeck = [...run.deck];
  const nextStock = [...profile.stock];
  const equippedCardIds: string[] = [];
  const soldItemIds: string[] = [];

  run.backpack.items.forEach((itemId, index) => {
    const item = data.itemsById.get(itemId);
    if (!item) {
      throw new Error(`Item desconhecido no loot: "${itemId}".`);
    }
    const decision = decisions[index]!;
    if (decision !== 'sell' && decision !== 'equip') {
      throw new Error(`Decisão de loot inválida para o item "${item.id}".`);
    }
    if (decision === 'equip') {
      if (!isEquippable(item)) {
        throw new Error(`Item "${item.id}" não pode ser equipado.`);
      }
      nextDeck = equipItem(nextDeck, item);
      equippedCardIds.push(item.cardId!);
    } else {
      nextStock.push(itemId);
      soldItemIds.push(itemId);
    }
  });

  return {
    profile: {
      ...cloneProfile(profile),
      deck: nextDeck,
      gold: profile.gold + run.gold,
      stock: nextStock,
    },
    summary: {
      outcome: 'victory',
      goldEarned: run.gold,
      equippedCardIds,
      soldItemIds,
    },
  };
}

export function applyShopResult(profile: ProfileState, result: ShopResult): ProfileState {
  // A loja começa com uma cópia do estoque do perfil, então o estoque que sobrou
  // é o novo estoque (inclusive cópias repetidas do mesmo item).
  return {
    ...cloneProfile(profile),
    gold: profile.gold + result.goldEarned,
    stock: [...result.stock],
  };
}
