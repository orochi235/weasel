import { describe, expect, it } from 'vitest';
import type { Fill, Paint } from '@weasel-js/core';
import type { PoseLinear } from '@weasel-js/geom';
import { parseSvg } from './parse';
import { serializeSvg } from './serialize';
import { groupBoxLeaf, svgLeafFromKit } from './kitLeaf';
import { SCENE_META_PREFIX } from './sceneMeta';
import type { SvgGroupNode, SvgKitLeafData } from './index';
import { svgNodesToKitDrafts } from './unpack';

// A box painted under a pose that skews or scales is written in the document's coordinates, and read
// back as the pose holds it.
const STOPS = [{ offset: 0, color: '#ff0000' }, { offset: 1, color: '#0000ff' }];
const POSE = { x: 10, y: 20, width: 100, height: 50, transform: [2, 0, 0.5, 1] as PoseLinear };
const BACKGROUNDS: [string, Paint][] = [
  ['linear', { kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 1, y: 0 }, units: 'bounds', stops: STOPS }],
  ['radial', { kind: 'radial-gradient', center: { x: 0.25, y: 0.5 }, radius: 0.5, units: 'bounds', stops: STOPS }],
];
const numbers = (p: Paint) => {
  const g = p as { from?: { x: number; y: number }; to?: { x: number; y: number }; center?: { x: number; y: number }; radius?: number };
  return [g.from, g.to, g.center].flatMap((at) => (at ? [at.x, at.y] : [])).concat(g.radius ?? []);
};
const expectPaint = (got: Paint, want: Paint) => numbers(got).forEach((v, i) => expect(v).toBeCloseTo(numbers(want)[i]!, 5));

describe.each(BACKGROUNDS)('a %s background under a skewed pose', (_kind, paint) => {
  it('comes back on a text node over its own box, with its padding', () => {
    const node = svgLeafFromKit({ text: 'hi', background: { paint }, padding: 4 }, POSE)!;
    const [leaf] = svgNodesToKitDrafts(parseSvg(serializeSvg([node])), () => 'a');
    const data = leaf!.data as SvgKitLeafData;
    // The reader states a text's frame at its uniform scale, which its box and its padding take.
    const scale = POSE.transform[0] / leaf!.pose.transform![0];
    expect(leaf!.pose.width).toBeCloseTo(100 * scale, 3);
    expect(leaf!.pose.height).toBeCloseTo(50 * scale, 3);
    expect(data.padding).toBeCloseTo(4 * scale, 3);
    expectPaint((data.background as Fill).paint!, paint);
  });

  it('comes back on a group in its own box, with its border\'s width', () => {
    const box = groupBoxLeaf({ background: { paint }, border: { paint: { color: '#000000' }, width: 3 } }, POSE)!;
    const content: SvgGroupNode = { kind: 'group', children: [{ kind: 'path', path: box.path, fill: { kind: 'none' } }] };
    const group: SvgGroupNode = {
      kind: 'group', groupBox: true, children: [box, content],
      meta: { [SCENE_META_PREFIX]: { attrs: { box: '10 20 100 50', 'box-linear': '2 0 0.5 1' } } },
    };
    const [draft] = svgNodesToKitDrafts(parseSvg(serializeSvg([group], { namespaces: { [SCENE_META_PREFIX]: 'urn:weasel-js:scene' } })), String);
    const data = draft!.data as SvgKitLeafData;
    expect(draft!.pose.transform).toEqual(POSE.transform);
    expect(data.border!.width).toBeCloseTo(3, 5);
    expectPaint((data.background as Fill).paint!, paint);
  });
});
