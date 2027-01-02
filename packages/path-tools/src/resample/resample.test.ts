import { describe, expect, it, vi } from 'vitest';
import { PathBuilder, pathToAnchors, type PolygonPath } from '@weasel-js/geom';
import { ActionDisabledReason, type ActionDeps, type ImmediateInvoker } from '@weasel-js/routing';
import { asNodeId } from '@weasel-js/core';
import type { Op } from '@weasel-js/history';
import { RESAMPLE_PARAMS, resamplePathAction } from './resample';

/** One selected node storing a 100-unit square as its pose. */
function setup(
  pose = new PathBuilder().moveTo(0, 0).lineTo(100, 0).lineTo(100, 100).lineTo(0, 100).close().build(),
  data: object = {},
) {
  const node = { id: asNodeId('a'), kind: 'mark', layer: 'main', parent: null, data, pose };
  const scene = {
    overrides: { read: () => undefined },
    get: (id: string) => (id === 'a' ? node : undefined),
    childrenOf: () => [],
    roots: [node.id],
    applyBatch: vi.fn(),
  };
  const selection = { get: () => ['a'], set: vi.fn() };
  const batches: Array<{ ops: Op[]; label: string }> = [];
  const applyOps = vi.fn((ops: Op[], label: string) => { batches.push({ ops, label }); });
  return { deps: { scene, operands: selection, applyOps } as unknown as ActionDeps, batches };
}

const run = (resamplePathAction.invoker as ImmediateInvoker).run;
/** The anchor count of the pose the one batch sets. */
const committedCount = (batches: Array<{ ops: Op[] }>) => {
  const op = batches[0].ops[0] as unknown as { args: { to: unknown } };
  return pathToAnchors(op.args.to as PolygonPath).anchors[0].length;
};

describe('resamplePathAction', () => {
  it('commits one entry at the count its params give', () => {
    const { deps, batches } = setup();
    // Every corner is held, so a count of 8 adds one anchor to each side.
    run(deps, { count: 8, keepCorners: true });
    expect(batches).toHaveLength(1);
    expect(batches[0].label).toBe('Resample');
    expect(committedCount(batches)).toBe(8);
  });

  it('declines a path whose live derivation would replace the authored edit', () => {
    const { deps, batches } = setup();
    const node = deps.scene!.get(asNodeId('a'))!;
    Object.assign(node, { derivePose: () => node.pose });
    expect(resamplePathAction.enabled!(deps, undefined, undefined, { count: 8 })).toBe(ActionDisabledReason.SelectionRequired);
    run(deps, { count: 8 });
    expect(batches).toHaveLength(0);
  });

  it('lets spacing override count', () => {
    const { deps, batches } = setup();
    run(deps, { count: 8, spacing: 20 });
    expect(committedCount(batches)).toBe(20);
  });

  it('samples stroke widths at the redistributed anchors', () => {
    const pose = new PathBuilder().moveTo(0, 0).lineTo(20, 0).lineTo(100, 0).build();
    const { deps, batches } = setup(pose, { stroke: { width: 2, vertexWidths: [2, 10, 2] } });
    run(deps, { count: 3, keepCorners: false });
    const data = (batches[0].ops[1] as unknown as { args: { to: { stroke: { vertexWidths: number[] } } } }).args.to;
    expect(data.stroke.vertexWidths).toEqual([2, 7, 2]);
  });

  it('declares a form for every param it reads', () => {
    expect(resamplePathAction.params).toBe(RESAMPLE_PARAMS);
    expect(Object.keys(RESAMPLE_PARAMS.children).sort()).toEqual(['count', 'keepCorners', 'spacing', 'tolerance']);
  });

  describe('on a node made by the Polygon tool', () => {
    const generator = { kind: 'polygon', sides: 4, rotation: 0 };

    it('makes no edit and is disabled when the resample leaves every anchor where it is', () => {
      const { deps, batches } = setup(undefined, { generator });
      expect(resamplePathAction.enabled!(deps, undefined, undefined, {})).toBe(ActionDisabledReason.NotApplicable);
      run(deps, {});
      expect(batches).toHaveLength(0);
    });

    it('commits, dropping the generator, at a count that adds anchors', () => {
      const { deps, batches } = setup(undefined, { generator });
      expect(resamplePathAction.enabled!(deps, undefined, undefined, { count: 8 })).toBe(true);
      run(deps, { count: 8 });
      expect(committedCount(batches)).toBe(8);
      const data = batches[0].ops.find((op) => op.name === 'setData') as unknown as { args: { to: object } } | undefined;
      expect(data?.args.to).not.toHaveProperty('generator');
    });
  });

  it('asks for a selection when no path is selected', () => {
    const { deps } = setup();
    const none = { ...deps, operands: { get: () => [], set: () => {} } } as unknown as ActionDeps;
    expect(resamplePathAction.enabled!(none, undefined, undefined, {})).toBe(ActionDisabledReason.SelectionRequired);
  });
});
