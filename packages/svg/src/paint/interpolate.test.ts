import { describe, it, expect } from 'vitest';
import { parseSvg } from '../read/parse';
import { serializeSvg } from '../write/serialize';
import type { SvgNode } from '../types';

const STOPS = [{ offset: 0, color: '#ff0000' }, { offset: 1, color: '#0000ff' }];

function square(paint: unknown): SvgNode[] {
  return [{
    kind: 'path',
    path: { kind: 'rect', x: 0, y: 0, width: 10, height: 10 },
    fill: { kind: 'gradient', paint },
  } as unknown as SvgNode];
}

const LINEAR_OKLCH = {
  kind: 'linear-gradient' as const,
  from: { x: 0, y: 0 },
  to: { x: 1, y: 0 },
  stops: STOPS,
  units: 'bounds' as const,
  interpolate: 'oklch' as const,
};

function paintOf(svg: string): Record<string, unknown> {
  const nodes = parseSvg(svg).nodes as unknown as { fill?: { paint?: Record<string, unknown> } }[];
  const paint = nodes[0].fill?.paint;
  if (!paint) throw new Error('no paint parsed');
  return paint;
}

describe('gradient interpolation space in SVG', () => {
  it('keeps the native element and marks the space beside it', () => {
    const svg = serializeSvg(square(LINEAR_OKLCH));
    expect(svg).toContain('<linearGradient id="grad0"');
    expect(svg).toContain('wzl:interpolate="oklch"');
    expect(svg).toContain('xmlns:wzl="urn:weasel-js:svg"');
  });

  it('references the gradient without a fallback, since SVG still paints it', () => {
    const svg = serializeSvg(square(LINEAR_OKLCH));
    expect(svg).toContain('fill="url(#grad0)"');
  });

  it('writes nothing for the default space, and declares no namespace for it', () => {
    const svg = serializeSvg(square({ ...LINEAR_OKLCH, interpolate: 'rgb' }));
    expect(svg).not.toContain('wzl:interpolate');
    expect(svg).not.toContain('xmlns:wzl');
  });

  it('round-trips the space on all three kinds', () => {
    for (const space of ['srgb-linear', 'hsl', 'oklab', 'oklch'] as const) {
      const linear = paintOf(serializeSvg(square({ ...LINEAR_OKLCH, interpolate: space })));
      expect(linear.interpolate).toBe(space);

      const radial = paintOf(serializeSvg(square({
        kind: 'radial-gradient', center: { x: 0.5, y: 0.5 }, radius: 0.5,
        stops: STOPS, units: 'bounds', interpolate: space,
      })));
      expect(radial.interpolate).toBe(space);

      const conic = paintOf(serializeSvg(square({
        kind: 'conic-gradient', center: { x: 0.5, y: 0.5 }, angle: 0,
        stops: STOPS, units: 'bounds', interpolate: space,
      })));
      expect(conic.interpolate).toBe(space);
    }
  });

  it('round-trips a hue that goes the longer way around, on all three kinds', () => {
    const ramp = { stops: STOPS, units: 'bounds', interpolate: 'oklch', hue: 'longer' };
    const at = { center: { x: 0.5, y: 0.5 } };
    for (const paint of [
      { ...LINEAR_OKLCH, ...ramp }, { ...ramp, ...at, kind: 'radial-gradient', radius: 0.5 }, { ...ramp, ...at, kind: 'conic-gradient', angle: 0 },
    ]) expect(paintOf(serializeSvg(square(paint))).hue).toBe('longer');
    expect(serializeSvg(square({ ...LINEAR_OKLCH, hue: 'shorter' }))).not.toContain('wzl:hue');
  });

  it('leaves the field off a gradient that never named a space', () => {
    const paint = paintOf(serializeSvg(square({
      kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 1, y: 0 },
      stops: STOPS, units: 'bounds',
    })));
    expect(paint.interpolate).toBeUndefined();
  });

  it('ignores a space it does not know rather than carrying it through', () => {
    const svg = serializeSvg(square(LINEAR_OKLCH)).replace('"oklch"', '"lab"');
    expect(paintOf(svg).interpolate).toBeUndefined();
  });
});

describe('an interpolation space inherited through href', () => {
  const doc = (defs: string) => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:wzl="urn:weasel-js:svg" xmlns:kit="urn:weasel-js:svg">`
    + `<defs><linearGradient id="t" ${defs.split('|')[0]}><stop offset="0" stop-color="#f00"/><stop offset="1" stop-color="#00f"/></linearGradient>`
    + `<linearGradient id="g" href="#t" ${defs.split('|')[1] ?? ''}/></defs><rect width="10" height="10" fill="url(#g)"/></svg>`;

  it("takes the derived gradient's own space, written under any prefix, over its template's", () => {
    expect(paintOf(doc('wzl:interpolate="oklab"|kit:interpolate="oklch"')).interpolate).toBe('oklch');
  });

  it("takes a template's space written under another prefix", () => {
    expect(paintOf(doc('kit:interpolate="oklch"|')).interpolate).toBe('oklch');
  });
});

describe('which of the spaces a file states a gradient blends in', () => {
  const LINEAR = 'wzl:interpolate="srgb-linear" color-interpolation="linearRGB"';
  const read = (template: string, derived: string, rules = ''): unknown => paintOf(
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:wzl="urn:weasel-js:svg"><style>${rules}</style><defs>`
    + `<linearGradient id="t" ${template}><stop offset="0" stop-color="#f00"/><stop offset="1" stop-color="#00f"/></linearGradient>`
    + `<linearGradient id="g" href="#t" ${derived}/></defs><rect width="10" height="10" fill="url(#g)"/></svg>`,
  ).interpolate;

  it("is a derived gradient's own color-interpolation over its template's private space", () => {
    expect(read(LINEAR, 'color-interpolation="sRGB"')).toBeUndefined();
    expect(read(LINEAR, '', '#g { color-interpolation: sRGB }')).toBeUndefined();
    expect(read('wzl:interpolate="oklch"', 'color-interpolation="linearRGB"')).toBe('srgb-linear');
  });

  it("is its template's private space where it states neither", () => {
    expect(read(LINEAR, '')).toBe('srgb-linear');
    expect(read('wzl:interpolate="oklch"', '')).toBe('oklch');
  });

  it('is not a color-interpolation the template alone states', () => {
    expect(read('color-interpolation="linearRGB"', '')).toBeUndefined();
  });

  it('is the native space where the private one is not known', () => {
    expect(read('', 'wzl:interpolate="lab" color-interpolation="linearRGB"')).toBe('srgb-linear');
    expect(read('wzl:interpolate="oklch"', 'wzl:interpolate="lab"')).toBe('oklch');
  });
});

describe('a gradient blended in linear RGB', () => {
  it('is written with SVG\'s own color-interpolation beside the private space', () => {
    const svg = serializeSvg(square({ ...LINEAR_OKLCH, interpolate: 'srgb-linear' }));
    expect(svg).toContain('color-interpolation="linearRGB"');
    expect(svg).toContain('wzl:interpolate="srgb-linear"');
  });

  it('reads a plain SVG linearRGB gradient as srgb-linear, without a warning', () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="g" color-interpolation="linearRGB">'
      + '<stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#fff"/></linearGradient></defs>'
      + '<rect width="10" height="10" fill="url(#g)"/></svg>';
    const parsed = parseSvg(svg);
    expect(paintOf(svg).interpolate).toBe('srgb-linear');
    expect(parsed.warnings.join('\n')).not.toContain('color-interpolation');
  });
});
