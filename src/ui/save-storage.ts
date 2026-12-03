import { restoreSave, serializeSave } from '../engine/save';
import type { SaveConfig, SaveReferenceData, SaveSnapshot } from '../engine/save';

export interface SaveStorageLoadResult {
  snapshot: SaveSnapshot | null;
  error: string | null;
  migrated: boolean;
}

function backupCorruptSave(storage: Storage, key: string, raw: string): void {
  try {
    storage.setItem(`${key}.backup.${Date.now()}`, raw);
  } catch {
    // O save original continua intacto mesmo se o backup falhar.
  }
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
