import { describe, expect, it } from 'vitest';
import { GroupState } from '../state/GroupState';
import type { DrawContext } from './drawContext';
import { foldColor, foldColorInto } from './foldColor';

describe('folding group alpha into a solid', () => {
  it('clamps authored alpha past 1 before group alpha, as the shader does', () => {
    const state = new GroupState();
    state.push({ alpha: 0.5 });
    const ctx = { state } as unknown as DrawContext;
    expect(foldColor(ctx, 1, 0, 0, 1.5)[3]).toBe(0.5);
    expect(foldColorInto(ctx, 1, 0, 0, 1.5, [0, 0, 0, 0])[3]).toBe(0.5);
  });
});
