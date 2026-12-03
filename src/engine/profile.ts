import { equipItem, isEquippable } from './equip';
import type { LootDecision, RunState } from './run';
import type { ShopResult } from './shop';
import type { Config, Dungeon, Item } from './types';

export interface ProfileState {
  deck: string[];
  gold: number;
  stock: string[];
  backpackSlots: number;
  showcaseSlots?: number;
  unlockedDungeons?: string[];
  upgradeLevels?: Record<string, number>;
  defeatedBosses?: string[];
  runsCompleted?: number;
  runsLost?: number;
  gameCompleted?: boolean;
  lastAppliedRunKey?: string;
}

export interface RunResultSummary {
  outcome: 'victory' | 'defeat';
  goldEarned: number;
  equippedCardIds: string[];
  soldItemIds: string[];
  unlockedDungeonIds: string[];
  gameCompletedNow?: boolean;
}

export interface ApplyRunOutput {
  profile: ProfileState;
  summary: RunResultSummary;
}

export function isDungeonUnlocked(
  profile: ProfileState,
  dungeon: Dungeon,
): boolean {
  if (dungeon.unlock === null) return true;
  if ((profile.unlockedDungeons ?? []).includes(dungeon.id)) return true;
  switch (dungeon.unlock.kind) {
    case 'bossDefeated':
      return (profile.defeatedBosses ?? []).includes(dungeon.unlock.dungeonId);
  }
}

export function getDungeonLockReason(
  profile: ProfileState,
  dungeon: Dungeon,
  data: { dungeonsById: ReadonlyMap<string, Dungeon> },
): string | null {
  if (isDungeonUnlocked(profile, dungeon)) return null;
  if (dungeon.unlock === null) return null;
  switch (dungeon.unlock.kind) {
    case 'bossDefeated': {
      const required = data.dungeonsById.get(dungeon.unlock.dungeonId);
      const name = required ? required.name : dungeon.unlock.dungeonId;
      return `Derrote o chefe da ${name}`;
    }
  }
}

export function isGameCompleted(
  profile: ProfileState,
  config?: { finalDungeonId?: string },
): boolean {
  if (profile.gameCompleted === true) return true;
  if (config?.finalDungeonId && (profile.defeatedBosses ?? []).includes(config.finalDungeonId)) {
    return true;
  }
  return false;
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
  if (profile.defeatedBosses !== undefined) {
    next.defeatedBosses = [...profile.defeatedBosses];
  }
  if (profile.runsCompleted !== undefined) {
    next.runsCompleted = profile.runsCompleted;
  }
  if (profile.runsLost !== undefined) {
    next.runsLost = profile.runsLost;
  }
  if (profile.gameCompleted !== undefined) {
    next.gameCompleted = profile.gameCompleted;
  }
  if (profile.lastAppliedRunKey !== undefined) {
    next.lastAppliedRunKey = profile.lastAppliedRunKey;
  }
  return next;
}

export function createProfile(data: { config: Config; shop?: { showcaseSize: number } }): ProfileState {
  const profile: ProfileState = {
    deck: [...data.config.startingDeck],
    gold: 0,
    stock: [],
    backpackSlots: data.config.backpack.startSlots,
    defeatedBosses: [],
    runsCompleted: 0,
    runsLost: 0,
  };
  if (data.shop) {
    profile.showcaseSlots = data.shop.showcaseSize;
  }
  return profile;
}

function runResultKey(run: RunState): string {
  return `${run.dungeonId}:${run.seed}:${run.rngState}:${run.phase}`;
}

export function applyRunResult(
  profile: ProfileState,
  run: RunState,
  decisions: readonly LootDecision[],
  data: {
    itemsById: ReadonlyMap<string, Item>;
    dungeonsById?: ReadonlyMap<string, Dungeon>;
    config?: Config;
  },
): ApplyRunOutput {
  if (run.phase !== 'defeat' && run.phase !== 'victory') {
    throw new Error(`Resultado de run inválido para aplicar: fase "${run.phase}".`);
  }

  const key = runResultKey(run);
  if (profile.lastAppliedRunKey === key) {
    return {
      profile: cloneProfile(profile),
      summary: {
        outcome: run.phase,
        goldEarned: 0,
        equippedCardIds: [],
        soldItemIds: [],
        unlockedDungeonIds: [],
      },
    };
  }

  if (run.phase === 'defeat') {
    const next = cloneProfile(profile);
    next.gold = profile.gold + run.gold;
    next.runsLost = (profile.runsLost ?? 0) + 1;
    next.lastAppliedRunKey = key;
    return {
      profile: next,
      summary: {
        outcome: 'defeat',
        goldEarned: run.gold,
        equippedCardIds: [],
        soldItemIds: [],
        unlockedDungeonIds: [],
      },
    };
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

  const defeatedBosses = [...(profile.defeatedBosses ?? [])];
  if (!defeatedBosses.includes(run.dungeonId)) {
    defeatedBosses.push(run.dungeonId);
  }

  const finalDungeonId = data.config?.finalDungeonId;
  const wasCompleted = isGameCompleted(profile, data.config);
  const completedNow =
    finalDungeonId !== undefined && run.dungeonId === finalDungeonId && !wasCompleted;
  const isNowCompleted =
    wasCompleted || (finalDungeonId !== undefined && run.dungeonId === finalDungeonId);

  const nextProfile: ProfileState = {
    ...cloneProfile(profile),
    deck: nextDeck,
    gold: profile.gold + run.gold,
    stock: nextStock,
    defeatedBosses,
    runsCompleted: (profile.runsCompleted ?? 0) + 1,
    ...(isNowCompleted ? { gameCompleted: true } : {}),
    lastAppliedRunKey: key,
  };

  const unlockedDungeonIds: string[] = [];
  if (data.dungeonsById) {
    for (const dungeon of data.dungeonsById.values()) {
      if (!isDungeonUnlocked(profile, dungeon) && isDungeonUnlocked(nextProfile, dungeon)) {
        unlockedDungeonIds.push(dungeon.id);
      }
    }
  }

  return {
    profile: nextProfile,
    summary: {
      outcome: 'victory',
      goldEarned: run.gold,
      equippedCardIds,
      soldItemIds,
      unlockedDungeonIds,
      ...(completedNow ? { gameCompletedNow: true } : {}),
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
