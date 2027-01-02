import { describe, expect, it } from 'vitest';
import { colorSampler, type ColorRamp, type GradStop } from '@weasel-js/paint';
import { rampRowColor } from '../testing/rampRowColor';
import { encodeRampRow, rampPlace, RAMP_ROWS, RAMP_WIDTH, stripCoords } from './rampRow';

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
  const COLORS = ['#000', '#fff', '#f00', '#0f8', '#40f'];
  const at = (...offsets: number[]): ColorRamp => ({ stops: offsets.map((offset, i) => ({ offset, color: COLORS[i % COLORS.length]! })) });

  it.each<[string, ColorRamp]>([
    ['two stops', at(0, 1)],
    ['stops at whole percents', at(0, 0.07, 0.31, 0.58, 1)],
    ['stops at thirds', at(0, 1 / 3, 2 / 3, 1)],
    ['stops starting late and ending early', at(0.2, 0.45, 0.9)],
    ['32 even stops', at(...Array.from({ length: 32 }, (_, i) => i / 31))],
    ['a corner too slight to show, off every grid', { stops: ['#000', { offset: 0.12345, color: '#202020' }, '#fff'] }],
  ])('is a strip for %s, and draws it to a level', (_, ramp) => {
    const { texels, steps } = encodeRampRow(ramp);
    expect(steps).toBeGreaterThan(0);
    expect(texels).toHaveLength(RAMP_WIDTH * 4);
    expect([...texels.slice(-4)]).toEqual([...texels.slice(steps * 4, steps * 4 + 4)]);
    const stops = ramp.stops.flatMap((stop) => (typeof stop === 'string' ? [] : [stop.offset]));
    expect(farthest(ramp, [...PLACES, ...stops])).toBeLessThanOrEqual(1);
  });

  it('is spans where a ramp jumps, and where no even grid draws its stops', () => {
    expect(encodeRampRow(BAND).steps).toBe(0);
    expect(encodeRampRow({ stops: ['#000', { offset: 1, color: '#fff', ease: { steps: 3 } }] }).steps).toBe(0);
    const offGrid: ColorRamp = { stops: ['#000', { offset: 0.50001, color: '#fff' }, { offset: 0.50301, color: '#000' }, { offset: 0.50731, color: '#fff' }, { offset: 1, color: '#000' }] };
    expect(encodeRampRow(offGrid).steps).toBe(0);
    expect(farthest(offGrid, [...PLACES, 0.50001, 0.50301, 0.50731])).toBeLessThanOrEqual(1);
  });

  it('places an atlas row and what it holds in one number a float32 holds', () => {
    const place = rampPlace(RAMP_ROWS - 1, encodeRampRow({ stops: Array.from({ length: 1000 }, (_, i) => (i % 2 ? '#fff' : '#000')) }));
    expect(Math.fround(place)).toBe(place);
    expect([place % RAMP_ROWS, Math.floor(place / RAMP_ROWS)]).toEqual([RAMP_ROWS - 1, RAMP_WIDTH - 1]);
    expect(stripCoords(place)).toEqual({ scale: 511 / 512, offset: 0.5 / 512, v: 1023.5 / 1024 });
    expect(stripCoords(rampPlace(7, encodeRampRow(BAND)))).toBeNull();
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
    for (const n of [2, 64, 127, 128, 129, 500, 2000]) expect(encodeRampRow(stripes(n)).texels.length, `${n}`).toBeLessThanOrEqual(RAMP_WIDTH * 4);
    expect(farthest(stripes(127), PLACES)).toBe(0);
    const eased: ColorRamp = { interpolate: 'oklch', stops: Array.from({ length: 100 }, (_, i) => ({ offset: i / 99, color: i % 2 ? '#f80' : '#08f', ease: { steps: 4 } })) };
    expect(encodeRampRow(eased).texels.length).toBeLessThanOrEqual(RAMP_WIDTH * 4);
  });

  it('names a color it cannot read', () => {
    expect(() => encodeRampRow({ stops: ['var(--a)', '#000'] })).toThrow(/var\(--a\)/);
  });
});
