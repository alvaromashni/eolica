import { createCityState } from './city';
import type { CityState } from './city';
import type { ProfileState } from './profile';
import type { RunState } from './run';
import type { ShopState } from './shop';
import type { CityData, Customer, ShopConfig } from './types';

export interface SaveConfig {
  key: string;
  version: number;
}

export interface SaveSnapshot {
  profile: ProfileState;
  city: CityState;
  shop: ShopState | null;
  shopSlots?: Array<string | null> | null;
  run: RunState | null;
}

export interface SaveEnvelope extends SaveSnapshot {
  version: number;
}

export interface SaveReferenceData extends CityData {
  customers: readonly Customer[];
  shop: ShopConfig;
}

export type SaveFailureReason =
  | 'invalid_json'
  | 'missing_version'
  | 'unknown_version'
  | 'invalid_shape'
  | 'invalid_reference';

export type SaveRestoreResult =
  | { ok: true; snapshot: SaveSnapshot; envelope: SaveEnvelope; migrated: boolean }
  | { ok: false; reason: SaveFailureReason; message: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((entry) => typeof entry === 'string');
}

function isFiniteInteger(value: unknown, minimum = Number.NEGATIVE_INFINITY): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= minimum;
}

function validCardIds(ids: readonly string[], data: SaveReferenceData): boolean {
  return ids.every((id) => data.cardsById.has(id));
}

function validItemIds(ids: readonly string[], data: SaveReferenceData): boolean {
  return ids.every((id) => data.itemsById.has(id));
}

function validProfile(profile: unknown, data: SaveReferenceData): profile is ProfileState {
  if (!isRecord(profile)) return false;
  if (!isStringArray(profile.deck) || !validCardIds(profile.deck, data)) return false;
  if (!isStringArray(profile.stock) || !validItemIds(profile.stock, data)) return false;
  if (!isFiniteInteger(profile.gold, 0) || !isFiniteInteger(profile.backpackSlots, 0)) return false;
  if (profile.showcaseSlots !== undefined && !isFiniteInteger(profile.showcaseSlots, 0)) return false;
  if (profile.unlockedDungeons !== undefined) {
    if (!isStringArray(profile.unlockedDungeons)) return false;
    if (!profile.unlockedDungeons.every((id) => data.dungeonsById.has(id))) return false;
  }
  if (profile.upgradeLevels !== undefined) {
    if (!isRecord(profile.upgradeLevels)) return false;
    if (!Object.values(profile.upgradeLevels).every((level) => isFiniteInteger(level, 0))) return false;
  }
  if (profile.staffLevels !== undefined) {
    if (!isRecord(profile.staffLevels)) return false;
    const validStaff = data.staff
      ? new Map(data.staff.staff.map((member) => [member.id, member]))
      : null;
    for (const [staffId, level] of Object.entries(profile.staffLevels)) {
      if (!isFiniteInteger(level, 1)) return false;
      if (validStaff) {
        const member = validStaff.get(staffId);
        if (!member) return false;
        const maxLevel = member.levels.reduce((max, entry) => Math.max(max, entry.level), 0);
        if (level > maxLevel) return false;
      }
    }
  }
  if (profile.defeatedBosses !== undefined) {
    if (!isStringArray(profile.defeatedBosses)) return false;
    if (!profile.defeatedBosses.every((id) => data.dungeonsById.has(id))) return false;
  }
  if (profile.runsCompleted !== undefined && !isFiniteInteger(profile.runsCompleted, 0)) return false;
  if (profile.runsLost !== undefined && !isFiniteInteger(profile.runsLost, 0)) return false;
  if (profile.gameCompleted !== undefined && typeof profile.gameCompleted !== 'boolean') return false;
  if (profile.lastAppliedRunKey !== undefined && typeof profile.lastAppliedRunKey !== 'string') return false;
  return true;
}

function validCity(city: unknown, data: SaveReferenceData): city is CityState {
  if (!isRecord(city)) return false;
  const screens = new Set(['city', 'blacksmith', 'mage_tower', 'upgrades', 'gate']);
  const menus = new Set(['blacksmith', 'mage_tower', 'upgrades', 'gate']);
  if (typeof city.screen !== 'string' || !screens.has(city.screen)) return false;
  if (city.openMenu !== null && (typeof city.openMenu !== 'string' || !menus.has(city.openMenu))) {
    return false;
  }
  if (city.screen === 'city' && city.openMenu !== null) return false;
  if (city.screen !== 'city' && city.openMenu !== city.screen) return false;
  if (!isStringArray(city.newlyUnlockedDungeons) || !city.newlyUnlockedDungeons.every((id) => data.dungeonsById.has(id))) {
    return false;
  }
  if (city.lastRunSummary !== null) {
    const summary = city.lastRunSummary;
    if (!isRecord(summary)) return false;
    if (summary.outcome !== 'victory' && summary.outcome !== 'defeat') return false;
    if (!isFiniteInteger(summary.goldEarned, 0)) return false;
    if (!isStringArray(summary.equippedCardIds) || !validCardIds(summary.equippedCardIds, data)) return false;
    if (!isStringArray(summary.soldItemIds) || !validItemIds(summary.soldItemIds, data)) return false;
    if (!isStringArray(summary.unlockedDungeonIds) || !summary.unlockedDungeonIds.every((id) => data.dungeonsById.has(id))) {
      return false;
    }
    if (summary.staffReport !== undefined) {
      const report = summary.staffReport;
      if (!isRecord(report)) return false;
      if (!isStringArray(report.soldItemIds) || !validItemIds(report.soldItemIds, data)) return false;
      if (
        !isFiniteInteger(report.goldFromSales, 0) ||
        !isFiniteInteger(report.passiveGold, 0) ||
        !isFiniteInteger(report.totalGold, 0)
      ) {
        return false;
      }
    }
  }
  if (city.lastShopResult !== null) {
    const result = city.lastShopResult;
    if (!isRecord(result) || !isFiniteInteger(result.goldEarned, 0)) return false;
    if (!isStringArray(result.soldItemIds) || !validItemIds(result.soldItemIds, data)) return false;
  }
  return true;
}

function validShop(shop: unknown, data: SaveReferenceData): shop is ShopState {
  if (!isRecord(shop)) return false;
  if (!isFiniteInteger(shop.seed) || !isFiniteInteger(shop.rngState)) return false;
  if (!isStringArray(shop.stock) || !validItemIds(shop.stock, data)) return false;
  if (!isStringArray(shop.showcase) || !validItemIds(shop.showcase, data)) return false;
  if (!isRecord(shop.prices) || !Object.values(shop.prices).every((price) => typeof price === 'number' && Number.isFinite(price))) return false;
  if (!isStringArray(shop.customerQueue)) return false;
  const customerIds = new Set(data.customers.map((customer) => customer.id));
  if (!shop.customerQueue.every((id) => customerIds.has(id))) return false;
  if (shop.currentCustomerId !== null && (typeof shop.currentCustomerId !== 'string' || !customerIds.has(shop.currentCustomerId))) return false;
  if (shop.phase !== 'selling' && shop.phase !== 'finished') return false;
  if (!isFiniteInteger(shop.goldEarned, 0) || !isStringArray(shop.soldItemIds) || !validItemIds(shop.soldItemIds, data)) return false;
  if (shop.showcaseSize !== undefined && !isFiniteInteger(shop.showcaseSize, 0)) return false;
  if (shop.pendingHaggle !== null) {
    const pending = shop.pendingHaggle;
    if (!isRecord(pending) || typeof pending.customerId !== 'string' || !customerIds.has(pending.customerId)) return false;
    if (typeof pending.itemId !== 'string' || !data.itemsById.has(pending.itemId)) return false;
    if (![pending.price, pending.ceiling, pending.counterOffer].every((value) => typeof value === 'number' && Number.isFinite(value))) return false;
  }
  if (shop.lastInteraction !== null && !isRecord(shop.lastInteraction)) return false;
  return true;
}

function validCombat(combat: unknown, data: SaveReferenceData): boolean {
  if (!isRecord(combat)) return false;
  if (!isFiniteInteger(combat.turn, 1) || !isFiniteInteger(combat.rngState)) return false;
  if (combat.outcome !== 'ongoing' && combat.outcome !== 'victory' && combat.outcome !== 'defeat') return false;
  if (!isFiniteInteger(combat.goldReward, 0)) return false;
  const player = combat.player;
  if (!isRecord(player) || !isFiniteInteger(player.hp, 0) || !isFiniteInteger(player.maxHp, 1)) return false;
  const cardPiles = [combat.drawPile, combat.hand, combat.discardPile];
  if (!cardPiles.every((pile) => Array.isArray(pile))) return false;
  for (const pile of cardPiles) {
    if (!pile.every((card) => isRecord(card) && typeof card.uid === 'string' && typeof card.cardId === 'string' && data.cardsById.has(card.cardId))) return false;
  }
  if (!Array.isArray(combat.enemies)) return false;
  return combat.enemies.every((enemy) => isRecord(enemy) && typeof enemy.enemyId === 'string' && data.enemiesById.has(enemy.enemyId) && typeof enemy.uid === 'string' && isFiniteInteger(enemy.hp, 0) && isFiniteInteger(enemy.maxHp, 1));
}

function validRun(run: unknown, data: SaveReferenceData): run is RunState {
  if (!isRecord(run)) return false;
  if (!isFiniteInteger(run.seed) || !isFiniteInteger(run.rngState)) return false;
  if (typeof run.dungeonId !== 'string' || !data.dungeonsById.has(run.dungeonId)) return false;
  if (!isRecord(run.map) || run.map.dungeonId !== run.dungeonId || !Array.isArray(run.map.nodes)) return false;
  if (!isStringArray(run.completedNodeIds) || !isStringArray(run.deck) || !validCardIds(run.deck, data)) return false;
  if (!isFiniteInteger(run.hp, 0) || !isFiniteInteger(run.maxHp, 1) || !isFiniteInteger(run.gold, 0)) return false;
  if (!isRecord(run.backpack) || !isFiniteInteger(run.backpack.capacity, 0) || !isStringArray(run.backpack.items) || !validItemIds(run.backpack.items, data)) return false;
  if (!isStringArray(run.lootDecisions) || !run.lootDecisions.every((decision) => decision === 'sell' || decision === 'equip')) return false;
  const phases = new Set(['map', 'combat', 'reward', 'campfire', 'event', 'chest', 'backpack_full', 'loot', 'victory', 'defeat']);
  if (typeof run.phase !== 'string' || !phases.has(run.phase)) return false;
  if (run.pending === null) return true;
  if (!isRecord(run.pending) || typeof run.pending.kind !== 'string') return false;
  if (run.pending.kind === 'combat') {
    return validCombat(run.pending.combat, data) && Array.isArray(run.pending.initialEvents);
  }
  if (run.pending.kind === 'reward') {
    return isStringArray(run.pending.cardIds) && validCardIds(run.pending.cardIds, data) && (run.pending.pendingDropItemId === null || (typeof run.pending.pendingDropItemId === 'string' && data.itemsById.has(run.pending.pendingDropItemId)));
  }
  if (run.pending.kind === 'event') {
    const eventId = run.pending.eventId;
    return typeof eventId === 'string' && data.events.some((event) => event.id === eventId);
  }
  if (run.pending.kind === 'chest') return isFiniteInteger(run.pending.gold, 0) && (run.pending.itemId === null || (typeof run.pending.itemId === 'string' && data.itemsById.has(run.pending.itemId)));
  if (run.pending.kind === 'backpack_full') return typeof run.pending.itemId === 'string' && data.itemsById.has(run.pending.itemId) && (run.pending.returnTo === 'map' || run.pending.returnTo === 'loot');
  if (run.pending.kind === 'campfire') return isFiniteInteger(run.pending.healAmount, 0);
  return run.pending.kind === 'loot';
}

function validShopSlots(slots: unknown, data: SaveReferenceData): boolean {
  if (slots === undefined || slots === null) return true;
  if (!Array.isArray(slots) || slots.length !== 9) return false;
  return slots.every(
    (entry) => entry === null || (typeof entry === 'string' && data.itemsById.has(entry)),
  );
}

export function validateSaveEnvelope(
  envelope: unknown,
  data: SaveReferenceData,
  config: SaveConfig,
): envelope is SaveEnvelope {
  if (!isRecord(envelope) || envelope.version !== config.version) return false;
  return validProfile(envelope.profile, data) && validCity(envelope.city, data) &&
    (envelope.shop === null || validShop(envelope.shop, data)) &&
    validShopSlots(envelope.shopSlots, data) &&
    (envelope.run === null || validRun(envelope.run, data));
}

export function migrateSaveVersion(
  value: unknown,
  config: SaveConfig,
): { value: unknown; migrated: boolean } | null {
  if (!isRecord(value) || !isFiniteInteger(value.version)) return null;
  if (value.version === config.version) return { value, migrated: false };
  const previousVersion = config.version - 1;
  if (value.version !== previousVersion) return null;

  const profile = isRecord(value.profile) ? value.profile : null;
  if (!profile) return null;

  const rawCity = isRecord(value.city) ? value.city : null;
  const migratedCity = rawCity
    ? {
        ...rawCity,
        newlyUnlockedDungeons: isStringArray(rawCity.newlyUnlockedDungeons)
          ? rawCity.newlyUnlockedDungeons
          : [],
        lastRunSummary: isRecord(rawCity.lastRunSummary)
          ? {
              ...rawCity.lastRunSummary,
              unlockedDungeonIds: isStringArray(rawCity.lastRunSummary.unlockedDungeonIds)
                ? rawCity.lastRunSummary.unlockedDungeonIds
                : [],
            }
          : null,
      }
    : createCityState();

  return {
    migrated: true,
    value: {
      version: config.version,
      profile: {
        ...profile,
        stock: isStringArray(profile.stock) ? profile.stock : [],
        defeatedBosses: isStringArray(profile.defeatedBosses) ? profile.defeatedBosses : [],
        runsCompleted: isFiniteInteger(profile.runsCompleted, 0) ? profile.runsCompleted : 0,
        runsLost: isFiniteInteger(profile.runsLost, 0) ? profile.runsLost : 0,
      },
      city: migratedCity,
      shop: value.shop ?? null,
      run: value.run ?? null,
    },
  };
}

export function restoreSave(
  raw: string,
  data: SaveReferenceData,
  config: SaveConfig,
): SaveRestoreResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw) as unknown;
  } catch {
    return { ok: false, reason: 'invalid_json', message: 'O save não contém JSON válido.' };
  }
  if (!isRecord(parsed) || parsed.version === undefined) {
    return { ok: false, reason: 'missing_version', message: 'O save não informa uma versão.' };
  }
  const migrated = migrateSaveVersion(parsed, config);
  if (!migrated) {
    return { ok: false, reason: 'unknown_version', message: 'A versão do save não é conhecida.' };
  }
  if (!validateSaveEnvelope(migrated.value, data, config)) {
    return { ok: false, reason: 'invalid_reference', message: 'O save referencia dados inexistentes ou está incompleto.' };
  }
  const envelope = migrated.value;
  return {
    ok: true,
    envelope,
    migrated: migrated.migrated,
    snapshot: {
      profile: envelope.profile,
      city: envelope.city,
      shop: envelope.shop,
      ...(envelope.shopSlots !== undefined ? { shopSlots: envelope.shopSlots } : {}),
      run: envelope.run,
    },
  };
}

export const parseSave = restoreSave;

export function serializeSave(
  snapshot: SaveSnapshot,
  data: SaveReferenceData,
  config: SaveConfig,
): string {
  const envelope: SaveEnvelope = { version: config.version, ...snapshot };
  if (!validateSaveEnvelope(envelope, data, config)) {
    throw new Error('Não foi possível serializar um save inválido.');
  }
  return JSON.stringify(envelope);
}
