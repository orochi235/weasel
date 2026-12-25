/** The pieces a PDF draws a gradient's ramp in, held to the colors the canvas reads along it. */
import { COLOR_SPACES, colorSampler, type GradStop } from '@weasel-js/paint';
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type { Rgba } from './color';
import { type Gradient, type RampPiece, rampPieces } from './gradientRamp';
import { PLAIN } from './plainGradients.fixture';
import { NO_FONTS } from './testing/noFonts';
import { writePdf } from './writePdf';

const linear = (stops: readonly GradStop[], fields: object = {}): Gradient =>
  ({ kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 1, y: 0 }, stops, ...fields }) as unknown as Gradient;
const eased = (ease: unknown, fields: object = {}) => linear([{ offset: 0, color: '#ff0000' }, { offset: 1, color: '#0000ff', ease: ease as GradStop['ease'] }], fields);

/** What `pieces` paint at `t`, premultiplied, as two colors of no alpha look alike. */
function drawn(pieces: readonly RampPiece[], t: number): number[] {
  const p = pieces.find(({ lo, hi }) => t >= lo && t < hi)!;
  const f = (t - p.lo) / (p.hi - p.lo);
  return premultiplied(p.c0.map((v, i) => v + (p.c1[i]! - v) * f) as Rgba);
}
const premultiplied = ([r, g, b, a]: readonly [number, number, number, number]): number[] => [r * a, g * a, b * a, a];

/** How far the pieces stray from the canvas's ramp at the most, at even places and inside each piece, in 8-bit levels. */
function apart(paint: Gradient): number {
  const [pieces, at] = [rampPieces(paint, null), colorSampler(paint)];
  const inside = pieces.filter(({ lo, hi }) => lo >= 0 && hi <= 1 && hi - lo > 2e-6).flatMap(({ lo, hi }) => [0.05, 0.31, 0.52, 0.79, 0.95].map((f) => lo + (hi - lo) * f));
  return 255 * Math.max(...[...Array.from({ length: 331 }, (_, i) => (i + 0.37) / 331), ...inside].flatMap((t) => {
    const want = premultiplied(at(t));
    return drawn(pieces, t).map((v, c) => Math.abs(v - want[c]!));
  }));
}

describe('rampPieces', () => {
  it('draws a plain sRGB gradient as one piece between each two stops', () => {
    const paint = linear([{ offset: 1, color: '#0000ff' }, { offset: 0.25, color: '#ff0000' }]);
    expect(rampPieces(paint, null)).toEqual([
      { lo: 0, hi: 0.25, c0: [1, 0, 0, 1], c1: [1, 0, 0, 1] }, { lo: 0.25, hi: 1, c0: [1, 0, 0, 1], c1: [0, 0, 1, 1] },
    ]);
  });

  it('follows every easing, space, and hue direction as the canvas draws it', () => {
    const eases: GradStop['ease'][] = [
      undefined, 'ease-in', 'ease-in-out', 'easeInBack', 'easeInOutBack', 'easeInElastic', 'easeOutElastic', 'easeInOutElastic', 'easeOutBounce', 'easeInOutBounce', 'easeInOutExpo', 'easeInCirc',
      { bezier: [0.4, -0.5, 0.2, 1.6] }, { bezier: [0.3, 3, 0.7, -2] }, { bezier: [0, 1, 0, 1] }, { steps: 5 }, { linear: [0, [1.4, 0.3], [-0.4, 0.6], 1] }, { linear: [0.5, 1] },
    ];
    const over: string[] = [];
    for (const interpolate of COLOR_SPACES) for (const hue of ['shorter', 'longer'] as const) for (const ease of eases) {
      for (const paint of [
        linear([{ offset: -0.3, color: '#ff2000' }, { offset: 0.4, color: '#20c04080', ease }, { offset: 1.2, color: '#3050ff', ease }], { interpolate, hue }),
        linear([{ offset: 0, color: '#ff0000' }, { offset: 1.7, color: '#0000ff', ease }], { interpolate, hue }),
        linear([{ offset: 0, color: '#ff200010' }, { offset: 1, color: '#20c040', ease }], { interpolate, hue }),
      ]) {
        const off = apart(paint);
        if (off > 2) over.push(`${off.toFixed(2)} ${paint.stops[0]!.color} ${interpolate} ${hue} ${JSON.stringify(ease)}`);
      }
    }
    expect(over).toEqual([]);
  }, 60_000);

  it.each([[0, 1e4], [-1e4, 1e4], [-1e308, 1e308], [0, 1e308], [-1e308, 0.5]])('draws stops at %s and %s in as many pieces as any', (from, to) => {
    for (const interpolate of COLOR_SPACES) for (const ease of [undefined, 'ease-in', { steps: 3 }] as const) {
      const paint = linear([{ offset: from, color: '#ff0000' }, { offset: to, color: '#0000ff', ease }], { interpolate, hue: 'longer' });
      const pieces = rampPieces(paint, null);
      expect(pieces.length).toBeLessThan(200);
      expect(pieces.every((p) => [p.lo, p.hi, ...p.c0, ...p.c1].every(Number.isFinite))).toBe(true);
      expect(apart(paint)).toBeLessThanOrEqual(2);
    }
  });

  it('draws an easing with the largest numbers there are as the canvas does', () => {
    // A polar space's hue would turn thousands of times around.
    for (const interpolate of ['rgb', 'srgb-linear', 'oklab']) for (const ease of [{ bezier: [0.5, 1e308, 0.5, 1] }, { linear: [0, 1e308, -1e308, 1] }]) {
      expect(apart(eased(ease, { interpolate }))).toBeLessThanOrEqual(2);
    }
  });

  it('draws an easing held in a typed array or a Set, or with a jump there is none of, as the canvas does', () => {
    const cases: [unknown, unknown][] = [
      [{ linear: new Float32Array([0, 0.25, 1]) }, { linear: [0, 0.25, 1] }], [{ linear: new Set([0, 0.2, 1]) }, { linear: [0, 0.2, 1] }],
      [{ linear: [0, new Set([0.2, 0.5]), 1] }, { linear: [0, [0.2, 0.5], 1] }], [{ steps: 2, jump: 2n }, { steps: 2 }],
    ];
    for (const [ease, plain] of cases) expect(rampPieces(eased(ease), null)).toEqual(rampPieces(eased(plain), null));
  });

  it('draws an easing changed in place as the canvas first drew it', () => {
    const ease = { steps: 2 };
    const paint = eased(ease);
    const at = colorSampler(paint)(0.3);
    ease.steps = 5;
    expect(colorSampler(paint)(0.3)).toEqual(at);
    expect(rampPieces(paint, null)).toEqual(rampPieces(eased({ steps: 2 }), null));
  });

  it('turns the longer way around inside a span however narrow', () => {
    const narrow = linear([{ offset: 0.5, color: '#ff0000' }, { offset: 0.51, color: '#ff8000' }], { interpolate: 'hsl', hue: 'longer' });
    expect(drawn(rampPieces(narrow, null), 0.505)[2]).toBeCloseTo(colorSampler(narrow)(0.505)[2], 1);
    expect(colorSampler(narrow)(0.505)[2]).toBeGreaterThan(0.9);
  });

  it('holds the hue still between two shades of one, though it goes the longer way around', () => {
    for (const interpolate of ['hsl', 'oklch'] as const) for (const [from, to] of [['#ff0000', '#800000'], ['#0000ff', '#000080']] as const) {
      const stops = [{ offset: 0, color: from }, { offset: 1, color: to }];
      expect(rampPieces(linear(stops, { interpolate, hue: 'longer' }), null)).toEqual(rampPieces(linear(stops, { interpolate }), null));
    }
  });

  it('keeps a stepped easing hard, its steps on both sides of each break and at both ends', () => {
    const reds = (paint: Gradient, ts: number[]) => ts.map((t) => Math.round(drawn(rampPieces(paint, null), t)[0]! * 100));
    expect(reds(eased({ steps: 4 }), [0, 0.2499999, 0.2500001, 0.4999999, 0.5000001, 0.9999999])).toEqual([100, 100, 75, 75, 50, 25]);
    // A place no even sample falls on, where one falls a rounding error to either side.
    const offset = linear([{ offset: 0.1, color: '#ff0000' }, { offset: 0.7, color: '#000000', ease: { steps: 4 } }]);
    expect(reds(offset, [0.2499999, 0.2500001, 0.3999999, 0.4000001, 0.5499999, 0.5500001])).toEqual([100, 75, 75, 50, 50, 25]);
    const both = eased({ steps: 3, jump: 'both' });
    expect(reds(both, [0, 0.3333333, 0.3333334, 0.9999999])).toEqual([75, 75, 50, 25]);
    // Past 0 the renderer draws the stop's own color, and past 1 the last one's.
    const pieces = rampPieces(both, null);
    expect([pieces[0]!.c0, pieces.at(-1)!.c1].map(([r, , b]) => [r, b])).toEqual([[1, 0], [0, 1]]);
  });

  it('keeps a hard break between two stops at one place, easings and all', () => {
    const paint = linear([{ offset: 0, color: '#ff0000' }, { offset: 0.5, color: '#00ff00', ease: 'ease-in' }, { offset: 0.5, color: '#0000ff', ease: 'ease-in' }, { offset: 1, color: '#ffffff' }], { interpolate: 'hsl', hue: 'longer' });
    const pieces = rampPieces(paint, null);
    const i = pieces.findIndex(({ lo }) => lo === 0.5);
    [[0, 1, 0, 1], [0, 0, 1, 1]].forEach((want, k) => [pieces[i - 1]!.c1, pieces[i]!.c0][k]!.forEach((v, c) => expect(v).toBeCloseTo(want[c]!, 6)));
  });

  it('holds every channel to 0..1 where an easing overshoots', () => {
    const past = eased({ linear: [0, [1.5, 0.4], [-0.5, 0.6], 1] }, { interpolate: 'oklch' });
    for (const { c0, c1 } of rampPieces(past, null)) for (const v of [...c0, ...c1]) expect(v >= 0 && v <= 1).toBe(true);
  });

  it('draws an easing, a direction, or a space there is none of as the canvas does', () => {
    for (const ease of ['none such', null, 3, {}, { steps: 0 }]) {
      expect(rampPieces(eased(ease, { interpolate: null, hue: null }), null)).toEqual(rampPieces(eased(undefined), null));
      expect(rampPieces(eased(ease, { interpolate: 'none such', hue: 'around' }), null)).toEqual(rampPieces(eased(undefined, { interpolate: 'oklab' }), null));
    }
  });
});

describe('a plain sRGB gradient in a PDF', () => {
  /** The bytes of each file on 2026-12-24, before a gradient could be eased. */
  const WRITTEN = {
    opaque: 'ff1080c5dd7d988afd28d8d498248d9d40def55781fcffcc819b87c0501623df',
    fading: '3aa4305395b0af0158c75699ef2e96feeb20487d811d16fcc660ae57d96dd8fc',
    hard: '39e5dd84fb43202e560fca7f41ff3d8890551579d2028abdbabb3fe08eb3ddc9',
    conic: '3a3d4dea3443f6b32c472bff7f5452b22c949f69b1851d9d770d309319307164',
    matrix: 'a6a32d15cbd9608075f0ed98d4e27114690c4fab1b9c26f2b1e61d5ff9547bf5',
  };

  it('is written byte for byte as it was', async () => {
    const got = await Promise.all(PLAIN.map(async ([name, commands]) => {
      const { bytes } = await writePdf([{ width: 100, height: 100, commands: [...commands] }], { fonts: NO_FONTS, compress: false });
      return [name, createHash('sha256').update(bytes).digest('hex')];
    }));
    expect(Object.fromEntries(got)).toEqual(WRITTEN);
  });
});
