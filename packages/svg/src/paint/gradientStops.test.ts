import { describe, expect, it } from 'vitest';
import { colorSampler, type GradStop } from '@weasel-js/paint';
import { writtenRamp } from './writtenRamp';
import { parseSvg } from '../read/parse';

const RED = '#ff0000';
const BLUE = '#0000ff';
const GREEN = '#00ff00';
const blend = { interpolate: 'rgb', hue: 'shorter' } as const;
/** The color `stops` draw at `t`, as the canvas does: padded past the ends. */
const at = (stops: readonly GradStop[], t: number): readonly number[] => colorSampler({ ...blend, stops: [...stops] })(t);
/** Whether two colors are within what sampling an eased span to plain stops leaves. */
const near = (a: readonly number[], b: readonly number[]): boolean => a.every((v, i) => Math.abs(v - b[i]!) < 0.03);

describe('a ramp written sampled because a stop past its ends is cut in an eased span', () => {
  // The span from -0.5 eases, so cutting it at 0 writes the ramp sampled.
  const EASED: GradStop = { offset: -0.5, color: GREEN };
  it.each<[string, GradStop[]]>([
    ['a hard stop last, inside 0..1', [EASED, { offset: 0.5, color: RED, ease: 'ease-in' }, { offset: 0.5, color: BLUE }]],
    ['a hard stop exactly at 1', [EASED, { offset: 0.5, color: RED, ease: 'ease-in' }, { offset: 1, color: RED }, { offset: 1, color: BLUE }]],
    ['a hard stop exactly at 0', [{ offset: -0.5, color: GREEN }, { offset: 0, color: RED, ease: 'ease-in' }, { offset: 0, color: BLUE }, { offset: 1.5, color: GREEN, ease: 'ease-in' }]],
    ['a hard stop first, then an eased span past 1', [{ offset: 0.2, color: RED }, { offset: 0.2, color: BLUE }, { offset: 1.5, color: GREEN, ease: 'ease-in' }]],
  ])('keeps both colors of %s', (_name, stops) => {
    const written = writtenRamp({ ...blend, stops });
    expect(written.stops.every((s) => s.offset >= 0 && s.offset <= 1)).toBe(true);
    for (const t of [0, 0.1, 0.19, 0.21, 0.25, 0.49, 0.51, 0.75, 0.99]) {
      expect(near(at(written.stops, t), at(stops, t)), `at ${t}`).toBe(true);
    }
  });
});

describe('a stop whose color cannot be read', () => {
  it('is black at its own stop-opacity, as SVG paints it', () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg"><linearGradient id="g"><stop offset="0" stop-color="nonesuch" stop-opacity="0.25"/>'
      + '<stop offset="1" stop-color="#ffffff"/></linearGradient><rect width="10" height="10" fill="url(#g)"/></svg>';
    const { nodes, warnings } = parseSvg(svg);
    expect(warnings).toEqual([expect.stringContaining('nonesuch')]);
    const stops = (nodes[0] as unknown as { fill: { paint: { stops: GradStop[] } } }).fill.paint.stops;
    expect(stops[0]!.color).toBe('#00000040');
  });
});

describe("a stop's offset", () => {
  const offsets = (...written: string[]): number[] => {
    const stops = written.map((offset) => `<stop offset="${offset}" stop-color="#ffffff"/>`).join('');
    const { nodes } = parseSvg(`<svg xmlns="http://www.w3.org/2000/svg"><linearGradient id="g">${stops}</linearGradient><rect width="10" height="10" fill="url(#g)"/></svg>`);
    return (nodes[0] as unknown as { fill: { paint: { stops: GradStop[] } } }).fill.paint.stops.map((s) => s.offset);
  };

  it('is a number or a percentage', () => {
    expect(offsets('0', ' 50% ', '.75', '120%')).toEqual([0, 0.5, 0.75, 1]);
  });

  it('is the earlier stop\'s where it is neither, as an unwritten one is', () => {
    expect(offsets('0', '0.5px', '1')).toEqual([0, 0, 1]);
    expect(offsets('0.25', 'half', '1')).toEqual([0.25, 0.25, 1]);
  });
});
