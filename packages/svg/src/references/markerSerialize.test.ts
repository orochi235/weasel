import { describe, it, expect } from 'vitest';
import { getMarker, registerMarker, type MarkerEntry } from '@weasel-js/stroke';
import { pathFromD, transformPath, type PolygonPath } from '@weasel-js/geom';
import type { MarkerDrawing, MarkerRef, Paint } from '@weasel-js/paint';
import { serializeSvg } from '../write/serialize';
import { svgNeeds } from '../write/warm';
import { parseSvg } from '../read/parse';
import type { SvgNode, SvgPathNode } from '../types';

const line = (extra: Record<string, unknown> = {}): SvgNode[] => [{
  kind: 'path' as const,
  path: pathFromD('M0 0 L50 0'),
  fill: { kind: 'none' as const },
  stroke: { paint: { kind: 'solid' as const, color: '#000' }, width: 2, ...extra },
} as SvgNode];

describe('marker serialization', () => {
  it('emits the attribute and a matching def', () => {
    const out = serializeSvg(line({ markerEnd: 'arrow' }));
    expect(out).toMatch(/marker-end="url\(#[^)]+\)"/);
    const id = /marker-end="url\(#([^)]+)\)"/.exec(out)![1];
    expect(out).toContain(`<marker id="${id}"`);
    expect(out.indexOf('<defs>')).toBeLessThan(out.indexOf('marker-end='));
  });

  it.each([{}, { nib: { angle: 0.5, ratio: 0.25 } }])('warns when it omits an unregistered marker (%j)', (extra) => {
    const warnings: string[] = [];
    const out = serializeSvg(line({ ...extra, markerEnd: 'never-registered' }), { onWarn: (m) => warnings.push(m) });
    expect(out).not.toContain('marker-end');
    expect(warnings).toEqual(['marker "never-registered" is not registered, so the stroke is written without it']);
  });

  it('says so for a text stroke too', () => {
    const warnings: string[] = [];
    serializeSvg([{
      kind: 'text', x: 0, y: 0, width: 10, height: 10, text: 'a',
      stroke: { paint: { kind: 'solid', color: '#000' }, width: 1, markerEnd: 'never-registered' },
    } as SvgNode], { onWarn: (m) => warnings.push(m) });
    expect(warnings).toContain('marker "never-registered" is not registered, so the stroke is written without it');
  });

  it('never gives a marker the id the document mints for a gradient', () => {
    const arrow = getMarker('arrow')!;
    const unregister = registerMarker({ ...arrow, id: 'grad0' });
    const nodes: SvgNode[] = [{
      kind: 'path', path: pathFromD('M0 0 L50 0'),
      fill: { kind: 'none' },
      stroke: {
        paint: { kind: 'gradient', paint: { kind: 'linear-gradient', units: 'world', from: { x: 0, y: 0 }, to: { x: 50, y: 0 }, stops: [{ offset: 0, color: '#f00' }, { offset: 1, color: '#00f' }] } },
        width: 2, markerEnd: 'grad0',
      },
    } as SvgNode];
    try {
      const out = serializeSvg(nodes);
      const ids = [...out.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
      expect(new Set(ids).size).toBe(ids.length);
      const back = parseSvg(out).nodes[0] as { stroke?: { markerEnd?: unknown } };
      expect(back.stroke?.markerEnd).toBe('grad0');
    } finally {
      unregister();
    }
  });

  it('emits one def for a key used many times', () => {
    const many = [...line({ markerEnd: 'arrow' }), ...line({ markerEnd: 'arrow' })];
    const out = serializeSvg(many);
    expect(out.match(/<marker /g)).toHaveLength(1);
  });

  it('emits full-length path data, not the trimmed geometry', () => {
    // pathToD joins commands with no separator (established
    // elsewhere in this package), so the untrimmed 50-unit line reads
    // "M0 0L50 0" rather than "M0 0 L50 0".
    const out = serializeSvg(line({ markerEnd: 'arrow' }));
    expect(out).toContain('M0 0L50 0');
  });

  it('round-trips every position', () => {
    const svg = serializeSvg(
      line({ markerStart: 'circle', markerMid: 'square', markerEnd: 'arrow' }),
    );
    const { nodes, warnings } = parseSvg(svg);
    expect(warnings).toEqual([]);
    expect((nodes[0] as { stroke?: { markerStart?: string; markerMid?: string; markerEnd?: string } }).stroke?.markerStart).toBe('circle');
    expect((nodes[0] as { stroke?: { markerStart?: string; markerMid?: string; markerEnd?: string } }).stroke?.markerMid).toBe('square');
    expect((nodes[0] as { stroke?: { markerStart?: string; markerMid?: string; markerEnd?: string } }).stroke?.markerEnd).toBe('arrow');
  });

  it('draws a mid dot centered on refX, as the renderer centers it on the vertex', () => {
    const out = serializeSvg(line({ markerMid: 'dot' }));
    const def = /<marker id="dot"[^>]*refX="0"[^>]*><path d="([^"]+)"/.exec(out);
    expect(def).not.toBeNull();
    const xs = [...def![1].matchAll(/[ML](-?[\d.]+)/g)].map((m) => Number(m[1]));
    expect(Math.max(...xs) + Math.min(...xs)).toBeCloseTo(0, 3);
    const { nodes, warnings } = parseSvg(out);
    expect(warnings).toEqual([]);
    expect((nodes[0] as { stroke?: { markerMid?: string } }).stroke?.markerMid).toBe('dot');
  });
});

describe('a marker key that is not an XML id', () => {
  it('writes a well-formed def and reads the key back', () => {
    const key = 'my "arrow" & <co>';
    const arrow = getMarker('arrow')!;
    const unregister = registerMarker({ ...arrow, id: key });
    try {
      const svg = serializeSvg(line({ markerEnd: key }));
      const { nodes, warnings } = parseSvg(svg);
      expect(warnings).toEqual([]);
      expect((nodes[0] as { stroke?: { markerEnd?: string } }).stroke?.markerEnd).toBe(key);
    } finally {
      unregister();
    }
  });
});

describe('a marker key that is not an XML id, unregistered by the time it is read', () => {
  it('reads both references of a seated head back under the key, with its inset', () => {
    const arrow = getMarker('arrow')!;
    const key = 'my tick';
    const unregister = registerMarker({ ...arrow, id: key, inset: 2 });
    const svg = serializeSvg(line({ markerStart: key, markerEnd: { key, size: 3 } }));
    unregister();
    const parsed = parseSvg(svg);
    expect(parsed.warnings).toEqual([]);
    expect(parsed.markers?.map((m) => [m.id, m.inset])).toEqual([[key, 2]]);
    const stroke = (parsed.nodes[0] as { stroke?: Record<string, unknown> }).stroke!;
    const drawing = expect.objectContaining({ inset: 2 });
    expect([stroke.markerStart, stroke.markerEnd]).toEqual([{ key, drawing }, { key, size: 3, drawing }]);
  });
});

describe('a sized or unseated def beside a key spelled like one', () => {
  it('gives each its own def and reads each back as written', () => {
    const arrow = getMarker('arrow')!;
    const disposers = [
      registerMarker({ ...arrow, id: 'arrow-s2' }),
      registerMarker({ ...arrow, id: 'tick', inset: 2 }),
      registerMarker({ ...arrow, id: 'tick-tip' }),
    ];
    try {
      const svg = serializeSvg([
        ...line({ markerEnd: { key: 'arrow', size: 2 } }), ...line({ markerEnd: 'arrow-s2' }),
        ...line({ markerMid: 'tick' }), ...line({ markerEnd: 'tick-tip' }),
      ]);
      const ids = [...svg.matchAll(/marker-(?:end|mid)="url\(#([^)]+)\)"/g)].map((m) => m[1]);
      expect(new Set(ids).size).toBe(4);
      const strokes = parseSvg(svg).nodes.map((n) => (n as { stroke?: Record<string, unknown> }).stroke!);
      expect(strokes.map((s) => s.markerEnd ?? s.markerMid)).toEqual([{ key: 'arrow', size: 2 }, 'arrow-s2', 'tick', 'tick-tip']);
    } finally {
      disposers.forEach((d) => d());
    }
  });
});

describe('a sized head read back under a scaling group', () => {
  it('scales the head with the stroke, as a browser draws its userSpaceOnUse def', () => {
    const svg = serializeSvg(line({ markerEnd: { key: 'arrow', size: 3 } }));
    const at = svg.lastIndexOf('<path ');
    const end = svg.indexOf('/>', at) + 2;
    const wrapped = `${svg.slice(0, at)}<g transform="scale(2)">${svg.slice(at, end)}</g>${svg.slice(end)}`;
    let node = parseSvg(wrapped).nodes[0] as { kind: string; children?: unknown[]; stroke?: Record<string, unknown> };
    while (node.kind === 'group') node = node.children![0] as typeof node;
    expect(node.stroke!.width).toBe(4);
    expect(node.stroke!.markerEnd).toEqual({ key: 'arrow', size: 6 });
  });
});

describe('an unregistered marker key', () => {
  it('emits no attribute rather than a reference to a def that never exists', () => {
    // markerId mints the id, toDefsXml skips entries with no registry match —
    // so emitting unconditionally would leave a dangling IDREF that our own
    // parser tolerates and every other tool does not.
    const out = serializeSvg(line({ markerEnd: 'app-not-registered' }) as never);
    expect(out).not.toContain('marker-end=');
    expect(out).not.toContain('<marker ');
  });
});

it('preserves the key of a custom marker with a prefixed SVG ID', () => {
  const key = 'custom-prefixed-tip';
  const unregister = registerMarker({
    ...getMarker('arrow')!, id: key, inset: 0,
    toSvg: (id) => `<marker id="${id}"><path d="M0 0 L2 1 L0 2 Z"/></marker>`,
  });
  try {
    const xml = serializeSvg(line({ markerEnd: key }), { idPrefix: 'drawing-' });
    expect(parseSvg(xml).nodes[0]).toMatchObject({ stroke: { markerEnd: key } });
  } finally {
    unregister();
  }
});

describe('an even-odd marker drawing', () => {
  it('is written with its fill rule, so its hole stays a hole, and read back with it', () => {
    const arrow = getMarker('arrow')!;
    const ring = { ...pathFromD('M-4 -4H4V4H-4Z M-2 -2H2V2H-2Z'), fillRule: 'evenodd' as const };
    const unregister = registerMarker({ ...arrow, id: 'ring-head', path: () => ring });
    try {
      const out = serializeSvg(line({ markerEnd: 'ring-head' }));
      expect(out).toMatch(/<marker id="ring-head"[^>]*><path d="[^"]*" fill="context-stroke" fill-rule="evenodd"/);
    } finally {
      unregister();
    }
  });
});

describe('a marker whose drawing reads its stroke', () => {
  const ids = (svg: string) => [...svg.matchAll(/<marker id="([^"]+)"/g)].map((m) => m[1]);
  const dOf = (svg: string, id: string) => new RegExp(`<marker id="${id}"[^>]*><path d="([^"]*)"`).exec(svg)![1];
  const twoLines = (a: Record<string, unknown>, b: Record<string, unknown>): SvgNode[] => [...line(a), ...line(b)];

  it('is drawn for the stroke it belongs to, its width resolved, in stroke widths', () => {
    // Four units long where it is told a width, as the canvas tells it, and one where it is not.
    const unregister = registerMarker({
      id: 'app-width-reader', path: ({ size, stroke }) => pathFromD(typeof stroke.width === 'number' ? `M0 0L${-4 * size} 0` : `M0 0L${-size} 0`),
    });
    try {
      const svg = serializeSvg(line({ markerEnd: 'app-width-reader' }));
      expect(dOf(svg, 'app-width-reader')).toBe('M0 0L-4 0');
    } finally {
      unregister();
    }
  });

  it('is a def per drawing where two strokes draw it differently, each read back as the marker', () => {
    const unregister = registerMarker({
      id: 'app-cap-reader', reads: ['cap'], path: ({ size, stroke }) => pathFromD(`M0 0L${(stroke.cap === 'round' ? -3 : -1) * size} 0`),
    });
    try {
      const svg = serializeSvg(twoLines({ markerEnd: 'app-cap-reader', cap: 'round' }, { markerEnd: 'app-cap-reader', cap: 'butt' }));
      const [first, second] = ids(svg);
      expect(ids(svg)).toHaveLength(2);
      expect(first).toBe('app-cap-reader');
      expect(dOf(svg, first!)).toBe('M0 0L-3 0');
      expect(dOf(svg, second!)).toBe('M0 0L-1 0');
      expect(svg).toMatch(new RegExp(`<marker id="${second}"[^>]* wzl:key="app-cap-reader"`));
      const { nodes, warnings } = parseSvg(svg);
      expect(warnings).toEqual([]);
      expect(nodes.map((n) => (n as { stroke?: { markerEnd?: unknown } }).stroke?.markerEnd)).toEqual(['app-cap-reader', 'app-cap-reader']);
      // Two strokes that draw it alike share its def.
      expect(ids(serializeSvg(twoLines({ markerEnd: 'app-cap-reader', cap: 'butt', dash: [2, 1] }, { markerEnd: 'app-cap-reader', cap: 'butt' })))).toHaveLength(1);
    } finally {
      unregister();
    }
  });

  it('is a def per fill rule where two strokes draw the same outline under different ones', () => {
    const unregister = registerMarker({
      id: 'app-rule-reader', reads: ['cap'],
      path: ({ size, stroke }) => ({
        ...pathFromD(`M0 0H${-4 * size}V${4 * size}H0ZM${-size} ${size}H${-3 * size}V${3 * size}H${-size}Z`),
        fillRule: stroke.cap === 'round' ? 'evenodd' : 'nonzero',
      }),
    });
    const svg = serializeSvg(twoLines({ markerEnd: 'app-rule-reader', cap: 'round' }, { markerEnd: 'app-rule-reader', cap: 'butt' }));
    unregister();
    const rules = [...svg.matchAll(/<marker .*?<\/marker>/g)].map(([def]) => def.includes('fill-rule="evenodd"'));
    expect(rules).toEqual([true, false]);
    const heads = parseSvg(svg).nodes.map((n) => (n as { stroke: { markerEnd: Exclude<MarkerRef, string> } }).stroke.markerEnd);
    expect(heads.map((head) => head.drawing!.fillRule)).toEqual(['evenodd', undefined]);
  });

  it('reopens with each stroke\'s own drawing where nothing is registered under the key', () => {
    const unregister = registerMarker({
      id: 'app--head', reads: ['cap'], path: ({ size, stroke }) => pathFromD(`M0 0L${(stroke.cap === 'round' ? -3 : -1) * size} 0`),
    });
    let svg: string;
    try {
      svg = serializeSvg(twoLines({ markerEnd: 'app--head', cap: 'round' }, { markerEnd: 'app--head', cap: 'butt' }));
    } finally {
      unregister();
    }
    const { nodes, markers } = parseSvg(svg);
    expect(nodes.map((n) => (n as SvgPathNode).stroke?.markerEnd)).toMatchObject([
      { key: 'app--head', drawing: { d: 'M0 0L-3 0' } }, { key: expect.stringMatching(/^app--head-./), drawing: { d: 'M0 0L-1 0' } },
    ]);
    expect(markers!.map((m) => m.id)).toEqual(['app--head', expect.stringMatching(/^app--head-./)]);
  });

  it('keeps one def where the entry says it reads no stroke field', () => {
    const unregister = registerMarker({ id: 'app-plain', reads: [], path: ({ size }) => pathFromD(`M0 0L${-2 * size} 0`) });
    try {
      expect(ids(serializeSvg(twoLines({ markerEnd: 'app-plain', cap: 'round' }, { markerEnd: 'app-plain', width: 5 })))).toEqual(['app-plain']);
    } finally {
      unregister();
    }
  });
});

describe('a registered marker that draws a path per stroke cap, through a file', () => {
  const stubby = () => registerMarker({
    id: 'app-capped', reads: ['cap'], path: ({ size, stroke }) => pathFromD(stroke.cap === 'round' ? `M0 0L${-size} ${size}Z` : `M0 0H${-3 * size}V${size}Z`),
  });
  const lines = [...line({ markerEnd: 'app-capped', cap: 'round' }), ...line({ markerEnd: 'app-capped', cap: 'butt' }), ...line({ markerEnd: 'app-capped', cap: 'round' })];
  const refs = (nodes: SvgNode[]) => nodes.map((n) => (n as { stroke: { markerEnd: MarkerRef } }).stroke.markerEnd);

  it('keeps each drawing where nothing is registered under its key', () => {
    const unregister = stubby();
    const svg = serializeSvg(lines, { idPrefix: 'art-' });
    expect(refs(parseSvg(svg).nodes)).toEqual(['app-capped', 'app-capped', 'app-capped']);
    unregister();
    const back = parseSvg(svg);
    const [round, butt, again] = refs(back.nodes) as Exclude<MarkerRef, string>[];
    expect(round!.key).toBe('app-capped');
    expect(butt!.key).not.toBe(round!.key);
    expect(butt!.drawing!.d).not.toBe(round!.drawing!.d);
    expect(again).toEqual(round);
    expect(back.markers?.map((m) => m.id)).toEqual([round!.key, butt!.key]);
    const drawn = (list: MarkerRef[]) => list.map((ref) => (ref as Exclude<MarkerRef, string>).drawing);
    expect(drawn(refs(parseSvg(serializeSvg(back.nodes)).nodes))).toEqual(drawn([round!, butt!, again!]));
  });
});

describe('a marker that leaves its open contours unfilled', () => {
  const RED = { kind: 'solid' as const, color: '#ff0000' };
  const shapesOf = (d: string, extra: Partial<MarkerEntry> = {}): string[] => {
    const path = { ...(pathFromD(d) as PolygonPath), openFill: 'none' as const };
    const unregister = registerMarker({ id: 'app-open', reads: [], path: ({ size }) => transformPath(path, [size, 0, 0, size, 0, 0]), fill: RED, outline: { width: 1, paint: { kind: 'solid', color: '#000000' } }, ...extra });
    try {
      return /<marker id="app-open"[^>]*>(.*?)<\/marker>/.exec(serializeSvg(line({ markerEnd: 'app-open' })))![1].match(/<path [^>]*>/g)!;
    } finally {
      unregister();
    }
  };

  it('writes an open V as its outline alone', () => {
    expect(shapesOf('M-4 -2L0 0L-4 2')).toEqual([expect.stringMatching(/fill="none".*stroke="#000000"/)]);
  });

  it('fills the closed contours and outlines all of them', () => {
    const [closed, open, ...rest] = shapesOf('M-4 -2L0 0L-4 2ZM-6 -2L-6 2');
    expect(rest).toEqual([]);
    expect(closed).toMatch(/d="M-4 -2L0 0L-4 2Z" fill="#ff0000" stroke="#000000"/);
    expect(open).toMatch(/d="M-6 -2L-6 2" fill="none" stroke="#000000"/);
  });

  it('writes a see-through outline once, over the fill', () => {
    const [fill, ring] = shapesOf('M-4 -2L0 0L-4 2ZM-6 -2L-6 2', { outline: { width: 1, paint: { kind: 'solid', color: '#000000', opacity: 0.5 } } });
    expect(fill).toMatch(/d="M-4 -2L0 0L-4 2Z" fill="#ff0000"\/>/);
    expect(ring).toMatch(/d="M-4 -2L0 0L-4 2ZM-6 -2L-6 2" fill="none" stroke="#000000" stroke-opacity="0.5"/);
  });
});

describe('a marker painted with a gradient of its own', () => {
  const STOPS = [{ offset: 0, color: '#ff0000' }, { offset: 1, color: '#0000ff' }];
  const BOUNDS = { kind: 'linear-gradient' as const, units: 'bounds' as const, from: { x: 0, y: 0 }, to: { x: 1, y: 0 }, stops: STOPS };
  const WORLD = { ...BOUNDS, units: 'world' as const, from: { x: -8, y: 0 }, to: { x: 0, y: 0 } };
  const D = 'M0 0L-4 2L-4 -2Z';
  const endOf = (svg: string) => (parseSvg(svg).nodes[0] as SvgPathNode).stroke!.markerEnd as { size?: number; drawing: MarkerDrawing };

  it.each([
    ['a fill', { fill: BOUNDS }, undefined], ['an outline', { fill: 'none' as const, outline: { width: 1, paint: BOUNDS } }, undefined],
    ['a fill in coordinates', { fill: WORLD }, undefined], ['a fill in coordinates, sized', { fill: WORLD }, 3],
  ])('comes back as it went out: %s', (_, paints, size) => {
    const warnings: string[] = [];
    const drawing: MarkerDrawing = { d: D, ...paints };
    const svg = serializeSvg(line({ markerEnd: { key: 'app-ramp', drawing, ...(size ? { size } : {}) } }), { onWarn: (m) => warnings.push(m) });
    expect(warnings).toEqual([]);
    expect(svg).not.toContain('context-stroke');
    const back = endOf(svg);
    expect(back.size).toBe(size);
    expect(back.drawing).toMatchObject(paints);
  });

  it('writes a gradient in coordinates at the size the head is drawn, a def per stroke width', () => {
    const markerEnd = { key: 'app-ramp', drawing: { d: D, fill: WORLD } };
    const svg = serializeSvg([...line({ markerEnd }), ...line({ markerEnd, width: 4 })]);
    // One unit is the line's width, so 8 long is 4 units at a width of 2, and 2 at 4.
    expect([...svg.matchAll(/<linearGradient [^>]*x1="([^"]+)"/g)].map((m) => m[1])).toEqual(['-4', '-2']);
    expect(svg.match(/<marker /g)).toHaveLength(2);
  });

  it('is read in the marker\'s units and turned with a start head', () => {
    const { nodes } = parseSvg('<svg xmlns="http://www.w3.org/2000/svg"><defs>'
      + '<linearGradient id="g" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="10" y2="0"><stop offset="0" stop-color="#f00"/><stop offset="1" stop-color="#00f"/></linearGradient>'
      + '<marker id="m" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10Z" fill="url(#g)"/></marker>'
      + '</defs><path d="M0 0H50" stroke="#000" stroke-width="2" marker-start="url(#m)" marker-end="url(#m)"/></svg>');
    const { markerStart, markerEnd } = (nodes[0] as SvgPathNode).stroke as unknown as Record<string, { drawing: MarkerDrawing }>;
    expect(markerEnd!.drawing.fill).toMatchObject({ units: 'world', from: { x: -10, y: -5 }, to: { x: 0, y: -5 } });
    expect(markerStart!.drawing.fill).toMatchObject({ units: 'world', from: { x: 10, y: 5 }, to: { x: 0, y: 5 } });
  });

  it('names the kinds its paints need loaded', () => {
    const paint = { kind: 'app-lazy' } as unknown as Paint;
    expect(svgNeeds(line({ markerEnd: { key: 'app-ramp', drawing: { d: D, fill: paint } } })).paintKinds).toContain('app-lazy');
  });
});
