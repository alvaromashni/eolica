import type { ActionFailureReason, CombatActorRef, CombatEvent } from '../engine/combat';
import type { CardType, Intent, StatusKind } from '../engine/types';

export interface FormatEventContext {
  enemies: readonly { name: string }[];
  cardsById: ReadonlyMap<string, { name: string }>;
}

const STATUS_LABELS: Record<StatusKind, string> = {
  poison: 'Veneno',
  burn: 'Queimadura',
  weak: 'Fraqueza',
  strength: 'Força',
};

const CARD_TYPE_LABELS: Record<CardType, string> = {
  attack: 'Ataque',
  defense: 'Defesa',
  skill: 'Habilidade',
};

export function formatCardType(type: CardType): string {
  return CARD_TYPE_LABELS[type];
}

export function formatStatus(status: StatusKind, value: number): string {
  const label = STATUS_LABELS[status];
  if (status === 'strength') {
    return `${label} +${value}`;
  }
  return `${label} ${value}`;
}

export function formatIntent(intent: Intent, previewDamage?: number | null): string {
  switch (intent.kind) {
    case 'attack': {
      const value = previewDamage ?? intent.value;
      return `⚔ Atacar ${value}`;
    }
    case 'block':
      return `🛡 Bloquear ${intent.value}`;
    case 'buff':
      if (intent.status === 'strength') {
        return `↑ Fortalecer +${intent.value}`;
      }
      return `↑ ${formatStatus(intent.status, intent.value)}`;
    case 'debuff':
      if (intent.status === 'poison') {
        return `☠ Veneno ${intent.value}`;
      }
      if (intent.status === 'burn') {
        return `🔥 Queimadura ${intent.value}`;
      }
      return `↓ ${formatStatus(intent.status, intent.value)}`;
  }
}

/** Frase completa para a dica da intenção do inimigo ("Vai atacar causando 4 de dano"). */
export function describeIntent(intent: Intent, previewDamage?: number | null): string {
  switch (intent.kind) {
    case 'attack':
      return `Vai atacar causando ${previewDamage ?? intent.value} de dano`;
    case 'block':
      return `Vai ganhar ${intent.value} de bloqueio`;
    case 'buff':
      if (intent.status === 'strength') {
        return `Vai ficar mais forte: +${intent.value} de força`;
      }
      return `Vai ganhar ${STATUS_LABELS[intent.status].toLowerCase()} ${intent.value}`;
    case 'debuff':
      return `Vai aplicar ${STATUS_LABELS[intent.status].toLowerCase()} ${intent.value} em você`;
  }
}

const STATUS_HELP: Record<StatusKind, (value: number) => string> = {
  poison: (v) => `Veneno ${v}: tira ${v} de vida a cada turno e ignora o bloqueio.`,
  burn: (v) => `Queimadura ${v}: tira ${v} de vida a cada turno.`,
  weak: (v) => `Fraqueza ${v}: causa menos dano por ${v} turno${v === 1 ? '' : 's'}.`,
  strength: (v) => `Força +${v}: cada ataque causa ${v} de dano a mais.`,
};

/** Explicação de um status para a dica ao passar o mouse. */
export function describeStatus(status: StatusKind, value: number): string {
  return STATUS_HELP[status](value);
}

function formatActorName(actor: CombatActorRef, context: FormatEventContext): string {
  if (actor.kind === 'player') {
    return 'Você';
  }
  return context.enemies[actor.enemyIndex]?.name ?? `Inimigo #${actor.enemyIndex + 1}`;
}

export function formatEvent(event: CombatEvent, context: FormatEventContext): string {
  switch (event.kind) {
    case 'damage': {
      const targetName = formatActorName(event.target, context);
      const suffix = event.blocked > 0 ? ` (${event.blocked} bloqueados)` : '';
      return `${targetName} sofreu ${event.amount} de dano${suffix}`;
    }
    case 'block_gained': {
      const targetName = formatActorName(event.target, context);
      return `${targetName} ganhou ${event.value} de bloqueio`;
    }
    case 'status_applied': {
      const targetName = formatActorName(event.target, context);
      return `${targetName} recebeu ${formatStatus(event.status, event.value)}`;
    }
    case 'status_tick': {
      const targetName = formatActorName(event.target, context);
      return `${targetName} sofreu ${STATUS_LABELS[event.status]} (${event.value})`;
    }
    case 'status_cleansed': {
      const targetName = formatActorName(event.target, context);
      if (event.removedBurn > 0 && event.removedPoison > 0) {
        return `${targetName} purificou Queimadura e Veneno`;
      }
      if (event.removedBurn > 0) {
        return `${targetName} purificou Queimadura`;
      }
      if (event.removedPoison > 0) {
        return `${targetName} purificou Veneno`;
      }
      return `${targetName} purificou efeitos negativos`;
    }
    case 'card_drawn': {
      const cardName = context.cardsById.get(event.cardId)?.name ?? event.cardId;
      return event.overflow
        ? `Comprou ${cardName} (mão cheia, descartada)`
        : `Comprou ${cardName}`;
    }
    case 'enemy_died': {
      const name = context.enemies[event.enemyIndex]?.name ?? event.enemyId;
      return `${name} foi derrotado!`;
    }
    case 'reshuffle':
      return `Embaralhou ${event.count} cartas no monte`;
    case 'victory':
      return `Vitória! +${event.goldReward} de ouro`;
    case 'defeat':
      return 'Derrota!';
  }
}

export function formatFailure(reason: ActionFailureReason): string {
  switch (reason) {
    case 'not_enough_energy':
      return 'Energia insuficiente';
    case 'invalid_target':
      return 'Alvo inválido';
    case 'card_not_in_hand':
      return 'Carta não está na mão';
    case 'combat_over':
      return 'Combate encerrado';
  }
}
