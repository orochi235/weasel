import { describe, expect, it } from 'vitest';
import { cornerSpecAt, pathFromD, type PolygonPath } from '@weasel-js/geom';
import { withCornerRadii } from './cornerRadii';

describe('withCornerRadii', () => {
  it('keeps the radius asked of a corner named by the end of a line closing back onto it', () => {
    const p = pathFromD('M 0 0 L 100 0 L 100 100 L 0 100 L 0 0 Z') as PolygonPath;
    const out = withCornerRadii(p, [{ index: 4, shape: 'round', radius: 10 }], 'round');
    expect(cornerSpecAt(out, 4)).toEqual({ shape: 'round', radius: 10 });
  });
});
