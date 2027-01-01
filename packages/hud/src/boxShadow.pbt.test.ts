/**
 * Property tests of a CSS `box-shadow` list cast by a HUD box: each layer goes under the face or, inset, over it, the
 * first layer topmost, in its own color or the current one; a hard outer layer of a square box covers the offset,
 * spread-grown box outside the original border box, and an inset one exactly the box less its inner box.
 */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { pathContainsPoint, type Path } from '@weasel-js/geom';
import { parseColor } from '@weasel-js/paint';
import type { BoxShadow } from '@weasel-js/theme';
import { boxShadowCommands } from './boxShadow';
import { runs, tally } from './pbt.fixture';

const RUNS = 300;

const layer: fc.Arbitrary<BoxShadow> = fc.record({
  inset: fc.boolean(),
  x: fc.integer({ min: -12, max: 12 }), y: fc.integer({ min: -12, max: 12 }),
  blur: fc.integer({ min: 0, max: 20 }), spread: fc.integer({ min: -8, max: 12 }),
  color: fc.constantFrom('#000000', '#ff000080', 'currentColor', 'red'),
});
const box = fc.record({ x: fc.integer({ min: -50, max: 50 }), y: fc.integer({ min: -50, max: 50 }), width: fc.integer({ min: 1, max: 40 }), height: fc.integer({ min: 1, max: 40 }) });

const numbers = (v: unknown): number[] => {
  const out: number[] = [];
  JSON.stringify(v, (_k, x) => { if (typeof x === 'number') out.push(x); return x; });
  return out;
};
/** The color an inset layer is drawn in, as rgba: its one path's, or the one its blurred stack is colored with. */
const colorOf = (cmd: unknown): number[] => {
  const [child] = (cmd as { children: { colorMatrix?: number[]; fill?: { paint: { color: string; opacity?: number } } }[] }).children;
  if (child!.colorMatrix) return [4, 9, 14, 18].map((i) => child!.colorMatrix![i]!);
  const { color, opacity = 1 } = child!.fill!.paint;
  const [r, g, b, a] = parseColor(color);
  return [r, g, b, a * opacity];
};
const pathsOf = (cmd: unknown): Path[] => (cmd as { children: { path: Path }[] }).children.map((c) => c.path);

describe('boxShadowCommands', () => {
  it('puts outer layers under and inset ones over, last first, each in its color, all finite', async () => {
    await fc.assert(fc.property(box, fc.integer({ min: 0, max: 12 }), fc.array(layer, { maxLength: 5 }), (b, radius, layers) => {
      const { under, over } = boxShadowCommands(b, radius, layers, '#123456');
      const want = (inset: boolean) => [...layers].reverse().filter((s) => s.inset === inset)
        .map((s) => [...parseColor(s.color === 'currentColor' ? '#123456' : s.color)]);
      expect(under).toHaveLength(want(false).length);
      expect(over).toHaveLength(want(true).length);
      over.forEach((cmd, i) => { colorOf(cmd).forEach((v, k) => { expect(v).toBeCloseTo(want(true)[i]![k]!, 6); }); });
      expect(numbers([under, over]).every(Number.isFinite)).toBe(true);
    }), runs(RUNS));
  });

  it('paints a hard inset layer of a square box on exactly the box less its offset, spread-shrunk inner box', async () => {
    const seen = tally();
    await fc.assert(fc.property(box, layer.map((s) => ({ ...s, inset: true, blur: 0 })), fc.nat(), fc.nat(), (b, s, i, j) => {
      const [ring] = pathsOf(boxShadowCommands(b, 0, [s], 'black').over[0]);
      const px = b.x + (i % b.width) + 0.5, py = b.y + (j % b.height) + 0.5;
      const ix = b.x + s.x + s.spread, iy = b.y + s.y + s.spread, iw = b.width - 2 * s.spread, ih = b.height - 2 * s.spread;
      const inHole = iw > 0 && ih > 0 && px >= ix && px < ix + iw && py >= iy && py < iy + ih;
      expect(pathContainsPoint(ring!, px, py)).toBe(!inHole);
      seen.hit(inHole ? 'clear' : 'shadowed');
    }), runs(RUNS * 3));
    seen.atLeast('clear', 50);
    seen.atLeast('shadowed', 50);
  });

  it('casts a square hard outer layer outside the border box', async () => {
    const seen = tally();
    await fc.assert(fc.property(box, layer.map((s) => ({ ...s, inset: false, blur: 0 })), fc.integer({ min: -20, max: 60 }), fc.integer({ min: -20, max: 60 }),
      (b, s, i, j) => {
        const cmd = boxShadowCommands(b, 0, [s], 'black').under[0] as { clip: Path; children: unknown[] };
        const paths = pathsOf(cmd.children[0]);
        const px = b.x + i + 0.5, py = b.y + j + 0.5;
        const ox = b.x + s.x - s.spread, oy = b.y + s.y - s.spread, ow = b.width + 2 * s.spread, oh = b.height + 2 * s.spread;
        const inShadow = ow > 0 && oh > 0 && px >= ox && px < ox + ow && py >= oy && py < oy + oh;
        const inBox = px >= b.x && px < b.x + b.width && py >= b.y && py < b.y + b.height;
        expect(pathContainsPoint(cmd.clip, px, py) && paths.some((p) => pathContainsPoint(p, px, py))).toBe(inShadow && !inBox);
        seen.hit(inShadow && !inBox ? 'shadowed' : 'clear');
      }), runs(RUNS * 3));
    seen.atLeast('clear', 50);
    seen.atLeast('shadowed', 50);
  });
});
