/**
 * Property tests of the two tiers that draw a glyph: a baked cursor's image and hotspot are finite, its hotspot inside
 * the image and where the rotated glyph puts it; the painter's matrix lands the hotspot on the pointer and every glyph
 * point where the baked image puts it; a world-sized glyph's ring measures its radius at any zoom; and `brushRing`
 * draws the radius it is given.
 */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { bakeCursor, quantizeCursorAngle } from './bake';
import { brushRing } from './brushRing';
import { GLYPHS } from './glyphs';
import { chromeLineWidthScale, cursorPaintMatrix, cursorPaintOps, worldCursorPx } from './paint';
import { cursorGlyph } from './registry';
import { resolveCursor } from './resolve';
import { CURSOR_ANGLE_STEPS, CURSOR_MAX_CSS_PX, type CursorGlyph } from './types';
import { angle, anyNumber, bakedSize, runs, tally, timeoutFor, turns, variant } from './pbt.fixture';

const RUNS = 300;

/** A baked cursor's image size and hotspot. */
function parse(css: string): { width: number; height: number; pad: number; hx: number; hy: number; fallback: string } {
  const m = /^url\("data:image\/svg\+xml,([^"]*)"\) (\S+) (\S+), (.*)$/.exec(css);
  if (!m) throw new Error(`not a baked cursor: ${css}`);
  const svg = decodeURIComponent(m[1]!);
  const width = Number(/ width="([^"]*)"/.exec(svg)![1]);
  const height = Number(/ height="([^"]*)"/.exec(svg)![1]);
  const [left, , viewWidth] = / viewBox="([^"]*)"/.exec(svg)![1]!.split(' ').map(Number);
  const pad = left === 0 ? 0 : Math.round(-left! * width / viewWidth!);
  return { width, height, pad, hx: Number(m[2]), hy: Number(m[3]), fallback: m[4]! };
}

const apply = (m: readonly number[], x: number, y: number) => [m[0]! * x + m[2]! * y + m[4]!, m[1]! * x + m[3]! * y + m[5]!] as const;

describe('bakeCursor', () => {
  it('draws a finite image at any size up to the cap, its whole-pixel hotspot inside it where the turned glyph puts it', async () => {
    const t = tally();
    await fc.assert(fc.property(variant, fc.oneof(bakedSize, anyNumber.filter((n) => !(n > CURSOR_MAX_CSS_PX))), angle, (v, size, turn) => {
      const glyph = v.mark === undefined ? cursorGlyph(v.glyph) : cursorGlyph(v.glyph, { mark: v.mark });
      const a = turns(v) ? turn : 0;
      const css = bakeCursor(glyph, { size, angle: a });
      const got = parse(css);
      const s = Number.isFinite(size) && size > 0 ? size : 24;
      t.count(s === size ? 'sized' : 'default');
      expect(got.width).toBe(s + 2 * got.pad);
      expect(got.height).toBe(got.width);
      expect(Number.isInteger(got.hx) && Number.isInteger(got.hy)).toBe(true);
      expect(got.hx).toBeGreaterThanOrEqual(0);
      expect(got.hy).toBeGreaterThanOrEqual(0);
      // The last pixel is the width less one.
      const last = Math.max(0, Math.ceil(got.width) - 1);
      expect(got.hx).toBeLessThanOrEqual(last);
      expect(got.hy).toBeLessThanOrEqual(last);
      const theta = (quantizeCursorAngle(a) / CURSOR_ANGLE_STEPS) * 2 * Math.PI;
      const c = glyph.box / 2;
      const [dx, dy] = [glyph.hotspot[0] - c, glyph.hotspot[1] - c];
      const k = s / glyph.box;
      const inside = (v: number) => Math.min(Math.max(0, v), last);
      expect(Math.abs(got.hx - inside(got.pad + (c + Math.cos(theta) * dx - Math.sin(theta) * dy) * k))).toBeLessThanOrEqual(0.5 + 1e-9);
      expect(Math.abs(got.hy - inside(got.pad + (c + Math.sin(theta) * dx + Math.cos(theta) * dy) * k))).toBeLessThanOrEqual(0.5 + 1e-9);
      expect(css).not.toMatch(/NaN|Infinity|undefined/);
    }), runs(RUNS));
    t.atLeast('sized', 100);
    t.atLeast('default', 20);
  }, timeoutFor(RUNS, 2));

  it('refuses a size past the cap with a RangeError', async () => {
    await fc.assert(fc.property(variant, fc.double({ min: CURSOR_MAX_CSS_PX, max: 1e300, noNaN: true }).filter((n) => n > CURSOR_MAX_CSS_PX), (v, size) => {
      const glyph = v.mark === undefined ? cursorGlyph(v.glyph) : cursorGlyph(v.glyph, { mark: v.mark });
      expect(() => bakeCursor(glyph, { size })).toThrow(RangeError);
    }), runs(RUNS));
  });

  it('steps every angle into one of its steps, a whole turn apart landing on the same', async () => {
    await fc.assert(fc.property(anyNumber, fc.integer({ min: -1000, max: 1000 }), (a, k) => {
      const i = quantizeCursorAngle(a);
      expect(Number.isInteger(i) && i >= 0 && i < CURSOR_ANGLE_STEPS).toBe(true);
      if (Number.isFinite(a) && Math.abs(a) < 1e6) {
        const step = (2 * Math.PI) / CURSOR_ANGLE_STEPS;
        const off = (((a / step) % 1) + 1) % 1;
        // Away from a step's boundary, where a turn's rounding could tip it.
        if (Math.abs(off - 0.5) > 1e-6) expect(quantizeCursorAngle(a + 2 * Math.PI * k)).toBe(i);
      }
    }), runs(RUNS));
  });
});

describe('the painted tier', () => {
  it('puts the hotspot on the pointer, and every glyph point where the baked image draws it', async () => {
    await fc.assert(fc.property(variant, bakedSize, fc.integer({ min: 0, max: CURSOR_ANGLE_STEPS - 1 }), fc.double({ min: -2000, max: 2000, noNaN: true }), fc.double({ min: -2000, max: 2000, noNaN: true }), fc.tuple(fc.double({ min: 0, max: 24, noNaN: true }), fc.double({ min: 0, max: 24, noNaN: true })), (v, size, turn, x, y, [px, py]) => {
      const glyph = v.mark === undefined ? cursorGlyph(v.glyph) : cursorGlyph(v.glyph, { mark: v.mark });
      const step = turns(v) ? turn : 0;
      const angle = (step / CURSOR_ANGLE_STEPS) * 2 * Math.PI;
      const m = cursorPaintMatrix(glyph, { size, angle, at: { x, y } });
      expect(m.every(Number.isFinite)).toBe(true);
      const [hx, hy] = apply(m, glyph.hotspot[0], glyph.hotspot[1]);
      expect(Math.hypot(hx - x, hy - y)).toBeLessThan(1e-9 * Math.max(1, Math.abs(x), Math.abs(y)));
      // The baked image: its corner at the pointer less the rounded hotspot, the glyph turned about the box center.
      const baked = parse(bakeCursor(glyph, { size, angle }));
      const k = size / glyph.box;
      const c = glyph.box / 2;
      const bx = x - baked.hx + baked.pad + (c + Math.cos(angle) * (px - c) - Math.sin(angle) * (py - c)) * k;
      const by = y - baked.hy + baked.pad + (c + Math.sin(angle) * (px - c) + Math.cos(angle) * (py - c)) * k;
      const [mx, my] = apply(m, px, py);
      // Apart by just what the baked hotspot moved to land on a pixel inside the image: half a pixel each way at most, unless held in.
      const tx = baked.pad + (c + Math.cos(angle) * (glyph.hotspot[0] - c) - Math.sin(angle) * (glyph.hotspot[1] - c)) * k;
      const ty = baked.pad + (c + Math.sin(angle) * (glyph.hotspot[0] - c) + Math.cos(angle) * (glyph.hotspot[1] - c)) * k;
      expect(Math.abs(Math.hypot(mx - bx, my - by) - Math.hypot(tx - baked.hx, ty - baked.hy))).toBeLessThan(1e-6);
      const last = Math.max(0, Math.ceil(baked.width) - 1);
      if (tx >= 0 && ty >= 0 && tx <= last && ty <= last) expect(Math.hypot(mx - bx, my - by)).toBeLessThanOrEqual(Math.SQRT1_2 + 1e-6);
    }), runs(RUNS));
  }, timeoutFor(RUNS, 2));

  it("sizes a world glyph so its ring measures the radius on screen at any zoom, finite while the ring is", async () => {
    const t = tally();
    const decade = fc.oneof(fc.integer({ min: -60, max: 300 }).map((e) => 10 ** (e / 2)), fc.double({ min: 1e306, max: 7e307, noNaN: true }));
    await fc.assert(fc.property(fc.constantFrom(...(Object.keys(GLYPHS) as (keyof typeof GLYPHS)[])), decade, decade, (name, worldRadius, scale) => {
      const glyph: CursorGlyph = GLYPHS[name];
      const size = worldCursorPx(glyph, worldRadius, scale);
      const r = glyph.radius ?? glyph.box / 2;
      const want = worldRadius * scale;
      const ring = size * (r / glyph.box);
      if (Number.isFinite(want * (glyph.box / r))) {
        t.count('finite');
        expect(Number.isFinite(size)).toBe(true);
        const floor = r / glyph.box;
        if (want >= floor) expect(Math.abs(ring - want)).toBeLessThanOrEqual(1e-12 * want);
        else expect(size).toBe(1);
      }
      expect(Number.isNaN(size)).toBe(false);
      const lw = chromeLineWidthScale(glyph, size);
      if (Number.isFinite(size) && size > 0) expect(lw * size).toBeCloseTo(glyph.box, 9);
    }), runs(RUNS));
    t.atLeast('finite', 100);
  }, timeoutFor(RUNS, 2));

  it('paints each layer halos first, then ink, every width scaled by the line-width scale', async () => {
    await fc.assert(fc.property(variant, fc.double({ min: 1e-3, max: 1e3, noNaN: true }), (v, k) => {
      const glyph = v.mark === undefined ? cursorGlyph(v.glyph) : cursorGlyph(v.glyph, { mark: v.mark });
      const one = cursorPaintOps(glyph);
      const scaled = cursorPaintOps(glyph, { lineWidthScale: k });
      expect(scaled.map((o) => o.d)).toEqual(one.map((o) => o.d));
      scaled.forEach((o, i) => {
        if (o.stroke) expect(o.stroke.width).toBeCloseTo(one[i]!.stroke!.width * k, 9);
      });
      const inks = glyph.paths.length + (glyph.over?.flat().length ?? 0);
      expect(one.length).toBeGreaterThanOrEqual(inks);
    }), runs(RUNS));
  });
});

describe('brushRing', () => {
  it('draws a ring of the radius given, or the one-pixel minimum, at any radius and zoom', async () => {
    const t = tally();
    const ring = GLYPHS.brush.radius;
    const box = GLYPHS.brush.box;
    await fc.assert(fc.property(fc.oneof(fc.double({ min: 0, max: 5, noNaN: true }), fc.double({ min: 0, max: 400, noNaN: true }), fc.double({ min: 50, max: 400, noNaN: true })), fc.double({ min: 0.01, max: 100, noNaN: true }), (radius, zoom) => {
      const px = resolveCursor(brushRing(radius, 'px'));
      const baked = px.kind === 'css' ? parse(px.css) : undefined;
      const size = baked ? baked.width - 2 * baked.pad : px.kind === 'painted' ? px.size! : 0;
      t.count(px.kind === 'css' ? 'baked' : 'painted');
      const want = Math.max(radius, ring / box);
      expect(Math.abs((size * ring) / box - want)).toBeLessThanOrEqual(1e-9 * Math.max(1, want));
      if (radius === 0) return;
      t.count('world');
      const world = resolveCursor(brushRing(radius, 'world'));
      expect(world).toMatchObject({ kind: 'painted', glyph: 'brush', worldRadius: radius });
      const drawn = worldCursorPx(GLYPHS.brush, radius, zoom) * (ring / box);
      expect(drawn).toBeCloseTo(Math.max(ring / box, radius * zoom), 6);
    }), runs(RUNS));
    t.atLeast('baked', 100);
    t.atLeast('painted', 20);
  }, timeoutFor(RUNS, 2));
});
