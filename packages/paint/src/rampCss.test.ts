import { penner, type Ease, type PennerName } from '@msb235/blits';
import { describe, expect, it } from 'vitest';
import { parseColor, tryParseColor } from './color';
import type { ColorSpace } from './colorSpaces';
import { maxDiff, seenDiff } from './pbt.fixture';
import { colorSampler, type ColorRamp } from './ramp';
import { colorRampCss } from './rampCss';

/** The gradient a CSS string draws, as a ramp: its colors, places, and space, with `in srgb` read as `'rgb'`. */
function readBack(css: string): ColorRamp & { stops: { offset: number; color: string }[] } {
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
      for (let i = 0; i <= 500; i++) {
        const t = (i + 0.31) / 501;
        expect(seenDiff(got(t), want(t)), `at ${t}`).toBeLessThan(0.03);
      }
      for (const { offset } of ramp.stops.filter((s) => typeof s !== 'string')) expect(maxDiff(got(offset), want(offset))).toBe(0);
      expect(maxDiff(got(0), want(0)) + maxDiff(got(1), want(1))).toBe(0);
    });

    it('follows every named easing, and beziers as steep as they come', () => {
      const eases: Ease[] = [...Object.keys(penner) as PennerName[], 'ease', 'ease-in', 'ease-out', 'ease-in-out', { bezier: [0, 1, 0, 1] }, { bezier: [1, 0, 0, 1] }, { bezier: [1, 0, 1, 0] }];
      const worst = eases.map((ease) => {
        const ramp: ColorRamp = { stops: ['#000', { offset: 1, color: '#fff', ease }] };
        const [want, got] = [colorSampler(ramp), colorSampler(readBack(colorRampCss(ramp)!))];
        return { ease, off: Math.max(...Array.from({ length: 1001 }, (_, i) => maxDiff(got(i / 1000), want(i / 1000)))) };
      });
      expect(worst.filter(({ off }) => off > 6 / 255)).toEqual([]);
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
