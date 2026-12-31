import { describe, expect, it } from 'vitest';
import type { SnapCollect } from '@weasel-js/core';
import type { FramedRect as Bounds } from '@weasel-js/geom';
import { cachedPerScene, targetBoxes } from './targets';
import { sceneOf } from './testing/session';

describe('cachedPerScene', () => {
  const { scene } = sceneOf([{ x: 0, y: 0, width: 10, height: 10 }]);
  const query = (pad: number): SnapCollect => ({
    exclude: [], scene, drawnBox: (): Bounds => ({ x: -pad, y: -pad, width: 10 + 2 * pad, height: 10 + 2 * pad }),
  } as unknown as SnapCollect);

  it('keeps its value while one session asks, with the scene unchanged', () => {
    const derive = (boxes: readonly Bounds[]) => boxes.map((b) => b.x);
    const cached = cachedPerScene(derive);
    const q = query(1);
    const first = cached(q);
    expect(cached(q)).toBe(first);
  });

  it('measures again for a session whose boxes are measured otherwise, as after a zoom', () => {
    const cached = cachedPerScene((boxes) => boxes.map((b) => b.x));
    expect(cached(query(5))).toEqual([-5]);
    expect(cached(query(50))).toEqual([-50]);
  });

  it('asks a filter again each query, and measures again when what passes changes', () => {
    const two = sceneOf([{ x: 0, y: 0, width: 10, height: 10 }, { x: 20, y: 0, width: 10, height: 10 }]);
    let only: string | null = null;
    let derived = 0;
    const cached = cachedPerScene((boxes) => { derived++; return boxes.map((b) => b.x); }, (node) => only === null || node.id === only);
    const q = { exclude: [], scene: two.scene, drawnBox: (id: string) => two.scene.get(id as never)!.pose as Bounds } as unknown as SnapCollect;
    expect(cached(q)).toEqual([0, 20]);
    expect(cached(q)).toEqual([0, 20]);
    expect(derived).toBe(1);
    // The caller's setting changes mid-drag, with the scene and the view unchanged.
    only = two.ids[1]!;
    expect(cached(q)).toEqual([20]);
    expect(cached(q)).toEqual([20]);
    expect(derived).toBe(2);
  });

  it('updates cached guide targets when presentation hides or shows nodes', () => {
    const { scene, ids } = sceneOf([{ x: 0, y: 0, width: 10, height: 10 }]);
    const b = scene.add({ kind: 'mark', layer: 'default', pose: { x: 20, y: 0, width: 10, height: 10 }, data: {}, hidden: true });
    const cached = cachedPerScene((boxes) => boxes.map((box) => box.x));
    const q = { exclude: [], scene, drawnBox: (id: string) => scene.get(id as never)!.pose as Bounds } as unknown as SnapCollect;
    expect(cached(q)).toEqual([0]);
    scene.overrides.set(ids[0] as never, { hidden: true });
    scene.overrides.set(b, { hidden: false });
    expect(cached(q)).toEqual([20]);
  });

  it('measures again each frame when what the view draws keeps no generation', () => {
    let drawn = true;
    const cached = cachedPerScene((boxes) => boxes.length);
    const q = {
      ...query(0), drawnAs: () => (drawn ? 'full' : null), drawnGeneration: Number.NaN,
    } as unknown as SnapCollect;
    expect(cached(q)).toBe(1);
    drawn = false;
    expect(cached(q)).toBe(0);
  });
});

describe('targetBoxes', () => {
  // Two groups of two: A holds a1, a2; B holds b1, b2. Each box's x names it.
  const nested = () => {
    const { scene, ids } = sceneOf([
      { x: 1, y: 0, width: 1, height: 1 }, { x: 2, y: 0, width: 1, height: 1 },
      { x: 3, y: 0, width: 1, height: 1 }, { x: 4, y: 0, width: 1, height: 1 },
    ]);
    const group = () => scene.add({ kind: 'group', layer: 'default', pose: { x: 0, y: 0, width: 0, height: 0 }, data: {} } as never) as string;
    const a = group();
    const b = group();
    scene.move(ids[0] as never, a as never);
    scene.move(ids[1] as never, a as never);
    scene.move(ids[2] as never, b as never);
    scene.move(ids[3] as never, b as never);
    const [a1, a2, b1, b2] = ids as [string, string, string, string];
    return { scene, a, b, a1, a2, b1, b2 };
  };
  const xs = (q: Partial<SnapCollect>, scene: SnapCollect['scene']) =>
    targetBoxes({ exclude: [], drawnBox: (id: string) => scene!.get(id as never)!.pose as Bounds, ...q } as SnapCollect, scene as never)
      .map((b) => b.x).sort();

  it('keeps the subject\'s sibling scope when the exclude list also names a node in another group', () => {
    const { scene, a1, b1 } = nested();
    expect(xs({ ids: [a1], exclude: [a1, b1] }, scene as never)).toEqual([2]);
  });

  it('lines an insert up with the children of the container it lands in', () => {
    const { scene, a } = nested();
    expect(xs({ parent: a }, scene as never)).toEqual([1, 2]);
  });

  it('lets a nested clone line up with its source, which it does not exclude', () => {
    const { scene, b1 } = nested();
    expect(xs({ ids: [b1], exclude: [] }, scene as never)).toEqual([3, 4]);
  });

  it('stops offering a node added to the moving group mid-drag', () => {
    const { scene, a } = nested();
    const loose = scene.add({ kind: 'mark', layer: 'default', pose: { x: 5, y: 0, width: 1, height: 1 }, data: {} } as never) as string;
    const cached = cachedPerScene((boxes) => boxes.map((box) => box.x).sort());
    const q = { ids: [a], exclude: [a], scene, drawnBox: (id: string) => scene.get(id as never)!.pose as Bounds } as unknown as SnapCollect;
    // A's siblings: group B, whose pose is at 0, and the loose mark.
    expect(cached(q)).toEqual([0, 5]);
    scene.move(loose as never, a as never);
    expect(cached(q)).toEqual([0]);
  });
});
