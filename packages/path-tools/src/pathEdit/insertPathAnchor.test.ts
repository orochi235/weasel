import { describe, expect, it } from 'vitest';
import {
  cubicPointAt, nearestSegmentT, PathBuilder, pathToAnchors, spiroControlPath, type PolygonPath, type SpiroPoint,
} from '@weasel-js/geom';
import { ActionDisabledReason, type ActionDeps, type ImmediateInvoker } from '@weasel-js/routing';
import { spiroNodeData } from '../spiro/spiroShape';
import { spiroExtension } from '../spiro/spiroRepresentation';
import { createEditAnchorsDepForTests as makeDep } from '@weasel-js/core/test-seams';
import { insertPathAnchorAction } from './insertPathAnchor';
import { deleteAnchorsAction } from './anchorEditing';

function line(): PolygonPath {
  const b = new PathBuilder();
  b.moveTo(0, 0);
  b.lineTo(100, 0);
  b.lineTo(100, 100);
  return b.build();
}

/** A path in edit mode whose extensions refuse every edit. */
function refusing(selected: number[] = []) {
  let commits = 0;
  const selections: number[][] = [];
  const dep = makeDep({
    editingId: 'p1',
    getEditablePath: () => line(),
    finishEdit: () => null,
    applyEdit: () => { commits++; },
    selectedAnchors: new Set(selected),
    setSelectedAnchors: (next) => { selections.push([...next]); },
  });
  const view = { get: () => ({ x: 0, y: 0, scale: { x: 1, y: 1 } }) };
  return { deps: { editAnchors: dep, view } as unknown as ActionDeps, selections, commits: () => commits };
}

/** The same path, with no extension in the way. */
function accepting() {
  const commits: { path: PolygonPath; anchors: number[] }[] = [];
  const dep = makeDep({
    editingId: 'p1',
    getEditablePath: () => line(),
    applyEdit: (_id, path, _label, _origins, _select, anchors) => { commits.push({ path: path as PolygonPath, anchors: [...(anchors ?? [])] }); },
  });
  const view = { get: () => ({ x: 0, y: 0, scale: { x: 1, y: 1 } }) };
  return { deps: { editAnchors: dep, view } as unknown as ActionDeps, commits };
}

describe('insert anchor asks what a click would insert, for enabled and run alike', () => {
  it('is off where an extension refuses the split', () => {
    expect(insertPathAnchorAction.enabled?.(refusing().deps, { x: 50, y: 0 })).toBe(ActionDisabledReason.NotApplicable);
    expect(insertPathAnchorAction.enabled?.(accepting().deps, { x: 50, y: 0 })).toBe(true);
  });

  it('is off with no point, and its run inserts nothing without one', () => {
    const { deps, commits } = accepting();
    expect(insertPathAnchorAction.enabled?.(deps)).toBe(ActionDisabledReason.NotApplicable);
    (insertPathAnchorAction.invoker as ImmediateInvoker).run(deps, {});
    expect(commits).toEqual([]);
  });

  describe('on a spiro curve', () => {
    // A bowed curve close to the circle through its three points: centered on (100, 0), radius 100.
    const contour = {
      closed: false,
      points: [{ x: 0, y: 0, kind: 'corner' }, { x: 100, y: 100, kind: 'smooth' }, { x: 200, y: 0, kind: 'corner' }] as SpiroPoint[],
    };
    const spiro = () => {
      const { path, representation } = spiroNodeData([contour]);
      const commits: PolygonPath[] = [];
      const dep = makeDep({
        editingId: 'n',
        extensions: [spiroExtension],
        getNodeShape: () => ({ pose: path, data: { representation } }),
        getOutlinePath: () => path,
        getEditablePath: () => spiroControlPath([contour]),
        applyEdit: (_id, p) => { commits.push(p as PolygonPath); },
      });
      const view = { get: () => ({ x: 0, y: 0, scale: { x: 1, y: 1 } }) };
      return { deps: { editAnchors: dep, view } as unknown as ActionDeps, path, commits };
    };

    it('inserts at a click on the drawn curve away from its control polygon', () => {
      const { deps, path, commits } = spiro();
      const set = pathToAnchors(path);
      const hit = nearestSegmentT(set.anchors, 29.3, 70.7, set.closed)!;
      const on = set.anchors[hit.sub]!;
      const a = on[hit.segIdx]!, b = on[hit.segIdx + 1]!;
      const p = cubicPointAt(a, a.outHandle ?? a, b.inHandle ?? b, b, hit.t);
      expect(insertPathAnchorAction.enabled?.(deps, p)).toBe(true);
      (insertPathAnchorAction.invoker as ImmediateInvoker).run(deps, { world: p });
      expect(pathToAnchors(commits[0]!).anchors[0]!.length).toBe(4);
    });

    it('is off at a click on the control polygon away from the curve', () => {
      expect(insertPathAnchorAction.enabled?.(spiro().deps, { x: 50, y: 50 })).toBe(ActionDisabledReason.NotApplicable);
    });
  });
});

describe('an anchor edit its extensions refuse', () => {
  it('leaves the selection alone when the insert does not commit', () => {
    const { deps, selections } = refusing();
    (insertPathAnchorAction.invoker as ImmediateInvoker).run(deps, { world: { x: 50, y: 0 } });
    expect(selections).toEqual([]);
  });

  it('leaves the selection alone when the delete does not commit', () => {
    const { deps, selections, commits } = refusing([1]);
    (deleteAnchorsAction.invoker as ImmediateInvoker).run(deps, {});
    expect(commits()).toBe(0);
    expect(selections).toEqual([]);
  });
});

it('uses the anchor radius to exclude endpoints when segment reach is wider', () => {
  const { deps } = accepting();
  const configured = {
    ...deps,
    kitSettings: { get: (key: string) => key === 'targets.segmentHitPx' ? 16 : 8 },
  } as unknown as ActionDeps;
  expect(insertPathAnchorAction.enabled?.(configured, { x: 10, y: 0 })).toBe(true);
  expect(insertPathAnchorAction.enabled?.(configured, { x: 6, y: 0 })).not.toBe(true);
});
