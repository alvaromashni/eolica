import type {
  AudioBufferLike,
  AudioBufferSourceNodeLike,
  AudioContextLike,
  AudioNodeLike,
  AudioParamLike,
  BiquadFilterNodeLike,
  GainNodeLike,
  OscillatorNodeLike,
} from './synth';

export interface ParamCall {
  op: 'set' | 'linear' | 'exp' | 'cancel';
  value?: number;
  time: number;
}

export class FakeAudioParam implements AudioParamLike {
  value: number;
  calls: ParamCall[] = [];

  constructor(initial = 0) {
    this.value = initial;
  }

  setValueAtTime(value: number, startTime: number): void {
    this.value = value;
    this.calls.push({ op: 'set', value, time: startTime });
  }

  linearRampToValueAtTime(value: number, endTime: number): void {
    this.value = value;
    this.calls.push({ op: 'linear', value, time: endTime });
  }

  exponentialRampToValueAtTime(value: number, endTime: number): void {
    this.value = value;
    this.calls.push({ op: 'exp', value, time: endTime });
  }

  cancelScheduledValues(cancelTime: number): void {
    this.calls.push({ op: 'cancel', time: cancelTime });
  }
}

export class FakeAudioNode implements AudioNodeLike {
  connections: AudioNodeLike[] = [];
  disconnected = false;

  connect(destination: AudioNodeLike): AudioNodeLike {
    this.connections.push(destination);
    return destination;
  }

  disconnect(): void {
    this.disconnected = true;
    this.connections = [];
  }
}

export class FakeGainNode extends FakeAudioNode implements GainNodeLike {
  gain = new FakeAudioParam(1);
}

export class FakeBiquadFilterNode extends FakeAudioNode implements BiquadFilterNodeLike {
  type: 'lowpass' | 'highpass' | 'bandpass' = 'lowpass';
  frequency = new FakeAudioParam(1000);
}

export class FakeOscillatorNode extends FakeAudioNode implements OscillatorNodeLike {
  type: 'sine' | 'triangle' | 'square' | 'sawtooth' = 'sine';
  frequency = new FakeAudioParam(440);
  onended: (() => void) | null = null;
  startedAt: number | null = null;
  stoppedAt: number | null = null;

  start(when = 0): void {
    this.startedAt = when;
  }

  stop(when = 0): void {
    this.stoppedAt = when;
  }

  triggerEnded(): void {
    this.onended?.();
  }
}

export class FakeBufferSourceNode extends FakeAudioNode implements AudioBufferSourceNodeLike {
  buffer: AudioBufferLike | null = null;
  onended: (() => void) | null = null;
  startedAt: number | null = null;
  stoppedAt: number | null = null;

  start(when = 0): void {
    this.startedAt = when;
  }

  stop(when = 0): void {
    this.stoppedAt = when;
  }

  triggerEnded(): void {
    this.onended?.();
  }
}

export class FakeAudioContext implements AudioContextLike {
  currentTime = 0;
  state: 'suspended' | 'running' | 'closed' = 'running';
  sampleRate = 44100;
  destination = new FakeAudioNode();

  oscillators: FakeOscillatorNode[] = [];
  bufferSources: FakeBufferSourceNode[] = [];
  gains: FakeGainNode[] = [];
  filters: FakeBiquadFilterNode[] = [];
  resumeCalls = 0;
  closeCalls = 0;
  rejectResume = false;

  async resume(): Promise<void> {
    this.resumeCalls += 1;
    if (this.rejectResume) {
      throw new Error('Autoplay blocked');
    }
    this.state = 'running';
  }

  async close(): Promise<void> {
    this.closeCalls += 1;
    this.state = 'closed';
  }

  createOscillator(): FakeOscillatorNode {
    const node = new FakeOscillatorNode();
    this.oscillators.push(node);
    return node;
  }

  createGain(): FakeGainNode {
    const node = new FakeGainNode();
    this.gains.push(node);
    return node;
  }

  createBiquadFilter(): FakeBiquadFilterNode {
    const node = new FakeBiquadFilterNode();
    this.filters.push(node);
    return node;
  }

  createBuffer(_channels: number, length: number, _sampleRate: number): AudioBufferLike {
    const data = new Float32Array(length);
    return {
      getChannelData: () => data,
    };
  }

  createBufferSource(): FakeBufferSourceNode {
    const node = new FakeBufferSourceNode();
    this.bufferSources.push(node);
    return node;
  }

  advanceTime(seconds: number): void {
    this.currentTime += seconds;
    for (const osc of this.oscillators) {
      if (osc.stoppedAt !== null && osc.stoppedAt <= this.currentTime && osc.onended) {
        osc.triggerEnded();
      }
    }
    for (const src of this.bufferSources) {
      if (src.stoppedAt !== null && src.stoppedAt <= this.currentTime && src.onended) {
        src.triggerEnded();
      }
    }
  }
}
