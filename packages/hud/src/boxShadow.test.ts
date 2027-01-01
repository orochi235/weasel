import { parseBoxShadow } from '@weasel-js/theme';
import type { Path } from '@weasel-js/geom';
import { pathContainsPoint } from '@weasel-js/geom';
import { describe, expect, it } from 'vitest';
import { boxShadowCommands } from './boxShadow';

const box = { x: 0, y: 0, width: 10, height: 10 };
const shadow = (spread: number) => ({ inset: true, x: 0, y: 0, blur: 0, spread, color: 'black' });

/** The inset layer's ring, the region it paints before the box clips it. */
function ring(spread: number): Path {
  const [group] = boxShadowCommands(box, 0, [shadow(spread)], 'black').over;
  const child = (group as { children: { path: Path }[] }).children[0]!;
  return child.path;
}

it.each([0, 6])('keeps the outer shadow outside the rounded border box with blur %s', (blur) => {
  const [outer] = boxShadowCommands(box, 2, [{ ...shadow(4), inset: false, blur }], 'black').under;
  expect(outer?.kind).toBe('group');
  const clip = (outer as { clip?: Path }).clip;
  expect(clip).toBeDefined();
  expect(pathContainsPoint(clip!, 5, 5)).toBe(false);
  expect(pathContainsPoint(clip!, -2, 5)).toBe(true);
});

it('clips an inset shadow to the separate radii of each padding corner', () => {
  const border = { x: 0, y: 0, width: 100, height: 50 };
  const padding = { x: 2, y: 6, width: 94, height: 43 };
  const [inset] = boxShadowCommands(border, 12, [shadow(1)], 'black', padding).over;
  const { clip } = inset as { clip: Path };
  expect(pathContainsPoint(clip, 6, 8)).toBe(true);
  expect(pathContainsPoint(clip, 4, 7)).toBe(false);
});

it('draws a blurred shadow in an absolute Display P3 color', () => {
  const layers = parseBoxShadow('0 4px 8px color(display-p3 1 0 0 / 50%)');
  const [outer] = boxShadowCommands(box, 2, layers, 'black').under;
  const stack = outer?.kind === 'group' ? outer.children[0] : undefined;
  expect(stack?.kind === 'group' && stack.colorMatrix?.[18]).toBe(0.5);
});

describe('an inset box-shadow', () => {
  it('leaves the box less its spread unshadowed', () => {
    const path = ring(2);
    expect(pathContainsPoint(path, 1, 5)).toBe(true);
    expect(pathContainsPoint(path, 5, 5)).toBe(false);
  });

  it('fills the whole box when its spread reaches past the middle', () => {
    // 6px in from each side of a 10px box leaves no inner box at all, as CSS draws it.
    const path = ring(6);
    for (const x of [1, 4.5, 5, 5.5, 9]) expect(pathContainsPoint(path, x, 5)).toBe(true);
  });

  describe('with a blur', () => {
    const big = { x: 0, y: 0, width: 40, height: 40 };

    /** How much of the color a blurred inset layer lays down at a point: what its stacked rings add up to. */
    function coverage(s: { x?: number; spread?: number }, x: number, y: number): number {
      const [layer] = boxShadowCommands(big, 0, [{ ...shadow(0), blur: 6, ...s }], 'black').over;
      const [stack] = (layer as { children: { children: Stacked[] }[] }).children;
      return 1 - stack!.children.reduce((left, c) => {
        const { alpha = 1, path } = c.children ? { alpha: c.alpha, path: c.children[0]!.path } : { path: c.path! };
        return pathContainsPoint(path, x, y) ? left * (1 - alpha) : left;
      }, 1);
    }
    interface Stacked { alpha?: number; path?: Path; children?: { path: Path }[] }

    it('falls off inward from every edge, to nothing half the blur in, with no offset or spread', () => {
      const depths = [0.5, 1.5, 2.5, 3.5];
      for (const at of [(d: number) => [d, 20], (d: number) => [40 - d, 20], (d: number) => [20, d], (d: number) => [20, 40 - d]]) {
        const seen = depths.map((d) => { const [x, y] = at(d); return coverage({}, x!, y!); });
        [3 / 7, 2 / 7, 1 / 7, 0].forEach((want, i) => { expect(seen[i]).toBeCloseTo(want, 10); });
      }
    });

    it('reaches its full color past its spread, less half the blur', () => {
      expect(coverage({ spread: 10 }, 6.5, 20)).toBeCloseTo(1, 10);
      expect(coverage({ spread: 10 }, 13.5, 20)).toBeCloseTo(0, 10);
    });

    it('covers the whole box once its spread passes the middle', () => {
      expect(coverage({ spread: 30 }, 20, 20)).toBeCloseTo(1, 10);
    });

    it('stays clear on the side its offset moves it off', () => {
      expect(coverage({ x: 10 }, 5, 20)).toBeCloseTo(1, 10);
      expect(coverage({ x: 10 }, 39.5, 20)).toBeCloseTo(0, 10);
    });
  });

  it.each([3, 0, -20])('is one shadow for every radius that draws the same pill, at spread %s', (spread) => {
    const pill = { x: 0, y: 0, width: 100, height: 10 };
    const padding = { x: 2, y: 2, width: 96, height: 6 };
    const at = (radius: number) => boxShadowCommands(pill, radius, [shadow(spread)], 'black', padding).over
      .map((group) => (group as { children: unknown[] }).children);
    expect(at(999)).toEqual(at(5));
  });
});
