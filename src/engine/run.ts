import { startCombat } from './combat';
import type { CombatEvent, CombatState } from './combat';
import { generateDungeonMap, moveTo } from './map';
import type { DungeonMap } from './map';
import { createRng, restoreRng } from './rng';
import type { EventOption, RunData } from './types';

export type RunPhase =
  | 'map'
  | 'combat'
  | 'reward'
  | 'campfire'
  | 'event'
  | 'chest'
  | 'victory'
  | 'defeat';

export type RunPending =
  | null
  | { kind: 'combat'; combat: CombatState; initialEvents: CombatEvent[]; isBoss: boolean }
  | { kind: 'reward'; cardIds: string[] }
  | { kind: 'campfire'; healAmount: number }
  | { kind: 'event'; eventId: string }
  | { kind: 'chest'; gold: number };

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

function markCompleted(completedNodeIds: readonly string[], nodeId: string | null): string[] {
  if (nodeId === null || completedNodeIds.includes(nodeId)) {
    return [...completedNodeIds];
  }
  return [...completedNodeIds, nodeId];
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

export function startRun(seed: number, dungeonId: string, data: RunData): RunState {
  const dungeon = data.dungeonsById.get(dungeonId);
  if (!dungeon) {
    throw new Error(`Dungeon desconhecida: "${dungeonId}".`);
  }

  const rng = createRng(seed);
  const mapSeed = rng.int(1, 0x7fffffff);
  const map = generateDungeonMap(mapSeed, dungeon);

  return {
    seed,
    dungeonId: dungeon.id,
    rngState: rng.getState(),
    map,
    currentNodeId: null,
    completedNodeIds: [],
    hp: data.config.player.maxHp,
    maxHp: data.config.player.maxHp,
    deck: [...data.config.startingDeck],
    gold: 0,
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
        phase: 'combat',
        pending: {
          kind: 'combat',
          combat: started.state,
          initialEvents: started.events,
          isBoss: node.type === 'boss',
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
        phase: 'campfire',
        pending: { kind: 'campfire', healAmount },
      },
    };
  }

  if (node.type === 'chest') {
    const gold = rng.int(dungeon.chestGold.min, dungeon.chestGold.max);
    return {
      ok: true,
      state: {
        ...run,
        rngState: rng.getState(),
        map: moved.map,
        currentNodeId: node.id,
        completedNodeIds: [...run.completedNodeIds],
        deck: [...run.deck],
        phase: 'chest',
        pending: { kind: 'chest', gold },
      },
    };
  }

  // Evento
  if (data.events.length === 0) {
    throw new Error('Nenhum evento cadastrado em RunData.');
  }
  const chosenEvent = rng.pick(data.events);
  return {
    ok: true,
    state: {
      ...run,
      rngState: rng.getState(),
      map: moved.map,
      currentNodeId: node.id,
      completedNodeIds: [...run.completedNodeIds],
      deck: [...run.deck],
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
        phase: 'defeat',
        pending: null,
      },
    };
  }

  if (combatState.outcome !== 'victory') {
    return { ok: false, state: run, reason: 'wrong_phase' };
  }

  if (run.pending.isBoss) {
    return {
      ok: true,
      state: {
        ...run,
        hp,
        gold,
        completedNodeIds: markCompleted(run.completedNodeIds, run.currentNodeId),
        deck: [...run.deck],
        phase: 'victory',
        pending: null,
      },
    };
  }

  const rng = restoreRng(run.rngState);
  const shopCardIds: string[] = [];
  for (const card of data.cardsById.values()) {
    if (card.source === 'shop') {
      shopCardIds.push(card.id);
    }
  }
  const cardIds = rng.shuffle(shopCardIds).slice(0, dungeon.cardRewardCount);

  return {
    ok: true,
    state: {
      ...run,
      rngState: rng.getState(),
      hp,
      gold,
      completedNodeIds: [...run.completedNodeIds],
      deck: [...run.deck],
      phase: 'reward',
      pending: { kind: 'reward', cardIds },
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

  return {
    ok: true,
    state: {
      ...run,
      deck: nextDeck,
      completedNodeIds: markCompleted(run.completedNodeIds, run.currentNodeId),
      phase: 'map',
      pending: null,
    },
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
      phase: 'map',
      pending: null,
    },
  };
}

export function openChest(run: RunState): RunActionResult {
  if (run.phase !== 'chest' || run.pending?.kind !== 'chest') {
    return { ok: false, state: run, reason: 'wrong_phase' };
  }

  return {
    ok: true,
    state: {
      ...run,
      gold: run.gold + run.pending.gold,
      completedNodeIds: markCompleted(run.completedNodeIds, run.currentNodeId),
      deck: [...run.deck],
      phase: 'map',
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
      completedNodeIds: markCompleted(run.completedNodeIds, run.currentNodeId),
      phase: 'map',
      pending: null,
    },
  };
}
