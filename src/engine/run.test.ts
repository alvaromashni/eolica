import { describe, expect, it } from 'vitest';
import { buildCardsMap } from './cards';
import { playCard } from './combat';
import { availableNodes } from './map';
import {
  canChooseEventOption,
  chooseEventOption,
  chooseReward,
  confirmLoot,
  enterNode,
  finishCombat,
  openChest,
  resolveBackpackFull,
  restAtCampfire,
  startRun,
  upgradeAtCampfire,
} from './run';
import type { RunState } from './run';
import { applyRunResult, createProfile } from './profile';
import type { Card, Config, Dungeon, DungeonEvent, Enemy, Item, RunData } from './types';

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
      upgrade: {
        effects: [{ kind: 'damage', value: 9 }],
        description: '9 dano',
      },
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
    drops: {
      combat: { chance: 0.5, rarities: ['common', 'uncommon'] },
      elite: { chance: 1.0, rarities: ['uncommon', 'rare'] },
      chest: { chance: 1.0, rarities: ['common', 'uncommon', 'rare'] },
      boss: { itemId: 'coroa_item' },
    },
    chestGold: { min: 30, max: 50 },
    campfireHealPercent: 0.3,
    cardRewardCount: 3,
    unlock: null,
  };

  const events: DungeonEvent[] = [
    {
      id: 'altar_rachado',
      dungeon: 'd1',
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
      dungeon: 'd1',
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

  const items: Item[] = [
    {
      id: 'pocao_item',
      name: 'Poção',
      dungeon: 'd1',
      rarity: 'common',
      baseValue: 25,
      tags: ['consumivel'],
      set: null,
      cardId: null,
      description: 'Poção comum.',
    },
    {
      id: 'adaga_item',
      name: 'Adaga',
      dungeon: 'd1',
      rarity: 'uncommon',
      baseValue: 120,
      tags: ['arma'],
      set: null,
      cardId: 'shop_a',
      description: 'Adaga convertível.',
    },
    {
      id: 'espada_item',
      name: 'Espada',
      dungeon: 'd1',
      rarity: 'rare',
      baseValue: 500,
      tags: ['arma'],
      set: null,
      cardId: 'item_blade',
      description: 'Espada rara.',
    },
    {
      id: 'coroa_item',
      name: 'Coroa',
      dungeon: 'd1',
      rarity: 'legendary',
      baseValue: 900,
      tags: ['joia'],
      set: null,
      cardId: 'item_blade',
      description: 'Coroa lendária.',
    },
  ];

  return {
    config,
    cardsById: buildCardsMap(cards),
    enemiesById: new Map(enemies.map((e) => [e.id, e])),
    itemsById: new Map(items.map((i) => [i.id, i])),
    dungeonsById: new Map([[dungeon.id, dungeon]]),
    events,
  };
}

describe('motor da run', () => {
  it('inicia a run com cópias do baralho e da capacidade da mochila do perfil', () => {
    const data = createRunFixture();
    const profile = createProfile(data);
    profile.deck.push('item_blade');
    profile.backpackSlots = 2;

    const run = startRun(42, 'd1', data, profile);
    expect(run.deck).toEqual(profile.deck);
    expect(run.backpack).toEqual({ capacity: 2, items: [] });

    run.deck.push('starter_def');
    run.backpack.items.push('pocao_item');
    expect(profile.deck).toHaveLength(4);
    expect(profile.backpackSlots).toBe(2);
  });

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

  it('fogueira cura ou melhora uma carta (nunca as duas), combate usa o valor + e melhoria some na derrota / fica na vitória', () => {
    const data = createRunFixture();
    const profile = createProfile(data);
    const base = startRun(15, 'd1', data, profile);
    const campfireRun: RunState = {
      ...base,
      hp: 40,
      phase: 'campfire',
      pending: { kind: 'campfire', healAmount: 18 },
    };

    const upgraded = upgradeAtCampfire(campfireRun, 0, data);
    expect(upgraded.ok).toBe(true);
    if (!upgraded.ok) return;
    expect(upgraded.state.deck[0]).toBe('starter_hit+');
    expect(upgraded.state.hp).toBe(40);
    expect(upgraded.state.phase).toBe('map');
    // Não pode curar depois de melhorar na mesma fogueira.
    expect(restAtCampfire(upgraded.state)).toMatchObject({ ok: false, reason: 'wrong_phase' });

    // Combate usa o valor melhorado (9 de dano em vez de 6).
    const firstNode = availableNodes(upgraded.state.map, null)[0]!;
    const entered = enterNode(upgraded.state, firstNode.id, data);
    expect(entered.ok).toBe(true);
    if (!entered.ok || entered.state.pending?.kind !== 'combat') return;
    const plusCard = entered.state.pending.combat.hand.find((c) => c.cardId === 'starter_hit+');
    expect(plusCard).toBeDefined();
    if (!plusCard) return;
    const played = playCard(entered.state.pending.combat, plusCard.uid, 0, data);
    expect(played.ok).toBe(true);
    if (!played.ok) return;
    expect(played.state.enemies[0]?.hp).toBe(1); // 10 - 9 = 1

    // Na derrota, melhoria feita na run some do perfil.
    const defeatedRun: RunState = { ...upgraded.state, phase: 'defeat', hp: 0, pending: null };
    const afterDefeat = applyRunResult(profile, defeatedRun, [], data);
    expect(afterDefeat.profile.deck).toEqual(profile.deck);

    // Na vitória, melhoria feita na run permanece no perfil.
    const wonRun: RunState = { ...upgraded.state, phase: 'victory', pending: null };
    const afterVictory = applyRunResult(profile, wonRun, [], data);
    expect(afterVictory.profile.deck[0]).toBe('starter_hit+');
  });

  it('cartas melhoradas (+) nunca entram no sorteio da recompensa 1 entre 3', () => {
    const data = createRunFixture();
    const run = startRun(19, 'd1', data);
    const firstNode = availableNodes(run.map, null)[0]!;
    const entered = enterNode(run, firstNode.id, data);
    if (!entered.ok || entered.state.pending?.kind !== 'combat') throw new Error('expected combat');

    const finished = finishCombat(
      entered.state,
      { ...entered.state.pending.combat, outcome: 'victory', goldReward: 10 },
      data,
    );
    expect(finished.ok).toBe(true);
    if (!finished.ok || finished.state.pending?.kind !== 'reward') return;
    for (const id of finished.state.pending.cardIds) {
      expect(data.cardsById.get(id)?.upgraded).not.toBe(true);
    }
  });

  it('baú adiciona ouro no intervalo do JSON e volta para o mapa', () => {
    const data = createRunFixture();
    const base = startRun(2, 'd1', data);
    const chestRun: RunState = {
      ...base,
      gold: 15,
      phase: 'chest',
      pending: { kind: 'chest', gold: 40, itemId: 'pocao_item' },
    };

    const opened = openChest(chestRun);
    expect(opened.ok).toBe(true);
    if (!opened.ok) return;
    expect(opened.state.gold).toBe(55);
    expect(opened.state.backpack.items).toEqual(['pocao_item']);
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

    // Vitória no chefe dropa a coroa e vai para a fase loot (vender ou equipar).
    const bossRun: RunState = {
      ...entered.state,
      backpack: { capacity: 6, items: ['pocao_item'] },
      pending: { ...entered.state.pending, nodeType: 'boss' },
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
    expect(wonBoss.state.phase).toBe('loot');
    expect(wonBoss.state.gold).toBe(70);
    expect(wonBoss.state.backpack.items).toEqual(['pocao_item', 'coroa_item']);

    // Item sem carta não pode ser equipado.
    expect(confirmLoot(wonBoss.state, ['equip', 'equip'], data)).toEqual({
      ok: false,
      state: wonBoss.state,
      reason: 'invalid_choice',
    });

    // Confirmar loot (vender poção, equipar coroa) encerra em victory e atualiza perfil.
    const confirmed = confirmLoot(wonBoss.state, ['sell', 'equip'], data);
    expect(confirmed.ok).toBe(true);
    if (!confirmed.ok) return;
    expect(confirmed.state.phase).toBe('victory');

    const profile = createProfile(data);
    const applied = applyRunResult(profile, confirmed.state, confirmed.state.lootDecisions, data);
    expect(applied.profile.stock).toEqual(['pocao_item']);
    expect(applied.profile.deck).toContain('item_blade');
    expect(applied.profile.gold).toBe(70);
  });

  it('lida com mochila cheia (trocar e largar o novo) e derrota limpa a mochila mantendo perfil', () => {
    const data = createRunFixture();
    const profile = createProfile(data);
    const run = startRun(10, 'd1', data, { ...profile, backpackSlots: 2 });

    const fullChest: RunState = {
      ...run,
      backpack: { capacity: 2, items: ['pocao_item', 'adaga_item'] },
      phase: 'chest',
      pending: { kind: 'chest', gold: 35, itemId: 'espada_item' },
    };

    const opened = openChest(fullChest);
    expect(opened.ok).toBe(true);
    if (!opened.ok) return;
    expect(opened.state.phase).toBe('backpack_full');
    expect(opened.state.gold).toBe(35);

    // Largar o novo mantém os itens atuais e volta ao mapa.
    const dropped = resolveBackpackFull(opened.state, null);
    expect(dropped.ok).toBe(true);
    if (!dropped.ok) return;
    expect(dropped.state.phase).toBe('map');
    expect(dropped.state.backpack.items).toEqual(['pocao_item', 'adaga_item']);

    // Trocar pelo índice 0 substitui pocao_item por espada_item.
    const swapped = resolveBackpackFull(opened.state, 0);
    expect(swapped.ok).toBe(true);
    if (!swapped.ok) return;
    expect(swapped.state.phase).toBe('map');
    expect(swapped.state.backpack.items).toEqual(['espada_item', 'adaga_item']);

    // Derrota limpa a mochila e mantém baralho do perfil (com ouro somado).
    const firstNode = availableNodes(run.map, null)[0]!;
    const entered = enterNode(
      { ...run, backpack: { capacity: 2, items: ['espada_item'] } },
      firstNode.id,
      data,
    );
    if (!entered.ok || entered.state.pending?.kind !== 'combat') throw new Error('expected combat');
    const lost = finishCombat(
      entered.state,
      {
        ...entered.state.pending.combat,
        player: { ...entered.state.pending.combat.player, hp: 0 },
        outcome: 'defeat',
        goldReward: 12,
      },
      data,
    );
    expect(lost.ok).toBe(true);
    if (!lost.ok) return;
    expect(lost.state.phase).toBe('defeat');
    expect(lost.state.backpack.items).toEqual([]);
    const applied = applyRunResult(profile, lost.state, [], data);
    expect(applied.profile.deck).toEqual(profile.deck);
    expect(applied.profile.stock).toEqual([]);
    expect(applied.profile.gold).toBe(12);
  });

  it('dropa itens de elite com raridade uncommon/rare de forma determinística por seed', () => {
    const data = createRunFixture();
    const run = startRun(77, 'd1', data);
    const firstNode = availableNodes(run.map, null)[0]!;
    const entered = enterNode(run, firstNode.id, data);
    if (!entered.ok || entered.state.pending?.kind !== 'combat') throw new Error('expected combat');

    const eliteRun: RunState = {
      ...entered.state,
      pending: { ...entered.state.pending, nodeType: 'elite' },
    };

    const finA = finishCombat(
      eliteRun,
      { ...entered.state.pending.combat, outcome: 'victory', goldReward: 30 },
      data,
    );
    const finB = finishCombat(
      eliteRun,
      { ...entered.state.pending.combat, outcome: 'victory', goldReward: 30 },
      data,
    );
    expect(finA).toEqual(finB);
    if (!finA.ok || finA.state.pending?.kind !== 'reward') return;

    const dropId = finA.state.pending.pendingDropItemId;
    expect(dropId).not.toBeNull();
    const droppedItem = data.itemsById.get(dropId!);
    expect(['uncommon', 'rare']).toContain(droppedItem?.rarity);

    const afterReward = chooseReward(finA.state, null);
    expect(afterReward.ok).toBe(true);
    if (!afterReward.ok) return;
    expect(afterReward.state.backpack.items).toEqual([dropId]);
  });

  it('sorteia o item de combate e de baú pelo pool configurado da dungeon', () => {
    const data = createRunFixture();
    const dungeon = data.dungeonsById.get('d1')!;
    const combatData: RunData = {
      ...data,
      dungeonsById: new Map([
        [
          dungeon.id,
          {
            ...dungeon,
            drops: {
              ...dungeon.drops,
              combat: { chance: 1, rarities: ['common'] },
            },
          },
        ],
      ]),
    };

    const combatRun = startRun(123, 'd1', combatData);
    const combatNode = availableNodes(combatRun.map, null)[0]!;
    const enteredCombat = enterNode(combatRun, combatNode.id, combatData);
    if (!enteredCombat.ok || enteredCombat.state.pending?.kind !== 'combat') {
      throw new Error('expected combat');
    }
    const reward = finishCombat(
      enteredCombat.state,
      { ...enteredCombat.state.pending.combat, outcome: 'victory', goldReward: 0 },
      combatData,
    );
    expect(reward.ok).toBe(true);
    if (!reward.ok || reward.state.pending?.kind !== 'reward') return;
    expect(reward.state.pending.pendingDropItemId).toBe('pocao_item');

    const chestDungeon: Dungeon = {
      ...dungeon,
      floors: { min: 3, max: 3 },
      nodesPerFloor: { min: 1, max: 1 },
      nodeWeights: { combat: 0, elite: 0, chest: 1, event: 0, campfire: 0 },
      drops: {
        ...dungeon.drops,
        chest: { chance: 1, rarities: ['common'] },
      },
    };
    const chestData: RunData = {
      ...data,
      dungeonsById: new Map([[chestDungeon.id, chestDungeon]]),
    };
    const chestRun = startRun(456, 'd1', chestData);
    const firstNode = availableNodes(chestRun.map, null)[0]!;
    const firstEntered = enterNode(chestRun, firstNode.id, chestData);
    if (!firstEntered.ok || firstEntered.state.pending?.kind !== 'combat') {
      throw new Error('expected first combat');
    }
    const afterCombat = finishCombat(
      firstEntered.state,
      { ...firstEntered.state.pending.combat, outcome: 'victory', goldReward: 0 },
      chestData,
    );
    if (!afterCombat.ok) throw new Error('expected combat reward');
    const afterReward = chooseReward(afterCombat.state, null);
    if (!afterReward.ok) throw new Error('expected map after reward');
    const chestNode = availableNodes(afterReward.state.map, afterReward.state.currentNodeId).find(
      (node) => node.type === 'chest',
    );
    if (!chestNode) throw new Error('expected chest');

    const enteredChest = enterNode(afterReward.state, chestNode.id, chestData);
    expect(enteredChest.ok).toBe(true);
    if (!enteredChest.ok || enteredChest.state.pending?.kind !== 'chest') return;
    expect(enteredChest.state.pending.itemId).toBe('pocao_item');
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
