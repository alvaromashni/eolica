import { buildCardsMap } from '../engine/cards';
import { validateDoorsConfig } from '../engine/doors';
import { validateControlsConfig, validateWorldConfig } from '../engine/firstPerson';
import { validateShop3dWorldConfig } from '../engine/shop3d';
import { validateNpcsConfig, validateWorldNpcRoutes } from '../engine/townNpcs';
import type {
  AudioConfig,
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
  Rarity,
  RunData,
  ShopConfig,
  StaffConfig,
  WorldConfig,
} from '../engine/types';
import type { SaveConfig } from '../engine/save';
import audioJson from './audio.json';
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
import staffJson from './staff.json';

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
export const audioConfig: AudioConfig = audioJson as AudioConfig;
export const staffConfig: StaffConfig = staffJson as StaffConfig;

const VALID_AUDIO_WAVES = new Set(['sine', 'triangle', 'square', 'sawtooth', 'noise']);
const VALID_MUSIC_WAVES = new Set(['sine', 'triangle', 'square', 'sawtooth']);
const VALID_AUDIO_FILTERS = new Set(['lowpass', 'highpass', 'bandpass']);

function isFiniteInRange(value: number, min: number, max: number): boolean {
  return Number.isFinite(value) && value >= min && value <= max;
}

export function validateAudioConfig(cfg: AudioConfig): void {
  const { settings, sfx, events: eventMap, music } = cfg;
  if (
    !isFiniteInRange(settings.masterVolume, 0, 1) ||
    !isFiniteInRange(settings.sfxVolume, 0, 1) ||
    !isFiniteInRange(settings.musicVolume, 0, 1)
  ) {
    throw new Error('audio.json inválido: volumes devem estar entre 0 e 1.');
  }
  if (!settings.storageKey || settings.storageKey.trim() === '') {
    throw new Error('audio.json inválido: "storageKey" não pode ser vazio.');
  }
  if (!Number.isInteger(settings.maxVoices) || settings.maxVoices < 1) {
    throw new Error('audio.json inválido: "maxVoices" deve ser um inteiro >= 1.');
  }
  if (!Number.isFinite(settings.crossfadeSeconds) || settings.crossfadeSeconds < 0) {
    throw new Error('audio.json inválido: "crossfadeSeconds" deve ser finito e >= 0.');
  }
  if (!Number.isFinite(settings.stepDistance) || settings.stepDistance <= 0) {
    throw new Error('audio.json inválido: "stepDistance" deve ser finito e > 0.');
  }
  if (!Number.isFinite(settings.runStepMultiplier) || settings.runStepMultiplier <= 0) {
    throw new Error('audio.json inválido: "runStepMultiplier" deve ser finito e > 0.');
  }

  if (!Array.isArray(sfx) || sfx.length === 0) {
    throw new Error('audio.json inválido: "sfx" deve conter pelo menos um efeito.');
  }

  const seenSfxIds = new Set<string>();
  for (const recipe of sfx) {
    if (!recipe.id || seenSfxIds.has(recipe.id)) {
      throw new Error(`audio.json inválido: id de efeito vazio ou duplicado "${recipe.id}".`);
    }
    seenSfxIds.add(recipe.id);
    if (!recipe.label || recipe.label.trim() === '') {
      throw new Error(`audio.json inválido: efeito "${recipe.id}" sem rótulo.`);
    }
    if (!isFiniteInRange(recipe.pitchJitter, 0, 1)) {
      throw new Error(`audio.json inválido: pitchJitter fora de [0, 1] em "${recipe.id}".`);
    }
    if (!Array.isArray(recipe.layers) || recipe.layers.length === 0) {
      throw new Error(`audio.json inválido: efeito "${recipe.id}" sem camadas.`);
    }
    for (const layer of recipe.layers) {
      if (!VALID_AUDIO_WAVES.has(layer.wave)) {
        throw new Error(`audio.json inválido: onda inválida "${layer.wave}" em "${recipe.id}".`);
      }
      if (!isFiniteInRange(layer.freqStart, 20, 20000) || !isFiniteInRange(layer.freqEnd, 20, 20000)) {
        throw new Error(`audio.json inválido: frequência fora da faixa audível (20..20000) em "${recipe.id}".`);
      }
      if (
        !Number.isFinite(layer.attack) || layer.attack < 0 ||
        !Number.isFinite(layer.sustain) || layer.sustain < 0 ||
        !Number.isFinite(layer.release) || layer.release <= 0 ||
        layer.attack + layer.sustain + layer.release <= 0
      ) {
        throw new Error(`audio.json inválido: envelope inválido em "${recipe.id}".`);
      }
      if (!isFiniteInRange(layer.gain, 0.0001, 1)) {
        throw new Error(`audio.json inválido: ganho de camada fora de (0, 1] em "${recipe.id}".`);
      }
      if (layer.delay !== undefined && (!Number.isFinite(layer.delay) || layer.delay < 0)) {
        throw new Error(`audio.json inválido: delay negativo em "${recipe.id}".`);
      }
      if (layer.filter) {
        if (!VALID_AUDIO_FILTERS.has(layer.filter.type)) {
          throw new Error(`audio.json inválido: tipo de filtro inválido em "${recipe.id}".`);
        }
        if (!isFiniteInRange(layer.filter.freq, 20, 20000)) {
          throw new Error(`audio.json inválido: frequência de filtro fora de 20..20000 em "${recipe.id}".`);
        }
      }
    }
  }

  for (const [eventKey, sfxId] of Object.entries(eventMap)) {
    if (!eventKey || !seenSfxIds.has(sfxId)) {
      throw new Error(
        `audio.json inválido: evento "${eventKey}" aponta para efeito inexistente "${sfxId}".`,
      );
    }
  }

  for (const trackKey of ['city', 'dungeon'] as const) {
    const track = music[trackKey];
    if (!track || track.id !== trackKey) {
      throw new Error(`audio.json inválido: trilha "${trackKey}" ausente ou com id incompatível.`);
    }
    if (!Number.isFinite(track.bpm) || track.bpm <= 0) {
      throw new Error(`audio.json inválido: bpm inválido na trilha "${trackKey}".`);
    }
    if (!Number.isInteger(track.stepsPerBeat) || track.stepsPerBeat < 1) {
      throw new Error(`audio.json inválido: stepsPerBeat inválido na trilha "${trackKey}".`);
    }
    if (!Array.isArray(track.voices) || track.voices.length === 0) {
      throw new Error(`audio.json inválido: trilha "${trackKey}" sem vozes.`);
    }
    for (const voice of track.voices) {
      if (!VALID_MUSIC_WAVES.has(voice.wave)) {
        throw new Error(`audio.json inválido: onda inválida "${voice.wave}" na trilha "${trackKey}".`);
      }
      if (!isFiniteInRange(voice.gain, 0.0001, 1)) {
        throw new Error(`audio.json inválido: ganho inválido na voz "${voice.name}" de "${trackKey}".`);
      }
      if (!isFiniteInRange(voice.filterFreq, 20, 20000)) {
        throw new Error(`audio.json inválido: filterFreq inválido na voz "${voice.name}" de "${trackKey}".`);
      }
      if (!Array.isArray(voice.notes) || voice.notes.length === 0) {
        throw new Error(`audio.json inválido: voz "${voice.name}" de "${trackKey}" sem notas.`);
      }
      for (const note of voice.notes) {
        if (note !== null && !isFiniteInRange(note, 12, 127)) {
          throw new Error(`audio.json inválido: nota MIDI inválida (${note}) na trilha "${trackKey}".`);
        }
      }
    }
  }
}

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

export function validateStaffConfig(
  cfg: StaffConfig,
  validRarities: readonly Rarity[],
): void {
  if (!Array.isArray(cfg.staff) || cfg.staff.length === 0) {
    throw new Error('staff.json inválido: "staff" deve conter pelo menos um funcionário.');
  }
  const raritySet = new Set<Rarity>(validRarities);
  const seenIds = new Set<string>();
  for (const member of cfg.staff) {
    if (!member.id || member.id.trim() === '' || seenIds.has(member.id)) {
      throw new Error(`staff.json inválido: id vazio ou duplicado "${member.id}".`);
    }
    seenIds.add(member.id);
    if (!member.name || member.name.trim() === '') {
      throw new Error(`staff.json inválido: funcionário "${member.id}" sem nome.`);
    }
    if (!member.description || member.description.trim() === '') {
      throw new Error(`staff.json inválido: funcionário "${member.id}" sem descrição.`);
    }
    if (!Array.isArray(member.levels) || member.levels.length === 0) {
      throw new Error(`staff.json inválido: funcionário "${member.id}" sem níveis.`);
    }
    let prevLevel = 0;
    for (const level of member.levels) {
      if (!Number.isInteger(level.level) || level.level < 1 || level.level <= prevLevel) {
        throw new Error(
          `staff.json inválido: níveis de "${member.id}" devem ser inteiros positivos crescentes.`,
        );
      }
      prevLevel = level.level;
      if (!Number.isInteger(level.cost) || level.cost <= 0) {
        throw new Error(
          `staff.json inválido: custo inválido (${level.cost}) no nível ${level.level} de "${member.id}".`,
        );
      }
      if (
        level.maxItemsPerRun !== undefined &&
        (!Number.isInteger(level.maxItemsPerRun) || level.maxItemsPerRun < 0)
      ) {
        throw new Error(
          `staff.json inválido: maxItemsPerRun inválido no nível ${level.level} de "${member.id}".`,
        );
      }
      if (
        level.priceMultiplier !== undefined &&
        (!Number.isFinite(level.priceMultiplier) ||
          level.priceMultiplier <= 0 ||
          level.priceMultiplier > 1)
      ) {
        throw new Error(
          `staff.json inválido: priceMultiplier fora de (0, 1] no nível ${level.level} de "${member.id}".`,
        );
      }
      if (level.allowedRarities !== undefined) {
        if (!Array.isArray(level.allowedRarities) || level.allowedRarities.length === 0) {
          throw new Error(
            `staff.json inválido: allowedRarities vazio no nível ${level.level} de "${member.id}".`,
          );
        }
        for (const rarity of level.allowedRarities) {
          if (!raritySet.has(rarity)) {
            throw new Error(
              `staff.json inválido: raridade desconhecida "${rarity}" no nível ${level.level} de "${member.id}".`,
            );
          }
        }
      }
      if (
        level.passiveGoldPerRun !== undefined &&
        (!Number.isInteger(level.passiveGoldPerRun) || level.passiveGoldPerRun < 0)
      ) {
        throw new Error(
          `staff.json inválido: passiveGoldPerRun inválido no nível ${level.level} de "${member.id}".`,
        );
      }
      if (level.autoStockShowcase !== undefined && typeof level.autoStockShowcase !== 'boolean') {
        throw new Error(
          `staff.json inválido: autoStockShowcase deve ser booleano no nível ${level.level} de "${member.id}".`,
        );
      }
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
validateAudioConfig(audioConfig);
validateStaffConfig(staffConfig, config.rarities);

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
  staff: StaffConfig;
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
  staff: staffConfig,
};
