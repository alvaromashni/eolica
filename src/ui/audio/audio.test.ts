import { describe, expect, it } from 'vitest';
import { audioConfig } from '../../data';
import {
  createAudio,
  createFootstepTracker,
  diffDoorEvents,
} from './audio';
import type { GestureTargetLike, StorageLike } from './audio';
import { FakeAudioContext } from './fakeAudioContext';

function createMemoryStorage(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
  };
}

function createFakeGestureTarget(): GestureTargetLike & {
  fire(type: 'pointerdown' | 'keydown'): void;
} {
  const listeners = new Map<string, Set<() => void>>();
  return {
    addEventListener(type, listener) {
      const set = listeners.get(type) ?? new Set();
      set.add(listener);
      listeners.set(type, set);
    },
    removeEventListener(type, listener) {
      listeners.get(type)?.delete(listener);
    },
    fire(type) {
      for (const fn of [...(listeners.get(type) ?? [])]) {
        fn();
      }
    },
  };
}

describe('audio controller', () => {
  it('desbloqueia no primeiro gesto e toca sons mapeados para eventos', () => {
    const ctx = new FakeAudioContext();
    ctx.state = 'suspended';
    const gestures = createFakeGestureTarget();
    const audio = createAudio({
      config: audioConfig,
      createContext: () => ctx,
      gestureTarget: gestures,
      autoMusicTimer: false,
    });

    expect(audio.isUnlocked()).toBe(false);
    // Antes do primeiro gesto, não dispara erro nem toca.
    audio.handleEvents('combat', [{ kind: 'card_played' }]);
    expect(ctx.oscillators).toHaveLength(0);

    // Primeiro gesto desbloqueia e retoma o AudioContext.
    gestures.fire('pointerdown');
    expect(audio.isUnlocked()).toBe(true);
    expect(ctx.resumeCalls).toBe(1);

    audio.handleEvents('combat', [
      { kind: 'card_played' },
      { kind: 'block_gained', target: { kind: 'player' }, value: 5 },
    ]);
    expect(ctx.oscillators.length).toBeGreaterThan(0);

    audio.destroy();
  });

  it('ignora eventos sem mapeamento sem lançar erro', () => {
    const ctx = new FakeAudioContext();
    const audio = createAudio({
      config: audioConfig,
      createContext: () => ctx,
      gestureTarget: null,
      autoMusicTimer: false,
    });
    audio.unlock();

    expect(() => {
      audio.handleEvents('combat', [
        { kind: 'card_drawn', cardUid: 'c1', cardId: 'golpe', overflow: false },
        { kind: 'reshuffle', count: 5 },
      ]);
      audio.playEvent('evento.desconhecido');
      audio.playSfx('som_inexistente');
    }).not.toThrow();

    expect(ctx.oscillators).toHaveLength(0);
    audio.destroy();
  });

  it('mudo zera o ganho mestre e volumes persistem no storage separado', () => {
    const ctx = new FakeAudioContext();
    const storage = createMemoryStorage();
    const audio = createAudio({
      config: audioConfig,
      storage,
      createContext: () => ctx,
      gestureTarget: null,
      autoMusicTimer: false,
    });
    audio.unlock();

    // ctx.gains[0] = masterGain, [1] = sfxGain, [2] = musicGain
    const masterGain = ctx.gains[0]!;
    const sfxGain = ctx.gains[1]!;
    const musicGain = ctx.gains[2]!;

    audio.setSfxVolume(0.35);
    audio.setMusicVolume(0.2);
    audio.setMuted(true);

    expect(masterGain.gain.value).toBe(0);
    expect(sfxGain.gain.value).toBe(0.35);
    expect(musicGain.gain.value).toBe(0.2);

    // Recria o controlador lendo do mesmo storage
    const restored = createAudio({
      config: audioConfig,
      storage,
      createContext: () => new FakeAudioContext(),
      gestureTarget: null,
      autoMusicTimer: false,
    });
    expect(restored.getSettings()).toEqual({
      masterVolume: audioConfig.settings.masterVolume,
      sfxVolume: 0.35,
      musicVolume: 0.2,
      muted: true,
    });

    audio.destroy();
    restored.destroy();
  });

  it('degrada silenciosamente quando AudioContext não existe ou autoplay é bloqueado', () => {
    const audioNoCtx = createAudio({
      config: audioConfig,
      createContext: () => null,
      gestureTarget: null,
      autoMusicTimer: false,
    });

    expect(() => {
      audioNoCtx.unlock();
      audioNoCtx.setMusic('city');
      audioNoCtx.handleEvents('shop', [{ kind: 'sale' }]);
      audioNoCtx.toggleMuted();
      audioNoCtx.destroy();
    }).not.toThrow();

    const blockedCtx = new FakeAudioContext();
    blockedCtx.state = 'suspended';
    blockedCtx.rejectResume = true;
    const audioBlocked = createAudio({
      config: audioConfig,
      createContext: () => blockedCtx,
      gestureTarget: null,
      autoMusicTimer: false,
    });

    expect(() => {
      audioBlocked.unlock();
      audioBlocked.setMusic('dungeon');
      audioBlocked.destroy();
    }).not.toThrow();
  });

  it('helpers de passos e transição de portas disparam nos momentos certos', () => {
    const tracker = createFootstepTracker(2.0, 1.5);
    expect(tracker.update(1.0, 0, false)).toBe(false);
    expect(tracker.update(1.1, 0, false)).toBe(true);
    // Correndo acumula 1.5x mais rápido
    expect(tracker.update(1.4, 0, true)).toBe(true);

    const prev = [{ id: 'loja_porta', open: false, progress: 0, idleTimer: 0 }];
    const opened = [{ id: 'loja_porta', open: true, progress: 0.5, idleTimer: 0 }];
    const closed = [{ id: 'loja_porta', open: false, progress: 0.5, idleTimer: 0 }];
    expect(diffDoorEvents(prev, opened)).toEqual([{ kind: 'door_open' }]);
    expect(diffDoorEvents(opened, closed)).toEqual([{ kind: 'door_close' }]);
    expect(diffDoorEvents(opened, opened)).toEqual([]);
  });
});
