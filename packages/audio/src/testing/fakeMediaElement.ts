import type { FakeNode } from './fakeNode';

export interface FakeMediaSource extends FakeNode { mediaElement: FakeMediaElement }

/** Enough of an `HTMLMediaElement` for a streaming voice. `play()` resolves
 *  unless `_rejectPlay` is set; `_fire` dispatches a media event (`_fire('emptied')` is a reset, as `load()` makes).
 *
 *  As a browser's does, it is `ended` once it reaches its end (`_fire('ended')`) until it seeks or plays again, and
 *  `seeking` from a `currentTime` write until `_fire('seeked')`. */
export interface FakeMediaElement {
  src: string;
  loop: boolean;
  currentTime: number;
  playbackRate: number;
  paused: boolean;
  readonly ended: boolean;
  readonly seeking: boolean;
  crossOrigin: string | null;
  preload: string;
  play(): Promise<void>;
  pause(): void;
  removeAttribute(name: string): void;
  /** As a browser's: resets playback, so the element is paused, at 0 and not ended, then fires `emptied` (with no
   *  `pause`) at once. `loads` counts the calls. */
  load(): void;
  _loads: number;
  addEventListener(type: string, fn: () => void): void;
  removeEventListener(type: string, fn: () => void): void;
  _fire(type: string): void;
  /** The state change `_fire(type)` makes, with the event left queued: `_deliver` dispatches it later. */
  _settle(type: string): void;
  _deliver(type: string): void;
  _rejectPlay: Error | null;
  _listenerCount(): number;
}

export function createFakeMediaElement(src = ''): FakeMediaElement {
  const listeners = new Map<string, Set<() => void>>();
  let time = 0;
  let ended = false;
  let seeking = false;
  const el: FakeMediaElement = {
    src, loop: false, playbackRate: 1, paused: true,
    crossOrigin: null, preload: 'auto',
    get currentTime() { return time; },
    set currentTime(t: number) {
      time = t;
      ended = false;
      seeking = true;
    },
    get ended() { return ended; },
    get seeking() { return seeking; },
    play() {
      if (el._rejectPlay) return Promise.reject(el._rejectPlay);
      // Played at its end, an element seeks back to its start.
      if (ended) el.currentTime = 0;
      el.paused = false;
      return Promise.resolve();
    },
    pause() { el.paused = true; },
    removeAttribute(name) { if (name === 'src') el.src = ''; },
    load() {
      el._loads += 1;
      el._settle('emptied');
      el._deliver('emptied');
    },
    _loads: 0,
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)!.add(fn);
    },
    removeEventListener(type, fn) { listeners.get(type)?.delete(fn); },
    _fire(type) {
      el._settle(type);
      el._deliver(type);
    },
    _settle(type) {
      if (type === 'ended') {
        el.paused = true;
        ended = true;
        seeking = false;
      }
      if (type === 'seeked') seeking = false;
      if (type === 'emptied') {
        el.paused = true;
        time = 0;
        ended = false;
        seeking = false;
      }
    },
    _deliver(type) {
      for (const fn of [...(listeners.get(type) ?? [])]) fn();
    },
    _rejectPlay: null,
    _listenerCount: () => [...listeners.values()].reduce((n, s) => n + s.size, 0),
  };
  return el;
}
