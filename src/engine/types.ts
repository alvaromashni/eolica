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
