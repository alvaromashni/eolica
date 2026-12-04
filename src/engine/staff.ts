import type { CityState, CityViewState } from './city';
import type { ProfileState } from './profile';
import { getShowcaseSize, placeItem } from './shop';
import type { ShopState } from './shop';
import type {
  CityData,
  Item,
  ShopData,
  StaffBetweenRunsReport,
  StaffConfig,
  StaffLevelConfig,
  StaffMemberConfig,
} from './types';

export type StaffFailureReason =
  | 'wrong_phase'
  | 'unknown_staff'
  | 'staff_maxed'
  | 'not_enough_gold';

export type StaffActionResult =
  | { ok: true; state: CityViewState }
  | { ok: false; state: CityViewState; reason: StaffFailureReason };

export interface ApplyStaffOutput {
  profile: ProfileState;
  report: StaffBetweenRunsReport;
}

function cloneProfileState(profile: ProfileState): ProfileState {
  const next: ProfileState = {
    deck: [...profile.deck],
    gold: profile.gold,
    stock: [...profile.stock],
    backpackSlots: profile.backpackSlots,
  };
  if (profile.showcaseSlots !== undefined) next.showcaseSlots = profile.showcaseSlots;
  if (profile.unlockedDungeons !== undefined) next.unlockedDungeons = [...profile.unlockedDungeons];
  if (profile.upgradeLevels !== undefined) next.upgradeLevels = { ...profile.upgradeLevels };
  if (profile.staffLevels !== undefined) next.staffLevels = { ...profile.staffLevels };
  if (profile.defeatedBosses !== undefined) next.defeatedBosses = [...profile.defeatedBosses];
  if (profile.runsCompleted !== undefined) next.runsCompleted = profile.runsCompleted;
  if (profile.runsLost !== undefined) next.runsLost = profile.runsLost;
  if (profile.gameCompleted !== undefined) next.gameCompleted = profile.gameCompleted;
  if (profile.lastAppliedRunKey !== undefined) next.lastAppliedRunKey = profile.lastAppliedRunKey;
  return next;
}

function cloneCityState(city: CityState): CityState {
  return {
    screen: city.screen,
    openMenu: city.openMenu,
    lastRunSummary: city.lastRunSummary
      ? {
          ...city.lastRunSummary,
          equippedCardIds: [...city.lastRunSummary.equippedCardIds],
          soldItemIds: [...city.lastRunSummary.soldItemIds],
          unlockedDungeonIds: [...city.lastRunSummary.unlockedDungeonIds],
          ...(city.lastRunSummary.staffReport
            ? {
                staffReport: {
                  ...city.lastRunSummary.staffReport,
                  soldItemIds: [...city.lastRunSummary.staffReport.soldItemIds],
                },
              }
            : {}),
        }
      : null,
    lastShopResult: city.lastShopResult
      ? {
          goldEarned: city.lastShopResult.goldEarned,
          soldItemIds: [...city.lastShopResult.soldItemIds],
        }
      : null,
    newlyUnlockedDungeons: [...city.newlyUnlockedDungeons],
  };
}

export function getStaffLevel(profile: ProfileState, staffId: string): number {
  return profile.staffLevels?.[staffId] ?? 0;
}

export function getCurrentStaffLevelConfig(
  profile: ProfileState,
  member: StaffMemberConfig,
): StaffLevelConfig | null {
  const level = getStaffLevel(profile, member.id);
  if (level <= 0) return null;
  const sorted = [...member.levels].sort((a, b) => a.level - b.level);
  let matched: StaffLevelConfig | null = null;
  for (const entry of sorted) {
    if (entry.level <= level) {
      matched = entry;
    }
  }
  return matched;
}

export function getNextStaffLevel(
  profile: ProfileState,
  member: StaffMemberConfig,
): StaffLevelConfig | null {
  const level = getStaffLevel(profile, member.id);
  return (
    [...member.levels]
      .sort((a, b) => a.level - b.level)
      .find((candidate) => candidate.level > level) ?? null
  );
}

export function hireOrUpgradeStaff(
  profile: ProfileState,
  city: CityState,
  staffId: string,
  data: Pick<CityData, 'staff'>,
): StaffActionResult {
  const view = (p: ProfileState, c: CityState): CityViewState => ({
    profile: cloneProfileState(p),
    city: cloneCityState(c),
  });

  if (city.openMenu !== 'upgrades') {
    return { ok: false, state: view(profile, city), reason: 'wrong_phase' };
  }
  const member = data.staff?.staff.find((candidate) => candidate.id === staffId);
  if (!member) {
    return { ok: false, state: view(profile, city), reason: 'unknown_staff' };
  }
  const next = getNextStaffLevel(profile, member);
  if (!next) {
    return { ok: false, state: view(profile, city), reason: 'staff_maxed' };
  }
  if (profile.gold < next.cost) {
    return { ok: false, state: view(profile, city), reason: 'not_enough_gold' };
  }

  const nextProfile = cloneProfileState(profile);
  nextProfile.gold -= next.cost;
  nextProfile.staffLevels = {
    ...(nextProfile.staffLevels ?? {}),
    [member.id]: next.level,
  };
  return { ok: true, state: view(nextProfile, city) };
}

export function applyStaffBetweenRuns(
  profile: ProfileState,
  data: { itemsById: ReadonlyMap<string, Item>; staff?: StaffConfig },
): ApplyStaffOutput {
  const nextProfile = cloneProfileState(profile);
  const soldItemIds: string[] = [];
  let goldFromSales = 0;
  let passiveGold = 0;

  if (!data.staff) {
    return {
      profile: nextProfile,
      report: { soldItemIds, goldFromSales, passiveGold, totalGold: 0 },
    };
  }

  for (const member of data.staff.staff) {
    const levelConfig = getCurrentStaffLevelConfig(nextProfile, member);
    if (!levelConfig) continue;

    if (
      levelConfig.maxItemsPerRun !== undefined &&
      levelConfig.maxItemsPerRun > 0 &&
      levelConfig.allowedRarities !== undefined &&
      levelConfig.allowedRarities.length > 0 &&
      levelConfig.priceMultiplier !== undefined
    ) {
      const remainingStock: string[] = [];
      let soldCount = 0;
      for (const itemId of nextProfile.stock) {
        const item = data.itemsById.get(itemId);
        if (
          soldCount < levelConfig.maxItemsPerRun &&
          item !== undefined &&
          levelConfig.allowedRarities.includes(item.rarity)
        ) {
          soldItemIds.push(itemId);
          goldFromSales += Math.floor(item.baseValue * levelConfig.priceMultiplier);
          soldCount += 1;
        } else {
          remainingStock.push(itemId);
        }
      }
      nextProfile.stock = remainingStock;
    }

    if (levelConfig.passiveGoldPerRun !== undefined && levelConfig.passiveGoldPerRun > 0) {
      passiveGold += levelConfig.passiveGoldPerRun;
    }
  }

  const totalGold = goldFromSales + passiveGold;
  nextProfile.gold += totalGold;

  return {
    profile: nextProfile,
    report: {
      soldItemIds,
      goldFromSales,
      passiveGold,
      totalGold,
    },
  };
}

export function autoFillShowcase(
  shop: ShopState,
  profile: ProfileState,
  data: ShopData & { staff?: StaffConfig },
): ShopState {
  if (!data.staff || shop.phase !== 'selling') return shop;

  const hasAutoStock = data.staff.staff.some((member) => {
    const levelConfig = getCurrentStaffLevelConfig(profile, member);
    return levelConfig?.autoStockShowcase === true;
  });
  if (!hasAutoStock) return shop;

  const limit = getShowcaseSize(shop, data);
  if (shop.showcase.length >= limit || shop.stock.length === 0) {
    return shop;
  }

  const sortedCandidates = [...shop.stock].sort((aId, bId) => {
    const aValue = data.itemsById.get(aId)?.baseValue ?? 0;
    const bValue = data.itemsById.get(bId)?.baseValue ?? 0;
    if (bValue !== aValue) return bValue - aValue;
    return aId < bId ? -1 : aId > bId ? 1 : 0;
  });

  let current = shop;
  for (const itemId of sortedCandidates) {
    if (current.showcase.length >= limit) break;
    const placed = placeItem(current, itemId, data);
    if (placed.ok) {
      current = placed.state;
    } else if (placed.reason === 'showcase_full' || placed.reason === 'wrong_phase') {
      break;
    }
  }
  return current;
}
