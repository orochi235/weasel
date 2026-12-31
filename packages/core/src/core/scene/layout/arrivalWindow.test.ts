/**
 * The arrival window's bookkeeping: which handler runs, the order arrivals
 * reach it in, and what it reports once an edit lands.
 */
import { describe, expect, it, vi } from 'vitest';
import { SceneArrivalRefused } from './arrivals';
import { createScene } from '../scene';
import { commitAdapter } from '../testing/commitAdapter';
import { createReparentOp } from 'core/ops/reparent';
import type { Op } from '@weasel-js/history';
import { asNodeId, type SceneArrivalHandler } from '../types';
import type { NodeId } from '@weasel-js/routing';

type Pose = { x: number; y: number; width: number; height: number };
const POSE: Pose = { x: 0, y: 0, width: 10, height: 10 };
const PLACED: Pose = { x: 100, y: 100, width: 10, height: 10 };

const leaf = (id: string, parent: string | null) => ({
  kind: 'mark' as const, id: asNodeId(id), layer: 'base' as const, pose: POSE, data: null, parent: parent === null ? null : asNodeId(parent),
});

const placeAll: SceneArrivalHandler<Pose> = (arrivals) => {
  const out = new Map<NodeId, Pose>();
  for (const ids of arrivals.values()) for (const id of ids) out.set(id, PLACED);
  return out;
};

function setup() {
  const scene = createScene<unknown, 'base', Pose>({ systemLayers: [{ id: 'base' }] });
  scene.add({ kind: 'group', id: asNodeId('box'), layer: 'base', pose: POSE, data: null });
  scene.add(leaf('a', null));
  scene.add(leaf('b', null));
  return scene;
}

describe('arrival window', () => {
  it('a remover takes out only the installation it was returned for', () => {
    const scene = setup();
    const handler = vi.fn(placeAll);
    const removeFirst = scene.setArrivalHandler(handler);
    scene.setArrivalHandler(handler);
    removeFirst();
    scene.move(asNodeId('a'), asNodeId('box'));
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('hands arrivals in the order that survived the edit', () => {
    const scene = setup();
    const handler = vi.fn(placeAll);
    scene.setArrivalHandler(handler);
    const [a, b, box] = [asNodeId('a'), asNodeId('b'), asNodeId('box')];
    scene.batch('Shuffle', () => {
      scene.move(a, box);
      scene.move(b, box);
      scene.move(a, null);
      scene.move(a, box);
    });
    expect(handler.mock.calls[0]![0].get(box)).toEqual([b, a]);
  });

  it('a refusal of an edit with no arrivals names the containers it changed', () => {
    const scene = setup();
    scene.move(asNodeId('a'), asNodeId('box'));
    scene.setArrivalHandler(() => null);
    let thrown: unknown;
    try {
      scene.remove(asNodeId('a'));
    } catch (err) {
      thrown = err;
    }
    expect(thrown).toBeInstanceOf(SceneArrivalRefused);
    const refused = thrown as SceneArrivalRefused;
    expect(refused.containers).toEqual([asNodeId('box')]);
    expect(refused.message).toBe('Scene: "box" refused the edit\'s changes to it');
  });

  it('writes the poses it settles through the scene, not the adapter an op batch brought', () => {
    const scene = setup();
    scene.setArrivalHandler(placeAll);
    const adapter = {
      setParent: (id: string, parent: string | null) => scene.move(asNodeId(id), parent === null ? null : asNodeId(parent)),
      getParent: (id: string) => scene.get(asNodeId(id))?.parent ?? null,
      getChildren: (parent: string | null) => [...(parent === null ? scene.roots : scene.childrenOf(asNodeId(parent)))],
    };
    expect(scene.applyBatch([createReparentOp({ id: 'a', fromParentId: null, toParentId: 'box' })], 'Move', adapter)).toBe(true);
    expect(scene.get(asNodeId('a'))?.pose).toEqual(PLACED);
    scene.undo();
    expect(scene.get(asNodeId('a'))).toMatchObject({ parent: null, pose: POSE });
  });

  it('reports each edit\'s moves when a subscriber nests an edit inside another', () => {
    const scene = setup();
    scene.setArrivalHandler(placeAll);
    const adapter = {
      setParent: (id: string, parent: string | null) => scene.move(asNodeId(id), parent === null ? null : asNodeId(parent)),
      getParent: (id: string) => scene.get(asNodeId(id))?.parent ?? null,
      getChildren: (parent: string | null) => [...(parent === null ? scene.roots : scene.childrenOf(asNodeId(parent)))],
    };
    const reflowed: string[][] = [];
    scene.onReflow((moves) => reflowed.push(moves.map((m) => m.id)));
    let nested = false;
    scene.subscribe(() => {
      if (nested) return;
      nested = true;
      scene.applyBatch([createReparentOp({ id: 'b', fromParentId: null, toParentId: 'box' })], 'Move b', adapter);
    });
    scene.applyBatch([createReparentOp({ id: 'a', fromParentId: null, toParentId: 'box' })], 'Move a', adapter);
    // Each edit's own report, and each before the subscribers that nest the next edit hear of it.
    expect(reflowed).toEqual([['a'], ['b']]);
  });

  it('forgets a container a caught inner op batch touched before it threw', () => {
    const scene = setup();
    const handler = vi.fn(placeAll);
    scene.setArrivalHandler(handler);
    const adapter = {
      setParent: (id: string, parent: string | null) => scene.move(asNodeId(id), parent === null ? null : asNodeId(parent)),
      getParent: (id: string) => scene.get(asNodeId(id))?.parent ?? null,
      getChildren: (parent: string | null) => [...(parent === null ? scene.roots : scene.childrenOf(asNodeId(parent)))],
    };
    const boom: Op = { name: 'boom', args: {}, apply: () => { throw new Error('boom'); }, invert: () => boom };
    scene.batch('Outer', () => {
      expect(() => scene.applyBatch([createReparentOp({ id: 'a', fromParentId: null, toParentId: 'box' }), boom], 'Inner', adapter)).toThrow('boom');
    });
    expect(scene.get(asNodeId('a'))?.parent).toBeNull();
    expect(handler).not.toHaveBeenCalled();
  });

  it('hears an arrival a caught untracked edit took out and its rollback put back, in its original order', () => {
    const scene = setup();
    const handler = vi.fn(placeAll);
    scene.setArrivalHandler(handler);
    scene.batch('Outer', () => {
      scene.move(asNodeId('a'), asNodeId('box'));
      scene.move(asNodeId('b'), asNodeId('box'));
      expect(() => scene.untracked(() => {
        scene.move(asNodeId('a'), null);
        throw new Error('boom');
      })).toThrow('boom');
    });
    expect(scene.get(asNodeId('a'))?.parent).toBe('box');
    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler.mock.calls[0]![0].get(asNodeId('box'))).toEqual(['a', 'b']);
    expect(scene.get(asNodeId('a'))?.pose).toEqual(PLACED);
  });

  it('gives a container added after a caught inner batch discarded one of the same id its own starting pose', () => {
    const scene = setup();
    const handler = vi.fn(placeAll);
    scene.setArrivalHandler(handler);
    const X = asNodeId('x');
    const wide: Pose = { x: 0, y: 0, width: 80, height: 10 };
    const addX = (pose: Pose): void => {
      scene.add({ kind: 'group', id: X, layer: 'base', pose, data: null });
      scene.add(leaf('c', 'x'));
    };
    const fill: Op = { name: 'fill', args: {}, apply: () => addX(POSE), invert: () => fill };
    const boom: Op = { name: 'boom', args: {}, apply: () => { throw new Error('boom'); }, invert: () => boom };
    scene.batch('Outer', () => {
      expect(() => scene.applyBatch([fill, boom], 'Inner', {})).toThrow('boom');
      expect(scene.get(X)).toBeUndefined();
      addX(wide);
    });
    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler.mock.calls[0]![3].get(X)).toEqual(wide);
  });
});

describe('a layout that would move a locked child', () => {
  const setupLocked = () => {
    const scene = setup();
    scene.move(asNodeId('a'), asNodeId('box'));
    scene.setLocked(asNodeId('a'), true);
    scene.setArrivalHandler((_joined, touched) => new Map([...touched].flatMap((id) => scene.childrenOf(id).map((c) => [c, PLACED] as const))));
    const join = () => createReparentOp({ id: 'b', fromParentId: null, toParentId: 'box' });
    return { scene, join };
  };

  it('refuses an op batch whole without throwing', () => {
    const { scene, join } = setupLocked();
    expect(scene.applyBatch([join()], 'Move', commitAdapter(scene))).toBe(false);
    expect(scene.get(asNodeId('b'))?.parent).toBeNull();
    expect(scene.get(asNodeId('a'))?.pose).toEqual(POSE);
  });

  it('throws a refusal naming the node out of a bare edit', () => {
    const { scene } = setupLocked();
    let thrown: unknown;
    try {
      scene.move(asNodeId('b'), asNodeId('box'));
    } catch (err) {
      thrown = err;
    }
    expect(thrown).toBeInstanceOf(SceneArrivalRefused);
    expect((thrown as SceneArrivalRefused).message).toContain('"a"');
    expect(scene.get(asNodeId('b'))?.parent).toBeNull();
  });

  it('moves it inside scene.unlocked', () => {
    const { scene, join } = setupLocked();
    expect(scene.unlocked(() => scene.applyBatch([join()], 'Move', commitAdapter(scene)))).toBe(true);
    expect(scene.get(asNodeId('a'))?.pose).toEqual(PLACED);
  });
});

it.each([false, true])('reports only placements that move a node (%s)', (moveB) => {
  const scene = setup();
  const a = asNodeId('a');
  const b = asNodeId('b');
  const box = asNodeId('box');
  const reflow = vi.fn();
  scene.onReflow(reflow);
  scene.setArrivalHandler(() => new Map([[a, { ...POSE }], [b, moveB ? PLACED : { ...POSE }]]));
  scene.batch('Join', () => {
    scene.move(a, box);
    scene.move(b, box);
  });
  if (moveB) {
    expect(reflow).toHaveBeenCalledTimes(1);
    expect(reflow.mock.calls[0]![0]).toEqual([expect.objectContaining({ id: b })]);
  } else {
    expect(reflow).not.toHaveBeenCalled();
  }
});

it.each(['node', 'layer'])('keeps %s removal reflow unlocked through nested batches', (kind) => {
  for (const depth of [0, 1, 2]) {
    const scene = createScene<null, 'base' | 'upper', Pose>({ systemLayers: [{ id: 'base' }] });
    scene.addLayer({ id: 'upper', name: 'Upper' });
    const box = scene.add({ kind: 'group', layer: 'base', pose: POSE, data: null });
    const stays = scene.add({ kind: 'mark', layer: 'base', pose: POSE, data: null, parent: box, locked: true });
    const leaves = scene.add({ kind: 'mark', layer: 'upper', pose: POSE, data: null, parent: box });
    scene.history.clear();
    scene.setArrivalHandler((_arrivals, changed) => changed.has(box) ? new Map([[stays, PLACED]]) : new Map());
    const remove = () => kind === 'layer' ? scene.removeLayer('upper') : scene.unlocked(() => scene.remove(leaves));
    const batch = (remaining: number): void => {
      if (remaining === 0) remove();
      else scene.batch('Remove', () => batch(remaining - 1));
    };
    batch(depth);
    expect(scene.get(leaves)).toBeUndefined();
    expect(scene.get(stays)?.pose).toEqual(PLACED);
    expect(scene.undo()).toBe(true);
    expect(scene.get(leaves)).toBeDefined();
    expect(scene.get(stays)?.pose).toEqual(POSE);
    expect(scene.redo()).toBe(true);
    expect(scene.get(leaves)).toBeUndefined();
    expect(scene.get(stays)?.pose).toEqual(PLACED);
  }
});
