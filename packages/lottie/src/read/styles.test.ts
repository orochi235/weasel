import { describe, expect, it } from 'vitest';
import { nodeAsShown } from '@weasel-js/core';
import type { SvgNode, SvgPathNode } from '@weasel-js/svg';
import { playLottie } from '../play.fixture';
import { readLottie } from '../read';

const still = <T>(k: T) => ({ a: 0, k });
const keyed = (from: unknown, to: unknown) => ({ a: 1, k: [{ t: 0, s: from, o: { x: [0], y: [0] }, i: { x: [1], y: [1] } }, { t: 100, s: to }] });
const RECT = { ty: 'rc', p: still([50, 50]), s: still([20, 20]), r: still(0) };
const RED = { ty: 'fl', nm: 'paint', c: still([1, 0, 0, 1]), o: still(100) };
const INK = { ty: 'st', nm: 'ink', c: still([0, 0, 1, 1]), o: still(100), w: still(4) };
/** A black to white gradient fill from (0, 0) to (200, 0). */
const BLEND = { ty: 'gf', nm: 'blend', t: 1, s: still([0, 0]), e: still([200, 0]), o: still(100), g: { p: 2, k: still([0, 0, 0, 0, 1, 1, 1, 1]) } };
const group = (nm: string, tr: object, ...it: object[]) => ({ ty: 'gr', nm, it: [...it, { ty: 'tr', ...tr }] });
const anim = (shapes: object[], ks: object = {}) => ({ fr: 100, ip: 0, op: 100, w: 200, h: 200, layers: [{ ty: 4, ind: 1, nm: 'l', ip: 0, op: 100, ks, shapes }] });

const leaves = (nodes: readonly SvgNode[]): SvgPathNode[] =>
  nodes.flatMap((n) => (n.kind === 'group' ? leaves(n.children) : n.kind === 'path' ? [n] : []));
const stopsOf = (k: number[], p: number) => {
  const [{ fill }] = leaves(readLottie(anim([RECT, { ...BLEND, g: { p, k: still(k) } }])).nodes);
  return fill.kind === 'gradient' && 'stops' in fill.paint ? fill.paint.stops : [];
};

type Shown = { fill?: { paint: { color?: string; opacity?: number } }; stroke?: { width: number; paint: { opacity?: number } } };
/** What each leaf shows at `ms`, in the order drawn. */
function shownAt(json: object, ms: number): Shown[] {
  const played = playLottie(json);
  played.at(ms);
  const out = played.drafts.filter((d) => d.kind === 'mark').map((d) => nodeAsShown(played.scene.overrides, played.scene.get(d.id as never)!).data as Shown);
  played.dispose();
  return out;
}

describe('a gradient\'s stops', () => {
  it('keep a hard edge in color and in opacity, each beside the other smooth', () => {
    const hard = [0, 1, 0, 0, 0.5, 1, 0, 0, 0.5, 0, 0, 1, 1, 0, 0, 1];
    expect(stopsOf(hard, 4).map((s) => [s.offset, s.color])).toEqual([[0, '#ff0000'], [0.5, '#ff0000'], [0.5, '#0000ff'], [1, '#0000ff']]);
    const faded = stopsOf([0, 1, 0, 0, 1, 1, 0, 0, 0, 1, 0.5, 1, 0.5, 0, 1, 0], 2);
    expect(faded.map((s) => [s.offset, s.color])).toEqual([[0, '#ff0000'], [0.5, '#ff0000'], [0.5, '#ff000000'], [1, '#ff000000']]);
  });
});

describe('a paint of an enclosing group', () => {
  it('keeps its gradient and its stroke\'s lengths in that group\'s coordinates', () => {
    const inner = group('in', { p: still([100, 0]), s: still([200, 200]) }, RECT);
    const dashed = { ...INK, d: [{ n: 'd', v: still(6) }] };
    const read = readLottie(anim([inner, BLEND, dashed]));
    const [stroked, filled] = leaves(read.nodes).sort((a) => (a.stroke ? -1 : 1));
    // Where x reads 0 and 200 in the layer, inside a group moved by 100 and doubled.
    expect(filled.fill).toMatchObject({ paint: { from: { x: -50, y: 0 }, to: { x: 50, y: 0 } } });
    expect(stroked.stroke).toMatchObject({ width: 2, dash: [3] });
    expect(read.warnings).toEqual([]);
  });

  it('moves its keyed width on every group it strokes, each at that group\'s scale', () => {
    const wide = { ...INK, w: keyed([2], [8]) };
    const widths = (json: object) => shownAt(json, 1000).map((d) => d.stroke!.width);
    const two = [group('a', {}, RECT), group('b', { s: still([200, 200]) }, RECT), wide];
    const [plain, , ] = widths(anim(two));
    expect(widths(anim(two))).toEqual([plain, plain]);
    expect(plain).toBeCloseTo(8, 6);
    expect(readLottie(anim(two)).warnings).toEqual([]);
    expect(widths(anim(two, { s: still([300, 300]) })).map((w) => Math.round(w * 1e6) / 1e6)).toEqual([24, 24]);
  });

  it('says so where the group between them moves, which carries its gradient or its width along', () => {
    const slides = group('in', { p: keyed([0, 0], [50, 0]) }, RECT);
    const grows = group('in', { s: keyed([100, 100], [200, 200]) }, RECT);
    expect(readLottie(anim([slides, BLEND])).warnings).toEqual([expect.stringMatching(/moves its gradient with them/)]);
    expect(readLottie(anim([grows, INK])).warnings).toEqual([expect.stringMatching(/moves its stroke width with them/)]);
    expect(readLottie(anim([slides, INK, RED])).warnings).toEqual([]);
  });
});

describe('a paint fading in', () => {
  it('comes up from nothing to its full strength, a solid, a stroke and a gradient alike', () => {
    const o = keyed([0], [100]);
    const alphas = (ms: number, paint: object) => shownAt(anim([RECT, paint]), ms).map((d) => (d.fill ?? d.stroke)!.paint.opacity ?? 1);
    for (const paint of [{ ...RED, o }, { ...INK, o }, { ...BLEND, o }]) {
      expect(alphas(0, paint)[0]).toBeCloseTo(0, 6);
      expect(alphas(500, paint)[0]).toBeCloseTo(0.5, 6);
    }
    expect(alphas(500, { ...RED, o: keyed([40], [80]) })[0]).toBeCloseTo(0.6, 6);
    // Its color moving too.
    expect(alphas(500, { ...RED, o, c: keyed([1, 0, 0, 1], [0, 0, 1, 1]) })[0]).toBeCloseTo(0.5, 6);
  });
});

describe('a layer scaled up from nothing', () => {
  const pop = { s: keyed([0, 0], [100, 100]) };
  const alphas = (json: object, ms: number | null) => {
    const played = playLottie(json);
    if (ms !== null) played.at(ms);
    const out = played.drafts.filter((d) => d.kind === 'mark').map((d) => {
      const n = played.scene.get(d.id as never)!;
      const { fill, stroke } = (ms === null ? n : nodeAsShown(played.scene.overrides, n)).data as Shown;
      return Math.round(((stroke ?? fill)!.paint.opacity ?? 1) * 1000) / 1000;
    });
    played.dispose();
    return out;
  };

  it('shows nothing at rest, and what the layer holds once it plays', () => {
    const json = anim([RECT, INK, RED], pop);
    expect(alphas(json, null)).toEqual([0, 0]);
    expect(alphas(json, 0)).toEqual([1, 1]);
    expect(alphas(json, 500)).toEqual([1, 1]);
    expect(readLottie(json).warnings).toEqual([]);
  });

  it('keeps the layer\'s own fade, and a moving group inside it', () => {
    const turning = group('turns', { r: keyed([0], [90]) }, RECT, RED);
    const json = anim([turning], { ...pop, o: keyed([0], [100]) });
    expect([null, 500, 1000].map((ms) => alphas(json, ms))).toEqual([[0], [0.5], [1]]);
  });
});

it('a Lottie stroke opens with the first of its moving miter limits, and says it holds there', () => {
  const { nodes, warnings } = readLottie(anim([RECT, { ...INK, lj: 1, ml: 4, ml2: keyed([8], [2]) }]));
  expect(leaves(nodes)[0].stroke?.miterLimit).toBe(8);
  expect(warnings).toEqual([expect.stringMatching(/moves its miter limit.*holds its first/)]);
});
