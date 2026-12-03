import { describe, expect, it, vi } from 'vitest';
import { makeTimeline } from './createTimeline.test-harness';
import type { TimelineHandle } from './types';

/** A 1000 ms timeline with an event at 200, whose sampled track's `onTick` seeks once `when` says so. */
function seeking(when: (v: number) => boolean, to: number) {
  const fired = vi.fn();
  const onDone = vi.fn();
  let handle: TimelineHandle | null = null;
  let sought = false;
  const tl = makeTimeline({
    onDone,
    tracks: [
      { kind: 'sampled', keys: [{ t: 0, value: 0 }, { t: 1000, value: 1000 }], onTick: (v: number) => {
        if (!sought && when(v)) { sought = true; handle!.seek(to); }
      } },
      { kind: 'event', events: [{ t: 200, fire: fired }] },
    ],
  });
  handle = tl.handle;
  return { ...tl, fired, onDone };
}

describe("a seek from a sampled track's onTick during a frame", () => {
  it('leaves an event where it lands to fire when playback next advances', () => {
    const tl = seeking((v) => v >= 50, 200);
    tl.advance(0);
    tl.advance(60);
    expect(tl.handle.time()).toBe(200);
    expect(tl.fired).not.toHaveBeenCalled();
    tl.advance(70);
    expect(tl.fired).toHaveBeenCalledTimes(1);
  });

  it('keeps a frame that reached the end from finishing once it seeks back', () => {
    const tl = seeking((v) => v >= 1000, 100);
    tl.advance(0);
    expect(tl.advance(1000)).toBe(false);
    expect(tl.onDone).not.toHaveBeenCalled();
    tl.advance(1050);
    expect(tl.handle.time()).toBe(150);
  });
});

describe("a seek from one track's onTick", () => {
  it('leaves the tracks after it showing the time it sought to', () => {
    const seen: number[] = [];
    let handle: TimelineHandle | null = null;
    let sought = false;
    const keys = [{ t: 0, value: 0 }, { t: 1000, value: 1000 }];
    const tl = makeTimeline({
      tracks: [
        { kind: 'sampled', keys, onTick: (v: number) => { if (!sought && v >= 50) { sought = true; handle!.seek(500); } } },
        { kind: 'sampled', keys, onTick: (v: number) => { seen.push(v); } },
      ],
    });
    handle = tl.handle;
    tl.advance(0);
    tl.advance(60);
    expect(seen.at(-1)).toBe(500);
    expect(seen).not.toContain(60);
  });
});
