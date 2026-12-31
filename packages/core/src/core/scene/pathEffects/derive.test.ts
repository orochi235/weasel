import { describe, expect, it } from 'vitest';
import { rectPath } from '@weasel-js/geom';
import { bumpNodeMemoGeneration } from '../nodeState/nodeMemo';
import { createPathEffectDerivations } from './derive';
import type { PathEffect } from './effects';
import type { EffectSource } from './source';

describe('createPathEffectDerivations', () => {
  it('derives again once the node-memo generation moves, as a painter change moves it', () => {
    let shift = 0;
    const fx = createPathEffectDerivations((dep) =>
      ({ world: rectPath((dep.pose as { x: number }).x + shift, 0, 10, 10), fill: null, stroke: null }) as EffectSource);
    const node = { data: { pathEffect: { kind: 'tween', steps: 1 } as PathEffect } };
    const deps = [0, 50].map((x) => ({ node: {}, pose: { x }, path: null, inherited: undefined }) as never);
    expect(fx.derivePose(node, deps)!.x).toBe(25);
    shift = 100;
    bumpNodeMemoGeneration();
    expect(fx.derivePose(node, deps)!.x).toBe(125);
  });

  it('derives again when a source changes layer or children, for its path and its pose', () => {
    const fx = createPathEffectDerivations((dep) => {
      const wide = dep.node.layer === 'top' ? 40 : 10;
      const tall = 10 + 10 * (dep.children?.length ?? 0);
      return { world: rectPath(0, 0, wide, tall), fill: null, stroke: null } as EffectSource;
    });
    const node = { data: { pathEffect: { kind: 'tween', steps: 1 } as PathEffect } };
    const source = { layer: 'base', data: {} };
    let kids: unknown[] = [];
    const dep = { node: source, pose: { x: 0 }, path: null, inherited: undefined, get children() { return kids; } };
    const deps = [dep, dep] as never;
    expect(fx.derivePose(node, deps)!.width).toBeCloseTo(10);
    source.layer = 'top';
    expect(fx.derivePose(node, deps)!.width).toBeCloseTo(40);
    expect(fx.derivePath(node, deps)).not.toBeNull();
    kids = [{ node: {}, pose: {} }];
    expect(fx.derivePose(node, deps)!.height).toBeCloseTo(20);
    source.layer = 'base';
    expect(fx.derivePath(node, deps)).not.toBe(null);
    expect(fx.derivePose(node, deps)!.width).toBeCloseTo(10);
  });
});

