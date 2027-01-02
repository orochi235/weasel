/**
 * The transport, stepped a frame at a time.
 *
 * jsdom cannot drag, so "a pin holds" is not testable here directly. What is
 * testable on this side of the boundary is the contract a pin rests on: an
 * override the run did not publish reaches `step` as pinned, and the run
 * neither writes nor commits that id. Read those two as a proxy for the
 * browser behavior, not as the behavior.
 */
import { describe, expect, it, vi } from 'vitest';
import { render, renderHook, act } from '@testing-library/react';
import { createElement, StrictMode, useEffect, useLayoutEffect } from 'react';
import { renderThenAbandon } from '@weasel-js/react/testing/abandonRender';
import { createScene } from '../../core/scene/scene';
import type { RectPose } from '../../core/scene/types';
import type { NodeId } from '@weasel-js/routing';
import { effectivePose } from '../../core/scene/posing/effectivePose';
import { usePoseRun, type PoseRun, type PoseRunCtx, type PoseRunStep } from './usePoseRun';

const LAYERS = [{ id: 'main' as const }];
const box = (x: number, y: number): RectPose => ({ x, y, width: 10, height: 10 });

/** Manual rAF driver, the same shape `useSimulation`'s tests use. */
function makeClock() {
  let next = 1;
  const callbacks = new Map<number, (t: number) => void>();
  let now = 0;
  return {
    requestFrame: (cb: (t: number) => void): number => {
      const h = next++;
      callbacks.set(h, cb);
      return h;
    },
    cancelFrame: (h: number): void => { callbacks.delete(h); },
    frame() {
      now += 16;
      const due = [...callbacks.entries()];
      callbacks.clear();
      for (const [, cb] of due) cb(now);
    },
    frames(n: number) { for (let i = 0; i < n; i++) this.frame(); },
    pending: () => callbacks.size,
  };
}

function setup(
  step: (ctx: PoseRunCtx<RectPose>) => PoseRunStep<RectPose>,
  label?: string,
  commitWith?: (finished: boolean) => void,
) {
  const scene = createScene<object, 'main', RectPose>({ systemLayers: LAYERS });
  const a = scene.add({ kind: 'mark', layer: 'main', pose: box(0, 0), data: {} });
  const b = scene.add({ kind: 'mark', layer: 'main', pose: box(50, 0), data: {} });
  const clock = makeClock();
  const onCommit = vi.fn();
  const { result, unmount } = renderHook(() => usePoseRun<RectPose>({
    scene,
    step,
    onCommit,
    ...(label === undefined ? {} : { label }),
    ...(commitWith === undefined ? {} : { commitWith }),
    requestFrame: clock.requestFrame,
    cancelFrame: clock.cancelFrame,
  }));
  const run = (): PoseRun => result.current;
  const drawnAt = (id: NodeId): RectPose => effectivePose(scene, scene.get(id)!);
  return { scene, a, b, clock, run, onCommit, drawnAt, unmount };
}

/** Marches `a` right by 10 a frame, done after `frames`. */
const marching = (a: NodeId, frames: number) =>
  ({ frame }: PoseRunCtx<RectPose>): PoseRunStep<RectPose> => ({
    poses: [[a, box((frame + 1) * 10, 0)]],
    done: frame + 1 >= frames,
  });

it('does not call the producer when releasing the old scene cancels the run', () => {
  const makeScene = () => createScene<object, 'main', RectPose>({ systemLayers: LAYERS });
  const scene = makeScene();
  const id = scene.add({ kind: 'mark', layer: 'main', pose: box(0, 0), data: {} });
  const clock = makeClock();
  const step = vi.fn(marching(id, 100));
  const { result, rerender } = renderHook(({ currentScene }) => usePoseRun<RectPose>({
    scene: currentScene, step, requestFrame: clock.requestFrame, cancelFrame: clock.cancelFrame,
  }), { initialProps: { currentScene: scene } });
  act(() => { result.current.start(); clock.frame(); });
  const off = scene.overrides.subscribe(() => result.current.cancel());
  rerender({ currentScene: makeScene() });
  act(() => { clock.frame(); });
  off();
  expect(step).toHaveBeenCalledTimes(1);
});

it('releases previews as soon as the scene changes, before another frame', () => {
  const scene = createScene<object, 'main', RectPose>({ systemLayers: LAYERS });
  const next = createScene<object, 'main', RectPose>({ systemLayers: LAYERS });
  const id = scene.add({ kind: 'mark', layer: 'main', pose: box(0, 0), data: {} });
  const clock = makeClock();
  const { result, rerender } = renderHook(({ currentScene }) => usePoseRun({
    scene: currentScene, step: marching(id, 10), requestFrame: clock.requestFrame, cancelFrame: clock.cancelFrame,
  }), { initialProps: { currentScene: scene } });
  act(() => { result.current.start(); clock.frame(); });
  expect(scene.overrides.ids()).toEqual([id]);
  rerender({ currentScene: next });
  expect(scene.overrides.ids()).toEqual([]);
  expect(result.current.isRunning()).toBe(true);
});

it('preserves an intervening document edit and commits the other previews', () => {
  const s = setup(() => ({ poses: [[s.a, box(10, 0)], [s.b, box(60, 0)]], done: false }));
  act(() => { s.run().start(); s.clock.frame(); });
  act(() => { s.scene.setPose(s.a, box(40, 0)); s.run().stop(); });
  expect(s.scene.get(s.a)?.pose).toEqual(box(40, 0));
  expect(s.scene.get(s.b)?.pose).toEqual(box(60, 0));
  expect(s.onCommit).toHaveBeenCalledWith(1);
});

it('reports zero writes for a final pose equal to the document pose', () => {
  const s = setup(() => ({ poses: [[s.a, box(0, 0)]], done: true }));
  act(() => { s.run().start(); s.clock.frame(); });
  expect(s.onCommit).toHaveBeenCalledWith(0);
});

it('reports completion when an observer stops the run during its final publication', () => {
  const commit = vi.fn();
  const s = setup(() => ({ poses: [[s.a, box(10, 0)]], done: true }), undefined, commit);
  const off = s.scene.overrides.subscribe(() => { s.run().stop(); });
  act(() => { s.run().start(); s.clock.frame(); });
  off();
  expect(commit).toHaveBeenCalledWith(true);
});

it.each([false, true])('starts during Strict Mode layout replay (child: %s)', (fromChild) => {
  const scene = createScene<object, 'main', RectPose>({ systemLayers: LAYERS });
  const id = scene.add({ kind: 'mark', layer: 'main', pose: box(0, 0), data: {} });
  const clock = makeClock();
  function Child({ run }: { run: PoseRun }) {
    useLayoutEffect(() => { run.start(); }, [run]);
    return null;
  }
  function Parent() {
    const run = usePoseRun({ scene, step: marching(id, 1), requestFrame: clock.requestFrame, cancelFrame: clock.cancelFrame });
    useLayoutEffect(() => { if (!fromChild) run.start(); }, [run]);
    return fromChild ? createElement(Child, { run }) : null;
  }
  render(createElement(StrictMode, null, createElement(Parent)));
  act(() => { clock.frame(); });
  expect(scene.get(id)?.pose).toEqual(box(10, 0));
});

it('leaves a pose pinned during frame production to the new owner', () => {
  const s = setup(() => ({
    poses: (function* () {
      yield [s.a, box(10, 0)] as const;
      hold.set(new Map([[s.a, box(20, 0)]]));
    })(),
    done: false,
  }));
  const hold = s.scene.overrides.hold();
  act(() => { s.run().start(); s.clock.frame(); });
  expect(s.drawnAt(s.a)).toEqual(box(20, 0));
  hold.drop();
});

describe('usePoseRun', () => {
  it('shows each frame without writing the document', () => {
    const { a, clock, run, scene, drawnAt } = setup((ctx) => marching(a, 10)(ctx));
    act(() => { run().start(); });
    act(() => { clock.frames(3); });
    expect(drawnAt(a)).toEqual(box(30, 0));
    // The document is untouched until it commits.
    expect(scene.get(a)!.pose).toEqual(box(0, 0));
  });

  it('commits one undo entry when the producer says it is done', () => {
    const { a, clock, run, scene, onCommit } = setup((ctx) => marching(a, 3)(ctx));
    const before = scene.getVersion();
    act(() => { run().start(); });
    act(() => { clock.frames(3); });
    expect(scene.get(a)!.pose).toEqual(box(30, 0));
    expect(onCommit).toHaveBeenCalledWith(1);
    act(() => { scene.undo(); });
    expect(scene.get(a)!.pose).toEqual(box(0, 0));
    expect(scene.getVersion()).toBeGreaterThan(before);
  });

  it('stops asking for frames once it is done', () => {
    const { a, clock, run } = setup((ctx) => marching(a, 2)(ctx));
    act(() => { run().start(); });
    act(() => { clock.frames(2); });
    expect(run().isRunning()).toBe(false);
    expect(clock.pending()).toBe(0);
  });

  it('commits where it stands when the consumer stops it early', () => {
    const { a, clock, run, scene } = setup((ctx) => marching(a, 100)(ctx));
    act(() => { run().start(); });
    act(() => { clock.frames(2); });
    act(() => { run().stop(); });
    expect(scene.get(a)!.pose).toEqual(box(20, 0));
  });

  it('drops its frames when the node it drove is locked by the time it settles', () => {
    const { a, clock, run, scene, onCommit, drawnAt } = setup((ctx) => marching(a, 100)(ctx));
    act(() => { run().start(); });
    act(() => { clock.frames(2); });
    act(() => { scene.setLayerLocked('main', true); });
    act(() => { run().stop(); });
    expect(scene.get(a)!.pose).toEqual(box(0, 0));
    expect(drawnAt(a)).toEqual(box(0, 0));
    expect(onCommit).toHaveBeenCalledWith(0);
  });

  it('stops showing a node locked mid-run on the next frame, and does not commit it', () => {
    const pinnedSeen: number[] = [];
    const s = setup((ctx) => { pinnedSeen.push(ctx.pinned.size); return marching(s.a, 100)(ctx); });
    act(() => { s.run().start(); });
    act(() => { s.clock.frames(2); });
    expect(s.drawnAt(s.a)).toEqual(box(20, 0));
    act(() => { s.scene.setLayerLocked('main', true); });
    act(() => { s.clock.frame(); });
    expect(s.drawnAt(s.a)).toEqual(box(0, 0));
    // A lock is not a pin: the producer is not told the node is held.
    expect(pinnedSeen).toEqual([0, 0, 0]);
    act(() => { s.run().stop(); });
    expect(s.scene.get(s.a)!.pose).toEqual(box(0, 0));
    expect(s.onCommit).toHaveBeenCalledWith(0);
  });

  it('writes nothing when it is canceled', () => {
    const { a, clock, run, scene, drawnAt } = setup((ctx) => marching(a, 100)(ctx));
    act(() => { run().start(); });
    act(() => { clock.frames(2); });
    act(() => { run().cancel(); });
    expect(scene.get(a)!.pose).toEqual(box(0, 0));
    expect(drawnAt(a)).toEqual(box(0, 0));
  });

  it('drops its frames on unmount rather than committing them', () => {
    const { a, clock, run, scene, unmount } = setup((ctx) => marching(a, 100)(ctx));
    act(() => { run().start(); });
    act(() => { clock.frames(2); });
    act(() => { unmount(); });
    expect(scene.get(a)!.pose).toEqual(box(0, 0));
    expect(scene.overrides.ids()).toEqual([]);
  });

  it('makes the caller\'s own writes in the same undo entry, told the run finished', () => {
    const told: boolean[] = [];
    const s = setup((ctx) => marching(s.a, 2)(ctx), undefined, (finished) => {
      told.push(finished);
      s.scene.setPose(s.b, box(70, 0));
    });
    act(() => { s.run().start(); });
    act(() => { s.clock.frames(2); });
    expect(told).toEqual([true]);
    act(() => { s.scene.undo(); });
    expect(s.scene.get(s.a)!.pose).toEqual(box(0, 0));
    expect(s.scene.get(s.b)!.pose).toEqual(box(50, 0));
  });

  it('tells the caller\'s writes when a stop cut the run short', () => {
    const told: boolean[] = [];
    const s = setup((ctx) => marching(s.a, 100)(ctx), undefined, (finished) => { told.push(finished); });
    act(() => { s.run().start(); });
    act(() => { s.clock.frames(2); });
    act(() => { s.run().stop(); });
    expect(told).toEqual([false]);
  });

  it('names the undo entry', () => {
    const { a, clock, run, scene } = setup((ctx) => marching(a, 1)(ctx), 'Relax');
    act(() => { run().start(); });
    act(() => { clock.frames(1); });
    expect(scene.historyEntries().at(-1)?.label).toBe('Relax');
  });
});

describe('usePoseRun — StrictMode', () => {
  it('runs a run started on mount, after the remount StrictMode rehearses', () => {
    const scene = createScene<object, 'main', RectPose>({ systemLayers: LAYERS });
    const a = scene.add({ kind: 'mark', layer: 'main', pose: box(0, 0), data: {} });
    const clock = makeClock();
    let run: PoseRun | null = null;
    function Runner() {
      run = usePoseRun<RectPose>({
        scene, step: marching(a, 3), requestFrame: clock.requestFrame, cancelFrame: clock.cancelFrame,
      });
      useEffect(() => { run!.start(); }, []);
      return null;
    }
    render(createElement(StrictMode, null, createElement(Runner)));
    act(() => { clock.frames(3); });
    expect(scene.get(a)!.pose).toEqual(box(30, 0));
    expect(run!.isRunning()).toBe(false);
  });
});

describe('a node another gesture owns', () => {
  /** What `step` was told, frame by frame. */
  const seen: ReadonlyMap<NodeId, RectPose>[] = [];

  function pinnedSetup() {
    seen.length = 0;
    // The ids are minted by `scene.add` inside `setup`, and `step` first runs
    // a frame later, by which time these are filled.
    const ids: { a?: NodeId; b?: NodeId } = {};
    const s = setup((ctx) => {
      seen.push(ctx.pinned);
      // Deliberately tries to drive both, including the pinned one.
      return {
        poses: [[ids.a!, box(99, 99)] as const, [ids.b!, box(77, 0)] as const],
        done: false,
      };
    });
    ids.a = s.a;
    ids.b = s.b;
    return s;
  }

  it('reaches the producer as pinned, with the pose it is drawn at', () => {
    const { scene, a, clock, run } = pinnedSetup();
    // What a drag publishes: an entry of its own, mutated in place per frame.
    scene.overrides.set(a, { pose: box(5, 5) });
    act(() => { run().start(); });
    act(() => { clock.frames(1); });
    expect(seen[0]!.get(a)).toEqual(box(5, 5));
  });

  it('is never overwritten by the run, and never committed by it', () => {
    const { scene, a, b, clock, run, drawnAt } = pinnedSetup();
    const entry = { pose: box(5, 5) };
    scene.overrides.set(a, entry);
    act(() => { run().start(); });
    act(() => { clock.frames(2); });
    // The mover's own pose still stands.
    expect(drawnAt(a)).toEqual(box(5, 5));
    act(() => { run().stop(); });
    expect(scene.get(a)!.pose).toEqual(box(0, 0));
    expect(scene.get(b)!.pose).toEqual(box(77, 0));
  });

  it('is not committed when a gesture takes it after the run\'s last frame', () => {
    const { scene, a, b, clock, run } = pinnedSetup();
    act(() => { run().start(); });
    act(() => { clock.frames(1); });
    act(() => { scene.overrides.set(a, { pose: box(5, 5) }); });
    act(() => { run().stop(); });
    expect(scene.get(a)!.pose).toEqual(box(0, 0));
    expect(scene.get(b)!.pose).toEqual(box(77, 0));
  });

  it('takes the node over once the gesture lets go', () => {
    const { scene, a, clock, run, drawnAt } = pinnedSetup();
    scene.overrides.set(a, { pose: box(5, 5) });
    act(() => { run().start(); });
    act(() => { clock.frames(1); });
    act(() => { scene.overrides.clear(a); });
    act(() => { clock.frames(1); });
    expect(seen[1]!.has(a)).toBe(false);
    expect(drawnAt(a)).toEqual(box(99, 99));
  });
});

describe('usePoseRun — abandoned renders', () => {
  it('steps with the committed options, not an abandoned render\'s', () => {
    const scene = createScene<object, 'main', RectPose>({ systemLayers: LAYERS });
    scene.add({ kind: 'mark', layer: 'main', pose: box(0, 0), data: {} });
    const clock = makeClock();
    const stepA = vi.fn((): PoseRunStep<RectPose> => ({ poses: new Map(), done: true }));
    const stepB = vi.fn((): PoseRunStep<RectPose> => ({ poses: new Map(), done: true }));
    let run: PoseRun | null = null;
    function Probe({ step }: { step: typeof stepA }): null {
      const r = usePoseRun<RectPose>({
        scene, step, requestFrame: clock.requestFrame, cancelFrame: clock.cancelFrame,
      });
      if (step === stepA) run = r;
      return null;
    }
    renderThenAbandon<'a' | 'b'>('a', 'b', (w) => createElement(Probe, { step: w === 'a' ? stepA : stepB }));
    act(() => { run!.start(); });
    act(() => { clock.frame(); });
    expect(stepA).toHaveBeenCalled();
    expect(stepB).not.toHaveBeenCalled();
  });

  it('ends the run, holding nothing, when step throws, and starts again after', () => {
    let fail = false;
    let x = 0;
    const s = setup(() => {
      if (fail) throw new Error('producer failed');
      x += 10;
      return { poses: [[s.a, box(x, 0)]], done: false };
    });
    act(() => { s.run().start(); });
    act(() => { s.clock.frame(); });
    expect(s.drawnAt(s.a)).toEqual(box(10, 0));
    fail = true;
    expect(() => act(() => { s.clock.frame(); })).toThrow('producer failed');
    expect(s.run().isRunning()).toBe(false);
    expect(s.clock.pending()).toBe(0);
    expect(s.drawnAt(s.a)).toEqual(box(0, 0));
    expect(s.onCommit).not.toHaveBeenCalled();
    fail = false;
    act(() => { s.run().start(); });
    expect(s.run().isRunning()).toBe(true);
  });

  it('ends the run the same way when the poses step returns throw as they are read', () => {
    let fail = false;
    const s = setup(() => {
      function* poses() {
        if (fail) throw new Error('node gone');
        yield [s.a, box(10, 0)] as const;
      }
      return { poses: poses(), done: false };
    });
    act(() => { s.run().start(); });
    act(() => { s.clock.frame(); });
    expect(s.drawnAt(s.a)).toEqual(box(10, 0));
    fail = true;
    expect(() => act(() => { s.clock.frame(); })).toThrow('node gone');
    expect(s.run().isRunning()).toBe(false);
    expect(s.drawnAt(s.a)).toEqual(box(0, 0));
    expect(s.onCommit).not.toHaveBeenCalled();
  });
});

describe('usePoseRun — a run ended from inside its own frame', () => {
  type Reentry = 'cancel' | 'stop' | 'restart';
  /** A run whose step, or the poses it returns, ends the run on frame `at`. */
  function reentrant(how: Reentry, from: 'step' | 'poses', at = 1) {
    const frames: number[] = [];
    let reentered = false;
    const s = setup(({ frame }) => {
      frames.push(frame);
      const reenter = (): void => {
        if (reentered || frame !== at) return;
        reentered = true;
        if (how === 'cancel') s.run().cancel();
        else if (how === 'stop') s.run().stop();
        else { s.run().cancel(); s.run().start(); }
      };
      if (from === 'step') reenter();
      function* poses() {
        if (from === 'poses') reenter();
        yield [s.a, box(frame === at ? 999 : (frame + 1) * 10, 0)] as const;
      }
      return { poses: poses(), done: false };
    });
    return { ...s, frames };
  }

  for (const from of ['step', 'poses'] as const) {
    it(`discards the frame when canceled from ${from}`, () => {
      const s = reentrant('cancel', from);
      act(() => { s.run().start(); });
      act(() => { s.clock.frames(2); });
      expect(s.run().isRunning()).toBe(false);
      expect(s.clock.pending()).toBe(0);
      expect(s.scene.overrides.ids()).toEqual([]);
      expect(s.drawnAt(s.a)).toEqual(box(0, 0));
      expect(s.onCommit).not.toHaveBeenCalled();
    });

    it(`commits the frame already shown when stopped from ${from}`, () => {
      const s = reentrant('stop', from);
      act(() => { s.run().start(); });
      act(() => { s.clock.frames(2); });
      expect(s.run().isRunning()).toBe(false);
      expect(s.clock.pending()).toBe(0);
      expect(s.scene.overrides.ids()).toEqual([]);
      expect(s.scene.get(s.a)!.pose).toEqual(box(10, 0));
      expect(s.onCommit).toHaveBeenCalledTimes(1);
      expect(s.onCommit).toHaveBeenCalledWith(1);
    });

    it(`starts the new run clean when canceled and started from ${from}`, () => {
      const s = reentrant('restart', from);
      act(() => { s.run().start(); });
      act(() => { s.clock.frame(); });
      act(() => { s.clock.frame(); });
      // The old run's last frame was neither shown nor counted against the new one.
      expect(s.run().isRunning()).toBe(true);
      expect(s.drawnAt(s.a)).toEqual(box(0, 0));
      act(() => { s.clock.frame(); });
      expect(s.frames).toEqual([0, 1, 0]);
      expect(s.drawnAt(s.a)).toEqual(box(10, 0));
      expect(s.clock.pending()).toBe(1);
    });
  }
});

describe('usePoseRun — a later run on another scene', () => {
  function sceneWith() {
    const scene = createScene<object, 'main', RectPose>({ systemLayers: LAYERS });
    const a = scene.add({ kind: 'mark', layer: 'main', pose: box(0, 0), data: {} });
    return { scene, a };
  }

  function switching(end: 'cancel' | 'stop' | 'fresh') {
    const A = sceneWith();
    const B = sceneWith();
    const clock = makeClock();
    const onCommit = vi.fn();
    const commitWith = vi.fn();
    const { result, rerender } = renderHook(({ which }: { which: typeof A }) => usePoseRun<RectPose>({
      scene: which.scene,
      step: marching(which.a, 100),
      onCommit,
      commitWith,
      requestFrame: clock.requestFrame,
      cancelFrame: clock.cancelFrame,
    }), { initialProps: { which: end === 'fresh' ? B : A } });
    if (end !== 'fresh') {
      act(() => { result.current.start(); });
      act(() => { clock.frame(); });
      act(() => { if (end === 'cancel') result.current.cancel(); else result.current.stop(); });
      onCommit.mockClear();
      commitWith.mockClear();
      rerender({ which: B });
    }
    act(() => { result.current.start(); });
    act(() => { result.current.stop(); });
    return { onCommit, commitWith, A, B };
  }

  for (const end of ['cancel', 'stop'] as const) {
    it(`commits as a fresh mount would after a ${end} on the old scene`, () => {
      const fresh = switching('fresh');
      const s = switching(end);
      expect(fresh.commitWith.mock.calls).toEqual([[false]]);
      expect(fresh.onCommit.mock.calls).toEqual([[0]]);
      expect(s.commitWith.mock.calls).toEqual(fresh.commitWith.mock.calls);
      expect(s.onCommit.mock.calls).toEqual(fresh.onCommit.mock.calls);
      expect(s.A.scene.overrides.ids()).toEqual([]);
    });
  }
});
