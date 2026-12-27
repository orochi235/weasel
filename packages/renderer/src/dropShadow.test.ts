import { describe, it, expect } from 'vitest';
import { parseColor } from '@weasel-js/paint';
import type { DrawCommand } from './DrawCommand';
import { applyColorMatrix, composeColorMatrix } from './state/colorMatrix';
import { IDENTITY_COLOR_MATRIX } from './state/GroupState';
import { dropShadowCommand, dropShadowLayers, shadowReaches } from './dropShadow';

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

describe('shadowReaches', () => {
  it('is the spread for a hard edge, and steps evenly across the blur around it, largest first', () => {
    expect(shadowReaches(4, 0)).toEqual([4]);
    expect(shadowReaches(4, 6)).toEqual([7, 6, 5, 4, 3, 2, 1]);
  });
});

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

  type Rgba = readonly [number, number, number, number];

  /** `color`'s shadow at its middle, straight, under `outer`, each blend's alpha passed through `store`. */
  function interiorOf(color: string, blur = 8, store = (alpha: number) => alpha, outer: readonly number[] = [...IDENTITY_COLOR_MATRIX]): Rgba {
    const cmd = dropShadowCommand(BOX, 0, { x: 0, y: 0, blur }, color);
    if (cmd.kind !== 'group') throw new Error('expected a group');
    const solidOf = (path: DrawCommand): Rgba => {
      const paint = path.kind === 'path' ? path.fill?.paint : undefined;
      if (paint?.kind !== 'solid') throw new Error('expected a solid path');
      return parseColor(paint.color);
    };
    if (blur === 0) return applyColorMatrix(outer, ...solidOf(cmd.children[0]));
    expect(cmd.isolate).toBe(true);
    let stacked = 0;
    for (const child of cmd.children) {
      const [alpha, path] = child.kind === 'group' ? [child.alpha ?? 1, child.children[0]] : [1, child];
      stacked = store(alpha * solidOf(path)[3] + stacked * (1 - alpha * solidOf(path)[3]));
    }
    const m = composeColorMatrix(outer, cmd.colorMatrix!, new Float32Array(20));
    const [r, g, b, a] = applyColorMatrix(m, 0, 0, 0, stacked);
    return [r, g, b, a * (cmd.alpha ?? 1)];
  }

  it('reaches a faint color inside, in a buffer of 8 bits a channel', () => {
    expect(interiorOf('#00000003', 8, (a) => Math.round(a * 255) / 255)[3] * 255).toBeCloseTo(3, 5);
  });

  it.each([
    ['none', undefined],
    ['one setting alpha', [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0.5]],
    ['one scaling and biasing alpha, and reading it into red', [0.5, 0, 0, 0.25, 0.1, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0.5, 0.2]],
  ])('is the hard-edged shadow\'s color inside when blurred, under an enclosing color matrix: %s', (_, outer) => {
    for (const color of ['rgb(14.4 0 0 / 0.8)', '#0000004d', '#336699']) {
      const hard = interiorOf(color, 0, undefined, outer);
      interiorOf(color, 8, undefined, outer).forEach((c, i) => expect(c).toBeCloseTo(hard[i], 6));
    }
  });
});
