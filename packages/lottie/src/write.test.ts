import { describe, expect, it } from 'vitest';
import type { Clip, ClipKey } from '@weasel-js/animator';
import { identity, multiply, pathFromD, pointAlongPath, transformPoint, type Affine } from '@weasel-js/geom';
import type { SvgNode, SvgPathNode } from '@weasel-js/svg';
import { readLottie } from './read';
import type { LottieGroup, LottieTrim } from './types';
import { writeLottie } from './write';

const path = (id: string, d = 'M0 0 L50 0', extra: Partial<SvgNode> = {}): SvgNode => ({
  kind: 'path', id, path: pathFromD(d), fill: { kind: 'none' }, stroke: { paint: { kind: 'solid', color: '#ff0000' }, width: 2 }, ...extra,
} as SvgNode);
const clipOf = (tracks: Record<string, ClipKey[]>, extra: Partial<Clip> = {}): Clip => ({
  version: 1, tracks: Object.entries(tracks).map(([target, keys]) => ({ kind: 'sampled', target, keys })), loop: true, ...extra,
});
const itemsOf = (group: LottieGroup, ty: string) => group.it.filter((item) => item.ty === ty);
/** Each path under `nodes` with the transform above it. */
const placedPaths = (nodes: readonly SvgNode[], ctm: Affine = identity()): { node: SvgPathNode; ctm: Affine }[] =>
  nodes.flatMap((n) => (n.kind === 'group' ? placedPaths(n.children, n.transform ? multiply(ctm, n.transform) : ctm)
    : n.kind === 'path' ? [{ node: n, ctm }] : []));
const AT_ORIGIN = { viewBox: { x: 0, y: 0, width: 100, height: 100 } };

describe('writeLottie', () => {
  it('writes one shape layer per path, the last drawn first, on a canvas the size of the drawing', () => {
    const anim = writeLottie([path('a', 'M10 10 L50 10'), path('b', 'M10 10 L10 40')], clipOf({}, { duration: 1000 }));
    expect(anim).toMatchObject({ v: '5.12.0', fr: 60, ip: 0, op: 60, w: 41, h: 31 });
    expect(anim.layers.map((l) => [l.nm, l.ty, l.ip, l.op])).toEqual([['b', 4, 0, 60], ['a', 4, 0, 60]]);
    expect(anim.layers[0].ks.p.k).toEqual([-9, -9]);
  });

  it('writes a square as one closed path of four vertices, its stroke and its group transform', () => {
    const anim = writeLottie([path('sq', 'M0 0 L10 0 L10 10 L0 10 Z', { fill: { kind: 'solid', color: '#0000ff', opacity: 0.5 } } as Partial<SvgNode>)], clipOf({}));
    const [group] = anim.layers[0].shapes;
    expect(group.it.map((i) => i.ty)).toEqual(['sh', 'st', 'fl', 'tr']);
    const [sh] = itemsOf(group, 'sh');
    expect(sh).toMatchObject({ ks: { a: 0, k: { c: true } } });
    expect((sh as { ks: { k: { v: unknown[] } } }).ks.k.v).toHaveLength(4);
    expect(itemsOf(group, 'st')[0]).toMatchObject({ c: { a: 0, k: [1, 0, 0, 1] }, o: { a: 0, k: 100 }, w: { a: 0, k: 2 }, lc: 1, lj: 1 });
    expect(itemsOf(group, 'fl')[0]).toMatchObject({ c: { a: 0, k: [0, 0, 1, 1] }, o: { a: 0, k: 50 }, r: 1 });
  });

  it('writes an open polyline as an open path', () => {
    const [group] = writeLottie([path('a', 'M0 0 L10 0 L10 10')], clipOf({})).layers[0].shapes;
    expect(itemsOf(group, 'sh')[0]).toMatchObject({ ks: { k: { c: false } } });
  });

  it('writes a letter with a counter as two paths in one group', () => {
    const anim = writeLottie([path('o', 'M0 0 L30 0 L30 30 L0 30 Z M10 10 L10 20 L20 20 L20 10 Z')], clipOf({}));
    expect(anim.layers[0].shapes).toHaveLength(1);
    expect(itemsOf(anim.layers[0].shapes[0], 'sh')).toHaveLength(2);
  });

  it('writes trim keys as a tm item in percent, trimming as one, eased by each key\'s easing', () => {
    const anim = writeLottie([path('a')], clipOf({
      'a.trim.start': [{ t: 0, value: 0.2 }],
      'a.trim.end': [{ t: 0, value: 0.2 }, { t: 1000, value: 0.6, easing: { bezier: [0.4, 0, 0.2, 1] } }],
    }));
    const tm = itemsOf(anim.layers[0].shapes[0], 'tm')[0] as LottieTrim;
    expect(tm).toMatchObject({ m: 2, s: { a: 0, k: 20 }, o: { a: 0, k: 0 } });
    expect(tm.e).toEqual({
      a: 1,
      k: [{ t: 0, s: [20], o: { x: [0.4], y: [0] }, i: { x: [0.2], y: [1] } }, { t: 60, s: [60] }],
    });
  });

  it('writes a jump, two keys at one time, as a hold keyframe', () => {
    const anim = writeLottie([path('a')], clipOf({
      'a.opacity': [{ t: 0, value: 0 }, { t: 500, value: 0 }, { t: 500, value: 1 }, { t: 1000, value: 1 }],
    }));
    expect(anim.layers[0].ks.o.k).toEqual([
      { t: 0, s: [0], o: { x: [0], y: [0] }, i: { x: [1], y: [1] } },
      { t: 30, s: [0], h: 1 },
      { t: 30, s: [100], o: { x: [0], y: [0] }, i: { x: [1], y: [1] } },
      { t: 60, s: [100] },
    ]);
  });

  it('writes a single end step as a hold, and inserts keyframes for an easing Lottie has no form for', () => {
    const anim = writeLottie([path('a'), path('b')], clipOf({
      'a.opacity': [{ t: 0, value: 0 }, { t: 1000, value: 1, easing: { steps: 1 } }],
      'b.opacity': [{ t: 0, value: 0 }, { t: 1000, value: 1, easing: { linear: [0, [0.8, 0.5], 1] } }],
    }));
    const [b, a] = anim.layers;
    expect(a.ks.o.k).toEqual([{ t: 0, s: [0], h: 1 }, { t: 60, s: [100] }]);
    expect((b.ks.o.k as { t: number; s: number[] }[]).map((k) => [k.t, k.s[0]])).toEqual([[0, 0], [30, 80], [60, 100]]);
  });

  it('writes a bounce as a key at each contact and peak, each with quad tangents', () => {
    const anim = writeLottie([path('a')], clipOf({ 'a.opacity': [{ t: 0, value: 0 }, { t: 1100, value: 1, easing: 'easeOutBounce' }] }));
    const k = anim.layers[0].ks.o.k as { t: number; s: number[]; o?: { y: number[] }; i?: { y: number[] } }[];
    expect(k.map((f) => [f.t, f.s[0]])).toEqual([[0, 0], [24, 100], [36, 75], [48, 100], [54, 93.75], [60, 100], [63, 98.4375], [66, 100]]);
    expect(k.slice(0, -1).map((f) => [f.o!.y[0], f.i!.y[0]])).toEqual(Array.from({ length: 7 }, (_, i) => (i % 2 === 0 ? [0, 0.3333] : [0.6667, 1])));
  });

  it('converts key times to frames at the given fps', () => {
    const anim = writeLottie([path('a')], clipOf({ 'a.opacity': [{ t: 0, value: 0 }, { t: 500, value: 1 }] }), { fps: 30 });
    expect(anim).toMatchObject({ fr: 30, op: 15 });
    expect((anim.layers[0].ks.o.k as { t: number }[]).map((k) => k.t)).toEqual([0, 15]);
  });

  it('moves a copy of a node by the node\'s tracks', () => {
    const warnings: string[] = [];
    const copy = path('a-copy1', 'M0 10 L50 10', { copyOf: 'a' } as Partial<SvgNode>);
    const anim = writeLottie([path('a'), copy], clipOf({ 'a.opacity': [{ t: 0, value: 0 }, { t: 1000, value: 1 }] }), { onWarn: (m) => warnings.push(m) });
    expect(warnings).toEqual([]);
    expect(anim.layers.map((l) => [l.nm, l.ks.o.a])).toEqual([['a-copy1', 1], ['a', 1]]);
  });

  it('warns once for an id no node has, and skips its tracks', () => {
    const warnings: string[] = [];
    const anim = writeLottie([path('a')], clipOf({
      'zz.opacity': [{ t: 0, value: 0 }, { t: 1000, value: 1 }], 'zz.trim.end': [{ t: 0, value: 0 }, { t: 1000, value: 1 }],
    }), { onWarn: (m) => warnings.push(m) });
    expect(warnings).toEqual(['the clip moves #zz, which no node has; its tracks are skipped']);
    expect(anim.layers[0].ks.o).toEqual({ a: 0, k: 100 });
  });

  it('warns that a clip which does not loop will, as Lottie players loop by default', () => {
    const warnings: string[] = [];
    writeLottie([path('a')], clipOf({}, { loop: false }), { onWarn: (m) => warnings.push(m) });
    expect(warnings).toEqual(['the clip plays once, but Lottie has no field for how often an animation plays and players loop by default']);
  });

  it('skips a gradient paint with a warning', () => {
    const warnings: string[] = [];
    const node = path('g', 'M0 0 L10 0 L10 10 Z', { fill: { kind: 'gradient', paint: {} } } as Partial<SvgNode>);
    const [group] = writeLottie([node], clipOf({}), { onWarn: (m) => warnings.push(m) }).layers[0].shapes;
    expect(itemsOf(group, 'fl')).toEqual([]);
    expect(warnings).toEqual(['#g has a gradient fill, which this writer does not write; it is skipped']);
  });

  it('bakes a group\'s transform into the geometry and its opacity into the layer\'s', () => {
    const group = { kind: 'group', opacity: 0.5, transform: [1, 0, 0, 1, 5, 0], children: [path('a', 'M0 0 L10 0')] } as SvgNode;
    const [layer] = writeLottie([group], clipOf({ 'a.opacity': [{ t: 0, value: 1 }, { t: 1000, value: 0 }] })).layers;
    expect(itemsOf(layer.shapes[0], 'sh')[0]).toMatchObject({ ks: { k: { v: [[5, 0], [15, 0]] } } });
    expect((layer.ks.o.k as { s: number[] }[]).map((k) => k.s[0])).toEqual([50, 0]);
  });

  it('trims a path with a counter as one: both paths in one group, then a tm laying them end to end', () => {
    const anim = writeLottie([path('o', 'M0 0 L30 0 L30 30 L0 30 Z M10 10 L10 20 L20 20 L20 10 Z')], clipOf({
      'o.trim.end': [{ t: 0, value: 0 }, { t: 1000, value: 1 }],
    }));
    const [group, ...rest] = anim.layers[0].shapes;
    expect(rest).toEqual([]);
    expect(group.it.map((i) => i.ty)).toEqual(['sh', 'sh', 'st', 'tm', 'tr']);
    expect(itemsOf(group, 'tm')[0]).toMatchObject({ m: 2 });
  });

  it('keeps a trim off the fill, as SVG trims only the stroke', () => {
    const node = path('a', 'M0 0 L10 0 L10 10 Z', { fill: { kind: 'solid', color: '#000' } } as Partial<SvgNode>);
    const shapes = writeLottie([node], clipOf({ 'a.trim.end': [{ t: 0, value: 0 }, { t: 1000, value: 1 }] })).layers[0].shapes;
    expect(shapes.map((g) => g.it.map((i) => i.ty))).toEqual([['sh', 'st', 'tm', 'tr'], ['sh', 'fl', 'tr']]);
  });

  it("rests an edge with no track at the stroke's own trim, and writes a trim with no tracks as it stands", () => {
    const own = (id: string) => path(id, 'M0 0 L40 0', { stroke: { paint: { kind: 'solid', color: '#ff0000' }, width: 2, trim: { start: 0.25, end: 0.75 } } } as Partial<SvgNode>);
    const warnings: string[] = [];
    const [b, a] = writeLottie([own('a'), own('b')], clipOf({ 'a.trim.end': [{ t: 0, value: 0.5 }, { t: 1000, value: 1 }] }), { onWarn: (m) => warnings.push(m) }).layers;
    expect(itemsOf(a.shapes[0], 'tm')[0]).toMatchObject({ s: { a: 0, k: 25 }, e: { a: 1 } });
    expect(itemsOf(b.shapes[0], 'tm')[0]).toMatchObject({ s: { a: 0, k: 25 }, e: { a: 0, k: 75 } });
    expect(warnings).toEqual([]);
  });

  it('writes a trim that never moves and whose start passes its end as s = e, which Lottie draws as nothing', () => {
    const trimmed = (id: string, trim: { start: number; end: number }) =>
      path(id, 'M0 0 L40 0', { stroke: { paint: { kind: 'solid', color: '#ff0000' }, width: 2, trim } } as Partial<SvgNode>);
    const warnings: string[] = [];
    const [b, a] = writeLottie([trimmed('a', { start: 0.75, end: 0.25 }), trimmed('b', { start: 0, end: 0.5 })], clipOf({
      'b.trim.start': [{ t: 0, value: 0.9 }],
    }), { onWarn: (m) => warnings.push(m) }).layers;
    expect(itemsOf(a.shapes[0], 'tm')[0]).toMatchObject({ s: { a: 0, k: 25 }, e: { a: 0, k: 25 } });
    expect(itemsOf(b.shapes[0], 'tm')[0]).toMatchObject({ s: { a: 0, k: 50 }, e: { a: 0, k: 50 } });
    expect(warnings).toEqual([]);
  });

  it('warns where moving trim edges cross at a frame Lottie draws, even between keys', () => {
    const own = path('a', 'M0 0 L40 0', { stroke: { paint: { kind: 'solid', color: '#ff0000' }, width: 2, trim: { start: 0.75, end: 1 } } } as Partial<SvgNode>);
    const cases: Record<string, [SvgNode, Record<string, ClipKey[]>]> = {
      'an own start above a tracked end': [own, { 'a.trim.end': [{ t: 0, value: 0 }, { t: 1000, value: 1 }] }],
      'an end that dips below a held start mid-span': [path('a'), {
        'a.trim.start': [{ t: 0, value: 0.45 }],
        'a.trim.end': [{ t: 0, value: 0.5 }, { t: 1000, value: 0.6, easing: { bezier: [0.5, -3, 0.5, 1] } }],
      }],
      'edges that never cross': [path('a'), {
        'a.trim.start': [{ t: 0, value: 0.2 }],
        'a.trim.end': [{ t: 0, value: 0.2 }, { t: 1000, value: 0.6 }],
      }],
      'a start that eases ahead of its end inside one frame': [path('a'), {
        'a.trim.start': [{ t: 101, value: 0.2 }, { t: 110, value: 0.6, easing: { bezier: [0, 1, 0, 1] } }],
        'a.trim.end': [{ t: 101, value: 0.2 }, { t: 110, value: 0.6 }],
      }],
    };
    const warned = Object.entries(cases).map(([name, [node, tracks]]) => {
      const warnings: string[] = [];
      writeLottie([node], clipOf(tracks), { onWarn: (m) => warnings.push(m) });
      return [name, warnings];
    });
    const crossing = ["#a's trim start passes its end while it plays; Lottie draws the span between them there, where SVG draws nothing"];
    expect(warned).toEqual([
      ['an own start above a tracked end', crossing],
      ['an end that dips below a held start mid-span', crossing],
      ['edges that never cross', []],
      ['a start that eases ahead of its end inside one frame', crossing],
    ]);
  });

  it('trims a path under an uneven scale where SVG does, along its own geometry', () => {
    const group = { kind: 'group', transform: [1, 0, 0, 10, 0, 0], children: [path('a', 'M0 0 L10 0 L10 10')] } as SvgNode;
    const back = readLottie(writeLottie([group], clipOf({ 'a.trim.end': [{ t: 0, value: 0.5 }, { t: 1000, value: 1 }] }), AT_ORIGIN));
    const [{ node, ctm }] = placedPaths(back.nodes);
    const end = back.clip.tracks.find((t) => t.kind === 'sampled' && t.target?.endsWith('.trim.end'));
    const at = pointAlongPath(node.path, (end as { keys: ClipKey[] }).keys[0].value as number)!.point;
    // Half of the path as drawn is its first leg, which ends at the corner.
    expect(transformPoint(ctm, at.x, at.y).map((v) => Number(v.toFixed(6)))).toEqual([10, 0]);
  });

  it('places a path under a skew where its transform puts it, and strokes it as the transform scales', () => {
    const transform = [2, 0.5, 1, 3, 7, 11] as Affine;
    const group = { kind: 'group', transform, children: [path('a', 'M0 0 L10 0 L10 10')] } as SvgNode;
    const anim = writeLottie([group], clipOf({}), AT_ORIGIN);
    const [{ node, ctm }] = placedPaths(readLottie(anim).nodes);
    const drawn = (n: SvgPathNode, m: Affine) => [0, 0.5, 1].map((f) => {
      const p = pointAlongPath(n.path, f)!.point;
      return transformPoint(m, p.x, p.y).map((v) => Number(v.toFixed(6)));
    });
    expect(drawn(node, ctm)).toEqual(drawn(path('a', 'M0 0 L10 0 L10 10') as SvgPathNode, transform));
    expect(itemsOf(anim.layers[0].shapes[0], 'st')[0]).toMatchObject({ w: { a: 0, k: 2 } });
  });

  it('scales a stroke\'s width by a group transform baked into the path', () => {
    const group = { kind: 'group', transform: [2, 0, 0, 2, 0, 0], children: [path('a')] } as SvgNode;
    const [layer] = writeLottie([group], clipOf({})).layers;
    expect(itemsOf(layer.shapes[0], 'st')[0]).toMatchObject({ w: { a: 0, k: 4 } });
  });

  it('writes a path scaled unevenly in its own coordinates, its group carrying the scale its stroke follows', () => {
    const warnings: string[] = [];
    const group = { kind: 'group', transform: [2, 0, 0, 8, 0, 0], children: [path('a')] } as SvgNode;
    const [layer] = writeLottie([group], clipOf({}), { onWarn: (m) => warnings.push(m) }).layers;
    expect(itemsOf(layer.shapes[0], 'st')[0]).toMatchObject({ w: { a: 0, k: 2 } });
    expect(itemsOf(layer.shapes[0], 'tr')[0]).toMatchObject({ s: { a: 0, k: [200, 800] } });
    expect(warnings).toEqual([]);
  });

  it("writes a path's frame as its group's transform, its stroke in the frame", () => {
    // A path parseSvg read under scale(2 8): its geometry and mean-width stroke in the document, its frame kept.
    const framed = path('a', 'M0 0 L100 0', { frame: [2, 0, 0, 8, 0, 0], stroke: { paint: { kind: 'solid', color: '#ff0000' }, width: 8 } } as Partial<SvgNode>);
    const [layer] = writeLottie([framed], clipOf({})).layers;
    expect(itemsOf(layer.shapes[0], 'st')[0]).toMatchObject({ w: { a: 0, k: 2 } });
    expect(itemsOf(layer.shapes[0], 'tr')[0]).toMatchObject({ s: { a: 0, k: [200, 800] } });
  });

  it('keeps a non-scaling stroke\'s width under an even scale, and its mean under an uneven one, warning that it will scale', () => {
    const node = path('a', 'M0 0 L50 0', { stroke: { paint: { kind: 'solid', color: '#ff0000' }, width: { px: 3 } } } as Partial<SvgNode>);
    const written = (transform: Affine) => {
      const warnings: string[] = [];
      const [layer] = writeLottie([{ kind: 'group', transform, children: [node] } as SvgNode], clipOf({}), { onWarn: (m) => warnings.push(m) }).layers;
      return { w: (itemsOf(layer.shapes[0], 'st')[0] as { w: { k: number } }).w.k, warnings };
    };
    const scales = "#a's stroke keeps its width on screen, which a Lottie stroke cannot; it is written as a width that scales with the animation";
    expect(written([2, 0, 0, 2, 0, 0])).toEqual({ w: 3, warnings: [scales] });
    expect(written([2, 0, 0, 8, 0, 0])).toEqual({ w: 0.75, warnings: [
      scales, "#a's stroke keeps its width on screen under an uneven scale; it is written at the mean scale, which its group scales unevenly",
    ] });
  });

  it("warns that a group's opacity reaches each of its paths alone", () => {
    const warnings: string[] = [];
    const group = { kind: 'group', opacity: 0.5, children: [path('a'), path('b')] } as SvgNode;
    writeLottie([group], clipOf({}), { onWarn: (m) => warnings.push(m) });
    expect(warnings).toEqual(["a group's opacity is applied to each path in it, so where they overlap they show through each other"]);
  });

  it("warns that a group's clip path is not written", () => {
    const warnings: string[] = [];
    const group = { kind: 'group', clip: { kind: 'rect', x: 0, y: 0, width: 10, height: 10 }, children: [path('a')] } as SvgNode;
    expect(writeLottie([group], clipOf({}), { onWarn: (m) => warnings.push(m) }).layers).toHaveLength(1);
    expect(warnings).toEqual(["a group's clip path has no Lottie form here; its content is written unclipped"]);
  });

  it('warns for, and skips, trim tracks on a path with no stroke', () => {
    const warnings: string[] = [];
    const node = path('a', 'M0 0 L10 0 L10 10 Z', { stroke: undefined, fill: { kind: 'solid', color: '#000' } } as Partial<SvgNode>);
    const shapes = writeLottie([node], clipOf({ 'a.trim.end': [{ t: 0, value: 0 }, { t: 1000, value: 1 }] }), { onWarn: (m) => warnings.push(m) }).layers[0].shapes;
    expect(shapes.map((g) => g.it.map((i) => i.ty))).toEqual([['sh', 'fl', 'tr']]);
    expect(warnings).toEqual(["#a's trim tracks move a stroke it does not have; they are skipped"]);
  });

  it('warns for, and skips, a property Lottie cannot key', () => {
    const warnings: string[] = [];
    writeLottie([path('a')], clipOf({ 'a.stroke-width': [{ t: 0, value: 1 }, { t: 1000, value: 2 }] }), { onWarn: (m) => warnings.push(m) });
    expect(warnings).toEqual(['a.stroke-width moves stroke-width, which Lottie cannot animate on a path; it is skipped']);
  });

  it('skips trim tracks with a stroke it does not write, saying so', () => {
    const warnings: string[] = [];
    const paint = { kind: 'gradient', paint: { kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 1, y: 0 }, stops: [], units: 'world' } };
    writeLottie([path('a', 'M0 0 L10 0 L10 10 Z', { stroke: { paint, width: 2 } } as Partial<SvgNode>)], clipOf({ 'a.trim.end': [{ t: 0, value: 0 }, { t: 1000, value: 1 }] }), { onWarn: (m) => warnings.push(m) });
    expect(warnings).toContain("#a's trim tracks move a stroke this writer does not write; they are skipped");
  });

  it('writes no layer for a path its transform flattens, whatever its stroke', () => {
    const under = (transform: Affine, width: number | { px: number }): SvgNode =>
      ({ kind: 'group', transform, children: [path('a', 'M0 0 L10 0 L10 10 Z', { stroke: { paint: { kind: 'solid', color: '#ff0000' }, width } } as Partial<SvgNode>)] });
    for (const transform of [[0, 0, 0, 1, 0, 0], [0, 0, 0, 0, 5, 5]] as Affine[]) {
      for (const width of [2, { px: 2 }]) expect(writeLottie([under(transform, width)], clipOf({}), AT_ORIGIN).layers).toEqual([]);
    }
  });

  it('keys a trim paced by anchor where it is along the path\'s length', () => {
    const anchored = path('a', 'M0 0 L10 0 L100 0', { stroke: { paint: { kind: 'solid', color: '#ff0000' }, width: 2, trim: { pace: 'anchor' } } } as Partial<SvgNode>);
    const [layer] = writeLottie([anchored], clipOf({ 'a.trim.end': [{ t: 0, value: 0 }, { t: 1000, value: 0.5 }] })).layers;
    expect((itemsOf(layer.shapes[0], 'tm')[0] as LottieTrim).e).toMatchObject({ k: [{ t: 0, s: [0] }, { t: 60, s: [10] }] });
  });

  it('sizes the canvas to what it writes, which no group clips', () => {
    const box = path('a', 'M0 0 L100 0 L100 100 L0 100 Z', { stroke: undefined, fill: { kind: 'solid', color: '#ff0000' } } as Partial<SvgNode>);
    const clipped = (x: number, ...children: SvgNode[]): SvgNode => ({ kind: 'group', clip: { kind: 'rect', x, y: 0, width: 25, height: 25 }, children });
    for (const nodes of [[clipped(0, box)], [clipped(0, clipped(10, box))], [clipped(500, box)]]) {
      expect(writeLottie(nodes, clipOf({}))).toMatchObject({ w: 100, h: 100 });
    }
  });

  it('frames the canvas by the viewBox it is given', () => {
    const anim = writeLottie([path('a', 'M10 10 L50 10')], clipOf({}), { viewBox: { x: 0, y: 0, width: 100, height: 50 } });
    expect(anim).toMatchObject({ w: 100, h: 50 });
    expect(anim.layers[0].ks.p.k).toEqual([-0, -0]);
  });
});
