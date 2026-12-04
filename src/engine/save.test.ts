import { describe, expect, it } from 'vitest';
import { buildCardsMap } from './cards';
import { createCityState, isDungeonUnlocked, openCityMenu, recordRunSummary } from './city';
import { playCard } from './combat';
import { createProfile } from './profile';
import { enterNode, startRun, updateRunCombat } from './run';
import { serializeSave, restoreSave } from './save';
import { startShop } from './shop';
import type { Card, CityData, Config, Dungeon, ShopConfig, ShopData } from './types';

const SAVE_CONFIG = { key: 'fixture-save', version: 2 };

function makeData(): CityData & ShopData {
  const config: Config = {
    player: { maxHp: 30, energyPerTurn: 3, handSize: 1, maxHandSize: 5 },
    startingDeck: ['golpe'],
    backpack: { startSlots: 2 },
    rarities: ['common', 'uncommon', 'rare', 'legendary'],
    status: {
      weak: { damageMultiplier: 0.75, decayPerTurn: 1 },
      poison: { decayPerTurn: 1 },
      burn: { decayPerTurn: 1 },
    },
  };
  const d1: Dungeon = {
    id: 'd1', name: 'Cripta', floors: { min: 1, max: 1 }, nodesPerFloor: { min: 1, max: 1 },
    nodeWeights: { combat: 1, elite: 0, chest: 0, event: 0, campfire: 0 },
    encounters: { combat: [['e1']], elite: [['e1']], boss: ['e1'] },
    drops: { combat: { chance: 0, rarities: ['common'] }, elite: { chance: 0, rarities: ['common'] }, chest: { chance: 0, rarities: ['common'] }, boss: { itemId: 'item' } },
    chestGold: { min: 1, max: 1 }, campfireHealPercent: 0.25, cardRewardCount: 1, unlock: null,
  };
  const d2: Dungeon = {
    ...d1,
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
  ];
  const shop: ShopConfig = {
    showcaseSize: 2,
    priceRange: { minMultiplier: 0.5, maxMultiplier: 2, step: 5 },
    ceilingVariation: { min: 1, max: 1 },
    reactionThresholds: { instantBuyMax: 0.7, satisfiedMax: 1, hagglingMax: 1.2 },
    reactionText: { too_expensive: 'Caro', haggling: 'Pechincha', satisfied: 'Fechado', instant_buy: 'Achado', rejected: 'Não' },
    rejectionText: 'Não', counterRefusalText: 'Foi embora', customerCount: { min: 1, max: 1 },
    customerSelection: { mode: 'uniform' }, rarityOrder: ['common', 'uncommon', 'rare', 'legendary'],
    neutralMultiplier: 1, defaultEventModifier: 1, events: [],
  };
  const customer = { id: 'cliente', name: 'Cliente', priceMultiplier: 1, accepts: {}, haggles: false } as const;
  return {
    config,
    cardsById: buildCardsMap(baseCards),
    enemiesById: new Map([['e1', { id: 'e1', name: 'Inimigo', hp: 10, dungeon: 'd1', tier: 'normal', pattern: 'cycle', intents: [{ kind: 'attack', value: 1 }], gold: { min: 1, max: 1 } }]]),
    itemsById: new Map([['item', { id: 'item', name: 'Item', dungeon: 'd1', rarity: 'common', baseValue: 10, tags: [], set: null, cardId: null, description: 'Item.' }]]),
    dungeonsById: new Map<string, Dungeon>([['d1', d1], ['d2', d2]]),
    events: [],
    city: {
      blacksmith: {
        offers: [],
        upgradeCostByRarity: { common: 50, uncommon: 80, rare: 120, legendary: 180 },
      },
      mageTower: { offers: [], removeCardCost: 1, minDeckSize: 1 },
      upgrades: [],
    },
    customers: [customer],
    shop,
    staff: {
      staff: [
        {
          id: 'balconista',
          name: 'Balconista',
          description: 'Vende itens comuns.',
          levels: [
            { level: 1, cost: 120, maxItemsPerRun: 2, allowedRarities: ['common'], priceMultiplier: 0.75 },
            { level: 2, cost: 220, maxItemsPerRun: 4, allowedRarities: ['common'], priceMultiplier: 0.85 },
          ],
        },
        {
          id: 'aprendiz',
          name: 'Aprendiz',
          description: 'Gera ouro passivo.',
          levels: [
            { level: 1, cost: 100, passiveGoldPerRun: 20, autoStockShowcase: true },
          ],
        },
      ],
    },
  };
}

function makeSnapshot() {
  const data = makeData();
  const profile = {
    ...createProfile(data),
    deck: ['golpe+', 'golpe'],
    gold: 9,
    stock: ['item'],
    defeatedBosses: ['d1'],
    runsCompleted: 2,
    runsLost: 1,
  };
  const cityWithNotice = recordRunSummary(createCityState(), {
    outcome: 'victory',
    goldEarned: 15,
    equippedCardIds: [],
    soldItemIds: ['item'],
    unlockedDungeonIds: ['d2'],
  });
  const city = openCityMenu(cityWithNotice, 'gate');
  const run = startRun(77, 'd1', data, profile);
  const shop = startShop(12, profile, data);
  return { data, snapshot: { profile, city, shop, run } };
}

describe('save versionado', () => {
  function reasonOf(result: ReturnType<typeof restoreSave>): string | undefined {
    return result.ok ? undefined : result.reason;
  }

  it('faz round-trip v2 com defeatedBosses, contadores, newlyUnlockedDungeons e cartas +', () => {
    const { data, snapshot } = makeSnapshot();
    const raw = serializeSave(snapshot, data, SAVE_CONFIG);
    const restored = restoreSave(raw, data, SAVE_CONFIG);
    expect(restored.ok).toBe(true);
    if (!restored.ok) return;
    expect(restored.snapshot).toEqual(snapshot);
    expect(restored.envelope.version).toBe(2);
    expect(restored.snapshot.profile.defeatedBosses).toEqual(['d1']);
    expect(restored.snapshot.profile.runsCompleted).toBe(2);
    expect(restored.snapshot.profile.runsLost).toBe(1);
    expect(restored.snapshot.city.newlyUnlockedDungeons).toEqual(['d2']);
  });

  it('exige versão inteira conhecida e rejeita JSON inválido', () => {
    const { data, snapshot } = makeSnapshot();
    const raw = serializeSave(snapshot, data, SAVE_CONFIG);
    expect(reasonOf(restoreSave(raw.replace('{"version":2,', '{'), data, SAVE_CONFIG))).toBe('missing_version');
    expect(reasonOf(restoreSave(raw.replace('"version":2', '"version":9'), data, SAVE_CONFIG))).toBe('unknown_version');
    expect(reasonOf(restoreSave('{quebrado', data, SAVE_CONFIG))).toBe('invalid_json');
  });

  it('migra save v1 -> v2 preservando unlockedDungeons e inicializando defeatedBosses e contadores', () => {
    const { data } = makeSnapshot();
    const legacyV1 = JSON.stringify({
      version: 1,
      profile: {
        deck: ['golpe'],
        gold: 40,
        stock: ['item'],
        backpackSlots: 2,
        unlockedDungeons: ['d2'],
      },
      city: {
        screen: 'city',
        openMenu: null,
        lastRunSummary: {
          outcome: 'victory',
          goldEarned: 10,
          equippedCardIds: [],
          soldItemIds: [],
        },
        lastShopResult: null,
      },
      run: null,
      shop: null,
    });

    const restored = restoreSave(legacyV1, data, SAVE_CONFIG);
    expect(restored.ok).toBe(true);
    if (!restored.ok) return;
    expect(restored.migrated).toBe(true);
    expect(restored.envelope.version).toBe(2);
    expect(restored.snapshot.profile.unlockedDungeons).toEqual(['d2']);
    expect(restored.snapshot.profile.defeatedBosses).toEqual([]);
    expect(restored.snapshot.profile.runsCompleted).toBe(0);
    expect(restored.snapshot.profile.runsLost).toBe(0);
    expect(restored.snapshot.city.newlyUnlockedDungeons).toEqual([]);
    expect(restored.snapshot.city.lastRunSummary?.unlockedDungeonIds).toEqual([]);
    expect(isDungeonUnlocked(restored.snapshot.profile, data.dungeonsById.get('d2')!)).toBe(true);
  });

  it('rejeita referências inexistentes e rejeita carta + cuja base não existe', () => {
    const { data, snapshot } = makeSnapshot();
    const raw = serializeSave(snapshot, data, SAVE_CONFIG);
    expect(reasonOf(restoreSave(raw.replace('"stock":["item"]', '"stock":["fantasma"]'), data, SAVE_CONFIG))).toBe('invalid_reference');
    expect(reasonOf(restoreSave(raw.replace('"golpe+"', '"fantasma+"'), data, SAVE_CONFIG))).toBe('invalid_reference');
  });

  it('salva combate em andamento com carta + na mão e no descarte e continua igual após restaurar', () => {
    const { data, snapshot } = makeSnapshot();
    const entered = enterNode(snapshot.run, 'f0_c0', data);
    expect(entered.ok).toBe(true);
    if (!entered.ok || entered.state.pending?.kind !== 'combat') return;

    // Coloca golpe+ na mão e outra cópia no descarte para testar ambas as pilhas.
    const combatWithPlus = {
      ...entered.state.pending.combat,
      hand: [{ uid: 'card_plus_hand', cardId: 'golpe+' }],
      discardPile: [{ uid: 'card_plus_discard', cardId: 'golpe+' }],
    };
    const inCombat = updateRunCombat(entered.state, combatWithPlus);
    const raw = serializeSave({ ...snapshot, run: inCombat, shop: null }, data, SAVE_CONFIG);
    const restored = restoreSave(raw, data, SAVE_CONFIG);
    expect(restored.ok).toBe(true);
    if (!restored.ok || !restored.snapshot.run || restored.snapshot.run.pending?.kind !== 'combat') return;

    const card = restored.snapshot.run.pending.combat.hand[0];
    expect(card?.cardId).toBe('golpe+');
    if (!card) return;
    const withoutInterruption = playCard(combatWithPlus, card.uid, 0, data);
    const afterRestore = playCard(restored.snapshot.run.pending.combat, card.uid, 0, data);
    expect(afterRestore).toEqual(withoutInterruption);
    if (afterRestore.ok) {
      // golpe+ causa 9 de dano (10 -> 1 HP).
      expect(afterRestore.state.enemies[0]?.hp).toBe(1);
    }
  });

  it('mantém compatibilidade com save v2 sem staffLevels, faz round-trip com staffLevels e rejeita IDs ou níveis inválidos', () => {
    const { data, snapshot } = makeSnapshot();

    // Save v2 sem staffLevels continua carregando normalmente.
    expect(snapshot.profile.staffLevels).toBeUndefined();
    const rawWithoutStaff = serializeSave(snapshot, data, SAVE_CONFIG);
    const restoredWithoutStaff = restoreSave(rawWithoutStaff, data, SAVE_CONFIG);
    expect(restoredWithoutStaff.ok).toBe(true);

    // Save v2 com staffLevels e staffReport faz round-trip completo.
    const withStaffSnapshot = {
      ...snapshot,
      profile: {
        ...snapshot.profile,
        staffLevels: { balconista: 2, aprendiz: 1 },
      },
      city: recordRunSummary(createCityState(), {
        outcome: 'victory',
        goldEarned: 15,
        equippedCardIds: [],
        soldItemIds: ['item'],
        unlockedDungeonIds: ['d2'],
        staffReport: {
          soldItemIds: ['item'],
          goldFromSales: 7,
          passiveGold: 20,
          totalGold: 27,
        },
      }),
    };
    const rawWithStaff = serializeSave(withStaffSnapshot, data, SAVE_CONFIG);
    const restoredWithStaff = restoreSave(rawWithStaff, data, SAVE_CONFIG);
    expect(restoredWithStaff.ok).toBe(true);
    if (restoredWithStaff.ok) {
      expect(restoredWithStaff.snapshot.profile.staffLevels).toEqual({
        balconista: 2,
        aprendiz: 1,
      });
      expect(restoredWithStaff.snapshot.city.lastRunSummary?.staffReport).toEqual({
        soldItemIds: ['item'],
        goldFromSales: 7,
        passiveGold: 20,
        totalGold: 27,
      });
    }

    // Rejeita ID de funcionário desconhecido.
    expect(
      reasonOf(
        restoreSave(
          rawWithStaff.replace('"balconista":2', '"fantasma":1'),
          data,
          SAVE_CONFIG,
        ),
      ),
    ).toBe('invalid_reference');

    // Rejeita nível acima do máximo ou não positivo.
    expect(
      reasonOf(
        restoreSave(
          rawWithStaff.replace('"aprendiz":1', '"aprendiz":5'),
          data,
          SAVE_CONFIG,
        ),
      ),
    ).toBe('invalid_reference');
    expect(
      reasonOf(
        restoreSave(
          rawWithStaff.replace('"aprendiz":1', '"aprendiz":0'),
          data,
          SAVE_CONFIG,
        ),
      ),
    ).toBe('invalid_reference');
  });
});
