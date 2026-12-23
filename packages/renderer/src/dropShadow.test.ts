import { describe, it, expect } from 'vitest';
import { dropShadowCommand, dropShadowLayers } from './dropShadow';

const BOX = { x: 0, y: 0, width: 100, height: 50 };

/** The coverage after each layer, outermost first, filled in a color of alpha `a`. */
function coverageOf(alphas: number[], a = 1): number[] {
  const out: number[] = [];
  let left = 1;
  for (const alpha of alphas) {
    left *= 1 - alpha * a;
    out.push(1 - left);
  }
  return out;
}

describe('dropShadowLayers', () => {
  it('stacks a blurred shadow to its full color inside, as an unblurred one is', () => {
    const { paths, alphas } = dropShadowLayers(BOX, 0, { x: 0, y: 0, blur: 8 });
    expect(alphas).toHaveLength(paths.length);
    const interior = 1 - alphas.reduce((left, a) => left * (1 - a), 1);
    expect(interior).toBeCloseTo(1, 10);
    expect(dropShadowLayers(BOX, 0, { x: 0, y: 0, blur: 0 }).alphas).toEqual([1]);
  });

  it('falls off in even steps from the edge in', () => {
    const { alphas } = dropShadowLayers(BOX, 0, { x: 0, y: 0, blur: 8 });
    coverageOf(alphas).forEach((c, i) => {
      expect(c).toBeCloseTo((i + 1) / alphas.length, 10);
    });
  });

  it.each([20, 0, -4])('casts one shadow for every radius that draws the same pill, at spread %s', (spread) => {
    const pill = { x: 0, y: 0, width: 100, height: 10 };
    const at = (radius: number) => dropShadowLayers(pill, radius, { x: 0, y: 0, blur: 0, spread }).paths;
    expect(at(5)).toHaveLength(1);
    expect(at(999)).toEqual(at(5));
  });

  it.each([[20, 20], [20, 100], [100, 20]])('casts nothing from a %s by %s box its spread collapses, blurred or not', (width, height) => {
    for (const blur of [0, 12]) {
      const { paths, alphas } = dropShadowLayers({ x: 0, y: 0, width, height }, 4, { x: 0, y: 0, blur, spread: -12 });
      expect([paths, alphas]).toEqual([[], []]);
    }
  });

  it('covers the interior of a small box fully when its inner layers shrink away', () => {
    const { alphas } = dropShadowLayers({ x: 0, y: 0, width: 4, height: 4 }, 0, { x: 0, y: 0, blur: 8 });
    expect(alphas.length).toBeLessThan(7);
    const interior = 1 - alphas.reduce((left, a) => left * (1 - a), 1);
    expect(interior).toBeCloseTo(1, 10);
  });

  it('peaks at the alpha of a translucent color where every layer overlaps', () => {
    const { alphas } = dropShadowLayers(BOX, 0, { x: 0, y: 0, blur: 8 }, 0.5);
    const interior = 1 - alphas.reduce((left, a) => left * (1 - a * 0.5), 1);
    expect(interior).toBeCloseTo(0.5, 10);
    coverageOf(alphas, 0.5).forEach((c, i) => {
      expect(c).toBeCloseTo((0.5 * (i + 1)) / alphas.length, 10);
    });
  });

  it('builds a command whose layers stack to the alpha of its color', () => {
    const cmd = dropShadowCommand(BOX, 0, { x: 0, y: 0, blur: 8 }, 'rgba(0, 0, 0, 0.5)');
    if (cmd.kind !== 'group') throw new Error('expected a group');
    expect(cmd.isolate).toBe(true);
    const alphas = cmd.children.map((c) => (c.kind === 'group' ? c.alpha ?? 1 : 1));
    const interior = 1 - alphas.reduce((left, a) => left * (1 - a * 0.5), 1);
    expect(interior).toBeCloseTo(0.5, 10);
  });
});
