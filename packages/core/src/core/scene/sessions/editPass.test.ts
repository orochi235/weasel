/**
 * A scene edit pass hears each live edit — an op batch, a scene batch, a bare
 * call — once, and its ops land in that edit's undo entry. It never re-runs on
 * its own writes, and undo, redo, and history replay never run it.
 */
import { describe, expect, it, vi } from 'vitest';
import { createSetDataOp } from 'core/ops/setData';
import { createSetPoseOp } from 'core/ops/setPose';
import type { Op } from '@weasel-js/history';
import { createScene } from '../scene';
import { asNodeId } from '../types';
import type { NodeId } from '@weasel-js/routing';
import type { SceneEditPass, SceneEditSummary } from './editPass';

type Pose = { x: number; y: number; width: number; height: number };
const POSE: Pose = { x: 0, y: 0, width: 10, height: 10 };
const A = asNodeId('a');
const B = asNodeId('b');

function setup() {
  const scene = createScene<{ count: number }, 'base', Pose>({ systemLayers: [{ id: 'base' }] });
  scene.add({ kind: 'mark', id: A, layer: 'base', pose: POSE, data: { count: 0 } });
  scene.add({ kind: 'mark', id: B, layer: 'base', pose: POSE, data: { count: 0 } });
  scene.history.clear();
  const adapter = {
    setPose: (id: string, pose: Pose) => scene.setPose(asNodeId(id), pose),
    setData: (id: string, data: { count: number }) => scene.update(asNodeId(id), { data }),
  };
  return { scene, adapter };
}

/** A pass that counts, on B, every edit that moved A. */
function countMovesOfA(scene: ReturnType<typeof setup>['scene']) {
  const heard: SceneEditSummary[] = [];
  const pass: SceneEditPass = (summary) => {
    heard.push(summary);
    if (!summary.posed.has(A)) return null;
    const b = scene.get(B)!;
    return [createSetDataOp({ id: B, from: b.data, to: { count: b.data.count + 1 } })];
  };
  return { heard, pass: vi.fn(pass) };
}

const moved = (x: number): Pose => ({ ...POSE, x });

describe('scene edit passes', () => {
  it('adds an op batch’s pass ops to the batch’s own entry', () => {
    const { scene, adapter } = setup();
    const { pass, heard } = countMovesOfA(scene);
    scene.addEditPass(pass);
    scene.applyBatch([createSetPoseOp({ id: A, from: POSE, to: moved(5) })], 'Move', adapter);
    expect(scene.get(B)!.data.count).toBe(1);
    expect(heard).toHaveLength(1);
    expect([...heard[0]!.posed]).toEqual([A]);
    expect(scene.historyEntries()).toHaveLength(1);
    scene.undo();
    expect(scene.get(A)!.pose).toEqual(POSE);
    expect(scene.get(B)!.data.count).toBe(0);
  });

  it('runs once per scene batch, after the batch’s own mutations', () => {
    const { scene } = setup();
    const { pass, heard } = countMovesOfA(scene);
    scene.addEditPass(pass);
    scene.batch('Two moves', () => {
      scene.setPose(A, moved(5));
      scene.setPose(A, moved(9));
      expect(pass).not.toHaveBeenCalled();
    });
    expect(heard).toHaveLength(1);
    expect(scene.get(B)!.data.count).toBe(1);
    expect(scene.historyEntries()).toHaveLength(1);
  });

  it('hears a bare call as an edit of its own', () => {
    const { scene } = setup();
    const { pass } = countMovesOfA(scene);
    scene.addEditPass(pass);
    scene.setPose(A, moved(5));
    expect(scene.get(B)!.data.count).toBe(1);
    expect(scene.historyEntries()).toHaveLength(1);
    scene.undo();
    expect(scene.get(B)!.data.count).toBe(0);
  });

  it('does not re-trigger on its own writes, nor on another pass’s, though a later pass hears them', () => {
    const { scene } = setup();
    const first = vi.fn<SceneEditPass>(() => [createSetPoseOp({ id: A, from: scene.get(A)!.pose, to: moved(50) })]);
    const second = vi.fn<SceneEditPass>(() => null);
    scene.addEditPass(first);
    scene.addEditPass(second);
    scene.update(B, { data: { count: 7 } });
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
    expect([...second.mock.calls[0]![0].posed]).toEqual([A]);
    expect([...first.mock.calls[0]![0].posed]).toEqual([]);
    expect([...second.mock.calls[0]![0].dataChanged]).toEqual([B]);
    expect(scene.get(A)!.pose).toEqual(moved(50));
  });

  it('is not run by undo, redo, or a jump through history', () => {
    const { scene } = setup();
    const { pass } = countMovesOfA(scene);
    scene.addEditPass(pass);
    scene.setPose(A, moved(5));
    scene.setPose(A, moved(9));
    expect(pass).toHaveBeenCalledTimes(2);
    scene.undo();
    scene.redo();
    scene.jumpToHistoryIndex(0);
    scene.jumpToHistoryIndex(2);
    expect(pass).toHaveBeenCalledTimes(2);
    expect(scene.get(B)!.data.count).toBe(2);
  });

  it('is not run by a history replayed from its serialized form', () => {
    const { scene } = setup();
    const { pass } = countMovesOfA(scene);
    scene.addEditPass(pass);
    scene.setPose(A, moved(5));
    scene.undo();
    const saved = scene.serializeHistory();
    scene.restoreHistory(saved);
    scene.redo();
    expect(pass).toHaveBeenCalledTimes(1);
    expect(scene.get(B)!.data.count).toBe(1);
  });

  it('summarizes adds, removes, and re-parents', () => {
    const { scene } = setup();
    const summaries: SceneEditSummary[] = [];
    scene.addEditPass((s) => { summaries.push(s); return null; });
    const box = asNodeId('box');
    scene.batch('Build', () => {
      scene.add({ kind: 'group', id: box, layer: 'base', pose: POSE, data: { count: 0 } });
      scene.move(A, box);
      scene.remove(B);
    });
    const [s] = summaries;
    const ids = (set: ReadonlySet<NodeId>) => [...set];
    expect(ids(s!.added)).toEqual([box]);
    expect(ids(s!.reparented)).toEqual([A]);
    expect(ids(s!.removed)).toEqual([B]);
  });

  it('summarizes reorders among siblings and changes to a node\'s other fields', () => {
    const { scene } = setup();
    const summaries: SceneEditSummary[] = [];
    scene.addEditPass((s) => { summaries.push(s); return null; });
    scene.batch('Restack', () => {
      scene.reorder(B, 0);
      scene.setHidden(A, true);
    });
    const [s] = summaries;
    expect([...s!.reordered]).toEqual([B]);
    expect([...s!.reparented]).toEqual([]);
    expect([...s!.fieldsChanged]).toEqual([A]);
  });

  it('leaves a node the edit removed out of every list but removed', () => {
    const { scene } = setup();
    const summaries: SceneEditSummary[] = [];
    scene.addEditPass((s) => { summaries.push(s); return null; });
    const temp = asNodeId('temp');
    scene.batch('Churn', () => {
      scene.add({ kind: 'mark', id: temp, layer: 'base', pose: POSE, data: { count: 0 } });
      scene.setPose(temp, moved(5));
      scene.remove(temp);
      scene.setPose(A, moved(5));
      scene.remove(A);
    });
    const [s] = summaries;
    const ids = (set: ReadonlySet<NodeId>) => [...set];
    expect(ids(s!.added)).toEqual([]);
    expect(ids(s!.posed)).toEqual([]);
    expect(ids(s!.removed)).toEqual([A]);
  });

  it('stops hearing edits once removed, and leaves untracked edits alone', () => {
    const { scene } = setup();
    const { pass } = countMovesOfA(scene);
    const remove = scene.addEditPass(pass);
    scene.untracked(() => scene.setPose(A, moved(3)));
    expect(pass).not.toHaveBeenCalled();
    remove();
    scene.setPose(A, moved(5));
    expect(pass).not.toHaveBeenCalled();
  });
});

describe('a pass whose ops change nothing', () => {
  it('leaves the edit free to coalesce with the next', () => {
    vi.useFakeTimers();
    try {
      const scene = createScene<{ count: number }, 'base', Pose>({ systemLayers: [{ id: 'base' }], coalesceWindowMs: 500 });
      scene.add({ kind: 'mark', id: A, layer: 'base', pose: POSE, data: { count: 0 } });
      scene.history.clear();
      const adapter = { setPose: (id: string, pose: Pose) => scene.setPose(asNodeId(id), pose) };
      const idle = { apply: () => 'noop' as const, invert: () => idle };
      scene.addEditPass(() => [idle]);
      scene.applyBatch([createSetPoseOp({ id: A, from: POSE, to: moved(1) })], 'Move', adapter);
      vi.advanceTimersByTime(100);
      scene.applyBatch([createSetPoseOp({ id: A, from: moved(1), to: moved(2) })], 'Move', adapter);
      expect(scene.get(A)!.pose).toEqual(moved(2));
      expect(scene.historyEntries()).toHaveLength(1);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('a pass after a caught inner op batch', () => {
  it('hears none of the writes the inner batch rolled back', () => {
    const { scene, adapter } = setup();
    const heard: SceneEditSummary[] = [];
    scene.addEditPass((summary) => (heard.push(summary), null));
    const boom = { name: 'boom', args: {}, apply: () => { throw new Error('boom'); }, invert: () => boom };
    scene.batch('Outer', () => {
      scene.update(B, { data: { count: 1 } });
      expect(() => scene.applyBatch([createSetPoseOp({ id: A, from: POSE, to: moved(5) }), boom], 'Inner', adapter)).toThrow('boom');
    });
    expect(scene.get(A)!.pose).toEqual(POSE);
    expect([...heard[0]!.posed]).toEqual([]);
    expect([...heard[0]!.dataChanged]).toEqual([B]);
  });

  it('hands a later pass the writes an earlier one made after catching it', () => {
    const { scene, adapter } = setup();
    const boom = { name: 'boom', args: {}, apply: () => { throw new Error('boom'); }, invert: () => boom };
    scene.addEditPass(() => {
      expect(() => scene.applyBatch([createSetPoseOp({ id: A, from: POSE, to: moved(5) }), boom], 'Inner', adapter)).toThrow('boom');
      return [createSetDataOp({ id: B, from: { count: 0 }, to: { count: 1 } })];
    });
    const heard: SceneEditSummary[] = [];
    scene.addEditPass((summary) => (heard.push(summary), null));
    scene.batch('Outer', () => scene.update(A, { data: { count: 1 } }));
    expect(scene.get(A)!.pose).toEqual(POSE);
    expect([...heard[0]!.posed]).toEqual([]);
    expect([...heard[0]!.dataChanged].sort()).toEqual([A, B]);
  });
});

describe('a pass op that writes outside the scene', () => {
  /** A pass that bumps an app-owned counter on every edit that poses A. */
  function counting(scene: ReturnType<typeof setup>['scene']) {
    const store = { count: 0 };
    const bump = (by: number): Op => ({ name: 'bump', args: { by }, apply: () => { store.count += by; }, invert: () => bump(-by) });
    scene.addEditPass((summary) => (summary.posed.has(A) ? [bump(1)] : null));
    return store;
  }

  it('is taken back by undo of the scene batch it joined', () => {
    const { scene } = setup();
    const store = counting(scene);
    scene.batch('Move', () => scene.setPose(A, moved(5)));
    expect(store.count).toBe(1);
    scene.undo();
    expect(store.count).toBe(0);
  });

  it('is taken back by undo of the op batch it joined', () => {
    const { scene, adapter } = setup();
    const store = counting(scene);
    scene.applyBatch([createSetPoseOp({ id: A, from: POSE, to: moved(5) })], 'Move', adapter);
    expect(store.count).toBe(1);
    scene.undo();
    expect(store.count).toBe(0);
  });

  it('takes back external effects when an op from the same pass throws', () => {
    const { scene, adapter } = setup();
    let count = 0;
    const bump = (by: number): Op => ({
      name: 'bump', args: { by }, apply: () => { count += by; }, invert: () => bump(-by),
    });
    const boom: Op = { name: 'boom', args: {}, apply: () => { throw new Error('boom'); }, invert: () => boom };
    scene.addEditPass(() => [bump(1), boom]);

    expect(() => scene.applyBatch([createSetPoseOp({ id: A, from: POSE, to: moved(5) })], 'Move', adapter)).toThrow('boom');
    expect(count).toBe(0);
    expect(scene.get(A)?.pose).toEqual(POSE);
  });

  it('is taken back when a later pass refuses the edit', () => {
    const { scene, adapter } = setup();
    const store = counting(scene);
    scene.addEditPass(() => { throw new Error('refused'); }, { order: 1 });
    expect(() => scene.batch('Move', () => scene.setPose(A, moved(5)))).toThrow('refused');
    expect(store.count).toBe(0);
    expect(() => scene.applyBatch([createSetPoseOp({ id: A, from: POSE, to: moved(5) })], 'Move', adapter)).toThrow('refused');
    expect(store.count).toBe(0);
  });
});

it('restores a prior resize anchor and drops one first set in a failed batch', () => {
  const { scene } = setup();
  const heard: SceneEditSummary[] = [];
  scene.addEditPass((summary) => (heard.push(summary), null));
  const right = { x: 'max', y: 'free' } as const;
  const left = { x: 'min', y: 'free' } as const;
  scene.batch('Outer resize', () => {
    scene.setPose(A, { ...POSE, width: 20 }, { anchor: right });
    expect(() => scene.batch('Inner resize', () => {
      scene.setPose(A, { ...POSE, width: 30 }, { anchor: left });
      scene.setPose(B, { ...POSE, width: 40 }, { anchor: left });
      throw new Error('cancel resize');
    })).toThrow('cancel resize');
  });
  expect(heard[0]!.poseAnchors).toEqual(new Map([[A, right]]));
});
