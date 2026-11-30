import type { ProfileState } from './profile';
import { createRng, restoreRng } from './rng';
import type {
  Customer,
  DemandEvent,
  DemandFilter,
  GameDataWithShop,
  Item,
  Rarity,
  ShopConfig,
  ShopData,
  ShopReactionKind,
} from './types';

export type ShopPhase = 'selling' | 'finished';

export interface PendingHaggle {
  customerId: string;
  itemId: string;
  price: number;
  ceiling: number;
  counterOffer: number;
}

export interface ShopInteraction {
  customerId: string;
  itemId: string | null;
  reaction: ShopReactionKind;
  message: string;
  price: number | null;
  ceiling: number | null;
  counterOffer: number | null;
  paid: number;
  accepted: boolean;
}

export interface ShopState {
  seed: number;
  rngState: number;
  stock: string[];
  showcase: string[];
  prices: Record<string, number>;
  customerQueue: string[];
  currentCustomerId: string | null;
  activeEventId: string | null;
  goldEarned: number;
  soldItemIds: string[];
  showcaseSize?: number;
  phase: ShopPhase;
  pendingHaggle: PendingHaggle | null;
  lastInteraction: ShopInteraction | null;
}

export type ShopFailureReason =
  | 'wrong_phase'
  | 'unknown_item'
  | 'item_not_in_stock'
  | 'item_not_in_showcase'
  | 'showcase_full'
  | 'invalid_price'
  | 'no_customer'
  | 'invalid_customer_action'
  | 'customer_rejected_item';

export type ShopActionResult =
  | { ok: true; state: ShopState; interaction?: ShopInteraction }
  | { ok: false; state: ShopState; reason: ShopFailureReason };

export interface ShopResult {
  stock: string[];
  goldEarned: number;
  soldItemIds: string[];
}

function unique(values: readonly string[]): boolean {
  return new Set(values).size === values.length;
}

function isFiniteNumber(value: number): boolean {
  return Number.isFinite(value);
}

function includesRarity(rarities: readonly Rarity[], rarity: Rarity): boolean {
  return rarities.includes(rarity);
}

function allItemTags(data: ShopData): Set<string> {
  return new Set([...data.itemsById.values()].flatMap((item) => item.tags));
}

function allItemSets(data: ShopData): Set<string> {
  return new Set(
    [...data.itemsById.values()]
      .map((item) => item.set)
      .filter((set): set is string => set !== null),
  );
}

function validateFilter(filter: DemandFilter, data: ShopData, context: string): string[] {
  const errors: string[] = [];
  const tags = allItemTags(data);
  const sets = allItemSets(data);
  for (const tag of filter.tags ?? []) {
    if (!tags.has(tag)) {
      errors.push(`${context} referencia tag inexistente "${tag}".`);
    }
  }
  for (const rarity of filter.rarities ?? []) {
    if (!data.shop.rarityOrder.includes(rarity)) {
      errors.push(`${context} referencia raridade inexistente "${rarity}".`);
    }
  }
  for (const set of filter.sets ?? []) {
    if (!sets.has(set)) {
      errors.push(`${context} referencia conjunto inexistente "${set}".`);
    }
  }
  return errors;
}

export function validateShopData(data: ShopData): void {
  const errors: string[] = [];
  const config = data.shop;
  const customerIds = data.customers.map((customer) => customer.id);
  const eventIds = config.events.map((event) => event.id);

  if (data.customers.length === 0) errors.push('A loja precisa de clientes.');
  if (!unique(customerIds)) errors.push('Clientes da loja têm IDs duplicados.');
  if (!unique(eventIds)) errors.push('Eventos da loja têm IDs duplicados.');
  if (!unique([...data.itemsById.keys()])) errors.push('Itens da loja têm IDs duplicados.');

  const finiteValues = [
    config.priceRange.minMultiplier,
    config.priceRange.maxMultiplier,
    config.priceRange.step,
    config.ceilingVariation.min,
    config.ceilingVariation.max,
    config.reactionThresholds.instantBuyMax,
    config.reactionThresholds.satisfiedMax,
    config.reactionThresholds.hagglingMax,
    config.neutralMultiplier,
    config.defaultEventModifier,
    config.customerCount.min,
    config.customerCount.max,
  ];
  if (finiteValues.some((value) => !isFiniteNumber(value))) {
    errors.push('A configuração da loja contém números não finitos.');
  }
  if (config.showcaseSize < 0 || !Number.isInteger(config.showcaseSize)) {
    errors.push('O limite da vitrine precisa ser um inteiro não negativo.');
  }
  if (
    config.customerCount.min < 0 ||
    config.customerCount.max < config.customerCount.min ||
    !Number.isInteger(config.customerCount.min) ||
    !Number.isInteger(config.customerCount.max)
  ) {
    errors.push('O intervalo de clientes é inválido.');
  }
  if (config.priceRange.minMultiplier > config.priceRange.maxMultiplier) {
    errors.push('O intervalo de preços é inválido.');
  }
  if (config.priceRange.step <= 0 || config.ceilingVariation.min > config.ceilingVariation.max) {
    errors.push('O passo de preço ou a variação do teto é inválida.');
  }
  if (
    config.reactionThresholds.instantBuyMax > config.reactionThresholds.satisfiedMax ||
    config.reactionThresholds.satisfiedMax > config.reactionThresholds.hagglingMax
  ) {
    errors.push('Os limites de reação precisam estar em ordem crescente.');
  }
  if (config.customerSelection.mode === 'weighted') {
    for (const customer of data.customers) {
      const weight = config.customerSelection.weights?.[customer.id];
      if (weight === undefined || !isFiniteNumber(weight) || weight < 0) {
        errors.push(`Peso inválido para o cliente "${customer.id}".`);
      }
    }
  }

  for (const customer of data.customers) {
    if (!isFiniteNumber(customer.priceMultiplier)) {
      errors.push(`Multiplicador não finito para o cliente "${customer.id}".`);
    }
    if (
      customer.accepts.minRarity !== undefined &&
      !includesRarity(config.rarityOrder, customer.accepts.minRarity)
    ) {
      errors.push(`Raridade mínima inválida para o cliente "${customer.id}".`);
    }
    for (const tag of customer.accepts.tags ?? []) {
      if (!allItemTags(data).has(tag)) {
        errors.push(`Cliente "${customer.id}" referencia tag inexistente "${tag}".`);
      }
    }
    if (customer.setBonus && !isFiniteNumber(customer.setBonus.multiplier)) {
      errors.push(`Bônus não finito para o cliente "${customer.id}".`);
    }
    if (customer.haggleInSatisfiedBand) {
      const { discount } = customer.haggleInSatisfiedBand;
      if (!isFiniteNumber(discount) || discount < 0 || discount > 1) {
        errors.push(`Desconto de pechincha inválido para o cliente "${customer.id}".`);
      }
    }
  }

  for (const event of config.events) {
    if (!isFiniteNumber(event.modifier)) {
      errors.push(`Modificador não finito para o evento "${event.id}".`);
    }
    errors.push(...validateFilter(event.filter, data, `Evento "${event.id}"`));
  }

  if (errors.length > 0) {
    throw new Error(`Dados da loja inválidos:\n${errors.join('\n')}`);
  }
}

function getCustomer(data: ShopData, customerId: string | null): Customer | undefined {
  return customerId === null ? undefined : data.customers.find((customer) => customer.id === customerId);
}

function getItem(data: ShopData, itemId: string): Item | undefined {
  return data.itemsById.get(itemId);
}

function getEvent(data: ShopData, eventId: string | null): DemandEvent | undefined {
  return eventId === null ? undefined : data.shop.events.find((event) => event.id === eventId);
}

function drawWeightedCustomer(rng: ReturnType<typeof createRng>, data: ShopData): string {
  const ids = data.customers.map((customer) => customer.id).sort();
  if (data.shop.customerSelection.mode === 'uniform') {
    return rng.pick(ids);
  }

  const weights = data.shop.customerSelection.weights ?? {};
  const total = ids.reduce((sum, id) => sum + (weights[id] ?? 0), 0);
  if (total <= 0) {
    return rng.pick(ids);
  }

  let cursor = rng.next() * total;
  for (const id of ids) {
    cursor -= weights[id] ?? 0;
    if (cursor < 0) return id;
  }
  return ids[ids.length - 1] as string;
}

function withoutOne(list: readonly string[], itemId: string): string[] {
  const index = list.indexOf(itemId);
  if (index === -1) return [...list];
  return [...list.slice(0, index), ...list.slice(index + 1)];
}

function clonePrices(prices: Readonly<Record<string, number>>): Record<string, number> {
  return { ...prices };
}

function advanceCustomer(state: ShopState): ShopState {
  const nextQueue = state.customerQueue.slice(1);
  const nextCustomerId = nextQueue[0] ?? null;
  return {
    ...state,
    customerQueue: nextQueue,
    currentCustomerId: nextCustomerId,
    phase: nextCustomerId === null ? 'finished' : 'selling',
    pendingHaggle: null,
  };
}

export function getShowcaseSize(shop: ShopState, data: ShopData): number {
  return shop.showcaseSize ?? data.shop.showcaseSize;
}

function filterMatches(item: Item, filter: DemandFilter): boolean {
  if (filter.tags && filter.tags.length > 0 && !filter.tags.some((tag) => item.tags.includes(tag))) {
    return false;
  }
  if (
    filter.rarities &&
    filter.rarities.length > 0 &&
    !filter.rarities.includes(item.rarity)
  ) {
    return false;
  }
  if (
    filter.sets &&
    filter.sets.length > 0 &&
    (item.set === null || !filter.sets.includes(item.set))
  ) {
    return false;
  }
  return true;
}

function getEventModifier(state: ShopState, item: Item, data: ShopData): number {
  const event = getEvent(data, state.activeEventId);
  if (event && filterMatches(item, event.filter)) {
    return event.modifier;
  }
  return data.shop.defaultEventModifier;
}

function getRarityIndex(rarity: Rarity, config: ShopConfig): number {
  return config.rarityOrder.indexOf(rarity);
}

function itemIsAccepted(item: Item, customer: Customer, config: ShopConfig): boolean {
  const accepts = customer.accepts;
  if (
    accepts.minRarity !== undefined &&
    getRarityIndex(item.rarity, config) < getRarityIndex(accepts.minRarity, config)
  ) {
    return false;
  }
  if (accepts.tags && accepts.tags.length > 0) {
    const matches = accepts.tagMode === 'all'
      ? accepts.tags.every((tag) => item.tags.includes(tag))
      : accepts.tags.some((tag) => item.tags.includes(tag));
    if (!matches) return false;
  }
  if (accepts.requiresSet === true && item.set === null) {
    return false;
  }
  return true;
}

function hasCompleteSet(state: ShopState, item: Item, data: ShopData): boolean {
  if (item.set === null) return false;
  const setItemIds = [...data.itemsById.values()]
    .filter((candidate) => candidate.set === item.set)
    .map((candidate) => candidate.id);
  const visibleIds = new Set([...state.stock, ...state.showcase]);
  return setItemIds.every((itemId) => visibleIds.has(itemId));
}

function getSetBonusMultiplier(state: ShopState, item: Item, customer: Customer, data: ShopData): number {
  if (!customer.setBonus || !hasCompleteSet(state, item, data)) {
    return data.shop.neutralMultiplier;
  }
  return customer.setBonus.multiplier;
}

function calculateCeiling(
  state: ShopState,
  item: Item,
  customer: Customer,
  variation: number,
  data: ShopData,
): number {
  // Ouro é sempre inteiro: o teto (e a contraproposta) é arredondado para baixo.
  return Math.floor(
    item.baseValue *
    customer.priceMultiplier *
    getEventModifier(state, item, data) *
    getSetBonusMultiplier(state, item, customer, data) *
    variation
  );
}

function rollVariation(rng: ReturnType<typeof createRng>, config: ShopConfig): number {
  return config.ceilingVariation.min +
    rng.next() * (config.ceilingVariation.max - config.ceilingVariation.min);
}

export function classifyReaction(
  price: number,
  ceiling: number,
  config: ShopConfig,
): ShopReactionKind {
  const ratio = price / ceiling;
  if (ratio > config.reactionThresholds.hagglingMax) return 'too_expensive';
  if (ratio > config.reactionThresholds.satisfiedMax) return 'haggling';
  if (ratio >= config.reactionThresholds.instantBuyMax) return 'satisfied';
  return 'instant_buy';
}

export const classifyPriceReaction = classifyReaction;

function makeInteraction(
  customerId: string,
  itemId: string | null,
  reaction: ShopReactionKind,
  message: string,
  price: number | null,
  ceiling: number | null,
  counterOffer: number | null,
  paid: number,
  accepted: boolean,
): ShopInteraction {
  return {
    customerId,
    itemId,
    reaction,
    message,
    price,
    ceiling,
    counterOffer,
    paid,
    accepted,
  };
}

function sellItem(
  state: ShopState,
  itemId: string,
  interaction: ShopInteraction,
): ShopActionResult {
  if (!state.showcase.includes(itemId)) {
    return { ok: false, state, reason: 'item_not_in_showcase' };
  }
  const soldState: ShopState = {
    ...state,
    showcase: withoutOne(state.showcase, itemId),
    prices: clonePrices(state.prices),
    goldEarned: state.goldEarned + interaction.paid,
    soldItemIds: [...state.soldItemIds, itemId],
    lastInteraction: interaction,
  };
  return { ok: true, state: advanceCustomer(soldState), interaction };
}

export function startShop(seed: number, profile: ProfileState, data: ShopData): ShopState {
  validateShopData(data);
  const rng = createRng(seed);
  const event = data.shop.events.length > 0 ? rng.pick(data.shop.events) : undefined;
  const customerCount = rng.int(data.shop.customerCount.min, data.shop.customerCount.max);
  const customerQueue: string[] = [];
  for (let index = 0; index < customerCount; index += 1) {
    customerQueue.push(drawWeightedCustomer(rng, data));
  }

  const stock = [...profile.stock];
  const prices: Record<string, number> = {};
  for (const itemId of stock) {
    const item = getItem(data, itemId);
    if (!item) throw new Error(`Item de estoque desconhecido: "${itemId}".`);
    prices[itemId] = item.baseValue;
  }

  return {
    seed,
    rngState: rng.getState(),
    stock,
    showcase: [],
    prices,
    customerQueue,
    currentCustomerId: customerQueue[0] ?? null,
    activeEventId: event?.id ?? null,
    goldEarned: 0,
    soldItemIds: [],
    showcaseSize: profile.showcaseSlots ?? data.shop.showcaseSize,
    phase: customerQueue.length > 0 ? 'selling' : 'finished',
    pendingHaggle: null,
    lastInteraction: null,
  };
}

export function placeItem(shop: ShopState, itemId: string, data: ShopData): ShopActionResult {
  if (shop.phase !== 'selling') return { ok: false, state: shop, reason: 'wrong_phase' };
  if (!getItem(data, itemId)) return { ok: false, state: shop, reason: 'unknown_item' };
  if (!shop.stock.includes(itemId)) return { ok: false, state: shop, reason: 'item_not_in_stock' };
  if (shop.showcase.length >= getShowcaseSize(shop, data)) {
    return { ok: false, state: shop, reason: 'showcase_full' };
  }
  return {
    ok: true,
    state: {
      ...shop,
      stock: withoutOne(shop.stock, itemId),
      showcase: [...shop.showcase, itemId],
      prices: clonePrices(shop.prices),
    },
  };
}

export function removeItem(shop: ShopState, itemId: string): ShopActionResult {
  if (shop.phase !== 'selling') return { ok: false, state: shop, reason: 'wrong_phase' };
  if (!shop.showcase.includes(itemId)) {
    return { ok: false, state: shop, reason: 'item_not_in_showcase' };
  }
  return {
    ok: true,
    state: {
      ...shop,
      stock: [...shop.stock, itemId],
      showcase: withoutOne(shop.showcase, itemId),
      prices: clonePrices(shop.prices),
    },
  };
}

export function setPrice(
  shop: ShopState,
  itemId: string,
  price: number,
  data: ShopData,
): ShopActionResult {
  if (shop.phase !== 'selling') return { ok: false, state: shop, reason: 'wrong_phase' };
  const item = getItem(data, itemId);
  if (!item) return { ok: false, state: shop, reason: 'unknown_item' };
  if (!shop.showcase.includes(itemId)) {
    return { ok: false, state: shop, reason: 'item_not_in_showcase' };
  }
  const { minMultiplier, maxMultiplier, step } = data.shop.priceRange;
  const minPrice = item.baseValue * minMultiplier;
  const maxPrice = item.baseValue * maxMultiplier;
  const stepRemainder = price % step;
  const isStepAligned = Math.abs(stepRemainder) <= Number.EPSILON ||
    Math.abs(stepRemainder - step) <= Number.EPSILON;
  if (!Number.isFinite(price) || price < minPrice || price > maxPrice || !isStepAligned) {
    return { ok: false, state: shop, reason: 'invalid_price' };
  }
  return {
    ok: true,
    state: {
      ...shop,
      prices: { ...shop.prices, [itemId]: price },
    },
  };
}

export function previewPriceCeiling(shop: ShopState, itemId: string, data: ShopData): number | null {
  if (shop.phase !== 'selling' || shop.pendingHaggle !== null) return null;
  const item = getItem(data, itemId);
  const customer = getCustomer(data, shop.currentCustomerId);
  if (!item || !customer || !shop.showcase.includes(itemId) || !itemIsAccepted(item, customer, data.shop)) {
    return null;
  }
  const rng = restoreRng(shop.rngState);
  return calculateCeiling(shop, item, customer, rollVariation(rng, data.shop), data);
}

export function serveCustomer(shop: ShopState, itemId: string, data: ShopData): ShopActionResult {
  if (shop.phase !== 'selling') return { ok: false, state: shop, reason: 'wrong_phase' };
  if (shop.currentCustomerId === null) return { ok: false, state: shop, reason: 'no_customer' };
  if (shop.pendingHaggle !== null) {
    return { ok: false, state: shop, reason: 'invalid_customer_action' };
  }
  const item = getItem(data, itemId);
  const customer = getCustomer(data, shop.currentCustomerId);
  if (!item) return { ok: false, state: shop, reason: 'unknown_item' };
  if (!shop.showcase.includes(itemId)) {
    return { ok: false, state: shop, reason: 'item_not_in_showcase' };
  }
  if (!customer) return { ok: false, state: shop, reason: 'no_customer' };

  if (!itemIsAccepted(item, customer, data.shop)) {
    const interaction = makeInteraction(
      customer.id,
      item.id,
      'rejected',
      data.shop.rejectionText,
      shop.prices[item.id] ?? item.baseValue,
      null,
      null,
      0,
      false,
    );
    const next = advanceCustomer({ ...shop, lastInteraction: interaction });
    return { ok: true, state: next, interaction };
  }

  const rng = restoreRng(shop.rngState);
  const price = shop.prices[item.id] ?? item.baseValue;
  const ceiling = calculateCeiling(shop, item, customer, rollVariation(rng, data.shop), data);
  const reaction = classifyReaction(price, ceiling, data.shop);
  const nextRngState = rng.getState();

  if (reaction === 'haggling') {
    const interaction = makeInteraction(
      customer.id,
      item.id,
      reaction,
      data.shop.reactionText[reaction],
      price,
      ceiling,
      ceiling,
      0,
      false,
    );
    return {
      ok: true,
      state: {
        ...shop,
        rngState: nextRngState,
        pendingHaggle: {
          customerId: customer.id,
          itemId: item.id,
          price,
          ceiling,
          counterOffer: ceiling,
        },
        lastInteraction: interaction,
      },
      interaction,
    };
  }

  const satisfiedHaggle =
    reaction === 'satisfied' && customer.haggleInSatisfiedBand !== undefined;
  if (satisfiedHaggle) {
    const counterOffer = Math.floor(
      price * (1 - customer.haggleInSatisfiedBand!.discount),
    );
    // Para o jogador é uma pechincha: mesmo balão e mesmo fluxo de aceitar/recusar.
    const interaction = makeInteraction(
      customer.id,
      item.id,
      'haggling',
      data.shop.reactionText.haggling,
      price,
      ceiling,
      counterOffer,
      0,
      false,
    );
    return {
      ok: true,
      state: {
        ...shop,
        rngState: nextRngState,
        pendingHaggle: {
          customerId: customer.id,
          itemId: item.id,
          price,
          ceiling,
          counterOffer,
        },
        lastInteraction: interaction,
      },
      interaction,
    };
  }

  const interaction = makeInteraction(
    customer.id,
    item.id,
    reaction,
    data.shop.reactionText[reaction],
    price,
    ceiling,
    null,
    reaction === 'satisfied' || reaction === 'instant_buy' ? price : 0,
    reaction === 'satisfied' || reaction === 'instant_buy',
  );
  const result = reaction === 'too_expensive'
    ? { ok: true as const, state: advanceCustomer({ ...shop, rngState: nextRngState, lastInteraction: interaction }), interaction }
    : sellItem({ ...shop, rngState: nextRngState }, item.id, interaction);
  return result;
}

export function resolveHaggle(shop: ShopState, accept: boolean, data: ShopData): ShopActionResult {
  if (shop.phase !== 'selling' || shop.pendingHaggle === null) {
    return { ok: false, state: shop, reason: 'invalid_customer_action' };
  }
  const pending = shop.pendingHaggle;
  const customer = getCustomer(data, pending.customerId);
  if (!customer || shop.currentCustomerId !== pending.customerId) {
    return { ok: false, state: shop, reason: 'invalid_customer_action' };
  }
  const interaction = makeInteraction(
    pending.customerId,
    pending.itemId,
    'haggling',
    accept ? data.shop.reactionText.haggling : data.shop.counterRefusalText,
    pending.price,
    pending.ceiling,
    pending.counterOffer,
    accept ? pending.counterOffer : 0,
    accept,
  );
  if (!accept) {
    return { ok: true, state: advanceCustomer({ ...shop, lastInteraction: interaction }), interaction };
  }
  return sellItem({ ...shop, lastInteraction: interaction }, pending.itemId, interaction);
}

export function acceptCounteroffer(shop: ShopState, data: ShopData): ShopActionResult {
  return resolveHaggle(shop, true, data);
}

export function refuseCounteroffer(shop: ShopState, data: ShopData): ShopActionResult {
  return resolveHaggle(shop, false, data);
}

export function finishShop(shop: ShopState): ShopResult {
  return {
    stock: [...shop.stock, ...shop.showcase],
    goldEarned: shop.goldEarned,
    soldItemIds: [...shop.soldItemIds],
  };
}

export function getActiveEvent(shop: ShopState, data: ShopData): DemandEvent | null {
  return getEvent(data, shop.activeEventId) ?? null;
}

export function getCurrentCustomer(shop: ShopState, data: ShopData): Customer | null {
  return getCustomer(data, shop.currentCustomerId) ?? null;
}

export function isItemAccepted(item: Item, customer: Customer, data: ShopData): boolean {
  return itemIsAccepted(item, customer, data.shop);
}

export function isGameDataWithShop(data: GameDataWithShop): ShopData {
  return {
    itemsById: data.itemsById,
    customers: data.customers,
    shop: data.shop,
  };
}
