import { createBackpack, replaceItem, tryAddItem } from './backpack';
import type { Backpack } from './backpack';
import { isCardUpgraded, upgradeCardInDeck } from './cards';
import { startCombat } from './combat';
import type { CombatEvent, CombatState } from './combat';
import { isEquippable } from './equip';
import { generateDungeonMap, moveTo } from './map';
import type { DungeonMap } from './map';
import type { ProfileState } from './profile';
import { createRng, restoreRng } from './rng';
import type { Rng } from './rng';
import type { Dungeon, EventOption, RunData } from './types';

export type LootDecision = 'sell' | 'equip';

export type RunPhase =
  | 'map'
  | 'combat'
  | 'reward'
  | 'campfire'
  | 'event'
  | 'chest'
  | 'backpack_full'
  | 'loot'
  | 'victory'
  | 'defeat';

export type RunPending =
  | null
  | {
      kind: 'combat';
      combat: CombatState;
      initialEvents: CombatEvent[];
      nodeType: 'combat' | 'elite' | 'boss';
    }
  | { kind: 'reward'; cardIds: string[]; pendingDropItemId: string | null }
  | { kind: 'campfire'; healAmount: number }
  | { kind: 'event'; eventId: string }
  | { kind: 'chest'; gold: number; itemId: string | null }
  | { kind: 'backpack_full'; itemId: string; returnTo: 'map' | 'loot' }
  | { kind: 'loot' };

export interface RunState {
  seed: number;
  dungeonId: string;
  rngState: number;
  map: DungeonMap;
  currentNodeId: string | null;
  completedNodeIds: string[];
  hp: number;
  maxHp: number;
  deck: string[];
  gold: number;
  backpack: Backpack;
  lootDecisions: LootDecision[];
  phase: RunPhase;
  pending: RunPending;
}

export type RunFailureReason =
  | 'wrong_phase'
  | 'node_not_available'
  | 'invalid_choice'
  | 'not_enough_gold';

export type RunActionResult =
  | { ok: true; state: RunState }
  | { ok: false; state: RunState; reason: RunFailureReason };

function cloneCombatState(combat: CombatState): CombatState {
  return {
    turn: combat.turn,
    rngState: combat.rngState,
    player: {
      hp: combat.player.hp,
      maxHp: combat.player.maxHp,
      block: combat.player.block,
      energy: combat.player.energy,
      statuses: { ...combat.player.statuses },
    },
    enemies: combat.enemies.map((enemy) => ({
      uid: enemy.uid,
      enemyId: enemy.enemyId,
      name: enemy.name,
      hp: enemy.hp,
      maxHp: enemy.maxHp,
      block: enemy.block,
      statuses: { ...enemy.statuses },
      intentIndex: enemy.intentIndex,
      nextIntent: { ...enemy.nextIntent },
    })),
    drawPile: combat.drawPile.map((card) => ({ ...card })),
    hand: combat.hand.map((card) => ({ ...card })),
    discardPile: combat.discardPile.map((card) => ({ ...card })),
    outcome: combat.outcome,
    goldReward: combat.goldReward,
  };
}

export function updateRunCombat(run: RunState, combat: CombatState): RunState {
  if (run.phase !== 'combat' || run.pending?.kind !== 'combat') {
    return {
      ...run,
      map: {
        ...run.map,
        nodes: run.map.nodes.map((node) => ({ ...node, nextIds: [...node.nextIds] })),
      },
      deck: [...run.deck],
      backpack: { capacity: run.backpack.capacity, items: [...run.backpack.items] },
      lootDecisions: [...run.lootDecisions],
    };
  }

  return {
    ...run,
    map: {
      ...run.map,
      nodes: run.map.nodes.map((node) => ({ ...node, nextIds: [...node.nextIds] })),
    },
    deck: [...run.deck],
    backpack: { capacity: run.backpack.capacity, items: [...run.backpack.items] },
    lootDecisions: [...run.lootDecisions],
    pending: {
      ...run.pending,
      combat: cloneCombatState(combat),
      initialEvents: [...run.pending.initialEvents],
    },
  };
}

export function updateRunCombatResult(
  run: RunState,
  combat: CombatState,
): RunActionResult {
  if (run.phase !== 'combat' || run.pending?.kind !== 'combat') {
    return { ok: false, state: run, reason: 'wrong_phase' };
  }
  return { ok: true, state: updateRunCombat(run, combat) };
}

export function setLootDecision(
  run: RunState,
  index: number,
  decision: LootDecision,
  data: RunData,
): RunActionResult {
  if (run.phase !== 'loot') {
    return { ok: false, state: run, reason: 'wrong_phase' };
  }
  const itemId = run.backpack.items[index];
  const item = itemId === undefined ? undefined : data.itemsById.get(itemId);
  if (!item || (decision !== 'sell' && decision !== 'equip')) {
    return { ok: false, state: run, reason: 'invalid_choice' };
  }
  if (decision === 'equip' && !isEquippable(item)) {
    return { ok: false, state: run, reason: 'invalid_choice' };
  }
  const decisions = [...run.lootDecisions];
  while (decisions.length < run.backpack.items.length) {
    decisions.push('sell');
  }
  decisions[index] = decision;
  return {
    ok: true,
    state: {
      ...run,
      map: {
        ...run.map,
        nodes: run.map.nodes.map((node) => ({ ...node, nextIds: [...node.nextIds] })),
      },
      deck: [...run.deck],
      backpack: { capacity: run.backpack.capacity, items: [...run.backpack.items] },
      lootDecisions: decisions,
    },
  };
}

function markCompleted(completedNodeIds: readonly string[], nodeId: string | null): string[] {
  if (nodeId === null || completedNodeIds.includes(nodeId)) {
    return [...completedNodeIds];
  }
  return [...completedNodeIds, nodeId];
}

function rollDrop(
  source: 'combat' | 'elite' | 'chest' | 'boss',
  dungeon: Dungeon,
  data: RunData,
  rng: Rng,
): string | null {
  if (source === 'boss') {
    return dungeon.drops.boss.itemId;
  }

  const rule = dungeon.drops[source];
  if (rng.next() >= rule.chance) {
    return null;
  }

  const allowedRarities = new Set(rule.rarities);
  const pool: string[] = [];
  for (const item of data.itemsById.values()) {
    if (item.dungeon === dungeon.id && allowedRarities.has(item.rarity)) {
      pool.push(item.id);
    }
  }
  pool.sort();

  if (pool.length === 0) {
    return null;
  }
  return rng.pick(pool);
}

function grantItemOrPrompt(
  run: RunState,
  itemId: string | null,
  returnTo: 'map' | 'loot',
): RunState {
  if (itemId === null) {
    return {
      ...run,
      phase: returnTo,
      pending: returnTo === 'loot' ? { kind: 'loot' } : null,
    };
  }

  const added = tryAddItem(run.backpack, itemId);
  if (added.ok) {
    return {
      ...run,
      backpack: added.backpack,
      phase: returnTo,
      pending: returnTo === 'loot' ? { kind: 'loot' } : null,
    };
  }

  return {
    ...run,
    phase: 'backpack_full',
    pending: { kind: 'backpack_full', itemId, returnTo },
  };
}

export function canChooseEventOption(run: RunState, option: EventOption): boolean {
  let projectedGold = run.gold;
  for (const effect of option.effects) {
    if (effect.kind === 'gold') {
      projectedGold += effect.value;
      if (projectedGold < 0) {
        return false;
      }
    }
  }
  return true;
}

export function startRun(
  seed: number,
  dungeonId: string,
  data: RunData,
  profile?: ProfileState,
): RunState {
  const dungeon = data.dungeonsById.get(dungeonId);
  if (!dungeon) {
    throw new Error(`Dungeon desconhecida: "${dungeonId}".`);
  }

  const rng = createRng(seed);
  const mapSeed = rng.int(1, 0x7fffffff);
  const map = generateDungeonMap(mapSeed, dungeon);

  const deck = profile ? [...profile.deck] : [...data.config.startingDeck];
  const backpackCapacity = profile ? profile.backpackSlots : data.config.backpack.startSlots;

  return {
    seed,
    dungeonId: dungeon.id,
    rngState: rng.getState(),
    map,
    currentNodeId: null,
    completedNodeIds: [],
    hp: data.config.player.maxHp,
    maxHp: data.config.player.maxHp,
    deck,
    gold: 0,
    backpack: createBackpack(backpackCapacity),
    lootDecisions: [],
    phase: 'map',
    pending: null,
  };
}

export function enterNode(run: RunState, nodeId: string, data: RunData): RunActionResult {
  if (run.phase !== 'map') {
    return { ok: false, state: run, reason: 'wrong_phase' };
  }

  const dungeon = data.dungeonsById.get(run.dungeonId);
  if (!dungeon) {
    throw new Error(`Dungeon desconhecida: "${run.dungeonId}".`);
  }

  const moved = moveTo(run.map, nodeId);
  if (!moved.ok) {
    return { ok: false, state: run, reason: 'node_not_available' };
  }

  const rng = restoreRng(run.rngState);
  const node = moved.node;

  if (node.type === 'combat' || node.type === 'elite' || node.type === 'boss') {
    const enemyIds =
      node.type === 'boss'
        ? [...dungeon.encounters.boss]
        : [...rng.pick(dungeon.encounters[node.type])];
    const combatSeed = rng.int(1, 0x7fffffff);
    const started = startCombat({
      seed: combatSeed,
      deck: [...run.deck],
      enemyIds,
      playerHp: run.hp,
      playerMaxHp: run.maxHp,
      data,
    });

    return {
      ok: true,
      state: {
        ...run,
        rngState: rng.getState(),
        map: moved.map,
        currentNodeId: node.id,
        completedNodeIds: [...run.completedNodeIds],
        deck: [...run.deck],
        backpack: { capacity: run.backpack.capacity, items: [...run.backpack.items] },
        lootDecisions: [...run.lootDecisions],
        phase: 'combat',
        pending: {
          kind: 'combat',
          combat: started.state,
          initialEvents: started.events,
          nodeType: node.type,
        },
      },
    };
  }

  if (node.type === 'campfire') {
    const healAmount = Math.floor(run.maxHp * dungeon.campfireHealPercent);
    return {
      ok: true,
      state: {
        ...run,
        rngState: rng.getState(),
        map: moved.map,
        currentNodeId: node.id,
        completedNodeIds: [...run.completedNodeIds],
        deck: [...run.deck],
        backpack: { capacity: run.backpack.capacity, items: [...run.backpack.items] },
        lootDecisions: [...run.lootDecisions],
        phase: 'campfire',
        pending: { kind: 'campfire', healAmount },
      },
    };
  }

  if (node.type === 'chest') {
    const gold = rng.int(dungeon.chestGold.min, dungeon.chestGold.max);
    const itemId = rollDrop('chest', dungeon, data, rng);
    return {
      ok: true,
      state: {
        ...run,
        rngState: rng.getState(),
        map: moved.map,
        currentNodeId: node.id,
        completedNodeIds: [...run.completedNodeIds],
        deck: [...run.deck],
        backpack: { capacity: run.backpack.capacity, items: [...run.backpack.items] },
        lootDecisions: [...run.lootDecisions],
        phase: 'chest',
        pending: { kind: 'chest', gold, itemId },
      },
    };
  }

  // Evento filtrado pela dungeon da run.
  const dungeonEvents = data.events.filter((event) => event.dungeon === dungeon.id);
  if (dungeonEvents.length === 0) {
    throw new Error(`Nenhum evento cadastrado para a dungeon "${dungeon.id}".`);
  }
  const chosenEvent = rng.pick(dungeonEvents);
  return {
    ok: true,
    state: {
      ...run,
      rngState: rng.getState(),
      map: moved.map,
      currentNodeId: node.id,
      completedNodeIds: [...run.completedNodeIds],
      deck: [...run.deck],
      backpack: { capacity: run.backpack.capacity, items: [...run.backpack.items] },
      lootDecisions: [...run.lootDecisions],
      phase: 'event',
      pending: { kind: 'event', eventId: chosenEvent.id },
    },
  };
}

export function finishCombat(
  run: RunState,
  combatState: CombatState,
  data: RunData,
): RunActionResult {
  if (run.phase !== 'combat' || run.pending?.kind !== 'combat') {
    return { ok: false, state: run, reason: 'wrong_phase' };
  }

  const dungeon = data.dungeonsById.get(run.dungeonId);
  if (!dungeon) {
    throw new Error(`Dungeon desconhecida: "${run.dungeonId}".`);
  }

  const hp = Math.max(0, Math.min(run.maxHp, combatState.player.hp));
  const gold = run.gold + combatState.goldReward;

  if (combatState.outcome === 'defeat' || hp <= 0) {
    return {
      ok: true,
      state: {
        ...run,
        hp: 0,
        gold,
        completedNodeIds: [...run.completedNodeIds],
        deck: [...run.deck],
        backpack: createBackpack(run.backpack.capacity),
        lootDecisions: [],
        phase: 'defeat',
        pending: null,
      },
    };
  }

  if (combatState.outcome !== 'victory') {
    return { ok: false, state: run, reason: 'wrong_phase' };
  }

  const rng = restoreRng(run.rngState);

  if (run.pending.nodeType === 'boss') {
    const bossItemId = rollDrop('boss', dungeon, data, rng);
    const updatedRun: RunState = {
      ...run,
      rngState: rng.getState(),
      hp,
      gold,
      completedNodeIds: markCompleted(run.completedNodeIds, run.currentNodeId),
      deck: [...run.deck],
      backpack: { capacity: run.backpack.capacity, items: [...run.backpack.items] },
      lootDecisions: [],
      phase: 'loot',
      pending: { kind: 'loot' },
    };

    return {
      ok: true,
      state: grantItemOrPrompt(updatedRun, bossItemId, 'loot'),
    };
  }

  const shopCardIds: string[] = [];
  for (const card of data.cardsById.values()) {
    if (card.source === 'shop' && !isCardUpgraded(card)) {
      shopCardIds.push(card.id);
    }
  }
  const cardIds = rng.shuffle(shopCardIds).slice(0, dungeon.cardRewardCount);
  const pendingDropItemId = rollDrop(run.pending.nodeType, dungeon, data, rng);

  return {
    ok: true,
    state: {
      ...run,
      rngState: rng.getState(),
      hp,
      gold,
      completedNodeIds: [...run.completedNodeIds],
      deck: [...run.deck],
      backpack: { capacity: run.backpack.capacity, items: [...run.backpack.items] },
      lootDecisions: [...run.lootDecisions],
      phase: 'reward',
      pending: { kind: 'reward', cardIds, pendingDropItemId },
    },
  };
}

export function chooseReward(run: RunState, cardId: string | null): RunActionResult {
  if (run.phase !== 'reward' || run.pending?.kind !== 'reward') {
    return { ok: false, state: run, reason: 'wrong_phase' };
  }

  const nextDeck = [...run.deck];
  if (cardId !== null) {
    if (!run.pending.cardIds.includes(cardId)) {
      return { ok: false, state: run, reason: 'invalid_choice' };
    }
    nextDeck.push(cardId);
  }

  const nextRun: RunState = {
    ...run,
    deck: nextDeck,
    completedNodeIds: markCompleted(run.completedNodeIds, run.currentNodeId),
    backpack: { capacity: run.backpack.capacity, items: [...run.backpack.items] },
    lootDecisions: [...run.lootDecisions],
    phase: 'map',
    pending: null,
  };

  return {
    ok: true,
    state: grantItemOrPrompt(nextRun, run.pending.pendingDropItemId, 'map'),
  };
}

export function restAtCampfire(run: RunState): RunActionResult {
  if (run.phase !== 'campfire' || run.pending?.kind !== 'campfire') {
    return { ok: false, state: run, reason: 'wrong_phase' };
  }

  const hp = Math.min(run.maxHp, run.hp + run.pending.healAmount);

  return {
    ok: true,
    state: {
      ...run,
      hp,
      completedNodeIds: markCompleted(run.completedNodeIds, run.currentNodeId),
      deck: [...run.deck],
      backpack: { capacity: run.backpack.capacity, items: [...run.backpack.items] },
      lootDecisions: [...run.lootDecisions],
      phase: 'map',
      pending: null,
    },
  };
}

export function upgradeAtCampfire(
  run: RunState,
  deckIndex: number,
  data: RunData,
): RunActionResult {
  if (run.phase !== 'campfire' || run.pending?.kind !== 'campfire') {
    return { ok: false, state: run, reason: 'wrong_phase' };
  }

  const upgraded = upgradeCardInDeck(run.deck, deckIndex, data);
  if (!upgraded.ok) {
    return { ok: false, state: run, reason: 'invalid_choice' };
  }

  return {
    ok: true,
    state: {
      ...run,
      completedNodeIds: markCompleted(run.completedNodeIds, run.currentNodeId),
      deck: upgraded.deck,
      backpack: { capacity: run.backpack.capacity, items: [...run.backpack.items] },
      lootDecisions: [...run.lootDecisions],
      phase: 'map',
      pending: null,
    },
  };
}

export function openChest(run: RunState): RunActionResult {
  if (run.phase !== 'chest' || run.pending?.kind !== 'chest') {
    return { ok: false, state: run, reason: 'wrong_phase' };
  }

  const nextRun: RunState = {
    ...run,
    gold: run.gold + run.pending.gold,
    completedNodeIds: markCompleted(run.completedNodeIds, run.currentNodeId),
    deck: [...run.deck],
    backpack: { capacity: run.backpack.capacity, items: [...run.backpack.items] },
    lootDecisions: [...run.lootDecisions],
    phase: 'map',
    pending: null,
  };

  return {
    ok: true,
    state: grantItemOrPrompt(nextRun, run.pending.itemId, 'map'),
  };
}

export function resolveBackpackFull(
  run: RunState,
  replaceIndex: number | null,
): RunActionResult {
  if (run.phase !== 'backpack_full' || run.pending?.kind !== 'backpack_full') {
    return { ok: false, state: run, reason: 'wrong_phase' };
  }

  const { itemId, returnTo } = run.pending;
  let nextBackpack: Backpack = {
    capacity: run.backpack.capacity,
    items: [...run.backpack.items],
  };

  if (replaceIndex !== null) {
    const replaced = replaceItem(run.backpack, replaceIndex, itemId);
    if (!replaced.ok) {
      return { ok: false, state: run, reason: 'invalid_choice' };
    }
    nextBackpack = replaced.backpack;
  }

  return {
    ok: true,
    state: {
      ...run,
      backpack: nextBackpack,
      completedNodeIds: [...run.completedNodeIds],
      deck: [...run.deck],
      lootDecisions: [...run.lootDecisions],
      phase: returnTo,
      pending: returnTo === 'loot' ? { kind: 'loot' } : null,
    },
  };
}

export function confirmLoot(
  run: RunState,
  decisions: readonly LootDecision[],
  data: RunData,
): RunActionResult {
  if (run.phase !== 'loot') {
    return { ok: false, state: run, reason: 'wrong_phase' };
  }

  if (decisions.length !== run.backpack.items.length) {
    return { ok: false, state: run, reason: 'invalid_choice' };
  }

  for (let i = 0; i < run.backpack.items.length; i += 1) {
    const itemId = run.backpack.items[i]!;
    const item = data.itemsById.get(itemId);
    if (!item) {
      return { ok: false, state: run, reason: 'invalid_choice' };
    }
    const decision = decisions[i];
    if (decision !== 'sell' && decision !== 'equip') {
      return { ok: false, state: run, reason: 'invalid_choice' };
    }
    if (decision === 'equip' && !isEquippable(item)) {
      return { ok: false, state: run, reason: 'invalid_choice' };
    }
  }

  return {
    ok: true,
    state: {
      ...run,
      completedNodeIds: [...run.completedNodeIds],
      deck: [...run.deck],
      backpack: { capacity: run.backpack.capacity, items: [...run.backpack.items] },
      lootDecisions: [...decisions],
      phase: 'victory',
      pending: null,
    },
  };
}

export function chooseEventOption(
  run: RunState,
  optionIndex: number,
  data: RunData,
): RunActionResult {
  if (run.phase !== 'event' || run.pending?.kind !== 'event') {
    return { ok: false, state: run, reason: 'wrong_phase' };
  }

  const eventId = run.pending.eventId;
  const eventDef = data.events.find((e) => e.id === eventId);
  if (!eventDef) {
    throw new Error(`Evento desconhecido: "${eventId}".`);
  }

  const option = eventDef.options[optionIndex];
  if (!option) {
    return { ok: false, state: run, reason: 'invalid_choice' };
  }

  if (!canChooseEventOption(run, option)) {
    return { ok: false, state: run, reason: 'not_enough_gold' };
  }

  const rng = restoreRng(run.rngState);
  let hp = run.hp;
  let maxHp = run.maxHp;
  let gold = run.gold;
  const deck = [...run.deck];

  for (const effect of option.effects) {
    switch (effect.kind) {
      case 'gold':
        gold = Math.max(0, gold + effect.value);
        break;
      case 'hp':
        hp = Math.max(0, Math.min(maxHp, hp + effect.value));
        break;
      case 'maxHp':
        maxHp = Math.max(1, maxHp + effect.value);
        hp = Math.max(0, Math.min(maxHp, hp + Math.max(0, effect.value)));
        break;
      case 'addCard':
        deck.push(effect.cardId);
        break;
      case 'removeRandomCard':
        if (deck.length > 0) {
          const idx = rng.int(0, deck.length - 1);
          deck.splice(idx, 1);
        }
        break;
    }
  }

  if (hp <= 0) {
    return {
      ok: true,
      state: {
        ...run,
        rngState: rng.getState(),
        hp: 0,
        maxHp,
        gold,
        deck,
        backpack: createBackpack(run.backpack.capacity),
        lootDecisions: [],
        completedNodeIds: [...run.completedNodeIds],
        phase: 'defeat',
        pending: null,
      },
    };
  }

  return {
    ok: true,
    state: {
      ...run,
      rngState: rng.getState(),
      hp,
      maxHp,
      gold,
      deck,
      backpack: { capacity: run.backpack.capacity, items: [...run.backpack.items] },
      lootDecisions: [...run.lootDecisions],
      completedNodeIds: markCompleted(run.completedNodeIds, run.currentNodeId),
      phase: 'map',
      pending: null,
    },
  };
}
