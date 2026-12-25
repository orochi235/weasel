import { describe, expect, it } from 'vitest';
import type { LayoutChild, RectPose } from '@weasel-js/core';
import { containedThenNearest, nearestWithin } from '../snaps';
import { quadtree } from './quadtree';
import { dropOf } from './testing/drops';

type P = RectPose;

const container = { id: 'C', bounds: { x: 0, y: 0, width: 160, height: 160 } };
const rect = (id: string, x: number, y: number, size: number): LayoutChild<P> => ({
  id,
  pose: { x, y, width: size, height: size },
});
const member = (id: string, pose: P) => ({ id, originPose: pose, pose, sourceContainerId: null });
const dragOf = (id: string, pose: P) => dropOf(member(id, pose));

describe('quadtree', () => {
  const layout = quadtree<P>({ maxDepth: 3 });

  it('centers each child in the smallest cell that holds it, where it sits', () => {
    // 60 fits an 80 cell (depth 1) and not a 40; 15 fits a 20 cell (depth 3).
    const got = layout.childPoses(container, [rect('big', 85, 5, 60), rect('small', 3, 3, 15)]);
    expect(got.get('big')).toEqual({ x: 90, y: 10, width: 60, height: 60 });
    expect(got.get('small')).toEqual({ x: 2.5, y: 2.5, width: 15, height: 15 });
  });

  it('is a fixed point of its own arrangement', () => {
    const children = [rect('big', 85, 5, 60), rect('small', 3, 3, 15), rect('mid', 10, 90, 35)];
    const once = layout.childPoses(container, children);
    const again = layout.childPoses(container, children.map((c) => ({ id: c.id, pose: once.get(c.id)! })));
    expect(again).toEqual(once);
  });

  it('moves a child whose cell a larger one covers to the nearest free cell of its size', () => {
    const got = layout.childPoses(container, [rect('big', 0, 0, 80), rect('small', 70, 30, 15)]);
    expect(got.get('big')).toEqual({ x: 0, y: 0, width: 80, height: 80 });
    // The 20-cell at column 4 is the first one clear of the big child's quadrant.
    expect(got.get('small')).toEqual({ x: 82.5, y: 22.5, width: 15, height: 15 });
  });

  it('offers a drag only the free cells of its own size', () => {
    const children = [rect('big', 0, 0, 80), rect('small', 82.5, 2.5, 15)];
    const targets = layout.getDropTargets(container, children, dragOf('z', { x: 0, y: 0, width: 70, height: 70 }));
    // Four quadrants: one holds `big`, one holds `small` deeper down.
    expect(targets.map((t) => t.hitBounds)).toEqual([
      { x: 0, y: 80, width: 80, height: 80 },
      { x: 80, y: 80, width: 80, height: 80 },
    ]);
    expect(targets[0]!.pose).toEqual({ x: 5, y: 85, width: 70, height: 70 });
  });

  it('does not count the dragged child against the cells it could take', () => {
    const a = rect('a', 0, 0, 80).pose;
    const targets = layout.getDropTargets(container, [], dropOf({ id: 'a', originPose: a, pose: a, sourceContainerId: 'C' }));
    expect(targets).toHaveLength(4);
  });

  it('lands each member of a drop in a cell of its own, and refuses a drop with too few', () => {
    const children = [rect('big', 0, 0, 80), rect('small', 82.5, 2.5, 15)];
    // Both probe the lower-left quadrant: the lead takes it, the other the nearest free one.
    const drop = dropOf(member('z', { x: 5, y: 85, width: 70, height: 70 }), member('y', { x: 10, y: 85, width: 70, height: 70 }));
    const targets = layout.getDropTargets(container, children, drop);
    const target = layout.snap.pickTarget(targets, drop.members[0]!.probe)!;
    const landed = layout.reflowPoses(container, children, drop, target);
    expect([landed.get('z'), landed.get('y')]).toEqual([
      { x: 5, y: 85, width: 70, height: 70 },
      { x: 85, y: 85, width: 70, height: 70 },
    ]);
    expect(layout.commitDrop(container, children, drop, target)).toHaveLength(2);
    const three = dropOf(...['x', 'y', 'z'].map((id) => member(id, { x: 5, y: 85, width: 70, height: 70 })));
    expect(layout.getDropTargets(container, children, three)).toEqual([]);
  });

  it('places an arrival in the free cell nearest where it was put, and refuses one with no room', () => {
    const one = quadtree<P>({ maxDepth: 1 });
    const held = [rect('a', 0, 0, 80), rect('b', 80, 0, 80), rect('c', 0, 80, 80)];
    const got = one.arrive!(container, [...held, rect('new', 0, 0, 80)], new Set(['new']))!;
    expect(got.poses.get('new')).toEqual({ x: 80, y: 80, width: 80, height: 80 });
    expect(got.poses.has('a')).toBe(false);
    const full = [...held, rect('d', 80, 80, 80)];
    expect(one.arrive!(container, [...full, rect('new', 0, 0, 80)], new Set(['new']))).toBeNull();
  });

  it('moves a resident to the cell it is reckoned in when an arrival comes with a resize', () => {
    const narrowed = { id: 'C', bounds: { x: 0, y: 0, width: 80, height: 100 } };
    const got = quadtree<P>({ maxDepth: 1 }).arrive!(narrowed, [rect('s', 5, 5, 40), rect('z', 40, 5, 40)], new Set(['z']));
    expect(got!.poses.get('s')).toMatchObject({ x: 0, y: 5 });
    expect(got!.poses.get('z')).toMatchObject({ x: 40, y: 5 });
  });

  it('lands a drop where its target offered, each follower picking from what is left once the lead lands', () => {
    // Nearest of four, and the last of fewer: a pick that changes when an offer it did not pick goes.
    const dense = quadtree<P>({
      maxDepth: 1,
      snap: { pickTarget: (targets, at) => (targets.length >= 4 ? containedThenNearest<P>().pickTarget(targets, at) : targets.at(-1) ?? null) },
    });
    const drop = dropOf(member('lead', { x: 0, y: 0, width: 80, height: 80 }), member('f', { x: 80, y: 0, width: 80, height: 80 }));
    const targets = dense.getDropTargets(container, [], drop);
    expect(targets).toHaveLength(4);
    for (const target of targets) {
      const landed = dense.reflowPoses(container, [], drop, target);
      expect(landed.get('lead')).toEqual(target.pose);
      // Of the three quadrants the lead leaves, the last in row order.
      const last = target.pose.x === 80 && target.pose.y === 80 ? { x: 0, y: 80 } : { x: 80, y: 80 };
      expect(landed.get('f')).toEqual({ ...last, width: 80, height: 80 });
    }
  });

  it('offers no lead target its follower refuses once the lead has landed', () => {
    const choosy = quadtree<P>({
      maxDepth: 1,
      snap: { pickTarget: (targets, at) => (targets.length < 2 ? null : containedThenNearest<P>().pickTarget(targets, at)) },
    });
    const residents = [rect('c', 0, 80, 80), rect('d', 80, 80, 80)];
    const drop = dropOf(member('lead', { x: 0, y: 0, width: 80, height: 80 }), member('f', { x: 80, y: 0, width: 80, height: 80 }));
    expect(choosy.getDropTargets(container, residents, drop)).toEqual([]);
  });

  it('offers a lead target whose follower takes what is left, though it refused the whole list', () => {
    const single = quadtree<P>({ maxDepth: 1, snap: { pickTarget: (targets) => (targets.length === 1 ? targets[0]! : null) } });
    const residents = [rect('c', 0, 80, 80), rect('d', 80, 80, 80)];
    const drop = dropOf(member('lead', { x: 0, y: 0, width: 80, height: 80 }), member('f', { x: 80, y: 0, width: 80, height: 80 }));
    const targets = single.getDropTargets(container, residents, drop);
    expect(targets.map((t) => t.pose.x).sort((a, b) => a - b)).toEqual([0, 80]);
    for (const target of targets) {
      expect(single.reflowPoses(container, residents, drop, target).get('f')).toMatchObject({ x: 80 - target.pose.x, y: 0 });
    }
  });

  it('offers a lead target that sends an earlier follower elsewhere, freeing room for a later one in tolerance', () => {
    // Alone, `big` takes the top-left quadrant and leaves `small` nothing within 50; a lead in that quadrant sends
    // `big` to the top-right one, and `small` takes a free corner of the top-left.
    const near = quadtree<P>({ maxDepth: 2, snap: nearestWithin<P>({ tolerance: 50 }) });
    const drop = dropOf(
      member('lead', { x: 45, y: 5, width: 30, height: 30 }),
      member('big', { x: 45, y: 10, width: 60, height: 60 }),
      member('small', { x: 15, y: 15, width: 30, height: 30 }),
    );
    const targets = near.getDropTargets(container, [], drop);
    expect(targets.length).toBeGreaterThan(0);
    for (const target of targets) {
      expect(target.pose.x < 80 && target.pose.y < 80).toBe(true);
      const landed = near.reflowPoses(container, [], drop, target);
      expect(landed.get('big')).toEqual({ x: 90, y: 10, width: 60, height: 60 });
      expect(landed.get('small')!.x < 80 && landed.get('small')!.y < 80).toBe(true);
    }
  });

  it('reports the cells its children hold, for a host that draws them', () => {
    const cells = layout.cells(container, [rect('big', 85, 5, 60), rect('small', 3, 3, 15)]);
    expect(cells).toEqual([
      { id: 'big', depth: 1, rect: { x: 80, y: 0, width: 80, height: 80 } },
      { id: 'small', depth: 3, rect: { x: 0, y: 0, width: 20, height: 20 } },
    ]);
  });

  it('quarters at most 7 times, however deep it is asked to go', () => {
    const points = Array.from({ length: 100 }, (_, i) => rect(`p${i}`, (i * 37) % 160, (i * 61) % 160, 0));
    for (const maxDepth of [8, 40, Infinity]) {
      const deep = quadtree<P>({ maxDepth });
      const start = performance.now();
      const cells = deep.cells(container, points);
      expect(performance.now() - start).toBeLessThan(2000);
      expect(cells).toHaveLength(100);
      expect(Math.max(...cells.map((c) => c.depth))).toBe(7);
    }
    expect(quadtree<P>({ maxDepth: 2.7 }).cells(container, [rect('p', 0, 0, 0)])[0]!.depth).toBe(2);
    expect(quadtree<P>({ maxDepth: -3 }).cells(container, [rect('p', 0, 0, 0)])[0]!.depth).toBe(0);
    expect(quadtree<P>({ maxDepth: NaN }).cells(container, [rect('p', 0, 0, 0)])[0]!.depth).toBe(4);
  });
});

