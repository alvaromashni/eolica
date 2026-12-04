import { describe, expect, it } from 'vitest';
import {
  DEFAULT_USER_SETTINGS,
  USER_SETTINGS_KEY,
  applyReducedMotionPreference,
  clampLookSensitivity,
  loadUserSettings,
  resolveWorld3dEnabled,
  saveUserSettings,
} from './settings';
import type { StorageLike } from './audio/audio';

function makeStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
  };
}

describe('preferências do jogador (settings.ts)', () => {
  it('retorna defaults quando não há storage ou JSON está inválido', () => {
    expect(loadUserSettings(undefined)).toEqual(DEFAULT_USER_SETTINGS);

    const storage = makeStorage();
    expect(loadUserSettings(storage)).toEqual(DEFAULT_USER_SETTINGS);

    storage.setItem(USER_SETTINGS_KEY, '{invalido');
    expect(loadUserSettings(storage)).toEqual(DEFAULT_USER_SETTINGS);
  });

  it('faz clamp de lookSensitivity entre 0.5 e 2.0 e persiste corretamente', () => {
    expect(clampLookSensitivity(0.1)).toBe(0.5);
    expect(clampLookSensitivity(3.5)).toBe(2.0);
    expect(clampLookSensitivity(Number.NaN)).toBe(1.0);
    expect(clampLookSensitivity(1.35)).toBe(1.35);

    const storage = makeStorage();
    expect(
      saveUserSettings(storage, {
        worldMode: '2d',
        lookSensitivity: 2.8,
        reducedMotion: 'on',
      }),
    ).toBe(true);

    expect(loadUserSettings(storage)).toEqual({
      worldMode: '2d',
      lookSensitivity: 2.0,
      reducedMotion: 'on',
    });
  });

  it('resolveWorld3dEnabled respeita precedência: URL > preferência > config', () => {
    // URL sempre vence
    expect(resolveWorld3dEnabled({ world3d: { enabled: false } }, '?mundo=3d', { worldMode: '2d' })).toBe(true);
    expect(resolveWorld3dEnabled({ world3d: { enabled: true } }, '?mundo=0', { worldMode: '3d' })).toBe(false);
    expect(resolveWorld3dEnabled({ world3d: { enabled: true } }, '?mundo=2d', { worldMode: '3d' })).toBe(false);

    // Sem parâmetro na URL, preferência vence config
    expect(resolveWorld3dEnabled({ world3d: { enabled: false } }, '', { worldMode: '3d' })).toBe(true);
    expect(resolveWorld3dEnabled({ world3d: { enabled: true } }, '', { worldMode: '2d' })).toBe(false);

    // Em modo 'auto' (ou sem settings), segue config
    expect(resolveWorld3dEnabled({ world3d: { enabled: true } }, '', { worldMode: 'auto' })).toBe(true);
    expect(resolveWorld3dEnabled({ world3d: { enabled: false } }, '', { worldMode: 'auto' })).toBe(false);
    expect(resolveWorld3dEnabled({ world3d: { enabled: true } }, '')).toBe(true);
  });

  it('applyReducedMotionPreference define ou remove data-reduced-motion no documentElement', () => {
    const dataset: Record<string, string> = {};
    const fakeDoc = { documentElement: { dataset } } as unknown as Document;

    applyReducedMotionPreference('on', fakeDoc);
    expect(dataset.reducedMotion).toBe('true');

    applyReducedMotionPreference('off', fakeDoc);
    expect(dataset.reducedMotion).toBe('false');

    applyReducedMotionPreference('system', fakeDoc);
    expect('reducedMotion' in dataset).toBe(false);
  });
});
