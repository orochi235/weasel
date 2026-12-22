/**
 * Property tests of cursor resolution: `resolveCursor` against a model of its documented order (a bare string
 * passes through, a world radius paints, a size past the cap paints, anything else bakes), every baked cursor ending
 * in its fallback keyword, and the memoized `cursorFor` agreeing with a fresh bake.
 */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { bakeCursor, quantizeCursorAngle } from './bake';
import { worldCursorPx } from './paint';
import { cursorFor, cursorGlyph, cursorVariants } from './registry';
import { cursorCss, resolveCursor, type CursorGlyphSpec, type ResolvedCursor } from './resolve';
import { CURSOR_MAX_CSS_PX } from './types';
import { anyNumber, angle, bakedSize, runs, tally, timeoutFor, turns, variant } from './pbt.fixture';

const RUNS = 300;

const opt = <T>(a: fc.Arbitrary<T>) => fc.option(a, { nil: undefined });
const glyphSpec: fc.Arbitrary<CursorGlyphSpec> = fc.record({
  v: variant,
  sizing: fc.oneof(
    fc.oneof(anyNumber, bakedSize, fc.double({ min: 128, max: 1e4, noNaN: true })).map((size) => ({ size, worldRadius: undefined })),
    anyNumber.map((worldRadius) => ({ worldRadius, size: undefined })),
  ),
  angle: opt(fc.oneof(angle, anyNumber)),
  fallback: opt(fc.constantFrom('default', 'crosshair', 'pointer', 'none')),
}).map(({ v, sizing, angle, fallback }) => ({
  ...v, ...sizing, ...(angle === undefined ? {} : { angle }), ...(fallback === undefined ? {} : { fallback }),
}));

const positive = (n: number | undefined) => (n !== undefined && Number.isFinite(n) && n > 0 ? n : undefined);

/** What the documented order says a spec resolves to, or null where it throws. */
function model(spec: CursorGlyphSpec): ResolvedCursor | null {
  if (spec.size === Infinity || spec.worldRadius === Infinity) return null;
  const raw = spec.angle !== undefined && Number.isFinite(spec.angle) ? spec.angle : 0;
  const selection = spec.mark === undefined ? { glyph: spec.glyph } : { glyph: spec.glyph, mark: spec.mark };
  const glyph = spec.mark === undefined ? cursorGlyph(spec.glyph) : cursorGlyph(spec.glyph, { mark: spec.mark });
  if (quantizeCursorAngle(raw) !== 0 && !turns(spec)) return null;
  const angle = turns(spec) ? raw : 0;
  const worldRadius = positive(spec.worldRadius);
  const size = positive(spec.size);
  if (worldRadius !== undefined && !Number.isFinite(worldCursorPx(glyph, worldRadius, 1))) return null;
  if (worldRadius !== undefined) return { kind: 'painted', ...selection, angle, worldRadius, fallback: spec.fallback ?? 'default' };
  if (size !== undefined && size > CURSOR_MAX_CSS_PX) return { kind: 'painted', ...selection, angle, size, fallback: spec.fallback ?? 'default' };
  return { kind: 'css', css: bakeCursor(glyph, { size: size ?? 24, angle, fallback: spec.fallback ?? 'default' }) };
}

describe('resolveCursor', () => {
  it('resolves in the documented order, and every baked cursor ends in its fallback keyword', async () => {
    const t = tally();
    await fc.assert(fc.property(glyphSpec, (spec) => {
      const want = model(spec);
      if (want === null) {
        expect(() => resolveCursor(spec)).toThrow(RangeError);
        t.count('threw');
        return;
      }
      const got = resolveCursor(spec);
      expect(got).toEqual(want);
      expect(cursorCss(spec)).toBe(got.kind === 'css' ? got.css : 'none');
      if (got.kind === 'css') {
        expect(got.css.endsWith(`, ${spec.fallback ?? 'default'}`)).toBe(true);
        expect(got.css).not.toMatch(/NaN|Infinity|undefined/);
      }
      t.count(got.kind === 'css' ? 'css' : got.worldRadius !== undefined ? 'world' : 'big');
    }), runs(RUNS));
    for (const k of ['css', 'world', 'big', 'threw']) t.atLeast(k, 30);
  }, timeoutFor(RUNS, 2));

  it('passes a bare string through, and answers nothing for nothing', async () => {
    await fc.assert(fc.property(fc.string(), (css) => {
      expect(resolveCursor(css)).toEqual({ kind: 'css', css });
      expect(cursorCss(css)).toBe(css);
    }), runs(RUNS));
    expect(cursorCss(undefined)).toBeUndefined();
  });
});

describe('cursorFor', () => {
  it('answers what a fresh bake of the same glyph draws, for every angle in the same step', async () => {
    const t = tally();
    await fc.assert(fc.property(variant, bakedSize, angle, angle, (v, size, turnA, turnB) => {
      const [a, b] = turns(v) ? [turnA, turnB] : [0, 0];
      const bake = (angle: number): string => v.mark === undefined
        ? cursorFor(v.glyph, { size, angle })
        : cursorFor(v.glyph, { size, angle, mark: v.mark });
      const glyph = v.mark === undefined ? cursorGlyph(v.glyph) : cursorGlyph(v.glyph, { mark: v.mark });
      const css = bake(a);
      expect(css).toBe(bakeCursor(glyph, { size, angle: a }));
      if (quantizeCursorAngle(a) === quantizeCursorAngle(b)) {
        t.count('same step');
        expect(bake(b)).toBe(css);
      }
    }), runs(RUNS));
    t.atLeast('same step', 30);
  }, timeoutFor(RUNS, 2));

  it('bakes every variant it lists, and keys each by its glyph and mark', () => {
    for (const v of cursorVariants()) {
      expect(v.key).toBe(v.mark ? `${v.glyph}+${v.mark}` : v.glyph);
      expect(() => v.mark === undefined ? cursorFor(v.glyph) : cursorFor(v.glyph, { mark: v.mark })).not.toThrow();
    }
  });

  it("throws for a name the set lacks, an own-key lookup, never Object.prototype's", async () => {
    await fc.assert(fc.property(fc.oneof(fc.string(), fc.constantFrom('__proto__', 'constructor', 'toString', 'hasOwnProperty')), (name) => {
      fc.pre(!(cursorVariants().some((v) => v.glyph === name)));
      expect(() => cursorGlyph(name as never)).toThrow(/unknown cursor glyph/);
      expect(() => cursorGlyph('crosshair', { mark: name as never })).toThrow(/unknown cursor mark/);
    }), runs(RUNS));
  });
});
