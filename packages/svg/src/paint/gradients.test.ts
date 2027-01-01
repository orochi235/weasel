import { describe, it, expect } from 'vitest';
import { parseSvg } from '../read/parse';
import { serializeSvg } from '../write/serialize';
import { asPaint, registerPaintKind } from '@weasel-js/paint-kinds';
import type { SvgNode } from '../types';
import { inheritedAttr, inheritedStops } from './gradientChain';

function gradientOf(svg: string, index = 0): Record<string, unknown> {
  const node = parseSvg(svg).nodes[index] as { fill: { kind: string; paint: Record<string, unknown> } };
  expect(node.fill.kind).toBe('gradient');
  return node.fill.paint;
}

const RECT = '<rect x="0" y="0" width="10" height="10" fill="url(#g)"/>';

describe('gradient collection', () => {
  it('resolves a stop-color of currentColor against the cascade', () => {
    const r = parseSvg(
      `<svg xmlns="http://www.w3.org/2000/svg" color="#00ff00">`
      + `<linearGradient id="g" color="#ff0000"><stop offset="0" stop-color="currentColor"/>`
      + `<stop offset="1" style="stop-color: currentcolor; color: #0000ff"/></linearGradient>`
      + `<linearGradient id="h"><stop offset="0" stop-color="currentColor"/></linearGradient>`
      + `${RECT}<rect width="1" height="1" fill="url(#h)"/></svg>`,
    );
    expect(r.warnings).toEqual([]);
    const stops = (i: number) => (r.nodes[i] as { fill: { paint: { stops: unknown[] } } }).fill.paint.stops;
    expect(stops(0)).toEqual([{ offset: 0, color: '#ff0000' }, { offset: 1, color: '#0000ff' }]);
    expect(stops(1)).toEqual([{ offset: 0, color: '#00ff00' }]);
  });

  it('finds a gradient declared outside <defs>', () => {
    const r = parseSvg(
      `<svg xmlns="http://www.w3.org/2000/svg">`
      + `<linearGradient id="g"><stop offset="0" stop-color="#ff0000"/>`
      + `<stop offset="1" stop-color="#0000ff"/></linearGradient>${RECT}</svg>`,
    );
    expect(r.warnings).toEqual([]);
    const paint = (r.nodes[0] as { fill: { paint: { stops: unknown[] } } }).fill.paint;
    expect(paint.stops).toEqual([
      { offset: 0, color: '#ff0000' },
      { offset: 1, color: '#0000ff' },
    ]);
  });

  it('resolves a quoted url() reference', () => {
    for (const ref of [`url('#g')`, 'url("#g")', 'URL( #g )']) {
      const r = parseSvg(
        `<svg xmlns="http://www.w3.org/2000/svg"><style>.q { fill: ${ref} }</style>`
        + `<linearGradient id="g"><stop offset="0" stop-color="#ff0000"/></linearGradient>`
        + `<rect class="q" width="1" height="1"/></svg>`,
      );
      expect(r.warnings).toEqual([]);
      expect((r.nodes[0] as { fill: { kind: string } }).fill.kind).toBe('gradient');
    }
  });

  it('paints none for an unresolved reference whose fallback is none', () => {
    const r = parseSvg('<svg xmlns="http://www.w3.org/2000/svg"><rect width="1" height="1" fill="url(#missing) none"/></svg>');
    expect((r.nodes[0] as { fill: unknown }).fill).toEqual({ kind: 'none' });
  });

  it.each([
    ['url(missing.svg#shade) red', '#ff0000'],
    ['url("other file.svg#a)b") #00f', '#0000ff'],
    ["url('data:image/svg+xml,x#g') currentColor", '#008000'],
    ['url(missing.svg#shade) none', null],
    ['url(missing.svg#shade)', null],
  ])('paints %s, a reference outside the document, as its fallback or none, with a warning', (value, color) => {
    const r = parseSvg(`<svg xmlns="http://www.w3.org/2000/svg" color="green"><rect width="1" height="1" fill="${value.replace(/"/g, '&quot;')}"/></svg>`);
    expect((r.nodes[0] as { fill: unknown }).fill).toEqual(color === null ? { kind: 'none' } : { kind: 'solid', color });
    expect(r.warnings).toEqual([expect.stringContaining(color === null && !value.endsWith('none') ? 'painted as none' : 'painted as its fallback')]);
  });

  it('paints none, with a warning, for an unresolved reference with no fallback', () => {
    const r = parseSvg('<svg xmlns="http://www.w3.org/2000/svg"><rect width="1" height="1" fill="url(#missing)" stroke="url(#missing)"/></svg>');
    const rect = r.nodes[0] as { fill: unknown; stroke?: unknown };
    expect(rect.fill).toEqual({ kind: 'none' });
    expect(rect.stroke).toBeUndefined();
    expect(r.warnings.filter((w) => /#missing/.test(w))).toHaveLength(2);
  });

  it('reads the none keyword in any case', () => {
    const r = parseSvg('<svg xmlns="http://www.w3.org/2000/svg"><rect width="1" height="1" fill="None"/></svg>');
    expect((r.nodes[0] as { fill: unknown }).fill).toEqual({ kind: 'none' });
  });

  it('reads stop-color and stop-opacity from style="" and from <style> rules', () => {
    const paint = gradientOf(
      `<svg xmlns="http://www.w3.org/2000/svg"><style>.end{stop-color:#0000ff}</style>`
      + `<linearGradient id="g"><stop offset="0" stop-color="#000000" style="stop-color:#ff0000;stop-opacity:0.5"/>`
      + `<stop offset="1" class="end"/></linearGradient>${RECT}</svg>`,
    );
    const stops = paint.stops as unknown[];
    expect([stops.at(0), stops.at(-1)]).toEqual([
      { offset: 0, color: '#ff000080' },
      { offset: 1, color: '#0000ff' },
    ]);
  });

  it('finds a gradient nested inside a <g>', () => {
    const paint = gradientOf(
      `<svg xmlns="http://www.w3.org/2000/svg"><g>`
      + `<linearGradient id="g"><stop offset="0" stop-color="#ff0000"/></linearGradient>`
      + `</g>${RECT}</svg>`,
      1,
    );
    expect(paint.stops).toHaveLength(1);
  });

  it('inherits stops through xlink:href', () => {
    const paint = gradientOf(
      `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"><defs>`
      + `<linearGradient id="base"><stop offset="0" stop-color="#ff0000"/>`
      + `<stop offset="1" stop-color="#0000ff"/></linearGradient>`
      + `<linearGradient id="g" xlink:href="#base" gradientUnits="userSpaceOnUse" `
      + `x1="0" y1="0" x2="10" y2="0"/></defs>${RECT}</svg>`,
    );
    expect(paint.stops).toEqual([
      { offset: 0, color: '#ff0000' },
      { offset: 1, color: '#0000ff' },
    ]);
    expect(paint.units).toBe('world');
    expect(paint.to).toEqual({ x: 10, y: 0 });
  });

  it('inherits geometry and units through a plain href', () => {
    const paint = gradientOf(
      `<svg xmlns="http://www.w3.org/2000/svg"><defs>`
      + `<linearGradient id="base" gradientUnits="userSpaceOnUse" x1="1" y1="2" x2="3" y2="4">`
      + `<stop offset="0" stop-color="#ff0000"/></linearGradient>`
      + `<linearGradient id="g" href="#base"/></defs>${RECT}</svg>`,
    );
    expect(paint.units).toBe('world');
    expect(paint.from).toEqual({ x: 1, y: 2 });
    expect(paint.to).toEqual({ x: 3, y: 4 });
  });

  it('survives an href cycle', () => {
    const paint = gradientOf(
      `<svg xmlns="http://www.w3.org/2000/svg"><defs>`
      + `<linearGradient id="a" href="#g"/><linearGradient id="g" href="#a"/>`
      + `</defs>${RECT}</svg>`,
    );
    expect(paint.stops).toEqual([]);
  });

  it('takes a linear gradient through its gradientTransform', () => {
    const paint = gradientOf(
      `<svg xmlns="http://www.w3.org/2000/svg"><defs>`
      + `<linearGradient id="g" gradientTransform="rotate(90)">`
      + `<stop offset="0" stop-color="#ff0000"/></linearGradient></defs>${RECT}</svg>`,
    );
    const to = paint.to as { x: number; y: number };
    expect(to.x).toBeCloseTo(0, 12);
    expect(to.y).toBeCloseTo(1, 12);
  });

  it('reads percentage offsets, stop-opacity and coordinates', () => {
    const paint = gradientOf(
      `<svg xmlns="http://www.w3.org/2000/svg"><defs>`
      + `<linearGradient id="g" x1="0%" x2="100%">`
      + `<stop offset="50%" stop-color="#ff0000" stop-opacity="50%"/>`
      + `</linearGradient></defs>${RECT}</svg>`,
    );
    expect(paint.to).toEqual({ x: 1, y: 0 });
    expect(paint.stops).toEqual([{ offset: 0.5, color: '#ff000080' }]);
  });

  it('still warns about a <defs> child it cannot model', () => {
    const r = parseSvg(
      `<svg xmlns="http://www.w3.org/2000/svg"><defs><solidColor id="c"/></defs></svg>`,
    );
    expect(r.warnings).toContain('unsupported <defs> child: <solidColor>');
  });

  it('says nothing of a <title>, <desc>, or <metadata> in <defs>, which nothing draws', () => {
    const r = parseSvg(
      `<svg xmlns="http://www.w3.org/2000/svg"><defs><title>Icons</title><desc>d</desc><metadata/></defs></svg>`,
    );
    expect(r.warnings).toEqual([]);
  });
});

describe('gradient serialization', () => {
  // Conic gradients, which SVG cannot express either, are covered in
  // conic.test.ts; this is the kind the kit knows nothing about.
  function meshRect(): SvgNode[] {
    return [{
      kind: 'path',
      path: { kind: 'rect', x: 0, y: 0, width: 100, height: 50 },
      fill: { kind: 'gradient', paint: asPaint({ kind: 'mesh-gradient' }) },
    }];
  }

  it('warns about a kind with no vector form of its own', () => {
    const dispose = registerPaintKind({
      id: 'mesh-gradient',
      label: 'Mesh',
      seed: (color) => asPaint({ kind: 'mesh-gradient', color }),
      colorOf: () => undefined,
    });
    try {
      const warnings: string[] = [];
      const svg = serializeSvg(meshRect(), { onWarn: (m) => warnings.push(m) });
      expect(warnings.join(' ')).toContain('mesh-gradient');
      // No def is written, so the reference resolves to nothing — the `none`
      // fallback is what stops that from painting an unpredictable shape.
      expect(svg).toContain('fill="url(#grad0) none"');
    } finally {
      dispose();
    }
  });

  it('says a kind that is not registered may only need loading', () => {
    const warnings: string[] = [];
    serializeSvg([{
      kind: 'path',
      path: { kind: 'rect', x: 0, y: 0, width: 100, height: 50 },
      fill: { kind: 'gradient', paint: asPaint({ kind: 'test-unloaded' }) },
    }], { onWarn: (m) => warnings.push(m) });
    expect(warnings.join(' ')).toMatch(/test-unloaded.*not registered.*warmSvg/);
  });

  it('writes a registered kind\'s own def and a fallback from its color', () => {
    const dispose = registerPaintKind({
      id: 'mesh-gradient',
      label: 'Mesh',
      seed: (color) => asPaint({ kind: 'mesh-gradient', color }),
      colorOf: () => '#c04a3f',
      toSvg: (id) => `<wzl:meshGradient id="${id}"/>`,
    });
    try {
      const warnings: string[] = [];
      const svg = serializeSvg(meshRect(), { onWarn: (m) => warnings.push(m) });
      expect(warnings).toEqual([]);
      expect(svg).toContain('xmlns:wzl="urn:weasel-js:svg"');
      expect(svg).toContain('<wzl:meshGradient id="grad0"/>');
      expect(svg).toContain('fill="url(#grad0) #c04a3f"');
    } finally {
      dispose();
    }
  });

  it('writes an override of a native kind through the override\'s own def and fallback', () => {
    const dispose = registerPaintKind({
      id: 'linear-gradient',
      label: 'Linear',
      seed: (color) => asPaint({ kind: 'linear-gradient', color }),
      colorOf: () => '#c04a3f',
      toSvg: (id) => `<wzl:linearOverride id="${id}"/>`,
    });
    try {
      const svg = serializeSvg([{
        kind: 'path',
        path: { kind: 'rect', x: 0, y: 0, width: 100, height: 50 },
        fill: {
          kind: 'gradient',
          paint: asPaint({
            kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 1, y: 0 },
            stops: [{ offset: 0, color: '#ff0000' }, { offset: 1, color: '#0000ff' }],
          }),
        },
      }]);
      expect(svg).toContain('<wzl:linearOverride id="grad0"/>');
      expect(svg).not.toContain('<linearGradient');
      expect(svg).toContain('fill="url(#grad0) #c04a3f"');
      expect(svg).toContain('xmlns:wzl="urn:weasel-js:svg"');
    } finally {
      dispose();
    }
  });
});

describe('fill-opacity on a gradient', () => {
  const SVG = `<svg xmlns="http://www.w3.org/2000/svg">`
    + `<linearGradient id="g"><stop offset="0" stop-color="#ff0000"/>`
    + `<stop offset="1" stop-color="#0000ff"/></linearGradient>`
    + `<rect x="0" y="0" width="10" height="10" fill="url(#g)" fill-opacity="0.5"/></svg>`;

  it('is read onto the gradient paint', () => {
    expect(gradientOf(SVG).opacity).toBe(0.5);
  });

  it('is written back as fill-opacity', () => {
    const out = serializeSvg(parseSvg(SVG).nodes);
    expect(out).toContain('fill-opacity="0.5"');
    expect(gradientOf(out).opacity).toBe(0.5);
  });
});

describe('gradient attributes read to the letter', () => {
  const stops = '<stop offset="0" stop-color="#ff0000"/><stop offset="1" stop-color="#0000ff"/>';
  const doc = (defs: string) =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100">${defs}${RECT}</svg>`;

  it('resolves a percentage on a userSpaceOnUse gradient against the viewport', () => {
    const paint = gradientOf(doc(
      `<linearGradient id="g" gradientUnits="userSpaceOnUse" x1="10%" x2="100%" y2="50%">${stops}</linearGradient>`,
    ));
    expect(paint).toMatchObject({ from: { x: 20, y: 0 }, to: { x: 200, y: 50 }, units: 'world' });
  });

  it('gives a userSpaceOnUse gradient its percentage defaults', () => {
    // x2 defaults to 100%; cx, cy, and r to 50%, r of sqrt((200² + 100²) / 2) = 158.114.
    const linear = gradientOf(doc(`<linearGradient id="g" gradientUnits="userSpaceOnUse">${stops}</linearGradient>`));
    expect(linear).toMatchObject({ from: { x: 0, y: 0 }, to: { x: 200, y: 0 } });
    const radial = gradientOf(doc(`<radialGradient id="g" gradientUnits="userSpaceOnUse">${stops}</radialGradient>`));
    expect(radial).toMatchObject({ center: { x: 100, y: 50 } });
    expect(radial.radius).toBeCloseTo(79.057, 3);
  });

  it('reads the defaults against the replaced-element default of 300 by 150 where nothing sizes the root', () => {
    const r = parseSvg(
      `<svg xmlns="http://www.w3.org/2000/svg"><linearGradient id="g" gradientUnits="userSpaceOnUse">${stops}</linearGradient>${RECT}</svg>`,
    );
    expect(r.warnings).toEqual([]);
    expect((r.nodes[0] as { fill: { paint: unknown } }).fill.paint).toMatchObject({ to: { x: 300, y: 0 } });
  });

  it('still reads a percentage on a bounding-box gradient as a fraction', () => {
    const paint = gradientOf(doc(`<linearGradient id="g" x2="50%">${stops}</linearGradient>`));
    expect(paint).toMatchObject({ to: { x: 0.5, y: 0 }, units: 'bounds' });
  });

  it('multiplies a stop color\'s own alpha by stop-opacity', () => {
    // 0.5 * 0.5 = 0.25, and round(0.25 * 255) = 64 = 0x40.
    const paint = gradientOf(doc(
      '<linearGradient id="g"><stop offset="0" stop-color="rgba(0,0,0,.5)" stop-opacity=".5"/></linearGradient>',
    ));
    expect(paint.stops).toEqual([{ offset: 0, color: '#00000040' }]);
  });

  it('reports a focal point and a spread method it does not model', () => {
    const { warnings } = parseSvg(doc(
      `<radialGradient id="g" fx="0.2" fy="0.2" spreadMethod="reflect">${stops}</radialGradient>`,
    ));
    expect(warnings).toEqual([
      expect.stringMatching(/fx/),
      expect.stringMatching(/spreadMethod="reflect"/),
    ]);
  });

  it('says nothing about spreadMethod="pad"', () => {
    expect(parseSvg(doc(`<linearGradient id="g" spreadMethod="pad">${stops}</linearGradient>`)).warnings).toEqual([]);
  });
});

describe('a degenerate gradient', () => {
  const STOPS = '<stop offset="0" stop-color="#ff0000"/><stop offset="1" stop-color="#0000ff"/>';
  const doc = (def: string) => `<svg xmlns="http://www.w3.org/2000/svg">${def}${RECT}</svg>`;

  it('paints a linear gradient of zero length in its last stop', () => {
    const paint = gradientOf(doc(`<linearGradient id="g" x1="0" x2="0" y1="0" y2="0">${STOPS}</linearGradient>`));
    expect(paint.stops).toEqual([{ offset: 0, color: '#0000ff' }, { offset: 1, color: '#0000ff' }]);
  });

  it('paints a radial gradient of zero radius in its last stop', () => {
    const paint = gradientOf(doc(`<radialGradient id="g" r="0">${STOPS}</radialGradient>`));
    expect(paint.stops).toEqual([{ offset: 0, color: '#0000ff' }, { offset: 1, color: '#0000ff' }]);
  });

  it('leaves a gradient with length alone', () => {
    const paint = gradientOf(doc(`<linearGradient id="g">${STOPS}</linearGradient>`));
    expect(paint.stops).toEqual([{ offset: 0, color: '#ff0000' }, { offset: 1, color: '#0000ff' }]);
  });
});

describe('reading gradient definitions as SVG resolves them', () => {
  const doc = (body: string, attrs = '') => `<svg xmlns="http://www.w3.org/2000/svg" ${attrs}>${body}</svg>`;

  it('finds weasel\'s gradients under any prefix bound to its namespace', () => {
    const svg = doc('<defs><kit:conicGradient id="g"><stop offset="0" stop-color="#f00"/></kit:conicGradient></defs>'
      + RECT, 'xmlns:kit="urn:weasel-js:svg"');
    expect(parseSvg(svg).warnings).toEqual([]);
    expect(gradientOf(svg).kind).toBe('conic-gradient');
  });

  it('resolves a template href with white space around it', () => {
    const paint = gradientOf(doc(
      '<linearGradient id="base"><stop offset="0" stop-color="#f00"/><stop offset="1" stop-color="#00f"/></linearGradient>'
      + `<linearGradient id="g" href=" #base "/>${RECT}`,
    ));
    expect(paint.stops).toHaveLength(2);
  });

  it('resolves a <use> href with white space around it, as a gradient\'s is', () => {
    const r = parseSvg(doc('<defs><rect id="r" width="4" height="4"/></defs><use href=" #r "/>'));
    expect(r.nodes).toHaveLength(1);
  });

  it('follows a template chain longer than the call stack', () => {
    const xml = new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg"/>', 'image/svg+xml');
    const elements = new Map<string, Element>();
    for (let i = 0; i <= 50000; i++) {
      const el = xml.createElementNS('http://www.w3.org/2000/svg', 'linearGradient');
      el.setAttribute('id', `g${i}`);
      if (i < 50000) el.setAttribute('href', `#g${i + 1}`);
      else el.setAttribute('x2', '0.5');
      elements.set(`g${i}`, el);
    }
    expect(inheritedAttr(elements.get('g0')!, elements, 'x2')).toBe('0.5');
    expect(inheritedStops(elements.get('g0')!, elements)).toEqual([]);
  });

  it('reads a bounding-box coordinate with trailing junk as its default', () => {
    const paint = gradientOf(doc(`<linearGradient id="g" x2="50oops"><stop offset="0" stop-color="#f00"/></linearGradient>${RECT}`));
    expect(paint.to).toEqual({ x: 1, y: 0 });
  });

  it('resolves a userSpaceOnUse percentage in the viewport of the element it paints', () => {
    const r = parseSvg(doc(
      '<linearGradient id="g" gradientUnits="userSpaceOnUse" x2="100%"><stop offset="0" stop-color="#f00"/></linearGradient>'
      + '<rect width="10" height="10" fill="url(#g)"/>'
      + '<svg width="100" height="50"><rect width="10" height="10" fill="url(#g)"/></svg>',
      'width="400" height="200"',
    ));
    const x2 = (n: SvgNode): unknown => {
      const leaf = n.kind === 'group' ? n.children[0] : n;
      return ((leaf as { fill: { paint: { to: { x: number } } } }).fill.paint.to.x);
    };
    expect(x2(r.nodes[0])).toBe(400);
    expect(x2(r.nodes[1])).toBe(100);
  });
});

describe('a radial gradient with a negative radius', () => {
  const STOPS = '<stop offset="0" stop-color="#ff0000"/><stop offset="1" stop-color="#0000ff"/>';

  it("is read at SVG's default radius, with a warning", () => {
    for (const [attrs, radius] of [['r="-10%"', 0.5], ['gradientUnits="userSpaceOnUse" r="-10"', 50]] as const) {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><radialGradient id="g" ${attrs}>${STOPS}</radialGradient>`
        + '<rect width="10" height="10" fill="url(#g) red"/></svg>';
      expect(gradientOf(svg).radius).toBeCloseTo(radius);
      expect(parseSvg(svg).warnings).toEqual([expect.stringContaining('negative r')]);
    }
  });

  it('is written with no radius, as the kit draws it', () => {
    const paint = { kind: 'radial-gradient', center: { x: 5, y: 5 }, radius: -3, stops: [{ offset: 0, color: '#ff0000' }, { offset: 1, color: '#0000ff' }] };
    expect(serializeSvg([{ kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 10, height: 10 }, fill: { kind: 'gradient', paint } }] as unknown as SvgNode[])).toContain('r="0"');
  });
});
