import type {
  Card,
  CityConfig,
  Config,
  Customer,
  Dungeon,
  DungeonEvent,
  Enemy,
  Item,
  RunData,
  ShopConfig,
} from '../engine/types';
import type { SaveConfig } from '../engine/save';
import configJson from './config.json';
import cardsJson from './cards.json';
import enemiesJson from './enemies.json';
import itemsJson from './items.json';
import dungeonsJson from './dungeons.json';
import eventsJson from './events.json';
import customersJson from './customers.json';
import shopJson from './shop.json';
import cityJson from './city.json';
import saveJson from './save.json';

export const config: Config = configJson as Config;
export const cards: readonly Card[] = cardsJson as Card[];
export const enemies: readonly Enemy[] = enemiesJson as Enemy[];
export const items: readonly Item[] = itemsJson as Item[];
export const dungeons: readonly Dungeon[] = dungeonsJson as Dungeon[];
export const events: readonly DungeonEvent[] = eventsJson as DungeonEvent[];
export const customers: readonly Customer[] = customersJson as Customer[];
export const shop: ShopConfig = shopJson as ShopConfig;
export const city: CityConfig = cityJson as CityConfig;
export const saveConfig: SaveConfig = saveJson as SaveConfig;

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

export const gameData: RunData & {
  customers: readonly Customer[];
  shop: ShopConfig;
  city: CityConfig;
} = {
  config,
  cardsById,
  enemiesById,
  itemsById,
  dungeonsById,
  events,
  customers,
  shop,
  city,
};
