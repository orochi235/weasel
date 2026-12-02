import { describe, expect, it } from 'vitest';
import { createLoupeAim } from './aim';

describe('createLoupeAim', () => {
  it('answers a pinned aim as a copy of the point the surface gives', () => {
    const scratch = { x: 0, y: 0 };
    const aim = createLoupeAim(
      {
        worldAt: (p) => ({ x: p.x, y: p.y }),
        pointFor: (w) => Object.assign(scratch, w),
      } as Parameters<typeof createLoupeAim>[0],
      'follow',
    );
    aim.pin({ x: 5, y: 6 });
    const got = aim.now();
    expect(got).not.toBe(scratch);
    scratch.x = 99;
    expect(got).toEqual({ x: 5, y: 6 });
  });
});
