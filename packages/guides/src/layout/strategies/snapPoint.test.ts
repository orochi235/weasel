import { describe, it, expect } from 'vitest';
import { snapPoint } from './snapPoint';
import { nearestSnap } from '../snaps';
import { dropOf } from './testing/drops';

type P = { x: number; y: number };

const container = { id: 'C', bounds: { x: 0, y: 0, width: 100, height: 100 } };
const member = (id: string, pose: P) => ({
  id,
  originPose: { x: 0, y: 0 } as P,
  pose,
  sourceContainerId: null as string | null,
});
const dragged = (pose: P) => dropOf(member('d', pose));

const applied = (op: { apply: (adapter: never) => void }): Array<{ id: string; pose: P }> => {
  const calls: Array<{ id: string; pose: P }> = [];
  op.apply({ setPose: (id: string, pose: P) => calls.push({ id, pose }) } as never);
  return calls;
};

describe('snapPoint', () => {
  it('childPoses returns identity', () => {
    const layout = snapPoint<P>({ pattern: 'corners' });
    const children = [{ id: 'a', pose: { x: 5, y: 5 } as P }];
    const got = layout.childPoses(container, children);
    expect(got.get('a')).toEqual({ x: 5, y: 5 });
  });

  it('corners pattern emits four targets at the container corners', () => {
    const layout = snapPoint<P>({ pattern: 'corners' });
    const targets = layout.getDropTargets(container, [], dragged({ x: 0, y: 0 }));
    const origins = targets.map((t) => t.origin);
    expect(origins).toEqual(
      expect.arrayContaining([
        { x: 0, y: 0 },
        { x: 100, y: 0 },
        { x: 0, y: 100 },
        { x: 100, y: 100 },
      ]),
    );
    expect(targets).toHaveLength(4);
  });

  it('edges pattern emits four edge midpoints', () => {
    const layout = snapPoint<P>({ pattern: 'edges' });
    const targets = layout.getDropTargets(container, [], dragged({ x: 0, y: 0 }));
    const origins = targets.map((t) => t.origin);
    expect(origins).toEqual(
      expect.arrayContaining([
        { x: 50, y: 0 },
        { x: 50, y: 100 },
        { x: 0, y: 50 },
        { x: 100, y: 50 },
      ]),
    );
    expect(targets).toHaveLength(4);
  });

  it('center pattern emits a single center target', () => {
    const layout = snapPoint<P>({ pattern: 'center' });
    const targets = layout.getDropTargets(container, [], dragged({ x: 0, y: 0 }));
    expect(targets).toHaveLength(1);
    expect(targets[0].origin).toEqual({ x: 50, y: 50 });
  });

  it('grid pattern emits a regular grid of points', () => {
    const layout = snapPoint<P>({ pattern: 'grid', gridSpacing: 50 });
    const targets = layout.getDropTargets(container, [], dragged({ x: 0, y: 0 }));
    // Spacing 50 in 100x100 container → x ∈ {0, 50, 100}, y ∈ {0, 50, 100} = 9 points.
    expect(targets).toHaveLength(9);
  });

  it('grid pattern with a zero spacing offers no points', () => {
    const layout = snapPoint<P>({ pattern: 'grid', gridSpacing: 0 });
    expect(layout.getDropTargets(container, [], dragged({ x: 0, y: 0 }))).toEqual([]);
  });

  it('grid pattern too dense to list offers the 129 × 129 points around the dragged pose', () => {
    const layout = snapPoint<P>({ pattern: 'grid', gridSpacing: 1e-6 });
    const targets = layout.getDropTargets(container, [], dragged({ x: 40, y: 60 }));
    expect(targets).toHaveLength(129 * 129);
    const xs = targets.map((t) => t.origin.x);
    expect(Math.min(...xs)).toBeCloseTo(40 - 64e-6, 9);
    expect(Math.max(...xs)).toBeCloseTo(40 + 64e-6, 9);
    const endless = { ...container, bounds: { x: 0, y: 0, width: Infinity, height: 100 } };
    expect(layout.getDropTargets(endless, [], dragged({ x: 0, y: 0 }))).toHaveLength(129 * 129);
    const unplaced = { ...container, bounds: { x: -Infinity, y: 0, width: Infinity, height: 100 } };
    expect(layout.getDropTargets(unplaced, [], dragged({ x: 0, y: 0 }))).toEqual([]);
  });

  it('grid pattern too dense to list centers its points on the probe, not the pose', () => {
    const layout = snapPoint<P>({ pattern: 'grid', gridSpacing: 1 });
    const wide = { ...container, bounds: { x: 0, y: 0, width: 1000, height: 100 } };
    const drop = { members: [{ ...member('d', { x: 150, y: 0 }), probe: { x: 300, y: 50 } }] };
    const targets = layout.getDropTargets(wide, [], drop);
    expect(targets.map((t) => t.origin)).toContainEqual({ x: 300, y: 50 });
    expect(layout.snap.pickTarget(targets, drop.members[0].probe)?.origin).toEqual({ x: 300, y: 50 });
  });

  it('grid pattern offers points around a dragged pose too far out for grid indices to count', () => {
    const layout = snapPoint<P>({ pattern: 'grid', gridSpacing: 1e-6 });
    const endless = { ...container, bounds: { x: 0, y: 0, width: Infinity, height: Infinity } };
    const targets = layout.getDropTargets(endless, [], dragged({ x: 1e12, y: 1e12 }));
    expect(targets.length).toBeLessThanOrEqual(129 * 129);
    expect(targets.length).toBeGreaterThan(0);
  });

  it('grid pattern with a decimal spacing keeps the line on the far edge', () => {
    const layout = snapPoint<P>({ pattern: 'grid', gridSpacing: 0.1 });
    const narrow = { ...container, bounds: { x: 0, y: 0, width: 0.3, height: 0 } };
    const xs = layout.getDropTargets(narrow, [], dragged({ x: 0, y: 0 })).map((t) => t.origin.x);
    expect(xs).toHaveLength(4);
    expect(xs[3]).toBe(0.3);
  });

  it('grid pattern with non-divisible spacing floors to the last in-bounds step', () => {
    const layout = snapPoint<P>({ pattern: 'grid', gridSpacing: 30 });
    const targets = layout.getDropTargets(container, [], dragged({ x: 0, y: 0 }));
    // Spacing 30 in 100x100 container → x ∈ {0, 30, 60, 90}, same for y = 16 points.
    expect(targets).toHaveLength(16);
    const origins = targets.map((t) => t.origin);
    expect(origins).toEqual(
      expect.arrayContaining([
        { x: 0, y: 0 },
        { x: 90, y: 0 },
        { x: 0, y: 90 },
        { x: 90, y: 90 },
      ]),
    );
  });

  it('reflowPoses returns empty map', () => {
    const layout = snapPoint<P>({ pattern: 'center' });
    const reflow = layout.reflowPoses(container, [], dragged({ x: 0, y: 0 }), null);
    expect(reflow.size).toBe(0);
  });

  it('commitDrop emits a single transform op at the target origin when target is non-null', () => {
    const layout = snapPoint<P>({ pattern: 'center' });
    const targets = layout.getDropTargets(container, [], dragged({ x: 0, y: 0 }));
    const ops = layout.commitDrop(container, [], dragged({ x: 30, y: 30 }), targets[0]);
    expect(ops).toHaveLength(1);
    expect(ops[0].label).toBe('Snap drop');
    expect(applied(ops[0])).toEqual([{ id: 'd', pose: { x: 50, y: 50 } }]);
  });

  it('commitDrop with null target leaves the child where it was dropped', () => {
    const layout = snapPoint<P>({ pattern: 'corners' });
    const ops = layout.commitDrop(container, [], dragged({ x: 30, y: 30 }), null);
    expect(ops).toHaveLength(1);
    expect(applied(ops[0])).toEqual([{ id: 'd', pose: { x: 30, y: 30 } }]);
  });

  it('snaps each member of a drop at its own probe, and refuses a drop one of them misses', () => {
    const layout = snapPoint<P>({ pattern: 'corners', tolerance: 5 });
    const drop = dropOf(member('d', { x: 2, y: 2 }), member('e', { x: 98, y: 97 }));
    const targets = layout.getDropTargets(container, [], drop);
    const target = layout.snap.pickTarget(targets, drop.members[0]!.probe)!;
    const ops = layout.commitDrop(container, [], drop, target);
    expect(ops.flatMap(applied)).toEqual([{ id: 'd', pose: { x: 0, y: 0 } }, { id: 'e', pose: { x: 100, y: 100 } }]);
    expect(layout.getDropTargets(container, [], dropOf(member('d', { x: 2, y: 2 }), member('e', { x: 50, y: 50 })))).toEqual([]);
  });

  it('default snap is nearestWithin with the configured tolerance', () => {
    const layout = snapPoint<P>({ pattern: 'corners', tolerance: 5 });
    const targets = layout.getDropTargets(container, [], dragged({ x: 0, y: 0 }));
    expect(layout.snap.pickTarget(targets, { x: 2, y: 2 })?.origin).toEqual({ x: 0, y: 0 });
    expect(layout.snap.pickTarget(targets, { x: 50, y: 50 })).toBeNull();
  });

  it('accepts a snap override', () => {
    const layout = snapPoint<P>({ pattern: 'corners', snap: nearestSnap<P>() });
    const targets = layout.getDropTargets(container, [], dragged({ x: 0, y: 0 }));
    // nearestSnap never returns null when targets non-empty.
    expect(layout.snap.pickTarget(targets, { x: 50, y: 50 })).not.toBeNull();
  });
});
