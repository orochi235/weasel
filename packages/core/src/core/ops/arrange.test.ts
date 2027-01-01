import { describe, expect, it } from 'vitest';
import { createArrangeOp } from './arrange';
import { defaultOpRegistry } from './registry';
import { IDENTITY_POSE_COMPOSITION } from 'core/scene/posing/composeFrame';
import { createScene } from 'core/scene/scene';
import { sceneMutators } from 'core/scene/store/sceneMutators';
import { asNodeId } from 'core/scene/types';

describe('createArrangeOp', () => {
  it('keys arrangements of different node sets apart, whatever their ids hold', () => {
    const keyOf = (ids: string[]) => {
      const op = createArrangeOp({ placed: ids.map((id) => ({ id, from: 0, to: 1 })) });
      return op.coalesceKey;
    };
    expect(keyOf(['a,b'])).not.toBe(keyOf(['a', 'b']));
    expect(keyOf(['b', 'a'])).toBe(keyOf(['a', 'b']));
    expect(keyOf(['a1', 'b2'])).not.toBe(keyOf(['a2', 'b1']));
    expect(keyOf(['a'])).not.toBe(keyOf(['a', 'a']));
  });

  it('keeps its key short however many nodes it writes, since each write it causes is recorded under it', () => {
    const placed = Array.from({ length: 5000 }, (_, i) => ({ id: `node-${i}`, from: 0, to: 1 }));
    const key = createArrangeOp({ placed }).coalesceKey!;
    expect(key.length).toBeLessThan(40);
    expect(createArrangeOp({ placed: placed.map((p, i) => (i === 4999 ? { ...p, id: 'node-5000' } : p)) }).coalesceKey).not.toBe(key);
  });

  it('writes through setLayoutPose, built fresh or rebuilt by its registered factory', () => {
    const fresh = createArrangeOp({}, () => [{ id: 'a', from: 0, to: 1 }]);
    const layout: Array<[string, unknown]> = [];
    const plain: Array<[string, unknown]> = [];
    const adapter = {
      setPose: (id: string, pose: unknown) => { plain.push([id, pose]); },
      setLayoutPose: (id: string, pose: unknown) => { layout.push([id, pose]); },
    };
    fresh.apply(adapter);
    const rebuilt = defaultOpRegistry.rebuild(fresh.name!, JSON.parse(JSON.stringify(fresh.args)))!;
    rebuilt.apply(adapter);
    rebuilt.invert().apply(adapter);
    expect(layout).toEqual([['a', 1], ['a', 1], ['a', 0]]);
    expect(plain).toEqual([]);
  });

  it('names the containers it arranged after writing, rebuilt too, and its undo names none', () => {
    const calls: unknown[] = [];
    const adapter = {
      setPose: (id: string, pose: unknown) => { calls.push([id, pose]); },
      noteArranged: (ids: readonly string[]) => { calls.push(ids); },
    };
    const op = createArrangeOp({ placed: [{ id: 'a', from: 0, to: 1 }], arranged: ['box'] });
    const rebuilt = defaultOpRegistry.rebuild(op.name!, JSON.parse(JSON.stringify(op.args)))!;
    rebuilt.apply(adapter);
    rebuilt.invert().apply(adapter);
    expect(calls).toEqual([['a', 1], ['box'], ['a', 0]]);
  });

  it('falls back to setPose on an adapter with no setLayoutPose', () => {
    const plain: Array<[string, unknown]> = [];
    createArrangeOp({ placed: [{ id: 'a', from: 0, to: 1 }] }).apply({ setPose: (id: string, pose: unknown) => { plain.push([id, pose]); } });
    expect(plain).toEqual([['a', 1]]);
  });

  function poseStore(initial: Record<string, number>) {
    const poses = { ...initial };
    return {
      poses,
      getNode: (id: string) => (id in poses ? { pose: poses[id] } : undefined),
      setPose: (id: string, pose: unknown) => { poses[id] = pose as number; },
    };
  }

  it('undoes to the pose it overwrote, not a baseline a later edit overtook', () => {
    const store = poseStore({ a: 20 });
    const op = createArrangeOp({ placed: [{ id: 'a', from: 10, to: 30 }] });
    expect(op.apply(store)).toBeUndefined();
    expect(store.poses.a).toBe(30);
    op.invert().apply(store);
    expect(store.poses.a).toBe(20);
    const rebuilt = defaultOpRegistry.rebuild(op.name!, JSON.parse(JSON.stringify(op.args)))!;
    rebuilt.invert().apply(store);
    expect(store.poses.a).toBe(20);
  });

  it('puts back what it had placed when a later node refuses its write', () => {
    const scene = createScene<unknown, 'main', number>({
      composition: IDENTITY_POSE_COMPOSITION,
      systemLayers: [{ id: 'main' }],
    });
    for (const [id, pose] of [['a', 10], ['b', 20]] as const) scene.add({ id: asNodeId(id), kind: 'mark', layer: 'main', pose, data: null });
    scene.setLocked(asNodeId('b'), true);
    const op = createArrangeOp({ placed: [{ id: 'a', from: 10, to: 30 }, { id: 'b', from: 20, to: 40 }] });
    expect(() => op.apply(sceneMutators(scene))).toThrow();
    expect(scene.get(asNodeId('a'))!.pose).toBe(10);
  });

  it.each([false, true])('leaves locked nodes already at the destination alone (rebuilt: %s)', (rebuild) => {
    const scene = createScene<unknown, 'main', number>({
      composition: IDENTITY_POSE_COMPOSITION,
      systemLayers: [{ id: 'main' }],
    });
    const a = scene.add({ kind: 'mark', layer: 'main', pose: 10, data: null });
    const b = scene.add({ kind: 'mark', layer: 'main', pose: 20, data: null });
    scene.setLocked(b, true);
    const op = createArrangeOp({ placed: [{ id: a, from: 10, to: 30 }, { id: b, from: 20, to: 20 }] });
    const run = rebuild ? defaultOpRegistry.rebuild(op.name!, JSON.parse(JSON.stringify(op.args)))! : op;
    run.apply(sceneMutators(scene));
    expect(scene.get(a)?.pose).toBe(30);
    expect(scene.get(b)?.pose).toBe(20);
  });

  it('reports a no-op when every node already holds its destination', () => {
    const store = poseStore({ a: 30, b: 5 });
    const op = createArrangeOp({ placed: [{ id: 'a', from: 10, to: 30 }, { id: 'b', from: 1, to: 5 }] });
    expect(op.apply(store)).toBe('noop');
    expect(op.elideNoop).toBe(true);
  });

  it('counts a change when any one placement moves', () => {
    const store = poseStore({ a: 30, b: 1 });
    const op = createArrangeOp({ placed: [{ id: 'a', from: 10, to: 30 }, { id: 'b', from: 1, to: 5 }] });
    expect(op.apply(store)).toBeUndefined();
    op.invert().apply(store);
    expect(store.poses).toEqual({ a: 10, b: 1 });
  });
});
