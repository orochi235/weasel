import { describe, expect, it } from 'vitest';
import { bodyBox, headerBox } from './trait';

describe('headerBox', () => {
  it('reads a negative or non-number depth as no header, so the body stays inside the container', () => {
    const bounds = { x: 0, y: 0, width: 100, height: 80 };
    expect(bodyBox(bounds, { side: 'top', size: -20 })).toEqual(bounds);
    expect(bodyBox(bounds, { side: 'left', size: -20 })).toEqual(bounds);
    expect(headerBox(bounds, { side: 'top', size: Number.NaN })).toEqual({ x: 0, y: 0, width: 100, height: 0 });
  });
});
