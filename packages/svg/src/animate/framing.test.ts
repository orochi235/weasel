import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { registerFont } from '@weasel-js/font';
import { _resetFontRegistryForTests } from '@weasel-js/font/test-seams';
import { _resetLayoutCacheForTests } from '@weasel-js/text/test-seams';
import type { Clip, ClipKey } from '@weasel-js/animator';
import { pathFromD } from '@weasel-js/core';
import { layoutTextPose, type TextPoseLayout } from '@weasel-js/text';
import type { SvgNode, SvgPathNode, SvgTextNode } from '../types';
import { serializeSvg } from '../write/serialize';
import { serializeCssAnimatedSvg } from './css';
import { serializeSmilAnimatedSvg } from './smil';

const black = { kind: 'solid', color: '#000000' } as const;
const none = { kind: 'none' } as const;
const path = (d: string, extra: Partial<SvgPathNode> = {}): SvgPathNode => ({ kind: 'path', id: 'a', path: pathFromD(d), fill: black, ...extra });
const text = (extra: Partial<SvgTextNode> = {}): SvgTextNode => ({
  kind: 'text', id: 'a', x: 0, y: 0, width: 40, height: 20, text: 'Hi', style: { fontSize: 16 }, fill: { paint: black }, ...extra,
});
const clipOf = (tracks: Record<string, ClipKey[]>): Clip => ({
  version: 1, duration: 1000, tracks: Object.entries(tracks).map(([target, keys]) => ({ kind: 'sampled', target, keys })),
});
const to = (from: ClipKey['value'], value: ClipKey['value'], easing?: ClipKey['easing']): ClipKey[] => [{ t: 0, value: from }, { t: 1000, value, easing }];
const boxOf = (svg: string) => {
  const [x, y, w, h] = /viewBox="([^"]*)"/.exec(svg)![1]!.split(' ').map(Number) as [number, number, number, number];
  return { left: x, top: y, right: x + w, bottom: y + h };
};
/** The frame of `nodes` played by `tracks`, which both writers give alike. */
function framed(nodes: SvgNode[], tracks: Record<string, ClipKey[]>, opts = {}) {
  const css = boxOf(serializeCssAnimatedSvg(nodes, clipOf(tracks), opts));
  expect(boxOf(serializeSmilAnimatedSvg(nodes, clipOf(tracks), opts))).toEqual(css);
  return css;
}
const box = (left: number, top: number, right: number, bottom: number) => ({ left, top, right, bottom });
const SQUARE = 'M0 0L10 0L10 10L0 10Z';
const LINE: Partial<SvgPathNode> = { fill: none, stroke: { paint: black, width: 2 } };

describe('the frame of an animated document', () => {
  it('holds path data at rest and at every key', () => {
    expect(framed([path(SQUARE)], { 'a.d': [{ t: 0, value: SQUARE }, { t: 500, value: 'M-20 0L10 0L10 10L-20 10Z' }, { t: 1000, value: 'M0 0L10 0L10 50L0 50Z' }] }))
      .toEqual(box(-20, 0, 10, 50));
  });

  it('holds what an easing overshoots to', () => {
    const out = framed([path(SQUARE)], { 'a.d': to(SQUARE, 'M0 0L110 0L110 10L0 10Z', { bezier: [0.5, 0, 0.5, 2] }) });
    expect(out.right).toBeGreaterThan(115);
    expect(framed([path(SQUARE)], { 'a.d': to(SQUARE, 'M0 0L110 0L110 10L0 10Z', 'easeInOutCubic') }).right).toBe(110);
  });

  it('holds an arc between two keys whose own arcs stay inside', () => {
    const out = framed([path('M0 0A50 5 0 0 1 100 0Z')], { 'a.d': to('M0 0A50 5 0 0 1 100 0Z', 'M0 0A50 5 180 0 1 100 0Z') });
    expect(out.top).toBeLessThan(-30);
  });

  it('holds the widest stroke, a sharper join, and a longer cap', () => {
    expect(framed([path('M0 0L10 0', LINE)], { 'a.stroke-width': to(2, 8) })).toEqual(box(0, -4, 10, 4));
    expect(framed([path('M0 0L10 0', LINE)], { 'a.stroke-width': to(2, 8), 'a.stroke-linecap': to('butt', 'square') })).toEqual(box(-4, -4, 14, 4));
    const spike = path('M0 0L20 2L0 4', { fill: none, stroke: { paint: black, width: 2, join: 'bevel', miterLimit: 1 } });
    const still = framed([spike], { 'a.opacity': to(0, 1) }).right;
    expect(framed([spike], { 'a.stroke-linejoin': to('bevel', 'miter'), 'a.stroke-miterlimit': to(1, 20) }).right).toBeGreaterThan(still + 5);
  });

  it('holds ink along a path when its dash pattern or offset changes', () => {
    const dashed = path('M0 0L50 0', { fill: none, stroke: { paint: black, width: 4, dash: [5, 100] } });
    expect(framed([dashed], { 'a.stroke-dasharray': to([5, 100], 'none') })).toEqual(box(0, -2, 50, 2));
    expect(framed([dashed], { 'a.stroke-dashoffset': to(0, -45) })).toEqual(box(0, -2, 50, 2));
  });

  it('resolves animated stroke widths against the path’s animated font size', () => {
    expect(framed([path('M0 0L10 0', LINE)], { 'a.font-size': to(16, 40), 'a.stroke-width': to('1em', '2em') }))
      .toEqual(box(0, -40, 10, 40));
  });

  it('holds additive stroke lengths in CSS', () => {
    const clip: Clip = { version: 1, duration: 1000, tracks: [
      { kind: 'sampled', target: 'a.stroke-width', composite: 'add', keys: to('0px', '8px') },
    ] };
    expect(boxOf(serializeCssAnimatedSvg([path('M0 0L10 0', LINE)], clip))).toEqual(box(0, -5, 10, 5));
  });

  it('counts nonbreaking spaces when no face measures the text', () => {
    expect(framed([text({ text: '10 kg' })], { 'a.word-spacing': to(0, 40) }).right).toBe(80);
  });

  it('frames text animated from zero size using a positive measurement', () => {
    const node = text({ style: { fontSize: 0 } });
    expect(framed([node], { 'a.font-size': to(0, 48) })).toEqual(framed([text()], { 'a.font-size': to(16, 48) }));
  });

  it('frames run sizing and tracking from their own advances', () => {
    const layoutFor = (advance: number) => () => ({
      x: 0, y: 0, laid: { bounds: { width: advance * 2, height: 16 }, lines: [{
        x0: 0, x1: advance * 2, y0: 0, y1: 16, baselineY: 12, srcEnd: 2,
        cells: [{ srcIndex: 0, x: 0, advance }, { srcIndex: 1, x: advance, advance }],
      }] },
    }) as unknown as TextPoseLayout;
    const grow = { 'a.font-size': to(16, 32) };
    expect.soft(framed([text({ width: 20, runs: [{ text: 'Hi', fontSize: 16 }] })], grow, { textLayout: layoutFor(10) }))
      .toEqual(box(0, 0, 20, 20));
    expect.soft(framed([text({ width: 20, runs: [{ text: 'H', fontSize: 16 }, { text: 'i' }] })], grow, { textLayout: layoutFor(10) }).right)
      .toBe(30);
    expect.soft(framed([text({ width: 16, runs: [{ text: 'Hi', letterSpacing: -2 }] })], grow, { textLayout: layoutFor(8) }).right)
      .toBe(36);
    const track = { 'a.letter-spacing': to(0, -24) };
    for (const [align, expected] of [
      ['left', box(-28, 0, 20, 20)], ['center', box(-4, 0, 34, 20)], ['right', box(0, 0, 58, 20)],
    ] as const) {
      expect.soft(framed([text({ width: 20, style: { fontSize: 16, align } })], track, { textLayout: layoutFor(10) })).toEqual(expected);
    }
  });

  it('remeasures animated faces on the lines and baselines written at rest', async () => {
    const metrics = JSON.parse(readFileSync(resolve(import.meta.dirname, '../../../../assets/fonts/inter/inter.json'), 'utf8'));
    vi.stubGlobal('fetch', vi.fn(async (url: string) => ({
      ok: true,
      json: async () => ({
        ...metrics, chars: metrics.chars.map((glyph: { xadvance: number }) => ({
          ...glyph, xadvance: glyph.xadvance * (url.includes('wide') ? 4 : 1),
        })),
      }),
      blob: async () => new Blob(['PNG']),
    })));
    vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ width: 512, height: 256, close: vi.fn() }));
    try {
      await registerFont('audit-narrow', { weight: 400 }, '/narrow.json', '/narrow.png');
      await registerFont('audit-wide', { weight: 400 }, '/wide.json', '/wide.png');
      await registerFont('audit-narrow', { weight: 700 }, '/wide.json', '/wide.png');
      const node = text({ text: 'HH HH', width: 30, height: 1, style: { fontFamily: 'audit-narrow', fontSize: 16, wrap: true } });
      const layout = layoutTextPose(node);
      expect(layout.laid.lines).toHaveLength(2);
      const opts = { textLayout: () => layout };
      const family = to('audit-narrow', 'audit-wide');
      const resized = framed([node], { 'a.font-family': family }, opts);
      expect(resized.right).toBeGreaterThan(70);
      expect(resized.right).toBeLessThan(125);
      expect(framed([node], { 'a.font-weight': to(400, 700) }, opts).right).toBeGreaterThan(70);
      const inherited = { ...node, style: { fontSize: 16, wrap: true } };
      const group: SvgNode = { kind: 'group', id: 'g', children: [inherited] };
      expect(framed([group], { 'g.font-family': family }, opts).right).toBeGreaterThan(70);
      expect(serializeCssAnimatedSvg([group], clipOf({ 'g.font-family': family }), opts)).not.toMatch(/<text[^>]*font-family=/);
      expect(framed([{ ...group, children: [node] }], { 'g.font-family': family }, opts).right).toBe(30);
    } finally {
      vi.unstubAllGlobals();
      _resetFontRegistryForTests();
      _resetLayoutCacheForTests();
    }
  });

  it('holds a stroke that a track paints, and one its group\'s track widens', () => {
    expect(framed([path(SQUARE)], { 'a.stroke': to('none', '#ff0000'), 'a.stroke-width': to(1, 4) })).toEqual(box(-2, -2, 12, 12));
    expect(framed([path(SQUARE)], { 'a.stroke-width': to(1, 4) })).toEqual(box(0, 0, 10, 10));
    const stroke = { paint: black, width: 2 };
    const group = (inherits?: SvgPathNode['inherits']): SvgNode => ({ kind: 'group', id: 'g', stroke, children: [path('M0 0L10 0', { ...LINE, inherits })] });
    expect(framed([group({ stroke: true })], { 'g.stroke-width': to(2, 8) })).toEqual(box(0, -4, 10, 4));
    expect(framed([group()], { 'g.stroke-width': to(2, 8) })).toEqual(box(0, -1, 10, 1));
  });

  it('holds a morph in the path\'s own turn and frame, and in its group\'s transform and clip', () => {
    const long = { 'a.d': to(SQUARE, 'M0 0L30 0L30 10L0 10Z') };
    const turned = framed([path(SQUARE, { rotation: Math.PI / 2 })], long);
    expect([turned.left, turned.top, turned.right, turned.bottom].map(Math.round)).toEqual([0, 0, 10, 30]);
    // Its key is in the frame, which stretches it to twice as wide.
    const stretched = path('M0 0L20 0L20 10L0 10Z', { frame: [2, 0, 0, 1, 0, 0], fill: none, stroke: { paint: black, width: 2, join: 'round' } });
    expect(framed([stretched], long).right).toBeCloseTo(60 + Math.SQRT2, 3);
    const group: SvgNode = { kind: 'group', transform: [2, 0, 0, 2, 5, 0], clip: pathFromD('M0 0L20 0L20 20L0 20Z'), children: [path(SQUARE)] };
    expect(framed([group], long)).toEqual(box(5, 0, 45, 20));
  });

  it('holds a miter that forms between two keys that bevel', () => {
    const stroke = { paint: black, width: 10 };
    const morph = { 'a.d': to('M80 14L100 0L80 26', 'M80 -26L100 0L80 -14') };
    // Halfway, M80 -6 L100 0 L80 6 miters to x ≈ 117.4 under the default limit of 4.
    expect(framed([path('M80 14L100 0L80 26', { fill: none, stroke })], morph).right).toBeGreaterThanOrEqual(117.4);
    expect(framed([path('M80 14L100 0L80 26', { fill: none, stroke: { ...stroke, join: 'round' } })], morph).right).toBeLessThan(110);
  });

  it('holds a stroke widened by a track that adds onto its width', () => {
    const tracks = (composite?: 'add'): Clip => ({ version: 1, duration: 1000, tracks: [
      { kind: 'sampled', target: 'a.stroke-width', ...(composite ? { composite } : {}), keys: to(0, 6) },
    ] });
    const frameOf = (clip: Clip) => boxOf(serializeCssAnimatedSvg([path('M0 0L10 0', LINE)], clip));
    // Onto its own width of 2, adding 6 makes 8.
    expect(frameOf(tracks('add'))).toEqual(box(0, -4, 10, 4));
    expect(frameOf(tracks())).toEqual(box(0, -3, 10, 3));
  });

  it('holds a hidden node only where a track shows it', () => {
    const nodes = [path(SQUARE), path('M50 50L60 50L60 60Z', { id: 'b', hidden: true })];
    expect(framed(nodes, { 'b.display': to('none', 'inline') })).toEqual(box(0, 0, 60, 60));
    expect(framed(nodes, { 'b.display': to('none', 'none') })).toEqual(box(0, 0, 10, 10));
    expect(framed(nodes, { 'b.visibility': to('hidden', 'visible') })).toEqual(box(0, 0, 10, 10));
  });

  it('holds text at its largest, growing from the edge it is anchored to', () => {
    const grow = { 'a.font-size': to(16, 64) };
    const left = framed([text()], grow);
    expect([left.left, left.top]).toEqual([0, 0]);
    expect(left.right).toBeGreaterThan(50);
    expect(left.bottom).toBeGreaterThan(60);
    const right = framed([text({ style: { fontSize: 16, align: 'right' } })], grow);
    expect(right.right).toBe(40);
    expect(right.left).toBeLessThan(-10);
    expect(framed([text()], { 'a.letter-spacing': to(0, 30) }).right).toBeGreaterThan(60);
  });

  it('holds text grown by relative lengths as by the sizes they resolve to', () => {
    expect(framed([text()], { 'a.font-size': to('1em', '3em') })).toEqual(framed([text()], { 'a.font-size': to(16, 48) }));
    expect(framed([text()], { 'a.font-size': to('100%', 'larger') })).toEqual(framed([text()], { 'a.font-size': to(16, 19.2) }));
    expect(framed([text()], { 'a.letter-spacing': to('0em', '1em') })).toEqual(framed([text()], { 'a.letter-spacing': to(0, 16) }));
    const group: SvgNode = { kind: 'group', id: 'g', children: [text({ style: {} })] };
    expect(framed([group], { 'g.font-size': to('16px', '2em') })).toEqual(framed([group], { 'g.font-size': to(16, 32) }));
    expect(framed([path('M0 0L10 0', LINE)], { 'a.stroke-width': to('2px', '0.5em') })).toEqual(box(0, -4, 10, 4));
  });

  it('warns of a length in a unit it cannot resolve, and leaves it out of the frame', () => {
    const warnings: string[] = [];
    const out = serializeCssAnimatedSvg([text()], clipOf({ 'a.font-size': to('16px', '10vw') }), { onWarn: (m) => warnings.push(m) });
    expect(warnings).toEqual(['font-size "10vw" is in a unit the automatic viewBox cannot resolve; the frame leaves it out']);
    expect(boxOf(out)).toEqual(framed([text()], { 'a.font-size': to(16, 16) }));
  });

  it('holds laid-out text growing from its baseline, and never wrapped again', () => {
    const cells = [{ srcIndex: 0, x: 0, advance: 10 }, { srcIndex: 1, x: 10, advance: 10 }];
    const lines = [{ x0: 0, y0: 0, x1: 20, y1: 16, baselineY: 12, cells, srcEnd: 2, justified: false }];
    const textLayout = () => ({ x: 0, y: 0, laid: { lines, bounds: { width: 20, height: 16 } } }) as unknown as TextPoseLayout;
    const out = framed([text({ style: { fontSize: 16, wrap: true } })], { 'a.font-size': to(16, 64) }, { textLayout });
    expect(out).toEqual(box(0, -36, 80, 28));
    // A layout kept by the caller's own node reaches the copies framing measures in each state.
    const node = text({ style: { fontSize: 16, wrap: true } });
    const byNode = new Map([[node, textLayout()]]);
    expect(framed([node], { 'a.font-size': to(16, 64) }, { textLayout: (n: SvgTextNode) => byNode.get(n) })).toEqual(box(0, -36, 80, 28));
  });

  it('grows a line from the advances of its glyphs, its x, and its spacings in user units', () => {
    const laid = (text: string, cells: { srcIndex: number; x: number; advance: number }[], x1: number, justified = false) => () => ({
      x: 0, y: 0, laid: { lines: [{ x0: cells[0].x, y0: 0, x1, y1: 16, baselineY: 12, cells, srcEnd: text.length, justified }], bounds: { width: x1, height: 16 } },
    }) as unknown as TextPoseLayout;
    const even = (n: number, step: number, from = 0) => Array.from({ length: n }, (_, i) => ({ srcIndex: i, x: from + i * step, advance: step }));
    // Four glyphs advancing 12 each, tracked by -2: doubled, the advances are 96 and the tracking stays -8.
    const tight = text({ text: 'abcd', width: 30, style: { fontSize: 16, letterSpacing: -2 } });
    expect(framed([tight], { 'a.font-size': to(16, 32) }, { textLayout: laid('abcd', even(4, 10), 40) }).right).toBe(88);
    // Word spacing widens each space.
    const words = text({ text: 'a b', width: 10 });
    expect(framed([words], { 'a.word-spacing': to(0, 40) }, { textLayout: laid('a b', even(3, 10), 30) }).right).toBe(70);
    // A left-anchored line grows from its left, though it lies at its box's center.
    const centered = text({ text: 'abc', width: 40, style: { fontSize: 16, align: 'left' } });
    const mid = framed([centered], { 'a.font-size': to(16, 32) }, { textLayout: laid('abc', even(3, 12, 2), 38) });
    expect([mid.left, mid.right]).toEqual([0, 74]);
    // A justified line writes each word at its own x, from which it grows.
    const justified = text({ text: 'ab cd', width: 50, style: { fontSize: 16, align: 'justify' } });
    const cells = [0, 10, 20, 30, 40].map((x, i) => ({ srcIndex: i, x, advance: 10 }));
    const both = framed([justified], { 'a.font-size': to(16, 32) }, { textLayout: laid('ab cd', cells, 50, true) });
    expect(both.right).toBe(70);
  });

  it('is the box at rest where no track moves ink, and the one the caller gives where it gives one', () => {
    const nodes = [path('M0 0L10 0', LINE)];
    expect(framed(nodes, { 'a.opacity': to(0, 1) })).toEqual(boxOf(serializeSvg(nodes)));
    expect(framed(nodes, { 'a.stroke-width': to(2, 8) }, { viewBox: { x: 1, y: 2, width: 3, height: 4 } })).toEqual(box(1, 2, 4, 6));
  });
});
