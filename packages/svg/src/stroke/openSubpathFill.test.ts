import { afterEach, describe, expect, it } from 'vitest';
import { pathFromD, type PolygonPath } from '@weasel-js/core';
import { setDefaultOpenFill } from '@weasel-js/geom';
import { pathAsSvgDraws } from './openSubpathFill';
import { parseSvg } from '../read/parse';
import { serializeSvg } from '../write/serialize';
import type { SvgGroupNode, SvgNode, SvgPathNode } from '../types';

const parse = (body: string) => parseSvg(`<svg xmlns="http://www.w3.org/2000/svg">${body}</svg>`);
const pathOf = (body: string) => (parse(body).nodes[0] as SvgPathNode).path as PolygonPath;
const RED = { kind: 'solid', color: '#ff0000' } as const;
const STROKE = { paint: { kind: 'solid', color: '#000000' }, width: 2 } as const;
const node = (d: string, extra: Partial<SvgPathNode> = {}, openFill?: 'none' | 'close'): SvgPathNode => ({
  kind: 'path',
  path: { ...(pathFromD(d) as PolygonPath), ...(openFill ? { openFill } : {}) },
  fill: RED,
  ...extra,
});
const OPEN = 'M0 0L10 0L10 10';
const MIXED = 'M0 0L10 0L10 10Z M20 0L30 0L30 10';

afterEach(() => setDefaultOpenFill('close'));

describe('svg import: an open subpath fills, as SVG fills it', () => {
  it('stamps a polyline and an open path as closed by a fill', () => {
    expect(pathOf('<polyline points="0,0 10,0 10,10" fill="red"/>').openFill).toBe('close');
    expect(pathOf(`<path d="${OPEN}" fill="red"/>`).openFill).toBe('close');
    expect(pathOf(`<path d="${MIXED}" fill="red"/>`).openFill).toBe('close');
  });

  it('stamps a line as the open path it is written back as', () => {
    expect(pathOf('<line x1="0" y1="0" x2="10" y2="0" stroke="red"/>').openFill).toBe('close');
  });

  it('leaves a path with no open subpath naming no rule', () => {
    expect(pathOf('<path d="M0 0L10 0L10 15Z" fill="red"/>').openFill).toBeUndefined();
    expect(pathOf('<polygon points="0,0 10,0 10,15" fill="red"/>').openFill).toBeUndefined();
  });

  it('keeps an imported polyline filled through an export under a none default', () => {
    setDefaultOpenFill('none');
    const { nodes } = parse('<polyline points="0,0 10,0 10,10" fill="#ff0000"/>');
    expect(serializeSvg(nodes)).toContain('fill="#ff0000"');
  });
});

describe('svg export: an open subpath no fill closes is written unfilled', () => {
  const write = (n: SvgNode) => serializeSvg([n]);

  it('writes a path of open subpaths with no fill', () => {
    const out = write(node(OPEN, { stroke: STROKE }, 'none'));
    expect(out).toContain('fill="none"');
    expect(out).not.toContain('#ff0000');
    expect(out).toContain('stroke="#000000"');
  });

  it('reads the engine default for a path that names no rule', () => {
    expect(write(node(OPEN))).toContain('fill="#ff0000"');
    setDefaultOpenFill('none');
    expect(write(node(OPEN))).not.toContain('#ff0000');
    expect(write(node(OPEN, {}, 'close'))).toContain('fill="#ff0000"');
  });

  it('leaves a path with no open subpath alone', () => {
    const closed = node('M0 0L10 0L10 15Z', {}, 'none');
    expect(write(closed)).toContain('fill="#ff0000"');
    expect(write(closed)).not.toContain('<g');
  });

  it('splits a path mixing closed and open subpaths into a filled and an unfilled one', () => {
    const out = write(node(MIXED, { stroke: STROKE, opacity: 0.5 }, 'none'));
    const paths = out.match(/<path [^>]*>/g)!;
    expect(paths).toHaveLength(2);
    expect(paths[0]).toContain('d="M0 0L10 0L10 10Z"');
    expect(paths[0]).toContain('fill="#ff0000"');
    expect(paths[1]).toContain('d="M20 0L30 0L30 10"');
    expect(paths[1]).toContain('fill="none"');
    expect(paths.every((p) => p.includes('stroke="#000000"') && !p.includes('opacity="0.5"'))).toBe(true);
    expect(out).toMatch(/<g opacity="0.5">/);
  });

  it('writes a filled path with no stroke as its closed subpaths alone', () => {
    const out = write(node(MIXED, { opacity: 0.5 }, 'none'));
    expect(out).not.toContain('<g');
    expect(out.match(/<path [^>]*>/g)).toEqual([expect.stringContaining('d="M0 0L10 0L10 10Z"')]);
    expect(parseSvg(out).nodes).toMatchObject([{ kind: 'path', opacity: 0.5 }]);
  });

  it('turns a filled path with no stroke about the center of the whole', () => {
    const back = parseSvg(write(node(MIXED, { rotation: Math.PI / 2 }, 'none'))).nodes[0] as { children: SvgPathNode[] };
    expect(back.children).toHaveLength(1);
    expect(Array.from((back.children[0].path as PolygonPath).coords.slice(0, 2)).map(Math.round)).toEqual([20, -10]);
  });

  it('turns a split path about the center of the whole, not of each half', () => {
    const out = write(node(MIXED, { rotation: Math.PI / 2, stroke: STROKE }, 'none'));
    const back = parseSvg(out).nodes[0] as { children: SvgPathNode[] };
    // The whole spans x 0..30, y 0..10: a quarter turn about (15, 5) takes
    // (0, 0) to (20, -10) and (20, 0) to (20, 10).
    expect(Array.from((back.children[0].path as PolygonPath).coords.slice(0, 2)).map(Math.round)).toEqual([20, -10]);
    expect(Array.from((back.children[1].path as PolygonPath).coords.slice(0, 2)).map(Math.round)).toEqual([20, 10]);
  });
});

describe('svg export: a split path draws the markers the renderer draws', () => {
  // Heads with no inset, so each shaft is written whole.
  const MARKED = { ...STROKE, markerStart: 'dot', markerMid: 'square', markerEnd: 'bar' } as const;
  const paths = (n: SvgNode) => serializeSvg([n]).replace(/<defs>[\s\S]*<\/defs>/, '').match(/<path [^>]*>/g)!;
  const dOf = (p: string) => /d="([^"]*)"/.exec(p)![1];

  it('writes no start or end marker on the closed half', () => {
    const [closed, open] = paths(node(MIXED, { stroke: MARKED }, 'none'));
    expect(closed).not.toMatch(/marker-(start|end)=/);
    expect(closed).toContain('marker-mid=');
    expect(open).toMatch(/marker-start=.*marker-mid=.*marker-end=/);
  });

  it('writes each open subpath of a marked stroke as its own path', () => {
    const out = paths(node(`${MIXED} M40 0L50 0`, { stroke: MARKED }, 'none'));
    expect(out.map(dOf)).toEqual(['M0 0L10 0L10 10Z', 'M20 0L30 0L30 10', 'M40 0L50 0']);
    expect(out.slice(1).every((p) => p.includes('marker-start=') && p.includes('marker-end='))).toBe(true);

    const allOpen = paths(node('M0 0L10 0 M20 0L30 0', { stroke: MARKED }, 'none'));
    expect(allOpen.map(dOf)).toEqual(['M0 0L10 0', 'M20 0L30 0']);
    expect(allOpen.every((p) => p.includes('fill="none"') && p.includes('marker-end='))).toBe(true);
  });

  it('keeps the open subpaths of an unmarked stroke in one path', () => {
    expect(paths(node(`${MIXED} M40 0L50 0`, { stroke: STROKE }, 'none'))).toHaveLength(2);
    expect(paths(node('M0 0L10 0 M20 0L30 0', { stroke: STROKE }, 'none'))).toHaveLength(1);
  });

  it('writes each subpath of a mid-marked stroke as its own path, since SVG marks a join', () => {
    expect(paths(node(`${MIXED} M40 0L50 0`, { stroke: { ...STROKE, markerMid: 'square' } }, 'none'))).toHaveLength(3);
  });
});

describe('svg export: a path written as parts', () => {
  const BAR = { ...STROKE, markerEnd: 'bar' } as const;
  const childrenOf = (n: SvgNode) => (n as SvgGroupNode).children as SvgPathNode[];

  it('keeps a stroke written as its outline whole, its vertex widths the whole path\'s', () => {
    const stroke = { ...BAR, vertexWidths: [1, 2, 10, 20] };
    const out = pathAsSvgDraws(node('M0 0L10 0 M20 0L30 0', { fill: { kind: 'none' }, stroke }, 'none')) as SvgPathNode;
    expect(out.kind).toBe('path');
    expect(out.stroke).toBe(stroke);
  });

  it('draws the dot a trim reaches on a zero-length open subpath beside a filled closed one', () => {
    const stroke = { ...STROKE, cap: 'round' as const, vertexWidths: [2, 4, 6, 8], trim: {} };
    const xml = serializeSvg([node('M0 0L20 0L20 20Z M40 40L40 40', { stroke }, 'none')]);
    const outline = /<path d="([^"]*)"[^>]*wzl:role="stroke-outline"/.exec(xml)?.[1];
    expect(outline, xml).toMatch(/L44 40L/);
  });

  it('places a box-relative fill on the whole path, not the part it fills', () => {
    const paint = {
      kind: 'linear-gradient' as const, units: 'bounds' as const, from: { x: 0, y: 0.5 }, to: { x: 1, y: 0.5 },
      stops: [{ offset: 0, color: '#000000' }, { offset: 1, color: '#ffffff' }],
    };
    const out = pathAsSvgDraws(node('M0 0L20 0L20 20Z M80 0L100 0', { fill: { kind: 'gradient', paint } }, 'none')) as SvgPathNode;
    expect(out.fill).toMatchObject({ kind: 'gradient', paint: { units: 'local', from: { x: 0 }, to: { x: 100 } } });
  });

  it('keeps the strokes in the path\'s order, the fill under them all', () => {
    const d = 'M0 5L30 5 M10 0L20 0L20 10Z';
    for (const stroke of [BAR, STROKE]) {
      const parts = childrenOf(pathAsSvgDraws(node(d, { stroke }, 'none')));
      expect(parts[0]).toMatchObject({ fill: RED });
      expect(parts[0]!.stroke).toBeUndefined();
      expect(parts.slice(1).every((p) => p.fill.kind === 'none' && p.stroke)).toBe(true);
      const firstStroked = parts[1]!.path as PolygonPath;
      expect(Array.from(firstStroked.coords.slice(0, 4))).toEqual([0, 5, 30, 5]);
    }
  });

  it('writes a trimmed path\'s id on the group it becomes', () => {
    const out = serializeSvg([node('M0 0L10 0L10 10Z', { id: 'named', stroke: { ...STROKE, trim: { end: 0.5 } } })]);
    expect(out).toMatch(/<g id="named"/);
  });

  it('writes an inherited fill the path drops as none', () => {
    const out = pathAsSvgDraws(node(OPEN, { stroke: STROKE, inherits: { fill: true } }, 'none'));
    expect(out).toMatchObject({ fill: { kind: 'none' } });
    expect((out as SvgPathNode).inherits?.fill).toBeUndefined();
    expect(serializeSvg([node(OPEN, { stroke: STROKE, inherits: { fill: true } }, 'none')])).toContain('fill="none"');
  });
});

it('keeps open subpaths outside a clip that fills closed subpaths only', () => {
  const clip = node(MIXED, {}, 'none').path;
  const xml = serializeSvg([{ kind: 'group', clip, children: [node(OPEN)] }]);
  const d = /<clipPath[^>]*><path d="([^"]*)"/.exec(xml)?.[1];
  expect(d).toMatch(/^M0.*Z$/);
  expect(d).not.toContain('20');
});

it('keeps the first stroke piece unfilled under a group fill', () => {
  const child = node(`${OPEN} M20 0L30 0L30 10`, {
    inherits: { fill: true }, stroke: { ...STROKE, markerMid: 'square' },
  }, 'none');
  const xml = serializeSvg([{ kind: 'group', fill: RED, children: [child] }]);
  expect(xml.match(/<path d="M0 0L10 0L10 10"[^>]*>/)?.[0]).toContain('fill="none"');
});

it('keeps a reframed gradient on a closed fill piece', () => {
  const fill = (parse('<defs><linearGradient id="g"><stop stop-color="red"/><stop offset="1" stop-color="blue"/></linearGradient></defs><rect width="10" height="10" fill="url(#g)"/>').nodes[0] as SvgPathNode).fill;
  const child = node(MIXED, { fill, inherits: { fill: true }, stroke: { ...STROKE, markerEnd: 'arrow' } }, 'none');
  const xml = serializeSvg([{ kind: 'group', fill, children: [child] }]);
  expect(xml.match(/<path d="M0 0L10 0L10 10Z"[^>]*>/)?.[0]).toMatch(/fill="url\(#grad\d+\)"/);
  expect(xml).toContain('gradientUnits="userSpaceOnUse"');
});
