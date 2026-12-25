import { describe, expect, it } from 'vitest';
import { PATH_C, PATH_L } from '@weasel-js/geom';
import { tessellate } from '@weasel-js/geom/tessellate';
import { expandAnchorColors } from './vertexColors';

describe('expandAnchorColors', () => {
  it('colors a path\'s implicit start, before its first curve, as its first anchor', () => {
    const mesh = tessellate({
      kind: 'polygon', commands: Uint8Array.of(PATH_C, PATH_L), coords: Float32Array.of(0, 50, 50, 50, 50, 0, 100, 0), fillRule: 'nonzero',
    });
    const colors = expandAnchorColors([1, 0, 0, 1, 0, 0, 1, 1], mesh);
    expect(colors.every(Number.isFinite)).toBe(true);
    expect(colors.slice(0, 4)).toEqual(Float32Array.of(1, 0, 0, 1));
  });

  it('reads an anchor past the array, or one with an entry that is not finite, as white: the plain paint, never NaN', () => {
    // Three vertices: on anchor 0, halfway from anchor 0 to anchor 1 (past a one-anchor array), and on anchor 2.
    const mesh = {
      anchorA: Uint32Array.of(0, 0, 2), anchorB: Uint32Array.of(0, 1, 2), anchorT: Float32Array.of(0, 0.5, 0),
    };
    expect(Array.from(expandAnchorColors([0, 0, 0, 1], mesh))).toEqual([0, 0, 0, 1, 0.5, 0.5, 0.5, 1, 1, 1, 1, 1]);
    const holed = expandAnchorColors([0, 0, 0, 1, Number.NaN, 0, 0, 1, 0, 1, 0, 1], mesh);
    expect(Array.from(holed)).toEqual([0, 0, 0, 1, 0.5, 0.5, 0.5, 1, 0, 1, 0, 1]);
  });
});
