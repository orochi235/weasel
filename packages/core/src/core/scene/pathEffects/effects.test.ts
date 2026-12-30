import { describe, expect, it } from 'vitest';
import { rectPath } from '@weasel-js/geom';
import { createPathEffectDerivations, pathEffectNode } from './derive';
import { effectParts, pathEffectFault, type PathEffect } from './effects';
import { asNodeId } from '../types';
import type { EffectSource } from './source';

const source = (x: number): EffectSource => ({ world: rectPath(x, 0, 10, 10) }) as EffectSource;

describe('a path effect of a kind this build does not know', () => {
  // A document saved by a later build with a kind added. `blend`, renamed `tween`, reads as `tween`.
  const unknown = { kind: 'smear', steps: 2 } as unknown as PathEffect;

  it('paints nothing', () => {
    expect(effectParts(unknown, [source(0), source(50)])).toBeNull();
  });

  it('derives no path or pose rather than throwing', () => {
    const fx = createPathEffectDerivations((dep) => source((dep.pose as { x: number }).x));
    const node = { data: { pathEffect: unknown } };
    const deps = [0, 50].map((x) => ({ node: {}, pose: { x }, path: null, inherited: undefined }) as never);
    expect(fx.derivePath(node, deps)).toBeNull();
    expect(fx.derivePose(node, deps)).toBeNull();
  });
});

it('validates the earlier name of a tween', () => {
  expect(pathEffectFault({ kind: 'blend', steps: 2 }, 2)).toBeNull();
});

it('validates an unlimited repeat count', () => {
  expect(pathEffectFault({ kind: 'repeatAlong', spacing: 8, count: Infinity }, 2)).toBeNull();
});

it('rejects unused sources when building a live effect', () => {
  const fx = createPathEffectDerivations(() => source(0));
  expect(() => pathEffectNode({ kind: 'roughen', size: 3 }, ['a', 'b'].map(asNodeId), 'main', fx)).toThrow(/roughen/);
});

it('paints each repeat copy in source part order', () => {
  const fill = { paint: { kind: 'solid', color: '#000' } } as const;
  const shape = { ...source(0), parts: [{ path: rectPath(0, 0, 10, 10), fill }, { path: rectPath(8, 0, 2, 10) }] };
  const spine = { ...source(0), world: rectPath(0, 0, 30, 10) };
  const effect = { kind: 'repeatAlong', count: 2, spacing: 5 } as const;
  expect(effectParts(effect, [shape, spine])?.map((part) => part.fill)).toEqual([fill, undefined, fill, undefined]);
});
