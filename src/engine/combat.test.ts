import { describe, expect, it } from 'vitest';
import { endTurn, playCard, previewEnemyAttack, startCombat } from './combat';
import type { CombatState, StartCombatInput } from './combat';
import type { Card, Config, Enemy, GameData } from './types';

function startState(input: StartCombatInput): CombatState {
  return startCombat(input).state;
}

function createFixtureData(overrides?: {
  config?: Partial<Config>;
  player?: Partial<Config['player']>;
}): GameData {
  const config: Config = {
    player: {
      maxHp: 50,
      energyPerTurn: 3,
      handSize: 3,
      maxHandSize: 5,
      ...overrides?.player,
    },
    startingDeck: ['strike', 'strike', 'defend', 'defend'],
    backpack: { startSlots: 6 },
    rarities: ['common', 'uncommon', 'rare', 'legendary'],
    status: {
      weak: { damageMultiplier: 0.75, decayPerTurn: 1 },
      poison: { decayPerTurn: 1 },
      burn: { decayPerTurn: 1 },
    },
    ...overrides?.config,
  };

  const cards: Card[] = [
    {
      id: 'strike',
      name: 'Golpe',
      type: 'attack',
      cost: 1,
      rarity: 'common',
      target: 'enemy',
      effects: [{ kind: 'damage', value: 10 }],
      source: 'starter',
      description: 'Causa 10 de dano.',
    },
    {
      id: 'heavy',
      name: 'Golpe Pesado',
      type: 'attack',
      cost: 3,
      rarity: 'common',
      target: 'enemy',
      effects: [{ kind: 'damage', value: 25 }],
      source: 'starter',
      description: 'Causa 25 de dano.',
    },
    {
      id: 'cleave',
      name: 'Corte Amplo',
      type: 'attack',
      cost: 1,
      rarity: 'uncommon',
      target: 'all_enemies',
      effects: [{ kind: 'damage', value: 8 }],
      source: 'shop',
      description: 'Causa 8 de dano a todos os inimigos.',
    },
    {
      id: 'defend',
      name: 'Defesa',
      type: 'defense',
      cost: 1,
      rarity: 'common',
      target: 'self',
      effects: [{ kind: 'block', value: 6 }],
      source: 'starter',
      description: 'Ganha 6 de bloqueio.',
    },
    {
      id: 'draw2',
      name: 'Foco',
      type: 'skill',
      cost: 0,
      rarity: 'uncommon',
      target: 'self',
      effects: [{ kind: 'draw', value: 2 }],
      source: 'shop',
      description: 'Compra 2 cartas.',
    },
    {
      id: 'power_up',
      name: 'Fúria',
      type: 'skill',
      cost: 1,
      rarity: 'uncommon',
      target: 'self',
      effects: [{ kind: 'strength', value: 3 }],
      source: 'shop',
      description: 'Ganha 3 de Força.',
    },
    {
      id: 'weaken',
      name: 'Enfraquecer',
      type: 'skill',
      cost: 1,
      rarity: 'common',
      target: 'enemy',
      effects: [{ kind: 'weak', value: 2 }],
      source: 'starter',
      description: 'Aplica 2 de Fraqueza.',
    },
    {
      id: 'venom',
      name: 'Veneno',
      type: 'skill',
      cost: 1,
      rarity: 'common',
      target: 'enemy',
      effects: [{ kind: 'poison', value: 4 }],
      source: 'shop',
      description: 'Aplica 4 de Veneno.',
    },
    {
      id: 'ignite',
      name: 'Chama',
      type: 'skill',
      cost: 1,
      rarity: 'common',
      target: 'enemy',
      effects: [{ kind: 'burn', value: 4 }],
      source: 'shop',
      description: 'Aplica 4 de Queimadura.',
    },
  ];

  const enemies: Enemy[] = [
    {
      id: 'dummy',
      name: 'Boneco',
      hp: 30,
      dungeon: 'test',
      tier: 'normal',
      pattern: 'cycle',
      intents: [
        { kind: 'attack', value: 10 },
        { kind: 'block', value: 8 },
        { kind: 'buff', status: 'strength', value: 2 },
        { kind: 'debuff', status: 'weak', value: 2 },
      ],
      gold: { min: 10, max: 20 },
    },
    {
      id: 'blocker',
      name: 'Escudeiro',
      hp: 20,
      dungeon: 'test',
      tier: 'normal',
      pattern: 'cycle',
      intents: [{ kind: 'block', value: 10 }],
      gold: { min: 5, max: 10 },
    },
    {
      id: 'poisoner',
      name: 'Víbora',
      hp: 20,
      dungeon: 'test',
      tier: 'normal',
      pattern: 'cycle',
      intents: [{ kind: 'debuff', status: 'poison', value: 5 }],
      gold: { min: 5, max: 10 },
    },
    {
      id: 'burner',
      name: 'Brasa',
      hp: 20,
      dungeon: 'test',
      tier: 'normal',
      pattern: 'cycle',
      intents: [{ kind: 'debuff', status: 'burn', value: 4 }],
      gold: { min: 5, max: 10 },
    },
    {
      id: 'random_foe',
      name: 'Caótico',
      hp: 25,
      dungeon: 'test',
      tier: 'normal',
      pattern: 'random',
      intents: [
        { kind: 'attack', value: 5 },
        { kind: 'block', value: 5 },
        { kind: 'buff', status: 'strength', value: 1 },
        { kind: 'debuff', status: 'weak', value: 1 },
      ],
      gold: { min: 7, max: 12 },
    },
    {
      id: 'fragile',
      name: 'Frágil',
      hp: 10,
      dungeon: 'test',
      tier: 'normal',
      pattern: 'cycle',
      intents: [{ kind: 'attack', value: 15 }],
      gold: { min: 8, max: 8 },
    },
  ];

  return {
    config,
    cardsById: new Map(cards.map((c) => [c.id, c])),
    enemiesById: new Map(enemies.map((e) => [e.id, e])),
  };
}

function findCardUid(state: CombatState, cardId: string): string {
  const card = state.hand.find((c) => c.cardId === cardId);
  if (!card) {
    throw new Error(`Carta "${cardId}" não encontrada na mão.`);
  }
  return card.uid;
}

describe('motor de combate', () => {
  it('é determinístico: mesma seed e mesmas ações geram exatamente o mesmo estado', () => {
    const data = createFixtureData();
    const deck = ['strike', 'strike', 'defend', 'defend', 'cleave', 'draw2'];

    const runSequence = () => {
      let state = startState({
        seed: 42,
        deck,
        enemyIds: ['dummy', 'random_foe'],
        playerHp: 40,
        data,
      });

      const firstCard = state.hand[0]!;
      const r1 = playCard(state, firstCard.uid, 0, data);
      expect(r1.ok).toBe(true);
      state = r1.state;

      const r2 = endTurn(state, data);
      expect(r2.ok).toBe(true);
      return r2.state;
    };

    expect(runSequence()).toEqual(runSequence());
  });

  it('compra cartas, embaralha o descarte (reshuffle) quando a pilha acaba e para se ambas estiverem vazias', () => {
    const data = createFixtureData({ player: { handSize: 3 } });
    let state = startState({
      seed: 10,
      deck: ['draw2', 'strike', 'defend', 'strike'],
      enemyIds: ['blocker'],
      playerHp: 50,
      data,
    });

    // Comprou 3 de 4, restou 1 na pilha de compra.
    expect(state.hand).toHaveLength(3);
    expect(state.drawPile).toHaveLength(1);

    // Encerra turno -> descarta 3, compra 1 restante + reshuffle dos 3 descartados + compra mais 2.
    const r1 = endTurn(state, data);
    expect(r1.ok).toBe(true);
    if (!r1.ok) return;

    expect(r1.events.some((e) => e.kind === 'reshuffle')).toBe(true);
    expect(r1.state.hand).toHaveLength(3);
    expect(r1.state.drawPile).toHaveLength(1);
    expect(r1.state.discardPile).toHaveLength(0);

    // Baralho menor que handSize: para de comprar sem erro quando compra e descarte acabam.
    const tiny = startState({
      seed: 1,
      deck: ['strike', 'defend'],
      enemyIds: ['blocker'],
      playerHp: 50,
      data,
    });
    expect(tiny.hand).toHaveLength(2);
    expect(tiny.drawPile).toHaveLength(0);
    expect(tiny.discardPile).toHaveLength(0);
  });

  it('respeita o limite de mão (maxHandSize) enviando excedente para o descarte', () => {
    const data = createFixtureData({ player: { handSize: 4, maxHandSize: 4 } });
    const state = startState({
      seed: 7,
      deck: ['draw2', 'draw2', 'strike', 'strike', 'defend', 'defend'],
      enemyIds: ['blocker'],
      playerHp: 50,
      data,
    });

    // Joga draw2 (mão cai de 4 para 3, compra 2 -> 1 entra na mão [4/4], 1 vai pro descarte).
    const uid = findCardUid(state, 'draw2');
    const res = playCard(state, uid, null, data);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.state.hand).toHaveLength(4);
    const drawnEvents = res.events.filter((e) => e.kind === 'card_drawn');
    expect(drawnEvents).toHaveLength(2);
    expect(drawnEvents.filter((e) => e.overflow)).toHaveLength(1);
    // 1 excedente + 1 carta jogada (draw2) no descarte.
    expect(res.state.discardPile).toHaveLength(2);
  });

  it('retorna erro quando falta energia ou a carta não está na mão', () => {
    const data = createFixtureData({ player: { energyPerTurn: 2, handSize: 2 } });
    const state = startState({
      seed: 1,
      deck: ['heavy', 'strike'],
      enemyIds: ['dummy'],
      playerHp: 50,
      data,
    });

    const heavyUid = findCardUid(state, 'heavy');
    const noEnergy = playCard(state, heavyUid, 0, data);
    expect(noEnergy).toEqual({ ok: false, state, reason: 'not_enough_energy' });

    const missing = playCard(state, 'uid_inexistente', 0, data);
    expect(missing).toEqual({ ok: false, state, reason: 'card_not_in_hand' });
  });

  it('valida alvo para enemy, all_enemies e self', () => {
    const data = createFixtureData({ player: { handSize: 3 } });
    let state = startState({
      seed: 3,
      deck: ['strike', 'cleave', 'defend'],
      enemyIds: ['fragile', 'dummy'],
      playerHp: 50,
      data,
    });

    const strikeUid = findCardUid(state, 'strike');
    expect(playCard(state, strikeUid, null, data)).toEqual({
      ok: false,
      state,
      reason: 'invalid_target',
    });
    expect(playCard(state, strikeUid, 5, data)).toEqual({
      ok: false,
      state,
      reason: 'invalid_target',
    });

    // Mata o inimigo 0 (fragile, 10 HP).
    const kill = playCard(state, strikeUid, 0, data);
    expect(kill.ok).toBe(true);
    if (!kill.ok) return;
    state = kill.state;
    expect(state.enemies[0]!.hp).toBe(0);

    // Cleave (all_enemies) ignora targetIndex e acerta só vivos (inimigo 1).
    const cleaveUid = findCardUid(state, 'cleave');
    const cleaveRes = playCard(state, cleaveUid, null, data);
    expect(cleaveRes.ok).toBe(true);
    if (!cleaveRes.ok) return;
    expect(cleaveRes.state.enemies[1]!.hp).toBe(22);

    // Defend (self) ignora targetIndex.
    const defendUid = findCardUid(cleaveRes.state, 'defend');
    const defendRes = playCard(cleaveRes.state, defendUid, 99, data);
    expect(defendRes.ok).toBe(true);
    if (!defendRes.ok) return;
    expect(defendRes.state.player.block).toBe(6);

    // Tentar mirar no inimigo 0 morto com outra carta enemy -> invalid_target.
    const stateWithStrike = startState({
      seed: 3,
      deck: ['strike', 'strike'],
      enemyIds: ['fragile', 'dummy'],
      playerHp: 50,
      data,
    });
    const first = playCard(stateWithStrike, stateWithStrike.hand[0]!.uid, 0, data);
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const second = playCard(first.state, first.state.hand[0]!.uid, 0, data);
    expect(second).toEqual({ ok: false, state: first.state, reason: 'invalid_target' });
  });

  it('bloqueio absorve dano de ataque e zera no início do turno seguinte', () => {
    const data = createFixtureData({ player: { handSize: 1 } });
    let state = startState({
      seed: 1,
      deck: ['defend'],
      enemyIds: ['dummy'], // 1ª intenção: ataque 10
      playerHp: 50,
      data,
    });

    const defRes = playCard(state, findCardUid(state, 'defend'), null, data);
    expect(defRes.ok).toBe(true);
    if (!defRes.ok) return;
    expect(defRes.state.player.block).toBe(6);

    // Dummy ataca por 10 -> 6 absorvido, 4 no HP (50 -> 46), bloqueio vira 0.
    const turnRes = endTurn(defRes.state, data);
    expect(turnRes.ok).toBe(true);
    if (!turnRes.ok) return;
    expect(turnRes.state.player.hp).toBe(46);
    expect(turnRes.state.player.block).toBe(0);
  });

  it('aplica Força permanente e Fraqueza na fórmula floor((valor + força) * multiplicador) e decai Fraqueza no fim do turno', () => {
    const data = createFixtureData({ player: { handSize: 3, energyPerTurn: 5 } });
    let state = startState({
      seed: 2,
      deck: ['power_up', 'weaken', 'strike'],
      enemyIds: ['dummy'], // ataque 10
      playerHp: 50,
      data,
    });

    // Jogador ganha +3 Força -> strike (10 + 3 = 13).
    let res = playCard(state, findCardUid(state, 'power_up'), null, data);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    state = res.state;

    // Aplica 2 de Fraqueza no inimigo.
    res = playCard(state, findCardUid(state, 'weaken'), 0, data);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    state = res.state;
    expect(state.enemies[0]!.statuses.weak).toBe(2);

    // Jogador ataca: 10 + 3 = 13 de dano (30 -> 17).
    res = playCard(state, findCardUid(state, 'strike'), 0, data);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    state = res.state;
    expect(state.enemies[0]!.hp).toBe(17);

    // Fim do turno: dummy ataca com Fraqueza -> floor(10 * 0.75) = 7 de dano (50 -> 43).
    // Fraqueza do dummy decai 2 -> 1. Força do jogador permanece 3.
    const t1 = endTurn(state, data);
    expect(t1.ok).toBe(true);
    if (!t1.ok) return;
    expect(t1.state.player.hp).toBe(43);
    expect(t1.state.player.statuses.strength).toBe(3);
    expect(t1.state.enemies[0]!.statuses.weak).toBe(1);

    // Jogador com Fraqueza: força 3 + strike 10 = 13 -> floor(13 * 0.75) = 9.
    const weakenedState: CombatState = {
      ...t1.state,
      player: {
        ...t1.state.player,
        statuses: { ...t1.state.player.statuses, weak: 1 },
      },
      enemies: [
        {
          ...t1.state.enemies[0]!,
          block: 0,
          hp: 20,
        },
      ],
    };
    const atkWeak = playCard(weakenedState, findCardUid(weakenedState, 'strike'), 0, data);
    expect(atkWeak.ok).toBe(true);
    if (!atkWeak.ok) return;
    expect(atkWeak.state.enemies[0]!.hp).toBe(11); // 20 - 9

    // Fim do turno: Fraqueza do jogador decai 1 -> 0.
    const afterEnd = endTurn(atkWeak.state, data);
    expect(afterEnd.ok).toBe(true);
    if (!afterEnd.ok) return;
    expect(afterEnd.state.player.statuses.weak).toBe(0);
  });

  it('veneno ignora bloqueio, soma ao reaplicar e decai decayPerTurn', () => {
    const data = createFixtureData({ player: { handSize: 2 } });
    let state = startState({
      seed: 4,
      deck: ['venom', 'venom'],
      enemyIds: ['blocker'], // sempre ganha 10 de bloqueio
      playerHp: 50,
      data,
    });

    // Turno 1: blocker ganha 10 de bloqueio.
    let turn = endTurn(state, data);
    expect(turn.ok).toBe(true);
    if (!turn.ok) return;
    state = turn.state;
    expect(state.enemies[0]!.block).toBe(10);

    // Turno 2: aplica 2x venom (4 + 4 = 8 de veneno).
    let r = playCard(state, state.hand[0]!.uid, 0, data);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    r = playCard(r.state, r.state.hand[0]!.uid, 0, data);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.state.enemies[0]!.statuses.poison).toBe(8);

    // Fim do turno 2: veneno causa 8 direto no HP ignorando os 10 de bloqueio (20 -> 12) e decai para 7.
    turn = endTurn(r.state, data);
    expect(turn.ok).toBe(true);
    if (!turn.ok) return;
    expect(turn.state.enemies[0]!.hp).toBe(12);
    expect(turn.state.enemies[0]!.statuses.poison).toBe(7);
  });

  it('queimadura é absorvida pelo bloqueio e decai decayPerTurn', () => {
    const data = createFixtureData({ player: { handSize: 1 } });
    let state = startState({
      seed: 5,
      deck: ['ignite'],
      enemyIds: ['blocker'], // ganha 10 de bloqueio
      playerHp: 50,
      data,
    });

    // Turno 1: blocker ganha 10 de bloqueio.
    let turn = endTurn(state, data);
    expect(turn.ok).toBe(true);
    if (!turn.ok) return;
    state = turn.state;
    expect(state.enemies[0]!.block).toBe(10);

    // Turno 2: aplica 4 de queimadura no blocker.
    const r = playCard(state, findCardUid(state, 'ignite'), 0, data);
    expect(r.ok).toBe(true);
    if (!r.ok) return;

    // Fim do turno 2: queimadura (4) é absorvida pelo bloqueio (10), HP permanece 20, queimadura decai para 3.
    turn = endTurn(r.state, data);
    expect(turn.ok).toBe(true);
    if (!turn.ok) return;
    expect(turn.state.enemies[0]!.hp).toBe(20);
    expect(turn.state.enemies[0]!.statuses.burn).toBe(3);

    // Também funciona para o jogador: defesa (6) absorve queimadura (4) aplicada pelo inimigo.
    let pState = startState({
      seed: 5,
      deck: ['defend'],
      enemyIds: ['burner'],
      playerHp: 50,
      data,
    });
    // Turno 1: jogador ganha 6 de bloqueio, burner aplica 4 de queimadura.
    const dRes = playCard(pState, findCardUid(pState, 'defend'), null, data);
    expect(dRes.ok).toBe(true);
    if (!dRes.ok) return;
    const tRes = endTurn(dRes.state, data);
    expect(tRes.ok).toBe(true);
    if (!tRes.ok) return;
    // No início do turno 2 do jogador, bloqueio (6) absorve queimadura (4) -> HP fica 50, queimadura decai para 3, bloqueio zera.
    expect(tRes.state.player.hp).toBe(50);
    expect(tRes.state.player.statuses.burn).toBe(3);
    expect(tRes.state.player.block).toBe(0);
  });

  it('segue o padrão cycle de intenções (attack, block, buff, debuff) em ordem', () => {
    const data = createFixtureData({ player: { handSize: 1 } });
    let state = startState({
      seed: 1,
      deck: ['defend'],
      enemyIds: ['dummy'],
      playerHp: 50,
      data,
    });

    expect(state.enemies[0]!.nextIntent).toEqual({ kind: 'attack', value: 10 });

    let t = endTurn(state, data);
    expect(t.ok).toBe(true);
    if (!t.ok) return;
    state = t.state;
    expect(state.player.hp).toBe(40);
    expect(state.enemies[0]!.nextIntent).toEqual({ kind: 'block', value: 8 });

    t = endTurn(state, data);
    expect(t.ok).toBe(true);
    if (!t.ok) return;
    state = t.state;
    expect(state.enemies[0]!.block).toBe(8);
    expect(state.enemies[0]!.nextIntent).toEqual({ kind: 'buff', status: 'strength', value: 2 });

    t = endTurn(state, data);
    expect(t.ok).toBe(true);
    if (!t.ok) return;
    state = t.state;
    expect(state.enemies[0]!.statuses.strength).toBe(2);
    expect(state.enemies[0]!.nextIntent).toEqual({ kind: 'debuff', status: 'weak', value: 2 });

    t = endTurn(state, data);
    expect(t.ok).toBe(true);
    if (!t.ok) return;
    state = t.state;
    expect(state.player.statuses.weak).toBe(2);
    // Volta ao índice 0.
    expect(state.enemies[0]!.nextIntent).toEqual({ kind: 'attack', value: 10 });
  });

  it('reproduz intenções random com a mesma seed', () => {
    const data = createFixtureData({ player: { handSize: 1 } });

    const collectIntents = (seed: number) => {
      let state = startState({
        seed,
        deck: ['defend'],
        enemyIds: ['random_foe'],
        playerHp: 50,
        data,
      });
      const seen = [state.enemies[0]!.nextIntent];
      for (let i = 0; i < 5; i += 1) {
        const res = endTurn(state, data);
        expect(res.ok).toBe(true);
        if (!res.ok) break;
        state = res.state;
        seen.push(state.enemies[0]!.nextIntent);
      }
      return seen;
    };

    expect(collectIntents(777)).toEqual(collectIntents(777));
  });

  it('inimigo morto não age (morto por ataque ou por veneno no início do turno)', () => {
    const data = createFixtureData({ player: { handSize: 2 } });
    let state = startState({
      seed: 1,
      deck: ['strike', 'defend'],
      enemyIds: ['fragile', 'blocker'], // fragile atacaria por 15
      playerHp: 50,
      data,
    });

    // Mata fragile (10 HP) com strike (10 dano).
    const r = playCard(state, findCardUid(state, 'strike'), 0, data);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.events.some((e) => e.kind === 'enemy_died' && e.enemyIndex === 0)).toBe(true);

    // Fim do turno: fragile não ataca (jogador mantém 50 HP).
    const t = endTurn(r.state, data);
    expect(t.ok).toBe(true);
    if (!t.ok) return;
    expect(t.state.player.hp).toBe(50);

    // Morte por veneno no início do turno do inimigo: também não ataca.
    const poisonState: CombatState = {
      ...startState({
        seed: 1,
        deck: ['defend'],
        enemyIds: ['fragile', 'blocker'],
        playerHp: 50,
        data,
      }),
    };
    poisonState.enemies[0]!.hp = 3;
    poisonState.enemies[0]!.statuses.poison = 4;

    const tPoison = endTurn(poisonState, data);
    expect(tPoison.ok).toBe(true);
    if (!tPoison.ok) return;
    expect(tPoison.state.enemies[0]!.hp).toBe(0);
    expect(tPoison.state.player.hp).toBe(50);
    expect(tPoison.events.some((e) => e.kind === 'enemy_died' && e.enemyIndex === 0)).toBe(true);
  });

  it('encerra em vitória com ouro no intervalo esperado e bloqueia ações posteriores', () => {
    const data = createFixtureData({ player: { handSize: 2 } });
    const state = startState({
      seed: 12,
      deck: ['cleave', 'strike'],
      enemyIds: ['fragile', 'fragile'], // 10 HP cada, gold { min: 8, max: 8 }
      playerHp: 50,
      data,
    });

    // Mata inimigo 0 (10 dano) e inimigo 1 fica vivo.
    const r1 = playCard(state, findCardUid(state, 'strike'), 0, data);
    expect(r1.ok).toBe(true);
    if (!r1.ok) return;
    expect(r1.state.outcome).toBe('ongoing');

    // Mata inimigo 1 com cleave + outro golpe (ou direto em novo combate com 1 fragile).
    const single = startState({
      seed: 12,
      deck: ['strike'],
      enemyIds: ['fragile'],
      playerHp: 50,
      data,
    });
    const win = playCard(single, findCardUid(single, 'strike'), 0, data);
    expect(win.ok).toBe(true);
    if (!win.ok) return;

    expect(win.state.outcome).toBe('victory');
    expect(win.state.goldReward).toBe(8);
    expect(win.events).toContainEqual({ kind: 'victory', goldReward: 8 });

    // Ouro em intervalo [min, max] somado entre múltiplos inimigos (dummy: 10..20, fragile: 8..8 => 18..28).
    const multi = startState({
      seed: 12,
      deck: ['strike', 'strike'],
      enemyIds: ['dummy', 'fragile'],
      playerHp: 50,
      data,
    });
    multi.enemies[0]!.hp = 10;
    const m1 = playCard(multi, multi.hand[0]!.uid, 0, data);
    expect(m1.ok).toBe(true);
    if (!m1.ok) return;
    const m2 = playCard(m1.state, m1.state.hand[0]!.uid, 1, data);
    expect(m2.ok).toBe(true);
    if (!m2.ok) return;
    expect(m2.state.outcome).toBe('victory');
    expect(m2.state.goldReward).toBeGreaterThanOrEqual(18);
    expect(m2.state.goldReward).toBeLessThanOrEqual(28);

    // Ações após o fim devolvem combat_over.
    expect(endTurn(win.state, data)).toEqual({
      ok: false,
      state: win.state,
      reason: 'combat_over',
    });
    expect(playCard(win.state, 'card_0', 0, data)).toEqual({
      ok: false,
      state: win.state,
      reason: 'combat_over',
    });
  });

  it('encerra em derrota quando o jogador chega a 0 HP e bloqueia ações posteriores', () => {
    const data = createFixtureData({ player: { handSize: 1 } });
    const state = startState({
      seed: 1,
      deck: ['strike'],
      enemyIds: ['fragile'], // ataque 15
      playerHp: 10,
      data,
    });

    const loss = endTurn(state, data);
    expect(loss.ok).toBe(true);
    if (!loss.ok) return;

    expect(loss.state.outcome).toBe('defeat');
    expect(loss.state.player.hp).toBe(0);
    expect(loss.events).toContainEqual({ kind: 'defeat' });

    expect(endTurn(loss.state, data)).toEqual({
      ok: false,
      state: loss.state,
      reason: 'combat_over',
    });
    expect(playCard(loss.state, 'card_0', 0, data)).toEqual({
      ok: false,
      state: loss.state,
      reason: 'combat_over',
    });
  });

  it('não muta o estado original em playCard nem em endTurn', () => {
    const data = createFixtureData({ player: { handSize: 2 } });
    const initial = startState({
      seed: 99,
      deck: ['strike', 'defend', 'cleave'],
      enemyIds: ['dummy'],
      playerHp: 50,
      data,
    });
    const snapshot = structuredClone(initial);

    const r1 = playCard(initial, initial.hand[0]!.uid, 0, data);
    expect(r1.ok).toBe(true);
    expect(initial).toEqual(snapshot);

    if (!r1.ok) return;
    const afterPlaySnapshot = structuredClone(r1.state);
    const r2 = endTurn(r1.state, data);
    expect(r2.ok).toBe(true);
    expect(r1.state).toEqual(afterPlaySnapshot);
  });

  it('permite serializar e restaurar com JSON.parse(JSON.stringify(state)) mantendo jogabilidade e determinismo', () => {
    const data = createFixtureData({ player: { handSize: 3 } });
    const initial = startState({
      seed: 2026,
      deck: ['strike', 'defend', 'cleave', 'draw2', 'venom'],
      enemyIds: ['dummy', 'random_foe'],
      playerHp: 45,
      data,
    });

    const restored = JSON.parse(JSON.stringify(initial)) as CombatState;
    expect(restored).toEqual(initial);

    const cardUid = initial.hand[0]!.uid;
    const directPlay = playCard(initial, cardUid, 0, data);
    const restoredPlay = playCard(restored, cardUid, 0, data);
    expect(restoredPlay).toEqual(directPlay);

    if (!directPlay.ok || !restoredPlay.ok) return;
    const directEnd = endTurn(directPlay.state, data);
    const restoredEnd = endTurn(restoredPlay.state, data);
    expect(restoredEnd).toEqual(directEnd);
  });

  it('startCombat retorna os eventos da compra inicial', () => {
    const data = createFixtureData({ player: { handSize: 3 } });
    const { state, events } = startCombat({
      seed: 15,
      deck: ['strike', 'defend', 'cleave', 'draw2'],
      enemyIds: ['dummy'],
      playerHp: 50,
      data,
    });

    expect(state.hand).toHaveLength(3);
    const drawEvents = events.filter((e) => e.kind === 'card_drawn');
    expect(drawEvents).toHaveLength(3);
    expect(drawEvents.map((e) => e.cardUid)).toEqual(state.hand.map((c) => c.uid));
  });

  it('previewEnemyAttack calcula o ataque com e sem Força e Fraqueza e retorna null para intenções que não atacam', () => {
    const data = createFixtureData({ player: { handSize: 1 } });
    const base = startState({
      seed: 1,
      deck: ['defend'],
      enemyIds: ['dummy', 'blocker'],
      playerHp: 50,
      data,
    });

    // dummy começa atacando por 10; blocker começa bloqueando.
    expect(previewEnemyAttack(base, 0, data)).toBe(10);
    expect(previewEnemyAttack(base, 1, data)).toBeNull();
    expect(previewEnemyAttack(base, 99, data)).toBeNull();

    // Com Força +3 -> 10 + 3 = 13.
    const strong: CombatState = {
      ...base,
      enemies: [
        { ...base.enemies[0]!, statuses: { ...base.enemies[0]!.statuses, strength: 3 } },
        base.enemies[1]!,
      ],
    };
    expect(previewEnemyAttack(strong, 0, data)).toBe(13);

    // Com Fraqueza -> floor(10 * 0.75) = 7.
    const weak: CombatState = {
      ...base,
      enemies: [
        { ...base.enemies[0]!, statuses: { ...base.enemies[0]!.statuses, weak: 2 } },
        base.enemies[1]!,
      ],
    };
    expect(previewEnemyAttack(weak, 0, data)).toBe(7);

    // Com Força +3 e Fraqueza -> floor((10 + 3) * 0.75) = floor(9.75) = 9.
    const strongAndWeak: CombatState = {
      ...base,
      enemies: [
        {
          ...base.enemies[0]!,
          statuses: { ...base.enemies[0]!.statuses, strength: 3, weak: 1 },
        },
        base.enemies[1]!,
      ],
    };
    expect(previewEnemyAttack(strongAndWeak, 0, data)).toBe(9);
  });

  it('startCombat respeita playerMaxHp quando fornecido (acima do config.player.maxHp)', () => {
    const data = createFixtureData({ player: { maxHp: 50 } });
    const { state } = startCombat({
      seed: 1,
      deck: ['strike'],
      enemyIds: ['dummy'],
      playerHp: 62,
      playerMaxHp: 65,
      data,
    });
    expect(state.player.maxHp).toBe(65);
    expect(state.player.hp).toBe(62);
  });

  it('efeito cleanse remove toda Queimadura e Veneno do jogador sem remover Força e emite status_cleansed', () => {
    const baseData = createFixtureData({ player: { handSize: 1 } });
    const cardsById = new Map(baseData.cardsById);
    cardsById.set('purify', {
      id: 'purify',
      name: 'Purificar',
      type: 'defense',
      cost: 1,
      rarity: 'uncommon',
      target: 'self',
      effects: [
        { kind: 'block', value: 7 },
        { kind: 'cleanse', value: 1 },
      ],
      source: 'shop',
      description: 'Ganha 7 de bloqueio e remove Queimadura e Veneno.',
    });
    const data = { ...baseData, cardsById };

    const { state: initial } = startCombat({
      seed: 1,
      deck: ['purify'],
      enemyIds: ['dummy'],
      playerHp: 50,
      data,
    });
    const afflicted: CombatState = {
      ...initial,
      player: {
        ...initial.player,
        statuses: { poison: 4, burn: 5, weak: 1, strength: 2 },
      },
    };

    const res = playCard(afflicted, findCardUid(afflicted, 'purify'), null, data);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.state.player.block).toBe(7);
    expect(res.state.player.statuses).toEqual({ poison: 0, burn: 0, weak: 1, strength: 2 });
    expect(res.events).toContainEqual({
      kind: 'status_cleansed',
      target: { kind: 'player' },
      removedBurn: 5,
      removedPoison: 4,
    });
  });
});
