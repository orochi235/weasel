import { describe, it, expect } from 'vitest';
import {
  pathfinderUnionAction,
  pathfinderSubtractAction,
  pathfinderIntersectAction,
  pathfinderExcludeAction,
  pathfinderDivideAction,
  pathfinderCropAction,
  pathfinderTrimAction,
  pathfinderMergeAction,
} from './action';
import { asNodeId } from '@weasel-js/core/engine';
import { pathFromD, pathContainsPoint, type Path } from '@weasel-js/geom';
import { ActionDisabledReason } from '@weasel-js/routing';
import type { ImmediateInvoker } from '@weasel-js/routing';
import { rootsTreeForTests as rootsTree } from '@weasel-js/core/test-seams';
import { type BooleansAdapter } from '../../booleans';

function runDescriptor(action: typeof pathfinderUnionAction, adapter: BooleansAdapter) {
  (action.invoker as ImmediateInvoker).run({ booleansAdapter: adapter });
}

describe('pathfinderUnionAction descriptor', () => {
  it('invoker.run no-ops when booleansAdapter dep is missing', () => {
    expect(() => {
      (pathfinderUnionAction.invoker as ImmediateInvoker).run({});
    }).not.toThrow();
  });
});

describe('pathfinder descriptors (all of them)', () => {
  const all = [
    pathfinderUnionAction,
    pathfinderSubtractAction,
    pathfinderIntersectAction,
    pathfinderExcludeAction,
    pathfinderDivideAction,
    pathfinderCropAction,
    pathfinderTrimAction,
    pathfinderMergeAction,
  ];

  it('all have unique ids matching pathfinder.* pattern', () => {
    const ids = all.map((a) => a.id);
    expect(ids.sort()).toEqual([
      'pathfinder.crop',
      'pathfinder.divide',
      'pathfinder.exclude',
      'pathfinder.intersect',
      'pathfinder.merge',
      'pathfinder.subtract',
      'pathfinder.trim',
      'pathfinder.union',
    ]);
    expect(new Set(ids).size).toBe(8);
  });

  it('all belong to group "pathfinder"', () => {
    for (const a of all) expect(a.group).toBe('pathfinder');
  });

  it('all have an icon', () => {
    for (const a of all) expect(a.icon).toBeDefined();
  });

  it('all have no defaultBinding', () => {
    for (const a of all) expect(a.defaultBinding).toBeUndefined();
  });

  it('all have timing "immediate"', () => {
    for (const a of all) expect(a.invoker?.timing).toBe('immediate');
  });

  it('all return SelectionRequired from enabled()', () => {
    for (const a of all) expect(a.enabled!()).toBe(ActionDisabledReason.SelectionRequired);
  });
});


describe('pathfinder enabled', () => {
  it('is off while fewer than two of the selected give an operand', () => {
    const adapter = {
      ...rootsTree(),
      getSelection: () => [asNodeId('box'), asNodeId('group')],
      getWorldPath: (id: string) => (id === 'box' ? { kind: 'rect', x: 0, y: 0, width: 10, height: 10 } as Path : undefined),
      compareZ: () => 0,
      createPathNode: () => ({ id: 'new' }),
      applyOps: () => {},
    } as BooleansAdapter;
    const selection = { get: () => ['box', 'group'] };
    expect(pathfinderUnionAction.enabled!({ operands: selection, booleansAdapter: adapter } as never)).toBe(ActionDisabledReason.NotApplicable);
    expect(pathfinderUnionAction.enabled!({
      operands: selection, booleansAdapter: { ...adapter, getWorldPath: () => ({ kind: 'rect', x: 0, y: 0, width: 10, height: 10 }) },
    } as never)).toBe(true);
  });
});

describe('pathfinder enabled reads the operands run acts on', () => {
  it("answers from the adapter's selection where it differs from the operands dep", () => {
    const rect = { kind: 'rect', x: 0, y: 0, width: 10, height: 10 } as Path;
    const adapter = {
      ...rootsTree(),
      getSelection: () => [asNodeId('a'), asNodeId('b')],
      getWorldPath: () => rect,
      compareZ: () => 0,
      createPathNode: () => ({ id: 'new' }),
      applyOps: () => {},
    } as BooleansAdapter;
    expect(pathfinderUnionAction.enabled!({ operands: { get: () => ['a'] }, booleansAdapter: adapter } as never)).toBe(true);
    const one = { ...adapter, getSelection: () => [asNodeId('a')] };
    expect(pathfinderUnionAction.enabled!({ operands: { get: () => ['a', 'b'] }, booleansAdapter: one } as never))
      .toBe(ActionDisabledReason.SelectionRequired);
  });
});

describe('Pathfinder actions and strokes', () => {
  it('reads an unfilled stroked line as its stroke, so Minus Front cuts a slot', () => {
    const paths: Record<string, Path> = {
      box: { kind: 'rect', x: 0, y: 0, width: 100, height: 100 },
      line: pathFromD('M-20 50 L120 50'),
    };
    const made: Path[] = [];
    const adapter: BooleansAdapter = {
      ...rootsTree(),
      getSelection: () => [asNodeId('box'), asNodeId('line')],
      getWorldPath: (id) => paths[id],
      getPaint: (id) => (id === 'line'
        ? { fill: null, stroke: { paint: { color: '#000' }, width: 10 } }
        : { fill: { paint: { color: '#888' } }, stroke: { paint: { color: '#000' }, width: 10 } }),
      compareZ: (a, b) => (a === 'box' ? -1 : 1) - (b === 'box' ? -1 : 1),
      createPathNode: (path) => { made.push(path); return { id: 'new' }; },
      applyOps: () => {},
    };
    runDescriptor(pathfinderSubtractAction, adapter);
    expect(pathContainsPoint(made[0]!, 50, 50)).toBe(false);
    expect(pathContainsPoint(made[0]!, 50, 40)).toBe(true);
    // The filled box's own stroke is not part of its shape.
    expect(pathContainsPoint(made[0]!, -3, 20)).toBe(false);
  });
});

describe('pathfinder enabled asks what run would do', () => {
  const square = (x: number): Path => ({ kind: 'rect', x, y: 0, width: 10, height: 10 } as Path);
  const adapterOver = (paths: Record<string, Path>): BooleansAdapter => ({
    ...rootsTree(),
    getSelection: () => Object.keys(paths).map(asNodeId),
    getWorldPath: (id) => paths[id],
    compareZ: (a, b) => a.localeCompare(b),
    createPathNode: () => ({ id: 'new' }),
    applyOps: () => {},
  });

  it('is not applicable where the operation would make nothing', () => {
    const apart = adapterOver({ a: square(0), b: square(100) });
    expect(pathfinderIntersectAction.enabled!({ booleansAdapter: apart } as never)).toBe(ActionDisabledReason.NotApplicable);
    expect(pathfinderUnionAction.enabled!({ booleansAdapter: apart } as never)).toBe(true);
  });

  it('is locked, and run changes nothing, while an operand is locked', () => {
    const adapter = adapterOver({ a: square(0), b: square(5) });
    let applied = 0;
    adapter.applyOps = () => { applied++; };
    const scene = { isLocked: (id: string) => id === 'a', removalClosure: (ids: string[]) => ids };
    expect(pathfinderUnionAction.enabled!({ booleansAdapter: adapter, scene } as never)).toBe(ActionDisabledReason.Locked);
    (pathfinderUnionAction.invoker as ImmediateInvoker).run({ booleansAdapter: adapter, scene } as never);
    expect(applied).toBe(0);
  });

  it('is locked, and run changes nothing, while removing an operand would remove a locked dependent', () => {
    const adapter = adapterOver({ a: square(0), b: square(5) });
    let applied = 0;
    adapter.applyOps = () => { applied++; };
    // `fx` derives from `a`, so deleting `a` removes it too.
    const scene = {
      isLocked: (id: string) => id === 'fx',
      removalClosure: (ids: string[]) => (ids.includes('a') ? [...ids, 'fx'] : ids),
    };
    expect(pathfinderUnionAction.enabled!({ booleansAdapter: adapter, scene } as never)).toBe(ActionDisabledReason.Locked);
    (pathfinderUnionAction.invoker as ImmediateInvoker).run({ booleansAdapter: adapter, scene } as never);
    expect(applied).toBe(0);
  });
});
