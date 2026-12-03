import { describe, expect, it } from 'vitest';
import { audioConfig } from '../../data';
import { FakeAudioContext } from './fakeAudioContext';
import { createMusicPlayer } from './music';
import type { VisibilityDocumentLike } from './music';

function createFakeVisibilityDoc(initialHidden = false): VisibilityDocumentLike & {
  setHidden(hidden: boolean): void;
} {
  let hidden = initialHidden;
  const listeners = new Set<() => void>();
  return {
    get hidden() {
      return hidden;
    },
    addEventListener(_type, listener) {
      listeners.add(listener);
    },
    removeEventListener(_type, listener) {
      listeners.delete(listener);
    },
    setHidden(next: boolean) {
      hidden = next;
      for (const listener of listeners) {
        listener();
      }
    },
  };
}

describe('music player', () => {
  it('agenda notas em loop contínuo usando o relógio do AudioContext', () => {
    const ctx = new FakeAudioContext();
    const doc = createFakeVisibilityDoc(false);
    const player = createMusicPlayer(ctx, ctx.destination, audioConfig.music, 1.0, {
      documentRef: doc,
      autoTimer: false,
      scheduleAheadSeconds: 0.5,
    });

    player.setTrack('city');
    expect(player.getTrack()).toBe('city');
    const initialNotes = ctx.oscillators.length;
    expect(initialNotes).toBeGreaterThan(0);

    // Avança além de um loop completo de 64 passos (a 96 BPM / 2 = 0.3125s por passo -> 20s)
    for (let i = 0; i < 50; i += 1) {
      ctx.advanceTime(0.5);
      player.tick();
    }

    expect(ctx.oscillators.length).toBeGreaterThan(initialNotes * 10);
    // Notas antigas já foram desconectadas ao terminar.
    expect(ctx.oscillators[0]!.disconnected).toBe(true);

    player.destroy();
  });

  it('faz crossfade suave sem manter duas trilhas em ganho cheio simultaneamente', () => {
    const ctx = new FakeAudioContext();
    const doc = createFakeVisibilityDoc(false);
    const player = createMusicPlayer(ctx, ctx.destination, audioConfig.music, 1.2, {
      documentRef: doc,
      autoTimer: false,
    });

    player.setTrack('city');
    expect(player.getChannelGains()).toEqual({ city: 1, dungeon: 0 });

    ctx.advanceTime(2.0);
    player.setTrack('dungeon');

    // Immediately after switching: city ramps down to 0, dungeon ramps up to 1.
    expect(player.getChannelGains()).toEqual({ city: 0, dungeon: 1 });
    const cityGain = ctx.gains[0]!;
    const dungeonGain = ctx.gains[1]!;

    expect(cityGain.gain.calls.some((c) => c.op === 'linear' && c.value === 0)).toBe(true);
    expect(dungeonGain.gain.calls.some((c) => c.op === 'linear' && c.value === 1)).toBe(true);

    // Após o crossfade, apenas dungeon agenda novas notas.
    ctx.advanceTime(1.5);
    player.tick();
    const before = ctx.oscillators.length;
    ctx.advanceTime(0.8);
    player.tick();
    expect(ctx.oscillators.length).toBeGreaterThan(before);

    player.destroy();
  });

  it('pausa quando a aba fica oculta e retoma quando volta a ficar visível', () => {
    const ctx = new FakeAudioContext();
    const doc = createFakeVisibilityDoc(false);
    const player = createMusicPlayer(ctx, ctx.destination, audioConfig.music, 0.5, {
      documentRef: doc,
      autoTimer: false,
    });

    player.setTrack('city');
    expect(player.isPaused()).toBe(false);

    doc.setHidden(true);
    expect(player.isPaused()).toBe(true);
    const countWhilePaused = ctx.oscillators.length;

    ctx.advanceTime(2.0);
    player.tick();
    expect(ctx.oscillators.length).toBe(countWhilePaused);

    doc.setHidden(false);
    expect(player.isPaused()).toBe(false);
    ctx.advanceTime(0.4);
    player.tick();
    expect(ctx.oscillators.length).toBeGreaterThan(countWhilePaused);

    player.destroy();
  });
});
