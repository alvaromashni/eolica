import { describe, expect, it } from 'vitest';
import { createBackpack, discardItem, replaceItem, tryAddItem } from './backpack';
import type { Backpack } from './backpack';

describe('mochila (backpack)', () => {
  it('respeita o limite de capacidade e sinaliza cheia', () => {
    let bp = createBackpack(2);
    expect(bp.items).toEqual([]);

    const r1 = tryAddItem(bp, 'item_a');
    expect(r1.ok).toBe(true);
    if (!r1.ok) return;
    bp = r1.backpack;

    const r2 = tryAddItem(bp, 'item_b');
    expect(r2.ok).toBe(true);
    if (!r2.ok) return;
    bp = r2.backpack;

    const r3 = tryAddItem(bp, 'item_c');
    expect(r3).toEqual({ ok: false, reason: 'full' });
    expect(bp.items).toEqual(['item_a', 'item_b']);
  });

  it('troca e descarta itens sem mutar o estado original e valida índice', () => {
    const bp: Backpack = { capacity: 3, items: ['item_a', 'item_b'] };
    const snapshot = structuredClone(bp);

    const replaced = replaceItem(bp, 1, 'item_c');
    expect(replaced.ok).toBe(true);
    if (!replaced.ok) return;
    expect(replaced.backpack.items).toEqual(['item_a', 'item_c']);
    expect(replaced.discardedItemId).toBe('item_b');
    expect(bp).toEqual(snapshot);

    expect(replaceItem(bp, 5, 'item_x')).toEqual({
      ok: false,
      backpack: bp,
      reason: 'invalid_index',
    });

    const discarded = discardItem(bp, 0);
    expect(discarded.ok).toBe(true);
    if (!discarded.ok) return;
    expect(discarded.backpack.items).toEqual(['item_b']);
    expect(discarded.discardedItemId).toBe('item_a');
    expect(bp).toEqual(snapshot);

    expect(discardItem(bp, -1)).toEqual({
      ok: false,
      backpack: bp,
      reason: 'invalid_index',
    });
  });

  it('serializa e restaura via JSON.stringify / JSON.parse', () => {
    const bp: Backpack = { capacity: 6, items: ['pocao_menor', 'anel_de_cobre'] };
    const restored = JSON.parse(JSON.stringify(bp)) as Backpack;
    expect(restored).toEqual(bp);
  });
});
