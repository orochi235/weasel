/**
 * `onReflow` hears an edit's arrangement once the edit has landed: its entry is in history and its mode has closed,
 * and the scene's subscribers have not yet heard of it.
 */
import { describe, expect, it, vi } from 'vitest';
import { createSetPoseOp } from '../../ops/setPose';
import type { PoseWrite } from './poseWrites';
import { createScene } from '../scene';
import { asNodeId, type RectPose } from '../types';
import type { NodeId } from '@weasel-js/routing';
import type { LayoutStrategy } from '../../../layout/types';

/** Children stacked top to bottom in child order, each 10 tall. */
const stack: LayoutStrategy<RectPose> = {
  snap: { pickTarget: () => null },
  childPoses: (container, children) => new Map(children.map((c, i) => [c.id, {
    x: container.bounds.x, y: container.bounds.y + i * 10, width: container.bounds.width, height: 10,
  }])),
  getDropTargets: () => [],
  reflowPoses: () => new Map(),
  commitDrop: () => [],
};

const C = asNodeId('C');
const LOOSE: RectPose = { x: 0, y: 0, width: 5, height: 5 };

function setup() {
  const scene = createScene<null, 'l', RectPose>({
    systemLayers: [{ id: 'l' }],
    initial: [
      { id: C, kind: 'group', layer: 'l', pose: { x: 100, y: 100, width: 50, height: 200 }, data: null, layout: stack },
      { id: asNodeId('loose'), kind: 'mark', layer: 'l', pose: LOOSE, data: null },
    ],
  });
  scene.history.clear();
  const add = (id: string): NodeId => scene.add({ id: asNodeId(id), kind: 'mark', layer: 'l', pose: LOOSE, data: null, parent: C });
  return { scene, add };
}

it.each(['batch', 'untracked', 'ops'] as const)('reports listener writes separately after %s', (via) => {
  const { scene, add } = setup();
  const loose = asNodeId('loose');
  const child = add('child');
  const from = scene.get(C)!.pose;
  const to = { ...from, width: from.width + 10 };
  const reports: PoseWrite<RectPose>[][] = [];
  scene.onPoseWrite((writes) => reports.push([...writes]));
  const off = scene.onReflow(() => {
    off();
    scene.setPose(loose, { ...LOOSE, x: 50 });
  });
  const change = () => scene.setPose(C, to);
  if (via === 'batch') scene.batch('Arrange', change);
  else if (via === 'untracked') scene.untracked(change);
  else scene.applyBatch([createSetPoseOp({ id: C, from, to })], 'Arrange', scene);
  expect(reports).toHaveLength(2);
  expect(reports[0]).toEqual(expect.arrayContaining([expect.objectContaining({ id: child, origin: 'layout' })]));
  expect(reports[1]).toMatchObject([{ id: loose, origin: 'call', label: 'setPose' }]);
});

describe('onReflow after a batch', () => {
  it('hears the batch once its entry is in history, before the scene subscribers', () => {
    const { scene, add } = setup();
    const order: string[] = [];
    scene.onReflow(() => order.push(`reflow at depth ${scene.history.undoDepth()}`));
    scene.subscribe(() => order.push('subscriber'));
    scene.batch('Two', () => { add('a'); add('b'); });
    expect(order).toEqual(['reflow at depth 1', 'subscriber']);
  });

  it('lets a listener insert into a laid-out container as an edit of its own, arranged', () => {
    const { scene, add } = setup();
    let armed = true;
    scene.onReflow(() => {
      if (!armed) return;
      armed = false;
      add('late');
    });
    scene.batch('One', () => { add('a'); });
    expect(scene.history.undoDepth()).toBe(2);
    expect(scene.get(asNodeId('late'))!.pose.y).toBe(10);
    scene.undo();
    expect(scene.get(asNodeId('late'))).toBeUndefined();
    expect(scene.get(asNodeId('a'))).toBeDefined();
  });

  it('keeps the entry when a listener throws', () => {
    const { scene, add } = setup();
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    scene.onReflow(() => { throw new Error('listener'); });
    expect(() => scene.batch('One', () => { add('a'); })).not.toThrow();
    expect(scene.history.undoDepth()).toBe(1);
    expect(scene.get(asNodeId('a'))).toBeDefined();
    error.mockRestore();
  });

  it('discards reflow from an untracked run in a rolled-back inner batch', () => {
    const { scene, add } = setup();
    const heard = vi.fn();
    scene.onReflow(heard);
    scene.batch('Outer', () => {
      expect(() => scene.batch('Inner', () => {
        scene.untracked(() => { add('rolled back'); });
        throw new Error('rollback');
      })).toThrow('rollback');
    });
    expect(heard).not.toHaveBeenCalled();
  });

  it('hears an untracked run inside a batch once the batch lands, and not at all when it throws', () => {
    const { scene, add } = setup();
    const heard: number[] = [];
    scene.onReflow(() => heard.push(scene.history.undoDepth()));
    scene.batch('Edit', () => {
      scene.setPose(asNodeId('loose'), { ...LOOSE, x: 3 });
      scene.untracked(() => { add('u'); });
      expect(heard).toEqual([]);
    });
    expect(heard).toEqual([1]);
    expect(() => scene.batch('Edit', () => {
      scene.untracked(() => { add('v'); });
      throw new Error('boom');
    })).toThrow('boom');
    expect(heard).toEqual([1]);
  });
});

describe('onReflow after untracked', () => {
  it('hears it once its mode has closed', () => {
    const { scene, add } = setup();
    let insideUntracked: boolean | null = null;
    let armed = true;
    scene.onReflow(() => {
      if (!armed) return;
      armed = false;
      // An edit a listener makes records, which it would not while the untracked run were still open.
      add('late');
      insideUntracked = scene.history.undoDepth() === 0;
    });
    scene.untracked(() => { add('a'); });
    expect(insideUntracked).toBe(false);
  });
});
