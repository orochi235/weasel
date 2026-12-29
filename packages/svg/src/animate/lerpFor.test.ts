import { describe, expect, it } from 'vitest';
import { lerpFor } from './lerpFor';

describe('lerpFor', () => {
  it('blends colors as RGBA, lengths in their unit, and opacities given as text', () => {
    expect(lerpFor('fill', '#ff0000', '#0000ff', 0.5)).toEqual([0.5, 0, 0.5, 1]);
    expect(lerpFor('stroke-width', '2px', '10px', 0.5)).toBe('6px');
    expect(lerpFor('stroke-width', '2', '10px', 0.25)).toBe('4px');
    expect(lerpFor('font-size', '+20', '30', 0.5)).toBe(25);
    expect(lerpFor('letter-spacing', '1in', '0px', 0.5)).toBe('48px');
    expect(lerpFor('opacity', '0%', '1', 0.5)).toBe(0.5);
  });

  it('keeps relative units in mixed lengths and reuses calculated keys', () => {
    const cut = lerpFor('letter-spacing', '1em', '3px', 0.5)!;
    expect(cut).toBe('calc(0.5em + 1.5px)');
    expect(lerpFor('letter-spacing', cut, '-1em', 0.5)).toBe('calc(-0.25em + 0.75px)');
    expect(lerpFor('stroke-width', '1rem', '3px', 0.5)).toBe('calc(0.5rem + 1.5px)');
    expect(lerpFor('font-size', '150%', '20px', 0.5)).toBe('calc(75% + 10px)');
  });

  it('is null where the values do not interpolate', () => {
    expect(lerpFor('fill', 'none', '#fff', 0.5)).toBeNull();
    expect(lerpFor('fill', 'currentColor', '#fff', 0.5)).toBeNull();
    expect(lerpFor('fill', 'url(#g)', '#fff', 0.5)).toBeNull();
    expect(lerpFor('visibility', 'hidden', 'visible', 0.5)).toBeNull();
    expect(lerpFor('display', 'none', 'inline', 0.5)).toBeNull();
  });
});
