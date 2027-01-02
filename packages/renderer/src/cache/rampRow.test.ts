import { describe, expect, it } from 'vitest';
import { colorSampler, type ColorRamp, type GradStop } from '@weasel-js/paint';
import { rampRowColor } from '../testing/rampRowColor';
import { encodeRampRow, RAMP_WIDTH } from './rampRow';

const BAND: ColorRamp = {
  stops: [
    { offset: 0, color: '#fff' }, { offset: 0.499, color: '#fff' }, { offset: 0.499, color: '#f00' },
    { offset: 0.501, color: '#f00' }, { offset: 0.501, color: '#fff' }, { offset: 1, color: '#fff' },
  ],
};
const RED = [255, 0, 0, 255], WHITE = [255, 255, 255, 255];

/** The farthest a row's color is from the ramp's own over `places`, in levels, premultiplied. */
function farthest(ramp: ColorRamp, places: readonly number[]): number {
  const row = encodeRampRow(ramp), at = colorSampler(ramp);
  return Math.max(...places.flatMap((t) => {
    const [r, g, b, a] = at(t), got = rampRowColor(row, t);
    return [r * a, g * a, b * a, a].map((v, i) => Math.abs(v * 255 - got[i]!));
  }));
}
/** Off every round fraction, so no place lands on a jump. */
const PLACES = Array.from({ length: 997 }, (_, i) => (i + 0.37) / 997);

describe('a ramp as an atlas row', () => {
  it('holds a plain two-stop ramp in three texels', () => {
    expect(encodeRampRow({ stops: ['#000', '#fff'] })).toHaveLength(3 * 4);
  });

  it('keeps a band of a five-hundredth of the ramp, hard at both sides', () => {
    const row = encodeRampRow(BAND);
    expect([0.4989, 0.4991, 0.5, 0.5009, 0.5011].map((t) => rampRowColor(row, t))).toEqual([WHITE, RED, RED, RED, WHITE]);
  });

  it('keeps a band one part in a million wide', () => {
    const stops = BAND.stops.map((stop) => ({ ...(stop as GradStop), offset: { 0.499: 0.4, 0.501: 0.400001 }[(stop as GradStop).offset] ?? (stop as GradStop).offset }));
    expect([0.3999999, 0.4000005, 0.4000012].map((t) => rampRowColor(encodeRampRow({ stops }), t))).toEqual([WHITE, RED, WHITE]);
  });

  it('keeps a hard stop beside an eased one hard, and an easing\'s own steps', () => {
    const row = encodeRampRow({ stops: ['#000', { offset: 0.5, color: '#fff', ease: 'ease-in' }, { offset: 0.5, color: '#f00' }, { offset: 1, color: '#00f', ease: { steps: 2 } }] });
    expect(rampRowColor(row, 0.49999)[1]).toBeGreaterThan(253);
    expect([0.50001, 0.74999].map((t) => rampRowColor(row, t))).toEqual([RED, RED]);
    expect(rampRowColor(row, 0.75001)).toEqual([128, 0, 128, 255]);
  });

  it('takes the last of the stops sharing an end, as the ramp does', () => {
    const row = encodeRampRow({ stops: [{ offset: 0, color: '#fff' }, { offset: 0, color: '#f00' }, { offset: 1, color: '#f00' }, { offset: 1, color: '#fff' }] });
    expect([-1, 0, 0.9999, 1, 2].map((t) => rampRowColor(row, t))).toEqual([RED, RED, RED, WHITE, WHITE]);
  });

  it.each<[string, ColorRamp, number]>([
    ['no stops', { stops: [] }, 0],
    ['one stop', { stops: ['rgba(255, 0, 0, 0.5)'] }, 1],
    ['stops inside the ramp', { stops: [{ offset: 0.2, color: '#123456' }, { offset: 0.7, color: '#fedcba' }] }, 1],
    ['stops outside it', { stops: [{ offset: -1, color: '#000' }, { offset: 3, color: '#fff' }] }, 1],
    ['a transparent end', { stops: ['rgba(0, 0, 255, 0)', 'rgba(255, 0, 0, 0.5)'] }, 1],
    ['an oklch blend', { stops: ['#f00', '#00f'], interpolate: 'oklch' }, 1.5],
    ['the longer way around', { stops: ['#f00', '#00f'], interpolate: 'hsl', hue: 'longer' }, 1.5],
    ['an eased oklch blend', { stops: ['#f00', { offset: 1, color: '#00f', ease: 'ease-in-out' }], interpolate: 'oklch' }, 1.5],
    ['an easing of straight pieces', { stops: ['#000', { offset: 1, color: '#fff', ease: { linear: [0, [0.8, 0.1], 1] } }] }, 1],
    ['an easing past both colors', { stops: ['#400', { offset: 1, color: '#fc0', ease: { linear: [0, 1.5, -0.5, 1] } }] }, 3],
  ])('reads %s as colorSampler does', (_, ramp, within) => {
    expect(farthest(ramp, PLACES)).toBeLessThanOrEqual(within);
  });

  it('fits any number of stops in a row, each jump kept while they fit', () => {
    const stripes = (n: number): ColorRamp => ({
      stops: Array.from({ length: n }, (_, i) => ['#000', '#fff'].map((_c, side) => ({ offset: (i + side) / n, color: i % 2 ? '#fff' : '#000' }))).flat(),
    });
    for (const n of [2, 64, 127, 128, 129, 500, 2000]) expect(encodeRampRow(stripes(n)).length, `${n}`).toBeLessThanOrEqual(RAMP_WIDTH * 4);
    expect(farthest(stripes(127), PLACES)).toBe(0);
    const eased: ColorRamp = { interpolate: 'oklch', stops: Array.from({ length: 100 }, (_, i) => ({ offset: i / 99, color: i % 2 ? '#f80' : '#08f', ease: { steps: 4 } })) };
    expect(encodeRampRow(eased).length).toBeLessThanOrEqual(RAMP_WIDTH * 4);
  });

  it('names a color it cannot read', () => {
    expect(() => encodeRampRow({ stops: ['var(--a)', '#000'] })).toThrow(/var\(--a\)/);
  });
});
