import { describe, expect, it } from 'vitest';
import { gameData, saveConfig } from '../data';
import { createCityState } from '../engine/city';
import { createProfile } from '../engine/profile';
import type { SaveSnapshot } from '../engine/save';
import {
  deleteSaveSlot,
  exportSlotSaveJson,
  getActiveSaveSlot,
  importSlotSaveJson,
  listSaveSlots,
  loadGameSnapshot,
  loadSlotSnapshot,
  saveGameSnapshot,
  saveSlotSnapshot,
  setActiveSaveSlot,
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

function makeSnapshot(overrides: Partial<SaveSnapshot['profile']> = {}): SaveSnapshot {
  return {
    profile: {
      ...createProfile(gameData),
      ...overrides,
    },
    city: createCityState(),
    shop: null,
    run: null,
  };
}

describe('adaptador de save local da UI', () => {
  it('salva e carrega o snapshot legado sem expor localStorage ao engine', () => {
    const storage = makeStorage();
    const snapshot = makeSnapshot();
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

  it('suporta 3 slots independentes, listagem com resumo e controle de slot ativo', () => {
    const storage = makeStorage();
    const snap1 = makeSnapshot({ gold: 120, runsCompleted: 2 });
    const snap2 = makeSnapshot({ gold: 450, runsCompleted: 5, gameCompleted: true });

    expect(saveSlotSnapshot(storage, 1, snap1, gameData, saveConfig)).toBe(true);
    expect(getActiveSaveSlot(storage, saveConfig)).toBe(1);

    expect(saveSlotSnapshot(storage, 2, snap2, gameData, saveConfig)).toBe(true);
    expect(getActiveSaveSlot(storage, saveConfig)).toBe(2);

    setActiveSaveSlot(storage, 3, saveConfig);
    expect(getActiveSaveSlot(storage, saveConfig)).toBe(3);

    const slots = listSaveSlots(storage, gameData, saveConfig);
    expect(slots).toHaveLength(3);

    expect(slots[0]!.slot).toBe(1);
    expect(slots[0]!.empty).toBe(false);
    expect(slots[0]!.summary?.gold).toBe(120);
    expect(slots[0]!.summary?.runsCompleted).toBe(2);
    expect(slots[0]!.summary?.gameCompleted).toBe(false);
    expect(typeof slots[0]!.summary?.savedAt).toBe('number');

    expect(slots[1]!.slot).toBe(2);
    expect(slots[1]!.empty).toBe(false);
    expect(slots[1]!.summary?.gold).toBe(450);
    expect(slots[1]!.summary?.gameCompleted).toBe(true);

    expect(slots[2]!.slot).toBe(3);
    expect(slots[2]!.empty).toBe(true);
    expect(slots[2]!.summary).toBeNull();

    expect(loadSlotSnapshot(storage, 1, gameData, saveConfig).snapshot).toEqual(snap1);
    expect(loadSlotSnapshot(storage, 2, gameData, saveConfig).snapshot).toEqual(snap2);
    expect(loadSlotSnapshot(storage, 3, gameData, saveConfig).snapshot).toBeNull();
  });

  it('migra automaticamente save legado da chave principal para o Slot 1 quando vazio', () => {
    const storage = makeStorage();
    const legacy = makeSnapshot({ gold: 333, runsCompleted: 3 });
    expect(saveGameSnapshot(storage, legacy, gameData, saveConfig)).toBe(true);

    const slots = listSaveSlots(storage, gameData, saveConfig);
    expect(slots[0]!.empty).toBe(false);
    expect(slots[0]!.summary?.gold).toBe(333);
    expect(slots[1]!.empty).toBe(true);
    expect(slots[2]!.empty).toBe(true);

    const loaded = loadSlotSnapshot(storage, 1, gameData, saveConfig);
    expect(loaded.snapshot).toEqual(legacy);
  });

  it('deleteSaveSlot apaga o slot e limpa a chave legada ao apagar o Slot 1 para não re-migrar', () => {
    const storage = makeStorage();
    const legacy = makeSnapshot({ gold: 250 });
    saveGameSnapshot(storage, legacy, gameData, saveConfig);

    // Migra para o Slot 1
    expect(loadSlotSnapshot(storage, 1, gameData, saveConfig).snapshot).toEqual(legacy);

    // Apaga o Slot 1
    expect(deleteSaveSlot(storage, 1, saveConfig)).toBe(true);
    expect(storage.getItem(saveConfig.key)).toBeNull();

    // Não deve re-migrar ao listar ou carregar novamente
    const slotsAfter = listSaveSlots(storage, gameData, saveConfig);
    expect(slotsAfter[0]!.empty).toBe(true);
    expect(loadSlotSnapshot(storage, 1, gameData, saveConfig).snapshot).toBeNull();
  });

  it('exporta JSON válido de um slot e importa para outro slot validando via restoreSave', () => {
    const storage = makeStorage();
    const snap = makeSnapshot({ gold: 777, runsCompleted: 4 });
    saveSlotSnapshot(storage, 1, snap, gameData, saveConfig);

    const exported = exportSlotSaveJson(storage, 1, gameData, saveConfig);
    expect(exported).not.toBeNull();
    expect(exportSlotSaveJson(storage, 3, gameData, saveConfig)).toBeNull();

    const imported = importSlotSaveJson(storage, 3, exported!, gameData, saveConfig);
    expect(imported.ok).toBe(true);
    if (imported.ok) {
      expect(imported.snapshot).toEqual(snap);
    }
    expect(loadSlotSnapshot(storage, 3, gameData, saveConfig).snapshot).toEqual(snap);

    const badJson = importSlotSaveJson(storage, 2, '{invalido', gameData, saveConfig);
    expect(badJson.ok).toBe(false);
    expect(loadSlotSnapshot(storage, 2, gameData, saveConfig).snapshot).toBeNull();

    const badRef = importSlotSaveJson(
      storage,
      2,
      JSON.stringify({ version: saveConfig.version, profile: { gold: -10 } }),
      gameData,
      saveConfig,
    );
    expect(badRef.ok).toBe(false);
    expect(loadSlotSnapshot(storage, 2, gameData, saveConfig).snapshot).toBeNull();
  });
});
