import { describe, expect, it } from 'vitest';
import { multiTouchGeometry } from './multiTouch';

describe('multiTouchGeometry', () => {
  it('counts every finger in the centroid, and the first two alone in the spread', () => {
    expect(multiTouchGeometry([{ x: 0, y: 0 }, { x: 12, y: 0 }, { x: 12, y: 0 }]))
      .toEqual({ centroid: { x: 8, y: 0 }, spread: 12, angle: 0 });
  });
});
