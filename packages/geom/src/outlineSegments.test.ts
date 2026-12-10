import { describe, expect, it } from 'vitest';
import { someSegment } from './outlineSegments';
import { pathFromD } from './paths/pathFromD';

describe('someSegment', () => {
  it('walks a whole outline in authored subpath order, an open subpath before a later closed one', () => {
    const path = pathFromD('M0 0 L10 0 M20 0 L30 0 L30 10 Z');
    const seen: number[][] = [];
    someSegment(path, undefined, undefined, (ax, ay, bx, by) => {
      seen.push([ax, ay, bx, by]);
      return false;
    });
    expect(seen).toEqual([[0, 0, 10, 0], [20, 0, 30, 0], [30, 0, 30, 10], [30, 10, 20, 0]]);
  });
});
