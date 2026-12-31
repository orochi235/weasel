import { afterEach, describe, expect, it, vi } from 'vitest';
import { stubReducedMotion } from '@weasel-js/react/testing/stubMatchMedia';
import { renderHook, act } from '@testing-library/react';
import { useAnimator } from '@weasel-js/animator/react';
import { animateOnSetPose, type AnimateOnSetPoseOptions } from './animateOnSetPose';
import { createWrittenPoseTarget } from '../writtenPoseTarget';
import { RECT_POSE_DESCRIPTOR } from 'core/geometry/poseDescriptor';
import type { Op } from '@weasel-js/history';

interface RectPose { x: number; y: number; width: number; height: number }
function makeAdapter(initial: Map<string, RectPose>) {
  const setPose = vi.fn((id: string, pose: RectPose) => initial.set(id, pose));
  const applyOps = vi.fn((_ops: Op[], _label?: string) => {});
  return {
    base: {
      getNodes: () => [],
      getNode: (id: string) => (initial.has(id) ? { id } : undefined),
      getSelection: () => [],
      hitTest: () => null,
      getPose: (id: string) => initial.get(id)!,
      getParent: () => null,
      setPose,
      setParent: () => {},
      insertNode: () => {},
      removeNode: () => {},
      setSelection: () => {},
      applyOps,
    },
    setPose,
    applyOps,
  };
}

function makeClock() {
  let now = 0;
  const cbs = new Map<number, (t: number) => void>();
  let h = 1;
  return {
    now: () => now,
    requestFrame: (cb: (t: number) => void) => { const id = h++; cbs.set(id, cb); return id; },
    cancelFrame: (id: number) => cbs.delete(id),
    advance: (dt: number) => { now += dt; const due = [...cbs.values()]; cbs.clear(); for (const cb of due) cb(now); },
  };
}

describe('animateOnSetPose', () => {
  it('intercepts setPose and tweens to the target', () => {
    const clock = makeClock();
    const initial = new Map<string, RectPose>([['a', { x: 0, y: 0, width: 10, height: 10 }]]);
    const { base, setPose } = makeAdapter(initial);
    const { result } = renderHook(() => useAnimator(clock));
    const wrapped = animateOnSetPose(base, result.current, { ms: 100 });
    act(() => {
      wrapped.setPose('a', { x: 100, y: 0, width: 10, height: 10 });
    });
    // The wrapper must NOT immediately call base.setPose with the destination.
    const directCalls = setPose.mock.calls.filter((c) => c[1].x === 100);
    expect(directCalls.length).toBe(0);
    act(() => clock.advance(0));
    act(() => clock.advance(100));
    const last = setPose.mock.calls[setPose.mock.calls.length - 1][1];
    expect(last.x).toBeCloseTo(100, 1);
  });

  it('records exactly one transform op for the animation', () => {
    const clock = makeClock();
    const initial = new Map<string, RectPose>([['a', { x: 0, y: 0, width: 10, height: 10 }]]);
    const { base, applyOps } = makeAdapter(initial);
    const { result } = renderHook(() => useAnimator(clock));
    const wrapped = animateOnSetPose(base, result.current, { ms: 50 });
    act(() => {
      wrapped.setPose('a', { x: 50, y: 0, width: 10, height: 10 });
    });
    act(() => clock.advance(0));
    act(() => clock.advance(50));
    expect(applyOps).toHaveBeenCalledTimes(1);
  });

  it('ends the glide when the same node is written again mid-tween, and the second pose stands', () => {
    const clock = makeClock();
    const initial = new Map<string, RectPose>([['a', { x: 0, y: 0, width: 10, height: 10 }]]);
    const { base, setPose, applyOps } = makeAdapter(initial);
    const { result } = renderHook(() => useAnimator(clock));
    const wrapped = animateOnSetPose(base, result.current, { ms: 100 });
    act(() => {
      wrapped.setPose('a', { x: 100, y: 0, width: 10, height: 10 });
    });
    act(() => clock.advance(0));
    act(() => clock.advance(50));
    expect(result.current.isActive('pose:a')).toBe(true);
    setPose.mockClear();
    applyOps.mockClear();

    const second = { x: 110, y: 0, width: 10, height: 10 };
    act(() => {
      wrapped.setPose('a', second);
    });
    expect(setPose).toHaveBeenCalledTimes(1);
    expect(setPose).toHaveBeenCalledWith('a', second);
    expect(applyOps).not.toHaveBeenCalled();
    expect(result.current.isActive('pose:a')).toBe(false);

    act(() => clock.advance(100));
    expect(initial.get('a')).toEqual(second);
  });

  it('writes through when called from inside another animation tick (no wrap-tween storm)', () => {
    // Regression: even with the same-id-isActive guard above, after a
    // wrap-tween's 250ms completed, the next momentum-decay onTick (16ms
    // later) would start a NEW wrap-tween, and 250ms after that another,
    // ad infinitum. Visible to the user as "flicked cards never stop —
    // they pause briefly every 250ms then continue moving until offscreen."
    // The fix: detect via animator.isTicking() that the caller is itself an
    // animator tick (decay's onTick, etc.) and write through directly,
    // regardless of whether a wrap-tween is currently in flight.
    const clock = makeClock();
    const initial = new Map<string, RectPose>([['a', { x: 0, y: 0, width: 10, height: 10 }]]);
    const { base, setPose, applyOps } = makeAdapter(initial);
    const { result } = renderHook(() => useAnimator(clock));
    const wrapped = animateOnSetPose(base, result.current, { ms: 100 });

    // Schedule a decay that calls wrapped.setPose from its onTick — same
    // pattern as momentum-driven movement.
    const writes: number[] = [];
    act(() => {
      result.current.decay<number>({
        from: 0,
        velocity: 50,
        threshold: 0.5,
        onTick: (x) => {
          writes.push(x);
          // This is the re-entrant call. Without the isTicking() guard,
          // each call would spawn a fresh tween → 1 + N applyOps calls.
          wrapped.setPose('a', { x, y: 0, width: 10, height: 10 });
        },
      });
    });
    // Drive the decay loop for several frames.
    for (let i = 0; i < 5; i++) act(() => clock.advance(16));
    // Decay should have ticked at least a few times.
    expect(writes.length).toBeGreaterThan(0);
    // CRITICAL: zero applyOps calls — every wrapped.setPose during the
    // decay's onTick wrote through to base directly.
    expect(applyOps).not.toHaveBeenCalled();
    // setPose on the base adapter should equal the number of decay ticks.
    expect(setPose.mock.calls.length).toBe(writes.length);
  });

  it('shouldAnimate returning false writes through immediately and emits no op', () => {
    const clock = makeClock();
    const initial = new Map<string, RectPose>([['a', { x: 0, y: 0, width: 10, height: 10 }]]);
    const { base, setPose, applyOps } = makeAdapter(initial);
    const { result } = renderHook(() => useAnimator(clock));
    const wrapped = animateOnSetPose(base, result.current, {
      ms: 100,
      shouldAnimate: () => false,
    });
    act(() => {
      wrapped.setPose('a', { x: 7, y: 0, width: 10, height: 10 });
    });
    expect(setPose).toHaveBeenCalledWith('a', { x: 7, y: 0, width: 10, height: 10 });
    expect(applyOps).not.toHaveBeenCalled();
  });
  it('ends a running glide when a gesture write passes straight through, and that pose stands', () => {
    const clock = makeClock();
    const initial = new Map<string, RectPose>([['a', { x: 0, y: 0, width: 10, height: 10 }]]);
    const { base } = makeAdapter(initial);
    const { result } = renderHook(() => useAnimator(clock));
    const scope = new Set<string>();
    const wrapped = animateOnSetPose(base, result.current, { ms: 100, skipDuringGesture: true, gestureScope: scope });
    act(() => { wrapped.setPose('a', { x: 100, y: 0, width: 10, height: 10 }); });
    act(() => clock.advance(0));
    act(() => clock.advance(30));
    scope.add('a');
    act(() => { wrapped.setPose('a', { x: -50, y: 0, width: 10, height: 10 }); });
    act(() => clock.advance(30));
    act(() => clock.advance(100));
    expect(initial.get('a')!.x).toBe(-50);
  });
});

describe('animateOnSetPose under prefers-reduced-motion', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it('writes the pose at once in place of the default glide', () => {
    stubReducedMotion(true);
    const clock = makeClock();
    const initial = new Map<string, RectPose>([['a', { x: 0, y: 0, width: 10, height: 10 }]]);
    const { base } = makeAdapter(initial);
    const { result } = renderHook(() => useAnimator(clock));
    const wrapped = animateOnSetPose(base, result.current);
    act(() => { wrapped.setPose('a', { x: 100, y: 0, width: 10, height: 10 }); });
    act(() => clock.advance(0));
    act(() => clock.advance(16));
    expect(initial.get('a')!.x).toBe(100);
  });
});

describe('animateOnSetPose over a class-based adapter', () => {
  it('keeps the methods the adapter has on its prototype, called on the adapter', () => {
    const clock = makeClock();
    const { result } = renderHook(() => useAnimator(clock));
    class Store {
      #poses = new Map<string, RectPose>([['a', { x: 0, y: 0, width: 10, height: 10 }]]);
      getPose(id: string): RectPose { return this.#poses.get(id)!; }
      setPose(id: string, pose: RectPose): void { this.#poses.set(id, pose); }
      size(): number { return this.#poses.size; }
    }
    const store = new Store();
    const wrapped = animateOnSetPose<RectPose, Store>(store, result.current, { ms: 100 });
    expect(wrapped.size()).toBe(1);
    act(() => { wrapped.setPose('a', { x: 100, y: 0, width: 10, height: 10 }); });
    act(() => clock.advance(0));
    act(() => clock.advance(100));
    expect(store.getPose('a').x).toBeCloseTo(100, 1);
  });
});

describe('animateOnSetPose over a written pose target', () => {
  const at = (x: number): RectPose => ({ x, y: 0, width: 10, height: 10 });

  function gliding(opts: AnimateOnSetPoseOptions<RectPose>) {
    const clock = makeClock();
    const poses = new Map([['a', at(0)]]);
    const { base } = makeAdapter(poses);
    const target = createWrittenPoseTarget<RectPose>({
      read: () => poses.get('a'), write: (pose) => { poses.set('a', pose); }, descriptor: RECT_POSE_DESCRIPTOR,
    })!;
    const { result } = renderHook(() => useAnimator(clock));
    const wrapped = animateOnSetPose({ ...base, poseTarget: () => target }, result.current, { ms: 100, ...opts } as AnimateOnSetPoseOptions<RectPose>);
    wrapped.setPose('a', at(100));
    clock.advance(0);
    clock.advance(30);
    /** The store's x after each of several more frames. */
    const later = () => Array.from({ length: 6 }, () => { clock.advance(30); return poses.get('a')!.x; });
    return { animator: result.current, wrapped, x: () => poses.get('a')!.x, later };
  }

  it('ends the glide at a write that is not to animate, which stands', () => {
    const scope = new Set<string>();
    for (const opts of [
      { shouldAnimate: (_id: string, _from: RectPose, to: RectPose) => to.x !== 7 },
      { skipDuringGesture: true, gestureScope: scope },
    ]) {
      scope.clear();
      const t = gliding(opts);
      scope.add('a');
      t.wrapped.setPose('a', at(7));
      expect(t.x()).toBe(7);
      expect(t.later()).toEqual([7, 7, 7, 7, 7, 7]);
    }
  });

  it('ends the glide at a write from inside another animation, which stands', () => {
    const t = gliding({});
    t.animator.tween({ from: 0, to: 1, ms: 0, onTick: () => t.wrapped.setPose('a', at(7)) });
    expect(t.later()).toEqual([7, 7, 7, 7, 7, 7]);
  });
});

it('takes a spring or a duration, not both', () => {
  const duration: AnimateOnSetPoseOptions<RectPose> = { ms: 100 };
  const spring: AnimateOnSetPoseOptions<RectPose> = { spring: { stiffness: 100 } };
  // @ts-expect-error a spring has no duration
  const both: AnimateOnSetPoseOptions<RectPose> = { ms: 100, spring: { stiffness: 100 } };
  expect([duration, spring, both]).toHaveLength(3);
});
