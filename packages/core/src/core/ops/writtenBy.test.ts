import { createArrangeOp } from './arrange';

import { describe, expect, it } from 'vitest';
import { createScene } from 'core/scene/scene';
import { sceneMutators } from 'core/scene/sceneMutators';
import { asNodeId } from 'core/scene/types';
import { createMoveToIndexOp } from './reorder';
import { createOpRegistry } from './registry';
import { createDeleteOp } from './delete';
import { createInsertOp } from './create';
import { createReparentOp } from './reparent';
import { createSetPoseOp } from './setPose';
import type { Op } from './types';
import { writtenBy } from './writtenBy';

type Pose = { x: number; y: number; width: number; height: number };

function scene(opRegistry?: ReturnType<typeof createOpRegistry>) {
  const leaf = (id: string) => ({
    id: asNodeId(id), kind: 'mark' as const, layer: 'default' as const,
    pose: { x: 0, y: 0, width: 1, height: 1 }, data: {},
  });
  return createScene<unknown, 'default', Pose>({
    systemLayers: [{ id: 'default' }],
    initial: [leaf('a'), leaf('b'), leaf('c')],
    ...(opRegistry ? { opRegistry } : {}),
  });
}

const order = (sc: ReturnType<typeof scene>) => sceneMutators(sc).getChildren(null);

describe('writtenBy', () => {
  it('reads the pose a batch leaves a node, without writing the scene', () => {
    const sc = scene();
    const to = { x: 5, y: 0, width: 1, height: 1 };
    const written = writtenBy(sc as never, [createSetPoseOp({ id: 'a', from: sc.get(asNodeId('a'))!.pose, to })]);
    expect(written?.get('a')?.pose).toEqual(to);
    expect(sc.get(asNodeId('a'))!.pose).toEqual({ x: 0, y: 0, width: 1, height: 1 });
  });

  it('reads the pose a batch writes to a node it also inserts, and leaves out one only inserted', () => {
    const sc = scene();
    const pose = { x: 0, y: 0, width: 1, height: 1 };
    const node = (id: string) => ({ id, kind: 'mark', layer: 'default', pose, data: {}, parent: null });
    const to = { x: 9, y: 0, width: 1, height: 1 };
    const written = writtenBy(sc as never, [
      createInsertOp({ node: node('n') }), createInsertOp({ node: node('m') }),
      createSetPoseOp({ id: 'n', from: pose, to }),
    ]);
    expect(written?.get('n')).toEqual({ pose: to, data: {}, parent: null, posed: true });
    expect(written?.has('m')).toBe(false);
  });

  it('reads the parent a batch moves a node it poses into, whichever op comes first, and leaves out one only moved', () => {
    const sc = scene();
    const from = sc.get(asNodeId('a'))!.pose;
    const to = { x: 5, y: 0, width: 1, height: 1 };
    const into = (id: string) => createReparentOp({ id, fromParentId: null, toParentId: 'c' });
    expect(writtenBy(sc as never, [into('a'), createSetPoseOp({ id: 'a', from, to }), into('b')]))
      .toEqual(new Map([['a', { pose: to, data: {}, parent: 'c', posed: true }]]));
    expect(writtenBy(sc as never, [createSetPoseOp({ id: 'a', from, to }), into('a')])?.get('a')?.parent).toBe('c');
    expect(sc.get(asNodeId('a'))!.parent).toBe(null);
  });

  it('leaves an op its first apply, so its undo records the order the real apply finds', () => {
    const sc = scene();
    const m = sceneMutators(sc);
    const op: Op = createMoveToIndexOp({ ids: ['a'], parentId: null, index: 2 });
    writtenBy(sc as never, [op]);
    createMoveToIndexOp({ ids: ['c'], parentId: null, index: 0 }).apply(m);
    const found = order(sc);
    op.apply(m);
    op.invert().apply(m);
    expect(order(sc)).toEqual(found);
    expect((op.args as { prevPositions?: string[] }).prevPositions).toEqual(found);
  });

  it("rebuilds an op through the scene's own registry, not the kit default", () => {
    const registry = createOpRegistry({ parent: null });
    const applied: string[] = [];
    const hostOp = (tag: string): Op => ({
      name: 'host.nudge', args: { tag },
      apply(adapter) { applied.push(tag); (adapter as { setPose(id: string, p: unknown): void }).setPose('a', { x: 9, y: 0, width: 1, height: 1 }); },
      invert: () => hostOp(`${tag}-inverse`),
    });
    registry.register('host.nudge', (args) => hostOp(`${(args as { tag: string }).tag}-copy`));
    const sc = scene(registry);
    const written = writtenBy(sc as never, [hostOp('real')]);
    expect(applied).toEqual(['real-copy']);
    expect(written?.get('a')?.pose).toEqual({ x: 9, y: 0, width: 1, height: 1 });
  });
});

it('stages recorded layout poses and declines pending arrangements', () => {
  const sc = scene();
  const from = sc.get(asNodeId('a'))!.pose;
  const to = { ...from, x: 7 };
  const placed = [{ id: 'a', from, to }];
  expect(writtenBy(sc as never, [createArrangeOp({ placed })])?.get('a')?.pose).toEqual(to);
  expect(sc.get(asNodeId('a'))!.pose).toEqual(from);
  expect(writtenBy(sc as never, [createArrangeOp({}, () => placed)])).toBeNull();
  expect(writtenBy(sc as never, [createArrangeOp({})])).toEqual(new Map());
});

it('declines an unregistered named op before applying it', () => {
  const sc = scene(createOpRegistry({ parent: null }));
  const op = createMoveToIndexOp({ ids: ['a'], parentId: null, index: 2 });
  expect(writtenBy(sc as never, [op])).toBeNull();
  expect(op.args).toHaveProperty('prevPositions', undefined);
});

it('lets later ops read staged nodes and omits writes to removed descendants', () => {
  const registry = createOpRegistry();
  const sc = scene(registry);
  const from = sc.get(asNodeId('a'))!.pose;
  const to = { ...from, x: 7 };
  type Adapter = ReturnType<typeof sceneMutators<unknown, string, Pose>>;
  const hostOp = (): Op => ({
    name: 'host.copyPose',
    args: {},
    apply(adapter) {
      const a = adapter as Adapter;
      a.setData('b', a.getNode('n')?.pose);
    },
    invert: hostOp,
  });
  registry.register('host.copyPose', hostOp);
  const inserted = { id: 'n', kind: 'mark', layer: 'default', parent: 'a', pose: from, data: {} };
  const result = writtenBy(sc as never, [
    createInsertOp({ node: inserted }),
    createSetPoseOp({ id: 'n', from, to }),
    hostOp(),
    createDeleteOp({ node: sc.get(asNodeId('a'))! }),
  ]);
  expect(result).toEqual(new Map([['b', { pose: from, data: to, parent: null, posed: false }]]));
  expect(sc.get(asNodeId('a'))?.pose).toEqual(from);
});
