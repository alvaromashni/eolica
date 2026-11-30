import { describe, expect, it } from 'vitest';
import { availableNodes } from './map';
import {
  canChooseEventOption,
  chooseEventOption,
  chooseReward,
  enterNode,
  finishCombat,
  openChest,
  restAtCampfire,
  startRun,
} from './run';
import type { RunState } from './run';
import type { Card, Config, Dungeon, DungeonEvent, Enemy, RunData } from './types';

function createRunFixture(): RunData {
  const config: Config = {
    player: { maxHp: 60, energyPerTurn: 3, handSize: 5, maxHandSize: 10 },
    startingDeck: ['starter_hit', 'starter_hit', 'starter_def'],
    backpack: { startSlots: 6 },
    rarities: ['common', 'uncommon', 'rare', 'legendary'],
    status: {
      weak: { damageMultiplier: 0.75, decayPerTurn: 1 },
      poison: { decayPerTurn: 1 },
      burn: { decayPerTurn: 1 },
    },
  };

  const cards: Card[] = [
    {
      id: 'starter_hit',
      name: 'Golpe',
      type: 'attack',
      cost: 1,
      rarity: 'common',
      target: 'enemy',
      effects: [{ kind: 'damage', value: 6 }],
      source: 'starter',
      description: '6 dano',
    },
    {
      id: 'starter_def',
      name: 'Defesa',
      type: 'defense',
      cost: 1,
      rarity: 'common',
      target: 'self',
      effects: [{ kind: 'block', value: 5 }],
      source: 'starter',
      description: '5 bloqueio',
    },
    {
      id: 'item_blade',
      name: 'Espada Item',
      type: 'attack',
      cost: 2,
      rarity: 'rare',
      target: 'enemy',
      effects: [{ kind: 'damage', value: 12 }],
      source: 'item',
      description: '12 dano',
    },
    {
      id: 'shop_a',
      name: 'Loja A',
      type: 'attack',
      cost: 1,
      rarity: 'common',
      target: 'enemy',
      effects: [{ kind: 'damage', value: 7 }],
      source: 'shop',
      description: 'A',
    },
    {
      id: 'shop_b',
      name: 'Loja B',
      type: 'defense',
      cost: 1,
      rarity: 'common',
      target: 'self',
      effects: [{ kind: 'block', value: 7 }],
      source: 'shop',
      description: 'B',
    },
    {
      id: 'shop_c',
      name: 'Loja C',
      type: 'skill',
      cost: 1,
      rarity: 'uncommon',
      target: 'self',
      effects: [{ kind: 'strength', value: 2 }],
      source: 'shop',
      description: 'C',
    },
    {
      id: 'shop_d',
      name: 'Loja D',
      type: 'attack',
      cost: 2,
      rarity: 'uncommon',
      target: 'enemy',
      effects: [{ kind: 'damage', value: 14 }],
      source: 'shop',
      description: 'D',
    },
  ];

  const enemies: Enemy[] = [
    {
      id: 'foe',
      name: 'Inimigo',
      hp: 10,
      dungeon: 'd1',
      tier: 'normal',
      pattern: 'cycle',
      intents: [{ kind: 'attack', value: 5 }],
      gold: { min: 10, max: 10 },
    },
    {
      id: 'elite_foe',
      name: 'Elite',
      hp: 30,
      dungeon: 'd1',
      tier: 'elite',
      pattern: 'cycle',
      intents: [{ kind: 'attack', value: 10 }],
      gold: { min: 25, max: 35 },
    },
    {
      id: 'boss_foe',
      name: 'Chefe',
      hp: 60,
      dungeon: 'd1',
      tier: 'boss',
      pattern: 'cycle',
      intents: [{ kind: 'attack', value: 12 }],
      gold: { min: 60, max: 80 },
    },
  ];

  const dungeon: Dungeon = {
    id: 'd1',
    name: 'Cripta Teste',
    floors: { min: 6, max: 6 },
    nodesPerFloor: { min: 2, max: 2 },
    nodeWeights: { combat: 5, elite: 1, chest: 1, event: 1, campfire: 1 },
    encounters: {
      combat: [['foe']],
      elite: [['elite_foe']],
      boss: ['boss_foe'],
    },
    chestGold: { min: 30, max: 50 },
    campfireHealPercent: 0.3,
    cardRewardCount: 3,
    unlock: null,
  };

  const events: DungeonEvent[] = [
    {
      id: 'altar_rachado',
      title: 'Altar Rachado',
      description: 'Doar sangue ou seguir.',
      options: [
        {
          label: 'Doar sangue',
          effects: [
            { kind: 'hp', value: -8 },
            { kind: 'addCard', cardId: 'shop_d' },
          ],
        },
        {
          label: 'Seguir em frente',
          effects: [],
        },
      ],
    },
    {
      id: 'mercador_perdido',
      title: 'Mercador Perdido',
      description: 'Pagar ou roubar.',
      options: [
        {
          label: 'Pagar 40 de ouro',
          effects: [
            { kind: 'gold', value: -40 },
            { kind: 'hp', value: 15 },
          ],
        },
        {
          label: 'Roubar a bolsa',
          effects: [
            { kind: 'gold', value: 30 },
            { kind: 'hp', value: -6 },
          ],
        },
      ],
    },
  ];

  return {
    config,
    cardsById: new Map(cards.map((c) => [c.id, c])),
    enemiesById: new Map(enemies.map((e) => [e.id, e])),
    dungeonsById: new Map([[dungeon.id, dungeon]]),
    events,
  };
}

describe('motor da run', () => {
  it('mantém HP, ouro e baralho entre combates e sorteia recompensas distintas apenas de source shop', () => {
    const data = createRunFixture();
    let run = startRun(42, 'd1', data);
    expect(run.hp).toBe(60);
    expect(run.deck).toEqual(data.config.startingDeck);

    // Entra no primeiro nó de combate (andar 0).
    const firstNode = availableNodes(run.map, run.currentNodeId)[0]!;
    const entered = enterNode(run, firstNode.id, data);
    expect(entered.ok).toBe(true);
    if (!entered.ok || entered.state.pending?.kind !== 'combat') return;
    const combat = entered.state.pending.combat;
    run = entered.state;

    // Simula vitória no combate com HP reduzido para 47 e 10 de ouro.
    const wonCombat = {
      ...combat,
      player: { ...combat.player, hp: 47 },
      outcome: 'victory' as const,
      goldReward: 10,
    };
    const finished = finishCombat(run, wonCombat, data);
    expect(finished.ok).toBe(true);
    if (!finished.ok || finished.state.pending?.kind !== 'reward') return;

    expect(finished.state.phase).toBe('reward');
    expect(finished.state.hp).toBe(47);
    expect(finished.state.gold).toBe(10);

    const offered = finished.state.pending.cardIds;
    expect(offered).toHaveLength(3);
    expect(new Set(offered).size).toBe(3);
    for (const id of offered) {
      expect(data.cardsById.get(id)?.source).toBe('shop');
    }

    // Escolhe a primeira carta -> vai para o baralho e volta ao mapa.
    const pickedId = offered[0]!;
    const afterPick = chooseReward(finished.state, pickedId);
    expect(afterPick.ok).toBe(true);
    if (!afterPick.ok) return;
    expect(afterPick.state.phase).toBe('map');
    expect(afterPick.state.deck).toContain(pickedId);
    expect(afterPick.state.deck).toHaveLength(data.config.startingDeck.length + 1);
  });

  it('permite pular recompensa sem alterar o baralho', () => {
    const data = createRunFixture();
    const run = startRun(11, 'd1', data);
    const firstNode = availableNodes(run.map, null)[0]!;
    const entered = enterNode(run, firstNode.id, data);
    if (!entered.ok || entered.state.pending?.kind !== 'combat') throw new Error('expected combat');

    const finished = finishCombat(
      entered.state,
      { ...entered.state.pending.combat, outcome: 'victory', goldReward: 10 },
      data,
    );
    if (!finished.ok) throw new Error('expected reward');

    const skipped = chooseReward(finished.state, null);
    expect(skipped.ok).toBe(true);
    if (!skipped.ok) return;
    expect(skipped.state.phase).toBe('map');
    expect(skipped.state.deck).toEqual(data.config.startingDeck);
  });

  it('fogueira cura floor(maxHp * campfireHealPercent) sem ultrapassar maxHp', () => {
    const data = createRunFixture();
    const base = startRun(1, 'd1', data);
    const campfireRun: RunState = {
      ...base,
      hp: 50, // 50 + floor(60 * 0.3) = 50 + 18 -> clamp em 60
      phase: 'campfire',
      pending: { kind: 'campfire', healAmount: 18 },
    };

    const rested = restAtCampfire(campfireRun);
    expect(rested.ok).toBe(true);
    if (!rested.ok) return;
    expect(rested.state.hp).toBe(60);
    expect(rested.state.phase).toBe('map');

    const lowHpRun: RunState = { ...campfireRun, hp: 20 };
    const restedLow = restAtCampfire(lowHpRun);
    expect(restedLow.ok).toBe(true);
    if (!restedLow.ok) return;
    expect(restedLow.state.hp).toBe(38);
  });

  it('baú adiciona ouro no intervalo do JSON e volta para o mapa', () => {
    const data = createRunFixture();
    const base = startRun(2, 'd1', data);
    const chestRun: RunState = {
      ...base,
      gold: 15,
      phase: 'chest',
      pending: { kind: 'chest', gold: 40 },
    };

    const opened = openChest(chestRun);
    expect(opened.ok).toBe(true);
    if (!opened.ok) return;
    expect(opened.state.gold).toBe(55);
    expect(opened.state.phase).toBe('map');
  });

  it('aplica os dois eventos corretamente, bloqueia opção sem ouro e derrota se HP chegar a 0', () => {
    const data = createRunFixture();
    const base = startRun(3, 'd1', data);

    // Evento 1: Altar Rachado -> doar sangue (-8 HP, +shop_d).
    const altarRun: RunState = {
      ...base,
      hp: 40,
      phase: 'event',
      pending: { kind: 'event', eventId: 'altar_rachado' },
    };
    const donated = chooseEventOption(altarRun, 0, data);
    expect(donated.ok).toBe(true);
    if (!donated.ok) return;
    expect(donated.state.hp).toBe(32);
    expect(donated.state.deck).toContain('shop_d');
    expect(donated.state.phase).toBe('map');

    // Altar Rachado com HP <= 8 -> derrota.
    const fatalAltar = chooseEventOption({ ...altarRun, hp: 5 }, 0, data);
    expect(fatalAltar.ok).toBe(true);
    if (!fatalAltar.ok) return;
    expect(fatalAltar.state.hp).toBe(0);
    expect(fatalAltar.state.phase).toBe('defeat');

    // Evento 2: Mercador Perdido -> pagar 40 bloqueado sem ouro, funciona com 40+, roubar dá +30 ouro e -6 HP.
    const merchant = data.events.find((e) => e.id === 'mercador_perdido')!;
    const poorMerchantRun: RunState = {
      ...base,
      hp: 40,
      gold: 20,
      phase: 'event',
      pending: { kind: 'event', eventId: 'mercador_perdido' },
    };
    expect(canChooseEventOption(poorMerchantRun, merchant.options[0]!)).toBe(false);
    expect(chooseEventOption(poorMerchantRun, 0, data)).toEqual({
      ok: false,
      state: poorMerchantRun,
      reason: 'not_enough_gold',
    });

    const richMerchantRun: RunState = { ...poorMerchantRun, gold: 45 };
    expect(canChooseEventOption(richMerchantRun, merchant.options[0]!)).toBe(true);
    const paid = chooseEventOption(richMerchantRun, 0, data);
    expect(paid.ok).toBe(true);
    if (!paid.ok) return;
    expect(paid.state.gold).toBe(5);
    expect(paid.state.hp).toBe(55);

    const robbed = chooseEventOption(poorMerchantRun, 1, data);
    expect(robbed.ok).toBe(true);
    if (!robbed.ok) return;
    expect(robbed.state.gold).toBe(50);
    expect(robbed.state.hp).toBe(34);
  });

  it('vitória no chefe encerra em victory e derrota em combate encerra em defeat', () => {
    const data = createRunFixture();
    const run = startRun(5, 'd1', data);
    const firstNode = availableNodes(run.map, null)[0]!;
    const entered = enterNode(run, firstNode.id, data);
    if (!entered.ok || entered.state.pending?.kind !== 'combat') throw new Error('expected combat');

    // Derrota encerra a run.
    const lost = finishCombat(
      entered.state,
      {
        ...entered.state.pending.combat,
        player: { ...entered.state.pending.combat.player, hp: 0 },
        outcome: 'defeat',
      },
      data,
    );
    expect(lost.ok).toBe(true);
    if (!lost.ok) return;
    expect(lost.state.phase).toBe('defeat');

    // Vitória no chefe encerra em victory (sem tela de reward).
    const bossRun: RunState = {
      ...entered.state,
      pending: { ...entered.state.pending, isBoss: true },
    };
    const wonBoss = finishCombat(
      bossRun,
      {
        ...entered.state.pending.combat,
        outcome: 'victory',
        goldReward: 70,
      },
      data,
    );
    expect(wonBoss.ok).toBe(true);
    if (!wonBoss.ok) return;
    expect(wonBoss.state.phase).toBe('victory');
    expect(wonBoss.state.gold).toBe(70);
  });

  it('serializa e restaura com JSON.parse(JSON.stringify(run)) mantendo jogabilidade', () => {
    const data = createRunFixture();
    const initial = startRun(2026, 'd1', data);
    const restored = JSON.parse(JSON.stringify(initial)) as RunState;
    expect(restored).toEqual(initial);

    const target = availableNodes(restored.map, restored.currentNodeId)[0]!;
    const a = enterNode(initial, target.id, data);
    const b = enterNode(restored, target.id, data);
    expect(b).toEqual(a);
  });
});
