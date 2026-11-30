import { describe, expect, it } from 'vitest';
import { applyRunResult, createProfile } from './profile';
import type { ProfileState } from './profile';
import { generateDungeonMap } from './map';
import type { RunState } from './run';
import type { Config, Dungeon, Item } from './types';

const TEST_CONFIG: Config = {
  player: { maxHp: 60, energyPerTurn: 3, handSize: 5, maxHandSize: 10 },
  startingDeck: ['golpe', 'defesa'],
  backpack: { startSlots: 6 },
  rarities: ['common', 'uncommon', 'rare', 'legendary'],
  status: {
    weak: { damageMultiplier: 0.75, decayPerTurn: 1 },
    poison: { decayPerTurn: 1 },
    burn: { decayPerTurn: 1 },
  },
};

const TEST_DUNGEON: Dungeon = {
  id: 'd1',
  name: 'Cripta',
  floors: { min: 6, max: 6 },
  nodesPerFloor: { min: 2, max: 2 },
  nodeWeights: { combat: 5, elite: 1, chest: 1, event: 1, campfire: 1 },
  encounters: { combat: [['e1']], elite: [['e2']], boss: ['b1'] },
  drops: {
    combat: { chance: 0.4, rarities: ['common'] },
    elite: { chance: 1, rarities: ['rare'] },
    chest: { chance: 1, rarities: ['common'] },
    boss: { itemId: 'coroa' },
  },
  chestGold: { min: 30, max: 50 },
  campfireHealPercent: 0.3,
  cardRewardCount: 3,
  unlock: null,
};

const ITEMS_BY_ID: ReadonlyMap<string, Item> = new Map([
  [
    'pocao',
    {
      id: 'pocao',
      name: 'Poção',
      dungeon: 'd1',
      rarity: 'common',
      baseValue: 25,
      tags: ['consumivel'],
      set: null,
      cardId: null,
      description: 'Cura nada na loja, mas vende.',
    },
  ],
  [
    'coroa',
    {
      id: 'coroa',
      name: 'Coroa',
      dungeon: 'd1',
      rarity: 'legendary',
      baseValue: 900,
      tags: ['joia'],
      set: null,
      cardId: 'decreto_real',
      description: 'Coroa real.',
    },
  ],
]);

function makeFinishedRun(phase: 'victory' | 'defeat'): RunState {
  return {
    seed: 1,
    dungeonId: 'd1',
    rngState: 123,
    map: generateDungeonMap(1, TEST_DUNGEON),
    currentNodeId: 'f6_c0',
    completedNodeIds: ['f0_c0'],
    hp: phase === 'victory' ? 40 : 0,
    maxHp: 60,
    deck: ['golpe', 'defesa', 'carta_recompensa'],
    gold: 75,
    backpack: {
      capacity: 6,
      items: phase === 'victory' ? ['pocao', 'coroa'] : [],
    },
    lootDecisions: phase === 'victory' ? ['sell', 'equip'] : [],
    phase,
    pending: null,
  };
}

describe('perfil do jogador (profile)', () => {
  it('createProfile inicializa com startingDeck, ouro 0, estoque vazio e startSlots', () => {
    const profile = createProfile({ config: TEST_CONFIG });
    expect(profile).toEqual({
      deck: ['golpe', 'defesa'],
      gold: 0,
      stock: [],
      backpackSlots: 6,
    });
  });

  it('applyRunResult na vitória atualiza baralho (com recompensas + equipados), estoque e ouro', () => {
    const profile: ProfileState = {
      ...createProfile({ config: TEST_CONFIG }),
      gold: 50,
      stock: ['item_antigo'],
    };
    const run = makeFinishedRun('victory');

    const { profile: next, summary } = applyRunResult(
      profile,
      run,
      ['sell', 'equip'],
      { itemsById: ITEMS_BY_ID },
    );

    expect(next.deck).toEqual(['golpe', 'defesa', 'carta_recompensa', 'decreto_real']);
    expect(next.stock).toEqual(['item_antigo', 'pocao']);
    expect(next.gold).toBe(125);
    expect(summary).toEqual({
      outcome: 'victory',
      goldEarned: 75,
      equippedCardIds: ['decreto_real'],
      soldItemIds: ['pocao'],
    });
  });

  it('applyRunResult na derrota mantém baralho e estoque do perfil, perde mochila e soma ouro', () => {
    const profile: ProfileState = {
      ...createProfile({ config: TEST_CONFIG }),
      gold: 20,
      stock: ['item_antigo'],
    };
    const run = makeFinishedRun('defeat');

    const { profile: next, summary } = applyRunResult(
      profile,
      run,
      [],
      { itemsById: ITEMS_BY_ID },
    );

    expect(next.deck).toEqual(['golpe', 'defesa']);
    expect(next.stock).toEqual(['item_antigo']);
    expect(next.gold).toBe(95);
    expect(summary).toEqual({
      outcome: 'defeat',
      goldEarned: 75,
      equippedCardIds: [],
      soldItemIds: [],
    });
  });

  it('serializa e restaura ProfileState via JSON', () => {
    const profile = createProfile({ config: TEST_CONFIG });
    const restored = JSON.parse(JSON.stringify(profile)) as ProfileState;
    expect(restored).toEqual(profile);
  });
});
