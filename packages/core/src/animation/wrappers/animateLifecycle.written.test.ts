/** `animateLifecycle` over a store with no pose target, whose poses it writes each frame. */
import { describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import { linear } from '@weasel-js/geom';
import { useAnimator } from '@weasel-js/animator/react';
import { animateLifecycle, type LifecycleAnimation } from './animateLifecycle';

interface Pose { x: number; y: number; width: number; height: number }
const at = (x: number): Pose => ({ x, y: 0, width: 10, height: 10 });
const FROM = { enterFrom: (p: Pose) => ({ ...p, x: p.x - 100 }) };
const EXIT = { exitTo: (p: Pose) => ({ ...p, x: p.x + 100 }) };

function setup(opts: LifecycleAnimation<Pose>) {
  const cbs: ((t: number) => void)[] = [];
  let now = 0;
  const { result } = renderHook(() => useAnimator({
    requestFrame: (cb) => cbs.push(cb), cancelFrame: () => {}, now: () => now,
  }));
  const frame = (dt: number): void => {
    now += dt;
    for (const cb of cbs.splice(0)) cb(now);
  };
  const poses = new Map<string, Pose>();
  const removed: Pose[] = [];
  const adapter = {
    getPose: (id: string) => poses.get(id)!,
    setPose: (id: string, pose: Pose) => { poses.set(id, pose); },
    insertNode: (n: { id: string; pose: Pose }) => { poses.set(n.id, n.pose); },
    removeNode: (id: string) => { removed.push(poses.get(id)!); poses.delete(id); },
  };
  const wrapped = animateLifecycle(adapter, result.current, { ms: 100, easing: linear, ...opts });
  return { animator: result.current, frame, poses, removed, wrapped, x: () => poses.get('a')?.x };
}

describe('a node removed partway through its entrance', () => {
  it('is removed at the pose it was inserted at, and leaves for the exit of that pose', () => {
    const { frame, removed, wrapped, x } = setup({ ...FROM, ...EXIT });
    wrapped.insertNode({ id: 'a', pose: at(100) });
    frame(0);
    frame(50);
    expect(x()).toBeCloseTo(50);
    wrapped.removeNode('a');
    frame(50);
    expect(x()).toBeCloseTo((50 + 200) / 2);
    frame(50);
    expect(removed).toEqual([at(100)]);
  });

  it('goes at once where there is no exit, and is not written again', () => {
    const { frame, poses, removed, wrapped } = setup(FROM);
    wrapped.insertNode({ id: 'a', pose: at(100) });
    frame(0);
    frame(50);
    wrapped.removeNode('a');
    expect(removed).toEqual([at(100)]);
    frame(50);
    expect(poses.size).toBe(0);
  });
});

it('ends an entrance at a pose written over it, which the node is then removed from', () => {
  const { frame, removed, wrapped, x } = setup({ ...FROM, ...EXIT });
  wrapped.insertNode({ id: 'a', pose: at(100) });
  frame(0);
  frame(50);
  wrapped.setPose('a', at(7));
  frame(50);
  expect(x()).toBe(7);
  wrapped.removeNode('a');
  frame(50);
  frame(50);
  expect(removed).toEqual([at(7)]);
});

it('leaves a node its exit\'s start listener inserts in its place alone', () => {
  const { animator, frame, removed, wrapped, x } = setup(EXIT);
  wrapped.insertNode({ id: 'a', pose: at(0) });
  animator.watch((e) => { if (e.type === 'start') wrapped.insertNode({ id: 'a', pose: at(7) }); });
  wrapped.removeNode('a');
  for (let i = 0; i < 5; i++) {
    expect(x()).toBe(7);
    frame(30);
  }
  expect(removed).toEqual([at(0)]);
});

describe('a removal that keeps a node', () => {
  const store = () => {
    const poses = new Map([['a', at(0)], ['b', at(0)]]);
    const calls: unknown[] = [];
    return {
      poses, calls,
      adapter: {
        getPose: (id: string) => poses.get(id)!,
        setPose: (id: string, pose: Pose) => { poses.set(id, pose); },
        insertNode: (n: { id: string; pose: Pose }) => { poses.set(n.id, n.pose); },
        removeNode: (id: string) => { calls.push(['removeNode', id]); },
        removeNodes: (ids: readonly string[], keep: readonly string[] = []) => { calls.push(['removeNodes', ids, keep]); },
      },
    };
  };

  it('keeps it when the exit ends', () => {
    const { frame, animator } = setup({});
    const { adapter, calls } = store();
    const wrapped = animateLifecycle(adapter, animator, { ms: 100, easing: linear, ...EXIT });
    wrapped.removeNodes(['a'], ['b']);
    frame(0);
    frame(50);
    expect(calls).toEqual([]);
    frame(50);
    expect(calls).toEqual([['removeNodes', ['a'], ['b']]]);
  });

  it('goes at once where there is no exit, at the pose the node was inserted at', () => {
    const { frame, animator } = setup({});
    const { adapter, calls, poses } = store();
    const wrapped = animateLifecycle(adapter, animator, { ms: 100, easing: linear, ...FROM });
    wrapped.insertNode({ id: 'a', pose: at(100) });
    frame(0);
    frame(50);
    wrapped.removeNodes(['a'], ['b']);
    expect(calls).toEqual([['removeNodes', ['a'], ['b']]]);
    expect(poses.get('a')).toEqual(at(100));
  });
});
