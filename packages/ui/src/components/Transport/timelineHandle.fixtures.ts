import { vi } from 'vitest';
import type { TimelineHandle, Track } from '@weasel-js/animator';
import { loopsAgain } from './Transport';

/** A stand-in with the live-array semantics `createTimeline` actually has:
 *  `tracks()` returns the same array object every call, and `edit` runs the
 *  mutation against it. A fake returning a copy would make the splice below a
 *  no-op and the test would still pass, which is the bug this guards. */
export function fakeHandle(over: Partial<TimelineHandle> = {}): TimelineHandle & { live: Track[] } {
  const live: Track[] = [
    { kind: 'sampled', label: 'x', keys: [{ t: 0, value: 0 }, { t: 500, value: 10 }], onTick: () => {} } as Track,
  ];
  let t = 0;
  let paused = true;
  let loop: boolean | number = false;
  let scale = 1;
  let canceled = false;
  const subscribers = new Set<() => void>();
  const playback = new Set<() => void>();
  const changed = (): void => { for (const cb of playback) cb(); };
  const handle = {
    live,
    id: 1,
    cancel: vi.fn(() => { canceled = true; changed(); }), pause: vi.fn(() => { paused = true; changed(); }), resume: vi.fn(() => { paused = false; changed(); }),
    setTimeScale: vi.fn((s: number) => { scale = s; changed(); }),
    timeScale: () => scale,
    playsBackward: () => handle.timeScale() < 0 || Object.is(handle.timeScale(), -0),
    isPaused: () => paused,
    isCanceled: () => canceled,
    // Lands as a live handle's seek does: past the end, into a later pass while passes are left, each one spent.
    seek: vi.fn((to: number) => {
      if (!Number.isFinite(to)) throw new RangeError(`seek: ${to} is not finite`);
      const d = handle.duration();
      const left = loop === true ? Infinity : typeof loop === 'number' ? Math.max(loop - 1, 0) : 0;
      const at = Math.max(0, to);
      const laps = d > 0 && at > d ? Math.min(Math.ceil(at / d) - 1, left) : 0;
      t = Math.min(at - laps * d, d);
      if (typeof loop === 'number') loop -= laps;
      changed();
    }),
    time: () => t,
    duration: () => 1000,
    tracks: () => live,
    edit: vi.fn((fn: () => void) => { fn(); for (const cb of subscribers) cb(); }),
    subscribe: (cb: () => void) => { subscribers.add(cb); return () => { subscribers.delete(cb); }; },
    subscribePlayback: (cb: () => void) => { playback.add(cb); return () => { playback.delete(cb); }; },
    setLoop: vi.fn((next: boolean | number) => { loop = next; changed(); }),
    loop: () => loop,
    // Read through the handle, so a test overriding `isPaused`, `time`, or `loop` moves it too. A fake on its
    // last pass reads as stopped at its end, as a real one does.
    advancing: () => !handle.isPaused() && !handle.isCanceled() && handle.timeScale() !== 0
      && (handle.playsBackward() ? handle.time() > 0 : loopsAgain(handle.loop()) || handle.time() < handle.duration()),
    ...over,
  } as TimelineHandle & { live: Track[] };
  return handle;
}
