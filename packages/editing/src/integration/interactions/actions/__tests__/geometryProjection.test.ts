/**
 * Focused unit test for the opt-in `geometryProjection` seam.
 *
 * Drives the real `nudgeRightAction` over a stub scene with a setData-capable
 * adapter and asserts the two halves of the opt-in contract:
 *   - dep present  → the node's `data.path` is rewritten by the consumer
 *     transform (a committed `setData` op runs through the adapter).
 *   - dep absent   → `data` is left untouched and no `setData` op is emitted.
 */

import { IDENTITY_POSE_COMPOSITION } from '@weasel-js/core/engine';
import { describe, it, expect } from 'vitest';
import type { Affine, Path } from '@weasel-js/geom';
import { transformPath, rectPath, boundsOfPath } from '@weasel-js/geom';
import type { ImmediateInvoker } from '@weasel-js/routing';
import type { Op } from '@weasel-js/history';
import { nudgeRightAction } from '@weasel-js/editing';

function setup(path: Path) {
  const b = boundsOfPath(path);
  const pose = { x: b.x, y: b.y, width: b.width, height: b.height };
  const poses = new Map<string, unknown>([['n', pose]]);
  const datas = new Map<string, { path: Path }>([['n', { path }]]);
  const scene = {
    get: (id: string) => poses.has(id)
      ? { pose: poses.get(id), data: datas.get(id), kind: 'mark', layer: 'default', parent: null }
      : undefined,
    setPose: (id: string, p: unknown) => poses.set(id, p),
    renderOrder: () => ['n'], childrenOf: () => [], roots: ['n'],
    composition: IDENTITY_POSE_COMPOSITION,
    overrides: { read: () => undefined },
  };
  const adapter = {
    setPose: (id: string, p: unknown) => poses.set(id, p),
    setData: (id: string, d: { path: Path }) => datas.set(id, d),
  };
  const applyOps = (ops: Op[]) => { for (const op of ops) op.apply(adapter); };
  return { scene, datas, applyOps };
}

describe('geometryProjection seam', () => {
  it('rewrites data.path via the consumer transform when the dep is present', () => {
    const path = rectPath(0, 0, 10, 10);
    const { scene, datas, applyOps } = setup(path);
    const geometryProjection = {
      transform: (node: { data: { path: Path } }, m: Affine) => ({ ...node.data, path: transformPath(node.data.path, m) }),
    };
    (nudgeRightAction.invoker as ImmediateInvoker).run(
      { operands: { get: () => ['n'] }, scene, applyOps, geometryProjection } as never,
      { magnitude: 'small' },
    );
    expect(boundsOfPath(datas.get('n')!.path).x).toBeCloseTo(1, 6);
  });

  it('hands the transform the stored pose before and after', () => {
    const { scene, applyOps } = setup(rectPath(0, 0, 10, 10));
    const changes: unknown[] = [];
    const geometryProjection = {
      transform: (_node: unknown, _m: Affine, change: unknown) => { changes.push(change); return null; },
    };
    (nudgeRightAction.invoker as ImmediateInvoker).run(
      { operands: { get: () => ['n'] }, scene, applyOps, geometryProjection } as never,
      { magnitude: 'small' },
    );
    expect(changes).toEqual([{
      from: { x: 0, y: 0, width: 10, height: 10 },
      to: { x: 1, y: 0, width: 10, height: 10 },
    }]);
  });

  it('leaves data.path untouched when the dep is absent', () => {
    const path = rectPath(0, 0, 10, 10);
    const { scene, datas, applyOps } = setup(path);
    (nudgeRightAction.invoker as ImmediateInvoker).run(
      { operands: { get: () => ['n'] }, scene, applyOps } as never,
      { magnitude: 'small' },
    );
    expect(datas.get('n')!.path).toBe(path);
  });
});
