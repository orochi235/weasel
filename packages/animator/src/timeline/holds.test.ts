import { describe, expect, it } from 'vitest';
import { createTarget } from '../target';
import { createTimeline, type TimelineRegister } from './createTimeline';
import type { OpenTrackHold } from './trackHolds';
import type { TimelineHandle, Track } from './types';

/** A timeline on a fake animator whose holds count as open until they leave. */
function rig(build: (handle: () => TimelineHandle) => { tracks: Track[]; duration?: number; loop?: boolean }) {
  let tick: ((v: number, s?: number) => boolean) | null = null;
  let onCancel: (() => void) | undefined;
  const open = new Set<object>();
  const hold: OpenTrackHold = () => {
    const h = { touch: () => {}, leave: () => { open.delete(h); } };
    open.add(h);
    return h;
  };
  const register: TimelineRegister = (seed) => {
    tick = seed.tick;
    onCancel = seed.onCancel;
    return {
      id: seed.id, cancel: () => onCancel?.(), pause: () => {}, resume: () => {},
      setTimeScale: () => {}, timeScale: () => 1, isPaused: () => false,
    };
  };
  let handle: TimelineHandle | null = null;
  handle = createTimeline(register, 1, build(() => handle!), undefined, hold);
  return { handle, open, frame: (v: number) => tick!(v, 1) };
}

let v = 0;
const target = createTarget<number>({ get: () => v, set: (n) => { v = n; } });
const ramp = (more = {}): Track => ({ kind: 'sampled', keys: [{ t: 0, value: 0 }, { t: 100, value: 100 }], target, ...more });

describe('a timeline canceled partway through a frame', () => {
  it('holds no target once an event at the end of a lap cancels it as the frame wraps', () => {
    const r = rig((h) => ({
      duration: 100,
      loop: true,
      tracks: [ramp(), { kind: 'event', events: [{ t: 95, fire: () => h().cancel() }] }],
    }));
    r.frame(0);
    r.frame(90);
    expect(r.open.size).toBe(1);
    expect(r.frame(110)).toBe(true);
    expect(r.open.size).toBe(0);
  });

  it("holds no later track's target, and fires nothing, once a track's onTick cancels it", () => {
    const fired: number[] = [];
    let cancelAt = Infinity;
    const r = rig((h) => ({
      duration: 200,
      tracks: [
        { kind: 'sampled', keys: [{ t: 0, value: 0 }, { t: 100, value: 100 }], onTick: (v: number) => { if (v >= cancelAt) h().cancel(); } },
        ramp(),
        { kind: 'event', events: [{ t: 40, fire: () => fired.push(40) }] },
      ],
    }));
    r.frame(0);
    r.frame(20);
    cancelAt = 50;
    expect(r.frame(50)).toBe(true);
    expect(r.open.size).toBe(0);
    expect(fired).toEqual([]);
  });
});

describe('a nested timeline of negative duration', () => {
  it('holds its target at its first key, as it plays for none', () => {
    const r = rig(() => ({ duration: 200, tracks: [{ kind: 'timeline', at: 0, timeline: { duration: -5, tracks: [ramp()] } }] }));
    r.frame(0);
    expect(r.open.size).toBe(1);
  });
});

describe('one nested timeline track listed twice', () => {
  it('holds its targets once for each place it is listed, as two track objects would', () => {
    const nested: Track = { kind: 'timeline', at: 0, timeline: { tracks: [ramp()] } };
    const r = rig(() => ({ duration: 200, tracks: [nested, nested] }));
    r.frame(0);
    expect(r.open.size).toBe(2);
  });
});

describe('a timeline whose target throws as its hold lets go', () => {
  it('lets go of every other track\'s hold, then throws', () => {
    let tick: ((v: number, s?: number) => boolean) | null = null;
    let onCancel: (() => void) | undefined;
    const open = new Set<object>();
    let made = 0;
    const hold: OpenTrackHold = () => {
      const bad = made++ === 0;
      const h = { touch: () => {}, leave: () => { open.delete(h); if (bad) throw new Error('bad setter'); } };
      open.add(h);
      return h;
    };
    const register: TimelineRegister = (seed) => {
      tick = seed.tick;
      onCancel = seed.onCancel;
      return {
        id: seed.id, cancel: () => onCancel?.(), pause: () => {}, resume: () => {},
        setTimeScale: () => {}, timeScale: () => 1, isPaused: () => false,
      };
    };
    let w = 0;
    const other = createTarget<number>({ get: () => w, set: (n) => { w = n; } });
    const handle = createTimeline(register, 1, { tracks: [ramp(), ramp({ target: other })] }, undefined, hold);
    tick!(0, 1);
    tick!(50, 1);
    expect(open.size).toBe(2);
    expect(() => handle.cancel()).toThrow('bad setter');
    expect(open.size).toBe(0);
  });
});
