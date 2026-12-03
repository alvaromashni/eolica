import { describe, expect, it } from 'vitest';
import type { AudioSfxRecipe } from '../../engine/types';
import { FakeAudioContext } from './fakeAudioContext';
import { createSfxSynth } from './synth';

const sampleRecipe: AudioSfxRecipe = {
  id: 'teste_duplo',
  label: 'Teste duplo',
  pitchJitter: 0,
  layers: [
    {
      wave: 'triangle',
      freqStart: 440,
      freqEnd: 220,
      attack: 0.01,
      sustain: 0.04,
      release: 0.1,
      gain: 0.3,
      filter: { type: 'lowpass', freq: 900 },
    },
    {
      wave: 'noise',
      freqStart: 800,
      freqEnd: 400,
      attack: 0.005,
      sustain: 0.02,
      release: 0.05,
      gain: 0.2,
      delay: 0.03,
      filter: { type: 'bandpass', freq: 1200 },
    },
  ],
};

describe('sfx synth', () => {
  it('cria oscilador, ruído, filtro e envelopes conforme a receita', () => {
    const ctx = new FakeAudioContext();
    const synth = createSfxSynth(ctx, ctx.destination, 8, () => 0.5);

    expect(synth.play(sampleRecipe)).toBe(true);
    expect(ctx.oscillators).toHaveLength(1);
    expect(ctx.bufferSources).toHaveLength(1);
    expect(ctx.filters).toHaveLength(2);
    expect(ctx.gains).toHaveLength(2);

    const osc = ctx.oscillators[0]!;
    expect(osc.type).toBe('triangle');
    expect(osc.startedAt).toBe(0);
    expect(osc.stoppedAt).toBeCloseTo(0.16, 4);
    expect(osc.frequency.calls[0]).toEqual({ op: 'set', value: 440, time: 0 });
    expect(osc.frequency.calls[1]?.op).toBe('exp');
    expect(osc.frequency.calls[1]?.value).toBe(220);
    expect(osc.frequency.calls[1]?.time).toBeCloseTo(0.15, 5);

    const gain = ctx.gains[0]!;
    expect(gain.gain.calls[0]).toEqual({ op: 'set', value: 0.0001, time: 0 });
    expect(gain.gain.calls[1]).toEqual({ op: 'linear', value: 0.3, time: 0.01 });
    expect(gain.gain.calls[2]).toEqual({ op: 'set', value: 0.3, time: 0.05 });
    expect(gain.gain.calls[3]?.op).toBe('exp');
    expect(gain.gain.calls[3]?.value).toBe(0.0001);
    expect(gain.gain.calls[3]?.time).toBeCloseTo(0.15, 5);

    const noise = ctx.bufferSources[0]!;
    expect(noise.startedAt).toBeCloseTo(0.03, 5);
    expect(noise.buffer).not.toBeNull();
  });

  it('desconecta todos os nós ao terminar e libera a voz', () => {
    const ctx = new FakeAudioContext();
    const synth = createSfxSynth(ctx, ctx.destination, 8, () => 0.5);

    synth.play(sampleRecipe);
    expect(synth.getActiveVoiceCount()).toBe(1);

    ctx.advanceTime(0.25);
    expect(synth.getActiveVoiceCount()).toBe(0);
    expect(ctx.oscillators[0]!.disconnected).toBe(true);
    expect(ctx.bufferSources[0]!.disconnected).toBe(true);
    expect(ctx.filters.every((f) => f.disconnected)).toBe(true);
    expect(ctx.gains.every((g) => g.disconnected)).toBe(true);
  });

  it('respeita maxVoices e nunca acumula vozes mesmo com 10 disparos seguidos', () => {
    const ctx = new FakeAudioContext();
    const synth = createSfxSynth(ctx, ctx.destination, 3, () => 0.5);

    for (let i = 0; i < 10; i += 1) {
      synth.play(sampleRecipe);
      expect(synth.getActiveVoiceCount()).toBeLessThanOrEqual(3);
    }

    expect(synth.getActiveVoiceCount()).toBe(3);
    // As 7 vozes mais antigas foram encerradas e desconectadas.
    for (let i = 0; i < 7; i += 1) {
      expect(ctx.oscillators[i]!.disconnected).toBe(true);
    }

    ctx.advanceTime(0.5);
    expect(synth.getActiveVoiceCount()).toBe(0);
  });
});
