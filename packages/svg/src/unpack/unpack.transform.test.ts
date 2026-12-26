import { describe, expect, it } from 'vitest';
import { boundsOfPath, pathFromD, transformPath, type Path } from '@weasel-js/core';
import { pathInPoseBox, poseFrameOf, type Affine } from '@weasel-js/geom';
import { strokeToPath } from '@weasel-js/stroke';
import type { Stroke } from '@weasel-js/paint';
import type { SvgDraftPose } from './draftPose';
import { svgNodesToKitDrafts } from './unpack';
import { parseSvg } from '../read/parse';
import { serializeSvg } from '../write/serialize';
import type { SvgNode } from '../types';

const INK = { kind: 'solid' as const, color: '#000' };
const square: SvgNode = { kind: 'path', path: pathFromD('M0 0H10V10H0Z'), fill: INK, stroke: { paint: INK, width: 1 } };

let n = 0;
const drafts = (nodes: SvgNode[]) => svgNodesToKitDrafts(nodes, () => `d${n++}`);
const box = (p: unknown) => {
  const b = boundsOfPath(p as Path);
  return [b.x, b.y, b.width, b.height].map((v) => Math.round(v * 1e6) / 1e6);
};

describe('svgNodesToKitDrafts under a group transform', () => {
  it('moves and scales a path, and its stroke width with it', () => {
    const [, leaf] = drafts([{ kind: 'group', transform: [2, 0, 0, 2, 5, 0], children: [square] }]);
    const data = leaf!.data as { path: Path; stroke: { width: number } };
    expect(box(data.path)).toEqual([5, 0, 20, 20]);
    expect(data.stroke.width).toBe(2);
  });

  it('composes nested transforms and carries a clip with its group', () => {
    const clip = pathFromD('M0 0H5V5H0Z');
    const out = drafts([{
      kind: 'group', transform: [1, 0, 0, 1, 100, 0],
      children: [{ kind: 'group', transform: [1, 0, 0, 1, 0, 50], clip, children: [square] }],
    }]);
    const clipped = out.find((d) => d.kind === 'group' && d.clip === 'outline')!;
    expect(box((clipped.data as { path: Path }).path)).toEqual([100, 50, 5, 5]);
    const leaf = out.find((d) => d.kind === 'mark')!;
    expect(box((leaf.data as { path: Path }).path)).toEqual([100, 50, 10, 10]);
  });

  it('places a text box and an image box', () => {
    const out = drafts([{
      kind: 'group', transform: [1, 0, 0, 1, 7, 3],
      children: [
        { kind: 'text', x: 0, y: 0, width: 20, height: 10, text: 'a' },
        { kind: 'image', href: 'a.png', x: 1, y: 1, width: 4, height: 4 },
      ],
    }]);
    const marks = out.filter((d) => d.kind === 'mark');
    expect(marks.map((d) => [d.pose.x, d.pose.y])).toEqual([[7, 3], [8, 4]]);
  });

  it('drafts what parsing its own export drafts', () => {
    const nodes: SvgNode[] = [{ kind: 'group', transform: [0, 1, -1, 0, 30, 0], children: [square] }];
    const direct = drafts(nodes).find((d) => d.kind === 'mark')!;
    const viaSvg = svgNodesToKitDrafts(parseSvg(serializeSvg(nodes)), () => 'x').find((d) => d.kind === 'mark')!;
    expect(box((direct.data as { path: Path }).path)).toEqual(box((viaSvg.data as { path: Path }).path));
  });

  // SVG strokes a path before its transform: under a skew or an uneven scale the stroke stretches
  // with it, its ends slant, and a trim measures the path as it was drawn.
  const SKEW: Affine = [1, 0, 0.8, 3, 10, 5];
  const corner = pathFromD('M0 0 L60 0 L60 25');
  const BLUE = { kind: 'solid' as const, color: '#0000ff' };
  const skewed = (stroke: { width: number; trim?: { end: number } }): SvgNode => ({
    kind: 'group', transform: SKEW, children: [{ kind: 'path', path: corner, fill: { kind: 'none' }, stroke: { paint: BLUE, ...stroke } }],
  });
  /** The region a draft's stroke covers, as the canvas draws it: its path fitted to its box, stroked in its pose's frame. */
  const drawnStroke = (pose: SvgDraftPose, data: { path: Path; stroke: Stroke }) => {
    const frame = poseFrameOf(pose);
    const world = pathInPoseBox(data.path, pose);
    return strokeToPath(frame ? transformPath(world, frame) : world, data.stroke, frame ? { frame } : {});
  };

  it('strokes a path under a skew in its own frame, as SVG does, its width and trim measured before the transform', () => {
    for (const trim of [undefined, { end: 0.3 }]) {
      const leaf = drafts([skewed({ width: 4, ...(trim ? { trim } : {}) })]).find((d) => d.kind === 'mark')!;
      const data = leaf.data as { path: Path; stroke: Stroke };
      expect(data.stroke.width).toBe(4);
      expect(data.stroke.trim).toEqual(trim);
      const svg = transformPath(strokeToPath(corner, { paint: BLUE, width: 4, ...(trim ? { trim } : {}) }), SKEW);
      expect(box(drawnStroke(leaf.pose, data))).toEqual(box(svg));
    }
  });

  it('draws the skewed path where the transform puts it, and still bakes one with no stroke', () => {
    const [, leaf] = drafts([skewed({ width: 4 })]);
    const frame = poseFrameOf(leaf!.pose)!;
    expect(box(transformPath(pathInPoseBox((leaf!.data as { path: Path }).path, leaf!.pose), frame))).toEqual(box(transformPath(corner, SKEW)));
    const [, filled] = drafts([{ kind: 'group', transform: SKEW, children: [{ kind: 'path', path: corner, fill: BLUE }] }]);
    expect(filled!.pose.transform).toBeUndefined();
    expect(box((filled!.data as { path: Path }).path)).toEqual(box(transformPath(corner, SKEW)));
  });
});
