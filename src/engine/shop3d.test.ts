import { describe, expect, it } from 'vitest';
import {
  controlsConfig,
  customers,
  gameData,
  itemsById,
  npcsConfig,
  shop as shopConfig,
  worldConfig,
} from '../data';
import { createDoorsState, stepDoors } from './doors';
import { createProfile } from './profile';
import {
  finishShop,
  placeItem,
  previewPriceCeiling,
  resolveHaggle,
  serveCustomer,
  setPrice,
  startShop,
} from './shop';
import type { ShopState } from './shop';
import {
  answerHaggle,
  finishShop3d,
  getShopCustomerOccupants,
  getUnlockedSlots,
  placeInSlot,
  removeFromSlot,
  serveAtCounter,
  setSlotPrice,
  startShop3d,
  stepShop3d,
  validateShop3dWorldConfig,
} from './shop3d';
import type { Shop3dEvent, Shop3dState } from './shop3d';
import { shortestAngleDiff } from './townNpcs';
import type { ShopData } from './types';

const SHOP_DATA: ShopData = {
  itemsById,
  customers,
  shop: shopConfig,
};

function makeShop(seed: number, stock: string[], showcaseSlots = 3): ShopState {
  const profile = {
    ...createProfile(gameData),
    stock,
    showcaseSlots,
  };
  return startShop(seed, profile, SHOP_DATA);
}

function advanceUntil(
  initial: Shop3dState,
  predicate: (state: Shop3dState, events: readonly Shop3dEvent[]) => boolean,
  maxSteps = 400,
): { state: Shop3dState; events: Shop3dEvent[] } {
  let state = initial;
  let doors = createDoorsState(worldConfig);
  const allEvents: Shop3dEvent[] = [];
  const fastNpcs = { ...npcsConfig, walkSpeed: 3.0, shopBrowseTime: 0.2 };

  for (let i = 0; i < maxSteps; i += 1) {
    const res = stepShop3d(state, 0.05, null, doors, worldConfig, fastNpcs, SHOP_DATA);
    state = res.state;
    allEvents.push(...res.events);
    doors = stepDoors(
      doors,
      0.05,
      res.doorRequests,
      getShopCustomerOccupants(state, fastNpcs),
      worldConfig,
    );
    if (predicate(state, allEvents)) break;
  }
  return { state, events: allEvents };
}

describe('camada da loja 3D (shop3d)', () => {
  it('distribui a vitrine nos espaços conforme shopSlotOrder e restaura initialSlots salvos', () => {
    let shop = makeShop(10, ['pocao_menor', 'amuleto_de_osso', 'calice_da_cripta'], 3);
    shop = placeItem(shop, 'pocao_menor', SHOP_DATA).state;
    shop = placeItem(shop, 'amuleto_de_osso', SHOP_DATA).state;

    const s3d = startShop3d(shop, worldConfig, SHOP_DATA);
    const unlocked = getUnlockedSlots(shop, worldConfig, SHOP_DATA);
    expect(unlocked).toEqual([4, 1, 7]);
    expect(s3d.slots[4]).toBe('pocao_menor');
    expect(s3d.slots[1]).toBe('amuleto_de_osso');
    expect(s3d.slots[7]).toBeNull();

    // Restauração preservando posições salvas.
    const savedSlots = Array<string | null>(9).fill(null);
    savedSlots[7] = 'pocao_menor';
    savedSlots[1] = 'amuleto_de_osso';
    const restored = startShop3d(shop, worldConfig, SHOP_DATA, savedSlots);
    expect(restored.slots[7]).toBe('pocao_menor');
    expect(restored.slots[1]).toBe('amuleto_de_osso');
    expect(restored.slots[4]).toBeNull();
  });

  it('colocar, retirar e mudar preço por espaço respeitam showcaseSize e todos os motivos de falha', () => {
    const shop = makeShop(22, ['pocao_menor', 'amuleto_de_osso', 'calice_da_cripta', 'escudo_rachado'], 3);
    let state = startShop3d(shop, worldConfig, SHOP_DATA);

    // Slot inválido e slot bloqueado (fora dos 3 primeiros de shopSlotOrder).
    expect(placeInSlot(state, -1, 'pocao_menor', worldConfig, SHOP_DATA)).toMatchObject({ ok: false, reason: 'invalid_slot' });
    expect(placeInSlot(state, 9, 'pocao_menor', worldConfig, SHOP_DATA)).toMatchObject({ ok: false, reason: 'invalid_slot' });
    expect(placeInSlot(state, 3, 'pocao_menor', worldConfig, SHOP_DATA)).toMatchObject({ ok: false, reason: 'slot_locked' });

    // Coloca nos 3 espaços liberados (4, 1, 7).
    const p1 = placeInSlot(state, 4, 'pocao_menor', worldConfig, SHOP_DATA);
    expect(p1.ok).toBe(true);
    if (!p1.ok) return;
    expect(p1.events).toEqual([{ type: 'shelfItemPlaced', slot: 4, itemId: 'pocao_menor' }]);
    state = p1.state;

    // Espaço já ocupado.
    expect(placeInSlot(state, 4, 'amuleto_de_osso', worldConfig, SHOP_DATA)).toMatchObject({
      ok: false,
      reason: 'slot_occupied',
    });

    // Item fora do estoque.
    expect(placeInSlot(state, 1, 'coroa_do_rei_ossudo', worldConfig, SHOP_DATA)).toMatchObject({
      ok: false,
      reason: 'item_not_in_stock',
    });

    // Ajustar preço válido e inválido.
    const item = itemsById.get('pocao_menor')!;
    const validPrice = item.baseValue + shopConfig.priceRange.step;
    const sp = setSlotPrice(state, 4, validPrice, SHOP_DATA);
    expect(sp.ok).toBe(true);
    if (!sp.ok) return;
    expect(sp.events).toEqual([{ type: 'priceChanged', slot: 4, itemId: 'pocao_menor', price: validPrice }]);
    state = sp.state;
    expect(state.shop.prices['pocao_menor']).toBe(validPrice);

    expect(setSlotPrice(state, 4, 999999, SHOP_DATA)).toMatchObject({ ok: false, reason: 'invalid_price' });
    expect(setSlotPrice(state, 1, validPrice, SHOP_DATA)).toMatchObject({ ok: false, reason: 'slot_empty' });

    // Retirar de espaço vazio e ocupado.
    expect(removeFromSlot(state, 1)).toMatchObject({ ok: false, reason: 'slot_empty' });
    const rem = removeFromSlot(state, 4);
    expect(rem.ok).toBe(true);
    if (!rem.ok) return;
    expect(rem.events).toEqual([{ type: 'shelfItemRemoved', slot: 4, itemId: 'pocao_menor' }]);
    expect(rem.state.slots[4]).toBeNull();
    expect(rem.state.shop.showcase).toEqual([]);
  });

  it('cliente escolhe item aceito, olha a prateleira, vai ao balcão e rejeição sai sem balcão', () => {
    // Nobre exige raridade rara+; pocao_menor é comum -> deve rejeitar sem ir ao balcão.
    const baseShop: ShopState = {
      ...makeShop(5, ['pocao_menor'], 3),
      customerQueue: ['nobre', 'mago'],
      currentCustomerId: 'nobre',
    };
    let state = startShop3d(baseShop, worldConfig, SHOP_DATA);
    state = placeInSlot(state, 4, 'pocao_menor', worldConfig, SHOP_DATA).state;

    const rejRun = advanceUntil(state, (_s, evs) => evs.some((e) => e.type === 'customerLeft'));
    const rejTypes = rejRun.events.map((e) => e.type);
    expect(rejTypes).toContain('customerEntered');
    expect(rejTypes).toContain('customerBrowsing');
    expect(rejTypes).toContain('customerRejected');
    expect(rejTypes).not.toContain('customerWaitingAtCounter');
    expect(rejRun.state.shop.currentCustomerId).toBe('mago');

    // Agora o mago aceita pocao_menor (tag magico) -> entra, olha e vai ao balcão.
    const okRun = advanceUntil(rejRun.state, (s) => s.customer?.phase === 'atCounter');
    expect(okRun.state.customer?.phase).toBe('atCounter');
    expect(okRun.state.customer?.targetItemId).toBe('pocao_menor');
    expect(okRun.events.some((e) => e.type === 'customerWaitingAtCounter')).toBe(true);
  });

  it('serveAtCounter produz os mesmos resultados de ouro e estoque que shop.ts em todas as faixas de reação', () => {
    const itemId = 'calice_da_cripta';
    const item = itemsById.get(itemId)!;
    const step = shopConfig.priceRange.step;
    const align = (v: number): number => {
      const minP = item.baseValue * shopConfig.priceRange.minMultiplier;
      const maxP = item.baseValue * shopConfig.priceRange.maxMultiplier;
      const clamped = Math.max(minP, Math.min(maxP, Math.round(v / step) * step));
      return clamped;
    };

    const scenarios: Array<{
      name: string;
      customerId: string;
      priceFactor: number;
      haggleAccept?: boolean;
      expectedReaction: string;
    }> = [
      { name: 'compra na hora', customerId: 'mago', priceFactor: 0.6, expectedReaction: 'instant_buy' },
      { name: 'satisfeito', customerId: 'mago', priceFactor: 0.9, expectedReaction: 'satisfied' },
      { name: 'pechincha aceita', customerId: 'mago', priceFactor: 1.1, haggleAccept: true, expectedReaction: 'haggling' },
      { name: 'pechincha recusada', customerId: 'mago', priceFactor: 1.1, haggleAccept: false, expectedReaction: 'haggling' },
      { name: 'caro demais', customerId: 'mago', priceFactor: 1.4, expectedReaction: 'too_expensive' },
    ];

    for (const sc of scenarios) {
      const base: ShopState = {
        ...makeShop(77, [itemId], 3),
        customerQueue: [sc.customerId],
        currentCustomerId: sc.customerId,
        activeEventId: null,
      };
      // Calcula teto determinístico para a mesma seed.
      const domPlaced = placeItem(base, itemId, SHOP_DATA).state;
      const ceiling = previewPriceCeiling(domPlaced, itemId, SHOP_DATA)!;
      const price = align(ceiling * sc.priceFactor);

      // Fluxo DOM direto em shop.ts.
      let domState = setPrice(domPlaced, itemId, price, SHOP_DATA).state;
      let domServe = serveCustomer(domState, itemId, SHOP_DATA);
      expect(domServe.ok).toBe(true);
      domState = domServe.state;
      if (domState.pendingHaggle !== null) {
        domState = resolveHaggle(domState, sc.haggleAccept ?? false, SHOP_DATA).state;
      }

      // Fluxo 3D em shop3d.ts.
      let s3d = startShop3d(base, worldConfig, SHOP_DATA);
      s3d = placeInSlot(s3d, 4, itemId, worldConfig, SHOP_DATA).state;
      s3d = setSlotPrice(s3d, 4, price, SHOP_DATA).state;
      s3d = advanceUntil(s3d, (s) => s.customer?.phase === 'atCounter').state;

      const served = serveAtCounter(s3d, worldConfig, SHOP_DATA);
      expect(served.ok, sc.name).toBe(true);
      if (!served.ok) continue;
      const reacted = served.events.find((e) => e.type === 'customerReacted');
      expect(reacted && reacted.type === 'customerReacted' ? reacted.reaction : null, sc.name).toBe(
        sc.expectedReaction,
      );
      s3d = served.state;

      if (s3d.shop.pendingHaggle !== null) {
        const haggled = answerHaggle(s3d, sc.haggleAccept ?? false, worldConfig, SHOP_DATA);
        expect(haggled.ok, sc.name).toBe(true);
        if (haggled.ok) s3d = haggled.state;
      }

      expect(finishShop3d(s3d), sc.name).toEqual(finishShop(domState));
      if (domState.soldItemIds.length > 0) {
        expect(s3d.slots[4], sc.name).toBeNull();
      } else {
        expect(s3d.slots[4], sc.name).toBe(itemId);
      }
    }
  });

  it('percorre fila inteira até queueEmpty, é determinístico e serializável em JSON', () => {
    const base: ShopState = {
      ...makeShop(99, ['adaga_de_osso', 'calice_da_cripta'], 3),
      customerQueue: ['aventureiro', 'mago'],
      currentCustomerId: 'aventureiro',
    };
    let state = startShop3d(base, worldConfig, SHOP_DATA);
    state = placeInSlot(state, 4, 'adaga_de_osso', worldConfig, SHOP_DATA).state;
    state = placeInSlot(state, 1, 'calice_da_cripta', worldConfig, SHOP_DATA).state;

    // Cliente 1 entra, vai ao balcão, é atendido (se pechinchar, aceita), sai.
    state = advanceUntil(state, (s) => s.customer?.phase === 'atCounter').state;
    state = serveAtCounter(state, worldConfig, SHOP_DATA).state;
    if (state.shop.pendingHaggle) {
      state = answerHaggle(state, true, worldConfig, SHOP_DATA).state;
    }
    state = advanceUntil(state, (s) => s.customer === null).state;

    // Cliente 2 entra, vai ao balcão, é atendido, sai -> emite queueEmpty.
    state = advanceUntil(state, (s) => s.customer?.phase === 'atCounter').state;
    state = serveAtCounter(state, worldConfig, SHOP_DATA).state;
    if (state.shop.pendingHaggle) {
      state = answerHaggle(state, true, worldConfig, SHOP_DATA).state;
    }
    const end = advanceUntil(state, (_s, evs) => evs.some((e) => e.type === 'queueEmpty'));
    expect(end.events.some((e) => e.type === 'queueEmpty')).toBe(true);
    expect(end.state.shop.phase).toBe('finished');

    // Round-trip JSON.
    const restored = JSON.parse(JSON.stringify(end.state)) as Shop3dState;
    expect(restored).toEqual(end.state);
  });

  it('valida shelfSlots, shopSlotOrder, shopSpawn e shopPoints em world.json', () => {
    expect(() => validateShop3dWorldConfig(worldConfig, controlsConfig, npcsConfig)).not.toThrow();
    expect(() =>
      validateShop3dWorldConfig(
        { ...worldConfig, shopSlotOrder: [0, 0, 1, 2, 3, 4, 5, 6, 7] },
        controlsConfig,
        npcsConfig,
      ),
    ).toThrow(/shopSlotOrder/);
  });

  it('cliente acelera e gira suavemente sem saltos bruscos de heading', () => {
    const base: ShopState = {
      ...makeShop(55, ['calice_da_cripta'], 3),
      customerQueue: ['mago'],
      currentCustomerId: 'mago',
    };
    let state = startShop3d(base, worldConfig, SHOP_DATA);
    state = placeInSlot(state, 1, 'calice_da_cripta', worldConfig, SHOP_DATA).state;
    let doors = createDoorsState(worldConfig);
    const dt = 0.05;
    const turnSpeed = npcsConfig.turnSpeed ?? 5.5;
    const accel = npcsConfig.acceleration ?? 3.2;

    // Primeiro passo spawna o cliente em repouso (speed=0) e acelera gradualmente.
    const r0 = stepShop3d(state, dt, null, doors, worldConfig, npcsConfig, SHOP_DATA);
    state = r0.state;
    doors = stepDoors(doors, dt, r0.doorRequests, getShopCustomerOccupants(state, npcsConfig), worldConfig);
    expect(state.customer).not.toBeNull();
    expect(state.customer!.speed).toBeGreaterThan(0);
    expect(state.customer!.speed).toBeLessThanOrEqual(accel * dt + 1e-6);
    expect(state.customer!.speed).toBeLessThan(npcsConfig.walkSpeed);

    // Avança até o balcão verificando que |Δheading| nunca ultrapassa turnSpeed * dt.
    // Como o cliente agora nasce dentro do túnel oeste (-16.8, 4.4) e caminha ~25m até o balcão,
    // simulamos até 600 passos (30s a 1.38 m/s + tempo de olhar a prateleira).
    let maxHeadingDelta = 0;
    for (let i = 0; i < 600; i += 1) {
      const prevHeading = state.customer!.heading;
      const res = stepShop3d(state, dt, null, doors, worldConfig, npcsConfig, SHOP_DATA);
      state = res.state;
      doors = stepDoors(doors, dt, res.doorRequests, getShopCustomerOccupants(state, npcsConfig), worldConfig);
      if (!state.customer) break;
      const delta = Math.abs(shortestAngleDiff(prevHeading, state.customer.heading));
      maxHeadingDelta = Math.max(maxHeadingDelta, delta);
      if (state.customer.phase === 'atCounter') break;
    }

    expect(state.customer?.phase).toBe('atCounter');
    expect(maxHeadingDelta).toBeLessThanOrEqual(turnSpeed * dt + 1e-6);
    expect(maxHeadingDelta).toBeGreaterThan(0.05);
  });
});
