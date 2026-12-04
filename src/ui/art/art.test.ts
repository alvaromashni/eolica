import { describe, expect, it } from 'vitest';
import { cards, enemies } from '../../data';
import { cardArt } from './cardArt';
import { enemySprite } from './sprites';
import { CRYPT_SCENE, FOREST_SCENE, LAIR_SCENE, getDungeonScene } from './scene';
import { DUNGEON_SPRITES } from './dungeonSprites';

describe('A04 artwork coverage', () => {
  it('gives every combat card a distinct illustration instead of a type fallback', () => {
    const illustrations = cards.map((card) => cardArt(card.id, card.type));
    expect(illustrations).toHaveLength(25);
    expect(new Set(illustrations).size).toBe(cards.length);
    for (const illustration of illustrations) {
      expect(illustration).toContain('stroke-width="4"');
      expect(illustration).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    }
  });

  it('keeps each upgraded card on its own base illustration', () => {
    for (const card of cards.filter((card) => card.upgrade)) {
      expect(cardArt(`${card.id}+`, card.type)).toBe(cardArt(card.id, card.type));
    }
    expect(cardArt('unrecognized', 'defense')).toBe(cardArt('defesa', 'defense'));
  });

  it('covers the nine forest/lair enemies and keeps bosses larger than regular creatures', () => {
    const newEnemies = enemies.filter((enemy) => enemy.dungeon !== 'cripta');
    expect(newEnemies).toHaveLength(9);
    for (const enemy of newEnemies) {
      expect(DUNGEON_SPRITES[enemy.id]).toBeDefined();
      const sprite = enemySprite(enemy.id);
      expect(sprite).not.toBe(enemySprite('unrecognized'));
      expect(sprite.body).toContain('class="breathe"');
      expect(sprite.body).not.toMatch(/#[0-9a-f]{3,8}\b/i);
      if (enemy.tier === 'boss') expect(sprite.width).toBeGreaterThan(20);
    }
  });

  it('selects the real dungeon background and retains a crypt fallback', () => {
    expect(getDungeonScene('cripta')).toBe(CRYPT_SCENE);
    expect(getDungeonScene('floresta_viva')).toBe(FOREST_SCENE);
    expect(getDungeonScene('covil_do_dragao')).toBe(LAIR_SCENE);
    expect(getDungeonScene('unrecognized')).toBe(CRYPT_SCENE);
    expect(new Set([CRYPT_SCENE, FOREST_SCENE, LAIR_SCENE]).size).toBe(3);
  });
});
