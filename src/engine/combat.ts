import { createRng, restoreRng } from './rng';
import type { Rng } from './rng';
import type { Config, Enemy, GameData, Intent, StatusKind } from './types';

export interface CardInstance {
  uid: string;
  cardId: string;
}

export interface StatusMap {
  poison: number;
  burn: number;
  weak: number;
  strength: number;
}

export interface PlayerState {
  hp: number;
  maxHp: number;
  block: number;
  energy: number;
  statuses: StatusMap;
}

export interface EnemyInstance {
  uid: string;
  enemyId: string;
  name: string;
  hp: number;
  maxHp: number;
  block: number;
  statuses: StatusMap;
  intentIndex: number;
  nextIntent: Intent;
}

export type CombatOutcome = 'ongoing' | 'victory' | 'defeat';

export interface CombatState {
  turn: number;
  rngState: number;
  player: PlayerState;
  enemies: EnemyInstance[];
  drawPile: CardInstance[];
  hand: CardInstance[];
  discardPile: CardInstance[];
  outcome: CombatOutcome;
  goldReward: number;
}

export type CombatActorRef =
  | { kind: 'player' }
  | { kind: 'enemy'; enemyIndex: number };

export type CombatEvent =
  | {
      kind: 'damage';
      target: CombatActorRef;
      amount: number;
      blocked: number;
      hpDamage: number;
      source: 'attack' | 'poison' | 'burn';
    }
  | { kind: 'block_gained'; target: CombatActorRef; value: number }
  | { kind: 'status_applied'; target: CombatActorRef; status: StatusKind; value: number }
  | { kind: 'status_tick'; target: CombatActorRef; status: 'poison' | 'burn'; value: number }
  | { kind: 'status_cleansed'; target: CombatActorRef; removedBurn: number; removedPoison: number }
  | { kind: 'card_drawn'; cardUid: string; cardId: string; overflow: boolean }
  | { kind: 'enemy_died'; enemyIndex: number; enemyId: string }
  | { kind: 'reshuffle'; count: number }
  | { kind: 'victory'; goldReward: number }
  | { kind: 'defeat' };

export type ActionFailureReason =
  | 'not_enough_energy'
  | 'invalid_target'
  | 'card_not_in_hand'
  | 'combat_over';

export type ActionResult =
  | { ok: true; state: CombatState; events: CombatEvent[] }
  | { ok: false; state: CombatState; reason: ActionFailureReason };

export interface StartCombatInput {
  seed: number;
  deck: string[];
  enemyIds: string[];
  playerHp: number;
  playerMaxHp?: number;
  data: GameData;
}

export interface StartCombatResult {
  state: CombatState;
  events: CombatEvent[];
}

interface CombatActor {
  hp: number;
  block: number;
  statuses: StatusMap;
}

function emptyStatuses(): StatusMap {
  return { poison: 0, burn: 0, weak: 0, strength: 0 };
}

function cloneState(state: CombatState): CombatState {
  return {
    turn: state.turn,
    rngState: state.rngState,
    player: {
      hp: state.player.hp,
      maxHp: state.player.maxHp,
      block: state.player.block,
      energy: state.player.energy,
      statuses: { ...state.player.statuses },
    },
    enemies: state.enemies.map((enemy) => ({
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
    drawPile: state.drawPile.map((card) => ({ ...card })),
    hand: state.hand.map((card) => ({ ...card })),
    discardPile: state.discardPile.map((card) => ({ ...card })),
    outcome: state.outcome,
    goldReward: state.goldReward,
  };
}

function pickInitialIntent(enemyDef: Enemy, rng: Rng): { intentIndex: number; nextIntent: Intent } {
  if (enemyDef.intents.length === 0) {
    throw new Error(`Inimigo "${enemyDef.id}" não possui intenções definidas.`);
  }
  const intentIndex =
    enemyDef.pattern === 'cycle' ? 0 : rng.int(0, enemyDef.intents.length - 1);
  const intent = enemyDef.intents[intentIndex] as Intent;
  return { intentIndex, nextIntent: { ...intent } };
}

function advanceIntent(
  enemy: EnemyInstance,
  enemyDef: Enemy,
  rng: Rng,
): { intentIndex: number; nextIntent: Intent } {
  if (enemyDef.intents.length === 0) {
    throw new Error(`Inimigo "${enemyDef.id}" não possui intenções definidas.`);
  }
  const intentIndex =
    enemyDef.pattern === 'cycle'
      ? (enemy.intentIndex + 1) % enemyDef.intents.length
      : rng.int(0, enemyDef.intents.length - 1);
  const intent = enemyDef.intents[intentIndex] as Intent;
  return { intentIndex, nextIntent: { ...intent } };
}

function drawCards(
  state: CombatState,
  count: number,
  config: Config,
  rng: Rng,
  events: CombatEvent[],
): void {
  for (let i = 0; i < count; i += 1) {
    if (state.drawPile.length === 0) {
      if (state.discardPile.length === 0) {
        break;
      }
      state.drawPile = rng.shuffle(state.discardPile);
      state.discardPile = [];
      events.push({ kind: 'reshuffle', count: state.drawPile.length });
    }

    const card = state.drawPile.shift();
    if (!card) {
      break;
    }

    if (state.hand.length < config.player.maxHandSize) {
      state.hand.push(card);
      events.push({
        kind: 'card_drawn',
        cardUid: card.uid,
        cardId: card.cardId,
        overflow: false,
      });
    } else {
      state.discardPile.push(card);
      events.push({
        kind: 'card_drawn',
        cardUid: card.uid,
        cardId: card.cardId,
        overflow: true,
      });
    }
  }
}

function calculateAttackDamage(baseValue: number, attacker: CombatActor, config: Config): number {
  const raw = baseValue + attacker.statuses.strength;
  const multiplier = attacker.statuses.weak > 0 ? config.status.weak.damageMultiplier : 1;
  return Math.max(0, Math.floor(raw * multiplier));
}

function applyDamage(
  target: CombatActor,
  targetRef: CombatActorRef,
  amount: number,
  source: 'attack' | 'poison' | 'burn',
  ignoreBlock: boolean,
  events: CombatEvent[],
): void {
  const clamped = Math.max(0, amount);
  const blocked = ignoreBlock ? 0 : Math.min(target.block, clamped);
  target.block -= blocked;
  const hpDamage = clamped - blocked;
  target.hp = Math.max(0, target.hp - hpDamage);

  events.push({
    kind: 'damage',
    target: targetRef,
    amount: clamped,
    blocked,
    hpDamage,
    source,
  });
}

function applyStartOfTurnStatuses(
  actor: CombatActor,
  actorRef: CombatActorRef,
  config: Config,
  events: CombatEvent[],
): void {
  if (actor.statuses.poison > 0 && actor.hp > 0) {
    const value = actor.statuses.poison;
    events.push({ kind: 'status_tick', target: actorRef, status: 'poison', value });
    applyDamage(actor, actorRef, value, 'poison', true, events);
    actor.statuses.poison = Math.max(0, actor.statuses.poison - config.status.poison.decayPerTurn);
  }

  if (actor.statuses.burn > 0 && actor.hp > 0) {
    const value = actor.statuses.burn;
    events.push({ kind: 'status_tick', target: actorRef, status: 'burn', value });
    applyDamage(actor, actorRef, value, 'burn', false, events);
    actor.statuses.burn = Math.max(0, actor.statuses.burn - config.status.burn.decayPerTurn);
  }
}

function decayWeak(actor: CombatActor, config: Config): void {
  if (actor.statuses.weak > 0) {
    actor.statuses.weak = Math.max(0, actor.statuses.weak - config.status.weak.decayPerTurn);
  }
}

function checkAndApplyVictory(
  state: CombatState,
  data: GameData,
  rng: Rng,
  events: CombatEvent[],
): boolean {
  const allDead = state.enemies.every((enemy) => enemy.hp <= 0);
  if (!allDead) {
    return false;
  }

  let goldReward = 0;
  for (const enemy of state.enemies) {
    const enemyDef = data.enemiesById.get(enemy.enemyId);
    if (!enemyDef) {
      throw new Error(`Inimigo desconhecido: "${enemy.enemyId}".`);
    }
    goldReward += rng.int(enemyDef.gold.min, enemyDef.gold.max);
  }

  state.outcome = 'victory';
  state.goldReward = goldReward;
  events.push({ kind: 'victory', goldReward });
  return true;
}

export function previewEnemyAttack(
  state: CombatState,
  enemyIndex: number,
  data: GameData,
): number | null {
  const enemy = state.enemies[enemyIndex];
  if (!enemy || enemy.nextIntent.kind !== 'attack') {
    return null;
  }
  return calculateAttackDamage(enemy.nextIntent.value, enemy, data.config);
}

export function startCombat(input: StartCombatInput): StartCombatResult {
  const { seed, deck, enemyIds, playerHp, data } = input;
  const rng = createRng(seed);

  const deckInstances: CardInstance[] = deck.map((cardId, index) => {
    if (!data.cardsById.has(cardId)) {
      throw new Error(`Carta desconhecida no baralho: "${cardId}".`);
    }
    return { uid: `card_${index}`, cardId };
  });

  const drawPile = rng.shuffle(deckInstances);

  const enemies: EnemyInstance[] = enemyIds.map((enemyId, index) => {
    const enemyDef = data.enemiesById.get(enemyId);
    if (!enemyDef) {
      throw new Error(`Inimigo desconhecido: "${enemyId}".`);
    }
    const { intentIndex, nextIntent } = pickInitialIntent(enemyDef, rng);
    return {
      uid: `enemy_${index}`,
      enemyId: enemyDef.id,
      name: enemyDef.name,
      hp: enemyDef.hp,
      maxHp: enemyDef.hp,
      block: 0,
      statuses: emptyStatuses(),
      intentIndex,
      nextIntent,
    };
  });

  const maxHp = input.playerMaxHp ?? data.config.player.maxHp;
  const clampedHp = Math.max(0, Math.min(playerHp, maxHp));

  const state: CombatState = {
    turn: 1,
    rngState: rng.getState(),
    player: {
      hp: clampedHp,
      maxHp,
      block: 0,
      energy: data.config.player.energyPerTurn,
      statuses: emptyStatuses(),
    },
    enemies,
    drawPile,
    hand: [],
    discardPile: [],
    outcome: 'ongoing',
    goldReward: 0,
  };

  const events: CombatEvent[] = [];
  drawCards(state, data.config.player.handSize, data.config, rng, events);
  state.rngState = rng.getState();

  return { state, events };
}

export function playCard(
  state: CombatState,
  cardUid: string,
  targetIndex: number | null,
  data: GameData,
): ActionResult {
  if (state.outcome !== 'ongoing') {
    return { ok: false, state, reason: 'combat_over' };
  }

  const handIndex = state.hand.findIndex((card) => card.uid === cardUid);
  if (handIndex === -1) {
    return { ok: false, state, reason: 'card_not_in_hand' };
  }

  const cardInstance = state.hand[handIndex] as CardInstance;
  const cardDef = data.cardsById.get(cardInstance.cardId);
  if (!cardDef) {
    throw new Error(`Carta desconhecida: "${cardInstance.cardId}".`);
  }

  if (state.player.energy < cardDef.cost) {
    return { ok: false, state, reason: 'not_enough_energy' };
  }

  if (cardDef.target === 'enemy') {
    if (
      targetIndex === null ||
      !Number.isInteger(targetIndex) ||
      targetIndex < 0 ||
      targetIndex >= state.enemies.length
    ) {
      return { ok: false, state, reason: 'invalid_target' };
    }
    const targetEnemy = state.enemies[targetIndex] as EnemyInstance;
    if (targetEnemy.hp <= 0) {
      return { ok: false, state, reason: 'invalid_target' };
    }
  }

  const nextState = cloneState(state);
  const rng = restoreRng(nextState.rngState);
  const events: CombatEvent[] = [];

  nextState.player.energy -= cardDef.cost;
  const [playedCard] = nextState.hand.splice(handIndex, 1);

  const resolveEnemyIndices = (): number[] => {
    if (cardDef.target === 'enemy' && targetIndex !== null) {
      const target = nextState.enemies[targetIndex];
      return target && target.hp > 0 ? [targetIndex] : [];
    }
    if (cardDef.target === 'all_enemies') {
      const indices: number[] = [];
      for (let i = 0; i < nextState.enemies.length; i += 1) {
        const enemy = nextState.enemies[i] as EnemyInstance;
        if (enemy.hp > 0) {
          indices.push(i);
        }
      }
      return indices;
    }
    return [];
  };

  for (const effect of cardDef.effects) {
    if (effect.kind === 'damage') {
      const indices = resolveEnemyIndices();
      for (const idx of indices) {
        const enemy = nextState.enemies[idx] as EnemyInstance;
        const dmg = calculateAttackDamage(effect.value, nextState.player, data.config);
        applyDamage(enemy, { kind: 'enemy', enemyIndex: idx }, dmg, 'attack', false, events);
        if (enemy.hp <= 0) {
          events.push({ kind: 'enemy_died', enemyIndex: idx, enemyId: enemy.enemyId });
        }
      }
    } else if (effect.kind === 'block') {
      nextState.player.block += effect.value;
      events.push({ kind: 'block_gained', target: { kind: 'player' }, value: effect.value });
    } else if (effect.kind === 'draw') {
      drawCards(nextState, effect.value, data.config, rng, events);
    } else if (effect.kind === 'cleanse') {
      const removedBurn = nextState.player.statuses.burn;
      const removedPoison = nextState.player.statuses.poison;
      nextState.player.statuses.burn = 0;
      nextState.player.statuses.poison = 0;
      events.push({
        kind: 'status_cleansed',
        target: { kind: 'player' },
        removedBurn,
        removedPoison,
      });
    } else {
      const status: StatusKind = effect.kind;
      if (cardDef.target === 'self') {
        nextState.player.statuses[status] += effect.value;
        events.push({
          kind: 'status_applied',
          target: { kind: 'player' },
          status,
          value: effect.value,
        });
      } else {
        const indices = resolveEnemyIndices();
        for (const idx of indices) {
          const enemy = nextState.enemies[idx] as EnemyInstance;
          enemy.statuses[status] += effect.value;
          events.push({
            kind: 'status_applied',
            target: { kind: 'enemy', enemyIndex: idx },
            status,
            value: effect.value,
          });
        }
      }
    }
  }

  if (playedCard) {
    nextState.discardPile.push(playedCard);
  }

  checkAndApplyVictory(nextState, data, rng, events);
  nextState.rngState = rng.getState();

  return { ok: true, state: nextState, events };
}

export function endTurn(state: CombatState, data: GameData): ActionResult {
  if (state.outcome !== 'ongoing') {
    return { ok: false, state, reason: 'combat_over' };
  }

  const nextState = cloneState(state);
  const rng = restoreRng(nextState.rngState);
  const events: CombatEvent[] = [];

  // Fim do turno do jogador: descarta a mão e reduz Fraqueza do jogador.
  nextState.discardPile.push(...nextState.hand);
  nextState.hand = [];
  decayWeak(nextState.player, data.config);

  // Turno dos inimigos vivos, em ordem.
  for (let i = 0; i < nextState.enemies.length; i += 1) {
    const enemy = nextState.enemies[i] as EnemyInstance;
    if (enemy.hp <= 0) {
      continue;
    }

    const enemyRef: CombatActorRef = { kind: 'enemy', enemyIndex: i };
    applyStartOfTurnStatuses(enemy, enemyRef, data.config, events);

    if (enemy.hp <= 0) {
      events.push({ kind: 'enemy_died', enemyIndex: i, enemyId: enemy.enemyId });
      if (checkAndApplyVictory(nextState, data, rng, events)) {
        nextState.rngState = rng.getState();
        return { ok: true, state: nextState, events };
      }
      continue;
    }

    enemy.block = 0;

    const intent = enemy.nextIntent;
    if (intent.kind === 'attack') {
      const dmg = calculateAttackDamage(intent.value, enemy, data.config);
      applyDamage(nextState.player, { kind: 'player' }, dmg, 'attack', false, events);
      if (nextState.player.hp <= 0) {
        nextState.outcome = 'defeat';
        events.push({ kind: 'defeat' });
        nextState.rngState = rng.getState();
        return { ok: true, state: nextState, events };
      }
    } else if (intent.kind === 'block') {
      enemy.block += intent.value;
      events.push({ kind: 'block_gained', target: enemyRef, value: intent.value });
    } else if (intent.kind === 'buff') {
      enemy.statuses[intent.status] += intent.value;
      events.push({
        kind: 'status_applied',
        target: enemyRef,
        status: intent.status,
        value: intent.value,
      });
    } else if (intent.kind === 'debuff') {
      nextState.player.statuses[intent.status] += intent.value;
      events.push({
        kind: 'status_applied',
        target: { kind: 'player' },
        status: intent.status,
        value: intent.value,
      });
    }

    decayWeak(enemy, data.config);

    const enemyDef = data.enemiesById.get(enemy.enemyId);
    if (!enemyDef) {
      throw new Error(`Inimigo desconhecido: "${enemy.enemyId}".`);
    }
    const next = advanceIntent(enemy, enemyDef, rng);
    enemy.intentIndex = next.intentIndex;
    enemy.nextIntent = next.nextIntent;
  }

  // Novo turno do jogador.
  nextState.turn += 1;
  applyStartOfTurnStatuses(nextState.player, { kind: 'player' }, data.config, events);

  if (nextState.player.hp <= 0) {
    nextState.outcome = 'defeat';
    events.push({ kind: 'defeat' });
    nextState.rngState = rng.getState();
    return { ok: true, state: nextState, events };
  }

  nextState.player.block = 0;
  nextState.player.energy = data.config.player.energyPerTurn;
  drawCards(nextState, data.config.player.handSize, data.config, rng, events);
  nextState.rngState = rng.getState();

  return { ok: true, state: nextState, events };
}
