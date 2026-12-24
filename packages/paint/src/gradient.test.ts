import { describe, it, expect } from 'vitest';
import {
  isGradientPaint,
  sampleGradientStops,
  withGradientKind,
  gradientGeometry,
  gradientForBounds,
  resolveGradientStops,
  sampleResolvedStops,
} from './gradient';
import { srgbU8ToOklab, oklabToOklch, type ColorSpace } from './colorSpaces';
import { parseColor } from './color';
import { mixRgba } from './mix';
import type { GradStop, GradientPaint } from './paint';

const BW: GradStop[] = [
  { offset: 0, color: '#000000' },
  { offset: 1, color: '#ffffff' },
];

describe('sampleGradientStops', () => {
  it('takes the later of coincident stops at their shared offset', () => {
    const stops: GradStop[] = [
      { offset: 0, color: '#ff0000' }, { offset: 0.5, color: '#00ff00' },
      { offset: 0.5, color: '#0000ff' }, { offset: 1, color: '#ffffff' },
    ];
    expect(sampleGradientStops(stops, 0.5)).toBe('#0000ff');
    expect(sampleGradientStops(stops, 0.4999999)).not.toBe('#0000ff');
    expect(sampleGradientStops([{ offset: 0, color: '#ff0000' }, { offset: 0, color: '#0000ff' }, { offset: 1, color: '#ffffff' }], 0)).toBe('#0000ff');
    expect(sampleGradientStops(stops, Number.NaN)).toBe('#ff0000');
  });

  it('returns the endpoint colors at the ends', () => {
    expect(sampleGradientStops(BW, 0)).toBe('#000000');
    expect(sampleGradientStops(BW, 1)).toBe('#ffffff');
  });

  it('interpolates linearly between neighbors', () => {
    expect(sampleGradientStops(BW, 0.5)).toBe('#808080');
  });

  it('extends flat past either end rather than extrapolating', () => {
    expect(sampleGradientStops(BW, -5)).toBe('#000000');
    expect(sampleGradientStops(BW, 5)).toBe('#ffffff');
  });

  it('sorts unordered stops before sampling', () => {
    const unordered: GradStop[] = [
      { offset: 1, color: '#ffffff' },
      { offset: 0, color: '#000000' },
    ];
    expect(sampleGradientStops(unordered, 0.5)).toBe('#808080');
  });

  it('interpolates alpha, so a fade to transparent samples half-transparent', () => {
    const fade: GradStop[] = [
      { offset: 0, color: '#ff0000ff' },
      { offset: 1, color: '#ff000000' },
    ];
    expect(sampleGradientStops(fade, 0.5)).toBe('#ff000080');
  });

  it('renders coincident stops as a hard break rather than a ramp', () => {
    const hard: GradStop[] = [
      { offset: 0, color: '#000000' },
      { offset: 0.5, color: '#000000' },
      { offset: 0.5, color: '#ffffff' },
      { offset: 1, color: '#ffffff' },
    ];
    // Which color lands exactly on the discontinuity is an arbitrary
    // tie-break; that it is flat on both sides of it is the contract.
    expect(sampleGradientStops(hard, 0.49)).toBe('#000000');
    expect(sampleGradientStops(hard, 0.51)).toBe('#ffffff');
  });

  it('does not produce NaN when two stops share an offset', () => {
    const coincident: GradStop[] = [
      { offset: 0.5, color: '#000000' },
      { offset: 0.5, color: '#ffffff' },
    ];
    expect(sampleGradientStops(coincident, 0.5)).toMatch(/^#[0-9a-f]{6}$/);
  });

  it('handles the degenerate lists a mid-edit stop strip can produce', () => {
    expect(sampleGradientStops([], 0.5)).toBe('#00000000');
    expect(sampleGradientStops([{ offset: 0.2, color: '#123456' }], 0.9)).toBe('#123456');
  });

  it('reads a NaN position as the first stop rather than a NaN color', () => {
    expect(sampleGradientStops(BW, Number.NaN)).toBe(sampleGradientStops(BW, 0));
  });
});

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

describe('interpolation space', () => {
  const RB: GradStop[] = [
    { offset: 0, color: '#ff0000' },
    { offset: 1, color: '#0000ff' },
  ];

  const chromaOf = (c: readonly number[]): number => {
    const lab = srgbU8ToOklab(c[0] * 255, c[1] * 255, c[2] * 255);
    return oklabToOklch(lab[0], lab[1], lab[2])[1];
  };

  it('defaults to rgb, which is what every existing caller gets', () => {
    expect(sampleGradientStops(RB, 0.5)).toBe(sampleGradientStops(RB, 0.5, 'rgb'));
    expect(sampleGradientStops(RB, 0.5)).toBe('#800080');
  });

  it('keeps chroma through the midpoint in oklch, where rgb loses it', () => {
    const rgbMid = parseColor(sampleGradientStops(RB, 0.5, 'rgb'));
    const lchMid = parseColor(sampleGradientStops(RB, 0.5, 'oklch'));
    expect(chromaOf(lchMid)).toBeGreaterThan(chromaOf(rgbMid) * 1.2);
  });

  it('puts black-to-white halfway by OKLab lightness, which sRGB overshoots', () => {
    const lightnessOf = (c: readonly number[]): number =>
      srgbU8ToOklab(c[0] * 255, c[1] * 255, c[2] * 255)[0];
    expect(lightnessOf(parseColor(sampleGradientStops(BW, 0.5, 'oklab')))).toBeCloseTo(0.5, 2);
    expect(lightnessOf(parseColor(sampleGradientStops(BW, 0.5, 'rgb')))).toBeGreaterThan(0.55);
  });

  it('blends an unknown space, as untyped data can name, through OKLab', () => {
    const space = 'lab' as unknown as ColorSpace;
    for (const t of [0, 0.3, 0.5, 1]) {
      expect(sampleResolvedStops(resolveGradientStops(RB), t, space)).toEqual(sampleResolvedStops(resolveGradientStops(RB), t, 'oklab'));
      expect(sampleGradientStops(RB, t, space)).toBe(sampleGradientStops(RB, t, 'oklab'));
    }
  });

  it('interpolates alpha linearly whatever the space', () => {
    const fade: GradStop[] = [
      { offset: 0, color: 'rgba(255,0,0,1)' },
      { offset: 1, color: 'rgba(0,0,255,0)' },
    ];
    for (const space of ['rgb', 'oklab', 'oklch'] as const) {
      const mid = parseColor(sampleGradientStops(fade, 0.5, space));
      expect(mid[3]).toBeCloseTo(0.5, 2);
    }
  });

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

  it('returns the endpoint colors unchanged in every space', () => {
    for (const space of ['rgb', 'oklab', 'oklch'] as const) {
      expect(sampleGradientStops(RB, 0, space)).toBe('#ff0000');
      expect(sampleGradientStops(RB, 1, space)).toBe('#0000ff');
    }
  });
});

describe('sampleResolvedStops alpha', () => {
  it('blends stops premultiplied, so a transparent stop lends no color', () => {
    const stops = resolveGradientStops([{ offset: 0, color: '#ff0000' }, { offset: 1, color: 'transparent' }]);
    for (const space of ['rgb', 'oklab', 'oklch'] as const) {
      const [r, g, b, a] = sampleResolvedStops(stops, 0.5, space);
      [r, g, b].forEach((v, i) => expect(v, space).toBeCloseTo([1, 0, 0][i]!, 6));
      expect(a).toBeCloseTo(0.5, 12);
    }
  });

  it('weighs each side by its opacity between two partly transparent stops', () => {
    const stops = resolveGradientStops([{ offset: 0, color: 'rgb(255 0 0 / 0.75)' }, { offset: 1, color: 'rgb(0 0 255 / 0.25)' }]);
    const [r, g, b, a] = sampleResolvedStops(stops, 0.5);
    expect(a).toBeCloseTo(0.5, 12);
    expect(r).toBeCloseTo(0.75, 12);
    expect(g).toBe(0);
    expect(b).toBeCloseTo(0.25, 12);
  });

  it('turns an oklch hue as CSS does, unweighted by alpha', () => {
    const from = [1, 0, 0, 1] as const, to = [0, 0, 1, 0.25] as const;
    const got = sampleResolvedStops([{ offset: 0, rgba: from }, { offset: 1, rgba: to }], 0.5, 'oklch');
    expect(got).toEqual(mixRgba(from, to, 0.5, 'oklch'));
  });

  it('is transparent black between two clear stops', () => {
    const stops = resolveGradientStops([{ offset: 0, color: '#ff000000' }, { offset: 1, color: '#0000ff00' }]);
    expect(sampleResolvedStops(stops, 0.5)).toEqual([0, 0, 0, 0]);
  });

  it('places a stop whose offset is not finite evenly between its neighbors', () => {
    const stops = resolveGradientStops([{ offset: 0, color: '#f00' }, { offset: Number.NaN, color: '#0f0' }, { offset: 1, color: '#00f' }]);
    expect(stops.map((s) => s.offset)).toEqual([0, 0.5, 1]);
    expect(resolveGradientStops([])).toEqual([]);
  });
});
