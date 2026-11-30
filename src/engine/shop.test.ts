import { describe, expect, it } from 'vitest';
import { applyShopResult } from './profile';
import type { ProfileState } from './profile';
import {
  classifyReaction,
  finishShop,
  placeItem,
  previewPriceCeiling,
  removeItem,
  resolveHaggle,
  serveCustomer,
  setPrice,
  startShop,
} from './shop';
import type { ShopState } from './shop';
import type { Customer, Item, ShopConfig, ShopData } from './types';

const ITEMS: Item[] = [
  {
    id: 'fogo_raro',
    name: 'Lâmina de Fogo',
    dungeon: 'd1',
    rarity: 'rare',
    baseValue: 100,
    tags: ['arma', 'fogo', 'magico'],
    set: null,
    cardId: null,
    description: 'Lâmina quente.',
  },
  {
    id: 'armadura_comum',
    name: 'Armadura de Couro',
    dungeon: 'd1',
    rarity: 'common',
    baseValue: 50,
    tags: ['armadura'],
    set: null,
    cardId: null,
    description: 'Couro resistente.',
  },
  {
    id: 'reliquia_a',
    name: 'Relíquia A',
    dungeon: 'd1',
    rarity: 'uncommon',
    baseValue: 80,
    tags: ['joia'],
    set: 'set_teste',
    cardId: null,
    description: 'Parte do conjunto.',
  },
  {
    id: 'reliquia_b',
    name: 'Relíquia B',
    dungeon: 'd1',
    rarity: 'uncommon',
    baseValue: 120,
    tags: ['joia', 'magico'],
    set: 'set_teste',
    cardId: null,
    description: 'Outra parte do conjunto.',
  },
  {
    id: 'poeira',
    name: 'Poeira',
    dungeon: 'd1',
    rarity: 'common',
    baseValue: 20,
    tags: ['utilidade'],
    set: null,
    cardId: null,
    description: 'Não interessa aos clientes especializados.',
  },
];

const CUSTOMERS: Customer[] = [
  {
    id: 'nobre',
    name: 'Nobre',
    priceMultiplier: 1.5,
    accepts: { minRarity: 'rare' },
    haggles: false,
  },
  {
    id: 'aventureiro',
    name: 'Aventureiro',
    priceMultiplier: 0.9,
    accepts: { tags: ['arma', 'armadura'], tagMode: 'any' },
    haggles: true,
    haggleInSatisfiedBand: { discount: 0.1 },
  },
  {
    id: 'mago',
    name: 'Mago',
    priceMultiplier: 1.3,
    accepts: { tags: ['magico'], tagMode: 'any' },
    haggles: false,
  },
  {
    id: 'colecionador',
    name: 'Colecionador',
    priceMultiplier: 1.2,
    accepts: { requiresSet: true },
    haggles: false,
    setBonus: { kind: 'complete_set', multiplier: 1.25 },
  },
];

const REACTION_TEXT = {
  too_expensive: 'Caro demais!',
  haggling: 'Pechincha.',
  satisfied: 'Satisfeito.',
  instant_buy: 'Compra na hora.',
  rejected: 'Não é o que procuro.',
} as const;

function makeConfig(overrides: Partial<ShopConfig> = {}): ShopConfig {
  return {
    showcaseSize: 2,
    priceRange: { minMultiplier: 0.5, maxMultiplier: 2, step: 5 },
    ceilingVariation: { min: 1, max: 1 },
    reactionThresholds: { instantBuyMax: 0.7, satisfiedMax: 1, hagglingMax: 1.2 },
    reactionText: REACTION_TEXT,
    rejectionText: 'Não é o que procuro.',
    counterRefusalText: 'O cliente foi embora.',
    customerCount: { min: 1, max: 1 },
    customerSelection: {
      mode: 'weighted',
      weights: { nobre: 1, aventureiro: 1, mago: 1, colecionador: 1 },
    },
    rarityOrder: ['common', 'uncommon', 'rare', 'legendary'],
    neutralMultiplier: 1,
    defaultEventModifier: 1,
    events: [
      {
        id: 'fogo_em_alta',
        name: 'Temporada de dragões',
        text: 'Itens de fogo valem o dobro.',
        modifier: 2,
        filter: { tags: ['fogo'] },
      },
    ],
    ...overrides,
  };
}

function makeData(config: ShopConfig = makeConfig()): ShopData {
  return {
    itemsById: new Map(ITEMS.map((item) => [item.id, item])),
    customers: CUSTOMERS,
    shop: config,
  };
}

function makeProfile(stock: string[]): ProfileState {
  return { deck: ['carta'], gold: 10, stock: [...stock], backpackSlots: 6 };
}

function forCustomer(shop: ShopState, customerId: string): ShopState {
  return {
    ...shop,
    customerQueue: [customerId],
    currentCustomerId: customerId,
    phase: 'selling',
  };
}

function expose(shop: ShopState, itemId: string, data: ShopData): ShopState {
  const result = placeItem(shop, itemId, data);
  if (!result.ok) throw new Error(`Não expôs ${itemId}.`);
  return result.state;
}

describe('economia da loja', () => {
  it('inicia com estoque copiado, vitrine vazia, evento e fila entre os limites do JSON', () => {
    const data = makeData(makeConfig({ customerCount: { min: 4, max: 6 } }));
    const profile = makeProfile(['fogo_raro', 'poeira']);
    const shop = startShop(42, profile, data);

    expect(shop.stock).toEqual(profile.stock);
    expect(shop.showcase).toEqual([]);
    expect(shop.activeEventId).not.toBeNull();
    expect(shop.customerQueue.length).toBeGreaterThanOrEqual(data.shop.customerCount.min);
    expect(shop.customerQueue.length).toBeLessThanOrEqual(data.shop.customerCount.max);
    profile.stock.push('reliquia_a');
    expect(shop.stock).toEqual(['fogo_raro', 'poeira']);
  });

  it('é determinística com a mesma seed e pode ser serializada em JSON', () => {
    const data = makeData();
    const a = startShop(77, makeProfile(['fogo_raro', 'reliquia_a']), data);
    const b = startShop(77, makeProfile(['fogo_raro', 'reliquia_a']), data);
    expect(a).toEqual(b);
    expect(JSON.parse(JSON.stringify(a)) as ShopState).toEqual(a);
  });

  it('rejeita filtros que não referenciam tags/conjuntos dos itens e números não finitos', () => {
    const invalidFilter = makeData(
      makeConfig({
        events: [
          {
            id: 'invalido',
            name: 'Evento inválido',
            text: 'Fixture inválio.',
            modifier: 1,
            filter: { tags: ['tag_inexistente'], sets: ['set_inexistente'] },
          },
        ],
      }),
    );
    expect(() => startShop(1, makeProfile([]), invalidFilter)).toThrow(/tag inexistente/);

    const invalidNumber = makeData({
      ...makeConfig(),
      events: [{ ...makeConfig().events[0]!, modifier: Number.POSITIVE_INFINITY }],
    });
    expect(() => startShop(1, makeProfile([]), invalidNumber)).toThrow(/não finito/);
  });

  it('move itens sem duplicar lugares e respeita o limite da vitrine', () => {
    const data = makeData();
    let shop = startShop(1, makeProfile(['fogo_raro', 'armadura_comum', 'poeira']), data);
    shop = expose(shop, 'fogo_raro', data);
    shop = expose(shop, 'armadura_comum', data);
    expect(shop.stock).toEqual(['poeira']);
    expect(shop.showcase).toEqual(['fogo_raro', 'armadura_comum']);
    expect(placeItem(shop, 'poeira', data)).toEqual({ ok: false, state: shop, reason: 'showcase_full' });

    const removed = removeItem(shop, 'fogo_raro');
    expect(removed.ok).toBe(true);
    if (!removed.ok) return;
    expect(removed.state.stock).toEqual(['poeira', 'fogo_raro']);
    expect(removed.state.showcase).toEqual(['armadura_comum']);
  });

  it('valida preço pelos limites e pelo passo do JSON sem mutar o original', () => {
    const data = makeData();
    const initial = expose(startShop(2, makeProfile(['fogo_raro']), data), 'fogo_raro', data);
    expect(setPrice(initial, 'fogo_raro', 49, data)).toEqual({
      ok: false,
      state: initial,
      reason: 'invalid_price',
    });
    expect(setPrice(initial, 'fogo_raro', 105, data)).toEqual({ ok: true, state: expect.anything() });
    const changed = setPrice(initial, 'fogo_raro', 105, data);
    expect(changed.ok).toBe(true);
    if (!changed.ok) return;
    expect(changed.state.prices.fogo_raro).toBe(105);
    expect(initial.prices.fogo_raro).toBe(100);
  });

  it('aplica os quatro filtros de perfil antes da reação', () => {
    const data = makeData();
    const cases: Array<[string, string, string, boolean]> = [
      ['nobre', 'fogo_raro', 'poeira', true],
      ['aventureiro', 'armadura_comum', 'poeira', true],
      ['mago', 'fogo_raro', 'armadura_comum', true],
      ['colecionador', 'reliquia_a', 'poeira', true],
    ];
    for (const [customerId, acceptedItem, refusedItem, accepted] of cases) {
      const acceptedShop = forCustomer(
        expose(startShop(3, makeProfile([acceptedItem, refusedItem]), data), acceptedItem, data),
        customerId,
      );
      const acceptedResult = serveCustomer(acceptedShop, acceptedItem, data);
      expect(acceptedResult.ok, `${customerId} deveria aceitar ${acceptedItem}`).toBe(accepted);

      const refusedBase = forCustomer(
        expose(startShop(3, makeProfile([acceptedItem, refusedItem]), data), refusedItem, data),
        customerId,
      );
      const refusedResult = serveCustomer(refusedBase, refusedItem, data);
      expect(refusedResult.ok).toBe(true);
      if (refusedResult.ok) {
        expect(refusedResult.interaction?.reaction).toBe('rejected');
        expect(refusedResult.state.soldItemIds).toEqual([]);
      }
    }
  });

  it('calcula teto com multiplicador, evento, bônus de conjunto e variação configurada', () => {
    const fixed = makeData();
    let fireShop = forCustomer(
      expose(startShop(4, makeProfile(['fogo_raro']), fixed), 'fogo_raro', fixed),
      'nobre',
    );
    expect(previewPriceCeiling(fireShop, 'fogo_raro', fixed)).toBe(300);
    fireShop = {
      ...fireShop,
      activeEventId: null,
    };
    expect(previewPriceCeiling(fireShop, 'fogo_raro', fixed)).toBe(150);

    const variedData = makeData(makeConfig({ ceilingVariation: { min: 0.9, max: 1.1 } }));
    const variedShop = forCustomer(
      expose(startShop(5, makeProfile(['fogo_raro']), variedData), 'fogo_raro', variedData),
      'nobre',
    );
    const ceiling = previewPriceCeiling(variedShop, 'fogo_raro', variedData);
    expect(ceiling).toBeGreaterThanOrEqual(270);
    expect(ceiling).toBeLessThanOrEqual(330);

    const setData = makeData();
    const setShop = forCustomer(
      expose(startShop(6, makeProfile(['reliquia_a', 'reliquia_b']), setData), 'reliquia_a', setData),
      'colecionador',
    );
    expect(previewPriceCeiling(setShop, 'reliquia_a', setData)).toBe(120);
  });

  it('classifica exatamente os limites 0.7, 1.0 e 1.2', () => {
    const config = makeConfig();
    expect(classifyReaction(70, 100, config)).toBe('satisfied');
    expect(classifyReaction(100, 100, config)).toBe('satisfied');
    expect(classifyReaction(101, 100, config)).toBe('haggling');
    expect(classifyReaction(120, 100, config)).toBe('haggling');
    expect(classifyReaction(121, 100, config)).toBe('too_expensive');
    expect(classifyReaction(69, 100, config)).toBe('instant_buy');
  });

  it('faz pechincha no teto e permite aceitar ou recusar sem perder o item', () => {
    const data = makeData();
    let shop = forCustomer(
      expose(startShop(7, makeProfile(['armadura_comum']), data), 'armadura_comum', data),
      'aventureiro',
    );
    const priced = setPrice(shop, 'armadura_comum', 50, data);
    expect(priced.ok).toBe(true);
    if (!priced.ok) return;
    shop = priced.state;
    const haggled = serveCustomer(shop, 'armadura_comum', data);
    expect(haggled.ok).toBe(true);
    if (!haggled.ok) return;
    expect(haggled.state.pendingHaggle?.counterOffer).toBe(45);
    const accepted = resolveHaggle(haggled.state, true, data);
    expect(accepted.ok).toBe(true);
    if (!accepted.ok) return;
    expect(accepted.state.goldEarned).toBe(45);
    expect(accepted.state.showcase).toEqual([]);
    expect(accepted.state.soldItemIds).toEqual(['armadura_comum']);

    let refusedShop = forCustomer(
      expose(startShop(8, makeProfile(['armadura_comum']), data), 'armadura_comum', data),
      'aventureiro',
    );
    const refusedPrice = setPrice(refusedShop, 'armadura_comum', 50, data);
    if (!refusedPrice.ok) return;
    refusedShop = refusedPrice.state;
    const refusedHaggle = serveCustomer(refusedShop, 'armadura_comum', data);
    if (!refusedHaggle.ok) return;
    const refused = resolveHaggle(refusedHaggle.state, false, data);
    expect(refused.ok).toBe(true);
    if (!refused.ok) return;
    expect(refused.state.showcase).toEqual(['armadura_comum']);
    expect(refused.state.goldEarned).toBe(0);
  });

  it('vende satisfeito, compra barato e nunca vende o mesmo item duas vezes', () => {
    const data = makeData();
    const makeNobleShop = (price: number): ShopState => {
      let shop = forCustomer(
        expose(startShop(9, makeProfile(['fogo_raro']), data), 'fogo_raro', data),
        'nobre',
      );
      shop = { ...shop, activeEventId: null };
      const priced = setPrice(shop, 'fogo_raro', price, data);
      if (!priced.ok) throw new Error('preço inválido no fixture');
      return priced.state;
    };

    const satisfied = serveCustomer(makeNobleShop(105), 'fogo_raro', data);
    expect(satisfied.ok).toBe(true);
    if (!satisfied.ok) return;
    expect(satisfied.interaction?.reaction).toBe('satisfied');
    expect(satisfied.interaction?.message).not.toBe('Caro demais!');
    expect(satisfied.state.goldEarned).toBe(105);
    expect(serveCustomer(satisfied.state, 'fogo_raro', data).ok).toBe(false);

    const instant = serveCustomer(makeNobleShop(70 - 5), 'fogo_raro', data);
    expect(instant.ok).toBe(true);
    if (!instant.ok) return;
    expect(instant.interaction?.reaction).toBe('instant_buy');
  });

  it('Aventureiro faz contraproposta com desconto quando a reação seria satisfeita', () => {
    const data = makeData();
    let shop = forCustomer(
      expose(startShop(30, makeProfile(['armadura_comum']), data), 'armadura_comum', data),
      'aventureiro',
    );
    const priced = setPrice(shop, 'armadura_comum', 35, data);
    expect(priced.ok).toBe(true);
    if (!priced.ok) return;
    shop = priced.state;

    const served = serveCustomer(shop, 'armadura_comum', data);
    expect(served.ok).toBe(true);
    if (!served.ok) return;
    expect(served.interaction?.reaction).toBe('haggling');
    expect(served.interaction?.counterOffer).toBe(31);
    expect(served.state.pendingHaggle?.counterOffer).toBe(31);
    expect(served.state.goldEarned).toBe(0);

    const accepted = resolveHaggle(served.state, true, data);
    expect(accepted.ok).toBe(true);
    if (!accepted.ok) return;
    expect(accepted.state.goldEarned).toBe(31);
    expect(accepted.state.showcase).toEqual([]);
  });

  it('Aventureiro compra instantaneamente abaixo da faixa satisfeita sem pechinchar', () => {
    const data = makeData();
    const shop = forCustomer(
      expose(startShop(32, makeProfile(['armadura_comum']), data), 'armadura_comum', data),
      'aventureiro',
    );
    const priced = setPrice(shop, 'armadura_comum', 30, data);
    expect(priced.ok).toBe(true);
    if (!priced.ok) return;
    const served = serveCustomer(priced.state, 'armadura_comum', data);
    expect(served.ok).toBe(true);
    if (!served.ok) return;
    expect(served.interaction?.reaction).toBe('instant_buy');
    expect(served.state.pendingHaggle).toBeNull();
    expect(served.state.goldEarned).toBe(30);
  });

  it('filtra o evento de demanda e mantém o modificador fora do filtro', () => {
    const data = makeData();
    const shop = forCustomer(
      expose(startShop(10, makeProfile(['reliquia_a', 'reliquia_b']), data), 'reliquia_a', data),
      'colecionador',
    );
    expect(previewPriceCeiling(shop, 'reliquia_a', data)).toBe(120);
    const fire = {
      ...shop,
      showcase: ['fogo_raro'],
      stock: ['reliquia_a'],
      customerQueue: ['nobre'],
      currentCustomerId: 'nobre',
    };
    expect(previewPriceCeiling(fire, 'fogo_raro', data)).toBe(300);
  });

  it('Encerrar loja devolve estoque não vendido e aplica ouro/remoção em ponto único no perfil', () => {
    const data = makeData();
    let shop = forCustomer(
      expose(startShop(11, makeProfile(['fogo_raro', 'poeira']), data), 'fogo_raro', data),
      'nobre',
    );
    const sold = serveCustomer(shop, 'fogo_raro', data);
    expect(sold.ok).toBe(true);
    if (!sold.ok) return;
    shop = sold.state;
    const result = finishShop(shop);
    expect(result.stock).toEqual(['poeira']);
    expect(result.soldItemIds).toEqual(['fogo_raro']);
    expect(result.goldEarned).toBe(100);

    const profile = applyShopResult(makeProfile(['fogo_raro', 'poeira']), result);
    expect(profile.gold).toBe(110);
    expect(profile.stock).toEqual(['poeira']);
    expect(profile.deck).toEqual(['carta']);
  });

  it('não muta o estado ao remover um item', () => {
    const data = makeData();
    const original = expose(startShop(12, makeProfile(['fogo_raro']), data), 'fogo_raro', data);
    const result = removeItem(original, 'fogo_raro');
    expect(result.ok).toBe(true);
    expect(original.showcase).toEqual(['fogo_raro']);
    expect(original.stock).toEqual([]);
  });

  it('cópias repetidas do mesmo item são tratadas uma a uma', () => {
    const data = makeData();
    let shop = expose(startShop(21, makeProfile(['poeira', 'poeira']), data), 'poeira', data);
    expect(shop.stock).toEqual(['poeira']);
    expect(shop.showcase).toEqual(['poeira']);
    shop = expose(shop, 'poeira', data);
    expect(shop.stock).toEqual([]);
    expect(shop.showcase).toEqual(['poeira', 'poeira']);

    const removed = removeItem(shop, 'poeira');
    expect(removed.ok).toBe(true);
    if (!removed.ok) return;
    expect(removed.state.showcase).toEqual(['poeira']);
    expect(removed.state.stock).toEqual(['poeira']);

    const result = finishShop({ ...removed.state, soldItemIds: ['poeira'], goldEarned: 5 });
    const profile = applyShopResult(makeProfile(['poeira', 'poeira']), result);
    expect(profile.stock).toEqual(['poeira', 'poeira']);
    expect(profile.gold).toBe(15);
  });

  it('todo cliente pechincha entre 100% e 120% do teto (GDD 5.5), não só o Aventureiro', () => {
    const data = makeData(makeConfig({ events: [], priceRange: { minMultiplier: 0.5, maxMultiplier: 3, step: 5 } }));
    let shop = forCustomer(
      expose(startShop(31, makeProfile(['fogo_raro']), data), 'fogo_raro', data),
      'nobre',
    );
    const ceiling = previewPriceCeiling(shop, 'fogo_raro', data);
    expect(ceiling).not.toBeNull();
    const step = data.shop.priceRange.step;
    const price = Math.ceil(((ceiling as number) * 1.1) / step) * step;
    const priced = setPrice(shop, 'fogo_raro', price, data);
    expect(priced.ok).toBe(true);
    if (!priced.ok) return;
    shop = priced.state;
    const served = serveCustomer(shop, 'fogo_raro', data);
    expect(served.ok).toBe(true);
    if (!served.ok) return;
    expect(served.interaction?.reaction).toBe('haggling');
    expect(served.state.pendingHaggle?.counterOffer).toBe(ceiling);
  });

  it('o teto e a contraproposta são sempre ouro inteiro', () => {
    const data = makeData(makeConfig({ ceilingVariation: { min: 0.9, max: 1.1 } }));
    for (let seed = 1; seed <= 20; seed += 1) {
      const shop = forCustomer(
        expose(startShop(seed, makeProfile(['fogo_raro']), data), 'fogo_raro', data),
        'nobre',
      );
      const ceiling = previewPriceCeiling(shop, 'fogo_raro', data);
      expect(Number.isInteger(ceiling)).toBe(true);
    }
  });
});
