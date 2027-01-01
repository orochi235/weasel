import { describe, it, expect } from 'vitest';
import {
  isGradientPaint,
  withGradientKind,
  gradientGeometry,
  gradientForBounds,
  lerpPremultiplied,
} from './gradient';
import { mixRgba } from './mix';
import type { GradStop, GradientPaint } from './paint';

const BW: GradStop[] = [
  { offset: 0, color: '#000000' },
  { offset: 1, color: '#ffffff' },
];

describe('gradientGeometry', () => {
  it('reads a linear gradient as midpoint, half-length and direction', () => {
    const g = gradientGeometry({
      kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 100, y: 0 }, stops: BW,
    });
    expect(g.center).toEqual({ x: 50, y: 0 });
    expect(g.radius).toBe(50);
    expect(g.angle).toBe(0);
  });
});

describe('withGradientKind', () => {
  it('keeps a transform between radial and conic, and draws a linear one along the axis it makes', () => {
    const radial: GradientPaint = { kind: 'radial-gradient', center: { x: 10, y: 20 }, radius: 5, transform: [2, 1, 0, 1], stops: BW };
    expect(withGradientKind(radial, 'conic-gradient')).toMatchObject({ transform: [2, 1, 0, 1] });
    const linear = withGradientKind(radial, 'linear-gradient');
    expect(linear).toMatchObject({ from: { x: 0, y: 15 }, to: { x: 20, y: 25 } });
    expect(linear).not.toHaveProperty('transform');
  });

  const linear: GradientPaint = {
    kind: 'linear-gradient',
    from: { x: 0, y: 0 },
    to: { x: 100, y: 0 },
    stops: BW,
    units: 'local',
    opacity: 0.5,
  };

  it('is identity when the kind already matches', () => {
    expect(withGradientKind(linear, 'linear-gradient')).toBe(linear);
  });

  it('carries stops, units and opacity across a kind change', () => {
    const radial = withGradientKind(linear, 'radial-gradient');
    expect(radial.stops).toBe(BW);
    expect(radial.units).toBe('local');
    expect(radial.opacity).toBe(0.5);
  });

  it('keeps the center fixed when going linear → radial', () => {
    const radial = withGradientKind(linear, 'radial-gradient');
    expect(radial).toMatchObject({ kind: 'radial-gradient', center: { x: 50, y: 0 }, radius: 50 });
  });

  it('round-trips linear → radial → linear back to the original segment', () => {
    const back = withGradientKind(withGradientKind(linear, 'radial-gradient'), 'linear-gradient');
    expect(back).toMatchObject({ from: { x: 0, y: 0 }, to: { x: 100, y: 0 } });
  });

  it('loses segment direction through radial, which stores no angle, but keeps center and length', () => {
    const vertical: GradientPaint = {
      kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 0, y: 80 }, stops: BW,
    };
    const back = withGradientKind(withGradientKind(vertical, 'radial-gradient'), 'linear-gradient');
    if (back.kind !== 'linear-gradient') throw new Error('unreachable');
    expect(back).toMatchObject({ from: { x: -40, y: 40 }, to: { x: 40, y: 40 } });
  });

  it('preserves direction and center through conic, which stores an angle but no length', () => {
    const vertical: GradientPaint = {
      kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 0, y: 80 }, stops: BW,
    };
    const back = withGradientKind(withGradientKind(vertical, 'conic-gradient'), 'linear-gradient');
    if (back.kind !== 'linear-gradient') throw new Error('unreachable');
    expect(back.from.x).toBeCloseTo(0);
    expect(back.to.x).toBeCloseTo(0);
    expect(back.to.y).toBeGreaterThan(back.from.y);
    expect((back.from.y + back.to.y) / 2).toBeCloseTo(40);
  });

  it('carries the angle into a conic gradient', () => {
    const conic = withGradientKind(linear, 'conic-gradient');
    expect(conic).toMatchObject({ kind: 'conic-gradient', center: { x: 50, y: 0 }, angle: 0 });
  });

  it('gives a conic gradient a usable arm, so conic → linear is not degenerate', () => {
    const conic: GradientPaint = {
      kind: 'conic-gradient', center: { x: 10, y: 10 }, angle: 0, stops: BW,
    };
    const asLinear = withGradientKind(conic, 'linear-gradient');
    if (asLinear.kind !== 'linear-gradient') throw new Error('unreachable');
    expect(Math.hypot(asLinear.to.x - asLinear.from.x, asLinear.to.y - asLinear.from.y)).toBeGreaterThan(0);
  });
});

describe('gradientForBounds', () => {
  const bounds = { x: 10, y: 20, width: 100, height: 50 };

  it('spans a linear gradient across the box, left to right', () => {
    expect(gradientForBounds('linear-gradient', bounds, BW, 'local')).toMatchObject({
      kind: 'linear-gradient',
      from: { x: 10, y: 45 },
      to: { x: 110, y: 45 },
      units: 'local',
    });
  });

  it('centers a radial gradient and sizes it to the larger side', () => {
    expect(gradientForBounds('radial-gradient', bounds, BW)).toMatchObject({
      kind: 'radial-gradient',
      center: { x: 60, y: 45 },
      radius: 50,
    });
  });

  it('centers a conic gradient at zero angle', () => {
    expect(gradientForBounds('conic-gradient', bounds, BW)).toMatchObject({
      kind: 'conic-gradient',
      center: { x: 60, y: 45 },
      angle: 0,
    });
  });

  it("spans the node's own box in 'bounds' units, whatever box it is given", () => {
    const center = { x: 0.5, y: 0.5 };
    expect(gradientForBounds('linear-gradient', bounds, BW, 'bounds')).toMatchObject({ from: { x: 0, y: 0.5 }, to: { x: 1, y: 0.5 } });
    expect(gradientForBounds('radial-gradient', bounds, BW, 'bounds')).toMatchObject({ center, radius: 0.5 });
    expect(gradientForBounds('conic-gradient', bounds, BW, 'bounds')).toMatchObject({ center, angle: 0 });
  });
});

describe('conic conversions respect the unit system', () => {
  const conicIn = (units: GradientPaint['units']): GradientPaint => ({
    kind: 'conic-gradient', center: { x: 0.5, y: 0.5 }, angle: 0, stops: BW, units,
  });

  it('keeps a bounds conic → radial inside its own box', () => {
    const radial = withGradientKind(conicIn('bounds'), 'radial-gradient');
    if (radial.kind !== 'radial-gradient') throw new Error('unreachable');
    // A pixel-flavored default here would be fifty times the box.
    expect(radial.radius).toBeLessThanOrEqual(1);
    expect(radial.radius).toBeGreaterThan(0);
  });

  it('keeps a bounds conic → linear inside its own box', () => {
    const linear = withGradientKind(conicIn('bounds'), 'linear-gradient');
    if (linear.kind !== 'linear-gradient') throw new Error('unreachable');
    for (const p of [linear.from, linear.to]) {
      expect(p.x).toBeGreaterThanOrEqual(-0.01);
      expect(p.x).toBeLessThanOrEqual(1.01);
    }
  });

  it('still uses a pixel-scale arm for a gradient in absolute units', () => {
    const radial = withGradientKind(conicIn('world'), 'radial-gradient');
    if (radial.kind !== 'radial-gradient') throw new Error('unreachable');
    expect(radial.radius).toBeGreaterThan(1);
  });
});

describe('isGradientPaint', () => {
  const stops = [{ offset: 0, color: '#000' }, { offset: 1, color: '#fff' }];

  it('accepts all three gradient kinds', () => {
    expect(isGradientPaint({ kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 1, y: 0 }, stops })).toBe(true);
    expect(isGradientPaint({ kind: 'radial-gradient', center: { x: 0, y: 0 }, radius: 1, stops })).toBe(true);
    expect(isGradientPaint({ kind: 'conic-gradient', center: { x: 0, y: 0 }, angle: 0, stops })).toBe(true);
  });

  it('rejects everything else, absence included', () => {
    expect(isGradientPaint({ kind: 'solid', color: '#f00' })).toBe(false);
    expect(isGradientPaint(null)).toBe(false);
    expect(isGradientPaint(undefined)).toBe(false);
  });
});

describe('withGradientKind, over a blend', () => {
  const RB: GradStop[] = [
    { offset: 0, color: '#ff0000' },
    { offset: 1, color: '#0000ff' },
  ];

  it('survives a kind switch, which rebuilds the paint field by field', () => {
    const linear: GradientPaint = {
      kind: 'linear-gradient',
      from: { x: 0, y: 0 }, to: { x: 1, y: 0 },
      stops: RB, units: 'bounds', interpolate: 'oklch', hue: 'longer',
    };
    for (const kind of ['radial-gradient', 'conic-gradient'] as const) {
      expect(withGradientKind(linear, kind)).toMatchObject({ interpolate: 'oklch', hue: 'longer', stops: RB });
    }
  });
});

describe('lerpPremultiplied', () => {
  const close = (got: readonly number[], want: readonly number[]): void => want.forEach((v, i) => expect(got[i]).toBeCloseTo(v, 6));

  it('keeps the color going from one clear end to the other, which mixRgba lets go of', () => {
    close(lerpPremultiplied([1, 0, 0, 0], [0, 0, 1, 0], 0.25), [0.75, 0, 0.25, 0]);
    for (const space of ['rgb', 'srgb-linear', 'hsl', 'oklab', 'oklch'] as const) {
      close(lerpPremultiplied([1, 0, 0, 0], [1, 0, 0, 0], 0.5, space), [1, 0, 0, 0]);
      expect(mixRgba([1, 0, 0, 0], [1, 0, 0, 0], 0.5, space)).toEqual([0, 0, 0, 0]);
    }
  });

  it('is a clear end in its own color at that end', () => {
    close(lerpPremultiplied([1, 0, 0, 0], [0, 0, 1, 1], 0, 'oklch'), [1, 0, 0, 0]);
    close(lerpPremultiplied([1, 0, 0, 1], [0, 0, 1, 0], 1, 'oklch'), [0, 0, 1, 0]);
  });

  it('lends no color from a clear end between the two', () => {
    close(lerpPremultiplied([1, 0, 0, 0], [0, 0, 1, 1], 0.5), [0, 0, 1, 0.5]);
  });
});
