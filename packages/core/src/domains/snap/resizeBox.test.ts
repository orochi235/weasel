import { describe, expect, it } from 'vitest';
import { lockedResizeProbes, resizedBox, resizeProbes, resizeSides, resizeSubject } from './resizeBox';

const BOX = { x: 0, y: 0, width: 100, height: 40 };

/** `BOX` turned by `angle` about the origin. */
const turned = (angle: number) => {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return { bounds: BOX, toWorld: (p: { x: number; y: number }) => ({ x: p.x * c - p.y * s, y: p.x * s + p.y * c }) };
};

const rounded = (sides: ReturnType<typeof resizeSides>) =>
  sides.map(({ axis, side, rate }) => [axis, side, +rate.x.toFixed(6) + 0, +rate.y.toFixed(6) + 0]);

describe('resizeSides', () => {
  it('moves the dragged side of an unturned box one for one', () => {
    const s = resizeSubject({ bounds: BOX }, { x: 'min', y: 'free' });
    expect(rounded(resizeSides(s, { x: 0, y: 0 }))).toEqual([['x', 'max', 1, 0]]);
  });

  it('moves the pinned side once the drag flips the box past it', () => {
    const s = resizeSubject({ bounds: BOX }, { x: 'min', y: 'min' });
    expect(rounded(resizeSides(s, { x: -150, y: 0 }))).toEqual([['x', 'min', 1, 0], ['y', 'max', 0, 1]]);
  });

  it('moves a quarter-turned box\'s sides along the other world axis', () => {
    // Local x runs down world y: the dragged east side is the extent's bottom.
    const s = resizeSubject(turned(Math.PI / 2), { x: 'min', y: 'free' });
    expect(rounded(resizeSides(s, { x: 0, y: 0 }))).toEqual([['y', 'max', 0, 1]]);
  });

  it('moves the sides held by every corner a turned corner drag carries, each at its own rate', () => {
    // At 30°, the dragged bottom-right corner holds the bottom side; the
    // top-right corner, moving along local x, the right side; the bottom-left,
    // moving along local y, the left side. The pinned top-left holds the top.
    const c = Math.cos(Math.PI / 6);
    const s = Math.sin(Math.PI / 6);
    const sides = rounded(resizeSides(resizeSubject(turned(Math.PI / 6), { x: 'min', y: 'min' }), { x: 0, y: 0 }));
    const r = (v: number) => +v.toFixed(6);
    expect(sides).toEqual([
      ['x', 'min', r(s * s), r(-s * c)],
      ['x', 'max', r(c * c), r(c * s)],
      ['y', 'max', 0, 1],
    ]);
  });
});

describe('an aspect-locked edge drag', () => {
  const EAST = { x: 'min', y: 'free' } as const;
  const box = (b: { x: number; y: number; width: number; height: number }) =>
    ({ x: +b.x.toFixed(6) + 0, y: +b.y.toFixed(6) + 0, width: +b.width.toFixed(6) + 0, height: +b.height.toFixed(6) + 0 });

  it('scales the free axis about the start box\'s center, and moves its sides', () => {
    const s = resizeSubject({ bounds: BOX }, EAST);
    expect(box(resizedBox(s, { x: 20, y: 0 }, true))).toEqual({ x: 0, y: -4, width: 120, height: 48 });
    expect(box(resizedBox(s, { x: 20, y: 0 }))).toEqual({ x: 0, y: 0, width: 120, height: 40 });
    expect(rounded(resizeSides(s, { x: 20, y: 0 }, true))).toEqual([['x', 'max', 1, 0], ['y', 'min', -0.2, 0], ['y', 'max', 0.2, 0]]);
  });

  it('reads the sides\' rates on the side of the flip the drag is on', () => {
    const s = resizeSubject({ bounds: BOX }, EAST);
    expect(box(resizedBox(s, { x: -150, y: 0 }, true))).toEqual({ x: -50, y: 10, width: 50, height: 20 });
    // Half a unit past the flip: a unit step right would cross back over it.
    expect(rounded(resizeSides(s, { x: -100.5, y: 0 }, true))).toEqual([['x', 'min', 1, 0], ['y', 'min', 0.2, 0], ['y', 'max', -0.2, 0]]);
  });

  it('scales a turned box\'s free axis in its own frame', () => {
    const s = resizeSubject(turned(Math.PI / 2), EAST);
    expect(box(resizedBox(s, { x: 0, y: 20 }, true))).toEqual({ x: -44, y: 0, width: 48, height: 120 });
  });

  it('offers the dragged edge\'s midpoint as its box probe, which moves by the drag', () => {
    const s = resizeSubject({ bounds: BOX }, EAST);
    expect(resizeProbes(s).filter((q) => q.role === 'box').map((q) => q.at)).toEqual([{ x: 100, y: 0 }, { x: 100, y: 40 }]);
    expect(lockedResizeProbes(resizeProbes(s), s)).toEqual([
      { id: 'pointer', at: { x: 100, y: 20 }, role: 'pointer' }, { id: 'box.0', at: { x: 100, y: 20 }, role: 'box' },
    ]);
    const corner = resizeSubject({ bounds: BOX }, { x: 'min', y: 'min' });
    expect(lockedResizeProbes(resizeProbes(corner), corner)).toEqual(resizeProbes(corner));
  });
});


it('maps world drags into a small invertible frame', () => {
  const s = resizeSubject({ bounds: BOX, toWorld: ({ x, y }) => ({ x: x * 1e-5, y: y * 1e-5 }) }, { x: 'min', y: 'free' });
  expect(resizedBox(s, { x: 1, y: 0 }).width).toBeCloseTo(1.001, 9);
});
