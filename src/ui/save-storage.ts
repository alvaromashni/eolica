import { restoreSave, serializeSave } from '../engine/save';
import {
  createCompletedTutorialState,
  createTutorialState,
  parseTutorialState,
} from '../engine/tutorial';
import type { TutorialState } from '../engine/tutorial';
import type { SaveConfig, SaveReferenceData, SaveSnapshot } from '../engine/save';

export const SAVE_SLOTS = [1, 2, 3] as const;
export type SaveSlotId = (typeof SAVE_SLOTS)[number];

export interface SaveStorageLoadResult {
  snapshot: SaveSnapshot | null;
  error: string | null;
  migrated: boolean;
}

export interface SaveSlotSummary {
  gold: number;
  runsCompleted: number;
  deckSize: number;
  unlockedDungeonsCount: number;
  highestDungeonName: string;
  gameCompleted: boolean;
  savedAt: number | null;
}

export interface SaveSlotEntry {
  slot: SaveSlotId;
  empty: boolean;
  summary: SaveSlotSummary | null;
  error: string | null;
}

export type ImportSlotResult =
  | { ok: true; snapshot: SaveSnapshot }
  | { ok: false; error: string };

interface SaveSlotMeta {
  savedAt?: unknown;
}

function getSlotKey(config: SaveConfig, slot: SaveSlotId): string {
  return `${config.key}.slot.${slot}`;
}

function getSlotMetaKey(config: SaveConfig, slot: SaveSlotId): string {
  return `${config.key}.slot.${slot}.meta`;
}

function getSlotTutorialKey(config: SaveConfig, slot: SaveSlotId): string {
  return `${config.key}.slot.${slot}.tutorial`;
}

function getActiveSlotKey(config: SaveConfig): string {
  return `${config.key}.activeSlot`;
}

function backupCorruptSave(storage: Storage, key: string, raw: string): void {
  try {
    storage.setItem(`${key}.backup.${Date.now()}`, raw);
  } catch {
    // O save original continua intacto mesmo se o backup falhar.
  }
}

function migrateLegacySaveToSlotOne(storage: Storage, config: SaveConfig): void {
  try {
    const slotOneKey = getSlotKey(config, 1);
    if (storage.getItem(slotOneKey) !== null) return;
    const legacyRaw = storage.getItem(config.key);
    if (legacyRaw === null) return;
    storage.setItem(slotOneKey, legacyRaw);
  } catch {
    // Se não for possível migrar agora, tenta novamente na próxima leitura.
  }
}

function readSlotSavedAt(storage: Storage, config: SaveConfig, slot: SaveSlotId): number | null {
  try {
    const rawMeta = storage.getItem(getSlotMetaKey(config, slot));
    if (!rawMeta) return null;
    const parsed = JSON.parse(rawMeta) as SaveSlotMeta | null;
    if (parsed && typeof parsed.savedAt === 'number' && Number.isFinite(parsed.savedAt)) {
      return parsed.savedAt;
    }
    return null;
  } catch {
    return null;
  }
}

function buildSlotSummary(
  snapshot: SaveSnapshot,
  data: SaveReferenceData,
  savedAt: number | null,
): SaveSlotSummary {
  const allDungeons = [...data.dungeonsById.values()];
  const unlockedIds =
    snapshot.profile.unlockedDungeons && snapshot.profile.unlockedDungeons.length > 0
      ? snapshot.profile.unlockedDungeons
      : allDungeons.length > 0
        ? [allDungeons[0]!.id]
        : [];
  const unlockedSet = new Set(unlockedIds);

  let highestDungeonName = allDungeons[0]?.name ?? 'Cripta';
  for (const dungeon of allDungeons) {
    if (unlockedSet.has(dungeon.id)) {
      highestDungeonName = dungeon.name;
    }
  }

  return {
    gold: snapshot.profile.gold,
    runsCompleted: snapshot.profile.runsCompleted ?? 0,
    deckSize: snapshot.profile.deck.length,
    unlockedDungeonsCount: unlockedSet.size,
    highestDungeonName,
    gameCompleted: snapshot.profile.gameCompleted === true,
    savedAt,
  };
}

export function loadGameSnapshot(
  storage: Storage | undefined,
  data: SaveReferenceData,
  config: SaveConfig,
): SaveStorageLoadResult {
  if (!storage) return { snapshot: null, error: null, migrated: false };
  let raw: string | null;
  try {
    raw = storage.getItem(config.key);
  } catch {
    return { snapshot: null, error: 'Não foi possível ler o save local.', migrated: false };
  }
  if (raw === null) return { snapshot: null, error: null, migrated: false };

  const result = restoreSave(raw, data, config);
  if (!result.ok) {
    backupCorruptSave(storage, config.key, raw);
    return { snapshot: null, error: result.message, migrated: false };
  }
  return { snapshot: result.snapshot, error: null, migrated: result.migrated };
}

export function saveGameSnapshot(
  storage: Storage | undefined,
  snapshot: SaveSnapshot,
  data: SaveReferenceData,
  config: SaveConfig,
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(config.key, serializeSave(snapshot, data, config));
    return true;
  } catch {
    return false;
  }
}

export function getActiveSaveSlot(
  storage: Storage | undefined,
  config: SaveConfig,
): SaveSlotId {
  if (!storage) return 1;
  try {
    const raw = storage.getItem(getActiveSlotKey(config));
    if (raw === '1') return 1;
    if (raw === '2') return 2;
    if (raw === '3') return 3;
    return 1;
  } catch {
    return 1;
  }
}

export function setActiveSaveSlot(
  storage: Storage | undefined,
  slot: SaveSlotId,
  config: SaveConfig,
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(getActiveSlotKey(config), String(slot));
    return true;
  } catch {
    return false;
  }
}

export function loadSlotSnapshot(
  storage: Storage | undefined,
  slot: SaveSlotId,
  data: SaveReferenceData,
  config: SaveConfig,
): SaveStorageLoadResult {
  if (!storage) return { snapshot: null, error: null, migrated: false };
  if (slot === 1) {
    migrateLegacySaveToSlotOne(storage, config);
  }
  const key = getSlotKey(config, slot);
  let raw: string | null;
  try {
    raw = storage.getItem(key);
  } catch {
    return { snapshot: null, error: 'Não foi possível ler o save local.', migrated: false };
  }
  if (raw === null) return { snapshot: null, error: null, migrated: false };

  const result = restoreSave(raw, data, config);
  if (!result.ok) {
    backupCorruptSave(storage, key, raw);
    return { snapshot: null, error: result.message, migrated: false };
  }
  return { snapshot: result.snapshot, error: null, migrated: result.migrated };
}

export function saveSlotSnapshot(
  storage: Storage | undefined,
  slot: SaveSlotId,
  snapshot: SaveSnapshot,
  data: SaveReferenceData,
  config: SaveConfig,
): boolean {
  if (!storage) return false;
  try {
    const serialized = serializeSave(snapshot, data, config);
    storage.setItem(getSlotKey(config, slot), serialized);
    try {
      storage.setItem(getSlotMetaKey(config, slot), JSON.stringify({ savedAt: Date.now() }));
    } catch {
      // Metadado de data é opcional; não invalida o save.
    }
    setActiveSaveSlot(storage, slot, config);
    return true;
  } catch {
    return false;
  }
}

export function deleteSaveSlot(
  storage: Storage | undefined,
  slot: SaveSlotId,
  config: SaveConfig,
): boolean {
  if (!storage) return false;
  try {
    storage.removeItem(getSlotKey(config, slot));
    storage.removeItem(getSlotMetaKey(config, slot));
    storage.removeItem(getSlotTutorialKey(config, slot));
    if (slot === 1) {
      storage.removeItem(config.key);
    }
    if (storage.getItem(getActiveSlotKey(config)) === String(slot)) {
      storage.removeItem(getActiveSlotKey(config));
    }
    return true;
  } catch {
    return false;
  }
}

export function listSaveSlots(
  storage: Storage | undefined,
  data: SaveReferenceData,
  config: SaveConfig,
): SaveSlotEntry[] {
  if (storage) {
    migrateLegacySaveToSlotOne(storage, config);
  }

  return SAVE_SLOTS.map((slot): SaveSlotEntry => {
    if (!storage) {
      return { slot, empty: true, summary: null, error: null };
    }
    const key = getSlotKey(config, slot);
    let raw: string | null;
    try {
      raw = storage.getItem(key);
    } catch {
      return { slot, empty: false, summary: null, error: 'Não foi possível ler este slot.' };
    }
    if (raw === null) {
      return { slot, empty: true, summary: null, error: null };
    }
    const result = restoreSave(raw, data, config);
    if (!result.ok) {
      return { slot, empty: false, summary: null, error: result.message };
    }
    const savedAt = readSlotSavedAt(storage, config, slot);
    return {
      slot,
      empty: false,
      summary: buildSlotSummary(result.snapshot, data, savedAt),
      error: null,
    };
  });
}

export function exportSlotSaveJson(
  storage: Storage | undefined,
  slot: SaveSlotId,
  data: SaveReferenceData,
  config: SaveConfig,
): string | null {
  const loaded = loadSlotSnapshot(storage, slot, data, config);
  if (!loaded.snapshot) return null;
  try {
    const raw = serializeSave(loaded.snapshot, data, config);
    return JSON.stringify(JSON.parse(raw), null, 2);
  } catch {
    return null;
  }
}

export function importSlotSaveJson(
  storage: Storage | undefined,
  slot: SaveSlotId,
  rawJson: string,
  data: SaveReferenceData,
  config: SaveConfig,
): ImportSlotResult {
  const restored = restoreSave(rawJson, data, config);
  if (!restored.ok) {
    return { ok: false, error: restored.message };
  }
  const saved = saveSlotSnapshot(storage, slot, restored.snapshot, data, config);
  if (saved) {
    try {
      storage?.removeItem(getSlotTutorialKey(config, slot));
    } catch {
      // Sem acesso ao armazenamento: o tutorial é recalculado a partir do save.
    }
  }
  if (!saved) {
    return { ok: false, error: 'Não foi possível gravar o save no navegador.' };
  }
  return { ok: true, snapshot: restored.snapshot };
}

/**
 * Tutorial do slot, guardado em chave própria (o schema do save não muda).
 * Sem estado guardado: slot com runs concluídas começa com o tutorial concluído,
 * slot novo começa do primeiro passo.
 */
export function loadTutorialState(
  storage: Storage | undefined,
  slot: SaveSlotId,
  config: SaveConfig,
  hasProgress: boolean,
): TutorialState {
  const fallback = hasProgress ? createCompletedTutorialState() : createTutorialState();
  if (!storage) return fallback;
  try {
    const raw = storage.getItem(getSlotTutorialKey(config, slot));
    if (raw === null) return fallback;
    return parseTutorialState(JSON.parse(raw)) ?? fallback;
  } catch {
    return fallback;
  }
}

export function saveTutorialState(
  storage: Storage | undefined,
  slot: SaveSlotId,
  state: TutorialState,
  config: SaveConfig,
): boolean {
  if (!storage) return false;
  try {
    const { stamp: _stamp, ...persisted } = state;
    storage.setItem(getSlotTutorialKey(config, slot), JSON.stringify(persisted));
    return true;
  } catch {
    return false;
  }
}

export function deleteTutorialState(
  storage: Storage | undefined,
  slot: SaveSlotId,
  config: SaveConfig,
): boolean {
  if (!storage) return false;
  try {
    storage.removeItem(getSlotTutorialKey(config, slot));
    return true;
  } catch {
    return false;
  }
}
