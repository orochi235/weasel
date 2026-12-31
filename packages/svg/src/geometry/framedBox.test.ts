import { describe, expect, it } from 'vitest';
import type { Fill, Paint } from '@weasel-js/paint';
import { withFrame } from './framedPath';
import type { PoseLinear } from '@weasel-js/geom';
import { parseSvg } from '../read/parse';
import { serializeSvg } from '../write/serialize';
import { groupBoxLeaf, svgLeafFromKit } from '../export/kitLeaf';
import { SCENE_META_PREFIX } from '../meta/sceneMeta';
import type { SvgGroupNode, SvgKitLeafData } from '../index';
import { svgNodesToKitDrafts } from '../unpack/unpack';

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

// A turn baked into the box's path, from an ancestor's transform or the frame's own, is taken back too.
const FLAT = { x: 10, y: 20, width: 100, height: 40 };
/** A turn by `a` about the flat box's center, (60, 40). */
const turn = (a: number): [number, number, number, number, number, number] => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [c, s, -s, c, 60 - c * 60 + s * 40, 40 - s * 60 - c * 40];
};
const PAINTS: [string, Paint][] = [['solid', { color: '#336699' }], ...BACKGROUNDS];

describe.each(PAINTS)('a %s background on a turned text frame', (_kind, paint) => {
  describe.each([['a quarter turn', Math.PI / 2], ['an oblique turn', Math.PI / 6]])('at %s', (_angle, a) => {
    it.each(['an ancestor', 'the frame'])('comes back in its own box with the turn on %s', (on) => {
      const frame = svgLeafFromKit({ text: 'hi', background: { paint } }, FLAT) as SvgGroupNode;
      const node: SvgGroupNode = on === 'the frame' ? { ...frame, transform: turn(a) } : { kind: 'group', transform: turn(a), children: [frame] };
      const drafts = svgNodesToKitDrafts(parseSvg(serializeSvg([node])), String);
      const leaf = drafts.find((d) => (d.data as SvgKitLeafData).text === 'hi')!;
      expect(leaf.pose.rotation).toBeCloseTo(a, 5);
      expect(leaf.pose.width).toBeCloseTo(100, 3);
      expect(leaf.pose.height).toBeCloseTo(40, 3);
      expect(leaf.pose.x).toBeCloseTo(10, 3);
      expect(leaf.pose.y).toBeCloseTo(20, 3);
      if ('kind' in paint) expectPaint((leaf.data as SvgKitLeafData & { background: Fill }).background.paint!, paint);
    });
  });
});

describe.each(PAINTS)('a %s background on a group box whose pose turns', (_kind, paint) => {
  it.each([Math.PI / 2, Math.PI / 6])('comes back in its own box at a turn of %s', (a) => {
    const box = groupBoxLeaf({ background: { paint }, border: { paint: { color: '#000000' }, width: 3 } }, FLAT)!;
    // The box as a turn written on the group's element leaves it: its path and its paint baked through the turn.
    const baked = withFrame(box, turn(a));
    const content: SvgGroupNode = { kind: 'group', children: [{ kind: 'path', path: baked.path, fill: { kind: 'none' } }] };
    const group: SvgGroupNode = {
      kind: 'group', groupBox: true, children: [baked, content],
      meta: { [SCENE_META_PREFIX]: { attrs: { box: '10 20 100 40', 'box-turn': String(a) } } },
    };
    const [draft] = svgNodesToKitDrafts(parseSvg(serializeSvg([group], { namespaces: { [SCENE_META_PREFIX]: 'urn:weasel-js:scene' } })), String);
    const data = draft!.data as SvgKitLeafData;
    expect(draft!.pose.rotation).toBeCloseTo(a, 5);
    expect(data.border!.width).toBeCloseTo(3, 5);
    if ('kind' in paint) expectPaint((data.background as Fill).paint!, paint);
    else expect((data.background as Fill).paint).toMatchObject({ color: '#336699' });
  });
});
