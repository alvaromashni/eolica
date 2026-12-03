import type { AudioSfxLayer, AudioSfxRecipe } from '../../engine/types';

export interface AudioParamLike {
  value: number;
  setValueAtTime(value: number, startTime: number): unknown;
  linearRampToValueAtTime(value: number, endTime: number): unknown;
  exponentialRampToValueAtTime(value: number, endTime: number): unknown;
  cancelScheduledValues(cancelTime: number): unknown;
}

export interface AudioNodeLike {
  connect(destination: AudioNodeLike): unknown;
  disconnect(): void;
}

export interface OscillatorNodeLike extends AudioNodeLike {
  type: 'sine' | 'triangle' | 'square' | 'sawtooth';
  frequency: AudioParamLike;
  onended: (() => void) | null;
  start(when?: number): void;
  stop(when?: number): void;
}

export interface AudioBufferLike {
  getChannelData(channel: number): Float32Array;
}

export interface AudioBufferSourceNodeLike extends AudioNodeLike {
  buffer: AudioBufferLike | null;
  onended: (() => void) | null;
  start(when?: number): void;
  stop(when?: number): void;
}

export interface GainNodeLike extends AudioNodeLike {
  gain: AudioParamLike;
}

export interface BiquadFilterNodeLike extends AudioNodeLike {
  type: 'lowpass' | 'highpass' | 'bandpass';
  frequency: AudioParamLike;
}

export interface AudioContextLike {
  readonly currentTime: number;
  readonly state: 'suspended' | 'running' | 'closed';
  readonly sampleRate: number;
  readonly destination: AudioNodeLike;
  resume(): Promise<void>;
  suspend?(): Promise<void>;
  close?(): Promise<void>;
  createOscillator(): OscillatorNodeLike;
  createGain(): GainNodeLike;
  createBiquadFilter(): BiquadFilterNodeLike;
  createBuffer(channels: number, length: number, sampleRate: number): AudioBufferLike;
  createBufferSource(): AudioBufferSourceNodeLike;
}

export interface SfxSynth {
  play(recipe: AudioSfxRecipe): boolean;
  getActiveVoiceCount(): number;
  stopAll(): void;
}

interface ActiveVoice {
  endTime: number;
  stop: () => void;
}

const MIN_AUDIBLE_FREQ = 20;
const MAX_AUDIBLE_FREQ = 20000;
const EPSILON_GAIN = 0.0001;

function clampFreq(freq: number): number {
  return Math.max(MIN_AUDIBLE_FREQ, Math.min(MAX_AUDIBLE_FREQ, freq));
}

function createNoiseBuffer(
  ctx: AudioContextLike,
  durationSeconds: number,
  rng: () => number,
): AudioBufferLike {
  const sampleRate = Math.max(8000, ctx.sampleRate || 44100);
  const length = Math.max(1, Math.ceil(sampleRate * Math.max(0.02, durationSeconds)));
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const channel = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    channel[i] = rng() * 2 - 1;
  }
  return buffer;
}

export function createSfxSynth(
  ctx: AudioContextLike,
  destination: AudioNodeLike,
  maxVoices: number,
  rng: () => number = Math.random,
): SfxSynth {
  const limit = Math.max(1, Math.floor(maxVoices));
  const activeVoices: ActiveVoice[] = [];
  let cachedNoiseBuffer: AudioBufferLike | null = null;

  function getNoiseBuffer(durationSeconds: number): AudioBufferLike {
    if (!cachedNoiseBuffer || durationSeconds > 1) {
      const buf = createNoiseBuffer(ctx, Math.max(1, durationSeconds), rng);
      if (durationSeconds <= 1) {
        cachedNoiseBuffer = buf;
      }
      return buf;
    }
    return cachedNoiseBuffer;
  }

  function pruneExpired(): void {
    const now = ctx.currentTime;
    for (let i = activeVoices.length - 1; i >= 0; i -= 1) {
      if (activeVoices[i]!.endTime <= now) {
        activeVoices.splice(i, 1);
      }
    }
  }

  function removeVoice(voice: ActiveVoice): void {
    const idx = activeVoices.indexOf(voice);
    if (idx !== -1) {
      activeVoices.splice(idx, 1);
    }
  }

  function playLayer(
    layer: AudioSfxLayer,
    baseTime: number,
    jitterFactor: number,
    onLayerEnded: () => void,
  ): { endTime: number; cleanup: () => void; stopSource: () => void } {
    const startTime = baseTime + (layer.delay ?? 0);
    const attackEnd = startTime + layer.attack;
    const sustainEnd = attackEnd + layer.sustain;
    const endTime = sustainEnd + layer.release;

    const gainNode = ctx.createGain();
    gainNode.gain.setValueAtTime(EPSILON_GAIN, startTime);
    if (layer.attack > 0) {
      gainNode.gain.linearRampToValueAtTime(layer.gain, attackEnd);
    } else {
      gainNode.gain.setValueAtTime(layer.gain, startTime);
    }
    if (layer.sustain > 0) {
      gainNode.gain.setValueAtTime(layer.gain, sustainEnd);
    }
    gainNode.gain.exponentialRampToValueAtTime(EPSILON_GAIN, endTime);
    gainNode.connect(destination);

    let filterNode: BiquadFilterNodeLike | null = null;
    if (layer.filter) {
      filterNode = ctx.createBiquadFilter();
      filterNode.type = layer.filter.type;
      filterNode.frequency.setValueAtTime(
        clampFreq(layer.filter.freq * jitterFactor),
        startTime,
      );
      filterNode.connect(gainNode);
    }

    const targetNode: AudioNodeLike = filterNode ?? gainNode;
    let source: OscillatorNodeLike | AudioBufferSourceNodeLike;

    if (layer.wave === 'noise') {
      const noiseSource = ctx.createBufferSource();
      noiseSource.buffer = getNoiseBuffer(layer.attack + layer.sustain + layer.release + 0.05);
      noiseSource.connect(targetNode);
      source = noiseSource;
    } else {
      const osc = ctx.createOscillator();
      osc.type = layer.wave;
      const fStart = clampFreq(layer.freqStart * jitterFactor);
      const fEnd = clampFreq(layer.freqEnd * jitterFactor);
      osc.frequency.setValueAtTime(fStart, startTime);
      if (fEnd !== fStart) {
        osc.frequency.exponentialRampToValueAtTime(fEnd, endTime);
      }
      osc.connect(targetNode);
      source = osc;
    }

    let cleaned = false;
    const cleanup = (): void => {
      if (cleaned) return;
      cleaned = true;
      source.onended = null;
      try {
        source.disconnect();
      } catch {
        // Ignora desconexão duplicada
      }
      if (filterNode) {
        try {
          filterNode.disconnect();
        } catch {
          // Ignora desconexão duplicada
        }
      }
      try {
        gainNode.disconnect();
      } catch {
        // Ignora desconexão duplicada
      }
    };

    const stopSource = (): void => {
      try {
        source.stop(ctx.currentTime);
      } catch {
        // Fonte pode já ter parado
      }
      cleanup();
    };

    source.onended = () => {
      cleanup();
      onLayerEnded();
    };

    source.start(startTime);
    source.stop(endTime + 0.01);

    return { endTime: endTime + 0.01, cleanup, stopSource };
  }

  function play(recipe: AudioSfxRecipe): boolean {
    if (ctx.state === 'closed' || recipe.layers.length === 0) {
      return false;
    }

    pruneExpired();

    while (activeVoices.length >= limit) {
      const oldest = activeVoices.shift();
      oldest?.stop();
    }

    const baseTime = ctx.currentTime;
    const jitterFactor =
      recipe.pitchJitter > 0 ? 1 + (rng() * 2 - 1) * recipe.pitchJitter : 1;

    let remainingLayers = recipe.layers.length;
    const stopCallbacks: Array<() => void> = [];
    let maxEndTime = baseTime;

    const voice: ActiveVoice = {
      endTime: baseTime,
      stop: () => {
        removeVoice(voice);
        for (const fn of stopCallbacks) {
          fn();
        }
      },
    };

    const onLayerEnded = (): void => {
      remainingLayers -= 1;
      if (remainingLayers <= 0) {
        removeVoice(voice);
      }
    };

    for (const layer of recipe.layers) {
      const handle = playLayer(layer, baseTime, jitterFactor, onLayerEnded);
      stopCallbacks.push(handle.stopSource);
      if (handle.endTime > maxEndTime) {
        maxEndTime = handle.endTime;
      }
    }

    voice.endTime = maxEndTime;
    activeVoices.push(voice);
    return true;
  }

  function getActiveVoiceCount(): number {
    pruneExpired();
    return activeVoices.length;
  }

  function stopAll(): void {
    const copy = [...activeVoices];
    activeVoices.length = 0;
    for (const voice of copy) {
      voice.stop();
    }
  }

  return {
    play,
    getActiveVoiceCount,
    stopAll,
  };
}
