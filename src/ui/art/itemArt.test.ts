import { describe, expect, it } from 'vitest';
import { items } from '../../data';
import { itemArt } from './itemArt';

describe('v2 item catalog', () => {
  it('gives all 20 items a distinct illustration instead of generic art', () => {
    expect(items).toHaveLength(20);
    const illustrations = items.map((item) => itemArt(item.id));
    expect(new Set(illustrations).size).toBe(20);
    for (const art of illustrations) {
      expect(art).not.toBe(itemArt('unrecognized'));
      expect(art).not.toMatch(/#[0-9a-f]{3,8}\b/i);
      expect(art).toContain('var(--ink)');
    }
  });
});
