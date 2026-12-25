import type { Ease } from '@msb235/blits';
import { describe, expect, it } from 'vitest';
import { chromaAt, type ChromaCurve } from './chromaCurve';
import { hexToOklchDeg, oklchDegToHex } from './colorSpaces';
import { rgbaToHex } from './color';
import { FROZEN_RAMPS } from './frozenRamps.fixture';
import { isPaint } from './isPaint';
import type { GradientPaint } from './paint';
import { BLENDS, FAR_PLACES, HARD_PAIRS, HUGE_EASES, maxDiff } from './pbt.fixture';
import { colorRamp, colorRampKey, colorSampler, placedStops, rampColor, sampleColorRamp, type ColorRamp } from './ramp';
import { colorRampCss } from './rampCss';

describe('colorRamp', () => {
  it('defaults to OKLCH, matching oklchDegToHex at the lerped L/C/H', () => {
    const from = oklchDegToHex(0.3, 0.1, 250);
    const to = oklchDegToHex(0.9, 0.1, 250);
    const a = hexToOklchDeg(from);
    const b = hexToOklchDeg(to);
    const mid = oklchDegToHex((a.L + b.L) / 2, (a.C + b.C) / 2, (a.H + b.H) / 2);
    expect(rampColor(from, to, 0.5)).toBe(mid);
    expect(rampColor(from, to, 0.5, { space: 'oklch' })).toBe(mid);
  });

  it('keeps both endpoints exact in every space', () => {
    for (const space of ['oklch', 'oklab', 'hsl', 'rgb', 'srgb-linear'] as const) {
      const r = colorRamp('#1d3b8a', '#f6e7a1', 5, { space });
      expect(r).toHaveLength(5);
      expect(r[0]).toBe('#1d3b8a');
      expect(r[4]).toBe('#f6e7a1');
    }
  });

  it('ends a ramp of a fractional step count on its last color, taking the whole steps', () => {
    const r = colorRamp('#000000', '#ffffff', 3.5, { space: 'rgb' });
    expect(r).toHaveLength(3);
    expect(r[2]).toBe('#ffffff');
  });

  it.each([
    ['rgb',         '#800080'],
    ['srgb-linear', '#bc00bc'],
    ['hsl',         '#ff00ff'],
    ['oklab',       '#8c53a2'],
  ] as const)('%s: #ff0000 → #0000ff midpoint is %s', (space, mid) => {
    expect(colorRamp('#ff0000', '#0000ff', 3, { space })[1]).toBe(mid);
  });

  it('a one-step ramp is its start, a zero-step ramp is empty', () => {
    expect(colorRamp('#ff0000', '#0000ff', 1)).toEqual(['#ff0000']);
    expect(colorRamp('#ff0000', '#0000ff', 0)).toEqual([]);
  });

  describe('chroma curve', () => {
    const curve: ChromaCurve = { lRange: [0.2, 0.95], midL: 0.6, cBot: 0.03, cPeak: 0.15, cTop: 0.03 };

    it('replaces each sample\'s chroma with the curve at its lightness, in any space', () => {
      for (const space of ['oklch', 'rgb'] as const) {
        const hex = rampColor('#20304a', '#e8eef8', 0.5, { space, chroma: curve });
        const s = hexToOklchDeg(hex);
        expect(s.C).toBeCloseTo(chromaAt(s.L, curve), 2);
      }
    });

    it('lends a gray ramp the curve chroma', () => {
      const hex = rampColor('#303030', '#d0d0d0', 0.5, { chroma: curve });
      expect(hexToOklchDeg(hex).C).toBeGreaterThan(0.1);
    });
  });
});

describe('placedStops', () => {
  it('gives each stop the place the ramp reads it at, in order, keeping its color and easing', () => {
    expect(placedStops(['red', { offset: Number.NaN, color: 'var(--a)', ease: 'ease-in' }, { offset: 0.8, color: '#0f0' }, '#00f', { offset: 0.1, color: '#fff' }])).toEqual([
      { offset: 0, color: 'red' }, { offset: 0.1, color: '#fff' }, { offset: 0.4, color: 'var(--a)', ease: 'ease-in' }, { offset: 0.45, color: '#00f' }, { offset: 0.8, color: '#0f0' },
    ]);
    expect(placedStops([])).toEqual([]);
  });
});

describe('colorSampler', () => {
  it('answers a place alike whatever was read before it', () => {
    for (const interpolate of ['rgb', 'srgb-linear', 'hsl', 'oklab', 'oklch'] as const) {
      const ramp: ColorRamp = { stops: ['#f008', '#0f0', { offset: 0.7, color: '#00f' }, '#ff00'], interpolate, hue: 'longer' };
      const at = colorSampler(ramp);
      const kept = at(0.1);
      for (const t of [0.9, 0.1, 0.5, 0.72, 0.1, 1, 0.5, 0, 0.9]) expect(at(t)).toEqual(colorSampler(ramp)(t));
      expect(kept).toEqual(colorSampler(ramp)(0.1));
    }
  });

  it('draws a gradient paint as the ramp it is', () => {
    const paint: GradientPaint = { kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 1, y: 0 },
      stops: [{ offset: 0, color: '#ff0000' }, { offset: 1, color: '#0000ff' }] };
    expect(rgbaToHex(colorSampler(paint)(0.5))).toBe('#800080');
  });

  it('goes the long way around when asked', () => {
    const ends = { stops: ['#ff0000', '#0000ff'], interpolate: 'hsl' } as const;
    expect(sampleColorRamp({ ...ends, hue: 'longer' }, 0.5)).toBe('#00ff00');
    expect(sampleColorRamp(ends, 0.5)).toBe('#ff00ff');
  });

  it('lends no color from a clear stop', () =>
    expect(sampleColorRamp({ stops: ['rgba(0,0,255,0)', '#ff0000'] }, 0.5)).toBe('#ff000080'));

  it('is clear with no stops', () => expect(colorSampler({ stops: [] })(0.5)).toEqual([0, 0, 0, 0]));

  it('is transparent black between two clear stops, and each one\'s own color at its place', () => {
    const at = colorSampler({ stops: ['rgba(255,0,0,0)', 'rgba(0,0,255,0)'] });
    expect(at(0.5)).toEqual([0, 0, 0, 0]);
    expect([at(0), at(1)]).toEqual([[1, 0, 0, 0], [0, 0, 1, 0]]);
  });

  it('names a color it cannot sample', () =>
    expect(() => colorSampler({ stops: ['var(--a)', '#fff'], interpolate: 'oklch' })).toThrow(/var\(--a\)/));

  it('spreads bare colors evenly, among stops given places', () => {
    const at = (t: number) => sampleColorRamp({ stops: ['#000', { offset: 0.6, color: '#f00' }, '#0f0', '#00f'] }, t);
    expect([0, 0.6, 0.8, 1].map(at)).toEqual(['#000000', '#ff0000', '#00ff00', '#0000ff']);
  });

  it('spreads a stop whose offset is not finite as one given no place', () => {
    for (const offset of [Number.NaN, Infinity, -Infinity]) {
      const ramp: ColorRamp = { stops: [{ offset: 0, color: '#f00' }, { offset, color: '#0f0' }, { offset: 1, color: '#00f' }] };
      expect(sampleColorRamp(ramp, 0.5)).toBe('#00ff00');
    }
  });

  it('eases into a stop, and answers a stop\'s own color at its place whatever eases the way on', () => {
    const steps = (jump: 'start' | 'end') => (t: number) =>
      sampleColorRamp({ stops: ['#000', { offset: 1, color: '#fff', ease: { steps: 2, jump } }] }, t);
    expect([0, 0.25, 0.75, 1].map(steps('end'))).toEqual(['#000000', '#000000', '#808080', '#ffffff']);
    expect([0, 0.25, 0.75, 1].map(steps('start'))).toEqual(['#000000', '#808080', '#ffffff', '#ffffff']);
  });

  it('reads an easing there is none of as none given, so a draw never throws for one', () => {
    const at = (ease: unknown) => sampleColorRamp({ stops: ['#000', { offset: 1, color: '#fff', ease: ease as Ease }] }, 0.25);
    for (const ease of ['bouncy', null, 3, {}, { steps: 0 }, { steps: 2, linear: [0, 1] }, { bezier: [2, 0, 0, 1] }, () => 1]) expect(at(ease)).toBe('#404040');
  });

  it('holds every channel to 0..1 where an easing overshoots', () => {
    const past = { linear: [0, [1.5, 0.4], [-0.5, 0.6], 1] } as const;
    for (const interpolate of ['rgb', 'srgb-linear', 'hsl', 'oklab', 'oklch'] as const) {
      const at = colorSampler({ stops: ['#c0408080', { offset: 1, color: '#20e0ff', ease: past }], interpolate });
      for (let i = 0; i <= 50; i++) for (const v of at(i / 50)) expect(v >= 0 && v <= 1, `${interpolate} ${i}: ${v}`).toBe(true);
    }
  });

  it('reads the same whatever order its stops are listed in', () => {
    const stops = [{ offset: 0.2, color: '#f00' }, { offset: 0.5, color: '#0f0', ease: 'ease-in' as const }, { offset: 0.9, color: '#00f' }];
    for (const t of [0, 0.3, 0.6, 1]) expect(sampleColorRamp({ stops: [...stops].reverse() }, t)).toBe(sampleColorRamp({ stops }, t));
  });

  it('matches what gradients drew before they shared its blend', () => {
    let clear = 0;
    for (const { stops, samples } of FROZEN_RAMPS) {
      const at = colorSampler({ stops });
      for (const [t, ...want] of samples) {
        const got = at(t);
        // Between two clear stops the old blend kept a color it drew none of, so there only the alpha is compared.
        if (want[3] === 0) { clear++; expect(got[3]).toBe(0); } else expect(maxDiff(got, want)).toBeLessThan(1e-9);
      }
    }
    expect(clear).toBeGreaterThan(0);
  });

  it('reads channels in 0..1 whatever the size of the numbers in an easing or an offset', () => {
    const bad: string[] = [];
    const inRange = (ramp: ColorRamp, what: unknown) => {
      const at = colorSampler(ramp);
      for (let i = 0; i <= 200; i++) if (!at(i / 200).every((v) => v >= 0 && v <= 1)) return void bad.push(JSON.stringify(what));
    };
    for (const blend of BLENDS) for (const [a, b] of HARD_PAIRS) {
      for (const ease of HUGE_EASES) inRange({ ...blend, stops: [a, { offset: 1, color: b, ease }] }, [blend, a, b, ease]);
      for (const [from, to] of FAR_PLACES) inRange({ ...blend, stops: [{ offset: from, color: a }, { offset: to, color: b, ease: 'ease-in' }] }, [blend, a, b, from, to]);
    }
    expect(bad).toEqual([]);
  });
});

describe('a field untyped data holds', () => {
  const ramp = (fields: object) => ({ stops: ['#f00', '#00f'], ...fields }) as ColorRamp;
  const mid = (fields: object) => sampleColorRamp(ramp(fields), 0.5);

  it('is its default where it is null', () => {
    expect(mid({ interpolate: null })).toBe(mid({}));
    expect(mid({ interpolate: 'hsl', hue: null })).toBe(mid({ interpolate: 'hsl' }));
  });

  it('goes the shorter way for a hue direction there is none of', () => expect(mid({ interpolate: 'hsl', hue: 'none such' })).toBe(mid({ interpolate: 'hsl' })));
});

describe('colorRampKey', () => {
  const eased = (ease: unknown) => colorRampKey({ stops: ['#f00', { offset: 1, color: '#00f', ease: ease as Ease }] });

  it('is one key for one easing, however it is held', () => {
    expect(eased({ steps: 2, jump: 'end' })).toBe(eased({ steps: 2 }));
    expect(eased({ linear: [0, [0.5], 1] })).toBe(eased({ linear: [0, 0.5, 1] }));
    class Held { get bezier() { return [0.1, 0, 0.9, 1]; } }
    expect(eased(new Held())).toBe(eased({ bezier: [0.1, 0, 0.9, 1] }));
    expect(eased(new Held())).not.toBe(eased(undefined));
  });

  it('tells apart easings that differ in any number', () => {
    const eases: Ease[] = ['ease-in', 'ease-out', { bezier: [0.1, 0, 0.9, 1] }, { bezier: [0.1, 0, 0.9, 0.5] }, { steps: 2 }, { steps: 3 }, { steps: 2, jump: 'start' },
      { steps: 2, jump: 'none' }, { linear: [0, 0.5, 1] }, { linear: [0, [0.5, 0.2], 1] }, { linear: [0, [0.5, 0.2, 0.4], 1] }];
    expect(new Set([undefined, ...eases].map(eased)).size).toBe(eases.length + 1);
  });

  it('reads one that cannot be built as none, whatever it holds', () => {
    const looped: Record<string, unknown> = {};
    looped.steps = looped;
    for (const ease of [null, 3, 'none such', { steps: 2n }, { bezier: [0n, 0, 1, 1] }, {}, looped, () => 1]) expect(eased(ease)).toBe(eased(undefined));
  });

  it('keys an easing changed in place by the numbers it was first built from, whichever reader built it', () => {
    const paint = (ease: Ease): GradientPaint => ({ kind: 'conic-gradient', center: { x: 0, y: 0 }, angle: 0, stops: [{ offset: 0, color: '#f00' }, { offset: 1, color: '#00f', ease }] });
    for (const build of [isPaint, colorRampCss, colorSampler] as ((p: GradientPaint) => unknown)[]) {
      const ease = { steps: 2 };
      build(paint(ease));
      ease.steps = 5;
      expect(eased(ease)).toBe(eased({ steps: 2 }));
      expect(sampleColorRamp(paint(ease), 0.3)).toBe(sampleColorRamp(paint({ steps: 2 }), 0.3));
    }
  });

  it('keys an easing that builds around a value JSON cannot hold', () => {
    const looped: Record<string, unknown> = { steps: 2 };
    looped.self = looped;
    expect(eased(looped)).toBe(eased({ steps: 2 }));
  });
});
