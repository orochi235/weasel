import { describe, expect, it } from 'vitest';
import { PathBuilder, pathToAnchors, type PointOrigin, type PolygonPath } from '@weasel-js/geom';
import type { ImmediateInvoker } from '@weasel-js/routing';
import type { EditAnchorsDep } from '@weasel-js/core';
import { createEditAnchorsDepForTests as makeEditAnchorsDep } from '@weasel-js/core/test-seams';
import { bridgeAnchorsAction } from './bridge';
import { joinAnchorsAction } from '../pathEdit/anchorJoin';

/** Two open lines in one path: (0,0)→(10,0) and (20,10)→(30,10). Flat 0..3. */
function twoLines(): PolygonPath {
  return new PathBuilder().moveTo(0, 0).lineTo(10, 0).moveTo(20, 10).lineTo(30, 10).build();
}

function setup(path: PolygonPath, selected: number[], finishEdit?: EditAnchorsDep['finishEdit']) {
  const commits: Array<{ path: PolygonPath; label: string; origins?: readonly (PointOrigin | null)[] }> = [];
  let current = path;
  const dep = makeEditAnchorsDep({
    editingId: 'p1',
    ...(finishEdit ? { finishEdit } : {}),
    getEditablePath: () => current,
    applyEdit: (_id, worldPath, label, origins) => {
      current = worldPath as PolygonPath;
      commits.push({ path: current, label, origins });
    },
  });
  dep.setSelectedAnchors(selected);
  return { deps: { editAnchors: dep } as never, dep, commits };
}

const run = (a: { invoker?: unknown }, deps: never, params?: Record<string, unknown>) =>
  (a.invoker as ImmediateInvoker).run(deps, params);

describe('bridgeAnchorsAction', () => {
  it('bridges the selected ends with a curve of the tension asked for, in one commit', () => {
    const { deps, dep, commits } = setup(twoLines(), [1, 2]);
    expect(bridgeAnchorsAction.enabled!(deps)).toBe(true);
    run(bridgeAnchorsAction, deps, { tension: 0.25 });
    expect(commits).toHaveLength(1);
    expect(commits[0].label).toBe('Bridge anchors');
    const [joined] = pathToAnchors(commits[0].path).anchors;
    const gap = Math.hypot(10, 10);
    expect(joined[1].outHandle!.x).toBeCloseTo(10 + gap / 4, 4);
    expect(joined[2].inHandle!.x).toBeCloseTo(20 - gap / 4, 4);
    expect(dep.selectedAnchors.size).toBe(0);
  });

  it('is unavailable when an extension refuses the bridge, or its tension cannot make one', () => {
    const refusesClosing: EditAnchorsDep['finishEdit'] = (_id, path) =>
      (pathToAnchors(path as PolygonPath).closed.some(Boolean) ? null : { path: path as PolygonPath, others: [] });
    const vetoed = setup(twoLines(), [0, 1], refusesClosing);
    expect(bridgeAnchorsAction.enabled!(vetoed.deps)).not.toBe(true);
    const ok = setup(twoLines(), [1, 2]);
    expect(bridgeAnchorsAction.enabled!(ok.deps, undefined, undefined, { tension: 1e308 })).not.toBe(true);
  });

  it('is unavailable with a tension on a node drawn through a representation, which keeps no handles', () => {
    const { deps, dep, commits } = setup(twoLines(), [1, 2]);
    const representation = { kind: 'controls', editPath: (p: PolygonPath) => p, store: (_held: PolygonPath, form: { kind: string }, p: PolygonPath) => ({ path: p, form }) };
    Object.assign(dep, {
      extensions: [{ id: 'controls', representation }],
      getNodeShape: () => ({ pose: twoLines(), data: { representation: { kind: 'controls' } } }),
    });
    expect(bridgeAnchorsAction.enabled!(deps, undefined, undefined, { tension: 0.4 })).not.toBe(true);
    run(bridgeAnchorsAction, deps, { tension: 0.4 });
    expect(commits).toHaveLength(0);
    expect(bridgeAnchorsAction.enabled!(deps, undefined, undefined, { tension: 0 })).toBe(true);
  });

  it('marks the anchor a reversed two-anchor subpath leaves after merging its end away as reversed', () => {
    // (0,0)→(10,0), then (20,10)→(10,0): joining the two last anchors turns the second round and merges its end.
    const ends = () => new PathBuilder().moveTo(0, 0).lineTo(10, 0).moveTo(20, 10).lineTo(10, 0).build();
    for (const action of [bridgeAnchorsAction, joinAnchorsAction]) {
      const { deps, commits } = setup(ends(), [1, 3]);
      run(action, deps);
      expect(commits).toHaveLength(1);
      expect(pathToAnchors(commits[0].path).anchors[0].map(({ x, y }) => [x, y])).toEqual([[0, 0], [10, 0], [20, 10]]);
      expect(commits[0].origins![2]).toMatchObject({ a: 2, reversed: true });
      expect(commits[0].origins![0]?.reversed).toBeUndefined();
    }
  });
});
