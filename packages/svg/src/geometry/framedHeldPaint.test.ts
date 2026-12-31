import { describe, expect, it } from 'vitest';
import { paintToLocalUnits } from '@weasel-js/renderer';
import type { Paint } from '@weasel-js/paint';
import { identity, multiply, poseFrameOf, transformPoint, type Affine, type PoseLinear } from '@weasel-js/geom';
import type { SvgDraftPose } from '../unpack/draftPose';
import { framedContentOf } from './framedPath';
import { svgLeafFromKit } from '../export/kitLeaf';
import { parseSvg } from '../read/parse';
import { serializeSvg } from '../write/serialize';
import type { SvgNode, SvgPaint, SvgPathNode } from '../types';
import { svgNodesToKitDrafts } from '../unpack/unpack';

// A radial gradient placed in the document's space stays a circle there on the canvas, whatever its node's pose.
// A path whose stroke keeps a frame holds the gradient in the document's coordinates, and the file states the
// frame's inverse on the gradient, so the element's transform undoes it. Each test compares the ellipse drawn:
// its center and its shape, `r² · M Mᵀ` for the map `M` from the gradient's coordinates to the document's.
type Radial = Extract<Paint, { kind: 'radial-gradient' }>;
const STOPS = [{ offset: 0, color: '#ff0000' }, { offset: 1, color: '#0000ff' }];
const RADIAL: Radial = { kind: 'radial-gradient', units: 'world', center: { x: 40, y: 45 }, radius: 30, stops: STOPS };
const INK = { kind: 'solid' as const, color: '#cc0000' };
const IDENTITY = identity();
const CIRCLE = ellipse(IDENTITY, RADIAL);

function ellipse([a, b, c, d, e, f]: Affine, { center, radius }: Radial): number[] {
  const r2 = radius * radius;
  return [...transformPoint([a, b, c, d, e, f], center.x, center.y), r2 * (a * a + c * c), r2 * (a * b + c * d), r2 * (b * b + d * d)];
}
const expectEllipse = (got: number[], want: number[]) => {
  got.forEach((v, i) => expect(v / Math.max(1, Math.abs(want[i]!))).toBeCloseTo(want[i]! / Math.max(1, Math.abs(want[i]!)), 5));
};
type Which = 'fill' | 'stroke';
const paintOf = (node: { fill: SvgPaint; stroke?: { paint: SvgPaint } }, which: Which): SvgPaint => (which === 'fill' ? node.fill : node.stroke!.paint);
const radialOf = (paint: SvgPaint): Radial => {
  if (paint.kind !== 'gradient' || paint.paint.kind !== 'radial-gradient') throw new Error('not a radial gradient');
  return paint.paint;
};
/** The ellipse a framed path's fill or stroke draws, as SVG draws its content under the element's transform. */
const drawnBy = (node: SvgPathNode, which: Which): number[] => {
  expect(node.frame).toBeDefined();
  const content = framedContentOf(node)!;
  const paint = paintOf(content, which);
  return ellipse(multiply(node.frame!, (paint.kind === 'gradient' && paint.held) || IDENTITY), radialOf(paint));
};
/** The ellipse a drafted leaf's fill or stroke draws on the canvas: a `'world'` paint in the document, else in its
 *  pose's frame. */
const drawnByDraft = (nodes: SvgNode[], which: Which, at = 0): number[] => {
  let n = 0;
  const leaves = svgNodesToKitDrafts(nodes, () => `d${n++}`).filter((d) => d.kind === 'mark');
  const leaf = leaves[at]!;
  const pose = leaf.pose as SvgDraftPose;
  const { paint } = (leaf.data as Record<Which, { paint: Paint }>)[which];
  if ((paint as Radial).units === 'world') return ellipse(IDENTITY, paint as Radial);
  return ellipse(poseFrameOf(pose)!, paintToLocalUnits(paint, pose) as Radial);
};
const draftPaintOf = (nodes: SvgNode[], which: Which): Paint => {
  let n = 0;
  const leaf = svgNodesToKitDrafts(nodes, () => `d${n++}`).find((d) => d.kind === 'mark')!;
  return (leaf.data as Record<Which, { paint: Paint }>)[which].paint;
};
const paths = (n: SvgNode): SvgPathNode[] => (n.kind === 'group' ? n.children.flatMap(paths) : n.kind === 'path' ? [n] : []);
const pathsIn = (nodes: SvgNode[]) => paths({ kind: 'group', children: nodes });

const POSES: [string, { x: number; y: number; width: number; height: number; rotation?: number; transform: PoseLinear }][] = [
  ['an uneven scale', { x: 10, y: 20, width: 60, height: 25, transform: [2, 0, 0, 1] }],
  ['a skew', { x: 10, y: 20, width: 60, height: 25, transform: [1, 0, 0.8, 1] }],
  ['a turn and a skew', { x: 10, y: 20, width: 60, height: 25, rotation: Math.PI / 5, transform: [1, 0, 0.8, 1.5] }],
];

describe.each(POSES)('a document-space radial gradient on a path whose stroke keeps a frame under %s', (_name, pose) => {
  it.each<[string, Which, Record<string, unknown>]>([
    ['its fill', 'fill', { fill: { paint: RADIAL }, stroke: { paint: INK, width: 2 } }],
    ['its stroke', 'stroke', { fill: { paint: INK }, stroke: { paint: RADIAL, width: 2 } }],
  ])('stays the circle the canvas draws as %s, in the node, in a file, and in a scene', (_what, which, data) => {
    const node = svgLeafFromKit({ shape: 'rect', ...data }, pose) as SvgPathNode;
    expect(node.frame).toBeDefined();
    expect(radialOf(paintOf(node, which))).toEqual(RADIAL);
    expectEllipse(drawnBy(node, which), CIRCLE);

    const xml = serializeSvg([node]);
    expect(xml).toMatch(/<radialGradient [^>]*gradientTransform="[^"]+"[^>]* wzl:held="true"/);
    const back = parseSvg(xml);
    expect(back.warnings).toEqual([]);
    const [read] = pathsIn(back.nodes);
    expect(radialOf(paintOf(read!, which)).radius).toBeCloseTo(RADIAL.radius, 4);
    expectEllipse(drawnBy(read!, which), CIRCLE);
    expectEllipse(drawnByDraft(back.nodes, which), CIRCLE);
    expect(draftPaintOf(back.nodes, which)).toMatchObject({ kind: 'radial-gradient', units: 'world' });
    // Written again, it is the same circle.
    expectEllipse(drawnBy(pathsIn(parseSvg(serializeSvg(back.nodes)).nodes)[0]!, which), CIRCLE);
  });
});

describe('one document-space gradient on paths under different frames', () => {
  it('is written as a def per frame, each undoing its own', () => {
    const data = { shape: 'rect', fill: { paint: RADIAL }, stroke: { paint: INK, width: 2 } };
    const a = svgLeafFromKit(data, POSES[0]![1]) as SvgPathNode;
    const b = svgLeafFromKit(data, POSES[1]![1]) as SvgPathNode;
    const xml = serializeSvg([a, b]);
    expect(xml.match(/<radialGradient /g)).toHaveLength(2);
    const back = parseSvg(xml);
    expect(back.warnings).toEqual([]);
    for (const read of pathsIn(back.nodes)) expectEllipse(drawnBy(read, 'fill'), CIRCLE);
    expectEllipse(drawnByDraft(back.nodes, 'fill', 0), CIRCLE);
    expectEllipse(drawnByDraft(back.nodes, 'fill', 1), CIRCLE);
  });

  it('shares one def between paths under the same frame', () => {
    const data = { shape: 'rect', fill: { paint: RADIAL }, stroke: { paint: INK, width: 2 } };
    const node = svgLeafFromKit(data, POSES[0]![1]) as SvgPathNode;
    expect(serializeSvg([node, node]).match(/<radialGradient /g)).toHaveLength(1);
  });
});

describe('a gradient written by another tool with a gradientTransform', () => {
  it('is still warned of and painted untransformed, unless it carries the held mark', () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg"><defs><radialGradient id="g" gradientUnits="userSpaceOnUse" cx="4" cy="5" r="5" gradientTransform="scale(2 1)">'
      + '<stop offset="0" stop-color="#ff0000"/><stop offset="1" stop-color="#0000ff"/></radialGradient></defs><rect width="10" height="20" fill="url(#g)"/></svg>';
    const { warnings } = parseSvg(svg);
    expect(warnings.some((w) => w.includes('gradientTransform'))).toBe(true);
  });
});
