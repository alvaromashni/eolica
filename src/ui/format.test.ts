import { describe, expect, it } from 'vitest';
import {
  describeIntent,
  describeStatus,
  formatCardType,
  formatEvent,
  formatFailure,
  formatIntent,
  formatStatus,
} from './format';
import type { FormatEventContext } from './format';

const context: FormatEventContext = {
  enemies: [{ name: 'Esqueleto' }, { name: 'Rato Gigante' }],
  cardsById: new Map([
    ['golpe', { name: 'Golpe' }],
    ['defesa', { name: 'Defesa' }],
  ]),
};

describe('format.ts', () => {
  it('formatCardType formata os tipos de carta em português', () => {
    expect(formatCardType('attack')).toBe('Ataque');
    expect(formatCardType('defense')).toBe('Defesa');
    expect(formatCardType('skill')).toBe('Habilidade');
  });

  it('formatStatus formata todos os status', () => {
    expect(formatStatus('poison', 3)).toBe('Veneno 3');
    expect(formatStatus('burn', 2)).toBe('Queimadura 2');
    expect(formatStatus('weak', 1)).toBe('Fraqueza 1');
    expect(formatStatus('strength', 4)).toBe('Força +4');
  });

  it('formatIntent formata cada tipo de intenção e respeita previewDamage', () => {
    expect(formatIntent({ kind: 'attack', value: 6 })).toBe('⚔ Atacar 6');
    expect(formatIntent({ kind: 'attack', value: 6 }, 9)).toBe('⚔ Atacar 9');
    expect(formatIntent({ kind: 'block', value: 5 })).toBe('🛡 Bloquear 5');
    expect(formatIntent({ kind: 'buff', status: 'strength', value: 2 })).toBe('↑ Fortalecer +2');
    expect(formatIntent({ kind: 'debuff', status: 'poison', value: 2 })).toBe('☠ Veneno 2');
    expect(formatIntent({ kind: 'debuff', status: 'burn', value: 3 })).toBe('🔥 Queimadura 3');
    expect(formatIntent({ kind: 'debuff', status: 'weak', value: 1 })).toBe('↓ Fraqueza 1');
  });

  it('formatEvent formata todos os tipos de CombatEvent', () => {
    expect(
      formatEvent(
        {
          kind: 'damage',
          target: { kind: 'enemy', enemyIndex: 0 },
          amount: 6,
          blocked: 2,
          hpDamage: 4,
          source: 'attack',
        },
        context,
      ),
    ).toBe('Esqueleto sofreu 6 de dano (2 bloqueados)');

    expect(
      formatEvent(
        {
          kind: 'damage',
          target: { kind: 'player' },
          amount: 4,
          blocked: 0,
          hpDamage: 4,
          source: 'attack',
        },
        context,
      ),
    ).toBe('Você sofreu 4 de dano');

    expect(
      formatEvent(
        { kind: 'block_gained', target: { kind: 'player' }, value: 5 },
        context,
      ),
    ).toBe('Você ganhou 5 de bloqueio');

    expect(
      formatEvent(
        { kind: 'status_applied', target: { kind: 'enemy', enemyIndex: 1 }, status: 'weak', value: 1 },
        context,
      ),
    ).toBe('Rato Gigante recebeu Fraqueza 1');

    expect(
      formatEvent(
        { kind: 'status_tick', target: { kind: 'player' }, status: 'poison', value: 2 },
        context,
      ),
    ).toBe('Você sofreu Veneno (2)');

    expect(
      formatEvent(
        { kind: 'card_drawn', cardUid: 'card_0', cardId: 'golpe', overflow: false },
        context,
      ),
    ).toBe('Comprou Golpe');

    expect(
      formatEvent(
        { kind: 'card_drawn', cardUid: 'card_1', cardId: 'defesa', overflow: true },
        context,
      ),
    ).toBe('Comprou Defesa (mão cheia, descartada)');

    expect(
      formatEvent(
        { kind: 'enemy_died', enemyIndex: 0, enemyId: 'esqueleto' },
        context,
      ),
    ).toBe('Esqueleto foi derrotado!');

    expect(formatEvent({ kind: 'reshuffle', count: 7 }, context)).toBe(
      'Embaralhou 7 cartas no monte',
    );

    expect(formatEvent({ kind: 'victory', goldReward: 18 }, context)).toBe(
      'Vitória! +18 de ouro',
    );

    expect(formatEvent({ kind: 'defeat' }, context)).toBe('Derrota!');
  });

  it('formatFailure formata todas as razões de falha do motor', () => {
    expect(formatFailure('not_enough_energy')).toBe('Energia insuficiente');
    expect(formatFailure('invalid_target')).toBe('Alvo inválido');
    expect(formatFailure('card_not_in_hand')).toBe('Carta não está na mão');
    expect(formatFailure('combat_over')).toBe('Combate encerrado');
  });

  it('describeIntent e describeStatus explicam a intenção e os status em frases', () => {
    expect(describeIntent({ kind: 'attack', value: 4 })).toBe('Vai atacar causando 4 de dano');
    expect(describeIntent({ kind: 'attack', value: 4 }, 6)).toBe('Vai atacar causando 6 de dano');
    expect(describeIntent({ kind: 'block', value: 5 })).toBe('Vai ganhar 5 de bloqueio');
    expect(describeIntent({ kind: 'debuff', status: 'poison', value: 2 })).toBe(
      'Vai aplicar veneno 2 em você',
    );
    expect(describeIntent({ kind: 'buff', status: 'strength', value: 2 })).toBe(
      'Vai ficar mais forte: +2 de força',
    );
    expect(describeStatus('poison', 3)).toContain('ignora o bloqueio');
    expect(describeStatus('weak', 1)).toContain('1 turno.');
  });
});
