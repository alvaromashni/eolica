import type { Card, Config, Enemy, GameData, Item } from '../engine/types';
import configJson from './config.json';
import cardsJson from './cards.json';
import enemiesJson from './enemies.json';
import itemsJson from './items.json';

export const config: Config = configJson as Config;
export const cards: readonly Card[] = cardsJson as Card[];
export const enemies: readonly Enemy[] = enemiesJson as Enemy[];
export const items: readonly Item[] = itemsJson as Item[];

export const cardsById: ReadonlyMap<string, Card> = new Map(
  cards.map((card) => [card.id, card]),
);

export const enemiesById: ReadonlyMap<string, Enemy> = new Map(
  enemies.map((enemy) => [enemy.id, enemy]),
);

export const itemsById: ReadonlyMap<string, Item> = new Map(
  items.map((item) => [item.id, item]),
);

export const gameData: GameData = {
  config,
  cardsById,
  enemiesById,
};
