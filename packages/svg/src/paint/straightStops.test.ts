/** The kit weighs a color by its alpha as it blends, and SVG blends color and opacity apart: a ramp has to look the same in both. */
import { describe, expect, it } from 'vitest';
import { colorSampler, parseColor, rgbaToHex, straightBlend, type ColorSpace, type GradStop } from '@weasel-js/paint';
import { parseSvg } from '../read/parse';
import { serializeSvg } from '../write/serialize';
import type { SvgNode } from '../types';

type Rgba = readonly [number, number, number, number];
type Ramp = { stops: GradStop[]; interpolate?: ColorSpace };

const stops = (...list: (readonly [number, string, GradStop['ease']?])[]): GradStop[] =>
  list.map(([offset, color, ease]) => ({ offset, color, ...(ease ? { ease } : {}) }));
const write = (ramp: Ramp): string => serializeSvg([{
  kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 10, height: 10 },
  fill: { kind: 'gradient', paint: { kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 1, y: 0 }, units: 'bounds', ...ramp } },
} as unknown as SvgNode]);
const read = (svg: string): Ramp => (parseSvg(svg).nodes[0] as unknown as { fill: { paint: Ramp } }).fill.paint;

/** What a viewer that knows nothing of weasel paints at `t` for the gradient in `svg`. */
function viewer(svg: string): (t: number) => Rgba {
  const drawn = [...svg.matchAll(/<stop offset="([^"]*)" stop-color="([^"]*)"(?: stop-opacity="([^"]*)")?/g)]
    .map(([, at, color, opacity]) => ({ at: Number(at), color: [...parseColor(color!).slice(0, 3), Number(opacity ?? 1)] as unknown as Rgba }));
  const space = svg.includes('color-interpolation="linearRGB"') ? 'srgb-linear' : 'rgb';
  return (t) => {
    const i = drawn.findIndex(({ at }) => at > t);
    if (i === 0) return drawn[0]!.color;
    if (i < 0) return drawn.at(-1)!.color;
    const [from, to] = [drawn[i - 1]!, drawn[i]!];
    return straightBlend(space)(from.color, to.color)((t - from.at) / (to.at - from.at));
  };
}

/** The most two readers of a ramp differ by, as painted, in 8-bit levels. */
const apart = (a: (t: number) => Rgba, b: (t: number) => Rgba): number => Math.max(...Array.from({ length: 499 }, (_, i) => (i + 0.5) / 499).flatMap((t) => {
  const [p, q] = [a(t), b(t)];
  return [0, 1, 2, 3].map((c) => 255 * Math.abs(p[c]! * (c < 3 ? p[3] : 1) - q[c]! * (c < 3 ? q[3] : 1)));
}));

const RAMPS: [string, GradStop[]][] = [
  ['a fade to transparent black', stops([0, '#ff0000'], [1, '#00000000'])],
  ['a fade from transparent black', stops([0, '#00000000'], [1, '#30ff80'])],
  ['two colors through a clear stop of a third', stops([0, '#ff0000'], [0.4, '#00ff0000'], [1, '#0000ff'])],
  ['two opacities', stops([0, '#ff0000'], [1, '#0000ff40'])],
  ['two opacities, both partial', stops([0.1, '#ffff0010'], [0.6, '#0000ffe0'], [0.9, '#ff0000'])],
  ['a hard stop between them', stops([0, '#ff0000'], [0.5, '#00ff0040'], [0.5, '#0000ff00'], [1, '#ffffff'])],
  ['two clear stops together', stops([0, '#ff0000'], [0.3, '#00000000'], [0.7, '#ffffff00'], [1, '#0000ff'])],
];

describe.each(['rgb', 'srgb-linear'] as const)('a gradient in %s whose stops differ in color and opacity', (interpolate) => {
  it.each(RAMPS)('is drawn by other viewers as the kit draws it: %s', (_name, list) => {
    expect(apart(viewer(write({ stops: list, interpolate })), colorSampler({ stops: list, interpolate }))).toBeLessThanOrEqual(2);
  });

  it.each(RAMPS)('reads back with the stops it had, however often it goes through a file: %s', (_name, list) => {
    const svg = write({ stops: list, interpolate });
    const back = read(svg);
    expect(back.stops).toEqual(list);
    expect(write(back)).toBe(svg);
  });

  it.each(RAMPS)('from another program, is drawn as other viewers draw it: %s', (_name, list) => {
    const written = list.map(({ offset, color }) => {
      const [r, g, b, a] = parseColor(color);
      return `<stop offset="${offset}" stop-color="${rgbaToHex([r, g, b, 1])}" stop-opacity="${a}"/>`;
    });
    const svg = `<svg xmlns="http://www.w3.org/2000/svg"><linearGradient id="g"${interpolate === 'rgb' ? '' : ' color-interpolation="linearRGB"'}>${written.join('')}</linearGradient>`
      + '<rect width="10" height="10" fill="url(#g)"/></svg>';
    const kit = read(svg);
    expect(apart(viewer(svg), colorSampler(kit))).toBeLessThanOrEqual(2);
    const again = write(kit);
    expect(apart(viewer(again), colorSampler(kit))).toBeLessThanOrEqual(2);
    expect(read(again).stops).toHaveLength(kit.stops.length);
  });
});

describe('the stops a file holds', () => {
  const count = (list: GradStop[]): number => write({ stops: list }).match(/<stop /g)!.length;

  it('are the ramp\'s own where SVG draws them alike', () => {
    for (const list of [stops([0, '#ff0000'], [1, '#ff000000']), stops([0, '#ff000080'], [1, '#0000ff80']), stops([0, '#ff0000'], [1, 'var(--fade)'])]) {
      expect(count(list)).toBe(2);
      expect(write({ stops: list })).not.toContain('wzl');
    }
  });

  it('are no more than the ramp\'s own for a fade to a clear stop, which wears its neighbor\'s color', () => {
    const svg = write({ stops: stops([0, '#ff0000'], [1, '#00000000']) });
    expect(svg).toContain('<stop offset="1" stop-color="#ff0000" stop-opacity="0" wzl:color="#00000000"/>');
    expect(count(stops([0, '#ff0000'], [1, '#00000000']))).toBe(2);
    expect(svg).toContain('xmlns:wzl=');
  });

  it('follow an easing between two opacities, which reads back', () => {
    const list = stops([0, '#ff0000'], [1, '#0000ff40', 'ease-in']);
    expect(apart(viewer(write({ stops: list })), colorSampler({ stops: list }))).toBeLessThanOrEqual(2);
    expect(read(write({ stops: list })).stops).toEqual(list);
  });

  it('are read as drawn where a gradient taking them from the kit\'s states another blend', () => {
    const list = stops([0, '#ff0000'], [1, '#0000ff40']);
    const svg = write({ stops: list }).replace('</defs>', '<linearGradient id="d" href="#grad0" color-interpolation="sRGB"/></defs>').replace('url(#grad0)', 'url(#d)');
    expect(apart(viewer(svg), colorSampler(read(svg)))).toBeLessThanOrEqual(2);
  });
});
