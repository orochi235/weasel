import { describe, it, expect } from 'vitest';
import type { InvocationCtx } from '@weasel-js/routing';
import type { NodeId } from '@weasel-js/core';
import { insertAction } from './action';
import { insertShape } from './shape';

describe('insertShape — a line drawn from its center', () => {
  it('has the box its two ends span', () => {
    const { bounds, extras } = insertShape({ kind: 'line' }, { shaped: { start: { x: 0, y: 0 }, current: { x: 10, y: 4 } }, altHeld: true }, null, 0);
    expect(extras).toMatchObject({ a: { x: -10, y: -4 }, b: { x: 10, y: 4 } });
    expect(bounds).toEqual({ x: -10, y: -4, width: 20, height: 8 });
  });

  it('previews its anchor dot at the press, not at the mirrored end', () => {
    const ctx = (x: number, y: number): InvocationCtx => ({
      world: { x, y }, screen: { x, y }, modifiers: { alt: true, ctrl: false, meta: false, shift: false },
      deps: { insert: { commit: () => 'n' as NodeId } },
    });
    if (insertAction.invoker?.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
    const h = insertAction.invoker.start(ctx(100, 100), { params: { kind: 'line' } });
    h.onMove?.(ctx(140, 100));
    expect(h.overlay?.()).toMatchObject({ bounds: { x: 60, y: 100, width: 80 }, anchorPoint: { x: 100, y: 100 } });
  });
});
