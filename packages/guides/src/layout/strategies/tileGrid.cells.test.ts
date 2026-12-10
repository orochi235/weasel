import { describe, it, expect } from 'vitest';
import { tileGrid } from './tileGrid';
import { dropOf } from './testing/drops';

type P = { x: number; y: number; width: number; height: number };

const at = (id: string, x: number, y = 0, width = 0, height = 0) => ({ id, pose: { x, y, width, height } });

describe('tileGrid cells', () => {
  it('narrows its gaps rather than give a child a negative size when the container shrinks past them', () => {
    const layout = tileGrid<P>({ cols: 2, rows: 1, gap: 20 });
    const small = { id: 'C', bounds: { x: 0, y: 0, width: 10, height: 10 } };
    const got = layout.childPoses(small, [at('a', 0), at('b', 50)]);
    expect(got.get('a')).toEqual({ x: 0, y: 0, width: 0, height: 10 });
    expect(got.get('b')).toEqual({ x: 10, y: 0, width: 0, height: 10 });
    // Each keeps the cell it was placed in on the next pass.
    const again = layout.childPoses(small, [{ id: 'a', pose: got.get('a')! }, { id: 'b', pose: got.get('b')! }]);
    expect(again).toEqual(got);
  });

  it('keeps a child on the corner of the cell that placed it, at fractional pitches', () => {
    const layout = tileGrid<{ x: number; y: number }>({ cols: 10, rows: 1, cellToPose: (cell) => ({ x: cell.x, y: cell.y }) });
    const strip = { id: 'C', bounds: { x: 1, y: 0, width: 1, height: 1 } };
    const children = [2, 4, 9].map((i) => ({ id: `c${i}`, pose: { x: 1 + i * 0.1, y: 0 } }));
    const got = layout.childPoses(strip, children);
    for (const c of children) expect(got.get(c.id)).toEqual(c.pose);
  });

  it('offers no cell to a drop from outside a full grid whose children share a cell', () => {
    const layout = tileGrid<P>({ cols: 2, rows: 1 });
    const box = { id: 'C', bounds: { x: 0, y: 0, width: 100, height: 50 } };
    const drop = dropOf({ id: 'd', originPose: at('d', 300).pose, pose: { x: 50, y: 0, width: 50, height: 50 }, sourceContainerId: null });
    expect(layout.getDropTargets(box, [at('a', 0, 0, 50, 50), at('b', 10, 0, 30, 30)], drop)).toEqual([]);
  });

  it('offers a full growing grid the swap a resident and a newcomer make together', () => {
    const layout = tileGrid<P>({ cols: 2, rows: 1, overflow: 'grow' });
    const box = { id: 'C', bounds: { x: 0, y: 0, width: 100, height: 50 } };
    const cell = (x: number) => ({ x, y: 0, width: 50, height: 50 });
    const drop = dropOf(
      { id: 'm', originPose: cell(0), pose: cell(50), sourceContainerId: 'C' },
      { id: 'o', originPose: cell(300), pose: cell(0), sourceContainerId: null },
    );
    const targets = layout.getDropTargets(box, [{ id: 'r', pose: cell(50) }], drop);
    const onR = targets.find((t) => (t.meta as { col: number }).col === 1);
    expect(onR).toBeDefined();
    const got = layout.reflowPoses(box, [{ id: 'r', pose: cell(50) }], drop, onR!);
    expect(new Set([got.get('o')!.y, got.get('r')!.y])).toEqual(new Set([0, 50]));
  });

  it('offers a drop into a huge grid only the 129 × 129 cells around its probe', () => {
    const layout = tileGrid<P>({ cols: 100_000, rows: 100_000 });
    const huge = { id: 'C', bounds: { x: 0, y: 0, width: 1e6, height: 1e6 } };
    const drop = dropOf({ id: 'd', originPose: at('d', -50).pose, pose: { x: 5000, y: 5000, width: 10, height: 10 }, sourceContainerId: null });
    const targets = layout.getDropTargets(huge, [], drop);
    expect(targets).toHaveLength(129 * 129);
    const cols = targets.map((t) => (t.meta as { col: number }).col);
    expect([Math.min(...cols), Math.max(...cols)]).toEqual([437, 565]);
  });

  it('leaves an arrival a drop already put in its cell alone, rather than mapping it again', () => {
    type R = P & { rotation: number };
    const layout = tileGrid<R>({ cols: 2, rows: 1, cellToPose: (cell, d) => ({ ...d, ...cell, rotation: d.rotation + 90 }) });
    const box = { id: 'C', bounds: { x: 0, y: 0, width: 100, height: 50 } };
    const dropped = { id: 'd', pose: { x: 50, y: 0, width: 50, height: 50, rotation: 90 } };
    expect(layout.arrive!(box, [dropped], new Set(['d']))!.poses.has('d')).toBe(false);
    const inserted = { id: 'd', pose: { x: 60, y: 10, width: 20, height: 20, rotation: 0 } };
    expect(layout.arrive!(box, [inserted], new Set(['d']))!.poses.get('d')).toEqual({ x: 50, y: 0, width: 50, height: 50, rotation: 90 });
  });

  it('reports a scrolling extent that reaches a child already sitting past the rows its count fills', () => {
    const layout = tileGrid<P>({ cols: 2, rows: 2, overflow: 'scroll' });
    const box = { id: 'C', bounds: { x: 0, y: 0, width: 100, height: 100 } };
    expect(layout.contentExtent!(box, [at('a', 0, 150, 50, 50)])).toEqual({ x: 0, y: 0, width: 100, height: 200 });
  });
});
