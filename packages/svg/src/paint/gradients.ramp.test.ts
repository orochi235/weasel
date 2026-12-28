/** A gradient's blend space, hue direction, and easings through a file and back. */
import { describe, expect, it } from 'vitest';
import { COLOR_SPACES, colorSampler, type GradientPaint, type GradStop } from '@weasel-js/paint';
import { parseSvg } from '../read/parse';
import { serializeSvg } from '../write/serialize';
import type { SvgNode } from '../types';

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

/** How far apart two ramps draw, at the most, at even places and between every two stops of `b`: premultiplied, in
 *  8-bit levels. */
function apart(a: GradientPaint, b: GradientPaint, places = b.stops.map((s) => s.offset)): number {
  const [x, y] = [colorSampler(a), colorSampler(b)];
  // Offsets are written to six places, so two stops nearer than that say nothing of what is between them.
  const between = places.slice(1).flatMap((to, i) => (to - places[i]! < 3e-6 ? [] : [0.05, 0.31, 0.52, 0.79, 0.95].map((f) => places[i]! + (to - places[i]!) * f)));
  return 255 * Math.max(...[...Array.from({ length: 331 }, (_, i) => (i + 0.37) / 331), ...between].flatMap((t) => {
    const [p, q] = [x(t), y(t)];
    return p.map((v, c) => Math.abs(v * (c < 3 ? p[3] : 1) - q[c]! * (c < 3 ? q[3] : 1)));
  }));
}

/** Named easings, and ones that overshoot, jump, or run straight up. */
const HARD_EASES: NonNullable<GradStop['ease']>[] = [
  ...EASES, 'ease-in-out', 'easeInBack', 'easeInOutBack', 'easeInElastic', 'easeOutElastic', 'easeInOutElastic', 'easeInOutBounce', 'easeInOutExpo', 'easeInCirc',
  { bezier: [0.4, -0.5, 0.2, 1.6] }, { bezier: [0.3, 3, 0.7, -2] }, { bezier: [0, 1, 0, 1] }, { linear: [0, [1.4, 0.3], [-0.4, 0.6], 1] }, { linear: [0.5, 1] },
];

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

  it('keeps an easing held in a typed array or a Set, and one with a jump there is none of, as it is drawn', () => {
    const cases: [unknown, unknown][] = [
      [{ linear: new Float32Array([0, 0.25, 1]) }, { linear: [0, 0.25, 1] }],
      [{ linear: new Set([0, 0.2, 1]) }, { linear: [0, 0.2, 1] }],
      [{ linear: [0, new Set([0.2, 0.5]), 1] }, { linear: [0, [0.2, 0.5], 1] }],
      [{ steps: 2, jump: 2n }, { steps: 2 }],
    ];
    for (const [ease, plain] of cases) {
      expect(read(write(eased(ease)))).toEqual({ paint: eased(plain), warnings: [] });
      const cut = (e: unknown) => write(linear({ stops: [{ offset: 0, color: '#ff0000' }, { offset: 1.7, color: '#0000ff', ease: e }] }));
      expect(cut(ease)).toBe(cut(plain));
    }
  });

  it('writes an easing changed in place as the canvas first drew it', () => {
    const ease = { steps: 2 };
    const paint = eased(ease);
    const drawn = colorSampler(paint);
    ease.steps = 5;
    expect(colorSampler(paint)(0.3)).toEqual(drawn(0.3));
    expect(read(write(paint)).paint).toEqual(eased({ steps: 2 }));
    expect(write({ ...paint, stops: [paint.stops[0], { ...paint.stops[1], offset: 1.7 }] })).toBe(write({ ...paint, stops: [paint.stops[0], { offset: 1.7, color: '#0000ff', ease: { steps: 2 } }] }));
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
      expect(svg).not.toMatch(['hsl', 'oklch'].includes(interpolate) ? /wzl:(ease|hue)/ : /wzl:ease/);
      const { paint: back, warnings } = read(svg);
      expect(warnings).toEqual([]);
      expect(back.interpolate ?? 'rgb').toBe(interpolate);
      expect(apart(paint, back), `${interpolate} ${hue} ${JSON.stringify(ease)}`).toBeLessThanOrEqual(2);
    }
  });

  it.each([['#ff0000', '#0000ff'], ['#ff200010', '#20c040'], ['#102030', '#e0e0e0'], ['#ff2000', '#3050ff80']])('is sampled to within 2 of 255 levels from %s to %s, however the easing overshoots', (from, to) => {
    const over: string[] = [];
    for (const interpolate of COLOR_SPACES) for (const hue of ['shorter', 'longer'] as const) for (const ease of HARD_EASES) {
      const paint = linear({ stops: [{ offset: 0, color: from }, { offset: 1.7, color: to, ease }], interpolate, hue });
      const off = apart(paint, read(write(paint)).paint);
      if (off > 2) over.push(`${off.toFixed(2)} ${interpolate} ${hue} ${JSON.stringify(ease)}`);
    }
    expect(over).toEqual([]);
  }, 60_000);

  it.each([[0, 1e4], [-1e4, 1e4], [-1e308, 1e308], [0, 1e308], [-1e308, 0.5]])('is written in as many stops as any from %s to %s', (from, to) => {
    for (const interpolate of COLOR_SPACES) for (const ease of [undefined, 'ease-in', { steps: 3 }]) {
      const paint = linear({ stops: [{ offset: from, color: '#ff0000' }, { offset: to, color: '#0000ff', ease }], interpolate, hue: 'longer' });
      const svg = write(paint);
      expect(svg).not.toMatch(/NaN|Infinity/);
      expect(svg.match(/<stop /g)!.length).toBeLessThan(200);
      expect(apart(paint, read(svg).paint)).toBeLessThanOrEqual(2);
    }
  });

  it('is sampled as the canvas draws an easing with the largest numbers there are', () => {
    // A polar space's hue would turn thousands of times around. In the others the color runs from one end to the other in
    // about 5e-5 of the ramp, where an offset's six places alone are several levels, so only even places are compared.
    for (const interpolate of ['rgb', 'srgb-linear', 'oklab']) for (const ease of [{ bezier: [0.5, 1e308, 0.5, 1] }, { linear: [0, 1e308, -1e308, 1] }]) {
      const paint = linear({ stops: [{ offset: -0.5, color: '#ff0000' }, { offset: 1, color: '#0000ff', ease }], interpolate });
      expect(apart(paint, read(write(paint)).paint, [])).toBeLessThanOrEqual(2);
    }
  });

  it('keeps a stepped easing hard where it is sampled', () => {
    const back = read(write(linear({ stops: [{ offset: -1, color: '#000000' }, { offset: 1, color: '#ffffff', ease: { steps: 4 } }] }))).paint;
    const at = colorSampler(back);
    // The third step begins at 0, and the fourth at 0.5.
    expect([0.001, 0.499, 0.501, 0.999].map((t) => Math.round(at(t)[0] * 100))).toEqual([50, 50, 75, 75]);
    expect(at(1)[0]).toBe(1);
  });

  it('holds the hue still between two shades of one, though it goes the longer way around', () => {
    for (const interpolate of ['hsl', 'oklch'] as const) for (const [from, to] of [['#ff0000', '#800000'], ['#0000ff', '#000080']] as const) {
      const cut = { interpolate, stops: [{ offset: -0.5, color: from }, { offset: 1.5, color: to }] };
      const [long, short] = [{ ...cut, hue: 'longer' }, cut].map((fields) => colorSampler(read(write(linear(fields))).paint as unknown as GradientPaint));
      for (const t of [0, 0.25, 0.5, 0.75, 1]) long!(t).forEach((v, i) => expect(v).toBeCloseTo(short!(t)[i]!, 2));
    }
  });

  it('stays its own stops where no span it cuts is eased or goes the longer way around', () => {
    const inner = { offset: 0.8, color: '#00ff00', ease: 'ease-in' as const };
    const svg = write(linear({ stops: [{ offset: -1, color: '#000000' }, { offset: 0.5, color: '#ffffff' }, inner], hue: 'longer' }));
    const { paint } = read(svg);
    expect(paint.stops).toEqual([{ offset: 0, color: '#aaaaaa' }, { offset: 0.5, color: '#ffffff' }, inner]);
    expect(paint.hue).toBe('longer');
  });

  it('keeps the color its hue passes through outside 0..1, going the shorter way', () => {
    const paint = linear({ interpolate: 'oklch', stops: [{ offset: -1, color: '#ff0000' }, { offset: 1, color: '#0000ff' }] });
    expect(apart(paint, read(write(paint)).paint)).toBeLessThanOrEqual(2);
  });

  it('is cut in the span that runs past an end, and leaves the others as they are', () => {
    const inner = { offset: 1, color: '#0000ff', ease: 'ease-in' as const };
    const { paint } = read(write(linear({ stops: [{ offset: -1, color: '#ff0000' }, { offset: 0.5, color: '#00ff00', ease: { steps: 2 } }, inner] })));
    expect(paint.stops.at(-1)).toEqual(inner);
    expect(paint.stops.every((stop) => stop === paint.stops.at(-1) || stop.ease === undefined)).toBe(true);
  });

  it('is written with a color only CSS can read', () => {
    const accent = { offset: 1, color: 'var(--accent)' };
    const written = (stops: GradStop[]) => write(linear({ stops })).match(/<stop [^>]*>/g);
    expect(written([{ offset: -0.2, color: '#ff0000' }, { offset: 0.3, color: '#ff0000' }, accent])).toEqual([
      '<stop offset="0" stop-color="#ff0000"/>', '<stop offset="0.3" stop-color="#ff0000"/>', '<stop offset="1" stop-color="var(--accent)"/>',
    ]);
    expect(written([{ offset: -0.2, color: 'var(--accent)' }, { offset: 0.3, color: '#ff0000' }])).toEqual([
      '<stop offset="0" stop-color="var(--accent)"/>', '<stop offset="0.3" stop-color="#ff0000"/>',
    ]);
  });

  it('stays its own stops where a stop already sits at the end', () => {
    const paint = linear({ interpolate: 'oklch', hue: 'longer', stops: [
      { offset: -1, color: '#ff0000' }, { offset: 0, color: '#00ff00', ease: 'ease-in' }, { offset: 1, color: '#0000ff', ease: 'ease-out' }, { offset: 2, color: '#ffffff', ease: 'ease-in' },
    ] });
    const svg = write(paint);
    expect(svg).toContain('wzl:hue="longer"');
    expect(apart(paint, read(svg).paint)).toBeLessThan(1e-6);
  });
});
