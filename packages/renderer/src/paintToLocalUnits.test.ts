import { describe, it, expect } from 'vitest';
import { paintToLocalUnits, paintToBoundsUnits } from './paintToLocalUnits';
import { registerPaintDrawKind } from './paintKinds';
import type { Paint, GradientPaint, PatternPaint, TilePaint, TilePatternSpec } from '@weasel-js/paint';

const STOPS = [
  { offset: 0, color: '#000000' },
  { offset: 1, color: '#ffffff' },
];

/** Left-to-right across the whole box. */
const LINEAR: GradientPaint = {
  kind: 'linear-gradient',
  from: { x: 0, y: 0.5 },
  to: { x: 1, y: 0.5 },
  stops: STOPS,
  units: 'bounds',
};

describe('paintToLocalUnits', () => {
  it('maps 0..1 geometry onto the box', () => {
    const out = paintToLocalUnits(LINEAR, { x: 100, y: 200, width: 300, height: 40 });
    expect(out).toMatchObject({
      kind: 'linear-gradient',
      from: { x: 100, y: 220 },
      to: { x: 400, y: 220 },
    });
  });

  it('hands the renderer a frame it can resolve, not the bounds marker', () => {
    const out = paintToLocalUnits(LINEAR, { x: 0, y: 0, width: 10, height: 10 });
    expect(out).toMatchObject({ units: 'local' });
  });

  it('follows a move: the same fill lands wherever the box is', () => {
    const a = paintToLocalUnits(LINEAR, { x: 0, y: 0, width: 100, height: 100 });
    const b = paintToLocalUnits(LINEAR, { x: 500, y: 300, width: 100, height: 100 });
    if (a.kind !== 'linear-gradient' || b.kind !== 'linear-gradient') throw new Error('unreachable');
    expect(b.from.x - a.from.x).toBe(500);
    expect(b.from.y - a.from.y).toBe(300);
  });

  it('follows a resize: the span always matches the box width', () => {
    const wide = paintToLocalUnits(LINEAR, { x: 0, y: 0, width: 800, height: 100 });
    if (wide.kind !== 'linear-gradient') throw new Error('unreachable');
    expect(wide.to.x - wide.from.x).toBe(800);
  });

  it('keeps a diagonal gradient\'s bands leaning with a non-square box, as objectBoundingBox does', () => {
    const diagonal: GradientPaint = { ...LINEAR, from: { x: 0, y: 0 }, to: { x: 1, y: 1 } };
    const box = { x: 0, y: 0, width: 200, height: 100 };
    const out = paintToLocalUnits(diagonal, box);
    if (out.kind !== 'linear-gradient') throw new Error('unreachable');
    const t = (x: number, y: number) => {
      const dx = out.to.x - out.from.x, dy = out.to.y - out.from.y;
      return ((x - out.from.x) * dx + (y - out.from.y) * dy) / (dx * dx + dy * dy);
    };
    expect(t(200, 0)).toBeCloseTo(0.5, 9);
    expect(t(0, 100)).toBeCloseTo(0.5, 9);
    expect(t(200, 100)).toBeCloseTo(1, 9);
    const back = paintToBoundsUnits(out, box);
    if (back.kind !== 'linear-gradient') throw new Error('unreachable');
    expect(back.to.x).toBeCloseTo(1, 9);
    expect(back.to.y).toBeCloseTo(1, 9);
  });

  it('scales a radius by the box diagonal, which is the width for a square', () => {
    const radial: GradientPaint = {
      kind: 'radial-gradient', center: { x: 0.5, y: 0.5 }, radius: 0.5, stops: STOPS, units: 'bounds',
    };
    const out = paintToLocalUnits(radial, { x: 0, y: 0, width: 200, height: 200 });
    expect(out).toMatchObject({ center: { x: 100, y: 100 }, radius: 100 });
  });

  it('moves a conic center but leaves its angle alone', () => {
    const conic: GradientPaint = {
      kind: 'conic-gradient', center: { x: 0.5, y: 0.5 }, angle: 1.2, stops: STOPS, units: 'bounds',
    };
    const out = paintToLocalUnits(conic, { x: 10, y: 20, width: 100, height: 60 });
    expect(out).toMatchObject({ center: { x: 60, y: 50 }, angle: 1.2 });
  });

  it('leaves every other fill untouched, by identity', () => {
    const box = { x: 0, y: 0, width: 10, height: 10 };
    const solid: Paint = { color: '#ff0000' };
    const screenGradient: Paint = { ...LINEAR, units: 'screen' as const };
    const unitless: Paint = { ...LINEAR, units: undefined };
    expect(paintToLocalUnits(solid, box)).toBe(solid);
    expect(paintToLocalUnits(screenGradient, box)).toBe(screenGradient);
    expect(paintToLocalUnits(unitless, box)).toBe(unitless);
  });
});

describe('paintToBoundsUnits', () => {
  it('inverts paintToLocalUnits', () => {
    const box = { x: 40, y: 90, width: 250, height: 120 };
    const placed = paintToLocalUnits(LINEAR, box);
    const back = paintToBoundsUnits(placed, box);
    expect(back).toMatchObject({
      kind: 'linear-gradient',
      from: { x: 0, y: 0.5 },
      to: { x: 1, y: 0.5 },
      units: 'bounds',
    });
  });

  it('round-trips a radial radius', () => {
    const radial: GradientPaint = {
      kind: 'radial-gradient', center: { x: 0.25, y: 0.75 }, radius: 0.4, stops: STOPS, units: 'bounds',
    };
    const box = { x: 5, y: 5, width: 300, height: 160 };
    const back = paintToBoundsUnits(paintToLocalUnits(radial, box), box);
    if (back.kind !== 'radial-gradient') throw new Error('unreachable');
    expect(back.center.x).toBeCloseTo(0.25);
    expect(back.center.y).toBeCloseTo(0.75);
    expect(back.radius).toBeCloseTo(0.4);
  });

  it('normalizes page-space coordinates, as an SVG import supplies them', () => {
    const userSpace: GradientPaint = {
      kind: 'linear-gradient', from: { x: 100, y: 100 }, to: { x: 300, y: 100 }, stops: STOPS,
    };
    const back = paintToBoundsUnits(userSpace, { x: 100, y: 50, width: 200, height: 100 });
    expect(back).toMatchObject({ from: { x: 0, y: 0.5 }, to: { x: 1, y: 0.5 }, units: 'bounds' });
  });

  it('leaves a degenerate box alone rather than dividing by zero', () => {
    const flat = { x: 0, y: 0, width: 0, height: 100 };
    const placed = paintToLocalUnits(LINEAR, { x: 0, y: 0, width: 10, height: 10 });
    expect(paintToBoundsUnits(placed, flat)).toBe(placed);
  });

  it('leaves a paint already in bounds units alone', () => {
    const box = { x: 40, y: 90, width: 250, height: 120 };
    const tile: TilePaint = { kind: 'hatch', color: '#000', units: 'bounds', origin: { x: 4, y: 6 } };
    expect(paintToBoundsUnits(LINEAR, box)).toBe(LINEAR);
    expect(paintToBoundsUnits(tile, box)).toBe(tile);
  });

  it('leaves a solid fill alone', () => {
    const solid: Paint = { color: '#ff0000' };
    expect(paintToBoundsUnits(solid, { x: 0, y: 0, width: 10, height: 10 })).toBe(solid);
  });
});

describe('patterns', () => {
  const BOX = { x: 100, y: 50, width: 200, height: 80 };
  const SPEC: TilePatternSpec = { kind: 'hatch', color: '#0fb5a8' };

  it('rebases a bounds pattern by translation, leaving the tile unscaled', () => {
    const paint: TilePaint = { ...SPEC, units: 'bounds' };
    const out = paintToLocalUnits(paint, BOX) as PatternPaint;
    expect(out.units).toBe('local');
    expect(out.origin).toEqual({ x: 100, y: 50 });
    // A resize must reveal more tiles, not stretch them — so nothing about
    // the tile itself may change here.
    expect(out).toMatchObject(SPEC);
  });

  it('carries an existing origin as an offset from the box', () => {
    const paint: TilePaint = { ...SPEC, units: 'bounds', origin: { x: 4, y: -6 } };
    const out = paintToLocalUnits(paint, BOX) as PatternPaint;
    expect(out.origin).toEqual({ x: 104, y: 44 });
  });

  it('leaves a pattern in any other space untouched', () => {
    const world: TilePaint = { ...SPEC, units: 'world' };
    expect(paintToLocalUnits(world, BOX)).toBe(world);
  });

  it('round-trips through paintToBoundsUnits', () => {
    const original: TilePaint = { ...SPEC, units: 'bounds', origin: { x: 4, y: -6 } };
    const resolved = paintToLocalUnits(original, BOX);
    expect(paintToBoundsUnits(resolved, BOX)).toEqual(original);
  });
});

describe('a registered kind already in the target frame', () => {
  it('passes through without calling its converter, in both directions', () => {
    const shift = (fill: Paint, box: { x: number; y: number }, sign: number, units: string): Paint => {
      const f = fill as unknown as { origin: { x: number; y: number } };
      return { ...fill, origin: { x: f.origin.x + sign * box.x, y: f.origin.y + sign * box.y }, units } as unknown as Paint;
    };
    const release = registerPaintDrawKind({
      id: 'units-test-wash',
      toLocalUnits: (fill, box) => shift(fill, box, 1, 'local'),
      toBoundsUnits: (fill, box) => shift(fill, box, -1, 'bounds'),
    });
    try {
      const box = { x: 10, y: 20, width: 200, height: 40 };
      const bounds = { kind: 'units-test-wash', origin: { x: 0.5, y: 0.5 }, units: 'bounds' } as unknown as Paint;
      const local = { kind: 'units-test-wash', origin: { x: 50, y: 60 }, units: 'local' } as unknown as Paint;
      expect(paintToBoundsUnits(bounds, box)).toBe(bounds);
      expect(paintToLocalUnits(local, box)).toBe(local);
      expect(paintToLocalUnits(bounds, box)).toMatchObject({ origin: { x: 10.5, y: 20.5 }, units: 'local' });
    } finally {
      release();
    }
  });
});
