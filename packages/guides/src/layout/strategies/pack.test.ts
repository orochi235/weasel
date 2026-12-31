import { describe, expect, it } from 'vitest';
import {
  AUTO_POSE_DESCRIPTOR, createScene, RIGID_POSE_COMPOSITION, scrollRange, type LayoutChild, type RectPose,
} from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { pack } from './pack';
import { dropOf } from './testing/drops';

type P = RectPose;

const container = { id: 'C', bounds: { x: 10, y: 20, width: 100, height: 60 } };
const rect = (id: string, x: number, y: number, width: number, height: number): LayoutChild<P> => ({
  id,
  pose: { x, y, width, height },
});
const xy = (poses: Map<string, P>, ids: string[]) => ids.map((id) => [poses.get(id)!.x, poses.get(id)!.y]);

describe('pack', () => {
  const layout = pack<P>({ gap: 5 });

  it('shelves children in reading order, wrapping at the container width and keeping sizes', () => {
    const children = [rect('a', 0, 0, 40, 20), rect('b', 50, 0, 40, 30), rect('c', 0, 50, 40, 10)];
    const got = layout.childPoses(container, children);
    // a and b fill 85 of 100; c wraps under the taller of them.
    expect(xy(got, ['a', 'b', 'c'])).toEqual([[10, 20], [55, 20], [10, 55]]);
    expect(got.get('b')).toMatchObject({ width: 40, height: 30 });
  });

  it('is a fixed point of its own arrangement', () => {
    const children = [rect('a', 0, 0, 40, 20), rect('b', 50, 0, 40, 30), rect('c', 0, 50, 40, 10)];
    const once = layout.childPoses(container, children);
    const again = layout.childPoses(container, children.map((c) => ({ id: c.id, pose: once.get(c.id)! })));
    expect(again).toEqual(once);
  });

  it('offers a drop at every index and shifts the rest to make room', () => {
    const children = [rect('a', 10, 20, 40, 20), rect('b', 55, 20, 40, 20)];
    const dragged = dropOf({
      id: 'z', originPose: { x: 500, y: 500, width: 40, height: 20 },
      pose: { x: 12, y: 22, width: 40, height: 20 }, sourceContainerId: null,
    });
    const targets = layout.getDropTargets(container, children, dragged);
    expect(targets.map((t) => [t.pose.x, t.pose.y])).toEqual([[10, 20], [55, 20], [10, 45]]);
    const preview = layout.reflowPoses(container, children, dragged, targets[0]!);
    expect(xy(preview, ['a', 'b'])).toEqual([[55, 20], [10, 45]]);
    expect(layout.commitDrop(container, children, dragged, targets[0]!)).toHaveLength(3);
  });

  it('packs a drop of several in together, in drag order', () => {
    const children = [rect('a', 10, 20, 40, 20)];
    const drop = dropOf(
      { id: 'y', originPose: { x: 500, y: 500, width: 40, height: 20 }, pose: { x: 12, y: 22, width: 40, height: 20 }, sourceContainerId: null },
      { id: 'z', originPose: { x: 600, y: 500, width: 40, height: 20 }, pose: { x: 57, y: 22, width: 40, height: 20 }, sourceContainerId: null },
    );
    const targets = layout.getDropTargets(container, children, drop);
    expect(targets).toHaveLength(2);
    const landed = layout.reflowPoses(container, children, drop, targets[0]!);
    expect(xy(landed, ['y', 'z', 'a'])).toEqual([[10, 20], [55, 20], [10, 45]]);
  });

  it('refuses what does not fit, by default', () => {
    const full = [rect('a', 10, 20, 100, 30), rect('b', 10, 55, 100, 25)];
    const extra = rect('c', 0, 0, 10, 10);
    expect(layout.arrive!(container, [...full, extra], new Set(['c']))).toBeNull();
    const wide = rect('w', 0, 0, 120, 10);
    expect(layout.arrive!(container, [wide], new Set(['w']))).toBeNull();
    const dragged = dropOf({ id: 'c', originPose: extra.pose, pose: extra.pose, sourceContainerId: null });
    expect(layout.getDropTargets(container, full, dragged)).toEqual([]);
  });

  it('fits children whose widths sum to the container width at decimal scale', () => {
    const tight = pack<P>();
    const box = { id: 'C', bounds: { x: 0, y: 0, width: 0.3, height: 1 } };
    const got = tight.arrive!(box, [rect('a', 0, 0, 0.1, 1), rect('b', 0.25, 0, 0.2, 1)], new Set(['b']));
    expect(got && xy(got.poses, ['a', 'b'])).toEqual([[0, 0], [0.1, 0]]);
  });

  it('closes the gap a departure leaves along its shelf when shelving the rest afresh would not fit', () => {
    const box = { id: 'C', bounds: { x: 0, y: 0, width: 100, height: 100 } };
    const left = [rect('b', 40, 0, 60, 40), rect('c', 0, 40, 40, 60), rect('d', 40, 40, 60, 60)];
    const got = pack<P>().depart!(box, left, new Set(['a']))!;
    expect(xy(got.poses, ['b', 'c', 'd'])).toEqual([[0, 0], [0, 40], [40, 40]]);
  });

  it('takes a batch of arrivals that fits only when an earlier one gives up its nearest index', () => {
    const box = { id: 'C', bounds: { x: 0, y: 0, width: 10, height: 2 } };
    const children = [rect('A', 0, 0, 1, 1), rect('B', 1, 0, 2, 1), rect('C', 0, 0, 8, 1), rect('D', 0, 100, 9, 1)];
    const got = pack<P>().arrive!(box, children, new Set(['C', 'D']));
    expect(got && xy(got.poses, ['D', 'A', 'C', 'B'])).toEqual([[0, 0], [9, 0], [0, 1], [8, 1]]);
  });

  it('grows the container to its content and gives the height back', () => {
    const growing = pack<P>({ gap: 5, overflow: 'grow', minHeight: 30 });
    const full = [rect('a', 10, 20, 100, 30), rect('b', 10, 55, 100, 25)];
    const arrived = growing.arrive!(container, [...full, rect('c', 0, 300, 10, 10)], new Set(['c']))!;
    expect(arrived.poses.get('c')).toMatchObject({ x: 10, y: 85 });
    expect(arrived.bounds).toEqual({ x: 10, y: 20, width: 100, height: 75 });
    const left = growing.depart!(container, [full[0]!], new Set(['b']))!;
    expect(left.bounds).toEqual({ x: 10, y: 20, width: 100, height: 30 });
  });

  it('leaves a grown container its height when a departure leaves a child wider than it', () => {
    const growing = pack<P>({ overflow: 'grow' });
    const narrow = { id: 'C', bounds: { x: 0, y: 0, width: 50, height: 80 } };
    const left = growing.depart!(narrow, [rect('w', 0, 0, 60, 40)], new Set(['b']))!;
    expect(left.bounds).toBeUndefined();
  });

  it('runs past the container when it scrolls, and reports the extent', () => {
    const scrolling = pack<P>({ gap: 5, overflow: 'scroll' });
    const children = [rect('a', 10, 20, 100, 30), rect('b', 10, 55, 100, 25), rect('c', 10, 85, 10, 10)];
    expect(scrolling.childPoses(container, children).get('c')).toMatchObject({ y: 85 });
    expect(scrolling.contentExtent!(container, children)).toEqual({ x: 10, y: 20, width: 100, height: 75 });
  });
});

describe("pack's content extent", () => {
  it('measures the poses a reject-mode container keeps when its shelves no longer fit', () => {
    const box = { id: 'C', bounds: { x: 0, y: 0, width: 100, height: 50 } };
    const kept = [rect('a', 0, 0, 60, 40), rect('b', 60, 0, 60, 40)];
    expect(pack<P>().contentExtent!(box, kept)).toEqual({ ...box.bounds, width: 120 });
  });

  it('keeps the scroll range of a container narrowed past its children', () => {
    const box = { id: 'C', bounds: { x: 0, y: 0, width: 50, height: 20 } };
    const kept = [rect('a', 0, 0, 60, 20), rect('b', 0, 20, 60, 20)];
    expect(pack<P>({ overflow: 'scroll' }).contentExtent!(box, kept)).toEqual({ ...box.bounds, width: 60, height: 40 });
  });

  it('reaches a kept child past the left and top, and ignores one past a side by rounding alone', () => {
    const box = { id: 'C', bounds: { x: 0, y: 0, width: 50, height: 20 } };
    expect(pack<P>({ overflow: 'scroll' }).contentExtent!(box, [rect('a', -10, -5, 60, 20)])).toEqual({ x: -10, y: -5, width: 60, height: 25 });
    const fits = { id: 'C', bounds: { x: 0, y: 0, width: 0.3, height: 10 } };
    expect(pack<P>().contentExtent!(fits, [rect('a', 0, 0, 0.1, 10), rect('b', 0.1, 0, 0.2, 10)])).toEqual(fits.bounds);
  });

  it('scrolls over a child a narrowed container no longer shelves', () => {
    const scene = createScene<null, 'l', RectPose>({ systemLayers: [{ id: 'l' }], composition: RIGID_POSE_COMPOSITION });
    const G = scene.add({ kind: 'group', layer: 'l', data: null, pose: { x: 0, y: 0, width: 100, height: 100 }, layout: pack<RectPose>({ overflow: 'scroll' }) });
    scene.add({ kind: 'mark', layer: 'l', parent: G as NodeId, data: null, pose: { x: 0, y: 0, width: 80, height: 20 } });
    scene.setPose(G, { ...scene.get(G)!.pose, width: 50 });
    expect(scrollRange(scene as never, G as NodeId, AUTO_POSE_DESCRIPTOR)).toEqual({ x: [0, 30], y: [0, 0] });
  });
});

describe('pack laying out its own arrangement again', () => {
  const twice = (bounds: P, children: LayoutChild<P>[]) => {
    const layout = pack<P>();
    const box = { id: 'C', bounds };
    const once = layout.childPoses(box, children);
    return { once, again: layout.childPoses(box, children.map((c) => ({ id: c.id, pose: once.get(c.id)! }))) };
  };

  it('keeps a zero-height child ahead of the shelf it shares a top-left with', () => {
    const { once, again } = twice({ x: 0, y: 0, width: 10, height: 100 }, [rect('z', 0, 0, 6, 0), rect('a', 0, 1, 6, 10)]);
    expect(xy(once, ['z', 'a'])).toEqual([[0, 0], [0, 0]]);
    expect(again).toEqual(once);
  });

  it('keeps a zero-width child ahead of the neighbor it shares a top-left with', () => {
    const { once, again } = twice({ x: 0, y: 0, width: 100, height: 100 }, [rect('z', 0, 0, 0, 10), rect('a', 1, 0, 50, 10)]);
    expect(xy(once, ['z', 'a'])).toEqual([[0, 0], [0, 0]]);
    expect(again).toEqual(once);
  });

  it('keeps a whole zero-height shelf ahead of the shelf that shares its y', () => {
    const { once, again } = twice({ x: 0, y: 0, width: 10, height: 100 }, [
      rect('z1', 0, -2, 6, 0), rect('z2', 6, -2, 4, 0), rect('a', 0, 0, 6, 10), rect('b', 6, 0, 4, 10),
    ]);
    expect(xy(once, ['z1', 'z2', 'a', 'b'])).toEqual([[0, 0], [6, 0], [0, 0], [6, 0]]);
    expect(again).toEqual(once);
  });

  it('keeps two zero-height shelves and the one after them in order, from a container off the origin', () => {
    const { once, again } = twice({ x: 3, y: 7, width: 10, height: 100 }, [
      rect('y1', 0, -4, 7, 0), rect('y2', 7, -4, 2, 0), rect('x1', 0, -2, 5, 0), rect('x2', 5, -2, 5, 0),
      rect('a', 0, 0, 8, 10), rect('b', 0, 20, 8, 10),
    ]);
    expect(xy(once, ['y1', 'y2', 'x1', 'x2', 'a', 'b'])).toEqual([[3, 7], [10, 7], [3, 7], [8, 7], [3, 7], [3, 17]]);
    expect(again).toEqual(once);
  });
});

describe('pack as a scene layout', () => {
  it('flows inserts and closes the gap a delete leaves', () => {
    const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const G = scene.add({
      kind: 'group', layer: 'main', data: {}, pose: { x: 0, y: 0, width: 100, height: 100 },
      layout: pack<RectPose>(),
    });
    const leaf = (pose: RectPose) => scene.add({ kind: 'mark', layer: 'main', data: {}, pose, parent: G as NodeId });
    const a = leaf({ x: 0, y: 0, width: 60, height: 20 });
    const b = leaf({ x: 0, y: 50, width: 60, height: 10 });
    expect(scene.get(b)!.pose).toEqual({ x: 0, y: 20, width: 60, height: 10 });
    scene.remove(a);
    expect(scene.get(b)!.pose).toEqual({ x: 0, y: 0, width: 60, height: 10 });
    scene.undo();
    expect(scene.get(b)!.pose).toEqual({ x: 0, y: 20, width: 60, height: 10 });
  });

  it('keeps a growing container sized to its shelves when a child grows or the container narrows', () => {
    const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const G = scene.add({
      kind: 'group', layer: 'main', data: {}, pose: { x: 0, y: 0, width: 100, height: 0 },
      layout: pack<RectPose>({ overflow: 'grow' }),
    });
    const leaf = (pose: RectPose) => scene.add({ kind: 'mark', layer: 'main', data: {}, pose, parent: G as NodeId });
    leaf({ x: 0, y: 0, width: 60, height: 50 });
    const b = leaf({ x: 60, y: 0, width: 40, height: 50 });
    expect(scene.get(G)!.pose.height).toBe(50);
    scene.setPose(b, { ...scene.get(b)!.pose, height: 80 });
    expect(scene.get(G)!.pose.height).toBe(80);
    scene.setPose(G, { ...scene.get(G)!.pose, width: 70 });
    expect(scene.get(G)!.pose.height).toBe(130);
    expect(scene.get(b)!.pose).toMatchObject({ x: 0, y: 50 });
  });
});
