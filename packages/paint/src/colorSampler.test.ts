/** What a gradient's stops read as along the ramp they make, through `sampleColorRamp` and `colorSampler`. */
import { describe, expect, it } from 'vitest';
import { parseColor } from './color';
import { COLOR_SPACES, oklabToOklch, srgbU8ToOklab, type ColorSpace } from './colorSpaces';
import { mixRgba } from './mix';
import type { GradStop } from './paint';
import { colorSampler, sampleColorRamp } from './ramp';

const BW: GradStop[] = [
  { offset: 0, color: '#000000' },
  { offset: 1, color: '#ffffff' },
];

const hexAt = (stops: readonly GradStop[], t: number, interpolate?: ColorSpace): string => sampleColorRamp({ stops, interpolate }, t);

describe('sampleColorRamp, over a gradient\'s stops', () => {
  it('takes the later of coincident stops at their shared offset', () => {
    const stops: GradStop[] = [
      { offset: 0, color: '#ff0000' }, { offset: 0.5, color: '#00ff00' },
      { offset: 0.5, color: '#0000ff' }, { offset: 1, color: '#ffffff' },
    ];
    expect(hexAt(stops, 0.5)).toBe('#0000ff');
    expect(hexAt(stops, 0.4999999)).not.toBe('#0000ff');
    expect(hexAt([{ offset: 0, color: '#ff0000' }, { offset: 0, color: '#0000ff' }, { offset: 1, color: '#ffffff' }], 0)).toBe('#0000ff');
    expect(hexAt(stops, Number.NaN)).toBe('#ff0000');
  });

  it('returns the endpoint colors at the ends', () => {
    expect(hexAt(BW, 0)).toBe('#000000');
    expect(hexAt(BW, 1)).toBe('#ffffff');
  });

  it('interpolates linearly between neighbors', () => {
    expect(hexAt(BW, 0.5)).toBe('#808080');
  });

  it('extends flat past either end rather than extrapolating', () => {
    expect(hexAt(BW, -5)).toBe('#000000');
    expect(hexAt(BW, 5)).toBe('#ffffff');
  });

  it('sorts unordered stops before sampling', () => {
    const unordered: GradStop[] = [
      { offset: 1, color: '#ffffff' },
      { offset: 0, color: '#000000' },
    ];
    expect(hexAt(unordered, 0.5)).toBe('#808080');
  });

  it('interpolates alpha, so a fade to transparent samples half-transparent', () => {
    const fade: GradStop[] = [
      { offset: 0, color: '#ff0000ff' },
      { offset: 1, color: '#ff000000' },
    ];
    expect(hexAt(fade, 0.5)).toBe('#ff000080');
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
    expect(hexAt(hard, 0.49)).toBe('#000000');
    expect(hexAt(hard, 0.51)).toBe('#ffffff');
  });

  it('does not produce NaN when two stops share an offset', () => {
    const coincident: GradStop[] = [
      { offset: 0.5, color: '#000000' },
      { offset: 0.5, color: '#ffffff' },
    ];
    expect(hexAt(coincident, 0.5)).toMatch(/^#[0-9a-f]{6}$/);
  });

  it('handles the degenerate lists a mid-edit stop strip can produce', () => {
    expect(hexAt([], 0.5)).toBe('#00000000');
    expect(hexAt([{ offset: 0.2, color: '#123456' }], 0.9)).toBe('#123456');
  });

  it('reads a NaN position as the first stop rather than a NaN color', () => {
    expect(hexAt(BW, Number.NaN)).toBe(hexAt(BW, 0));
  });
});

describe('sampleColorRamp, in a space', () => {
  const RB: GradStop[] = [
    { offset: 0, color: '#ff0000' },
    { offset: 1, color: '#0000ff' },
  ];

  const chromaOf = (c: readonly number[]): number => {
    const lab = srgbU8ToOklab(c[0] * 255, c[1] * 255, c[2] * 255);
    return oklabToOklch(lab[0], lab[1], lab[2])[1];
  };

  it('defaults to rgb', () => {
    expect(hexAt(RB, 0.5)).toBe(hexAt(RB, 0.5, 'rgb'));
    expect(hexAt(RB, 0.5)).toBe('#800080');
  });

  it('keeps chroma through the midpoint in oklch, where rgb loses it', () => {
    const rgbMid = parseColor(hexAt(RB, 0.5, 'rgb'));
    const lchMid = parseColor(hexAt(RB, 0.5, 'oklch'));
    expect(chromaOf(lchMid)).toBeGreaterThan(chromaOf(rgbMid) * 1.2);
  });

  it('puts black-to-white halfway by OKLab lightness, which sRGB overshoots', () => {
    const lightnessOf = (c: readonly number[]): number =>
      srgbU8ToOklab(c[0] * 255, c[1] * 255, c[2] * 255)[0];
    expect(lightnessOf(parseColor(hexAt(BW, 0.5, 'oklab')))).toBeCloseTo(0.5, 2);
    expect(lightnessOf(parseColor(hexAt(BW, 0.5, 'rgb')))).toBeGreaterThan(0.55);
  });

  it('blends an unknown space, as untyped data can name, through OKLab', () => {
    const space = 'lab' as unknown as ColorSpace;
    for (const t of [0, 0.3, 0.5, 1]) {
      expect(hexAt(RB, t, space)).toBe(hexAt(RB, t, 'oklab'));
    }
  });

  it('interpolates alpha linearly whatever the space', () => {
    const fade: GradStop[] = [
      { offset: 0, color: 'rgba(255,0,0,1)' },
      { offset: 1, color: 'rgba(0,0,255,0)' },
    ];
    for (const space of COLOR_SPACES) {
      const mid = parseColor(hexAt(fade, 0.5, space));
      expect(mid[3]).toBeCloseTo(0.5, 2);
    }
  });

  it('returns the endpoint colors unchanged in every space', () => {
    for (const space of COLOR_SPACES) {
      expect(hexAt(RB, 0, space)).toBe('#ff0000');
      expect(hexAt(RB, 1, space)).toBe('#0000ff');
    }
  });
});

describe('colorSampler, over stops of any alpha', () => {
  const read = (stops: GradStop[], t: number, interpolate?: ColorSpace) => colorSampler({ stops, interpolate })(t);

  it('blends stops premultiplied, so a transparent stop lends no color', () => {
    for (const space of COLOR_SPACES) {
      const [r, g, b, a] = read([{ offset: 0, color: '#ff0000' }, { offset: 1, color: 'transparent' }], 0.5, space);
      [r, g, b].forEach((v, i) => expect(v, space).toBeCloseTo([1, 0, 0][i]!, 6));
      expect(a).toBeCloseTo(0.5, 12);
    }
  });

  it('weighs each side by its opacity between two partly transparent stops', () => {
    const [r, g, b, a] = read([{ offset: 0, color: 'rgb(255 0 0 / 0.75)' }, { offset: 1, color: 'rgb(0 0 255 / 0.25)' }], 0.5);
    expect(a).toBeCloseTo(0.5, 12);
    expect(r).toBeCloseTo(0.75, 12);
    expect(g).toBe(0);
    expect(b).toBeCloseTo(0.25, 12);
  });

  it('turns an oklch hue as CSS does, unweighted by alpha', () => {
    const got = read([{ offset: 0, color: '#f00' }, { offset: 1, color: 'rgb(0 0 255 / 0.25)' }], 0.5, 'oklch');
    mixRgba([1, 0, 0, 1], [0, 0, 1, 0.25], 0.5, 'oklch').forEach((v, i) => expect(got[i]).toBeCloseTo(v, 12));
  });
});
