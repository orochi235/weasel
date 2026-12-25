import type { Ease } from '@msb235/blits';
import { describe, expect, it } from 'vitest';
import { parseColor, tryParseColor } from './color';
import { isPolar, type ColorSpace } from './colorSpaces';
import { BLENDS, FAR_PLACES, HARD_PAIRS, HUGE_EASES, maxDiff, NAMED_EASES, ROUGH_EASES, SHADES, worstApart } from './pbt.fixture';
import { colorSampler, type ColorRamp } from './ramp';
import { colorRampCss } from './rampCss';

/** The gradient a CSS string draws, as a ramp: its colors, places, and space, with `in srgb` read as `'rgb'`. */
function readBack(css: string): { stops: { offset: number; color: string }[]; interpolate: ColorSpace } {
  const [, space, list] = /^linear-gradient\(in ([\w-]+) to right, (.*)\)$/.exec(css)!;
  const stops = list!.split(/, (?![^(]*\))/).map((stop) => {
    const [, color, place] = /^(.*) (\S+)%$/.exec(stop)!;
    return { offset: Number(place) / 100, color: color! };
  });
  return { stops, interpolate: (space === 'srgb' ? 'rgb' : space) as ColorSpace };
}

describe('colorRampCss', () => {
  it('lets CSS do the blending, passing colors through as written', () => {
    expect(colorRampCss({ stops: ['var(--a)', '#fff'], interpolate: 'oklch' })).toBe('linear-gradient(in oklch to right, var(--a), #fff)');
    expect(colorRampCss({ stops: ['#000', '#fff'], hue: 'longer' }, 'top')).toBe('linear-gradient(in srgb to top, #000, #fff)');
    expect(colorRampCss({ stops: ['#f00', '#00f'], interpolate: 'hsl', hue: 'longer' })).toBe('linear-gradient(in hsl longer hue to right, #f00, #00f)');
  });

  it('writes a field untyped data left null as its default', () => {
    const ramp = { stops: ['#f00', '#00f'] };
    expect(colorRampCss({ ...ramp, interpolate: null, hue: null } as unknown as ColorRamp)).toBe(colorRampCss(ramp));
    const eased: ColorRamp = { stops: ['#f00', { offset: 1, color: '#00f', ease: 'ease-in' }], interpolate: 'hsl' };
    expect(colorRampCss({ ...eased, hue: null } as unknown as ColorRamp)).toBe(colorRampCss(eased));
  });

  it('fills with a lone color, and has no form for none', () => {
    expect(colorRampCss({ stops: ['red'], interpolate: 'hsl', hue: 'longer' })).toBe('linear-gradient(in hsl to right, red, red)');
    expect(colorRampCss({ stops: [] })).toBeUndefined();
  });

  it('sends no browser the longer way around between stops of one color only CSS can read', () => {
    expect(colorRampCss({ stops: ['var(--a)', 'var(--a)'], interpolate: 'hsl', hue: 'longer' })).toBe('linear-gradient(in hsl to right, var(--a), var(--a))');
  });

  it('writes the places it was given, and leaves out the ones it was not', () => {
    expect(colorRampCss({ stops: ['red', { offset: 0.07, color: 'lime' }, { offset: Number.NaN, color: 'blue' }, { offset: 0.9, color: 'var(--a)' }] }))
      .toBe('linear-gradient(in srgb to right, red, lime 7%, blue, var(--a) 90%)');
  });

  it('blends through OKLab, with no hue to go around, for a space there is none of', () => {
    for (const interpolate of ['toString', 'constructor', 'lab']) {
      expect(colorRampCss({ stops: ['#f00', '#00f'], interpolate: interpolate as ColorSpace, hue: 'longer' })).toBe('linear-gradient(in oklab to right, #f00, #00f)');
    }
  });

  it('leaves out an easing there is none of, as colorSampler does', () => {
    for (const ease of ['bouncy', { steps: 0 }]) {
      expect(colorRampCss({ stops: ['var(--a)', { offset: 1, color: '#00f', ease: ease as Ease }] })).toBe('linear-gradient(in srgb to right, var(--a), #00f 100%)');
    }
  });

  it('writes stops listed out of order in order, each with its place', () => {
    const hard = [{ offset: 0.5, color: 'lime' }, { offset: 0.5, color: 'blue' }];
    expect(colorRampCss({ stops: [{ offset: 0.8, color: 'red' }, ...hard] })).toBe('linear-gradient(in srgb to right, lime 50%, blue 50%, red 80%)');
    expect(colorRampCss({ stops: ['red', { offset: -0.5, color: 'lime' }, 'blue'] })).toBe('linear-gradient(in srgb to right, lime -50%, red 0%, blue 100%)');
  });

  describe('of a ramp CSS cannot blend', () => {
    const RAMPS: [string, ColorRamp][] = [
      ['an ease', { stops: ['#102030', { offset: 0.4, color: '#e08020', ease: 'ease-in-out' }, '#ffffff'], interpolate: 'oklch' }],
      ['an ease the long way around', { stops: ['#f00', { offset: 1, color: '#00f', ease: 'ease-in' }], interpolate: 'hsl', hue: 'longer' }],
      ['steps', { stops: ['#000', { offset: 0.5, color: '#f00', ease: { steps: 5 } }, { offset: 1, color: '#fff', ease: { steps: 3, jump: 'both' } }] }],
      ['an easing that starts past 0', { stops: ['#000', { offset: 0.5, color: '#f00', ease: { linear: [0.5, 1] } }, '#00f'], interpolate: 'oklab' }],
      ['an easing that overshoots', { stops: ['#4060a0', { offset: 1, color: '#80a040', ease: { bezier: [0.3, -0.6, 0.7, 1.6] } }], interpolate: 'srgb-linear' }],
      ['a linear easing whose points have no places', { stops: ['#000', { offset: 1, color: '#fff', ease: { linear: Array.from({ length: 30 }, (_, i) => i % 2) } }] }],
      ['a linear easing whose points have some', { stops: ['#000', { offset: 1, color: '#fff', ease: { linear: [0, 1, [0.2, 0.3], 0.9, 0, [1, 0.31], 0.5, [0, 0.1, 0.8], 1] } }] }],
      ['a bounce', { stops: ['#203040', { offset: 1, color: '#c0b0a0', ease: 'easeOutBounce' }] }],
      ['an elastic', { stops: ['#203040', { offset: 1, color: '#c0b0a0', ease: 'easeOutElastic' }], interpolate: 'oklab' }],
      ['a hard break', { stops: ['#f00', { offset: 0.5, color: '#0f0', ease: 'ease-in' }, { offset: 0.5, color: '#00f' }, '#fff'] }],
      ['stops out of order', { stops: [{ offset: 0.9, color: '#00f', ease: 'ease-out' }, { offset: 0.1, color: '#f00' }] }],
      ['a hue that stays put under longer', { stops: ['#fff', '#f00', '#00f'], interpolate: 'oklch', hue: 'longer' }],
    ];

    it.each(RAMPS)('draws %s as colorSampler reads it', (_, ramp) => {
      const css = colorRampCss(ramp)!;
      expect(css).not.toContain('longer');
      const drawn = readBack(css);
      const [want, got] = [colorSampler(ramp), colorSampler(drawn)];
      expect(worstApart(got, want, drawn.stops.map((s) => s.offset), 1000)).toBeLessThanOrEqual(2);
      for (const { offset } of ramp.stops.filter((s) => typeof s !== 'string')) expect(maxDiff(got(offset), want(offset))).toBe(0);
      expect(maxDiff(got(0), want(0)) + maxDiff(got(1), want(1))).toBe(0);
    });

    it('sends no browser the longer way around between two shades of one hue', () => {
      for (const interpolate of ['hsl', 'oklch'] as const) for (const stops of SHADES) {
        const ramp: ColorRamp = { stops, interpolate, hue: 'longer' }, css = colorRampCss(ramp)!;
        expect(css, `${stops} in ${interpolate}`).not.toContain('longer');
        expect(worstApart(colorSampler(readBack(css)), colorSampler(ramp), [], 20)).toBeLessThanOrEqual(2);
      }
    });

    it('follows every easing, space, and hue direction to within 2 of 255 levels', () => {
      const over: string[] = [];
      for (const [a, b] of HARD_PAIRS) for (const blend of BLENDS) for (const ease of [...NAMED_EASES, ...ROUGH_EASES, { bezier: [1, 0, 0, 1] } as const]) {
        const ramp: ColorRamp = { ...blend, stops: [a, { offset: 1, color: b, ease }] };
        const drawn = readBack(colorRampCss(ramp)!);
        const worst = worstApart(colorSampler(drawn), colorSampler(ramp), drawn.stops.map((s) => s.offset), 300);
        if (worst > 2) over.push(`${worst.toFixed(2)} ${a} ${b} ${blend.interpolate} ${blend.hue} ${JSON.stringify(ease)}`);
      }
      expect(over).toEqual([]);
    }, 60_000);

    it('is no longer for stops far past its ends', () => {
      for (const [from, to] of FAR_PLACES) for (const ease of ['ease-in', { steps: 3 }, 'easeOutElastic'] as const) {
        const ramp: ColorRamp = { stops: [{ offset: from, color: '#f00' }, { offset: to, color: '#00f', ease }], interpolate: 'oklab' };
        const css = colorRampCss(ramp)!;
        expect(css.length).toBeLessThan(6000);
        expect(css).not.toMatch(/NaN|Infinity/);
        const drawn = readBack(css), [got, want] = [colorSampler(drawn), colorSampler(ramp)];
        if (to - from < 1e5) {
          const along = (read: typeof got) => (f: number) => read(from + (to - from) * f);
          expect(worstApart(along(got), along(want), drawn.stops.map((s) => (s.offset - from) / (to - from)))).toBeLessThanOrEqual(2);
        }
        // From -1e308 to 0.5, all of 0..1 is one place to a number, and `want` is past the last step there already.
        if (to !== 0.5 || typeof ease === 'string') expect(worstApart(got, want)).toBeLessThanOrEqual(2);
      }
    });

    it('writes an easing with the largest numbers there are', () => {
      for (const ease of HUGE_EASES) for (const blend of BLENDS) {
        const ramp: ColorRamp = { ...blend, stops: ['#ff0000', { offset: 1, color: '#0000ff', ease }] };
        const drawn = readBack(colorRampCss(ramp)!);
        // An easing thousands of times past a color turns a hue thousands of times around, which no list of stops can show.
        if (!isPolar(blend.interpolate)) expect(worstApart(colorSampler(drawn), colorSampler(ramp))).toBeLessThanOrEqual(2);
      }
    });

    it('writes an easing held in a typed array, a Set, or with a jump there is none of, as the one it draws', () => {
      const css = (ease: unknown) => colorRampCss({ stops: ['#000', { offset: 1, color: '#fff', ease: ease as Ease }] });
      expect(css({ linear: new Float32Array([0, 0.25, 1]) })).toBe(css({ linear: [0, 0.25, 1] }));
      expect(css({ linear: new Set([0, 0.2, 1]) })).toBe(css({ linear: [0, 0.2, 1] }));
      expect(css({ linear: [0, new Set([0.2, 0.5]), 1] })).toBe(css({ linear: [0, [0.2, 0.5], 1] }));
      expect(css({ steps: 2, jump: 2n })).toBe(css({ steps: 2 }));
    });

    it('mixes in CSS what it cannot read', () => {
      const css = colorRampCss({ stops: ['var(--a)', { offset: 1, color: '#00f', ease: { steps: 2 } }, { offset: 2, color: '#fff' }], interpolate: 'oklch', hue: 'longer' })!;
      expect(css).toMatch(/^linear-gradient\(in oklch to right, var\(--a\) 0%, /);
      expect(css).toContain('color-mix(in oklch longer hue, var(--a) 100%, #00f) 50%, color-mix(in oklch longer hue, var(--a) 50%, #00f) 50%');
      expect(css).toContain('#00f 100%');
      // The second segment can be read, so it is plain colors.
      const after = css.slice(css.indexOf('#00f 100%'));
      expect(after).not.toContain('color-mix');
    });

    it('holds a mix inside 0..100% where an easing overshoots', () => {
      const css = colorRampCss({ stops: ['var(--a)', { offset: 1, color: 'var(--b)', ease: { linear: [0, [1.5, 0.5], [-0.5, 0.75], 1] } }] })!;
      const shares = [...css.matchAll(/color-mix\(in srgb, var\(--a\) ([\d.e-]+)%, var\(--b\)\)/g)].map((m) => Number(m[1]));
      expect(shares.length).toBeGreaterThan(20);
      expect(Math.min(...shares)).toBe(0);
      expect(Math.max(...shares)).toBe(100);
    });

    it('writes an easing of more steps or corners than can be seen in a bounded list', () => {
      for (const ease of [{ steps: 1e6 }, { linear: Array.from({ length: 1e5 }, (_, i) => i % 2) }]) {
        const css = colorRampCss({ stops: ['#000', { offset: 1, color: '#fff', ease }] })!;
        expect(css.length).toBeLessThan(5000);
      }
    });
  });

  it('names OKLab for a space that is not one, as colorSampler blends it', () => {
    const ramp = { stops: ['#f00', '#00f'], interpolate: 'lab' } as unknown as ColorRamp;
    expect(colorRampCss(ramp)).toBe('linear-gradient(in oklab to right, #f00, #00f)');
    expect(colorSampler(ramp)(0.5)).toEqual(colorSampler({ ...ramp, interpolate: 'oklab' })(0.5));
  });

  it('reads back what the test above claims to', () => {
    expect(tryParseColor('#00f')).toEqual(parseColor('blue'));
    expect(readBack('linear-gradient(in srgb to right, #f00 0%, #00f 50%)')).toEqual({
      stops: [{ offset: 0, color: '#f00' }, { offset: 0.5, color: '#00f' }], interpolate: 'rgb',
    });
  });
});
