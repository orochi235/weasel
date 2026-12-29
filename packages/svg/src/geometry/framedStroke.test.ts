import { describe, expect, it } from 'vitest';
import { boundsOfPath, pathFromD, transformPath, type Path } from '@weasel-js/core';
import { pathInPoseBox, poseFrameOf, type Affine } from '@weasel-js/geom';
import { strokeToPath } from '@weasel-js/stroke';
import type { Stroke } from '@weasel-js/paint';
import type { SvgDraftPose } from '../unpack/draftPose';
import { svgNodesToKitDrafts } from '../unpack/unpack';
import { parseSvg } from '../read/parse';
import { serializeSvg } from '../write/serialize';
import { svgBoundsOf } from '../write/serializeBounds';
import { svgLeafFromKit } from '../export/kitLeaf';
import type { SvgNode, SvgPathNode } from '../types';

// SVG strokes a path in its element's own coordinates, before its transform: under a skew or an
// uneven scale the stroke stretches with the path. A parsed node keeps that transform as its frame.
const SKEW: Affine = [1, 0, 0.8, 3, 10, 5];
const corner = pathFromD('M0 0 L60 0 L60 25');
const BLUE = { kind: 'solid' as const, color: '#0000ff' };
const SKEWED_SVG = '<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0 L60 0 L60 25" transform="matrix(1 0 0.8 3 10 5)" fill="none" stroke="#0000ff" stroke-width="4"/></svg>';

const box = (p: Path | { x: number; y: number; width: number; height: number }) => {
  const b = 'kind' in p ? boundsOfPath(p) : p;
  return [b.x, b.y, b.width, b.height].map((v) => Math.round(v * 1e6) / 1e6);
};
/** The stroke SVG draws for `corner` under `SKEW` at width 4. */
const svgStroke = transformPath(strokeToPath(corner, { paint: BLUE, width: 4 }), SKEW);
/** The region a draft's stroke covers, as the canvas draws it: its path fitted to its box, stroked in its pose's frame. */
const drawnStroke = (pose: SvgDraftPose, data: { path: Path; stroke: Stroke }) => {
  const frame = poseFrameOf(pose);
  const world = pathInPoseBox(data.path, pose);
  return strokeToPath(frame ? transformPath(world, frame) : world, data.stroke, frame ? { frame } : {});
};
let n = 0;
const markOf = (nodes: SvgNode[]) => svgNodesToKitDrafts(nodes, () => `d${n++}`).find((d) => d.kind === 'mark')!;

describe('a stroked path under a skew keeps it as its frame', () => {
  it('parseSvg reads the element transform into the frame, its path in the document', () => {
    const { nodes, warnings } = parseSvg(SKEWED_SVG);
    const node = nodes[0] as SvgPathNode;
    expect(node.frame).toEqual(SKEW);
    expect(box(node.path)).toEqual(box(transformPath(corner, SKEW)));
    expect(warnings).toEqual([]);
  });

  it('serializeSvg writes the frame as the element transform, with its path and stroke in the frame', () => {
    const xml = serializeSvg(parseSvg(SKEWED_SVG).nodes);
    expect(xml).toMatch(/<path d="M0 0L60 0L60 25"[^>]* stroke-width="4"[^>]* transform="matrix\(1 0 0\.8 3 10 5\)"/);
    expect(parseSvg(xml).nodes[0]).toEqual(parseSvg(SKEWED_SVG).nodes[0]);
  });

  it('reads back as the one path where its stroke is written as an outline beside it', () => {
    const [node] = parseSvg(SKEWED_SVG).nodes as SvgPathNode[];
    const closed = { ...node!, path: transformPath(pathFromD('M0 0L60 0L60 25Z'), SKEW), stroke: { ...node!.stroke!, align: 'inner' as const } };
    const xml = serializeSvg([closed]);
    expect(xml).toContain('role="stroke-outline"');
    const { nodes } = parseSvg(xml);
    expect(nodes).toHaveLength(1);
    expect(nodes[0]).toMatchObject({ kind: 'path', frame: SKEW, stroke: { align: 'inner', width: closed.stroke.width } });
    expect(box((nodes[0] as SvgPathNode).path)).toEqual(box(closed.path));
  });

  it('drafts the parsed path with its stroke drawn in the frame, as SVG draws it', () => {
    const leaf = markOf(parseSvg(SKEWED_SVG).nodes);
    const data = leaf.data as { path: Path; stroke: Stroke };
    expect(data.stroke.width).toBe(4);
    expect(box(drawnStroke(leaf.pose, data))).toEqual(box(svgStroke));
  });

  it('carries the frame through a group transform above it', () => {
    const node = parseSvg(SKEWED_SVG).nodes[0] as SvgPathNode;
    const leaf = markOf([{ kind: 'group', transform: [2, 0, 0, 2, 0, 0], children: [node] }]);
    const data = leaf.data as { path: Path; stroke: Stroke };
    expect(data.stroke.width).toBe(4);
    expect(box(drawnStroke(leaf.pose, data))).toEqual(box(transformPath(svgStroke, [2, 0, 0, 2, 0, 0])));
  });

  it('bounds what the stroke draws in its frame', () => {
    expect(box(svgBoundsOf(parseSvg(SKEWED_SVG).nodes))).toEqual(box(svgStroke));
  });

  it('writes a kit path under a skewed pose with its stroke in the pose frame, and reads it back the same', () => {
    const pose = { x: 10, y: 20, width: 60, height: 25, transform: [1, 0, 0.8, 3] as const };
    const data = { path: corner, fill: null, stroke: { paint: BLUE, width: 4 } };
    const node = svgLeafFromKit(data, { ...pose, transform: [...pose.transform] }) as SvgPathNode;
    expect(node.frame).toBeDefined();
    const drawn = drawnStroke({ ...pose, transform: [...pose.transform] }, data);
    const leaf = markOf(parseSvg(serializeSvg([node])).nodes);
    const back = leaf.data as { path: Path; stroke: Stroke };
    expect(back.stroke.width).toBeCloseTo(4, 9);
    expect(box(drawnStroke(leaf.pose, back))).toEqual(box(drawn));
  });
});

it('omits the frame of a fully trimmed stroke', () => {
  const [node] = parseSvg(SKEWED_SVG).nodes as SvgPathNode[];
  const out = serializeSvg([{ ...node, id: 'trimmed', stroke: { ...node.stroke!, trim: { start: 0.5, end: 0.5 } } }]);
  expect(out).not.toMatch(/<(?:g|path)\b/);
});
