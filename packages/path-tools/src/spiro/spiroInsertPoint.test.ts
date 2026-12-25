import { describe, expect, it } from 'vitest';
import { pathToAnchors, type PolygonPath, type SpiroPoint } from '@weasel-js/geom';
import type { InvocationCtx } from '@weasel-js/routing';
import { createEditAnchorsDepForTests as makeEditAnchorsDep } from '@weasel-js/core/test-seams';
import { spiroNodeData } from './spiroShape';
import { spiroInsertion, spiroSegmentPress } from './spiroInsertPoint';

const points: SpiroPoint[] = [
  { x: 0, y: 0, kind: 'corner' },
  { x: 100, y: 0, kind: 'corner' },
  { x: 200, y: 0, kind: 'corner' },
];

function setup(contour: { points: SpiroPoint[]; closed: boolean } = { points, closed: false }) {
  const { path, representation } = spiroNodeData([contour]);
  const shape = { pose: path as unknown, data: { representation } as unknown };
  const edits: PolygonPath[] = [];
  const dep = makeEditAnchorsDep({
    editingId: 'n',
    getNodeShape: () => shape,
    getOutlinePath: () => path,
    getEditablePath: () => path,
    applyEdit: (_id, p) => { edits.push(p as PolygonPath); },
  });
  return { deps: { editAnchors: dep } as unknown as InvocationCtx['deps'], dep, edits };
}

const at = (deps: InvocationCtx['deps'], x: number, y: number) =>
  ({ world: { x, y }, screen: { x, y }, modifiers: { alt: false, ctrl: false, meta: false, shift: false }, deps }) as InvocationCtx;

describe('a press on a spiro curve in path edit', () => {
  it('adds a point between the two it lands between, and selects it', () => {
    const { deps, dep, edits } = setup();
    const handle = spiroSegmentPress(deps, { x: 50, y: 0 })!();
    handle.onMove!(at(deps, 50, 20));
    handle.onEnd!(at(deps, 50, 20), 'commit');
    expect(edits).toHaveLength(1);
    expect(pathToAnchors(edits[0]).anchors[0].map((a) => [a.x, a.y])).toEqual([[0, 0], [50, 20], [100, 0], [200, 0]]);
    expect([...dep.selectedAnchors]).toEqual([1]);
  });

  it('leaves the anchor selection as it was when canceled', () => {
    const { deps, dep, edits } = setup();
    dep.setSelectedAnchors([2]);
    const handle = spiroSegmentPress(deps, { x: 50, y: 0 })!();
    handle.onMove!(at(deps, 50, 20));
    handle.onEnd!(at(deps, 50, 20), 'cancel');
    expect(edits).toHaveLength(0);
    expect([...dep.selectedAnchors]).toEqual([2]);
  });

  it('inserts on the last span of a closed curve whose last point repeats its first, before that point', () => {
    const loop: SpiroPoint[] = [
      { x: 0, y: 0, kind: 'corner' }, { x: 100, y: 0, kind: 'smooth' }, { x: 50, y: 80, kind: 'smooth' }, { x: 0, y: 0, kind: 'corner' },
    ];
    const { deps, edits } = setup({ points: loop, closed: true });
    // An anchor of the curve between its third point and the repeated first.
    const handle = spiroSegmentPress(deps, { x: 8.6035, y: 31.7248 })!();
    handle.onMove!(at(deps, 20, 50));
    handle.onEnd!(at(deps, 20, 50), 'commit');
    expect(edits).toHaveLength(1);
    expect(pathToAnchors(edits[0]).anchors[0].map((a) => [a.x, a.y])).toEqual([[0, 0], [100, 0], [50, 80], [20, 50], [0, 0]]);
  });

  it('inserts on a straight span a quarter of the way along it', () => {
    const { deps } = setup();
    const insertion = spiroInsertion(deps, { x: 25, y: 0 })!;
    expect(insertion.anchor).toBe(1);
    const added = pathToAnchors(insertion.path).anchors[0][1];
    expect(added.x).toBeCloseTo(25, 6);
    expect(added.y).toBeCloseTo(0, 6);
  });

  it('inserts on the span nearest the press on screen under non-uniform zoom', () => {
    const corner: SpiroPoint[] = [
      { x: 0, y: 0, kind: 'corner' }, { x: 0, y: 100, kind: 'corner' }, { x: 100, y: 100, kind: 'corner' },
    ];
    const { deps } = setup({ points: corner, closed: false });
    const zoomed = { ...deps, view: { get: () => ({ x: 0, y: 0, scale: { x: 3, y: 1 } }) } } as InvocationCtx['deps'];
    // 4 world units from the upright span is 12 px on screen; 5 from the level one is 5 px.
    const insertion = spiroInsertion(zoomed, { x: 4, y: 95 })!;
    expect(insertion.anchor).toBe(2);
    const added = pathToAnchors(insertion.path).anchors[0][2];
    expect(added.x).toBeCloseTo(4, 6);
    expect(added.y).toBeCloseTo(100, 6);
  });
});
