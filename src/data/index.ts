import { buildCardsMap } from '../engine/cards';
import { validateDoorsConfig } from '../engine/doors';
import { validateControlsConfig, validateWorldConfig } from '../engine/firstPerson';
import { validateShop3dWorldConfig } from '../engine/shop3d';
import { validateNpcsConfig, validateWorldNpcRoutes } from '../engine/townNpcs';
import type {
  Card,
  CityConfig,
  Config,
  ControlsConfig,
  Customer,
  Dungeon,
  DungeonEvent,
  Enemy,
  Item,
  ModelsManifest,
  NpcsConfig,
  RunData,
  ShopConfig,
  WorldConfig,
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
import controlsJson from './controls.json';
import worldJson from './world.json';
import npcsJson from './npcs.json';
import modelsJson from './models.json';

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
export const controlsConfig: ControlsConfig = controlsJson as ControlsConfig;
export const worldConfig: WorldConfig = worldJson as WorldConfig;
export const npcsConfig: NpcsConfig = npcsJson as NpcsConfig;
export const modelsManifest: ModelsManifest = modelsJson as ModelsManifest;

export function validateModelsManifest(
  manifest: ModelsManifest,
  customerList: readonly Customer[],
): void {
  if (!Number.isInteger(manifest.maxConcurrency) || manifest.maxConcurrency < 1) {
    throw new Error('models.json inválido: "maxConcurrency" deve ser um inteiro >= 1.');
  }
  const seenIds = new Set<string>();
  const seenPaths = new Set<string>();
  const validGroups = new Set(['npc', 'world', 'prop']);

  for (const entry of manifest.models) {
    if (!entry.id || seenIds.has(entry.id)) {
      throw new Error(`models.json inválido: id vazio ou duplicado "${entry.id}".`);
    }
    seenIds.add(entry.id);
    if (!entry.path || seenPaths.has(entry.path)) {
      throw new Error(`models.json inválido: caminho vazio ou duplicado "${entry.path}".`);
    }
    if (!entry.path.startsWith('/models/') || !entry.path.endsWith('.glb')) {
      throw new Error(
        `models.json inválido: caminho "${entry.path}" deve começar com "/models/" e terminar com ".glb".`,
      );
    }
    seenPaths.add(entry.path);
    if (!validGroups.has(entry.group)) {
      throw new Error(`models.json inválido: grupo inválido "${entry.group}" em "${entry.id}".`);
    }
    if (typeof entry.required !== 'boolean') {
      throw new Error(`models.json inválido: "required" deve ser booleano em "${entry.id}".`);
    }
  }

  for (const customer of customerList) {
    const expectedPath = `/models/${customer.model}`;
    if (!seenPaths.has(expectedPath)) {
      throw new Error(
        `models.json inválido: modelo do cliente "${customer.id}" (${expectedPath}) não está no manifesto.`,
      );
    }
  }
}

validateControlsConfig(controlsConfig);
validateWorldConfig(worldConfig, controlsConfig);
validateDoorsConfig(worldConfig);
validateNpcsConfig(npcsConfig);
validateWorldNpcRoutes(worldConfig, npcsConfig);
validateShop3dWorldConfig(worldConfig, controlsConfig, npcsConfig);
validateModelsManifest(modelsManifest, customers);

export const cardsById: ReadonlyMap<string, Card> = buildCardsMap(cards);

export const enemiesById: ReadonlyMap<string, Enemy> = new Map(
  enemies.map((enemy) => [enemy.id, enemy]),
);

export const itemsById: ReadonlyMap<string, Item> = new Map(
  items.map((item) => [item.id, item]),
);

export const dungeonsById: ReadonlyMap<string, Dungeon> = new Map(
  dungeons.map((dungeon) => [dungeon.id, dungeon]),
);

export function validateDungeonUnlocks(
  dungeonList: readonly Dungeon[],
  dungeonMap: ReadonlyMap<string, Dungeon>,
): void {
  for (const dungeon of dungeonList) {
    if (dungeon.unlock !== null) {
      switch (dungeon.unlock.kind) {
        case 'bossDefeated':
          if (!dungeonMap.has(dungeon.unlock.dungeonId)) {
            throw new Error(
              `Dungeon "${dungeon.id}" exige chefe de dungeon inexistente "${dungeon.unlock.dungeonId}".`,
            );
          }
          break;
      }
    }
  }
}

validateDungeonUnlocks(dungeons, dungeonsById);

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
