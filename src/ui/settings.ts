import type { ControlsConfig } from '../engine/types';
import type { StorageLike } from './audio/audio';

export type WorldModePreference = 'auto' | '3d' | '2d';
export type ReducedMotionPreference = 'system' | 'on' | 'off';

export interface UserSettings {
  worldMode: WorldModePreference;
  lookSensitivity: number;
  reducedMotion: ReducedMotionPreference;
}

export const USER_SETTINGS_KEY = 'eolica.settings.v1';
export const LOOK_SENSITIVITY_MIN = 0.5;
export const LOOK_SENSITIVITY_MAX = 2.0;

export const DEFAULT_USER_SETTINGS: Readonly<UserSettings> = {
  worldMode: 'auto',
  lookSensitivity: 1.0,
  reducedMotion: 'system',
};

export function clampLookSensitivity(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_USER_SETTINGS.lookSensitivity;
  const clamped = Math.max(LOOK_SENSITIVITY_MIN, Math.min(LOOK_SENSITIVITY_MAX, value));
  return Math.round(clamped * 100) / 100;
}

function isWorldMode(value: unknown): value is WorldModePreference {
  return value === 'auto' || value === '3d' || value === '2d';
}

function isReducedMotion(value: unknown): value is ReducedMotionPreference {
  return value === 'system' || value === 'on' || value === 'off';
}

export function loadUserSettings(storage?: StorageLike): UserSettings {
  const defaults: UserSettings = { ...DEFAULT_USER_SETTINGS };
  if (!storage) return defaults;
  try {
    const raw = storage.getItem(USER_SETTINGS_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<UserSettings> | null;
    if (!parsed || typeof parsed !== 'object') return defaults;
    return {
      worldMode: isWorldMode(parsed.worldMode) ? parsed.worldMode : defaults.worldMode,
      lookSensitivity:
        typeof parsed.lookSensitivity === 'number'
          ? clampLookSensitivity(parsed.lookSensitivity)
          : defaults.lookSensitivity,
      reducedMotion: isReducedMotion(parsed.reducedMotion)
        ? parsed.reducedMotion
        : defaults.reducedMotion,
    };
  } catch {
    return defaults;
  }
}

export function saveUserSettings(
  storage: StorageLike | undefined,
  settings: UserSettings,
): boolean {
  if (!storage) return false;
  const normalized: UserSettings = {
    worldMode: isWorldMode(settings.worldMode) ? settings.worldMode : DEFAULT_USER_SETTINGS.worldMode,
    lookSensitivity: clampLookSensitivity(settings.lookSensitivity),
    reducedMotion: isReducedMotion(settings.reducedMotion)
      ? settings.reducedMotion
      : DEFAULT_USER_SETTINGS.reducedMotion,
  };
  try {
    storage.setItem(USER_SETTINGS_KEY, JSON.stringify(normalized));
    return true;
  } catch {
    return false;
  }
}

export function applyReducedMotionPreference(
  pref: ReducedMotionPreference,
  doc: Document | undefined = typeof document !== 'undefined' ? document : undefined,
): void {
  const root = doc?.documentElement;
  if (!root) return;
  if (pref === 'on') {
    root.dataset.reducedMotion = 'true';
  } else if (pref === 'off') {
    root.dataset.reducedMotion = 'false';
  } else {
    delete root.dataset.reducedMotion;
  }
}

export function resolveWorld3dEnabled(
  config: { world3d?: { enabled: boolean } },
  search = typeof window !== 'undefined' ? window.location.search : '',
  settings?: Pick<UserSettings, 'worldMode'>,
): boolean {
  const param = new URLSearchParams(search).get('mundo');
  if (param === '3d') return true;
  if (param === '0' || param === '2d' || param === 'dom') return false;
  if (settings?.worldMode === '3d') return true;
  if (settings?.worldMode === '2d') return false;
  return config.world3d?.enabled === true;
}

export function scaleControlsSensitivity(
  controls: ControlsConfig,
  lookSensitivity: number,
): ControlsConfig {
  const mult = clampLookSensitivity(lookSensitivity);
  return {
    ...controls,
    mouseSensitivityYaw: controls.mouseSensitivityYaw * mult,
    mouseSensitivityPitch: controls.mouseSensitivityPitch * mult,
    touchSensitivityYaw: controls.touchSensitivityYaw * mult,
    touchSensitivityPitch: controls.touchSensitivityPitch * mult,
  };
}
