import type { AudioMusicTrack, AudioMusicTrackId, AudioMusicVoice } from '../../engine/types';
import type { AudioContextLike, AudioNodeLike, GainNodeLike } from './synth';

export type MusicSelection = AudioMusicTrackId | 'none';

export interface VisibilityDocumentLike {
  readonly hidden: boolean;
  addEventListener(type: 'visibilitychange', listener: () => void): void;
  removeEventListener(type: 'visibilitychange', listener: () => void): void;
}

export interface MusicPlayerOptions {
  lookaheadMs?: number;
  scheduleAheadSeconds?: number;
  documentRef?: VisibilityDocumentLike;
  autoTimer?: boolean;
}

export interface MusicPlayer {
  setTrack(track: MusicSelection): void;
  getTrack(): MusicSelection;
  setPaused(paused: boolean): void;
  isPaused(): boolean;
  tick(): void;
  getChannelGains(): Record<AudioMusicTrackId, number>;
  destroy(): void;
}

interface TrackChannel {
  track: AudioMusicTrack;
  gainNode: GainNodeLike;
  active: boolean;
  fadeOutEndTime: number | null;
  stepIndex: number;
  nextStepTime: number;
  targetGain: number;
}

const EPSILON_GAIN = 0.0001;
const DEFAULT_LOOKAHEAD_MS = 50;
const DEFAULT_SCHEDULE_AHEAD_SEC = 0.2;

export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function createMusicPlayer(
  ctx: AudioContextLike,
  destination: AudioNodeLike,
  tracks: Record<AudioMusicTrackId, AudioMusicTrack>,
  crossfadeSeconds: number,
  options: MusicPlayerOptions = {},
): MusicPlayer {
  const lookaheadMs = options.lookaheadMs ?? DEFAULT_LOOKAHEAD_MS;
  const scheduleAheadSec = options.scheduleAheadSeconds ?? DEFAULT_SCHEDULE_AHEAD_SEC;
  const fadeDuration = Math.max(0, crossfadeSeconds);
  const docRef: VisibilityDocumentLike | undefined =
    options.documentRef ?? (typeof document !== 'undefined' ? document : undefined);

  let currentTrack: MusicSelection = 'none';
  let paused = docRef?.hidden === true;
  let destroyed = false;
  let timerId: ReturnType<typeof setInterval> | null = null;

  function createChannel(track: AudioMusicTrack): TrackChannel {
    const gainNode = ctx.createGain();
    gainNode.gain.setValueAtTime(0, ctx.currentTime);
    gainNode.gain.value = 0;
    gainNode.connect(destination);
    return {
      track,
      gainNode,
      active: false,
      fadeOutEndTime: null,
      stepIndex: 0,
      nextStepTime: ctx.currentTime,
      targetGain: 0,
    };
  }

  const channels: Record<AudioMusicTrackId, TrackChannel> = {
    city: createChannel(tracks.city),
    dungeon: createChannel(tracks.dungeon),
  };

  function rampChannel(channel: TrackChannel, target: number, duration: number): void {
    const now = ctx.currentTime;
    const currentValue = Math.max(0, Math.min(1, channel.gainNode.gain.value));
    channel.gainNode.gain.cancelScheduledValues(now);
    channel.gainNode.gain.setValueAtTime(currentValue, now);
    if (duration > 0) {
      channel.gainNode.gain.linearRampToValueAtTime(target, now + duration);
    } else {
      channel.gainNode.gain.setValueAtTime(target, now);
    }
    channel.gainNode.gain.value = target;
    channel.targetGain = target;
  }

  function scheduleVoiceNote(
    voice: AudioMusicVoice,
    midi: number,
    startTime: number,
    stepDuration: number,
    channelGain: GainNodeLike,
  ): void {
    const attack = voice.attack ?? 0.02;
    const release = voice.release ?? Math.max(0.12, stepDuration * 0.85);
    const sustain = Math.max(0.02, stepDuration * 0.65);
    const attackEnd = startTime + attack;
    const sustainEnd = attackEnd + sustain;
    const endTime = sustainEnd + release;

    const osc = ctx.createOscillator();
    osc.type = voice.wave;
    osc.frequency.setValueAtTime(midiToFreq(midi), startTime);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(voice.filterFreq, startTime);

    const noteGain = ctx.createGain();
    noteGain.gain.setValueAtTime(EPSILON_GAIN, startTime);
    noteGain.gain.linearRampToValueAtTime(voice.gain, attackEnd);
    noteGain.gain.setValueAtTime(voice.gain, sustainEnd);
    noteGain.gain.exponentialRampToValueAtTime(EPSILON_GAIN, endTime);

    osc.connect(filter);
    filter.connect(noteGain);
    noteGain.connect(channelGain);

    osc.onended = () => {
      osc.onended = null;
      try {
        osc.disconnect();
      } catch {
        // Ignora desconexão duplicada
      }
      try {
        filter.disconnect();
      } catch {
        // Ignora desconexão duplicada
      }
      try {
        noteGain.disconnect();
      } catch {
        // Ignora desconexão duplicada
      }
    };

    osc.start(startTime);
    osc.stop(endTime + 0.01);
  }

  function tick(): void {
    if (destroyed || paused || ctx.state === 'closed') {
      return;
    }

    const now = ctx.currentTime;
    const horizon = now + scheduleAheadSec;

    for (const id of ['city', 'dungeon'] as const) {
      const channel = channels[id];
      if (!channel.active) continue;

      if (channel.fadeOutEndTime !== null && now >= channel.fadeOutEndTime) {
        channel.active = false;
        channel.fadeOutEndTime = null;
        continue;
      }

      const stepDuration = 60 / (channel.track.bpm * channel.track.stepsPerBeat);
      if (channel.nextStepTime < now - stepDuration * 2) {
        channel.nextStepTime = now;
      }

      while (channel.nextStepTime < horizon) {
        for (const voice of channel.track.voices) {
          const note = voice.notes[channel.stepIndex % voice.notes.length];
          if (note !== null && note !== undefined) {
            scheduleVoiceNote(voice, note, channel.nextStepTime, stepDuration, channel.gainNode);
          }
        }
        channel.stepIndex += 1;
        channel.nextStepTime += stepDuration;
      }
    }
  }

  function ensureTimer(): void {
    if (options.autoTimer === false || timerId !== null || destroyed) {
      return;
    }
    timerId = setInterval(() => {
      tick();
    }, lookaheadMs);
  }

  function stopTimer(): void {
    if (timerId !== null) {
      clearInterval(timerId);
      timerId = null;
    }
  }

  function setTrack(next: MusicSelection): void {
    if (destroyed || next === currentTrack) {
      return;
    }
    const now = ctx.currentTime;
    currentTrack = next;

    for (const id of ['city', 'dungeon'] as const) {
      const channel = channels[id];
      if (id === next) {
        channel.active = true;
        channel.fadeOutEndTime = null;
        if (channel.nextStepTime < now) {
          channel.nextStepTime = now + 0.02;
        }
        rampChannel(channel, paused ? 0 : 1, fadeDuration);
      } else if (channel.active || channel.targetGain > 0) {
        rampChannel(channel, 0, fadeDuration);
        if (fadeDuration === 0) {
          channel.active = false;
          channel.fadeOutEndTime = null;
        } else {
          channel.fadeOutEndTime = now + fadeDuration;
        }
      }
    }

    if (next === 'none' && fadeDuration === 0) {
      stopTimer();
    } else {
      ensureTimer();
      tick();
    }
  }

  function setPaused(nextPaused: boolean): void {
    if (destroyed || paused === nextPaused) {
      return;
    }
    paused = nextPaused;
    if (paused) {
      for (const id of ['city', 'dungeon'] as const) {
        const channel = channels[id];
        if (channel.targetGain > 0) {
          rampChannel(channel, 0, 0.05);
        }
      }
    } else {
      const now = ctx.currentTime;
      if (currentTrack !== 'none') {
        const activeChannel = channels[currentTrack];
        activeChannel.active = true;
        activeChannel.fadeOutEndTime = null;
        activeChannel.nextStepTime = now + 0.02;
        rampChannel(activeChannel, 1, 0.15);
        ensureTimer();
        tick();
      }
    }
  }

  const onVisibilityChange = (): void => {
    if (!docRef) return;
    setPaused(docRef.hidden);
  };

  if (docRef) {
    docRef.addEventListener('visibilitychange', onVisibilityChange);
  }

  return {
    setTrack,
    getTrack: () => currentTrack,
    setPaused,
    isPaused: () => paused,
    tick,
    getChannelGains: () => ({
      city: channels.city.targetGain,
      dungeon: channels.dungeon.targetGain,
    }),
    destroy(): void {
      if (destroyed) return;
      destroyed = true;
      stopTimer();
      if (docRef) {
        docRef.removeEventListener('visibilitychange', onVisibilityChange);
      }
      for (const id of ['city', 'dungeon'] as const) {
        channels[id].active = false;
        try {
          channels[id].gainNode.disconnect();
        } catch {
          // Ignora desconexão duplicada
        }
      }
    },
  };
}
