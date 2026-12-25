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

  it('offers a full 1×1 growing grid a landing for its only resident dropped back with a newcomer', () => {
    const layout = tileGrid<P>({ cols: 1, rows: 1, overflow: 'grow' });
    const box = { id: 'C', bounds: { x: 0, y: 0, width: 50, height: 50 } };
    const cell = (y: number) => ({ x: 0, y, width: 50, height: 50 });
    const resident = { id: 'r', originPose: cell(0), pose: cell(0), sourceContainerId: 'C' };
    const newcomer = { id: 'o', originPose: { ...cell(0), x: 300 }, pose: cell(0), sourceContainerId: null };
    for (const drop of [dropOf(resident, newcomer), dropOf(newcomer, resident)]) {
      const target = layout.snap.pickTarget(layout.getDropTargets(box, [], drop), drop.members[0]!.probe);
      expect(target).not.toBeNull();
      const got = layout.reflowPoses(box, [], drop, target);
      expect(new Set([got.get('r')!.y, got.get('o')!.y])).toEqual(new Set([0, 50]));
    }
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

  it('maps an arrival inserted at its cell's center to the cell, size and all', () => {
    const layout = tileGrid<P>({ cols: 1, rows: 1 });
    const box = { id: 'C', bounds: { x: 0, y: 0, width: 100, height: 100 } };
    expect(layout.arrive!(box, [at('d', 40, 40, 20, 20)], new Set(['d']))!.poses.get('d')).toEqual({ x: 0, y: 0, width: 100, height: 100 });
    expect(layout.arrive!(box, [at('d', 0, 0, 100, 100)], new Set(['d']))!.poses.has('d')).toBe(false);
  });

  it('leaves an arrival a drop put in a turned container's cell alone, and maps one that only shares its center', () => {
    type R = P & { rotation: number };
    // The cell writes the container's turn over the child's: x, y, width, height and rotation are all the cell's.
    const layout = tileGrid<R>({ cols: 2, rows: 1, cellToPose: (cell, d) => ({ ...d, ...cell, rotation: 30 }) });
    const box = { id: 'C', bounds: { x: 0, y: 0, width: 100, height: 50 } };
    expect(layout.arrive!(box, [{ id: 'd', pose: { x: 50, y: 0, width: 50, height: 50, rotation: 30 } }], new Set(['d']))!.poses.has('d')).toBe(false);
    const unturned = { id: 'd', pose: { x: 50, y: 0, width: 50, height: 50, rotation: 0 } };
    expect(layout.arrive!(box, [unturned], new Set(['d']))!.poses.get('d')).toEqual({ x: 50, y: 0, width: 50, height: 50, rotation: 30 });
  });

  it('offers an overflowing drop every cell of the line it starts, and an arrival there keeps it', () => {
    const cases = [
      { flow: 'row' as const, cols: 2, rows: 1, resident: (i: number) => at(`r${i}`, i * 50, 0, 50, 100), pose: { x: 50, y: 100, width: 50, height: 100 } },
      { flow: 'column' as const, cols: 1, rows: 2, resident: (i: number) => at(`r${i}`, 0, i * 50, 100, 50), pose: { x: 100, y: 50, width: 100, height: 50 } },
    ];
    for (const overflow of ['scroll', 'grow'] as const) {
      for (const { flow, cols, rows, resident, pose } of cases) {
        const layout = tileGrid<P>({ cols, rows, flow, overflow });
        const box = { id: 'C', bounds: { x: 0, y: 0, width: 100, height: 100 } };
        const residents = [resident(0), resident(1)];
        const drop = dropOf({ id: 'd', originPose: { ...pose, x: 900 }, pose, sourceContainerId: null });
        const target = layout.getDropTargets(box, residents, drop).find((t) => {
          const m = t.meta as { col: number; row: number };
          return m.col === 1 && m.row === 1;
        });
        expect(target, `${overflow} ${flow}`).toBeDefined();
        const got = layout.arrive!(box, [...residents, { id: 'd', pose: target!.pose }], new Set(['d']))!;
        expect(got.poses.get('d') ?? target!.pose, `${overflow} ${flow}`).toEqual(pose);
      }
    }
  });

  it('keeps each child in its row when the container collapses to zero width', () => {
    const layout = tileGrid<P>({ cols: 2, rows: 2 });
    const flat = { id: 'C', bounds: { x: 0, y: 0, width: 0, height: 100 } };
    // Both sat in the second row, one in each column, which the collapse puts at one place.
    const got = layout.childPoses(flat, [at('p', 0, 50, 0, 50), at('q', 0, 50, 0, 50)]);
    expect(got.get('p')).toEqual({ x: 0, y: 50, width: 0, height: 50 });
    expect(got.get('q')).toEqual({ x: 0, y: 50, width: 0, height: 50 });
  });

  it('reports a scrolling extent that reaches a child already sitting past the rows its count fills', () => {
    const layout = tileGrid<P>({ cols: 2, rows: 2, overflow: 'scroll' });
    const box = { id: 'C', bounds: { x: 0, y: 0, width: 100, height: 100 } };
    expect(layout.contentExtent!(box, [at('a', 0, 150, 50, 50)])).toEqual({ x: 0, y: 0, width: 100, height: 200 });
  });
});
