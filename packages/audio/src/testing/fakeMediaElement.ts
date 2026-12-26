import type { FakeNode } from './fakeNode';

export interface FakeMediaSource extends FakeNode { mediaElement: FakeMediaElement }

/** Enough of an `HTMLMediaElement` for a streaming voice. `play()` resolves
 *  unless `_rejectPlay` is set, or with `_holdPlay` stays pending until `_fire('playing')` resolves it (after the
 *  event's listeners, as a browser orders them) or a reset rejects it with an `AbortError`; `_fire` dispatches a media
 *  event (`_fire('emptied')` is a reset, as `load()` makes).
 *
 *  As a browser's does, it is `ended` once it reaches its end (`_fire('ended')`) until it seeks or plays again, and
 *  `seeking` from a `currentTime` write until `_fire('seeked')`. */
export interface FakeMediaElement {
  src: string;
  loop: boolean;
  currentTime: number;
  playbackRate: number;
  paused: boolean;
  /** Set by a test for an element that failed; null otherwise. */
  error: { code: number } | null;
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
  /** As at a browser's target, capturing listeners run before the rest, each set in the order added. */
  addEventListener(type: string, fn: () => void, opts?: { capture?: boolean }): void;
  removeEventListener(type: string, fn: () => void, opts?: { capture?: boolean }): void;
  _fire(type: string): void;
  /** The state change `_fire(type)` makes, with the event left queued: `_deliver` dispatches it later. */
  _settle(type: string): void;
  _deliver(type: string): void;
  _rejectPlay: Error | null;
  _holdPlay: boolean;
  _listenerCount(): number;
}

export function createFakeMediaElement(src = ''): FakeMediaElement {
  // Keyed by phase and type: `capture:playing` apart from `playing`.
  const listeners = new Map<string, Set<() => void>>();
  const keyOf = (type: string, opts: { capture?: boolean } | undefined) => (opts?.capture ? `capture:${type}` : type);
  let time = 0;
  let ended = false;
  let seeking = false;
  let held: { resolve: () => void; reject: (err: unknown) => void }[] = [];
  const el: FakeMediaElement = {
    src, loop: false, playbackRate: 1, paused: true, error: null,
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
      if (el._holdPlay) return new Promise<void>((resolve, reject) => { held.push({ resolve, reject }); });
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
    addEventListener(type, fn, opts) {
      const key = keyOf(type, opts);
      if (!listeners.has(key)) listeners.set(key, new Set());
      listeners.get(key)!.add(fn);
    },
    removeEventListener(type, fn, opts) { listeners.get(keyOf(type, opts))?.delete(fn); },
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
      if (type === 'playing') el.paused = false;
      if (type === 'emptied') {
        el.paused = true;
        time = 0;
        ended = false;
        seeking = false;
        const aborted = held;
        held = [];
        for (const p of aborted) p.reject(new DOMException('The play() request was interrupted by a new load request.', 'AbortError'));
      }
    },
    _deliver(type) {
      for (const fn of [...(listeners.get(`capture:${type}`) ?? []), ...(listeners.get(type) ?? [])]) fn();
      if (type === 'playing') {
        const playing = held;
        held = [];
        for (const p of playing) p.resolve();
      }
    },
    _rejectPlay: null,
    _holdPlay: false,
    _listenerCount: () => [...listeners.values()].reduce((n, s) => n + s.size, 0),
  };
  return el;
}
