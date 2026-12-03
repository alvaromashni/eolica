import type { Card } from './types';

export const UPGRADE_SUFFIX = '+';

export type CardUpgradeFailureReason =
  | 'invalid_index'
  | 'unknown_card'
  | 'already_upgraded'
  | 'not_upgradable';

export type UpgradeDeckResult =
  | { ok: true; deck: string[]; upgradedCardId: string }
  | { ok: false; deck: string[]; reason: CardUpgradeFailureReason };

export function getUpgradedCardId(cardId: string): string {
  return `${cardId}${UPGRADE_SUFFIX}`;
}

export function isCardUpgraded(card: Card): boolean {
  return card.upgraded === true;
}

export function isCardUpgradable(card: Card): boolean {
  return !isCardUpgraded(card) && card.upgrade !== undefined;
}

export function createUpgradedCard(base: Card): Card | null {
  if (!isCardUpgradable(base) || !base.upgrade) {
    return null;
  }

  return {
    id: getUpgradedCardId(base.id),
    name: `${base.name}${UPGRADE_SUFFIX}`,
    type: base.type,
    cost: base.upgrade.cost ?? base.cost,
    rarity: base.rarity,
    target: base.target,
    effects: (base.upgrade.effects ?? base.effects).map((effect) => ({ ...effect })),
    source: base.source,
    description: base.upgrade.description,
    upgraded: true,
    baseId: base.id,
  };
}

export function buildCardsMap(baseCards: readonly Card[]): Map<string, Card> {
  const map = new Map<string, Card>();
  for (const base of baseCards) {
    map.set(base.id, base);
    const upgraded = createUpgradedCard(base);
    if (upgraded) {
      map.set(upgraded.id, upgraded);
    }
  }
  return map;
}

export function upgradeCardInDeck(
  deck: readonly string[],
  index: number,
  data: { cardsById: ReadonlyMap<string, Card> },
): UpgradeDeckResult {
  const cloned = [...deck];
  if (!Number.isInteger(index) || index < 0 || index >= cloned.length) {
    return { ok: false, deck: cloned, reason: 'invalid_index' };
  }

  const cardId = cloned[index]!;
  const card = data.cardsById.get(cardId);
  if (!card) {
    return { ok: false, deck: cloned, reason: 'unknown_card' };
  }
  if (isCardUpgraded(card)) {
    return { ok: false, deck: cloned, reason: 'already_upgraded' };
  }
  const upgradedId = getUpgradedCardId(card.id);
  if (!isCardUpgradable(card) || !data.cardsById.has(upgradedId)) {
    return { ok: false, deck: cloned, reason: 'not_upgradable' };
  }

  cloned[index] = upgradedId;
  return { ok: true, deck: cloned, upgradedCardId: upgradedId };
}
