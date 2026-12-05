import { describe, expect, it } from 'vitest';
import { gameData, saveConfig } from '../data';
import { createCityState } from '../engine/city';
import { createProfile } from '../engine/profile';
import { advanceTutorial, createTutorialState } from '../engine/tutorial';
import {
  deleteSaveSlot,
  deleteTutorialState,
  importSlotSaveJson,
  loadTutorialState,
  saveSlotSnapshot,
  saveTutorialState,
} from './save-storage';

function makeStorage(): Storage {
  const values = new Map<string, string>();
  return {
    get length() { return values.size; },
    clear: () => values.clear(),
    getItem: (key: string) => values.get(key) ?? null,
    key: (index: number) => [...values.keys()][index] ?? null,
    removeItem: (key: string) => { values.delete(key); },
    setItem: (key: string, value: string) => { values.set(key, value); },
  };
}

describe('persistência do tutorial por slot', () => {
  it('slot sem progresso começa do primeiro passo; com progresso começa concluído', () => {
    const storage = makeStorage();
    expect(loadTutorialState(storage, 1, saveConfig, false).step).toBe('controles');
    const done = loadTutorialState(storage, 1, saveConfig, true);
    expect(done.status).toBe('completed');
    expect(done.step).toBeNull();
  });

  it('guarda e recupera o passo em chave própria por slot, sem tocar no save', () => {
    const storage = makeStorage();
    const state = advanceTutorial(createTutorialState(), { type: 'moved', distance: 3 });
    expect(saveTutorialState(storage, 2, state, saveConfig)).toBe(true);
    expect(storage.getItem(`${saveConfig.key}.slot.2.tutorial`)).not.toBeNull();
    expect(storage.getItem(`${saveConfig.key}.slot.2`)).toBeNull();
    expect(loadTutorialState(storage, 2, saveConfig, false).step).toBe('ir-ao-portao');
    expect(loadTutorialState(storage, 1, saveConfig, false).step).toBe('controles');
    // o estado guardado vale mais do que "tem progresso"
    expect(loadTutorialState(storage, 2, saveConfig, true).step).toBe('ir-ao-portao');
  });

  it('JSON inválido volta ao padrão', () => {
    const storage = makeStorage();
    storage.setItem(`${saveConfig.key}.slot.1.tutorial`, '{quebrado');
    expect(loadTutorialState(storage, 1, saveConfig, false).step).toBe('controles');
    storage.setItem(`${saveConfig.key}.slot.1.tutorial`, JSON.stringify({ version: 9 }));
    expect(loadTutorialState(storage, 1, saveConfig, true).status).toBe('completed');
  });

  it('apagar o slot apaga o tutorial dele (e só dele)', () => {
    const storage = makeStorage();
    const state = advanceTutorial(createTutorialState(), { type: 'skip' });
    saveTutorialState(storage, 1, state, saveConfig);
    saveTutorialState(storage, 2, state, saveConfig);
    deleteSaveSlot(storage, 1, saveConfig);
    expect(storage.getItem(`${saveConfig.key}.slot.1.tutorial`)).toBeNull();
    expect(storage.getItem(`${saveConfig.key}.slot.2.tutorial`)).not.toBeNull();
    expect(deleteTutorialState(storage, 2, saveConfig)).toBe(true);
    expect(storage.getItem(`${saveConfig.key}.slot.2.tutorial`)).toBeNull();
  });

  it('importar um save por cima do slot descarta o tutorial antigo', () => {
    const storage = makeStorage();
    const snapshot = { profile: createProfile(gameData), city: createCityState(), shop: null, run: null };
    saveSlotSnapshot(storage, 3, snapshot, gameData, saveConfig);
    saveTutorialState(storage, 3, createTutorialState(), saveConfig);
    const json = JSON.stringify(JSON.parse(storage.getItem(`${saveConfig.key}.slot.3`)!));
    expect(importSlotSaveJson(storage, 3, json, gameData, saveConfig).ok).toBe(true);
    expect(storage.getItem(`${saveConfig.key}.slot.3.tutorial`)).toBeNull();
  });
});
