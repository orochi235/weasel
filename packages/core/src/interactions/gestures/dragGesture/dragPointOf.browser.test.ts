import { expect, it } from 'vitest';
import { dragPointOf } from './dragPointOf';

it.each([
  ['rotate(90deg)', 0, 1, -1, 0],
  ['rotate(45deg)', Math.SQRT1_2, Math.SQRT1_2, -Math.SQRT1_2, Math.SQRT1_2],
  ['skewX(45deg)', 1, 0, 1, 1],
  ['scale(-2, 1)', -2, 0, 0, 1],
] as const)('maps client points into a bordered and padded surface under %s', (transform, a, b, c, d) => {
  const el = document.createElement('div');
  el.style.cssText = `position:fixed;left:200px;top:200px;width:100px;height:100px;
    border:4px solid;padding:6px;transform-origin:top left;transform:${transform}`;
  document.body.append(el);
  try {
    const x = 30;
    const y = 20;
    const point = dragPointOf({ clientX: 200 + a * x + c * y, clientY: 200 + b * x + d * y }, el);
    expect(point?.worldX).toBeCloseTo(20);
    expect(point?.worldY).toBeCloseTo(10);
  } finally {
    el.remove();
  }
});
