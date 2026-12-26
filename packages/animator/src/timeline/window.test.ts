import { describe, expect, it } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useAnimator } from '../useAnimator';
import { createTarget, type Target } from '../target';
import { bindClip, toClip, type Clip, type ClipTrack } from './clip';
import { createHostedAnimator } from '../createHostedAnimator';
import type { SampledTrack } from './types';

function pump() {
  const cbs: ((t: number) => void)[] = [];
  const p = {
    clock: 0,
    requestFrame: (cb: (t: number) => void) => { cbs.push(cb); return cbs.length; },
    cancelFrame: () => {},
    now: () => p.clock,
    frame: (t: number) => { p.clock = t; const batch = cbs.splice(0); for (const cb of batch) cb(t); },
  };
  return p;
}

function setup() {
  const p = pump();
  const { result } = renderHook(() => useAnimator({ requestFrame: p.requestFrame, cancelFrame: p.cancelFrame, now: p.now }));
  return { animator: result.current, frame: (t: number) => act(() => p.frame(t)) };
}

function cell<T>(start: T) {
  const c = { committed: start, shown: start, target: null as unknown as Target<T> };
  c.target = createTarget<T>({ get: () => c.committed, set: (v) => { c.committed = v; c.shown = v; }, show: (v) => { c.shown = v; } });
  return c;
}

describe('a nested timeline with a window', () => {
  it('samples its tracks only inside the window, and holds `shown` at 1 there and 0 outside', () => {
    const { animator, frame } = setup();
    const x = cell(0);
    const visible = cell(1);
    let ticks = 0;
    const ramp: SampledTrack<number> = {
      kind: 'sampled', keys: [{ t: 0, value: 0 }, { t: 400, value: 400 }], target: x.target, onTick: () => { ticks += 1; },
    };
    act(() => {
      animator.timeline({ tracks: [{ kind: 'timeline', at: 0, timeline: { tracks: [ramp] }, window: [100, 300], shown: visible.target }] });
    });
    frame(0);
    frame(50);
    expect(visible.shown).toBe(0);
    expect(ticks).toBe(0);
    frame(150);
    expect(visible.shown).toBe(1);
    expect(x.shown).toBe(150);
    frame(250);
    expect(x.shown).toBe(250);
    const inside = ticks;
    frame(350);
    expect(visible.shown).toBe(0);
    expect(ticks).toBe(inside);
  });

  it('plays the timeline on to the out point, past its last key, so what it shows is hidden there', () => {
    const { animator, frame } = setup();
    const visible = cell(1);
    let handle!: ReturnType<typeof animator.timeline>;
    act(() => {
      handle = animator.timeline({
        tracks: [{ kind: 'timeline', at: 0, timeline: { tracks: [{ kind: 'sampled', keys: [{ t: 0, value: 0 }, { t: 50, value: 1 }] }] }, window: [0, 200], shown: visible.target }],
      });
    });
    expect(handle.duration()).toBe(200);
    frame(0);
    frame(100);
    expect(visible.shown).toBe(1);
    frame(250);
    expect(visible.committed).toBe(0);
  });

  it('round-trips its window and shown target through a clip', () => {
    const visible = cell(1);
    const clip: Clip = {
      version: 1,
      tracks: [{ kind: 'timeline', at: 10, timeline: { tracks: [] }, window: [20, 80], shown: 'layer.shown' }],
    };
    const bound = bindClip(clip, { target: (name) => (name === 'layer.shown' ? visible.target : undefined) });
    expect(bound.tracks[0]).toMatchObject({ window: [20, 80], shown: visible.target, shownName: 'layer.shown' });
    expect(toClip(bound)).toEqual(clip);
    expect(() => bindClip(clip, { target: () => undefined })).toThrow('no target named "layer.shown"');
  });
});

describe("a nested timeline's shown inside a parent's window", () => {
  it('reads 0 once the parent window closes, and keeps 0 when the timeline ends', () => {
    const { animator, frame } = setup();
    const visible = cell(0);
    const inner = { kind: 'timeline' as const, at: 0, timeline: { tracks: [] }, shown: visible.target };
    act(() => {
      animator.timeline({ duration: 800, tracks: [{ kind: 'timeline', at: 0, timeline: { duration: 800, tracks: [inner] }, window: [0, 500] }] });
    });
    frame(0);
    frame(100);
    expect(visible.shown).toBe(1);
    frame(600);
    expect(visible.shown).toBe(0);
    frame(900);
    expect(visible.committed).toBe(0);
  });
});

describe('a nested timeline seeked back out of its window', () => {
  it('lets go of what it moved without committing it, as a track before its first key does', () => {
    let clock = 0;
    const hosted = createHostedAnimator({ now: () => clock, requestFrame: () => {} });
    const x = cell(3);
    const ramp: SampledTrack<number> = { kind: 'sampled', keys: [{ t: 0, value: 0 }, { t: 1000, value: 10 }], target: x.target };
    const timeline = hosted.animator.timeline({
      tracks: [{ kind: 'timeline', at: 1000, loop: 3, window: [1000, 4000], timeline: { tracks: [ramp], duration: 1000 } }], autoplay: false,
    });
    const at = (ms: number) => {
      timeline.seek(ms);
      clock += 16;
      hosted.tick(clock);
    };
    at(1500);
    expect(x.shown).toBeCloseTo(5, 5);
    at(500);
    expect(x.committed).toBe(3);
    expect(x.shown).toBe(3);
  });

  it('gives its targets back what they showed past its end too where it restores them, and keeps that through a clip', () => {
    let clock = 0;
    const hosted = createHostedAnimator({ now: () => clock, requestFrame: () => {} });
    const x = cell(3);
    const ramp = (last: number): ClipTrack => ({ kind: 'sampled', keys: [{ t: 0, value: 0 }, { t: last, value: 10 }], target: 'x' });
    const inner: ClipTrack = { kind: 'timeline', at: 0, window: [0, 500], timeline: { tracks: [ramp(1000)], duration: 1000 } };
    const clip: Clip = {
      version: 1, duration: 3000,
      tracks: [{ kind: 'timeline', at: 0, window: [0, 2000], restores: true, timeline: { tracks: [inner, { kind: 'timeline', at: 1000, timeline: { tracks: [ramp(500)] } }], duration: 2000 } }],
    };
    const bound = bindClip(clip, { target: (name) => (name === 'x' ? x.target : undefined) });
    expect(() => bindClip({ ...clip, tracks: [{ ...clip.tracks[0], restores: 1 } as never] }, { target: () => x.target })).toThrow('restores');
    const timeline = hosted.animator.timeline({ ...bound, autoplay: false });
    const at = (ms: number) => {
      timeline.seek(ms);
      hosted.tick(clock += 16);
      return x.shown;
    };
    expect([250, 750, 1250, 1750, 2500, 3000, 250].map(at)).toEqual([2.5, 3, 5, 3, 3, 3, 2.5]);
    expect(x.committed).toBe(3);
    expect(toClip({ ...bound })).toMatchObject({ tracks: [{ restores: true }] });
  });
});
