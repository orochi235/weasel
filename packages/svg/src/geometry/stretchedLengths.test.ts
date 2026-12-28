import { describe, expect, it } from 'vitest';
import { boundsOfPath, pathFromD, transformPath, type Path, type PolygonPath } from '@weasel-js/core';
import { pathInPoseBox, poseFrameOf, resolveCorners, withCorner } from '@weasel-js/geom';
import { svgLeafFromKit } from '../export/kitLeaf';
import { parseSvg } from '../read/parse';
import { serializeSvg } from '../write/serialize';
import type { SvgGroupNode, SvgNode, SvgPathNode, SvgStroke } from '../types';
import { svgNodesToKitDrafts } from '../unpack/unpack';
import { withTransformsBaked } from './bakeTransforms';
import { framedContentOf } from './framedPath';

// A `{ px }` width does not stretch with its path. Each length here is in world units beside one, and does.
const PINNED: SvgStroke = { paint: { kind: 'solid', color: '#000000' }, width: { px: 2 } };
const LINE = pathFromD('M0 0H30');
const stretched = (n: Pick<SvgPathNode, 'path' | 'stroke'>): SvgPathNode => {
  const group: SvgGroupNode = { kind: 'group', transform: [4, 0, 0, 1, 0, 0], children: [{ kind: 'path', fill: { kind: 'none' }, ...n }] };
  return (withTransformsBaked([group])[0] as SvgGroupNode).children[0] as SvgPathNode;
};
const leafOf = (n: SvgNode): SvgPathNode => (n.kind === 'group' ? leafOf(n.children[0]!) : n as SvgPathNode);

describe('a path under scale(4 1) whose stroke is pinned to the screen', () => {
  it.each<[string, Partial<SvgStroke>]>([
    ['a trim length', { trim: { start: { length: 10 } } }],
    ['a sized head', { markerEnd: { key: 'arrow', size: 6 } }],
    ['per-vertex widths', { vertexWidths: [2, 8] }],
  ])('keeps the scale as its frame for %s', (_what, given) => {
    const stroke = { ...PINNED, ...given };
    const node = stretched({ path: LINE, stroke });
    expect(node.frame).toEqual([4, 0, 0, 1, 0, 0]);
    expect(framedContentOf(node)!.stroke).toEqual(stroke);
  });

  it.each<[string, Partial<SvgStroke>]>([
    ['nothing else', {}],
    ['a trim by fraction and a head sized on screen', { trim: { start: 0.5 }, markerEnd: { key: 'arrow', size: { px: 4 } } }],
    ['a dash, which its width pins', { dash: [4, 2] }],
  ])('needs no frame for %s', (_what, given) => {
    expect(stretched({ path: LINE, stroke: { ...PINNED, ...given } }).frame).toBeUndefined();
  });

  it('reads a marker sized in user space as one that stretches with the path', () => {
    const svg = (units: string) => `<svg xmlns="http://www.w3.org/2000/svg"><defs><marker id="sq" markerUnits="${units}" markerWidth="6" markerHeight="6" refX="3" refY="3">`
      + '<path d="M0 0H6V6H0Z"/></marker></defs><g transform="scale(4 1)"><path d="M0 0H30" stroke="#000" stroke-width="2" vector-effect="non-scaling-stroke" marker-end="url(#sq)"/></g></svg>';
    const node = leafOf(parseSvg(svg('userSpaceOnUse')).nodes[0]!);
    expect(node.frame).toEqual([4, 0, 0, 1, 0, 0]);
    expect(framedContentOf(node)!.stroke).toMatchObject({ width: { px: 2 }, markerEnd: { size: 1 } });
    const { drawing } = framedContentOf(node)!.stroke!.markerEnd as { drawing: { d: string } };
    expect(boundsOfPath(pathFromD(drawing.d))).toMatchObject({ width: 6, height: 6 });
    // Written and read again, it is the same head.
    const again = leafOf(parseSvg(serializeSvg([node])).nodes[0]!);
    expect(again.frame).toEqual(node.frame);
    expect(framedContentOf(again)!.stroke).toMatchObject({ markerEnd: { size: 1 } });
    expect(leafOf(parseSvg(svg('strokeWidth')).nodes[0]!).frame).toBeUndefined();
  });
});

describe('a rounded corner under scale(4 1)', () => {
  const ROUNDED = withCorner(pathFromD('M0 0H60V40H0Z') as PolygonPath, 0, { shape: 'round', radius: 20 });
  const box = (p: Path) => boundsOfPath(resolveCorners(p));
  const drawn = [...(transformPath(resolveCorners(ROUNDED), [4, 0, 0, 1, 0, 0]) as PolygonPath).coords];

  it('is drafted as a corner still editable, drawn stretched', () => {
    const group: SvgGroupNode = { kind: 'group', transform: [4, 0, 0, 1, 0, 0], children: [{ kind: 'path', path: ROUNDED, fill: { kind: 'solid', color: '#ff0000' } }] };
    const draft = svgNodesToKitDrafts([group], String).find((d) => d.kind === 'mark')!;
    const { path } = draft.data as { path: PolygonPath };
    expect(path.corners).toBeDefined();
    const world = transformPath(resolveCorners(pathInPoseBox(path, draft.pose)), poseFrameOf(draft.pose)!) as PolygonPath;
    expect(world.coords).toHaveLength(drawn.length);
    world.coords.forEach((v, i) => expect(v).toBeCloseTo(drawn[i]!, 3));
  });

  it('is written from a kit leaf in the pose\'s frame', () => {
    const pose = { x: 0, y: 0, width: 60, height: 40, transform: [4, 0, 0, 1] as [number, number, number, number] };
    const node = svgLeafFromKit({ path: ROUNDED, fill: { paint: { color: '#ff0000' } } }, pose) as SvgPathNode;
    expect(box(framedContentOf(node)!.path)).toMatchObject({ width: 60, height: 40 });
    expect(node.frame!.slice(0, 4)).toEqual([4, 0, 0, 1]);
  });

  it('is cut into the outline of a clip, which holds no frame', () => {
    const [group] = withTransformsBaked([{ kind: 'group', transform: [4, 0, 0, 1, 0, 0], clip: ROUNDED, children: [] }]) as SvgGroupNode[];
    expect([...(group!.clip as PolygonPath).coords]).toEqual(drawn);
  });
});
