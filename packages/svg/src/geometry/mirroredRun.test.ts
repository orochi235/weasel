import { describe, expect, it } from 'vitest';
import { asPolygonPath, worldCoords } from '@weasel-js/geom';
import { svgLeafFromKit } from '../export/kitLeaf';
import { parseSvg } from '../read/parse';
import type { SvgGroupNode, SvgNode, SvgPathNode, SvgStroke } from '../types';
import { withTransformsBaked } from './bakeTransforms';

// SVG draws a rect from its upper left along its top edge, and a mirror carries that start and direction with it.
const INK = { kind: 'solid', color: '#000000' } as const;
const SOLID: SvgStroke = { paint: INK, width: 2 };
const RUN_SHOWS: [string, SvgStroke][] = [
  ['a dash', { ...SOLID, dash: [15, 10] }],
  ['a trim', { ...SOLID, trim: { end: 0.5 } }],
  ['per-vertex widths', { ...SOLID, vertexWidths: [1, 2, 3, 4] }],
  ['a marker', { ...SOLID, markerMid: 'arrow' }],
];
const leafOf = (n: SvgNode): SvgPathNode => (n.kind === 'group' ? leafOf(n.children[0]!) : n as SvgPathNode);
/** The first edge `n` draws, as `[x0, y0, x1, y1]`. */
const firstEdge = (n: SvgPathNode) => [...worldCoords(asPolygonPath(n.path))].slice(0, 4);
const baked = (stroke: SvgStroke): SvgPathNode => {
  const group: SvgGroupNode = {
    kind: 'group', transform: [-1, 0, 0, 1, 40, 0],
    children: [{ kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 40, height: 20 }, fill: { kind: 'none' }, stroke }],
  };
  return leafOf(withTransformsBaked([group])[0]!);
};

describe('a rect under a mirror', () => {
  it.each(RUN_SHOWS)('runs the mirrored way round where its stroke has %s, baked', (_what, stroke) => {
    expect(firstEdge(baked(stroke))).toEqual([40, 0, 0, 0]);
  });

  it('stays a rect where its stroke does not show which way it runs', () => {
    expect(baked(SOLID).path).toEqual({ kind: 'rect', x: 0, y: 0, width: 40, height: 20 });
  });

  it.each([
    ['its group\'s transform', '<g transform="matrix(-1 0 0 1 40 0)"><rect width="40" height="20" stroke="#000" stroke-dasharray="15 10"/></g>'],
    ['its own', '<rect transform="matrix(-1 0 0 1 40 0)" width="40" height="20" stroke="#000" stroke-dasharray="15 10"/>'],
  ])('runs the mirrored way round, read under %s', (_on, body) => {
    expect(firstEdge(leafOf(parseSvg(`<svg xmlns="http://www.w3.org/2000/svg">${body}</svg>`).nodes[0]!))).toEqual([40, 0, 0, 0]);
  });

  it('runs the mirrored way round, written from a kit leaf', () => {
    const pose = { x: 0, y: 0, width: 40, height: 20, transform: [-1, 0, 0, 1] as [number, number, number, number] };
    const node = svgLeafFromKit({ shape: 'rect', fill: null, stroke: { paint: { color: '#000000' }, width: 2, dash: [15, 10] } }, pose) as SvgPathNode;
    expect(firstEdge(node)).toEqual([40, 0, 0, 0]);
  });
});
