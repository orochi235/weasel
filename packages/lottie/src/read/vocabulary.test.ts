/** Holds each vocabulary to the reader: every field it names set alone in a small file, as JSON. */
import { describe, expect, it } from 'vitest';
import type { KeyRule, Vocabulary } from '@weasel-js/registry';
import { sweepVocabulary, type KeySamples } from '@weasel-js/registry/testing/sweepCoverage';
import { readLottie } from '../read';
import type { RawFill } from './json';
import { ANIMATION_KEYS, ASSET_KEYS, LAYER_KEYS, SHAPE_KEYS } from './vocabulary';

type Pairs = Readonly<Record<string, string>>;
const still = (k: unknown) => JSON.stringify({ a: 0, k });
const moving = (...values: unknown[]) => JSON.stringify({ a: 1, k: values.map((s, n) => ({ t: n * 10, s, o: { x: [0], y: [0] }, i: { x: [1], y: [1] } })) });
const p = (k: unknown) => ({ a: 0, k });

/** `pairs` as a file's object. The stray key a sweep sets is no JSON. */
const fromPairs = (pairs: Pairs): object => Object.fromEntries(Object.entries(pairs).map(([key, v]) => {
  try {
    return [key, JSON.parse(v) as unknown];
  } catch {
    return [key, v];
  }
}));

const RECT = { ty: 'rc', p: p([10, 10]), s: p([20, 30]), r: p(4) };
const FILL = { ty: 'fl', nm: 'f', c: p([1, 0, 0, 1]), o: p(100), r: 1 };
const STROKE = { ty: 'st', nm: 's', c: p([0, 0, 0, 1]), o: p(100), w: p(2) };
const LAYER = { ty: 4, ind: 1, nm: 'l', ip: 0, op: 30, ks: {}, shapes: [RECT, FILL] };
const FILE = { fr: 10, ip: 0, op: 30, w: 100, h: 100, layers: [LAYER], assets: [] };

/** The sweep's faults for `vocabulary`, its item put in a file by `file`. `what` is the name each of its warnings opens with. */
function faults<R extends Readonly<Record<string, KeyRule>>>(
  vocabulary: Vocabulary<R>, what: string, base: Pairs, samples: KeySamples<R>, file: (item: object) => object,
): readonly string[] {
  return sweepVocabulary({
    vocabulary, base, samples,
    read: (pairs) => {
      const { warnings, ...out } = readLottie(file(fromPairs(pairs)));
      return { out: JSON.stringify(out), warnings: warnings.map((w) => (w.startsWith(`${what} `) ? w.slice(what.length + 1) : w)) };
    },
  });
}

const inShape = (...after: object[]) => (item: object) => ({ ...FILE, layers: [{ ...LAYER, shapes: [item, ...after] }] });

const NOTE = { changes: ['"x"'] };
const COUNT = { changes: ['3'] };
const NAMED = { mn: NOTE, ix: COUNT, cix: COUNT, ind: COUNT, cl: NOTE, ln: NOTE };
const BLEND = { changes: ['1', '16'], same: ['0'] };
const HIDDEN = { changes: ['true'], same: ['false'] };
const NUMBER = { changes: [still(7), still([7]), moving([1], [9])] };
const POINT = { changes: [still([7, 3]), moving([1, 1], [9, 2])], same: [still([0, 0])] };
const SIZE = { changes: [still([7, 3]), moving([1, 1], [9, 2])] };
const COLOR = { changes: [still([0, 1, 0, 1]), moving([0, 1, 0, 1], [0, 0, 1, 1])] };
const PERCENT = { changes: [still(50), moving([0], [100])], same: [still(100)] };
const ITEM = { ...NAMED, nm: NOTE, hd: HIDDEN };
/** The name of an item that paints nothing is only what warnings call it, so it needs one: `field` run by an expression. */
const named = (field: string, k: unknown) => ({ changes: ['"x"'], given: { [field]: JSON.stringify({ a: 0, k, x: 'wiggle(1, 2)' }) } });
const REVERSED = { changes: ['3'], same: ['1'] };
/** What draws a shape, named so that nothing it says depends on the shape's place. */
const PAINTS = [FILL, STROKE];

const LINE = {
  w: NUMBER, lc: { changes: ['1', '3'], same: ['2'] }, lj: { changes: ['1', '3'], same: ['2'] }, ml: { changes: ['9'], same: ['4'] },
  ml2: { changes: [still(9), moving([1], [9])], same: [still(4)] },
  d: { changes: [JSON.stringify([{ n: 'd', v: p(4) }, { n: 'g', v: p(2) }]), JSON.stringify([{ n: 'd', v: p(4) }, { n: 'o', v: p(1) }])], same: ['[]'] },
};
const STOPS = JSON.stringify({ p: 2, k: p([0, 1, 0, 0, 1, 0, 0, 1]) });
const GRADIENT = {
  o: PERCENT, g: { changes: [JSON.stringify({ p: 2, k: p([0, 1, 1, 0, 1, 0, 0, 1]) })] }, s: POINT, e: SIZE, a: NUMBER,
  h: { changes: [still(40), moving([0], [40])], same: [still(0)], given: { t: '2' } }, t: { changes: ['2'], same: ['1'] },
};

it('a field no interface names cannot be read', () => {
  const fill: RawFill = { ty: 'fl' };
  // @ts-expect-error — `bm` is declared lost, and no field of a fill.
  expect(fill.bm).toBeUndefined();
});

describe('the Lottie reader does what its vocabularies say with the fields of', () => {
  it('a group', () => {
    expect(faults(SHAPE_KEYS.gr, '"g" in l', { ty: '"gr"', nm: '"g"', it: JSON.stringify([RECT, FILL]) }, {
      ...ITEM, ty: { changes: ['"no"'] }, np: COUNT, bm: BLEND, it: { changes: [JSON.stringify([RECT, STROKE])] },
    }, inShape())).toEqual([]);
  });

  it('a path', () => {
    const bezier = (c: boolean) => ({ c, v: [[0, 0], [10, 0], [10, 10]], i: [[0, 0], [0, 0], [0, 0]], o: [[0, 0], [0, 0], [0, 0]] });
    expect(faults(SHAPE_KEYS.sh, '"sh" in l', { ty: '"sh"', ks: still(bezier(false)) }, {
      ...ITEM, nm: named('ks', bezier(false)), ty: { changes: ['"no"'] }, bm: BLEND, d: REVERSED, ks: { changes: [still(bezier(true)), moving([bezier(false)], [bezier(true)])] },
    }, inShape(...PAINTS))).toEqual([]);
  });

  it('a rectangle, an ellipse and a star', () => {
    const size = { p: still([10, 10]), s: still([20, 30]) };
    const BUILT = { ...ITEM, nm: named('p', [10, 10]), ty: { changes: ['"no"'] }, bm: BLEND, d: REVERSED, p: SIZE };
    expect(faults(SHAPE_KEYS.rc, '"rc" in l', { ty: '"rc"', ...size }, { ...BUILT, s: SIZE, r: NUMBER }, inShape(...PAINTS))).toEqual([]);
    expect(faults(SHAPE_KEYS.el, '"el" in l', { ty: '"el"', ...size }, { ...BUILT, s: SIZE }, inShape(...PAINTS))).toEqual([]);
    expect(faults(SHAPE_KEYS.sr, '"sr" in l', { ty: '"sr"', sy: '1', or: still(20), ir: still(10), pt: still(5) }, {
      ...BUILT, sy: { changes: ['2'], same: ['1'] }, r: NUMBER, pt: NUMBER, or: NUMBER, ir: NUMBER, os: NUMBER, is: NUMBER,
    }, inShape(...PAINTS))).toEqual([]);
  });

  it('a fill and a stroke', () => {
    const PAINT = { ...ITEM, bm: BLEND, c: COLOR, o: PERCENT, fillEnabled: { changes: ['true', 'false'] } };
    const paint = { nm: '"f"', c: still([1, 0, 0, 1]) };
    expect(faults(SHAPE_KEYS.fl, '"f" in l', { ty: '"fl"', ...paint }, {
      ...PAINT, ty: { changes: ['"st"'] }, r: { changes: ['2'], same: ['1'] },
    }, (item) => ({ ...FILE, layers: [{ ...LAYER, shapes: [RECT, item] }] }))).toEqual([]);
    expect(faults(SHAPE_KEYS.st, '"f" in l', { ty: '"st"', ...paint }, {
      ...PAINT, ...LINE, ty: { changes: ['"fl"'] },
    }, (item) => ({ ...FILE, layers: [{ ...LAYER, shapes: [RECT, item] }] }))).toEqual([]);
  });

  it('a gradient fill and stroke', () => {
    const PAINT = { ...ITEM, ...GRADIENT, bm: BLEND };
    const base = { nm: '"f"', g: STOPS, e: still([20, 0]) };
    const after = (item: object) => ({ ...FILE, layers: [{ ...LAYER, shapes: [RECT, item] }] });
    expect(faults(SHAPE_KEYS.gf, '"f" in l', { ty: '"gf"', ...base }, { ...PAINT, ty: { changes: ['"fl"'] }, r: { changes: ['2'], same: ['1'] } }, after)).toEqual([]);
    expect(faults(SHAPE_KEYS.gs, '"f" in l', { ty: '"gs"', ...base }, { ...PAINT, ...LINE, ty: { changes: ['"gf"'] } }, after)).toEqual([]);
  });

  it('a trim', () => {
    expect(faults(SHAPE_KEYS.tm, '"tm" in l', { ty: '"tm"', s: still(10), e: still(60) }, {
      ...ITEM, nm: named('s', 10), ty: { changes: ['"no"'] }, bm: BLEND, s: NUMBER, e: NUMBER, o: { changes: [still(30), moving([0], [30])], same: [still(0)] }, m: { changes: ['2'], same: ['1'] },
    }, (item) => ({ ...FILE, layers: [{ ...LAYER, shapes: [RECT, { ...RECT, p: p([50, 50]) }, item, STROKE] }] }))).toEqual([]);
  });

  const TURN = { changes: [still(30), moving([0], [90])], same: [still(0), still([0, 0, 0])] };
  const TRANSFORM = {
    ...NAMED, nm: NOTE, hd: { changes: ['true'] }, bm: BLEND, rx: TURN, ry: TURN, or: TURN,
    a: POINT, p: POINT, s: { changes: [still([50, 50]), moving([50, 50], [100, 100])], same: [still([100, 100])] },
    r: { changes: [still(30), moving([0], [30])], same: [still(0)] }, rz: { changes: [still(30), moving([0], [30])], same: [still(0)] },
    o: PERCENT, sk: { changes: [still(30), moving([0], [30])], same: [still(0)] }, sa: { ...NUMBER, given: { sk: still(20) } },
  };

  it('a transform, a group\'s and a layer\'s', () => {
    expect(faults(SHAPE_KEYS.tr, 'group "g"', { ty: '"tr"' }, { ...TRANSFORM, ty: { changes: ['"no"'], given: { r: still(30) } } },
      (item) => ({ ...FILE, layers: [{ ...LAYER, shapes: [{ ty: 'gr', nm: 'g', it: [RECT, FILL, item] }] }] }))).toEqual([]);
    const { ty: _ty, ...rules } = SHAPE_KEYS.tr.rules;
    const { ty, ...silent } = { ty: 0, ...TRANSFORM };
    expect(ty).toBe(0);
    expect(faults({ ...SHAPE_KEYS.tr, rules }, 'layer "l"', {}, silent, (ks) => ({ ...FILE, layers: [{ ...LAYER, ks }] }))).toEqual([]);
  });

  it('a layer', () => {
    const inComp = { ty: '0', refId: '"c"' };
    const solid = { ty: '1', sc: '"#ff0000"', sw: '20', sh: '10' };
    const base = { ty: '4', nm: '"l"', ind: '1', ip: '0', op: '30', shapes: JSON.stringify([RECT, FILL]) };
    // `hasMask` only takes a warning away, which a sweep cannot tell from a silent loss; the test below covers it.
    const { hasMask: _hasMask, ...rules } = LAYER_KEYS.rules;
    expect(faults({ ...LAYER_KEYS, rules }, 'layer "l"', base, {
      ...NAMED, nm: NOTE, hd: HIDDEN, ty: { changes: ['0', '1', '2', '5', '13'] },
      ind: { changes: ['1'], given: { ind: '2', ks: JSON.stringify({ p: p([5, 5]) }) } }, parent: { changes: ['9'], same: ['8'] }, ks: { changes: [JSON.stringify({ p: p([5, 5]) })], same: ['{}'] },
      ip: { changes: ['5'] }, op: { changes: ['20'] }, st: { changes: ['5'], same: ['0'], given: inComp }, sr: { changes: ['2'], same: ['1'], given: inComp },
      td: { changes: ['1'], same: ['0'] },
      shapes: { changes: [JSON.stringify([RECT, STROKE])] }, refId: { changes: ['"d"'], given: inComp },
      w: { changes: ['40'], given: { ...inComp, h: '40' } }, h: { changes: ['40'], given: { ...inComp, w: '40' } },
      tm: { changes: [still(1), moving([0], [1])], given: inComp },
      sc: { changes: ['"#00ff00"'], given: solid }, sw: { changes: ['50'], given: solid }, sh: { changes: ['50'], given: solid },
      masksProperties: { changes: ['[{"mode":"a"}]'], same: ['[]'] },
      tt: { changes: ['1', '2'], same: ['0'] }, tp: COUNT, ef: { changes: ['[{"ty":29}]'], same: ['[]'] }, sy: { changes: ['[{"ty":1}]'], same: ['[]'] },
      ddd: { changes: ['1'], same: ['0'] }, bm: BLEND, ao: { changes: ['1'], same: ['0'], given: { ks: JSON.stringify({ p: { a: 1, k: [{ t: 0, s: [0, 0] }, { t: 10, s: [0, 20] }] } }) } }, ct: { changes: ['1'] }, mb: { changes: ['true'] }, np: COUNT, tg: NOTE,
    }, (item) => ({
      ...FILE,
      layers: [item, { ty: 3, ind: 9, nm: 'up', ks: { p: p([40, 0]) } }, { ...LAYER, ind: 3, nm: 'under', parent: 1 }],
      assets: [{ id: 'c', layers: [LAYER] }, { id: 'd', layers: [{ ...LAYER, nm: 'other' }] }],
    }))).toEqual([]);
  });

  it('a layer whose masks are switched off, which loses none', () => {
    const warnings = (hasMask: object) => readLottie({ ...FILE, layers: [{ ...LAYER, masksProperties: [{ mode: 'a' }], ...hasMask }] }).warnings;
    const lost = ['layer "l" has masks, which the import does not carry; it is drawn without'];
    expect(warnings({})).toEqual(lost);
    expect(warnings({ hasMask: true })).toEqual(lost);
    expect(warnings({ hasMask: false })).toEqual([]);
  });

  it('a precomposition, and the animation itself', () => {
    expect(faults(ASSET_KEYS, 'precomposition "c"', { id: '"c"', layers: JSON.stringify([LAYER]) }, {
      id: { changes: ['"c"'], given: { id: '"d"' } }, layers: { changes: [JSON.stringify([{ ...LAYER, nm: 'other' }])] }, nm: NOTE, mn: NOTE, fr: COUNT, xt: COUNT,
    }, (item) => ({ ...FILE, layers: [{ ty: 0, ind: 1, nm: 'l', refId: 'c', ip: 0, op: 30, ks: {} }], assets: [item] }))).toEqual([]);
    const comp = JSON.stringify([{ ty: 0, ind: 1, nm: 'l', refId: 'c', ip: 0, op: 30, ks: {} }]);
    expect(faults(ANIMATION_KEYS, 'the animation', Object.fromEntries(Object.entries(FILE).map(([k, v]) => [k, JSON.stringify(v)])), {
      fr: { changes: ['30'] }, ip: { changes: ['5'], same: ['0'] }, op: { changes: ['20'] }, w: COUNT, h: COUNT, nm: NOTE,
      layers: { changes: [JSON.stringify([{ ...LAYER, nm: 'other' }])] }, assets: { changes: [JSON.stringify([{ id: 'c', layers: [LAYER] }])], given: { layers: comp } },
      markers: { changes: ['[{"cm":"a","tm":1,"dr":2}]'], same: ['[]'] },
      v: NOTE, meta: { changes: ['{"g":"x"}'] }, metadata: { changes: ['{"g":"x"}'] }, props: { changes: ['{}'] }, tgs: COUNT, mn: NOTE, ddd: { changes: ['0', '1'] },
      fonts: { changes: ['{"list":[]}'] }, chars: { changes: ['[]'] }, mb: { changes: ['{}'] }, slots: { changes: ['{"a":{"p":{"a":0,"k":1}}}'], same: ['{}'] },
    }, (item) => item)).toEqual([]);
  });
});
