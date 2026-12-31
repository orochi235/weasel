import { describe, expect, it } from 'vitest';
import { registerMarker } from '@weasel-js/stroke';
import type { Paint } from '@weasel-js/paint';
import { PathBuilder, pathFromD, type PolygonPath } from '@weasel-js/geom';
import { parseSvg, serializeSvg } from '../index';
import { strokeOutlineXml } from './strokeOutlineSvg';
import type { SvgPathNode, SvgStroke, SvgTextNode } from '../types';

const LINE = new PathBuilder().moveTo(0, 0).lineTo(50, 0).lineTo(100, 0).build();
const node = (stroke: SvgStroke): SvgPathNode => ({ kind: 'path', path: LINE, fill: { kind: 'none' }, stroke });
const back = (stroke: SvgStroke): SvgStroke | undefined => (parseSvg(serializeSvg([node(stroke)])).nodes[0] as SvgPathNode).stroke;
const black = { kind: 'solid', color: '#000' } as const;

describe('an outlined stroke through a round trip', () => {
  it('keeps a missing per-vertex width in its place', () => {
    const sparse = [2, 0, 8];
    delete sparse[1];
    expect(serializeSvg([node({ paint: black, width: 4, vertexWidths: sparse })])).toContain('wzl:vertex-widths="2 - 8"');
    expect(back({ paint: black, width: 4, vertexWidths: sparse })?.vertexWidths).toEqual([2, NaN, 8]);
  });

  it('keeps a join threshold of Infinity, on a path and on text', () => {
    const widths = { vertexWidths: [2, 6, 2], varyingWidthJoinThreshold: Infinity };
    expect(back({ paint: black, width: 4, ...widths })?.varyingWidthJoinThreshold).toBe(Infinity);
    const text = serializeSvg([{ kind: 'text', x: 0, y: 0, width: 40, height: 20, text: 'a', stroke: { paint: black, width: 4, ...widths } }]);
    expect((parseSvg(text).nodes[0] as SvgTextNode).stroke?.varyingWidthJoinThreshold).toBe(Infinity);
  });

  it('keeps its trim', () => {
    expect(back({ paint: black, width: 4, vertexWidths: [2, 6, 2], trim: { start: 0.25, end: 0.75 } })?.trim)
      .toEqual({ start: 0.25, end: 0.75 });
    expect(back({ paint: black, width: 4, nib: { angle: 0, ratio: 0.5 }, trim: { start: { length: 10 }, end: { anchor: 2 }, pace: 'anchor' } })?.trim)
      .toEqual({ start: { length: 10 }, end: { anchor: 2 }, pace: 'anchor' });
  });

  it('keeps a stroke that paints only its private marker', () => {
    expect(back({ paint: { kind: 'none' }, width: 2, align: 'outer', markerEnd: 'arrow' })).toMatchObject({ align: 'outer', markerEnd: 'arrow' });
  });

  it('keeps a non-finite dash, which no SVG dash list holds', () => {
    const stroke: SvgStroke = { paint: black, width: 2, dash: [Infinity, 4], markerEnd: 'arrow' };
    expect(serializeSvg([node(stroke)])).not.toMatch(/ stroke-dasharray=/);
    expect(back(stroke)?.dash).toEqual([Infinity, 4]);
  });

  it('paints a head registered with its own fill in that fill, apart from the shaft', () => {
    const tick = pathFromD('M0 0 L-2 1 L-2 -1 Z') as PolygonPath;
    const dispose = registerMarker({
      id: 'app-red-head', fill: { kind: 'solid', color: '#ff0000' },
      path: ({ size }) => ({ ...tick, coords: tick.coords.map((v) => v * size) }),
    });
    try {
      const svg = serializeSvg([node({ paint: { kind: 'solid', color: '#0000ff' }, width: 2, vertexWidths: [2, 4, 2], markerEnd: 'app-red-head' })]);
      const outlines = (svg.match(/<path [^>]*>/g) ?? []).filter((t) => t.includes('role="stroke-outline"'));
      expect(outlines.map((t) => /fill="([^"]*)"/.exec(t)?.[1])).toEqual(['#0000ff', '#ff0000']);
      const { nodes } = parseSvg(svg);
      expect(nodes).toHaveLength(1);
      expect((nodes[0] as SvgPathNode).stroke?.markerEnd).toBe('app-red-head');
    } finally {
      dispose();
    }
  });

  it('hands a marker\'s callback the stroke\'s paint at the stroke\'s own opacity', () => {
    const tick = pathFromD('M0 0 L-2 1 L-2 -1 Z') as PolygonPath;
    const seen: (Paint | undefined)[] = [];
    const dispose = registerMarker({
      id: 'app-paint-probe', fill: 'line',
      path: ({ size, stroke }) => {
        seen.push(stroke.paint);
        return { ...tick, coords: tick.coords.map((v) => v * size) };
      },
    });
    try {
      strokeOutlineXml(LINE, { paint: { kind: 'solid', color: '#ff0000', opacity: 1 }, opacity: 0.4, width: 2, vertexWidths: [2, 4, 2], markerEnd: 'app-paint-probe' }, [], null, () => []);
    } finally {
      dispose();
    }
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.every((p) => p !== undefined && p.kind === 'solid' && p.color === '#ff0000' && p.opacity === 0.4)).toBe(true);
  });
});
