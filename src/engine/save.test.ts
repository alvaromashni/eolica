import { describe, expect, it } from 'vitest';
import { createCityState, openCityMenu } from './city';
import { playCard } from './combat';
import { createProfile } from './profile';
import { enterNode, startRun, updateRunCombat } from './run';
import { serializeSave, restoreSave } from './save';
import { startShop } from './shop';
import type { CityData, Config, Dungeon, ShopConfig, ShopData } from './types';

const SAVE_CONFIG = { key: 'fixture-save', version: 1 };

function makeData(): CityData & ShopData {
  const config: Config = {
    player: { maxHp: 30, energyPerTurn: 3, handSize: 1, maxHandSize: 5 },
    startingDeck: ['golpe'],
    backpack: { startSlots: 2 },
    rarities: ['common', 'uncommon', 'rare', 'legendary'],
    status: {
      weak: { damageMultiplier: 0.75, decayPerTurn: 1 },
      poison: { decayPerTurn: 1 },
      burn: { decayPerTurn: 1 },
    },
  };
  const dungeon: Dungeon = {
    id: 'd1', name: 'Cripta', floors: { min: 1, max: 1 }, nodesPerFloor: { min: 1, max: 1 },
    nodeWeights: { combat: 1, elite: 0, chest: 0, event: 0, campfire: 0 },
    encounters: { combat: [['e1']], elite: [['e1']], boss: ['e1'] },
    drops: { combat: { chance: 0, rarities: ['common'] }, elite: { chance: 0, rarities: ['common'] }, chest: { chance: 0, rarities: ['common'] }, boss: { itemId: 'item' } },
    chestGold: { min: 1, max: 1 }, campfireHealPercent: 0.25, cardRewardCount: 1, unlock: null,
  };
  const shop: ShopConfig = {
    showcaseSize: 2,
    priceRange: { minMultiplier: 0.5, maxMultiplier: 2, step: 5 },
    ceilingVariation: { min: 1, max: 1 },
    reactionThresholds: { instantBuyMax: 0.7, satisfiedMax: 1, hagglingMax: 1.2 },
    reactionText: { too_expensive: 'Caro', haggling: 'Pechincha', satisfied: 'Fechado', instant_buy: 'Achado', rejected: 'Não' },
    rejectionText: 'Não', counterRefusalText: 'Foi embora', customerCount: { min: 1, max: 1 },
    customerSelection: { mode: 'uniform' }, rarityOrder: ['common', 'uncommon', 'rare', 'legendary'],
    neutralMultiplier: 1, defaultEventModifier: 1, events: [],
  };
  const customer = { id: 'cliente', name: 'Cliente', priceMultiplier: 1, accepts: {}, haggles: false } as const;
  return {
    config,
    cardsById: new Map([['golpe', { id: 'golpe', name: 'Golpe', type: 'attack', cost: 1, rarity: 'common', target: 'enemy', effects: [{ kind: 'damage', value: 1 }], source: 'starter', description: 'Dano.' }]]),
    enemiesById: new Map([['e1', { id: 'e1', name: 'Inimigo', hp: 10, dungeon: 'd1', tier: 'normal', pattern: 'cycle', intents: [{ kind: 'attack', value: 1 }], gold: { min: 1, max: 1 } }]]),
    itemsById: new Map([['item', { id: 'item', name: 'Item', dungeon: 'd1', rarity: 'common', baseValue: 10, tags: [], set: null, cardId: null, description: 'Item.' }]]),
    dungeonsById: new Map<string, Dungeon>([['d1', dungeon]]), events: [],
    city: { blacksmith: { offers: [] }, mageTower: { offers: [], removeCardCost: 1, minDeckSize: 1 }, upgrades: [], dungeonUnlocks: {} },
    customers: [customer],
    shop,
  };
}

function makeSnapshot() {
  const data = makeData();
  const profile = { ...createProfile(data), gold: 9, stock: ['item'] };
  const city = openCityMenu(createCityState(), 'gate');
  const run = startRun(77, 'd1', data, profile);
  const shop = startShop(12, profile, data);
  return { data, snapshot: { profile, city, shop, run } };
}

describe('save versionado', () => {
  function reasonOf(result: ReturnType<typeof restoreSave>): string | undefined {
    return result.ok ? undefined : result.reason;
  }

  it('faz round-trip do perfil, cidade, loja e run', () => {
    const { data, snapshot } = makeSnapshot();
    const raw = serializeSave(snapshot, data, SAVE_CONFIG);
    const restored = restoreSave(raw, data, SAVE_CONFIG);
    expect(restored.ok).toBe(true);
    if (!restored.ok) return;
    expect(restored.snapshot).toEqual(snapshot);
    expect(restored.envelope.version).toBe(SAVE_CONFIG.version);
  });

  it('exige versão inteira conhecida e rejeita JSON inválido', () => {
    const { data, snapshot } = makeSnapshot();
    const raw = serializeSave(snapshot, data, SAVE_CONFIG);
    expect(reasonOf(restoreSave(raw.replace('{"version":1,', '{'), data, SAVE_CONFIG))).toBe('missing_version');
    expect(reasonOf(restoreSave(raw.replace('"version":1', '"version":9'), data, SAVE_CONFIG))).toBe('unknown_version');
    expect(reasonOf(restoreSave('{quebrado', data, SAVE_CONFIG))).toBe('invalid_json');
  });

  it('migra a versão anterior sem perder o perfil e completa campos legados', () => {
    const { data, snapshot } = makeSnapshot();
    const legacy = JSON.stringify({ version: 0, profile: snapshot.profile, run: null, shop: null });
    const restored = restoreSave(legacy, data, SAVE_CONFIG);
    expect(restored.ok).toBe(true);
    if (!restored.ok) return;
    expect(restored.migrated).toBe(true);
    expect(restored.snapshot.city).toEqual(createCityState());
  });

  it('rejeita referências de cartas, itens e dungeons inexistentes', () => {
    const { data, snapshot } = makeSnapshot();
    const raw = serializeSave(snapshot, data, SAVE_CONFIG);
    const invalid = raw.replace('"stock":["item"]', '"stock":["fantasma"]');
    expect(reasonOf(restoreSave(invalid, data, SAVE_CONFIG))).toBe('invalid_reference');
  });

  it('salva combate em andamento e continua igual após restaurar', () => {
    const { data, snapshot } = makeSnapshot();
    const entered = enterNode(snapshot.run, 'f0_c0', data);
    expect(entered.ok).toBe(true);
    if (!entered.ok || entered.state.pending?.kind !== 'combat') return;
    const inCombat = entered.state;
    const initialCombat = inCombat.pending;
    if (initialCombat?.kind !== 'combat') return;
    const raw = serializeSave({ ...snapshot, run: inCombat, shop: null }, data, SAVE_CONFIG);
    const restored = restoreSave(raw, data, SAVE_CONFIG);
    expect(restored.ok).toBe(true);
    if (!restored.ok || !restored.snapshot.run || restored.snapshot.run.pending?.kind !== 'combat') return;
    const card = restored.snapshot.run.pending.combat.hand[0];
    expect(card).toBeDefined();
    if (!card) return;
    const withoutInterruption = playCard(initialCombat.combat, card.uid, 0, data);
    const afterRestore = playCard(restored.snapshot.run.pending.combat, card.uid, 0, data);
    expect(afterRestore).toEqual(withoutInterruption);
    if (afterRestore.ok) {
      const savedAfterAction = updateRunCombat(restored.snapshot.run, afterRestore.state);
      expect(savedAfterAction.pending?.kind === 'combat' ? savedAfterAction.pending.combat : null).toEqual(afterRestore.state);
    }
  });
});
