import type { CombatEvent } from '../../engine/combat';
import type { DoorState } from '../../engine/doors';
import type { Shop3dEvent } from '../../engine/shop3d';
import type { AudioConfig, AudioSfxRecipe, ShopReactionKind } from '../../engine/types';
import { createMusicPlayer } from './music';
import type { MusicPlayer, MusicSelection, VisibilityDocumentLike } from './music';
import { createSfxSynth } from './synth';
import type { AudioContextLike, GainNodeLike, SfxSynth } from './synth';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface AudioSettings {
  masterVolume: number;
  sfxVolume: number;
  musicVolume: number;
  muted: boolean;
}

export type CombatAudioEvent = CombatEvent | { kind: 'card_played' };

export type ShopAudioEvent =
  | { kind: 'item_placed' }
  | { kind: 'item_removed' }
  | { kind: 'price_changed' }
  | { kind: 'sale' }
  | { kind: 'reaction'; reaction: ShopReactionKind };

export type CityAudioEvent =
  | { kind: 'purchase' }
  | { kind: 'card_upgraded' };

export type WorldAudioEvent =
  | { kind: 'door_open' }
  | { kind: 'door_close' }
  | { kind: 'step' };

export type UiAudioEvent = { kind: 'click' };

export type AudioEventSource = 'combat' | 'shop' | 'shop3d' | 'city' | 'world' | 'ui';

export type AudioEventPayload =
  | CombatAudioEvent
  | ShopAudioEvent
  | Shop3dEvent
  | CityAudioEvent
  | WorldAudioEvent
  | UiAudioEvent
  | string
  | Record<string, unknown>;

export interface GestureTargetLike {
  addEventListener(type: 'pointerdown' | 'keydown', listener: () => void, options?: AddEventListenerOptions): void;
  removeEventListener(type: 'pointerdown' | 'keydown', listener: () => void): void;
}

export interface CreateAudioOptions {
  config: AudioConfig;
  storage?: StorageLike;
  createContext?: () => AudioContextLike | null;
  documentRef?: VisibilityDocumentLike;
  gestureTarget?: GestureTargetLike | null;
  rng?: () => number;
  autoMusicTimer?: boolean;
}

export interface AudioController {
  handleEvents(source: AudioEventSource, events: readonly AudioEventPayload[]): void;
  playSfx(id: string): boolean;
  playEvent(eventKey: string): boolean;
  setMusic(track: MusicSelection): void;
  getMusic(): MusicSelection;
  setSfxVolume(volume: number): void;
  setMusicVolume(volume: number): void;
  setMasterVolume(volume: number): void;
  setMuted(muted: boolean): void;
  toggleMuted(): void;
  getSettings(): AudioSettings;
  getConfig(): AudioConfig;
  subscribe(listener: (settings: AudioSettings) => void): () => void;
  unlock(): void;
  isUnlocked(): boolean;
  destroy(): void;
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

export function loadAudioPreferences(
  storage: StorageLike | undefined,
  config: AudioConfig,
): AudioSettings {
  const defaults: AudioSettings = {
    masterVolume: clamp01(config.settings.masterVolume),
    sfxVolume: clamp01(config.settings.sfxVolume),
    musicVolume: clamp01(config.settings.musicVolume),
    muted: false,
  };
  if (!storage) return defaults;
  try {
    const raw = storage.getItem(config.settings.storageKey);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<AudioSettings> | null;
    if (!parsed || typeof parsed !== 'object') return defaults;
    return {
      masterVolume:
        typeof parsed.masterVolume === 'number' && Number.isFinite(parsed.masterVolume)
          ? clamp01(parsed.masterVolume)
          : defaults.masterVolume,
      sfxVolume:
        typeof parsed.sfxVolume === 'number' && Number.isFinite(parsed.sfxVolume)
          ? clamp01(parsed.sfxVolume)
          : defaults.sfxVolume,
      musicVolume:
        typeof parsed.musicVolume === 'number' && Number.isFinite(parsed.musicVolume)
          ? clamp01(parsed.musicVolume)
          : defaults.musicVolume,
      muted: typeof parsed.muted === 'boolean' ? parsed.muted : defaults.muted,
    };
  } catch {
    return defaults;
  }
}

export function saveAudioPreferences(
  storage: StorageLike | undefined,
  key: string,
  settings: AudioSettings,
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(key, JSON.stringify(settings));
    return true;
  } catch {
    return false;
  }
}

export function createBrowserAudioContext(): AudioContextLike | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    AudioContext?: new () => AudioContext;
    webkitAudioContext?: new () => AudioContext;
  };
  const Ctor = win.AudioContext ?? win.webkitAudioContext;
  if (!Ctor) return null;
  try {
    return new Ctor() as unknown as AudioContextLike;
  } catch {
    return null;
  }
}

function resolveEventKey(source: AudioEventSource, event: AudioEventPayload): string | null {
  if (typeof event === 'string') {
    return event;
  }
  if (!event || typeof event !== 'object') {
    return null;
  }

  if (source === 'combat') {
    const kind = (event as { kind?: unknown }).kind;
    if (typeof kind !== 'string') return null;
    if (kind === 'card_played') return 'combat.card_played';
    if (kind === 'damage') return 'combat.damage';
    if (kind === 'block_gained') return 'combat.block_gained';
    if (kind === 'status_applied') {
      const status = (event as { status?: unknown }).status;
      return typeof status === 'string' ? `combat.status_applied.${status}` : null;
    }
    if (kind === 'status_cleansed') return 'combat.status_cleansed';
    if (kind === 'enemy_died') return 'combat.enemy_died';
    if (kind === 'victory') return 'combat.victory';
    if (kind === 'defeat') return 'combat.defeat';
    return null;
  }

  if (source === 'shop') {
    const kind = (event as { kind?: unknown }).kind;
    if (typeof kind !== 'string') return null;
    if (kind === 'item_placed') return 'shop.item_placed';
    if (kind === 'item_removed') return 'shop.item_removed';
    if (kind === 'price_changed') return 'shop.price_changed';
    if (kind === 'sale') return 'shop.sale';
    if (kind === 'reaction') {
      const reaction = (event as { reaction?: unknown }).reaction;
      return typeof reaction === 'string' ? `shop.reaction.${reaction}` : null;
    }
    return null;
  }

  if (source === 'shop3d') {
    const type = (event as { type?: unknown }).type;
    if (typeof type !== 'string') return null;
    if (type === 'shelfItemPlaced') return 'shop.item_placed';
    if (type === 'shelfItemRemoved') return 'shop.item_removed';
    if (type === 'priceChanged') return 'shop.price_changed';
    if (type === 'saleCompleted') return 'shop.sale';
    if (type === 'customerEntered') return 'shop3d.customerEntered';
    if (type === 'customerRejected') return 'shop.reaction.rejected';
    if (type === 'customerReacted') {
      const reaction = (event as { reaction?: unknown }).reaction;
      return typeof reaction === 'string' ? `shop.reaction.${reaction}` : null;
    }
    return null;
  }

  if (source === 'city') {
    const kind = (event as { kind?: unknown }).kind;
    if (kind === 'purchase') return 'city.purchase';
    if (kind === 'card_upgraded') return 'card.upgraded';
    return null;
  }

  if (source === 'world') {
    const kind = (event as { kind?: unknown }).kind;
    if (kind === 'door_open') return 'door.open';
    if (kind === 'door_close') return 'door.close';
    if (kind === 'step') return 'player.step';
    return null;
  }

  if (source === 'ui') {
    const kind = (event as { kind?: unknown }).kind;
    if (kind === 'click') return 'ui.click';
    return null;
  }

  return null;
}

export function createAudio(options: CreateAudioOptions): AudioController {
  const { config, storage } = options;
  const createCtx = options.createContext ?? createBrowserAudioContext;
  const gestureTarget: GestureTargetLike | null =
    options.gestureTarget !== undefined
      ? options.gestureTarget
      : typeof window !== 'undefined'
        ? window
        : null;

  const recipesById = new Map<string, AudioSfxRecipe>(
    config.sfx.map((recipe) => [recipe.id, recipe]),
  );

  let settings: AudioSettings = loadAudioPreferences(storage, config);
  let desiredMusic: MusicSelection = 'none';
  let ctx: AudioContextLike | null = null;
  let masterGain: GainNodeLike | null = null;
  let sfxGain: GainNodeLike | null = null;
  let musicGain: GainNodeLike | null = null;
  let synth: SfxSynth | null = null;
  let musicPlayer: MusicPlayer | null = null;
  let unlocked = false;
  let destroyed = false;

  const listeners = new Set<(next: AudioSettings) => void>();

  function applyGains(): void {
    if (!ctx || !masterGain || !sfxGain || !musicGain) return;
    const now = ctx.currentTime;
    const masterValue = settings.muted ? 0 : settings.masterVolume;
    masterGain.gain.setValueAtTime(masterValue, now);
    masterGain.gain.value = masterValue;
    sfxGain.gain.setValueAtTime(settings.sfxVolume, now);
    sfxGain.gain.value = settings.sfxVolume;
    musicGain.gain.setValueAtTime(settings.musicVolume, now);
    musicGain.gain.value = settings.musicVolume;
  }

  function notifySettings(): void {
    const copy = { ...settings };
    for (const listener of listeners) {
      listener(copy);
    }
  }

  function persistAndApply(): void {
    saveAudioPreferences(storage, config.settings.storageKey, settings);
    applyGains();
    notifySettings();
  }

  function ensureContext(): boolean {
    if (destroyed) return false;
    if (ctx) return true;

    let created: AudioContextLike | null = null;
    try {
      created = createCtx();
    } catch {
      created = null;
    }
    if (!created) return false;

    ctx = created;
    masterGain = ctx.createGain();
    sfxGain = ctx.createGain();
    musicGain = ctx.createGain();

    sfxGain.connect(masterGain);
    musicGain.connect(masterGain);
    masterGain.connect(ctx.destination);

    applyGains();

    synth = createSfxSynth(ctx, sfxGain, config.settings.maxVoices, options.rng);
    musicPlayer = createMusicPlayer(
      ctx,
      musicGain,
      config.music,
      config.settings.crossfadeSeconds,
      {
        documentRef: options.documentRef,
        autoTimer: options.autoMusicTimer,
      },
    );
    return true;
  }

  function detachGestureListeners(): void {
    if (!gestureTarget) return;
    gestureTarget.removeEventListener('pointerdown', onFirstGesture);
    gestureTarget.removeEventListener('keydown', onFirstGesture);
  }

  function unlock(): void {
    if (destroyed) return;
    if (!ensureContext() || !ctx) return;

    unlocked = true;
    detachGestureListeners();

    if (ctx.state === 'suspended') {
      try {
        const res = ctx.resume();
        if (res && typeof res.catch === 'function') {
          res.catch(() => {
            // Autoplay bloqueado: permanece mudo sem erro.
          });
        }
      } catch {
        // Ignora falha de autoplay.
      }
    }

    if (musicPlayer && desiredMusic !== 'none') {
      musicPlayer.setTrack(desiredMusic);
    }
  }

  function onFirstGesture(): void {
    unlock();
  }

  if (gestureTarget) {
    gestureTarget.addEventListener('pointerdown', onFirstGesture, { passive: true });
    gestureTarget.addEventListener('keydown', onFirstGesture, { passive: true });
  }

  function playSfx(id: string): boolean {
    if (destroyed) return false;
    const recipe = recipesById.get(id);
    if (!recipe) return false;
    if (!unlocked) return false;
    if (!ensureContext() || !synth) return false;
    return synth.play(recipe);
  }

  function playEvent(eventKey: string): boolean {
    const sfxId = config.events[eventKey];
    if (!sfxId) return false;
    return playSfx(sfxId);
  }

  function handleEvents(source: AudioEventSource, events: readonly AudioEventPayload[]): void {
    if (destroyed || events.length === 0) return;
    const playedKeys = new Set<string>();
    for (const event of events) {
      const key = resolveEventKey(source, event);
      if (!key || playedKeys.has(key)) continue;
      playedKeys.add(key);
      playEvent(key);
    }
  }

  function setMusic(track: MusicSelection): void {
    if (destroyed) return;
    desiredMusic = track;
    if (musicPlayer && unlocked) {
      musicPlayer.setTrack(track);
    }
  }

  return {
    handleEvents,
    playSfx,
    playEvent,
    setMusic,
    getMusic: () => desiredMusic,
    setSfxVolume(volume: number): void {
      settings = { ...settings, sfxVolume: clamp01(volume) };
      persistAndApply();
    },
    setMusicVolume(volume: number): void {
      settings = { ...settings, musicVolume: clamp01(volume) };
      persistAndApply();
    },
    setMasterVolume(volume: number): void {
      settings = { ...settings, masterVolume: clamp01(volume) };
      persistAndApply();
    },
    setMuted(muted: boolean): void {
      settings = { ...settings, muted: Boolean(muted) };
      persistAndApply();
    },
    toggleMuted(): void {
      settings = { ...settings, muted: !settings.muted };
      persistAndApply();
    },
    getSettings: () => ({ ...settings }),
    getConfig: () => config,
    subscribe(listener: (next: AudioSettings) => void): () => void {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    unlock,
    isUnlocked: () => unlocked,
    destroy(): void {
      if (destroyed) return;
      destroyed = true;
      detachGestureListeners();
      listeners.clear();
      synth?.stopAll();
      musicPlayer?.destroy();
      try {
        masterGain?.disconnect();
        sfxGain?.disconnect();
        musicGain?.disconnect();
      } catch {
        // Ignora desconexão duplicada
      }
      if (ctx?.close) {
        try {
          const closing = ctx.close();
          if (closing && typeof closing.catch === 'function') {
            closing.catch(() => {});
          }
        } catch {
          // Ignora falha ao fechar contexto
        }
      }
      ctx = null;
      synth = null;
      musicPlayer = null;
    },
  };
}

export interface FootstepTracker {
  update(dx: number, dz: number, running: boolean): boolean;
  reset(): void;
}

export function createFootstepTracker(
  stepDistance: number,
  runStepMultiplier: number,
): FootstepTracker {
  const threshold = Math.max(0.1, stepDistance);
  const runMult = Math.max(0.1, runStepMultiplier);
  let distance = 0;

  return {
    update(dx: number, dz: number, running: boolean): boolean {
      const moved = Math.hypot(dx, dz);
      if (moved <= 0.0001) return false;
      distance += moved * (running ? runMult : 1);
      if (distance >= threshold) {
        distance %= threshold;
        return true;
      }
      return false;
    },
    reset(): void {
      distance = 0;
    },
  };
}

export function diffDoorEvents(
  prevDoors: readonly DoorState[],
  nextDoors: readonly DoorState[],
): WorldAudioEvent[] {
  const events: WorldAudioEvent[] = [];
  for (const next of nextDoors) {
    const prev = prevDoors.find((d) => d.id === next.id);
    if (!prev || prev.open === next.open) continue;
    events.push({ kind: next.open ? 'door_open' : 'door_close' });
  }
  return events;
}
