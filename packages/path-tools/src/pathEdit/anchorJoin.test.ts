import { describe, expect, it } from 'vitest';
import { PATH_L, PATH_M, PATH_Z, PathBuilder, pathToAnchors, spiroControlPath, type AnchorSet, type PolygonPath, type SpiroPoint } from '@weasel-js/geom';
import type { ImmediateInvoker } from '@weasel-js/routing';
import { ActionDisabledReason } from '@weasel-js/routing';
import { createEditAnchorsDepForTests as makeEditAnchorsDep } from '@weasel-js/core/test-seams';
import { anchorJoinFrame, averageAnchorsAction, joinAnchorsAction } from './anchorJoin';
import { anchorEditWouldChange, commitAnchorEdit } from './anchorEditing';
import { spiroNodeData } from '../spiro/spiroShape';
import { spiroExtension } from '../spiro/spiroRepresentation';

/** Two open lines in one path: (0,0)→(10,0) and (20,10)→(30,10). Flat 0..3. */
function twoLines(): PolygonPath {
  return new PathBuilder().moveTo(0, 0).lineTo(10, 0).moveTo(20, 10).lineTo(30, 10).build();
}

function setup(path: PolygonPath, selected: number[]) {
  const commits: Array<{ path: PolygonPath; label: string }> = [];
  let current = path;
  const dep = makeEditAnchorsDep({
    editingId: 'p1',
    getEditablePath: () => current,
    applyEdit: (_id, worldPath, label) => {
      current = worldPath as PolygonPath;
      commits.push({ path: current, label });
    },
  });
  dep.setSelectedAnchors(selected);
  return { deps: { editAnchors: dep } as never, dep, commits };
}

const run = (a: { invoker?: unknown }, deps: never, params?: Record<string, unknown>) =>
  (a.invoker as ImmediateInvoker).run(deps, params);

describe('averageAnchorsAction', () => {
  it('stacks the selected anchors on their mean in one commit', () => {
    const { deps, commits } = setup(twoLines(), [1, 2]);
    run(averageAnchorsAction, deps, { axis: 'both' });
    expect(commits).toHaveLength(1);
    expect(commits[0].label).toBe('Average anchors');
    const [a, b] = pathToAnchors(commits[0].path).anchors;
    expect([a[1].x, a[1].y]).toEqual([15, 5]);
    expect([b[0].x, b[0].y]).toEqual([15, 5]);
  });

  it('lines the anchors up along one axis per variant', () => {
    const { deps, commits } = setup(twoLines(), [1, 2]);
    run(averageAnchorsAction, deps, { axis: 'y' });
    const [a, b] = pathToAnchors(commits[0].path).anchors;
    expect([a[1].x, a[1].y]).toEqual([10, 5]);
    expect([b[0].x, b[0].y]).toEqual([20, 5]);
    expect(averageAnchorsAction.variants!.map((v) => v.params.axis)).toEqual(['both', 'x', 'y']);
  });

  it('needs two selected anchors', () => {
    const { deps, commits } = setup(twoLines(), [1]);
    expect(averageAnchorsAction.enabled!(deps)).toBe(ActionDisabledReason.SelectionRequired);
    run(averageAnchorsAction, deps);
    expect(commits).toHaveLength(0);
  });
});

describe('averageAnchorsAction enabled', () => {
  const stacked = () => new PathBuilder().moveTo(0, 0).lineTo(5, 5).lineTo(5, 5).lineTo(5, 9).build();

  it('is off, and commits nothing, where the anchors already sit on their mean', () => {
    const { deps, commits } = setup(stacked(), [1, 2]);
    expect(averageAnchorsAction.enabled!(deps, undefined, undefined, { axis: 'both' })).toBe(ActionDisabledReason.NotApplicable);
    run(averageAnchorsAction, deps, { axis: 'both' });
    expect(commits).toHaveLength(0);
  });

  it('answers per axis', () => {
    const { deps } = setup(stacked(), [1, 3]);
    expect(averageAnchorsAction.enabled!(deps, undefined, undefined, { axis: 'x' })).toBe(ActionDisabledReason.NotApplicable);
    expect(averageAnchorsAction.enabled!(deps, undefined, undefined, { axis: 'y' })).toBe(true);
  });

  it('is off for a selection naming no anchor of the path', () => {
    const { deps } = setup(twoLines(), [7, 8]);
    expect(averageAnchorsAction.enabled!(deps)).toBe(ActionDisabledReason.NotApplicable);
  });
});

describe('joinAnchorsAction', () => {
  it('joins two subpaths at the selected ends and clears the anchor selection', () => {
    const { deps, dep, commits } = setup(twoLines(), [1, 2]);
    expect(joinAnchorsAction.enabled!(deps)).toBe(true);
    run(joinAnchorsAction, deps);
    expect(commits).toHaveLength(1);
    const { anchors, closed } = pathToAnchors(commits[0].path);
    expect(anchors).toHaveLength(1);
    expect(anchors[0].map((a) => [a.x, a.y])).toEqual([[0, 0], [10, 0], [20, 10], [30, 10]]);
    expect(closed).toEqual([false]);
    expect(dep.selectedAnchors.size).toBe(0);
  });

  it('closes a subpath whose two ends are selected', () => {
    const open = new PathBuilder().moveTo(0, 0).lineTo(10, 0).lineTo(10, 10).build();
    const { deps, commits } = setup(open, [0, 2]);
    run(joinAnchorsAction, deps);
    expect(pathToAnchors(commits[0].path).closed).toEqual([true]);
  });

  it('is not applicable to an interior anchor, and needs exactly two', () => {
    const open = new PathBuilder().moveTo(0, 0).lineTo(10, 0).lineTo(10, 10).build();
    expect(joinAnchorsAction.enabled!(setup(open, [0, 1]).deps)).toBe(ActionDisabledReason.NotApplicable);
    expect(joinAnchorsAction.enabled!(setup(open, [0]).deps)).toBe(ActionDisabledReason.SelectionRequired);
  });
});

describe('join availability agrees with its commit', () => {
  it('is off where an extension refuses the reversed origins the commit would carry', () => {
    // Joining the two starts turns one line around.
    const refusesReversal = {
      id: 'no-reverse',
      finishEdit: (_node: unknown, path: unknown, origins?: readonly ({ reversed?: true } | null)[]) =>
        (origins?.some((o) => o?.reversed) ? null : { path }),
    };
    const commits: unknown[] = [];
    const dep = makeEditAnchorsDep({
      editingId: 'p1',
      getEditablePath: () => twoLines(),
      finishEdit: (_id, path, origins) => (refusesReversal.finishEdit(null, path, origins) ? { path, others: [] } : null),
      applyEdit: (...a) => { commits.push(a); },
    });
    dep.setSelectedAnchors([0, 2]);
    expect(joinAnchorsAction.enabled?.({ editAnchors: dep } as never)).toBe(ActionDisabledReason.NotApplicable);
    run(joinAnchorsAction, { editAnchors: dep } as never);
    expect(commits).toEqual([]);
  });
});

describe('an anchor edit the node would store as it is', () => {
  // A spiro solves only through its points' positions, so a handle an edit adds is dropped by storing it.
  const contour = {
    closed: false,
    points: [{ x: 0, y: 0, kind: 'corner' }, { x: 100, y: 100, kind: 'smooth' }, { x: 200, y: 0, kind: 'corner' }] as SpiroPoint[],
  };
  const spiro = () => {
    const { path, representation } = spiroNodeData([contour]);
    const commits: unknown[] = [];
    const dep = makeEditAnchorsDep({
      editingId: 'n',
      extensions: [spiroExtension],
      getNodeShape: () => ({ pose: path, data: { representation } }),
      getEditablePath: () => spiroControlPath([contour]),
      applyEdit: (...a) => { commits.push(a); },
    });
    dep.setSelectedAnchors([1]);
    return { dep, deps: { editAnchors: dep } as never, commits };
  };
  const addHandle = (set: AnchorSet) => {
    set.anchors[0]![1]!.outHandle = { x: 130, y: 100 };
    return true;
  };

  it('is disabled, and commits nothing, under the spiro extension', () => {
    const { dep, deps, commits } = spiro();
    expect(anchorEditWouldChange(deps, addHandle)).toBe(false);
    expect(commitAnchorEdit(dep, 'Add handle', addHandle)).toBe(false);
    expect(commits).toEqual([]);
  });

  it('still counts an edit that moves a point', () => {
    const { deps } = spiro();
    expect(anchorEditWouldChange(deps, (set) => { set.anchors[0]![1]!.y = 120; return true; })).toBe(true);
  });
});

describe('joining a subpath drawn on after a Z', () => {
  /** A closed triangle, then a line drawn from where its `Z` left the pen, (0,0) → (2,0), with no `M` of its own
   *  unless `explicit`, then an open line (100,0) → (2,0). Flat: the triangle 0..2, the line drawn on 3..4, the other 5..6. */
  function closeThenDraw(explicit: boolean): PolygonPath {
    const all = [[PATH_M, 0, 0], [PATH_L, 10, 10], [PATH_L, 0, 10], [PATH_Z], ...(explicit ? [[PATH_M, 0, 0]] : []), [PATH_L, 2, 0], [PATH_M, 100, 0], [PATH_L, 2, 0]];
    return {
      kind: 'polygon', commands: new Uint8Array(all.map(([c]) => c!)), coords: new Float32Array(all.flatMap(([, ...xy]) => xy)),
      fillRule: 'nonzero',
    } as PolygonPath;
  }
  const turnedAfter = (explicit: boolean, selected: number[]) => {
    const { dep } = setup(closeThenDraw(explicit), selected);
    const frame = anchorJoinFrame(dep, selected, {})!;
    return frame.origins.map((o) => o?.reversed === true);
  };
  /** Whether the line drawn on's start, the last point written at (0,0), runs the other way after the join. */
  const startTurned = (selected: number[]) => {
    const { dep } = setup(closeThenDraw(false), selected);
    const { path, origins } = anchorJoinFrame(dep, selected, {})!;
    let last = -1;
    for (let i = 0; i < path.coords.length; i += 2) if (path.coords[i] === 0 && path.coords[i + 1] === 0) last = i >> 1;
    return origins[last]?.reversed === true;
  };

  it('marks its points reversed as it would with an M, where a coincident end merges its only neighbor away', () => {
    for (const selected of [[4, 6], [6, 4]]) expect(turnedAfter(false, selected)).toEqual(turnedAfter(true, selected));
    expect([[4, 6], [6, 4]].some(startTurned)).toBe(true);
  });
});
