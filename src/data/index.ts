import type {
  Card,
  Config,
  Dungeon,
  DungeonEvent,
  Enemy,
  Item,
  RunData,
} from '../engine/types';
import configJson from './config.json';
import cardsJson from './cards.json';
import enemiesJson from './enemies.json';
import itemsJson from './items.json';
import dungeonsJson from './dungeons.json';
import eventsJson from './events.json';

export const config: Config = configJson as Config;
export const cards: readonly Card[] = cardsJson as Card[];
export const enemies: readonly Enemy[] = enemiesJson as Enemy[];
export const items: readonly Item[] = itemsJson as Item[];
export const dungeons: readonly Dungeon[] = dungeonsJson as Dungeon[];
export const events: readonly DungeonEvent[] = eventsJson as DungeonEvent[];

export const cardsById: ReadonlyMap<string, Card> = new Map(
  cards.map((card) => [card.id, card]),
);

export const enemiesById: ReadonlyMap<string, Enemy> = new Map(
  enemies.map((enemy) => [enemy.id, enemy]),
);

export const itemsById: ReadonlyMap<string, Item> = new Map(
  items.map((item) => [item.id, item]),
);

export const dungeonsById: ReadonlyMap<string, Dungeon> = new Map(
  dungeons.map((dungeon) => [dungeon.id, dungeon]),
);

export const eventsById: ReadonlyMap<string, DungeonEvent> = new Map(
  events.map((event) => [event.id, event]),
);

export const gameData: RunData = {
  config,
  cardsById,
  enemiesById,
  itemsById,
  dungeonsById,
  events,
};
