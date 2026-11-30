import { describe, expect, it } from 'vitest';
import {
  buyBlacksmithCard,
  buyCityUpgrade,
  buyMageCard,
  closeCityMenu,
  createCityState,
  isDungeonUnlocked,
  openCityMenu,
  removeMageCard,
  startDungeonRun,
  unlockDungeon,
  validateCityData,
} from './city';
import { createProfile } from './profile';
import type { CityData, Config, Dungeon } from './types';

const CONFIG: Config = {
  player: { maxHp: 40, energyPerTurn: 3, handSize: 5, maxHandSize: 10 },
  startingDeck: ['golpe', 'defesa'],
  backpack: { startSlots: 4 },
  rarities: ['common', 'uncommon', 'rare', 'legendary'],
  status: {
    weak: { damageMultiplier: 0.75, decayPerTurn: 1 },
    poison: { decayPerTurn: 1 },
    burn: { decayPerTurn: 1 },
  },
};

function makeData(): CityData {
  const dungeon: Dungeon = {
    id: 'd1',
    name: 'Cripta',
    floors: { min: 1, max: 1 },
    nodesPerFloor: { min: 1, max: 1 },
    nodeWeights: { combat: 1, elite: 0, chest: 0, event: 0, campfire: 0 },
    encounters: { combat: [['e1']], elite: [['e1']], boss: ['e1'] },
    drops: {
      combat: { chance: 0, rarities: ['common'] },
      elite: { chance: 0, rarities: ['common'] },
      chest: { chance: 0, rarities: ['common'] },
      boss: { itemId: 'item' },
    },
    chestGold: { min: 1, max: 1 },
    campfireHealPercent: 0.25,
    cardRewardCount: 1,
    unlock: null,
  };
  const lockedDungeon: Dungeon = { ...dungeon, id: 'd2', name: 'Floresta', unlock: 'd2' };
  return {
    config: CONFIG,
    cardsById: new Map([
      ['golpe', { id: 'golpe', name: 'Golpe', type: 'attack', cost: 1, rarity: 'common', target: 'enemy', effects: [{ kind: 'damage', value: 1 }], source: 'starter', description: 'Dano.' }],
      ['defesa', { id: 'defesa', name: 'Defesa', type: 'defense', cost: 1, rarity: 'common', target: 'self', effects: [{ kind: 'block', value: 1 }], source: 'starter', description: 'Bloqueio.' }],
      ['martelo', { id: 'martelo', name: 'Martelo', type: 'attack', cost: 1, rarity: 'common', target: 'enemy', effects: [{ kind: 'damage', value: 2 }], source: 'shop', description: 'Dano.' }],
      ['foco', { id: 'foco', name: 'Foco', type: 'skill', cost: 0, rarity: 'uncommon', target: 'self', effects: [{ kind: 'draw', value: 1 }], source: 'shop', description: 'Compra.' }],
    ]),
    enemiesById: new Map([['e1', { id: 'e1', name: 'Inimigo', hp: 5, dungeon: 'd1', tier: 'normal', pattern: 'cycle', intents: [{ kind: 'attack', value: 1 }], gold: { min: 1, max: 1 } }]]),
    itemsById: new Map([['item', { id: 'item', name: 'Item', dungeon: 'd1', rarity: 'common', baseValue: 10, tags: [], set: null, cardId: null, description: 'Item.' }]]),
    dungeonsById: new Map<string, Dungeon>([['d1', dungeon], ['d2', lockedDungeon]]),
    events: [],
    city: {
      blacksmith: { offers: [{ cardId: 'martelo', price: 20 }] },
      mageTower: { offers: [{ cardId: 'foco', price: 15 }], removeCardCost: 10, minDeckSize: 1 },
      upgrades: [
        { id: 'backpack', name: 'Mochila', target: 'backpackSlots', levels: [{ level: 1, value: 6, cost: 25 }] },
        { id: 'showcase', name: 'Vitrine', target: 'showcaseSlots', levels: [{ level: 1, value: 4, cost: 25 }] },
      ],
      dungeonUnlocks: { d2: { cost: 30 } },
    },
  };
}

describe('cidade e melhorias', () => {
  it('cria estado na avenida e navega pelos menus sem mutar o anterior', () => {
    const city = createCityState();
    const gate = openCityMenu(city, 'gate');
    expect(city).toEqual({ screen: 'city', openMenu: null, lastRunSummary: null, lastShopResult: null });
    expect(gate.screen).toBe('gate');
    expect(gate.openMenu).toBe('gate');
    expect(closeCityMenu(gate).screen).toBe('city');
  });

  it('compra cartas no ferreiro e na torre somente com menu, oferta e ouro válidos', () => {
    const data = makeData();
    const profile = { ...createProfile(data), gold: 20 };
    const city = openCityMenu(createCityState(), 'blacksmith');
    const bought = buyBlacksmithCard(profile, city, 'martelo', data);
    expect(bought.ok).toBe(true);
    if (!bought.ok) return;
    expect(bought.state.profile.gold).toBe(0);
    expect(bought.state.profile.deck).toContain('martelo');
    expect(buyBlacksmithCard(profile, city, 'foco', data)).toMatchObject({ ok: false, reason: 'card_not_available' });
    expect(buyMageCard(profile, city, 'foco', data)).toMatchObject({ ok: false, reason: 'wrong_phase' });
  });

  it('remove uma carta pelo custo configurado e respeita o tamanho mínimo', () => {
    const data = makeData();
    const profile = { ...createProfile(data), gold: 10 };
    const city = openCityMenu(createCityState(), 'mage_tower');
    const removed = removeMageCard(profile, city, 'golpe', data);
    expect(removed.ok).toBe(true);
    if (!removed.ok) return;
    expect(removed.state.profile.deck).toEqual(['defesa']);
    expect(removed.state.profile.gold).toBe(0);
    expect(removeMageCard(removed.state.profile, city, 'defesa', data)).toMatchObject({ ok: false, reason: 'minimum_deck_size' });
  });

  it('aplica mochila e vitrine por níveis JSON, bloqueia limite e preserva cópias', () => {
    const data = makeData();
    const profile = { ...createProfile(data), gold: 50 };
    const city = openCityMenu(createCityState(), 'upgrades');
    const backpack = buyCityUpgrade(profile, city, 'backpack', data);
    expect(backpack.ok).toBe(true);
    if (!backpack.ok) return;
    expect(backpack.state.profile.backpackSlots).toBe(6);
    expect(profile.backpackSlots).toBe(4);
    const showcase = buyCityUpgrade(backpack.state.profile, city, 'showcase', data);
    expect(showcase.ok).toBe(true);
    if (!showcase.ok) return;
    expect(showcase.state.profile.showcaseSlots).toBe(4);
    expect(buyCityUpgrade(showcase.state.profile, city, 'showcase', data)).toMatchObject({ ok: false, reason: 'upgrade_maxed' });
  });

  it('desbloqueia dungeon no portão e inicia run somente depois do desbloqueio', () => {
    const data = makeData();
    const profile = { ...createProfile(data), gold: 30 };
    const city = openCityMenu(createCityState(), 'gate');
    const locked = data.dungeonsById.get('d2')!;
    expect(isDungeonUnlocked(profile, locked)).toBe(false);
    expect(startDungeonRun(profile, city, 'd2', 123, data)).toMatchObject({ ok: false, reason: 'dungeon_locked' });
    const unlocked = unlockDungeon(profile, city, 'd2', data);
    expect(unlocked.ok).toBe(true);
    if (!unlocked.ok) return;
    expect(unlocked.state.profile.gold).toBe(0);
    const started = startDungeonRun(unlocked.state.profile, city, 'd2', 123, data);
    expect(started.ok).toBe(true);
    if (!started.ok) return;
    expect(started.run.dungeonId).toBe('d2');
    expect(started.city.openMenu).toBeNull();
  });

  it('valida referências de ofertas e desbloqueios no lote da cidade', () => {
    const data = makeData();
    expect(() => validateCityData(data)).not.toThrow();
    expect(() => validateCityData({ ...data, city: { ...data.city, blacksmith: { offers: [{ cardId: 'inexistente', price: 1 }] } } })).toThrow(/carta inexistente/);
  });
});
