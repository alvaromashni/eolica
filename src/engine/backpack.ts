export interface Backpack {
  capacity: number;
  items: string[];
}

export type AddItemResult =
  | { ok: true; backpack: Backpack }
  | { ok: false; reason: 'full' };

export type ModifyItemResult =
  | { ok: true; backpack: Backpack; discardedItemId: string }
  | { ok: false; backpack: Backpack; reason: 'invalid_index' };

export function createBackpack(capacity: number): Backpack {
  return {
    capacity: Math.max(0, capacity),
    items: [],
  };
}

export function tryAddItem(backpack: Backpack, itemId: string): AddItemResult {
  if (backpack.items.length >= backpack.capacity) {
    return { ok: false, reason: 'full' };
  }
  return {
    ok: true,
    backpack: {
      capacity: backpack.capacity,
      items: [...backpack.items, itemId],
    },
  };
}

export function replaceItem(
  backpack: Backpack,
  index: number,
  itemId: string,
): ModifyItemResult {
  if (!Number.isInteger(index) || index < 0 || index >= backpack.items.length) {
    return { ok: false, backpack, reason: 'invalid_index' };
  }
  const discardedItemId = backpack.items[index]!;
  const nextItems = [...backpack.items];
  nextItems[index] = itemId;
  return {
    ok: true,
    backpack: {
      capacity: backpack.capacity,
      items: nextItems,
    },
    discardedItemId,
  };
}

export function discardItem(backpack: Backpack, index: number): ModifyItemResult {
  if (!Number.isInteger(index) || index < 0 || index >= backpack.items.length) {
    return { ok: false, backpack, reason: 'invalid_index' };
  }
  const discardedItemId = backpack.items[index]!;
  const nextItems = [...backpack.items];
  nextItems.splice(index, 1);
  return {
    ok: true,
    backpack: {
      capacity: backpack.capacity,
      items: nextItems,
    },
    discardedItemId,
  };
}
