import { describe, expect, it } from 'vitest';
import { requireValue } from '../../testing/require';
import { alignedPixels, diffPixels } from './difference';

/** A `w`×`h` image of one opaque color. */
function solid(w: number, h: number, rgb: readonly [number, number, number]): ImageData {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i += 1) data.set([...rgb, 255], i * 4);
  return new ImageData(data, w, h);
}

const at = (image: ImageData, i: number) => [...image.data.slice(i * 4, i * 4 + 4)];
const alphaAt = (image: ImageData, i: number) => image.data[i * 4 + 3] as number;

describe('diffPixels', () => {
  const a = solid(2, 2, [10, 20, 30]);
  const b = solid(2, 2, [10, 20, 30]);
  b.data.set([10, 21, 30, 255], 3 * 4);
  const same = 0;
  const changed = 3;

  it('lights only differing pixels and dims the rest', () => {
    const r = diffPixels(a, b);
    expect(r.changed).toBe(1);
    expect(alphaAt(r.image, same)).toBeLessThan(255 * 0.3);
    expect(at(r.image, same).slice(0, 3)).toEqual([10, 20, 30]);
    expect(alphaAt(r.image, changed)).toBe(255);
  });

  it('lights a differing pixel in the color asked for', () => {
    const r = diffPixels(a, b, { lit: [0, 255, 0] });
    expect(at(r.image, changed)).toEqual([0, 255, 0, 255]);
  });

  it('counts a pixel within the tolerance as the same', () => {
    expect(diffPixels(a, b, { tolerance: 1 }).changed).toBe(0);
  });

  it('dims by the factor asked for', () => {
    expect(alphaAt(diffPixels(a, b, { dim: 0.5 }).image, same)).toBe(128);
  });

  it('throws on mismatched sizes', () => {
    const small = solid(1, 2, [10, 20, 30]);
    expect(() => diffPixels(a, small)).toThrow(/size/);
  });
});

describe('alignedPixels', () => {
  /** A `w`×1 strip whose pixel `i` has red `i * 10`. */
  const strip = (w: number) => {
    const data = new Uint8ClampedArray(w * 4);
    for (let i = 0; i < w; i += 1) data.set([i * 10, 0, 0, 255], i * 4);
    return new ImageData(data, w, 1);
  };

  it('lines two captures up by their reticles, so the same detail compares as the same', () => {
    const a = strip(4);
    // The same scene, captured one pixel further left: its reticle sits one pixel further right.
    const b = new ImageData(new Uint8ClampedArray([...strip(5).data.slice(0, 4), ...a.data]), 5, 1);
    const got = requireValue(alignedPixels(a, { x: 2, y: 0 }, b, { x: 3, y: 0 }, { x: 1, y: 1 }));
    expect(got).toMatchObject({ left: -2, top: 0 });
    expect(diffPixels(got.a, got.b).changed).toBe(0);
  });

  it('compares the part two differently sized captures share rather than throwing', () => {
    const got = requireValue(
      alignedPixels(strip(40), { x: 20, y: 0 }, strip(41), { x: 20, y: 0 }, { x: 1, y: 1 }),
    );
    expect([got.a.width, got.b.width]).toEqual([40, 40]);
    expect(diffPixels(got.a, got.b).changed).toBe(0);
  });
});
