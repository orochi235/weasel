import { node, param, type FakeNode, type FakeParam } from './fakeNode';

export interface FakeSource extends FakeNode {
  buffer: unknown;
  loop: boolean;
  playbackRate: FakeParam;
  detune: FakeParam;
  started: number[];
  /** The `offset` of each `start`, 0 when none was given. */
  offsets: number[];
  stopped: number[];
  ended: boolean;
  onended: (() => void) | null;
  start(when?: number, offset?: number): void;
  _playedTo(time: number): boolean;
  stop(when?: number): void;
}

export interface FakePeriodicWave { real: Float32Array; imag: Float32Array }

export interface FakeOscillator extends FakeNode {
  type: string;
  frequency: FakeParam;
  detune: FakeParam;
  periodicWave: FakePeriodicWave | null;
  started: number[];
  stopped: number[];
  ended: boolean;
  onended: (() => void) | null;
  setPeriodicWave(wave: FakePeriodicWave): void;
  start(when?: number): void;
  stop(when?: number): void;
}

/** A buffer source whose `start` and `stop` default to `now()`. */
export function createFakeBufferSource(now: () => number): FakeSource {
  let settledAt = Infinity;
  let position = 0;
  const duration = (): number | undefined => (s.buffer as { duration?: number } | null)?.duration;
  const s: FakeSource = node('source', {
    numberOfInputs: 0,
    buffer: null as unknown,
    loop: false,
    playbackRate: param(1),
    detune: param(0),
    started: [] as number[],
    offsets: [] as number[],
    stopped: [] as number[],
    ended: false,
    onended: null as (() => void) | null,
    start(when = now(), offset = 0) {
      if (s.started.length > 0) {
        throw new Error('InvalidStateError: start may only be called once');
      }
      settledAt = Math.max(when, now());
      position = Math.min(Math.max(offset, 0), duration() ?? Infinity);
      s.started.push(when);
      s.offsets.push(offset);
    },
    _playedTo(time: number) {
      if (time < settledAt) return false;
      const elapsed = time - settledAt;
      settledAt = time;
      const length = duration();
      const rate = s.playbackRate.value * 2 ** (s.detune.value / 1200);
      if (length == null || rate === 0) return false;
      position += elapsed * rate;
      if (s.loop) {
        if (length > 0) position = ((position % length) + length) % length;
        return false;
      }
      return rate > 0 ? position + 1e-9 >= length : position <= 1e-9;
    },
    stop(when = now()) {
      if (s.started.length === 0) {
        throw new Error('InvalidStateError: stop called before start');
      }
      s.stopped.push(when);
    },
  });
  return s;
}

/** An oscillator whose `start` and `stop` default to `now()`. */
export function createFakeOscillator(now: () => number): FakeOscillator {
  const o: FakeOscillator = node('oscillator', {
    numberOfInputs: 0,
    type: 'sine',
    frequency: param(440),
    detune: param(0),
    periodicWave: null as FakePeriodicWave | null,
    started: [] as number[],
    stopped: [] as number[],
    ended: false,
    onended: null as (() => void) | null,
    setPeriodicWave(wave: FakePeriodicWave) { o.type = 'custom'; o.periodicWave = wave; },
    start(when = now()) {
      if (o.started.length > 0) {
        throw new Error('InvalidStateError: start may only be called once');
      }
      o.started.push(when);
    },
    stop(when = now()) {
      if (o.started.length === 0) {
        throw new Error('InvalidStateError: stop called before start');
      }
      o.stopped.push(when);
    },
  });
  return o;
}

/**
 * Whether a started source has reached its end by `now`: its last `stop` (the
 * specification lets a later call replace an earlier one), or the end of a
 * non-looping buffer.
 */
export function dueToEnd(s: FakeSource | FakeOscillator, now: number): boolean {
  if (s.ended || s.started.length === 0) return false;
  const stopAt = s.stopped.length > 0 ? s.stopped[s.stopped.length - 1] : Infinity;
  return now + 1e-9 >= stopAt || ('buffer' in s && s._playedTo(now));
}
