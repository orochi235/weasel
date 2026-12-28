import { describe, expect, it } from 'vitest';
import type { Ease } from '@msb235/blits';
import { rgbaToHex } from './color';
import { BLENDS, HARD_PAIRS, NAMED_EASES, ROUGH_EASES, worstApart } from './pbt.fixture';
import { hexBlend, lendColor, plainSamples, straightBlend, straightSamples } from './plainStops';
import { colorSampler, type ColorRamp } from './ramp';
import { rampSamples } from './rampSamples';
import { followSamples } from './strays';

const hexStops = (ramp: ColorRamp, space = ramp.interpolate!) =>
  plainSamples(ramp, hexBlend(space))
    .flatMap(({ t, before, after }) => [{ offset: t, color: rgbaToHex(before) }, { offset: t, color: rgbaToHex(after) }]);

describe('plainSamples', () => {
  it('places stops a plain blend draws within 2 of 255 levels of the ramp, in its own space or in sRGB', () => {
    const over: string[] = [];
    for (const [a, b] of HARD_PAIRS) for (const blend of BLENDS) for (const ease of [undefined, ...NAMED_EASES, ...ROUGH_EASES]) {
      const ramp: ColorRamp = { ...blend, stops: [a, { offset: 1, color: b, ease }] };
      for (const interpolate of new Set([blend.interpolate, 'rgb'] as const)) {
        const stops = hexStops(ramp, interpolate);
        const worst = worstApart(colorSampler({ stops, interpolate }), colorSampler(ramp), stops.map((s) => s.offset), 300);
        if (worst > 2) over.push(`${worst.toFixed(2)} ${a} ${b} ${blend.interpolate} ${blend.hue} ${JSON.stringify(ease)} in ${interpolate}`);
      }
    }
    expect(over).toEqual([]);
  }, 60_000);

  it.each<[string, string, Ease | undefined]>([
    ['#a600ff', '#de3bc6', undefined],
    ['#c6ff64', '#5a240094', { linear: [-0.3986163472756743, 0.49111409299075603, 1.4521985730156304, -0.6036880232393741] }],
    ['#65332b', '#37ae57', { linear: [-0.28994648978114124, 0.9856601806357503, 0.17873585708439355, 0.06907653491944077, 1.3858499169349672, 1.1995493108406663] }],
    ['#690061', '#6853ff', { linear: [0.4128633232787251, 1.4897436548024416, 0.5235731689259411] }],
  ])('follows a thin sliver where %s to %s and its blend meet the edge of the gamut apart', (a, b, ease) => {
    const ramp: ColorRamp = { stops: [a, { offset: 1, color: b, ease }], interpolate: 'oklch', hue: 'longer' };
    expect(worstApart(colorSampler({ stops: hexStops(ramp), interpolate: 'oklch' }), colorSampler(ramp), [], 20_000)).toBeLessThanOrEqual(2);
  });

  it('finds a jump no break names, as where the gamut folds beside pure blue, and keeps it hard', () => {
    const ramp: ColorRamp = { stops: ['#ff0000', { offset: 1.7, color: '#0000ff', ease: 'easeOutElastic' }], interpolate: 'oklab' };
    const step = (t: number) => (t < 0.31234567 ? [0, 0, 0, 1] : [1, 1, 1, 1]) as [number, number, number, number];
    const jumps = followSamples(rampSamples(step, 24), step, hexBlend('rgb'), { span: 1 }).filter(({ before, after }) => before[0] !== after[0]);
    expect(jumps).toHaveLength(1);
    expect(jumps[0]!.t).toBeCloseTo(0.31234567, 8);
    expect(plainSamples(ramp, hexBlend('oklab')).some(({ before, after }) => Math.abs(before[1] - after[1]) > 0.1)).toBe(true);
  });

  it('adds a stop, rather than change a color, among samples that are to keep theirs', () => {
    // Within a level of its middle throughout, and still 1.8 levels from a blend of its ends.
    const wave = (t: number) => { const v = 0.5 + (0.9 / 255) * Math.cos(6 * Math.PI * t) * (t === 0.5 ? 0 : 1); return [v, v, v, 1] as [number, number, number, number]; };
    const given = () => rampSamples(wave, 1);
    const kept = followSamples(given(), wave, hexBlend('rgb'), { span: 1, fixed: true });
    expect(kept.length).toBeGreaterThan(2);
    for (const { t, before, after } of kept) expect([before, after]).toEqual([wave(t), wave(t)]);
  });

  it('stops soon after it has more samples than its caller has use for', () => {
    const wild = colorSampler({ stops: ['#f00', { offset: 1, color: '#00f', ease: { bezier: [0.5, 1000, 0.5, 1] } }], interpolate: 'hsl', hue: 'longer' });
    const all = followSamples(rampSamples(wild, 24), wild, hexBlend('rgb'), { span: 1, most: 100 });
    expect(all.length).toBeGreaterThan(100);
    expect(all.length).toBeLessThanOrEqual(200);
  });

  it('adds no stop where even ones draw the ramp', () => {
    expect(plainSamples({ stops: ['#000', '#fff'] }, hexBlend('rgb'), [0, 1], 4).map(({ t }) => t)).toEqual([0, 0.25, 0.5, 0.75, 1]);
  });

  it('takes even samples of an easing that turns too often to follow, and follows one as long that does not', () => {
    const with4096 = (value: (x: number, i: number) => number): Ease => ({ linear: Array.from({ length: 4096 }, (_, i) => value(i / 4095, i)) });
    const ramp = (ease: Ease): ColorRamp => ({ stops: ['#000', { offset: 1, color: '#fff', ease }] });
    const jagged = ramp(with4096((_, i) => ((i * 7919) % 4096) / 4096));
    expect(plainSamples(jagged, hexBlend('rgb')).length).toBeLessThan(200);
    // What a baked spring is: thousands of points, few turns, and a tremble no eye could see.
    const spring = ramp(with4096((x, i) => 1 - Math.exp(-5 * x) * Math.cos(60 * x) + (i % 2) * 1e-5));
    expect(worstApart(colorSampler({ stops: hexStops({ ...spring, interpolate: 'rgb' }) }), colorSampler(spring), [], 1000)).toBeLessThanOrEqual(2);
  });

  it('holds a list down where an easing turns too often to follow', () => {
    for (const length of [2000, 1e5]) {
      const ease: Ease = { linear: Array.from({ length }, (_, i) => i % 2) };
      expect(plainSamples({ stops: ['#000', { offset: 1, color: '#fff', ease }] }, hexBlend('rgb')).length).toBeLessThan(1300);
    }
  });
});

describe('a target that blends color and alpha apart', () => {
  const [RED, FAINT_BLUE] = [[1, 0, 0, 1], [0, 0, 1, 0.25]] as const;

  it('draws halfway between both, whatever their alphas', () => {
    expect(straightBlend('rgb')(RED, FAINT_BLUE)(0.5)).toEqual([0.5, 0, 0.5, 0.625]);
  });

  it('is given a clear end in the other\'s color', () => {
    expect(lendColor(RED, [0, 1, 0, 0])).toEqual([RED, [1, 0, 0, 0]]);
    expect(lendColor([0, 1, 0, 0], RED)).toEqual([[1, 0, 0, 0], RED]);
    expect(lendColor(RED, FAINT_BLUE)).toEqual([RED, FAINT_BLUE]);
  });

  it('is followed by samples the kit blends alike', () => {
    for (const space of ['rgb', 'srgb-linear'] as const) {
      const samples = straightSamples(RED, FAINT_BLUE, space);
      const stops = samples.map(({ t, before }) => ({ offset: t, color: rgbaToHex(before) }));
      expect(worstApart(colorSampler({ stops, interpolate: space }), straightBlend(space)(RED, FAINT_BLUE), [], 300)).toBeLessThanOrEqual(2);
      expect(stops.length).toBeLessThan(40);
    }
  });
});
