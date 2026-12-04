import { describe, expect, it } from 'vitest';
import { createCityState, openCityMenu } from './city';
import { generateDungeonMap } from './map';
import { applyRunResult, createProfile } from './profile';
import type { ProfileState } from './profile';
import type { RunState } from './run';
import { startShop } from './shop';
import {
  applyStaffBetweenRuns,
  autoFillShowcase,
  getNextStaffLevel,
  getStaffLevel,
  hireOrUpgradeStaff,
} from './staff';
import type {
  Config,
  Customer,
  Dungeon,
  Item,
  ShopConfig,
  ShopData,
  StaffConfig,
} from './types';

const TEST_CONFIG: Config = {
  player: { maxHp: 60, energyPerTurn: 3, handSize: 5, maxHandSize: 10 },
  startingDeck: ['golpe', 'defesa'],
  backpack: { startSlots: 6 },
  rarities: ['common', 'uncommon', 'rare', 'legendary'],
  status: {
    weak: { damageMultiplier: 0.75, decayPerTurn: 1 },
    poison: { decayPerTurn: 1 },
    burn: { decayPerTurn: 1 },
  },
};

const TEST_STAFF: StaffConfig = {
  staff: [
    {
      id: 'balconista',
      name: 'Balconista',
      description: 'Vende itens comuns e incomuns entre runs.',
      levels: [
        {
          level: 1,
          cost: 120,
          maxItemsPerRun: 2,
          allowedRarities: ['common', 'uncommon'],
          priceMultiplier: 0.75,
        },
        {
          level: 2,
          cost: 220,
          maxItemsPerRun: 4,
          allowedRarities: ['common', 'uncommon'],
          priceMultiplier: 0.85,
        },
      ],
    },
    {
      id: 'aprendiz',
      name: 'Aprendiz',
      description: 'Coleta ouro passivo e pré-abastece a vitrine.',
      levels: [
        {
          level: 1,
          cost: 100,
          passiveGoldPerRun: 20,
          autoStockShowcase: true,
        },
        {
          level: 2,
          cost: 200,
          passiveGoldPerRun: 40,
          autoStockShowcase: true,
        },
      ],
    },
  ],
};

const ITEMS_BY_ID: ReadonlyMap<string, Item> = new Map([
  [
    'osso',
    {
      id: 'osso',
      name: 'Osso Antigo',
      dungeon: 'd1',
      rarity: 'common',
      baseValue: 25,
      tags: ['osso'],
      set: null,
      cardId: null,
      description: 'Comum.',
    },
  ],
  [
    'adaga',
    {
      id: 'adaga',
      name: 'Adaga de Prata',
      dungeon: 'd1',
      rarity: 'uncommon',
      baseValue: 55,
      tags: ['arma'],
      set: null,
      cardId: null,
      description: 'Incomum.',
    },
  ],
  [
    'calice',
    {
      id: 'calice',
      name: 'Cálice Raro',
      dungeon: 'd1',
      rarity: 'rare',
      baseValue: 120,
      tags: ['joia'],
      set: null,
      cardId: null,
      description: 'Raro.',
    },
  ],
  [
    'coroa',
    {
      id: 'coroa',
      name: 'Coroa Lendária',
      dungeon: 'd1',
      rarity: 'legendary',
      baseValue: 400,
      tags: ['joia'],
      set: null,
      cardId: null,
      description: 'Lendário.',
    },
  ],
  [
    'anel',
    {
      id: 'anel',
      name: 'Anel Simples',
      dungeon: 'd1',
      rarity: 'common',
      baseValue: 25,
      tags: ['joia'],
      set: null,
      cardId: null,
      description: 'Comum de mesmo valor para testar desempate.',
    },
  ],
]);

const SHOP_CONFIG: ShopConfig = {
  showcaseSize: 3,
  priceRange: { minMultiplier: 0.5, maxMultiplier: 2, step: 5 },
  ceilingVariation: { min: 1, max: 1 },
  reactionThresholds: { instantBuyMax: 0.7, satisfiedMax: 1, hagglingMax: 1.2 },
  reactionText: {
    too_expensive: 'Caro',
    haggling: 'Pechincha',
    satisfied: 'Fechado',
    instant_buy: 'Achado',
    rejected: 'Não',
  },
  rejectionText: 'Não',
  counterRefusalText: 'Foi embora',
  customerCount: { min: 1, max: 1 },
  customerSelection: { mode: 'uniform' },
  rarityOrder: ['common', 'uncommon', 'rare', 'legendary'],
  neutralMultiplier: 1,
  defaultEventModifier: 1,
  events: [],
};

const CUSTOMER: Customer = {
  id: 'cliente',
  name: 'Cliente',
  priceMultiplier: 1,
  accepts: {},
  haggles: false,
};

const SHOP_DATA: ShopData & { staff: StaffConfig } = {
  itemsById: ITEMS_BY_ID,
  customers: [CUSTOMER],
  shop: SHOP_CONFIG,
  staff: TEST_STAFF,
};

const TEST_DUNGEON: Dungeon = {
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
    boss: { itemId: 'coroa' },
  },
  chestGold: { min: 10, max: 10 },
  campfireHealPercent: 0.25,
  cardRewardCount: 1,
  unlock: null,
};

function makeRun(phase: 'victory' | 'defeat', seed = 10): RunState {
  return {
    seed,
    dungeonId: 'd1',
    rngState: 200 + seed,
    map: generateDungeonMap(seed, TEST_DUNGEON),
    currentNodeId: 'f0_c0',
    completedNodeIds: ['f0_c0'],
    hp: phase === 'victory' ? 50 : 0,
    maxHp: 60,
    deck: ['golpe', 'defesa'],
    gold: 30,
    backpack: {
      capacity: 6,
      items: phase === 'victory' ? ['calice'] : [],
    },
    lootDecisions: phase === 'victory' ? ['sell'] : [],
    phase,
    pending: null,
  };
}

describe('funcionários (staff)', () => {
  it('contrata e evolui funcionário até o nível máximo e rejeita motivos inválidos', () => {
    const baseProfile: ProfileState = {
      ...createProfile({ config: TEST_CONFIG }),
      gold: 400,
    };
    const closedCity = createCityState();

    // Menu errado
    const wrongPhase = hireOrUpgradeStaff(baseProfile, closedCity, 'balconista', {
      staff: TEST_STAFF,
    });
    expect(wrongPhase.ok).toBe(false);
    if (!wrongPhase.ok) expect(wrongPhase.reason).toBe('wrong_phase');

    const upgradesCity = openCityMenu(closedCity, 'upgrades');

    // Funcionário desconhecido
    const unknown = hireOrUpgradeStaff(baseProfile, upgradesCity, 'fantasma', {
      staff: TEST_STAFF,
    });
    expect(unknown.ok).toBe(false);
    if (!unknown.ok) expect(unknown.reason).toBe('unknown_staff');

    // Ouro insuficiente
    const poor = hireOrUpgradeStaff(
      { ...baseProfile, gold: 50 },
      upgradesCity,
      'balconista',
      { staff: TEST_STAFF },
    );
    expect(poor.ok).toBe(false);
    if (!poor.ok) expect(poor.reason).toBe('not_enough_gold');

    // Contrata nível 1 (custa 120 -> sobra 280)
    expect(getStaffLevel(baseProfile, 'balconista')).toBe(0);
    expect(getNextStaffLevel(baseProfile, TEST_STAFF.staff[0]!)?.level).toBe(1);
    const lv1 = hireOrUpgradeStaff(baseProfile, upgradesCity, 'balconista', {
      staff: TEST_STAFF,
    });
    expect(lv1.ok).toBe(true);
    if (!lv1.ok) return;
    expect(lv1.state.profile.gold).toBe(280);
    expect(getStaffLevel(lv1.state.profile, 'balconista')).toBe(1);
    expect(getNextStaffLevel(lv1.state.profile, TEST_STAFF.staff[0]!)?.level).toBe(2);

    // Evolui para nível 2 (custa 220 -> sobra 60)
    const lv2 = hireOrUpgradeStaff(lv1.state.profile, upgradesCity, 'balconista', {
      staff: TEST_STAFF,
    });
    expect(lv2.ok).toBe(true);
    if (!lv2.ok) return;
    expect(lv2.state.profile.gold).toBe(60);
    expect(getStaffLevel(lv2.state.profile, 'balconista')).toBe(2);
    expect(getNextStaffLevel(lv2.state.profile, TEST_STAFF.staff[0]!)).toBeNull();

    // Tenta evoluir acima do máximo
    const maxed = hireOrUpgradeStaff(
      { ...lv2.state.profile, gold: 999 },
      upgradesCity,
      'balconista',
      { staff: TEST_STAFF },
    );
    expect(maxed.ok).toBe(false);
    if (!maxed.ok) expect(maxed.reason).toBe('staff_maxed');
  });

  it('Balconista vende apenas raridades permitidas até maxItemsPerRun usando o priceMultiplier do JSON e nunca vende rare/legendary', () => {
    const profile: ProfileState = {
      ...createProfile({ config: TEST_CONFIG }),
      gold: 10,
      stock: ['coroa', 'osso', 'calice', 'adaga', 'anel'],
      staffLevels: { balconista: 1 },
    };

    const { profile: afterLv1, report: reportLv1 } = applyStaffBetweenRuns(profile, {
      itemsById: ITEMS_BY_ID,
      staff: TEST_STAFF,
    });

    // Nível 1: maxItemsPerRun = 2, priceMultiplier = 0.75.
    // Pula 'coroa' (legendary) e 'calice' (rare), vende 'osso' (floor(25*0.75)=18) e 'adaga' (floor(55*0.75)=41).
    expect(reportLv1).toEqual({
      soldItemIds: ['osso', 'adaga'],
      goldFromSales: Math.floor(25 * 0.75) + Math.floor(55 * 0.75),
      passiveGold: 0,
      totalGold: 59,
    });
    expect(afterLv1.gold).toBe(69);
    expect(afterLv1.stock).toEqual(['coroa', 'calice', 'anel']);

    // Nível 2: maxItemsPerRun = 4, priceMultiplier = 0.85 -> vende o 'anel' restante e nunca toca em 'coroa'/'calice'.
    const lv2Profile: ProfileState = {
      ...afterLv1,
      staffLevels: { balconista: 2 },
    };
    const { profile: afterLv2, report: reportLv2 } = applyStaffBetweenRuns(lv2Profile, {
      itemsById: ITEMS_BY_ID,
      staff: TEST_STAFF,
    });
    expect(reportLv2).toEqual({
      soldItemIds: ['anel'],
      goldFromSales: Math.floor(25 * 0.85),
      passiveGold: 0,
      totalGold: 21,
    });
    expect(afterLv2.stock).toEqual(['coroa', 'calice']);
    expect(afterLv2.gold).toBe(90);
  });

  it('Aprendiz concede passiveGoldPerRun e autoFillShowcase preenche até showcaseSize com os itens mais valiosos de forma determinística', () => {
    const profile: ProfileState = {
      ...createProfile({ config: TEST_CONFIG }),
      gold: 5,
      stock: ['osso', 'coroa', 'anel', 'adaga', 'calice'],
      showcaseSlots: 3,
      staffLevels: { aprendiz: 2 },
    };

    const { profile: afterRun, report } = applyStaffBetweenRuns(profile, {
      itemsById: ITEMS_BY_ID,
      staff: TEST_STAFF,
    });
    expect(report).toEqual({
      soldItemIds: [],
      goldFromSales: 0,
      passiveGold: 40,
      totalGold: 40,
    });
    expect(afterRun.gold).toBe(45);

    // Sem aprendiz contratado, a vitrine permanece vazia.
    const noStaffProfile: ProfileState = { ...profile, staffLevels: undefined };
    const shopNoStaff = startShop(42, noStaffProfile, SHOP_DATA);
    expect(autoFillShowcase(shopNoStaff, noStaffProfile, SHOP_DATA).showcase).toEqual([]);

    // Com aprendiz contratado, preenche com os 3 itens mais valiosos: coroa (400), calice (120), adaga (55).
    const baseShop = startShop(42, profile, SHOP_DATA);
    const filledA = autoFillShowcase(baseShop, profile, SHOP_DATA);
    const filledB = autoFillShowcase(baseShop, profile, SHOP_DATA);
    expect(filledA).toEqual(filledB);
    expect(filledA.showcase).toEqual(['coroa', 'calice', 'adaga']);
    expect(filledA.stock).toEqual(['osso', 'anel']);

    // Desempate por id quando baseValue é igual ('anel' < 'osso').
    const tieProfile: ProfileState = {
      ...profile,
      stock: ['osso', 'anel'],
      showcaseSlots: 1,
    };
    const tieShop = autoFillShowcase(startShop(42, tieProfile, SHOP_DATA), tieProfile, SHOP_DATA);
    expect(tieShop.showcase).toEqual(['anel']);

    // Estoque vazio não quebra.
    const emptyProfile: ProfileState = { ...profile, stock: [] };
    const emptyShop = startShop(42, emptyProfile, SHOP_DATA);
    expect(autoFillShowcase(emptyShop, emptyProfile, SHOP_DATA).showcase).toEqual([]);
  });

  it('applyRunResult integra funcionários de forma idempotente (vitória e derrota) e faz round-trip JSON', () => {
    const profile: ProfileState = {
      ...createProfile({ config: TEST_CONFIG }),
      gold: 100,
      stock: ['osso', 'coroa'],
      staffLevels: { balconista: 1, aprendiz: 1 },
    };
    const victoryRun = makeRun('victory', 7);

    const first = applyRunResult(profile, victoryRun, ['sell'], {
      itemsById: ITEMS_BY_ID,
      dungeonsById: new Map([['d1', TEST_DUNGEON]]),
      config: TEST_CONFIG,
      staff: TEST_STAFF,
    });

    // Balconista vende 'osso' (floor(25*0.75)=18) do estoque anterior; Aprendiz gera +20.
    // Loot da run ('calice') permanece no estoque para a loja manual.
    expect(first.summary.staffReport).toEqual({
      soldItemIds: ['osso'],
      goldFromSales: 18,
      passiveGold: 20,
      totalGold: 38,
    });
    expect(first.profile.gold).toBe(100 + 30 + 38);
    expect(first.profile.stock).toEqual(['coroa', 'calice']);

    // Aplicar o mesmo resultado de run pela segunda vez não duplica ouro nem vendas.
    const duplicate = applyRunResult(first.profile, victoryRun, ['sell'], {
      itemsById: ITEMS_BY_ID,
      dungeonsById: new Map([['d1', TEST_DUNGEON]]),
      config: TEST_CONFIG,
      staff: TEST_STAFF,
    });
    expect(duplicate.profile).toEqual(first.profile);
    expect(duplicate.summary.staffReport).toBeUndefined();

    // Na derrota, os funcionários também atuam entre runs.
    const defeatRun = makeRun('defeat', 8);
    const afterDefeat = applyRunResult(
      { ...first.profile, stock: ['anel', 'coroa'] },
      defeatRun,
      [],
      {
        itemsById: ITEMS_BY_ID,
        dungeonsById: new Map([['d1', TEST_DUNGEON]]),
        config: TEST_CONFIG,
        staff: TEST_STAFF,
      },
    );
    expect(afterDefeat.summary.staffReport).toEqual({
      soldItemIds: ['anel'],
      goldFromSales: 18,
      passiveGold: 20,
      totalGold: 38,
    });
    expect(afterDefeat.profile.stock).toEqual(['coroa']);

    // Round-trip JSON do perfil e do relatório.
    const parsed = JSON.parse(JSON.stringify(afterDefeat)) as typeof afterDefeat;
    expect(parsed).toEqual(afterDefeat);
  });
});
