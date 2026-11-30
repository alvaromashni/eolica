import { describe, expect, it } from 'vitest';
import { gameData, saveConfig } from '../data';
import { createCityState } from '../engine/city';
import { createProfile } from '../engine/profile';
import { loadGameSnapshot, saveGameSnapshot } from './save-storage';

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

describe('adaptador de save local da UI', () => {
  it('salva e carrega o snapshot sem expor localStorage ao engine', () => {
    const storage = makeStorage();
    const snapshot = {
      profile: createProfile(gameData),
      city: createCityState(),
      shop: null,
      run: null,
    };
    expect(saveGameSnapshot(storage, snapshot, gameData, saveConfig)).toBe(true);
    expect(loadGameSnapshot(storage, gameData, saveConfig).snapshot).toEqual(snapshot);
  });

  it('faz backup de JSON corrompido e devolve estado vazio sem apagar o original', () => {
    const storage = makeStorage();
    storage.setItem(saveConfig.key, '{quebrado');
    const result = loadGameSnapshot(storage, gameData, saveConfig);
    expect(result.snapshot).toBeNull();
    expect(result.error).not.toBeNull();
    expect(storage.getItem(saveConfig.key)).toBe('{quebrado');
    expect(storage.length).toBe(2);
  });
});
