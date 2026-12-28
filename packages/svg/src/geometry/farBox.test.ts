import { describe, expect, it } from 'vitest';
import type { PoseLinear } from '@weasel-js/geom';
import { groupBoxLeaf } from '../export/kitLeaf';
import type { SvgKitLeafData } from '../index';
import { parseSvg } from '../read/parse';
import { serializeSvg } from '../write/serialize';
import type { SvgDraftPose } from '../unpack/draftPose';
import { svgNodesToKitDrafts } from '../unpack/unpack';
import { SCENE_META_PREFIX } from '../meta/sceneMeta';
import type { SvgGroupNode, SvgPathNode } from '../types';
import { transformPath } from '@weasel-js/core';
import { pathThroughPoseFrame } from '@weasel-js/geom';

const metaOf = (p: SvgDraftPose) => ({ [SCENE_META_PREFIX]: { attrs: {
  box: `${p.x} ${p.y} ${p.width} ${p.height}`, ...(p.rotation ? { 'box-turn': String(p.rotation) } : {}), ...(p.transform ? { 'box-linear': p.transform.join(' ') } : {}),
} } });

/** The drafts of a group painting `pose`'s box, clipped to it, after `edit` moves its box and its clip. */
function drafts(pose: SvgDraftPose, edit: { box?: [number, number]; clip?: [number, number] } = {}, data: SvgKitLeafData = { background: { paint: { color: '#336699' } } }) {
  const by = ([x, y]: [number, number] = [0, 0]) => [1, 0, 0, 1, x, y] as const;
  const box = groupBoxLeaf(data, pose)!;
  const clip = pathThroughPoseFrame({ kind: 'rect', x: pose.x, y: pose.y, width: pose.width, height: pose.height }, pose);
  const content: SvgGroupNode = { kind: 'group', clip: transformPath(clip, by(edit.clip)), children: [{ kind: 'path', path: { ...clip }, fill: { kind: 'none' } }] };
  const moved: SvgPathNode = edit.box ? { ...box, path: transformPath(box.path, by(edit.box)) } : box;
  const group: SvgGroupNode = { kind: 'group', groupBox: true, meta: metaOf(pose), children: [moved, content] };
  return svgNodesToKitDrafts(parseSvg(serializeSvg([group], { namespaces: { [SCENE_META_PREFIX]: 'urn:weasel-js:scene' } })), String);
}
const isOneBox = (d: ReturnType<typeof drafts>): boolean => (d[0]!.data as SvgKitLeafData).background != null;

const FAR = { x: 100000, y: 40, width: 20, height: 10 };
const SKEW: PoseLinear = [2, 0, 0.5, 1];

describe('a painted box read back from a file', () => {
  it.each<[string, SvgDraftPose]>([
    ['far out', FAR],
    ['wide', { x: 0, y: 0, width: 100000, height: 10 }],
    ['far out and turned', { ...FAR, rotation: 0.7 }],
    ['far out and skewed', { ...FAR, transform: SKEW }],
    ['far out, turned, and skewed', { ...FAR, rotation: -1.1, transform: SKEW }],
  ])('is its group\'s own when unedited, %s', (_name, pose) => {
    expect(isOneBox(drafts(pose))).toBe(true);
    expect(isOneBox(drafts(pose, {}, { background: { paint: { color: '#336699' } }, border: { paint: { color: '#000000' }, width: 2 } }))).toBe(true);
  });

  it('keeps half a unit\'s move of a box far out', () => {
    const [group] = drafts(FAR, { box: [0.5, 0], clip: [0.5, 0] });
    expect(group!.pose.x).toBeCloseTo(100000.5, 1);
    expect(isOneBox(drafts(FAR, { box: [0.5, 0] }))).toBe(false);
  });

  it('keeps a small move of the clip across a wide box', () => {
    const [group] = drafts({ x: 0, y: 0, width: 100000, height: 10 }, { clip: [0, 0.8] });
    expect((group!.data as SvgKitLeafData).background).toBeUndefined();
  });
});
