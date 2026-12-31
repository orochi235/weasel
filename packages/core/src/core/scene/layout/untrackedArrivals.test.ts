/**
 * `untracked` inside a `batch` settles the arrangement its own writes cause, unrecorded, in an arrival window of its
 * own; the batch's window is left as it was, so the batch's entry holds only the batch's arrangement.
 */
import { describe, expect, it, vi } from 'vitest';
import { SceneArrivalRefused } from './arrivals';
import { createScene } from '../scene';
import { asNodeId, type SceneArrivalHandler } from '../types';
import type { NodeId } from '@weasel-js/routing';

type Pose = { x: number; y: number; width: number; height: number };
const POSE: Pose = { x: 0, y: 0, width: 10, height: 10 };

/** Lines up every child of each container an edit touched, 20 apart. */
const row = (scene: ReturnType<typeof setup>['scene']): SceneArrivalHandler<Pose> => (_landed, touched) => {
  const out = new Map<NodeId, Pose>();
  for (const id of touched) scene.childrenOf(id).forEach((child, i) => out.set(child, { ...POSE, x: 20 * i + 1 }));
  return out;
};

function setup() {
  const scene = createScene<null, 'base', Pose>({ systemLayers: [{ id: 'base' }] });
  const box = scene.add({ kind: 'group', id: asNodeId('box'), layer: 'base', pose: POSE, data: null });
  const box2 = scene.add({ kind: 'group', id: asNodeId('box2'), layer: 'base', pose: POSE, data: null });
  const loose = scene.add({ kind: 'mark', id: asNodeId('loose'), layer: 'base', pose: POSE, data: null });
  scene.history.clear();
  const child = (id: string, parent: NodeId) => scene.add({ kind: 'mark', id: asNodeId(id), layer: 'base', pose: POSE, data: null, parent });
  return { scene, box, box2, loose, child };
}

describe('untracked inside a batch, with an arrival handler', () => {
  it('settles what it alone changed before it returns, and undo leaves that arrangement', () => {
    const { scene, box, loose, child } = setup();
    const handler = vi.fn(row(scene));
    scene.setArrivalHandler(handler);
    scene.batch('Edit', () => {
      scene.setPose(loose, { ...POSE, x: 5 });
      scene.untracked(() => { child('c', box); });
      expect(handler).toHaveBeenCalledTimes(1);
    });
    expect(handler).toHaveBeenCalledTimes(1);
    expect(scene.get(asNodeId('c'))!.pose.x).toBe(1);
    scene.undo();
    expect(scene.get(loose)!.pose.x).toBe(0);
    expect(scene.get(asNodeId('c'))!.pose.x).toBe(1);
  });

  it('leaves a container the batch changed before to the batch, which records its arrangement', () => {
    const { scene, box, child } = setup();
    const handler = vi.fn(row(scene));
    scene.setArrivalHandler(handler);
    scene.batch('Edit', () => {
      child('a', box);
      scene.untracked(() => { child('c', box); });
      expect(handler).not.toHaveBeenCalled();
    });
    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler.mock.calls[0]![0].get(box)).toEqual(['a', 'c']);
    expect(scene.get(asNodeId('c'))!.pose.x).toBe(21);
    scene.undo();
    scene.redo();
    expect(scene.get(asNodeId('c'))!.pose.x).toBe(21);
  });

  it('settles its own change to a container the batch changes after it, and the batch settles again', () => {
    const { scene, box, child } = setup();
    const handler = vi.fn(row(scene));
    scene.setArrivalHandler(handler);
    scene.batch('Edit', () => {
      scene.untracked(() => { child('c', box); });
      child('a', box);
    });
    expect(handler).toHaveBeenCalledTimes(2);
    expect(handler.mock.calls[1]![0].get(box)).toEqual(['a']);
    expect(scene.get(asNodeId('a'))!.pose.x).toBe(21);
  });

  it('throws a refusal of its own arrangement, taking back its writes and leaving the batch as it was', () => {
    const { scene, box, box2, child } = setup();
    const handler = vi.fn<SceneArrivalHandler<Pose>>((landed, touched, left, before) =>
      (landed.get(box2)?.includes(asNodeId('c')) ? null : row(scene)(landed, touched, left, before)));
    scene.setArrivalHandler(handler);
    scene.batch('Edit', () => {
      child('a', box);
      expect(() => scene.untracked(() => { child('c', box2); })).toThrow(SceneArrivalRefused);
    });
    expect(scene.get(asNodeId('c'))).toBeUndefined();
    expect(handler).toHaveBeenCalledTimes(2);
    expect([...handler.mock.calls[1]![1]]).toEqual([box]);
  });

  it('leaves no trace in the batch\'s window when it throws and is caught', () => {
    const { scene, box, box2, child } = setup();
    const handler = vi.fn(row(scene));
    scene.setArrivalHandler(handler);
    scene.batch('Edit', () => {
      child('a', box);
      expect(() => scene.untracked(() => {
        scene.setPose(box2, { ...POSE, width: 80 });
        throw new Error('boom');
      })).toThrow('boom');
    });
    expect(scene.get(box2)!.pose).toEqual(POSE);
    expect(handler).toHaveBeenCalledTimes(1);
    expect([...handler.mock.calls[0]![1]]).toEqual([box]);
  });
});

it('routes notes to their owning edit through two nested runs and a caught rollback', () => {
  const { scene, box, box2, child } = setup();
  const handler = vi.fn(row(scene));
  scene.setArrivalHandler(handler);
  scene.batch('Outer', () => {
    const a = child('a', box);
    scene.untracked(() => {
      child('other', box2);
      scene.untracked(() => {
        expect(() => scene.batch('Canceled departure', () => {
          scene.move(a, null);
          throw new Error('cancel departure');
        })).toThrow('cancel departure');
        scene.move(a, null);
        child('b', box);
        scene.move(a, box);
      });
      expect(handler).not.toHaveBeenCalled();
    });
    expect(handler).toHaveBeenCalledTimes(1);
    expect([...handler.mock.calls[0]![3].keys()]).toEqual([box2]);
  });
  expect(handler.mock.calls[1]![0].get(box)).toEqual([asNodeId('b'), asNodeId('a')]);
});

it('gives each handler starting poses for only its own changed containers', () => {
  const { scene, box, box2 } = setup();
  const handler = vi.fn(row(scene));
  scene.setArrivalHandler(handler);
  scene.batch('Outer', () => {
    scene.setPose(box, { ...POSE, width: 20 });
    scene.untracked(() => {
      scene.setPose(box, { ...POSE, width: 30 });
      scene.setPose(box2, { ...POSE, width: 40 });
    });
  });
  expect(handler).toHaveBeenCalledTimes(2);
  for (const [, changed, , before] of handler.mock.calls) expect([...before.keys()]).toEqual([...changed]);
});
