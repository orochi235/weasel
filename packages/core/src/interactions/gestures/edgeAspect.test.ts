import { describe, expect, it } from 'vitest';
import { edgeAspect } from './resizeHandles';

describe('edgeAspect', () => {
  it('keeps a box stored flipped flipped on the axis an edge drag leaves free', () => {
    const origin = { x: 100, y: 0, width: -100, height: 50 };
    const out = edgeAspect({ ...origin, height: 100 }, origin, { x: 'free', y: 'min' });
    expect(out.width).toBe(-200);
    expect(out.x + out.width / 2).toBe(origin.x + origin.width / 2);
  });

  it('keeps a box stored flipped on y flipped when a side edge drives it', () => {
    const origin = { x: 0, y: 50, width: 100, height: -50 };
    const out = edgeAspect({ ...origin, width: 200 }, origin, { x: 'min', y: 'free' });
    expect(out.height).toBe(-100);
  });
});
