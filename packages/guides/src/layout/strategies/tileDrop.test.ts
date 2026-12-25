import { describe, expect, it } from 'vitest';
import type { DropTarget, LayoutSnap } from '@weasel-js/core';
import { nearestSnap } from '../snaps';
import { tileGrid } from './tileGrid';
import { dropOf } from './testing/drops';

type P = { x: number; y: number; width: number; height: number };

const row = { id: 'C', bounds: { x: 0, y: 0, width: 400, height: 100 } };
const cell = (i: number): P => ({ x: i * 100, y: 0, width: 100, height: 100 });
const colOf = (t: DropTarget<P>) => (t.meta as { col: number }).col;
const outside = (id: string, pose: P) => ({ id, originPose: { ...pose, y: 500 }, pose, sourceContainerId: null });
const inside = (id: string, originPose: P, pose: P) => ({ id, originPose, pose, sourceContainerId: 'C' });

describe('tileGrid drops', () => {
  it('sends the residents two members from one cell land on to separate cells', () => {
    const layout = tileGrid<P>({ cols: 4, rows: 1 });
    const residents = [{ id: 'r1', pose: cell(1) }, { id: 'r2', pose: cell(2) }];
    const drop = dropOf(inside('m1', cell(0), cell(1)), inside('m2', { x: 10, y: 0, width: 50, height: 50 }, cell(2)));
    const target = layout.getDropTargets(row, residents, drop).find((t) => colOf(t) === 1)!;
    const got = layout.reflowPoses(row, residents, drop, target);
    expect([got.get('m1')!.x, got.get('m2')!.x]).toEqual([100, 200]);
    expect(new Set([got.get('r1')!.x, got.get('r2')!.x])).toEqual(new Set([0, 300]));
  });

  it('never sends a displaced resident into a cell a sibling still holds', () => {
    const layout = tileGrid<P>({ cols: 4, rows: 1 });
    // `m` shared cell 0 with `s`, which stays.
    const children = [{ id: 's', pose: cell(0) }, { id: 'r', pose: cell(1) }];
    const drop = dropOf(inside('m', { x: 10, y: 0, width: 50, height: 50 }, cell(1)));
    const target = layout.getDropTargets(row, children, drop).find((t) => colOf(t) === 1)!;
    const got = layout.reflowPoses(row, children, drop, target);
    expect(got.get('m')!.x).toBe(100);
    expect(got.get('r')!.x).toBe(200);
    expect(got.has('s')).toBe(false);
  });

  it('offers each follower the cells left once the lead and the followers before it have theirs', () => {
    const offered: number[][] = [];
    // Nearest of four, and the last of fewer.
    const dense: LayoutSnap<P> = {
      pickTarget(targets, at) {
        offered.push(targets.map(colOf).sort((a, b) => a - b));
        return targets.length >= 4 ? nearestSnap<P>().pickTarget(targets, at) : targets.at(-1) ?? null;
      },
    };
    const layout = tileGrid<P>({ cols: 4, rows: 1, snap: dense });
    const drop = dropOf(outside('lead', cell(0)), outside('f', cell(1)));
    const targets = layout.getDropTargets(row, [], drop);
    expect(targets.map(colOf)).toEqual([0, 1, 2, 3]);
    expect(offered).toContainEqual([1, 2, 3]);
    const onFirst = targets.find((t) => colOf(t) === 0)!;
    expect(layout.reflowPoses(row, [], drop, onFirst).get('f')).toEqual(cell(3));
  });

  it('offers no lead cell its follower refuses once the lead has landed', () => {
    const choosy: LayoutSnap<P> = { pickTarget: (targets, at) => (targets.length < 2 ? null : nearestSnap<P>().pickTarget(targets, at)) };
    const layout = tileGrid<P>({ cols: 2, rows: 1, snap: choosy });
    const box = { id: 'C', bounds: { x: 0, y: 0, width: 200, height: 100 } };
    expect(layout.getDropTargets(box, [], dropOf(outside('lead', cell(0)), outside('f', cell(1))))).toEqual([]);
  });

  it('offers a lead cell whose follower takes what is left, though it refused the whole list', () => {
    const single: LayoutSnap<P> = { pickTarget: (targets) => (targets.length === 1 ? targets[0]! : null) };
    const layout = tileGrid<P>({ cols: 2, rows: 1, snap: single });
    const box = { id: 'C', bounds: { x: 0, y: 0, width: 200, height: 100 } };
    const drop = dropOf(outside('lead', cell(0)), outside('f', cell(1)));
    const targets = layout.getDropTargets(box, [], drop);
    expect(targets.map(colOf)).toEqual([0, 1]);
    for (const t of targets) expect(layout.reflowPoses(box, [], drop, t).get('f')).toEqual(cell(1 - colOf(t)));
  });

  it('swaps in a one-column grid collapsed to zero width, seeing the resident in the other row', () => {
    const layout = tileGrid<P>({ cols: 1, rows: 2 });
    const flat = { id: 'C', bounds: { x: 0, y: 0, width: 0, height: 100 } };
    const at = (y: number): P => ({ x: 0, y, width: 0, height: 50 });
    const drop = dropOf(inside('a', at(0), at(50)));
    const target = layout.getDropTargets(flat, [{ id: 'b', pose: at(50) }], drop).find((t) => (t.meta as { row: number }).row === 1)!;
    const got = layout.reflowPoses(flat, [{ id: 'b', pose: at(50) }], drop, target);
    expect(got.get('a')).toEqual(at(50));
    expect(got.get('b')).toEqual(at(0));
  });
});
