import { describe, expect, it } from 'vitest';
import { createLoupeAim } from './aim';

describe('createLoupeAim', () => {
  it('answers a pinned aim as a copy of the point the surface gives', () => {
    const scratch = { x: 0, y: 0 };
    const aim = createLoupeAim(
      {
        content: {
          worldAt: (p) => ({ x: p.x, y: p.y }),
          pointFor: (w) => Object.assign(scratch, w),
        },
      } as Parameters<typeof createLoupeAim>[0],
      'follow',
    );
    aim.pin({ x: 5, y: 6 });
    const got = aim.now();
    expect(got).not.toBe(scratch);
    scratch.x = 99;
    expect(got).toEqual({ x: 5, y: 6 });
  });

  it('aims at the lens center under Glass, follows nothing there, and keeps that point on leaving it', () => {
    let lens = { x: 0, y: 0, width: 100, height: 60 };
    const aim = createLoupeAim({ lens: () => lens } as Parameters<typeof createLoupeAim>[0], 'follow');
    aim.follow({ x: 5, y: 5 });
    expect(aim.setMode('glass')).toBe(true);
    expect(aim.now()).toEqual({ x: 50, y: 30 });
    expect(aim.follow({ x: 1, y: 1 })).toBe(false);
    lens = { x: 100, y: 0, width: 100, height: 60 };
    expect(aim.now()).toEqual({ x: 150, y: 30 });
    aim.setMode('pinned');
    lens = { x: 0, y: 0, width: 10, height: 10 };
    expect(aim.now()).toEqual({ x: 150, y: 30 });
    aim.setMode('follow');
    expect(aim.now()).toEqual({ x: 150, y: 30 });
  });
});
