import { afterEach, describe, expect, it } from 'vitest';
import { paintToLocalUnits } from '@weasel-js/renderer';
import { registerFontOutlines } from '@weasel-js/font';
import type { Paint } from '@weasel-js/paint';
import { _resetFontOutlinesForTests, _resetFontRegistryForTests } from '@weasel-js/font/test-seams';
import type { OutlineFace } from '@weasel-js/font';
import { multiply, poseFrameOf, transformPoint, type Affine, type PoseLinear } from '@weasel-js/geom';
import type { SvgDraftPose } from '../unpack/draftPose';
import { framedContentOf } from './framedPath';
import { svgLeafFromKit } from '../export/kitLeaf';
import { parseSvg } from '../read/parse';
import { serializeSvg } from '../write/serialize';
import { svgBoundsOf } from '../write/serializeBounds';
import { svgTextOutlines } from '../text/textOutlines';
import type { SvgNode, SvgPaint, SvgPathNode, SvgTextNode } from '../types';
import { svgNodesToKitDrafts } from '../unpack/unpack';
import { warmSvg } from '../write/warm';

// A radial gradient is a circle in the frame it is painted in, which a skew or an uneven scale draws as an
// ellipse. Each test compares that ellipse: its center and its shape, `r² · M Mᵀ` for a frame `M`.
type Radial = Extract<Paint, { kind: 'radial-gradient' }>;
const STOPS = [{ offset: 0, color: '#ff0000' }, { offset: 1, color: '#0000ff' }];
const RADIAL: Radial = { kind: 'radial-gradient', units: 'world', center: { x: 40, y: 45 }, radius: 30, stops: STOPS };
const INK = { kind: 'solid' as const, color: '#cc0000' };
const FRAMES: [string, PoseLinear][] = [['an uneven scale', [2, 0, 0, 1]], ['a skew', [1, 0, 0.8, 1]]];

const ellipse = ([a, b, c, d, e, f]: Affine, { center, radius }: Radial): number[] => {
  const r2 = radius * radius;
  return [...transformPoint([a, b, c, d, e, f], center.x, center.y), r2 * (a * a + c * c), r2 * (a * b + c * d), r2 * (b * b + d * d)];
};
const expectEllipse = (got: number[], want: number[]) => {
  got.forEach((v, i) => expect(v / Math.max(1, Math.abs(want[i]!))).toBeCloseTo(want[i]! / Math.max(1, Math.abs(want[i]!)), 5));
};
const radialOf = (paint: SvgPaint | undefined): Radial => {
  if (paint?.kind !== 'gradient' || paint.paint.kind !== 'radial-gradient') throw new Error('not a radial gradient');
  return paint.paint;
};
type Pick = 'fill' | 'stroke';
/** The ellipse a path node's fill or stroke draws. */
const drawnBy = (node: SvgPathNode, which: Pick): number[] => {
  const content = framedContentOf(node);
  expect(content).not.toBeNull();
  return ellipse(node.frame!, radialOf(which === 'fill' ? content!.fill : content!.stroke?.paint));
};
/** The ellipse a drafted leaf's fill or stroke draws on the canvas, in its pose's frame. */
const drawnByDraft = (nodes: SvgNode[], which: Pick): number[] => {
  let n = 0;
  const leaf = svgNodesToKitDrafts(nodes, () => `d${n++}`).find((d) => d.kind === 'mark' && radialHeld(d.data, which))!;
  const pose = leaf.pose as SvgDraftPose;
  const { paint } = (leaf.data as Record<Pick, { paint: Paint }>)[which];
  return ellipse(poseFrameOf(pose)!, paintToLocalUnits(paint, pose) as Radial);
};
const radialHeld = (data: unknown, which: Pick): boolean => (data as Partial<Record<Pick, { paint?: Paint }>>)[which]?.paint?.kind === 'radial-gradient';
const paths = (n: SvgNode): SvgPathNode[] => (n.kind === 'group' ? n.children.flatMap(paths) : n.kind === 'path' ? [n] : []);

describe.each(FRAMES)('a radial gradient on outlined text under %s', (_name, transform) => {
  const SQUARES: OutlineFace = {
    unitsPerEm: 1000, ascender: 0.8, advanceOf: () => 0.6, kernOf: () => 0,
    glyphD: () => 'M0 -0.5L0.5 -0.5L0.5 0L0 0Z',
  };
  const text = (extra: Partial<SvgTextNode>): SvgTextNode => {
    registerFontOutlines('svg-squares', {}, new ArrayBuffer(8), { parser: () => SQUARES });
    return {
      kind: 'text', x: 10, y: 20, width: 100, height: 50, text: 'AB', transform,
      style: { fontFamily: 'svg-squares', fontSize: 40 }, fill: { paint: INK }, ...extra,
    };
  };
  afterEach(() => { _resetFontOutlinesForTests(); _resetFontRegistryForTests(); });

  it.each<[string, Pick, Partial<SvgTextNode>]>([
    ['its fill', 'fill', { fill: { paint: RADIAL } }],
    ['its stroke', 'stroke', { stroke: { paint: RADIAL, width: 2 } }],
    ['a stroke of a width on screen', 'stroke', { stroke: { paint: RADIAL, width: { px: 2 } } }],
    ['one run\'s fill', 'fill', { runs: [{ text: 'A' }, { text: 'B', fill: { paint: RADIAL } }] }],
  ])('stretches with the glyphs as %s, in the outlines, in a file, and in a scene', async (_what, which, extra) => {
    const node = text(extra);
    await warmSvg([node], { text: 'outline' });
    const want = ellipse(poseFrameOf(node)!, RADIAL);
    const out = svgTextOutlines(node);
    const held = (n: SvgNode) => paths(n).find((p) => (which === 'fill' ? p.fill : p.stroke?.paint)?.kind === 'gradient')!;
    expectEllipse(drawnBy(held(out), which), want);

    const back = parseSvg(serializeSvg([out]));
    expect(back.warnings).toEqual([]);
    expectEllipse(drawnBy(held({ kind: 'group', children: back.nodes }), which), want);
    expectEllipse(drawnByDraft(back.nodes, which), want);
    if (which === 'fill') {
      const solid = svgTextOutlines({ ...node, fill: { paint: INK }, runs: undefined });
      const [a, b] = [svgBoundsOf([out]), svgBoundsOf([solid])];
      for (const k of ['x', 'y', 'width', 'height'] as const) expect(a[k]).toBeCloseTo(b[k], 4);
    }
  });
});

describe('a radial gradient on a shape under an uneven scale or a skew', () => {
  const DEFS = '<defs><radialGradient id="g" gradientUnits="userSpaceOnUse" cx="4" cy="5" r="5">'
    + '<stop offset="0" stop-color="#ff0000"/><stop offset="1" stop-color="#0000ff"/></radialGradient></defs>';
  const svg = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg">${DEFS}${body}</svg>`;
  const LOCAL: Radial = { ...RADIAL, center: { x: 4, y: 5 }, radius: 5 };
  const RECT = '<rect width="10" height="20"';

  it.each<[string, string, Affine]>([
    ['its own transform', `${RECT} fill="url(#g)" transform="matrix(1 0 0.8 3 10 5)"/>`, [1, 0, 0.8, 3, 10, 5]],
    ['a group that sets the paint', `<g fill="url(#g)" transform="scale(2 1)">${RECT}/></g>`, [2, 0, 0, 1, 0, 0]],
    ['a turn inside a scaled group', `<g transform="scale(2 1)">${RECT} fill="url(#g)" transform="rotate(90)"/></g>`, multiply([2, 0, 0, 1, 0, 0], [0, 1, -1, 0, 0, 0])],
  ])('is read and written as the ellipse SVG draws under %s, with no warning', (_name, body, frame) => {
    const { nodes, warnings } = parseSvg(svg(body));
    expect(warnings).toEqual([]);
    const want = ellipse(frame, LOCAL);
    expectEllipse(drawnBy(paths({ kind: 'group', children: nodes })[0]!, 'fill'), want);
    expectEllipse(drawnByDraft(nodes, 'fill'), want);
    const again = parseSvg(serializeSvg(nodes)).nodes;
    expectEllipse(drawnBy(paths({ kind: 'group', children: again })[0]!, 'fill'), want);
  });

  const POSE = { x: 10, y: 20, width: 60, height: 25, transform: [1, 0, 0.8, 3] as PoseLinear };

  it('is written from a kit leaf as the ellipse its pose draws', () => {
    const fill: Radial = { ...RADIAL, units: 'local' };
    const node = svgLeafFromKit({ shape: 'rect', fill: { paint: fill } }, POSE) as SvgPathNode;
    expectEllipse(drawnBy(node, 'fill'), ellipse(poseFrameOf(POSE)!, fill));
  });

  it('stays a circle in the document where a kit leaf places it there', () => {
    const node = svgLeafFromKit({ shape: 'rect', fill: { paint: RADIAL } }, POSE) as SvgPathNode;
    expect(node.frame).toBeUndefined();
    expect(node.fill).toEqual({ kind: 'gradient', paint: RADIAL });
  });
});
