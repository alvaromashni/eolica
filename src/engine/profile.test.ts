import { describe, expect, it } from 'vitest';
import { applyRunResult, createProfile, getDungeonLockReason, isDungeonUnlocked, isGameCompleted } from './profile';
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

const CRIPTA: Dungeon = {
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

const FLORESTA: Dungeon = {
  ...CRIPTA,
  id: 'd2',
  name: 'Floresta Viva',
  unlock: { kind: 'bossDefeated', dungeonId: 'd1' },
};

const DUNGEONS_BY_ID: ReadonlyMap<string, Dungeon> = new Map([
  [CRIPTA.id, CRIPTA],
  [FLORESTA.id, FLORESTA],
]);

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

function makeFinishedRun(phase: 'victory' | 'defeat', seed = 1): RunState {
  return {
    seed,
    dungeonId: 'd1',
    rngState: 123 + seed,
    map: generateDungeonMap(seed, CRIPTA),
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
  it('createProfile inicializa com startingDeck, ouro 0, estoque vazio, startSlots e contadores zerados', () => {
    const profile = createProfile({ config: TEST_CONFIG });
    expect(profile).toEqual({
      deck: ['golpe', 'defesa'],
      gold: 0,
      stock: [],
      backpackSlots: 6,
      defeatedBosses: [],
      runsCompleted: 0,
      runsLost: 0,
    });
  });

  it('applyRunResult na vitória atualiza baralho, estoque, ouro, defeatedBosses, runsCompleted e libera a próxima dungeon', () => {
    const profile: ProfileState = {
      ...createProfile({ config: TEST_CONFIG }),
      gold: 50,
      stock: ['item_antigo'],
    };
    expect(isDungeonUnlocked(profile, FLORESTA)).toBe(false);
    expect(getDungeonLockReason(profile, FLORESTA, { dungeonsById: DUNGEONS_BY_ID })).toBe(
      'Derrote o chefe da Cripta',
    );

    const run = makeFinishedRun('victory', 1);
    const { profile: next, summary } = applyRunResult(
      profile,
      run,
      ['sell', 'equip'],
      { itemsById: ITEMS_BY_ID, dungeonsById: DUNGEONS_BY_ID },
    );

    expect(next.deck).toEqual(['golpe', 'defesa', 'carta_recompensa', 'decreto_real']);
    expect(next.stock).toEqual(['item_antigo', 'pocao']);
    expect(next.gold).toBe(125);
    expect(next.defeatedBosses).toEqual(['d1']);
    expect(next.runsCompleted).toBe(1);
    expect(next.runsLost).toBe(0);
    expect(isDungeonUnlocked(next, FLORESTA)).toBe(true);
    expect(summary).toEqual({
      outcome: 'victory',
      goldEarned: 75,
      equippedCardIds: ['decreto_real'],
      soldItemIds: ['pocao'],
      unlockedDungeonIds: ['d2'],
    });

    // Aplicar o mesmo resultado duas vezes não duplica nada.
    const duplicate = applyRunResult(
      next,
      run,
      ['sell', 'equip'],
      { itemsById: ITEMS_BY_ID, dungeonsById: DUNGEONS_BY_ID },
    );
    expect(duplicate.profile).toEqual(next);
    expect(duplicate.summary.unlockedDungeonIds).toEqual([]);
    expect(duplicate.summary.goldEarned).toBe(0);

    // Vencer a mesma dungeon numa nova run não duplica defeatedBosses nem unlockedDungeonIds.
    const secondRun = makeFinishedRun('victory', 2);
    const second = applyRunResult(
      next,
      secondRun,
      ['sell', 'equip'],
      { itemsById: ITEMS_BY_ID, dungeonsById: DUNGEONS_BY_ID },
    );
    expect(second.profile.defeatedBosses).toEqual(['d1']);
    expect(second.profile.runsCompleted).toBe(2);
    expect(second.summary.unlockedDungeonIds).toEqual([]);
  });

  it('applyRunResult na derrota mantém baralho e estoque do perfil, soma runsLost e não libera dungeon', () => {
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
      { itemsById: ITEMS_BY_ID, dungeonsById: DUNGEONS_BY_ID },
    );

    expect(next.deck).toEqual(['golpe', 'defesa']);
    expect(next.stock).toEqual(['item_antigo']);
    expect(next.gold).toBe(95);
    expect(next.defeatedBosses).toEqual([]);
    expect(next.runsCompleted).toBe(0);
    expect(next.runsLost).toBe(1);
    expect(isDungeonUnlocked(next, FLORESTA)).toBe(false);
    expect(summary).toEqual({
      outcome: 'defeat',
      goldEarned: 75,
      equippedCardIds: [],
      soldItemIds: [],
      unlockedDungeonIds: [],
    });
  });

  it('serializa e restaura ProfileState via JSON', () => {
    const profile = createProfile({ config: TEST_CONFIG });
    const restored = JSON.parse(JSON.stringify(profile)) as ProfileState;
    expect(restored).toEqual(profile);
  });

  it('vencer a dungeon final (finalDungeonId) marca gameCompleted uma vez só e mantém todas abertas', () => {
    const finalConfig = { ...TEST_CONFIG, finalDungeonId: 'd2' };
    const profile: ProfileState = {
      ...createProfile({ config: finalConfig }),
      defeatedBosses: ['d1'],
    };
    const finalRun = { ...makeFinishedRun('victory', 10), dungeonId: 'd2' };

    const first = applyRunResult(profile, finalRun, ['sell', 'equip'], {
      itemsById: ITEMS_BY_ID,
      dungeonsById: DUNGEONS_BY_ID,
      config: finalConfig,
    });
    expect(first.profile.gameCompleted).toBe(true);
    expect(isGameCompleted(first.profile, finalConfig)).toBe(true);
    expect(first.summary.gameCompletedNow).toBe(true);

    // Vencer novamente não marca gameCompletedNow de novo.
    const secondRun = { ...makeFinishedRun('victory', 11), dungeonId: 'd2' };
    const second = applyRunResult(first.profile, secondRun, ['sell', 'equip'], {
      itemsById: ITEMS_BY_ID,
      dungeonsById: DUNGEONS_BY_ID,
      config: finalConfig,
    });
    expect(second.profile.gameCompleted).toBe(true);
    expect(second.summary.gameCompletedNow).toBeUndefined();
  });
});
