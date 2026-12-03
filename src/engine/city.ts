import { startRun } from './run';
import type { RunState } from './run';
import { cloneProfile } from './profile';
import type { ProfileState, RunResultSummary } from './profile';
import type { ShopResult } from './shop';
import type {
  Card,
  CityConfig,
  CityData,
  CityDungeonUnlock,
  CityUpgrade,
  CityUpgradeLevel,
  Dungeon,
} from './types';

export type CityMenu = 'blacksmith' | 'mage_tower' | 'upgrades' | 'gate';
export type CityScreen = 'city' | CityMenu;

export interface CityState {
  screen: CityScreen;
  openMenu: CityMenu | null;
  lastRunSummary: RunResultSummary | null;
  lastShopResult: Pick<ShopResult, 'goldEarned' | 'soldItemIds'> | null;
}

export interface CityViewState {
  profile: ProfileState;
  city: CityState;
}

export type CityFailureReason =
  | 'wrong_phase'
  | 'unknown_card'
  | 'card_not_available'
  | 'not_enough_gold'
  | 'card_not_in_deck'
  | 'minimum_deck_size'
  | 'unknown_upgrade'
  | 'upgrade_maxed'
  | 'unknown_dungeon'
  | 'dungeon_locked'
  | 'already_unlocked'
  | 'invalid_city_data';

export type CityActionResult =
  | { ok: true; state: CityViewState }
  | { ok: false; state: CityViewState; reason: CityFailureReason };

export type StartDungeonResult =
  | { ok: true; profile: ProfileState; city: CityState; run: RunState }
  | { ok: false; state: CityViewState; reason: CityFailureReason };

function cloneCity(city: CityState): CityState {
  return {
    screen: city.screen,
    openMenu: city.openMenu,
    lastRunSummary: city.lastRunSummary
      ? {
          ...city.lastRunSummary,
          equippedCardIds: [...city.lastRunSummary.equippedCardIds],
          soldItemIds: [...city.lastRunSummary.soldItemIds],
        }
      : null,
    lastShopResult: city.lastShopResult
      ? {
          goldEarned: city.lastShopResult.goldEarned,
          soldItemIds: [...city.lastShopResult.soldItemIds],
        }
      : null,
  };
}

function view(profile: ProfileState, city: CityState): CityViewState {
  return { profile: cloneProfile(profile), city: cloneCity(city) };
}

function fail(
  profile: ProfileState,
  city: CityState,
  reason: CityFailureReason,
): CityActionResult {
  return { ok: false, state: view(profile, city), reason };
}

function cardOffer(
  offers: readonly { cardId: string; price: number }[],
  cardId: string,
): { cardId: string; price: number } | undefined {
  return offers.find((offer) => offer.cardId === cardId);
}

function currentUpgradeLevel(profile: ProfileState, upgrade: CityUpgrade): number {
  const explicit = profile.upgradeLevels?.[upgrade.id];
  if (explicit !== undefined) return explicit;

  const currentValue = upgrade.target === 'backpackSlots'
    ? profile.backpackSlots
    : profile.showcaseSlots;
  if (currentValue === undefined) return 0;
  return upgrade.levels
    .filter((level) => level.value === currentValue)
    .reduce((max, level) => Math.max(max, level.level), 0);
}

function nextUpgrade(
  profile: ProfileState,
  upgrade: CityUpgrade,
): CityUpgradeLevel | undefined {
  const level = currentUpgradeLevel(profile, upgrade);
  return [...upgrade.levels]
    .sort((a, b) => a.level - b.level)
    .find((candidate) => candidate.level > level);
}

function dungeonUnlock(
  dungeon: Dungeon,
  config: CityConfig,
): CityDungeonUnlock | undefined {
  if (dungeon.unlock === null) return undefined;
  return config.dungeonUnlocks[dungeon.unlock] ?? config.dungeonUnlocks[dungeon.id];
}

export function createCityState(): CityState {
  return {
    screen: 'city',
    openMenu: null,
    lastRunSummary: null,
    lastShopResult: null,
  };
}

export function recordRunSummary(
  city: CityState,
  summary: RunResultSummary,
  shopResult: Pick<ShopResult, 'goldEarned' | 'soldItemIds'> | null = null,
): CityState {
  return {
    ...cloneCity(city),
    screen: 'city',
    openMenu: null,
    lastRunSummary: {
      ...summary,
      equippedCardIds: [...summary.equippedCardIds],
      soldItemIds: [...summary.soldItemIds],
    },
    lastShopResult: shopResult
      ? { goldEarned: shopResult.goldEarned, soldItemIds: [...shopResult.soldItemIds] }
      : null,
  };
}

export function openCityMenu(city: CityState, menu: CityMenu): CityState {
  return {
    ...cloneCity(city),
    screen: menu,
    openMenu: menu,
  };
}

export function closeCityMenu(city: CityState): CityState {
  return {
    ...cloneCity(city),
    screen: 'city',
    openMenu: null,
  };
}

export function buyBlacksmithCard(
  profile: ProfileState,
  city: CityState,
  cardId: string,
  data: CityData,
): CityActionResult {
  if (city.openMenu !== 'blacksmith') return fail(profile, city, 'wrong_phase');
  const card = data.cardsById.get(cardId);
  if (!card) return fail(profile, city, 'unknown_card');
  const offer = cardOffer(data.city.blacksmith.offers, cardId);
  if (!offer) return fail(profile, city, 'card_not_available');
  if (profile.gold < offer.price) return fail(profile, city, 'not_enough_gold');

  const next = cloneProfile(profile);
  next.gold -= offer.price;
  next.deck.push(card.id);
  return { ok: true, state: view(next, city) };
}

export function buyMageCard(
  profile: ProfileState,
  city: CityState,
  cardId: string,
  data: CityData,
): CityActionResult {
  if (city.openMenu !== 'mage_tower') return fail(profile, city, 'wrong_phase');
  const card = data.cardsById.get(cardId);
  if (!card) return fail(profile, city, 'unknown_card');
  const offer = cardOffer(data.city.mageTower.offers, cardId);
  if (!offer) return fail(profile, city, 'card_not_available');
  if (profile.gold < offer.price) return fail(profile, city, 'not_enough_gold');

  const next = cloneProfile(profile);
  next.gold -= offer.price;
  next.deck.push(card.id);
  return { ok: true, state: view(next, city) };
}

export function removeMageCard(
  profile: ProfileState,
  city: CityState,
  cardId: string,
  data: CityData,
): CityActionResult {
  if (city.openMenu !== 'mage_tower') return fail(profile, city, 'wrong_phase');
  if (!data.cardsById.has(cardId)) return fail(profile, city, 'unknown_card');
  if (!profile.deck.includes(cardId)) return fail(profile, city, 'card_not_in_deck');
  if (profile.deck.length <= data.city.mageTower.minDeckSize) {
    return fail(profile, city, 'minimum_deck_size');
  }
  if (profile.gold < data.city.mageTower.removeCardCost) {
    return fail(profile, city, 'not_enough_gold');
  }

  const next = cloneProfile(profile);
  next.gold -= data.city.mageTower.removeCardCost;
  next.deck.splice(next.deck.indexOf(cardId), 1);
  return { ok: true, state: view(next, city) };
}

export function buyCityUpgrade(
  profile: ProfileState,
  city: CityState,
  upgradeId: string,
  data: CityData,
): CityActionResult {
  if (city.openMenu !== 'upgrades') return fail(profile, city, 'wrong_phase');
  const upgrade = data.city.upgrades.find((candidate) => candidate.id === upgradeId);
  if (!upgrade) return fail(profile, city, 'unknown_upgrade');
  const level = nextUpgrade(profile, upgrade);
  if (!level) return fail(profile, city, 'upgrade_maxed');
  if (profile.gold < level.cost) return fail(profile, city, 'not_enough_gold');

  const next = cloneProfile(profile);
  next.gold -= level.cost;
  if (upgrade.target === 'backpackSlots') {
    next.backpackSlots = level.value;
  } else {
    next.showcaseSlots = level.value;
  }
  next.upgradeLevels = { ...(next.upgradeLevels ?? {}), [upgrade.id]: level.level };
  return { ok: true, state: view(next, city) };
}

export function isDungeonUnlocked(
  profile: ProfileState,
  dungeon: Dungeon,
): boolean {
  return dungeon.unlock === null || (profile.unlockedDungeons ?? []).includes(dungeon.id);
}

export function unlockDungeon(
  profile: ProfileState,
  city: CityState,
  dungeonId: string,
  data: CityData,
): CityActionResult {
  if (city.openMenu !== 'gate') return fail(profile, city, 'wrong_phase');
  const dungeon = data.dungeonsById.get(dungeonId);
  if (!dungeon) return fail(profile, city, 'unknown_dungeon');
  if (isDungeonUnlocked(profile, dungeon)) return fail(profile, city, 'already_unlocked');
  const unlock = dungeonUnlock(dungeon, data.city);
  if (!unlock) return fail(profile, city, 'invalid_city_data');
  if (profile.gold < unlock.cost) return fail(profile, city, 'not_enough_gold');

  const next = cloneProfile(profile);
  next.gold -= unlock.cost;
  next.unlockedDungeons = [...(next.unlockedDungeons ?? []), dungeon.id];
  return { ok: true, state: view(next, city) };
}

export function startDungeonRun(
  profile: ProfileState,
  city: CityState,
  dungeonId: string,
  seed: number,
  data: CityData,
): StartDungeonResult {
  if (city.openMenu !== 'gate') {
    return { ok: false, state: view(profile, city), reason: 'wrong_phase' };
  }
  const dungeon = data.dungeonsById.get(dungeonId);
  if (!dungeon) {
    return { ok: false, state: view(profile, city), reason: 'unknown_dungeon' };
  }
  if (!isDungeonUnlocked(profile, dungeon)) {
    return { ok: false, state: view(profile, city), reason: 'dungeon_locked' };
  }

  return {
    ok: true,
    profile: cloneProfile(profile),
    city: closeCityMenu(city),
    run: startRun(seed, dungeonId, data, profile),
  };
}

export function validateCityData(data: CityData): void {
  const errors: string[] = [];
  const offerIds = [
    ...data.city.blacksmith.offers.map((offer) => offer.cardId),
    ...data.city.mageTower.offers.map((offer) => offer.cardId),
  ];
  for (const cardId of offerIds) {
    if (!data.cardsById.has(cardId)) errors.push(`Oferta referencia carta inexistente "${cardId}".`);
  }
  for (const offer of [
    ...data.city.blacksmith.offers,
    ...data.city.mageTower.offers,
  ]) {
    if (!Number.isFinite(offer.price) || offer.price < 0) {
      errors.push(`Preço inválido para a carta "${offer.cardId}".`);
    }
  }
  for (const offer of data.city.blacksmith.offers) {
    const card = data.cardsById.get(offer.cardId);
    if (card && card.type === 'skill') errors.push(`O Ferreiro não pode vender habilidade "${offer.cardId}".`);
  }
  for (const offer of data.city.mageTower.offers) {
    const card = data.cardsById.get(offer.cardId);
    if (card && card.type !== 'skill') errors.push(`A Torre do mago só pode vender habilidades, não "${offer.cardId}".`);
  }
  if (
    !Number.isFinite(data.city.mageTower.removeCardCost) ||
    data.city.mageTower.removeCardCost < 0 ||
    !Number.isInteger(data.city.mageTower.minDeckSize) ||
    data.city.mageTower.minDeckSize < 0
  ) {
    errors.push('Configuração inválida da torre do mago.');
  }
  for (const upgrade of data.city.upgrades) {
    if (upgrade.levels.length === 0) errors.push(`Melhoria sem níveis: "${upgrade.id}".`);
    for (const level of upgrade.levels) {
      if (!Number.isInteger(level.level) || level.level < 1 || level.value < 0 || level.cost < 0) {
        errors.push(`Nível inválido na melhoria "${upgrade.id}".`);
      }
    }
  }
  for (const dungeon of data.dungeonsById.values()) {
    if (dungeon.unlock !== null && !dungeonUnlock(dungeon, data.city)) {
      errors.push(`Dungeon "${dungeon.id}" não possui desbloqueio configurado.`);
    }
  }
  if (errors.length > 0) throw new Error(`Dados da cidade inválidos:\n${errors.join('\n')}`);
}

export function getCardOffers(
  data: CityData,
  building: 'blacksmith' | 'mage_tower',
): readonly { cardId: string; price: number }[] {
  return building === 'blacksmith' ? data.city.blacksmith.offers : data.city.mageTower.offers;
}

export function getNextCityUpgrade(
  profile: ProfileState,
  upgrade: CityUpgrade,
): CityUpgradeLevel | null {
  return nextUpgrade(profile, upgrade) ?? null;
}

export function getDungeonUnlockCost(
  dungeon: Dungeon,
  data: CityData,
): number | null {
  return dungeonUnlock(dungeon, data.city)?.cost ?? null;
}

export function getCard(data: CityData, cardId: string): Card | undefined {
  return data.cardsById.get(cardId);
}
