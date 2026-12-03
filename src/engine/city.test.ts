import { describe, expect, it } from 'vitest';
import { buildCardsMap } from './cards';
import {
  buyBlacksmithCard,
  buyCityUpgrade,
  buyMageCard,
  closeCityMenu,
  createCityState,
  getDungeonLockReason,
  isDungeonUnlocked,
  openCityMenu,
  recordRunSummary,
  removeMageCard,
  startDungeonRun,
  upgradeBlacksmithCard,
  validateCityData,
} from './city';
import { applyRunResult, applyShopResult, createProfile } from './profile';
import { confirmLoot, enterNode, finishCombat } from './run';
import { finishShop, startShop } from './shop';
import type { Card, CityData, Config, Dungeon, ShopConfig, ShopData } from './types';

const CONFIG: Config = {
  player: { maxHp: 40, energyPerTurn: 3, handSize: 5, maxHandSize: 10 },
  startingDeck: ['golpe', 'defesa'],
  backpack: { startSlots: 4 },
  rarities: ['common', 'uncommon', 'rare', 'legendary'],
  status: {
    weak: { damageMultiplier: 0.75, decayPerTurn: 1 },
    poison: { decayPerTurn: 1 },
    burn: { decayPerTurn: 1 },
  },
};

function makeData(): CityData & ShopData {
  const dungeon: Dungeon = {
    id: 'd1',
    name: 'Cripta',
    floors: { min: 1, max: 1 },
    nodesPerFloor: { min: 1, max: 1 },
    nodeWeights: { combat: 1, elite: 0, chest: 0, event: 0, campfire: 0 },
    encounters: { combat: [['e1']], elite: [['e1']], boss: ['e1'] },
    drops: {
      combat: { chance: 0, rarities: ['common'] },
      elite: { chance: 0, rarities: ['common'] },
      chest: { chance: 0, rarities: ['common'] },
      boss: { itemId: 'item' },
    },
    chestGold: { min: 1, max: 1 },
    campfireHealPercent: 0.25,
    cardRewardCount: 1,
    unlock: null,
  };
  const lockedDungeon: Dungeon = {
    ...dungeon,
    id: 'd2',
    name: 'Floresta Viva',
    unlock: { kind: 'bossDefeated', dungeonId: 'd1' },
  };
  const baseCards: Card[] = [
    {
      id: 'golpe',
      name: 'Golpe',
      type: 'attack',
      cost: 1,
      rarity: 'common',
      target: 'enemy',
      effects: [{ kind: 'damage', value: 6 }],
      source: 'starter',
      description: 'Dano.',
      upgrade: { effects: [{ kind: 'damage', value: 9 }], description: 'Dano+.' },
    },
    {
      id: 'defesa',
      name: 'Defesa',
      type: 'defense',
      cost: 1,
      rarity: 'common',
      target: 'self',
      effects: [{ kind: 'block', value: 5 }],
      source: 'starter',
      description: 'Bloqueio.',
    },
    {
      id: 'martelo',
      name: 'Martelo',
      type: 'attack',
      cost: 1,
      rarity: 'uncommon',
      target: 'enemy',
      effects: [{ kind: 'damage', value: 8 }],
      source: 'shop',
      description: 'Dano.',
      upgrade: { effects: [{ kind: 'damage', value: 12 }], description: 'Dano+.' },
    },
    {
      id: 'foco',
      name: 'Foco',
      type: 'skill',
      cost: 0,
      rarity: 'uncommon',
      target: 'self',
      effects: [{ kind: 'draw', value: 1 }],
      source: 'shop',
      description: 'Compra.',
    },
  ];
  const shop: ShopConfig = {
    showcaseSize: 3,
    priceRange: { minMultiplier: 0.5, maxMultiplier: 2, step: 5 },
    ceilingVariation: { min: 1, max: 1 },
    reactionThresholds: { instantBuyMax: 0.7, satisfiedMax: 1, hagglingMax: 1.2 },
    reactionText: { too_expensive: 'Caro', haggling: 'Pechincha', satisfied: 'Fechado', instant_buy: 'Achado', rejected: 'Não' },
    rejectionText: 'Não',
    counterRefusalText: 'Foi embora',
    customerCount: { min: 1, max: 1 },
    customerSelection: { mode: 'uniform' },
    rarityOrder: ['common', 'uncommon', 'rare', 'legendary'],
    neutralMultiplier: 1,
    defaultEventModifier: 1,
    events: [],
  };
  return {
    config: CONFIG,
    cardsById: buildCardsMap(baseCards),
    enemiesById: new Map([
      ['e1', { id: 'e1', name: 'Inimigo', hp: 5, dungeon: 'd1', tier: 'normal', pattern: 'cycle', intents: [{ kind: 'attack', value: 1 }], gold: { min: 5, max: 5 } }],
    ]),
    itemsById: new Map([
      ['item', { id: 'item', name: 'Item', dungeon: 'd1', rarity: 'common', baseValue: 10, tags: [], set: null, cardId: null, description: 'Item.' }],
    ]),
    dungeonsById: new Map<string, Dungeon>([['d1', dungeon], ['d2', lockedDungeon]]),
    events: [],
    city: {
      blacksmith: {
        offers: [{ cardId: 'martelo', price: 20 }],
        upgradeCostByRarity: { common: 15, uncommon: 25, rare: 40, legendary: 60 },
      },
      mageTower: { offers: [{ cardId: 'foco', price: 15 }], removeCardCost: 10, minDeckSize: 1 },
      upgrades: [
        { id: 'backpack', name: 'Mochila', target: 'backpackSlots', levels: [{ level: 1, value: 6, cost: 25 }] },
        { id: 'showcase', name: 'Vitrine', target: 'showcaseSlots', levels: [{ level: 1, value: 4, cost: 25 }] },
      ],
    },
    customers: [{ id: 'c1', name: 'Cliente', priceMultiplier: 1, accepts: {}, haggles: false }],
    shop,
  };
}

describe('cidade e melhorias', () => {
  it('cria estado na avenida e navega pelos menus sem mutar o anterior', () => {
    const city = createCityState();
    const gate = openCityMenu(city, 'gate');
    expect(city).toEqual({
      screen: 'city',
      openMenu: null,
      lastRunSummary: null,
      lastShopResult: null,
      newlyUnlockedDungeons: [],
    });
    expect(gate.screen).toBe('gate');
    expect(gate.openMenu).toBe('gate');
    expect(closeCityMenu(gate).screen).toBe('city');
  });

  it('compra cartas no ferreiro e na torre somente com menu, oferta e ouro válidos', () => {
    const data = makeData();
    const profile = { ...createProfile(data), gold: 20 };
    const city = openCityMenu(createCityState(), 'blacksmith');
    const bought = buyBlacksmithCard(profile, city, 'martelo', data);
    expect(bought.ok).toBe(true);
    if (!bought.ok) return;
    expect(bought.state.profile.gold).toBe(0);
    expect(bought.state.profile.deck).toContain('martelo');
    expect(buyBlacksmithCard(profile, city, 'foco', data)).toMatchObject({ ok: false, reason: 'card_not_available' });
    expect(buyMageCard(profile, city, 'foco', data)).toMatchObject({ ok: false, reason: 'wrong_phase' });
  });

  it('melhora carta no ferreiro cobrando ouro por raridade e valida erros', () => {
    const data = makeData();
    const profile = { ...createProfile(data), gold: 15 };
    const city = openCityMenu(createCityState(), 'blacksmith');

    const upgraded = upgradeBlacksmithCard(profile, city, 0, data);
    expect(upgraded.ok).toBe(true);
    if (!upgraded.ok) return;
    expect(upgraded.state.profile.gold).toBe(0);
    expect(upgraded.state.profile.deck).toEqual(['golpe+', 'defesa']);

    expect(upgradeBlacksmithCard(upgraded.state.profile, city, 0, data)).toMatchObject({
      ok: false,
      reason: 'already_upgraded',
    });
    expect(upgradeBlacksmithCard(profile, city, 1, data)).toMatchObject({
      ok: false,
      reason: 'not_upgradable',
    });
    expect(upgradeBlacksmithCard({ ...profile, gold: 5 }, city, 0, data)).toMatchObject({
      ok: false,
      reason: 'not_enough_gold',
    });
    expect(upgradeBlacksmithCard(profile, city, 9, data)).toMatchObject({
      ok: false,
      reason: 'invalid_index',
    });
  });

  it('remove uma carta pelo custo configurado e respeita o tamanho mínimo', () => {
    const data = makeData();
    const profile = { ...createProfile(data), gold: 10 };
    const city = openCityMenu(createCityState(), 'mage_tower');
    const removed = removeMageCard(profile, city, 'golpe', data);
    expect(removed.ok).toBe(true);
    if (!removed.ok) return;
    expect(removed.state.profile.deck).toEqual(['defesa']);
    expect(removed.state.profile.gold).toBe(0);
    expect(removeMageCard(removed.state.profile, city, 'defesa', data)).toMatchObject({ ok: false, reason: 'minimum_deck_size' });
  });

  it('aplica mochila e vitrine por níveis JSON, bloqueia limite e preserva cópias', () => {
    const data = makeData();
    const profile = { ...createProfile(data), gold: 50 };
    const city = openCityMenu(createCityState(), 'upgrades');
    const backpack = buyCityUpgrade(profile, city, 'backpack', data);
    expect(backpack.ok).toBe(true);
    if (!backpack.ok) return;
    expect(backpack.state.profile.backpackSlots).toBe(6);
    expect(profile.backpackSlots).toBe(4);
    const showcase = buyCityUpgrade(backpack.state.profile, city, 'showcase', data);
    expect(showcase.ok).toBe(true);
    if (!showcase.ok) return;
    expect(showcase.state.profile.showcaseSlots).toBe(4);
    expect(buyCityUpgrade(showcase.state.profile, city, 'showcase', data)).toMatchObject({ ok: false, reason: 'upgrade_maxed' });
  });

  it('recusa dungeon bloqueada no portão com motivo e libera após vencer o chefe', () => {
    const data = makeData();
    let profile = createProfile(data);
    let city = openCityMenu(createCityState(), 'gate');
    const locked = data.dungeonsById.get('d2')!;

    expect(isDungeonUnlocked(profile, locked)).toBe(false);
    expect(getDungeonLockReason(profile, locked, data)).toBe('Derrote o chefe da Cripta');
    expect(startDungeonRun(profile, city, 'd2', 123, data)).toMatchObject({ ok: false, reason: 'dungeon_locked' });

    // Fluxo completo: Cidade → Cripta → chefe → loot → loja → cidade com aviso → Portão → Floresta Viva.
    const runStart = startDungeonRun(profile, city, 'd1', 10, data);
    expect(runStart.ok).toBe(true);
    if (!runStart.ok) return;
    city = runStart.city;

    // Entra no nó 0 e simula chefe derrotado.
    const entered = enterNode(runStart.run, 'f0_c0', data);
    expect(entered.ok).toBe(true);
    if (!entered.ok || entered.state.pending?.kind !== 'combat') return;

    const bossRun = {
      ...entered.state,
      pending: { ...entered.state.pending, nodeType: 'boss' as const },
    };
    const won = finishCombat(
      bossRun,
      { ...entered.state.pending.combat, outcome: 'victory', goldReward: 20 },
      data,
    );
    expect(won.ok).toBe(true);
    if (!won.ok) return;

    const looted = confirmLoot(won.state, ['sell'], data);
    expect(looted.ok).toBe(true);
    if (!looted.ok) return;

    const applied = applyRunResult(profile, looted.state, looted.state.lootDecisions, data);
    profile = applied.profile;
    expect(applied.summary.unlockedDungeonIds).toEqual(['d2']);

    const shop = startShop(99, profile, data);
    const shopResult = finishShop(shop);
    profile = applyShopResult(profile, shopResult);
    city = recordRunSummary(city, applied.summary, shopResult);

    expect(city.lastRunSummary?.unlockedDungeonIds).toEqual(['d2']);
    expect(city.newlyUnlockedDungeons).toEqual(['d2']);

    // Abre o portão: d2 está liberada e marcada como nova até sair do portão / iniciar run.
    const gate = openCityMenu(city, 'gate');
    expect(gate.newlyUnlockedDungeons).toEqual(['d2']);
    expect(isDungeonUnlocked(profile, locked)).toBe(true);

    const forestStart = startDungeonRun(profile, gate, 'd2', 55, data);
    expect(forestStart.ok).toBe(true);
    if (!forestStart.ok) return;
    expect(forestStart.run.dungeonId).toBe('d2');
    expect(forestStart.city.newlyUnlockedDungeons).toEqual([]);
  });

  it('valida referências de ofertas, cartas +, custos de melhoria e unlock.dungeonId', () => {
    const data = makeData();
    expect(() => validateCityData(data)).not.toThrow();
    expect(() =>
      validateCityData({
        ...data,
        city: {
          ...data.city,
          blacksmith: {
            ...data.city.blacksmith,
            offers: [{ cardId: 'inexistente', price: 1 }],
          },
        },
      }),
    ).toThrow(/carta inexistente/);
    expect(() =>
      validateCityData({
        ...data,
        city: {
          ...data.city,
          blacksmith: {
            ...data.city.blacksmith,
            offers: [{ cardId: 'golpe+', price: 1 }],
          },
        },
      }),
    ).toThrow(/carta melhorada/);
    const brokenDungeon: Dungeon = {
      ...data.dungeonsById.get('d2')!,
      unlock: { kind: 'bossDefeated', dungeonId: 'nao_existe' },
    };
    expect(() =>
      validateCityData({
        ...data,
        dungeonsById: new Map([
          ['d1', data.dungeonsById.get('d1')!],
          ['d2', brokenDungeon],
        ]),
      }),
    ).toThrow(/dungeon inexistente/);
  });
});
