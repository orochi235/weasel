/** A gradient's blend space, hue direction, and easings through a file and back. */
import { describe, expect, it } from 'vitest';
import { COLOR_SPACES, colorSampler, type GradientPaint, type GradStop } from '@weasel-js/paint';
import { parseSvg } from './parse';
import { serializeSvg } from './serialize';
import type { SvgNode } from './types';

const AT = { center: { x: 0.5, y: 0.5 }, units: 'bounds' } as const;
const GEOMETRY = [
  { kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 1, y: 0 }, units: 'bounds' },
  { ...AT, kind: 'radial-gradient', radius: 0.5 },
  { ...AT, kind: 'conic-gradient', angle: 0.25 },
] as const;
const EASES: NonNullable<GradStop['ease']>[] = [
  'ease-in', 'easeOutBounce', { bezier: [0.4, 0, 0.2, 1.4] }, { steps: 4 }, { steps: 3, jump: 'both' }, { linear: [0, [0.8, 0.25], [0.3, 0.5, 0.6], 1] },
];

const write = (paint: object): string => serializeSvg([{
  kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 10, height: 10 }, fill: { kind: 'gradient', paint },
} as unknown as SvgNode]);

function read(svg: string): { paint: GradientPaint; warnings: string[] } {
  const { nodes, warnings } = parseSvg(svg);
  return { paint: (nodes[0] as unknown as { fill: { paint: GradientPaint } }).fill.paint, warnings };
}

const linear = (fields: object): GradientPaint => ({ ...GEOMETRY[0], stops: [], ...fields }) as unknown as GradientPaint;
const eased = (ease: unknown) => linear({ stops: [{ offset: 0, color: '#ff0000' }, { offset: 1, color: '#0000ff', ease }] });

/** How far apart two ramps draw, at places no break of these tests sits on: at the most, and on average. */
function apart(a: GradientPaint, b: GradientPaint): { most: number; mean: number } {
  const [x, y] = [colorSampler(a), colorSampler(b)];
  let most = 0, sum = 0;
  for (let i = 0; i < 331; i++) {
    const t = (i + 0.37) / 331;
    const [p, q] = [x(t), y(t)];
    const off = Math.max(...p.map((v, c) => Math.abs(v * (c < 3 ? p[3] : 1) - q[c]! * (c < 3 ? q[3] : 1))));
    most = Math.max(most, off);
    sum += off;
  }
  return { most, mean: sum / 331 };
}

describe('a gradient with a hue direction and easings, through a file', () => {
  it('comes back as it was, of each kind and in each space', () => {
    for (const geometry of GEOMETRY) for (const interpolate of COLOR_SPACES) for (const ease of EASES) {
      const paint = { ...geometry, interpolate, hue: 'longer', stops: [
        { offset: 0, color: '#ff0000' }, { offset: 0.3, color: '#00ff0080', ease }, { offset: 0.3, color: '#123456' }, { offset: 1, color: '#0000ff' },
      ] };
      const back = read(write(paint));
      expect(back.warnings).toEqual([]);
      expect({ ...back.paint, interpolate: back.paint.interpolate ?? 'rgb' }).toEqual(paint);
    }
  });

  it('declares the namespace for an easing alone, and for no plain gradient', () => {
    expect(write(eased('ease-in'))).toContain('xmlns:wzl="urn:weasel-js:svg"');
    expect(write(eased(undefined))).not.toContain('wzl');
    for (const interpolate of ['hsl', 'srgb-linear']) expect(write({ ...eased(undefined), interpolate })).toMatch(/xmlns:wzl=.* wzl:interpolate="/);
  });

  it('writes an easing as JSON on the stop it leads into', () => {
    expect(write(eased({ steps: 2, jump: 'start' }))).toContain('<stop offset="1" stop-color="#0000ff" wzl:ease="{&quot;steps&quot;:2,&quot;jump&quot;:&quot;start&quot;}"/>');
  });

  it('writes an easing that holds more than an easing does', () => {
    const looped: Record<string, unknown> = { steps: 2 };
    looped.self = looped;
    expect(read(write(eased(looped))).paint).toEqual(eased({ steps: 2 }));
    class Held { get bezier() { return [0.1, 0, 0.9, 1]; } }
    expect(read(write(eased(new Held()))).paint).toEqual(eased({ bezier: [0.1, 0, 0.9, 1] }));
  });

  it('warns of an easing it cannot read, and loads the stop without it', () => {
    const svg = write(eased('ease-in'));
    for (const raw of ['ease-in', '&quot;none such&quot;', '{', 'null', '3', '{&quot;steps&quot;:0}', '']) {
      const { paint, warnings } = read(svg.replace('&quot;ease-in&quot;', raw));
      expect(paint).toEqual(eased(undefined));
      expect(warnings, raw).toHaveLength(1);
      expect(warnings[0]).toContain('wzl:ease');
    }
  });

  it('reads an easing under any prefix bound to the namespace, and off the gradient another takes its stops from', () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:kit="urn:weasel-js:svg"><linearGradient id="t"><stop offset="0" stop-color="#ff0000"/>`
      + `<stop offset="1" stop-color="#0000ff" kit:ease="&quot;ease-in&quot;"/></linearGradient><linearGradient id="g" href="#t"/>`
      + '<rect width="10" height="10" fill="url(#g)"/></svg>';
    expect(read(svg).paint.stops[1]!.ease).toBe('ease-in');
  });

  it('writes what the canvas draws where untyped data names a space, a direction, or an easing there is none of', () => {
    const bad = { ...eased('none such'), interpolate: 'lab" x="', hue: 'around' } as unknown as GradientPaint;
    const { paint, warnings } = read(write(bad));
    expect(warnings).toEqual([]);
    expect(paint).toEqual({ ...eased(undefined), interpolate: 'oklab' });
    for (const ease of [null, 3, {}, { steps: 0 }]) expect(write({ ...eased(ease), interpolate: null, hue: null })).not.toContain('wzl');
  });

  it('gives a stop whose offset is not finite the place the canvas draws it at', () => {
    const stops = [{ offset: 0, color: '#ff0000' }, { offset: Number.NaN, color: '#00ff00' }, { offset: 1, color: '#0000ff' }];
    expect(read(write(linear({ stops }))).paint.stops.map((s) => s.offset)).toEqual([0, 0.5, 1]);
  });
});

describe('a gradient with stops past 0 or 1, through a file', () => {
  const reaching = (fields: object, ease?: GradStop['ease']) => linear({
    stops: [{ offset: -0.6, color: '#ff2000' }, { offset: 0.4, color: '#20c040', ease }, { offset: 1.7, color: '#3050ff80', ease }], ...fields,
  });

  it('is sampled where the span it cuts is eased or goes the longer way around, and draws the same', () => {
    for (const interpolate of COLOR_SPACES) for (const hue of ['shorter', 'longer'] as const) for (const ease of [undefined, ...EASES]) {
      if (ease === undefined && (hue === 'shorter' || !['hsl', 'oklch'].includes(interpolate))) continue;
      const paint = reaching({ interpolate, hue }, ease);
      const svg = write(paint);
      expect(svg).not.toMatch(/wzl:(ease|hue)/);
      const { paint: back, warnings } = read(svg);
      expect(warnings).toEqual([]);
      expect(back.interpolate ?? 'rgb').toBe(interpolate);
      // The most is at a corner the gamut or an overshoot clamped at puts between two samples.
      const { most, mean } = apart(paint, back);
      expect(most, `${interpolate} ${hue} ${JSON.stringify(ease)}`).toBeLessThan(0.1);
      expect(mean, `${interpolate} ${hue} ${JSON.stringify(ease)}`).toBeLessThan(0.01);
    }
  });

  it('keeps a stepped easing hard where it is sampled', () => {
    const back = read(write(linear({ stops: [{ offset: -1, color: '#000000' }, { offset: 1, color: '#ffffff', ease: { steps: 4 } }] }))).paint;
    const at = colorSampler(back);
    // The third step begins at 0, and the fourth at 0.5.
    expect([0.001, 0.499, 0.501, 0.999].map((t) => Math.round(at(t)[0] * 100))).toEqual([50, 50, 75, 75]);
    expect(at(1)[0]).toBe(1);
  });

  it('stays its own stops where no span it cuts is eased or goes the longer way around', () => {
    const inner = { offset: 0.8, color: '#00ff00', ease: 'ease-in' as const };
    const svg = write(linear({ stops: [{ offset: -1, color: '#000000' }, { offset: 0.5, color: '#ffffff' }, inner], hue: 'longer' }));
    const { paint } = read(svg);
    expect(paint.stops).toEqual([{ offset: 0, color: '#aaaaaa' }, { offset: 0.5, color: '#ffffff' }, inner]);
    expect(paint.hue).toBe('longer');
  });

  it('stays its own stops where a stop already sits at the end', () => {
    const paint = linear({ interpolate: 'oklch', hue: 'longer', stops: [
      { offset: -1, color: '#ff0000' }, { offset: 0, color: '#00ff00', ease: 'ease-in' }, { offset: 1, color: '#0000ff', ease: 'ease-out' }, { offset: 2, color: '#ffffff', ease: 'ease-in' },
    ] });
    const svg = write(paint);
    expect(svg).toContain('wzl:hue="longer"');
    expect(apart(paint, read(svg).paint).most).toBeLessThan(1e-9);
  });
});
