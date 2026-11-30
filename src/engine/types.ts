export type Rarity = 'common' | 'uncommon' | 'rare' | 'legendary';

export type CardType = 'attack' | 'defense' | 'skill';

export type CardTarget = 'enemy' | 'all_enemies' | 'self';

export type CardSource = 'starter' | 'shop' | 'item';

export type StatusKind = 'poison' | 'burn' | 'weak' | 'strength';

export type EffectKind = 'damage' | 'block' | 'draw' | StatusKind;

export interface Effect {
  kind: EffectKind;
  value: number;
}

export interface Card {
  id: string;
  name: string;
  type: CardType;
  cost: number;
  rarity: Rarity;
  target: CardTarget;
  effects: Effect[];
  source: CardSource;
  description: string;
}

export type EnemyPattern = 'cycle' | 'random';

export type EnemyTier = 'normal' | 'elite' | 'boss';

export type Intent =
  | { kind: 'attack'; value: number }
  | { kind: 'block'; value: number }
  | { kind: 'buff'; status: StatusKind; value: number }
  | { kind: 'debuff'; status: StatusKind; value: number };

export interface Enemy {
  id: string;
  name: string;
  hp: number;
  dungeon: string;
  tier: EnemyTier;
  pattern: EnemyPattern;
  intents: Intent[];
  gold: {
    min: number;
    max: number;
  };
}

export interface Item {
  id: string;
  name: string;
  dungeon: string;
  rarity: Rarity;
  baseValue: number;
  tags: string[];
  set: string | null;
  cardId: string | null;
  description: string;
}

export interface Config {
  player: {
    maxHp: number;
    energyPerTurn: number;
    handSize: number;
    maxHandSize: number;
  };
  startingDeck: string[];
  backpack: {
    startSlots: number;
  };
  rarities: Rarity[];
  status: {
    weak: { damageMultiplier: number; decayPerTurn: number };
    poison: { decayPerTurn: number };
    burn: { decayPerTurn: number };
  };
}

export interface GameData {
  config: Config;
  cardsById: ReadonlyMap<string, Card>;
  enemiesById: ReadonlyMap<string, Enemy>;
}

export type MapNodeType = 'combat' | 'elite' | 'chest' | 'event' | 'campfire' | 'boss';

export type RegularMapNodeType = Exclude<MapNodeType, 'boss'>;

export interface DungeonDropPool {
  chance: number;
  rarities: Rarity[];
}

export interface DungeonDrops {
  combat: DungeonDropPool;
  elite: DungeonDropPool;
  chest: DungeonDropPool;
  boss: { itemId: string };
}

export interface Dungeon {
  id: string;
  name: string;
  floors: { min: number; max: number };
  nodesPerFloor: { min: number; max: number };
  nodeWeights: Record<RegularMapNodeType, number>;
  encounters: {
    combat: string[][];
    elite: string[][];
    boss: string[];
  };
  drops: DungeonDrops;
  chestGold: { min: number; max: number };
  campfireHealPercent: number;
  cardRewardCount: number;
  unlock: string | null;
}

export type EventEffect =
  | { kind: 'gold'; value: number }
  | { kind: 'hp'; value: number }
  | { kind: 'maxHp'; value: number }
  | { kind: 'addCard'; cardId: string }
  | { kind: 'removeRandomCard' };

export interface EventOption {
  label: string;
  effects: EventEffect[];
}

export interface DungeonEvent {
  id: string;
  title: string;
  description: string;
  options: EventOption[];
}

export interface RunData extends GameData {
  itemsById: ReadonlyMap<string, Item>;
  dungeonsById: ReadonlyMap<string, Dungeon>;
  events: readonly DungeonEvent[];
}
