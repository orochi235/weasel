import { describe, expect, it } from 'vitest';
import { pathFromD, type PolygonPath } from '@weasel-js/core';
import { serializeSvg } from '../write/serialize';
import type { SvgPathNode, SvgStroke } from '../types';

const CROSSING = 'M0 0L100 100 M0 100L100 0';
const node = (d: string, stroke: SvgStroke, fill: SvgPathNode['fill'] = { kind: 'none' }): SvgPathNode => ({
  kind: 'path', path: pathFromD(d) as PolygonPath, fill, stroke,
});
const black = (opacity?: number): SvgStroke => ({
  paint: { kind: 'solid', color: '#000000', ...(opacity !== undefined ? { opacity } : {}) }, width: 4, markerEnd: 'arrow',
});
const outlines = (xml: string): number => xml.split('wzl:role="stroke-outline"').length - 1;
const stroked = (xml: string): number => [...xml.matchAll(/<path [^>]*stroke="#000000"/g)].length;

describe('a see-through stroke SVG would draw in parts', () => {
  it('is written as one outline over crossing subpaths with an end marker', () => {
    expect(outlines(serializeSvg([node(CROSSING, black(0.5))]))).toBe(1);
    expect(outlines(serializeSvg([node(CROSSING, { ...black(), opacity: 0.5 })]))).toBe(1);
    expect(outlines(serializeSvg([node(CROSSING, { ...black(), paint: { kind: 'solid', color: '#00000080' } })]))).toBe(1);
  });

  it('is written as one outline when a trim cuts it into runs', () => {
    expect(outlines(serializeSvg([node(CROSSING, { ...black(0.5), trim: { start: 0.25 } })]))).toBe(1);
  });

  it('stays native when opaque, and when it would go out in one element', () => {
    const opaque = serializeSvg([node(CROSSING, black())]);
    expect(outlines(opaque)).toBe(0);
    expect(stroked(opaque)).toBe(2);
    expect(outlines(serializeSvg([node('M0 0L100 100', black(0.5))]))).toBe(0);
  });

  it('stays one stroked element over a filled closed subpath and an open one', () => {
    const { markerEnd: _end, ...plain } = black(0.5);
    const xml = serializeSvg([{ ...node('M0 0L20 0L20 20Z M40 0L60 20', plain, { kind: 'solid', color: '#ff0000' }), path: { ...(pathFromD('M0 0L20 0L20 20Z M40 0L60 20') as PolygonPath), openFill: 'none' } }]);
    expect(outlines(xml)).toBe(0);
    expect(stroked(xml)).toBe(1);
  });
});

it('keeps a translucent pixel trim native across closed and open subpaths', () => {
  const xml = serializeSvg([node('M0 0L30 0L30 20Z M50 0L100 0', {
    paint: { kind: 'solid', color: '#000000' }, width: { px: 4 }, opacity: 0.5, trim: { end: 0.8 },
  })]);
  expect(outlines(xml)).toBe(0);
  expect(stroked(xml)).toBe(1);
  expect(xml).toContain('vector-effect="non-scaling-stroke"');
});
