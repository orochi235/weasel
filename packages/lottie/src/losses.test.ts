/** What a read or a write once lost without a word, or dropped where the format holds it. */
import { describe, expect, it } from 'vitest';
import type { Clip } from '@weasel-js/animator';
import { pathFromD, type Affine } from '@weasel-js/geom';
import type { SvgNode, SvgStroke } from '@weasel-js/svg';
import { readLottie } from './read';
import type { LottieStroke } from './types';
import { writeLottie } from './write';

const still = <T>(k: T) => ({ a: 0, k });
const rect = { ty: 'rc', p: still([10, 10]), s: still([20, 20]), r: still(0) };
const red = { ty: 'fl', nm: 'red', c: still([1, 0, 0, 1]), o: still(100), r: 1 };
const anim = (shapes: unknown[], extra: object = {}) =>
  ({ fr: 10, ip: 10, op: 40, w: 100, h: 100, layers: [{ ty: 4, ind: 1, nm: 'l', ip: 0, op: 99, ks: {}, shapes }], ...extra });

describe('readLottie', () => {
  it('warns of a blend mode on a paint item and on a group, and not of a normal one', () => {
    const blended = 'blends in a mode other than normal, which the import does not carry; it is drawn normally';
    expect(readLottie(anim([rect, { ...red, bm: 1 }])).warnings).toEqual([`"red" in l ${blended}`]);
    expect(readLottie(anim([{ ty: 'gr', nm: 'g', bm: 3, it: [rect, red, { ty: 'tr' }] }])).warnings).toEqual([`"g" in l ${blended}`]);
    expect(readLottie(anim([rect, { ...red, bm: 0 }])).warnings).toEqual([]);
  });

  it('names the fields it does not know in one warning', () => {
    expect(readLottie(anim([{ ...rect, zap: 1 }, { ...red, zap: 2, pow: 3 }])).warnings)
      .toEqual(['Lottie fields the import does not know were dropped: zap, pow.']);
  });

  it('warns of a gradient whose focus moves from its center', () => {
    const h = { a: 1, k: [{ t: 0, s: [0] }, { t: 20, s: [50] }] };
    const radial = { ty: 'gf', nm: 'r', t: 2, o: still(100), s: still([0, 0]), e: still([10, 0]), g: { p: 2, k: still([0, 1, 0, 0, 1, 0, 0, 1]) }, h };
    expect(readLottie(anim([rect, radial])).warnings).toEqual([expect.stringMatching(/focus moved off its center/)]);
  });

  it('reads markers as the clip\'s ranges, from the animation\'s in point', () => {
    const markers = [{ cm: 'loop', tm: 20, dr: 10 }, { cm: 'hit', tm: 25, dr: 0 }];
    expect(readLottie(anim([rect, red], { markers })).clip.ranges).toEqual({ loop: [1000, 2000], hit: [1500, 1500] });
  });

  it('says nothing of what After Effects writes that draws nothing', () => {
    const named = { mn: 'ADBE Vector', ix: 1, cix: 2, hd: false, bm: 0 };
    const read = readLottie(anim([
      { ...named, ty: 'gr', nm: 'g', np: 2, it: [
        { ...named, ...rect, ind: 0, d: 1 }, { ...named, ...red },
        { ...named, ty: 'st', nm: 's', c: still([0, 0, 0, 1]), o: still(100), w: still(1), lc: 1, lj: 1, ml: 4, ml2: { a: 0, k: 4, ix: 8 } },
        { ty: 'tr', nm: 'Transform', p: still([0, 0]), a: still([0, 0]), s: still([100, 100]), r: still(0), o: still(100), sk: still(0), sa: still(0) },
      ] },
    ], { v: '5.12.0', nm: 'a', ddd: 0, assets: [], markers: [], props: {}, meta: { g: 'x' } }));
    expect(read.warnings).toEqual([]);
  });
});

describe('writeLottie', () => {
  const path = (stroke: Partial<SvgStroke>, transform?: Affine): SvgNode => {
    const node: SvgNode = {
      kind: 'path', id: 'a', path: pathFromD('M0 0 L50 0'), fill: { kind: 'none' }, stroke: { paint: { kind: 'solid', color: '#ff0000' }, width: 2, ...stroke },
    };
    return transform ? { kind: 'group', transform, children: [node] } : node;
  };
  const clip: Clip = { version: 1, loop: true, duration: 1000, tracks: [] };
  const written = (node: SvgNode, played = clip) => {
    const warnings: string[] = [];
    const json = writeLottie([node], played, { onWarn: (m) => warnings.push(m) });
    return { json, warnings, stroke: json.layers[0]?.shapes[0].it.find((i): i is LottieStroke => i.ty === 'st') };
  };

  it('writes a stroke\'s dashes and their offset, which read back', () => {
    const { json, warnings, stroke } = written(path({ dash: [6, 3], dashOffset: 2 }));
    expect(stroke!.d).toEqual([{ n: 'd', v: still(6) }, { n: 'g', v: still(3) }, { n: 'o', v: still(2) }]);
    expect(warnings).toEqual([]);
    const [layer] = readLottie(json).nodes;
    expect(JSON.stringify(layer)).toContain('"dash":[6,3],"dashOffset":2');
  });

  it('scales dashes with the stroke\'s width, and repeats an odd list', () => {
    expect(written(path({ dash: [4] }, [2, 0, 0, 2, 0, 0])).stroke!.d).toEqual([{ n: 'd', v: still(8) }, { n: 'g', v: still(8) }]);
    expect(written(path({ dash: [4, 4], width: { px: 1 } }, [2, 0, 0, 2, 0, 0])).stroke!.d).toEqual([{ n: 'd', v: still(4) }, { n: 'g', v: still(4) }]);
  });

  it('writes no dash for a list that draws a solid line', () => {
    for (const dash of [[], [0, 0], [4, -1]]) expect(written(path({ dash })).stroke).not.toHaveProperty('d');
  });

  it('warns that dashes start where a trim does, unless it starts where the path does', () => {
    const slid = "#a's dashes start where its trim does, as Lottie lays them, rather than at the start of its path";
    expect(written(path({ dash: [6, 3], trim: { start: 0.2, end: 1 } })).warnings).toEqual([slid]);
    expect(written(path({ dash: [6, 3], trim: { start: 0, end: 0.5 } })).warnings).toEqual([]);
  });

  it('writes the clip\'s ranges as markers', () => {
    expect(written(path({}), { ...clip, ranges: { loop: [500, 1000] } }).json.markers).toEqual([{ cm: 'loop', tm: 30, dr: 30 }]);
    expect(written(path({})).json).not.toHaveProperty('markers');
  });

  it('warns of what a track it writes sets that a keyframe does not hold, and not of one it skips', () => {
    const track = { kind: 'sampled', target: 'a.opacity', composite: 'add', keys: [{ t: 0, value: 0 }, { t: 1000, value: 1 }] } as const;
    const tracks = (target: string): Clip => ({ ...clip, tracks: [{ ...track, keys: [...track.keys], target }] });
    expect(written(path({}), tracks('a.opacity')).warnings).toEqual(['a.opacity adds onto the opacity beneath it, which Lottie cannot add for it; it is skipped']);
    expect(written(path({}), tracks('a.stroke-width')).warnings).toHaveLength(1);
  });
});
