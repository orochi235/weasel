import { describe, expect, it } from 'vitest';
import { affinePlaces, ContentStream } from './content';
import { latin1 } from './latin1';

describe('affinePlaces', () => {
  it('writes a strongly sheared matrix with the determinant it had', () => {
    const m = [1, 0, 1, 1e-5, 0, 0];
    const line = latin1(new ContentStream().op('cm', ...m).bytes()).trim();
    const [a, b, c, d] = line.split(' ').map(Number);
    const det = a! * d! - b! * c!;
    expect(det).not.toBe(0);
    expect(Math.abs(det - 1e-5) / 1e-5).toBeLessThan(0.01);
  });

  it('keeps four decimals of each axis for a matrix far from singular', () => {
    expect(affinePlaces([0.01, 0, 0, 2, 0, 0])).toEqual([6, 6, 4, 4, 4, 4]);
  });
});

describe('ContentStream', () => {
  it('writes coordinates as finely as nested shears stretch them, not only their axes', () => {
    const out = new ContentStream();
    for (let i = 0; i < 10; i++) out.op('cm', 1, 0.9, 0.9, 1, 0, 0);
    // 1.9 per shear along the diagonal: 1.9^10 is about 613, three digits past the page's four.
    expect(out.places()).toBe(7);
  });
});
