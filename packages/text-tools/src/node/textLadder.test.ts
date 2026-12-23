/** `kit:text` drops its glyphs, then itself, as it shrinks on screen: the engine picks the rung. */
import { describe, expect, it } from 'vitest';
import { createLodState, createLodWalk, defaultDrawOne, type SceneNode as Node } from '@weasel-js/core';
import type { RectPose } from '@weasel-js/core';
import { withTextPainter } from '../testing/textPainter';
import { INHERIT, isSolidPaint, solidStroke, type SolidPaint } from '@weasel-js/paint';
import { DEFAULT_TEXT_FILL } from '@weasel-js/text';
import type { TextNodeData } from './textPainter';
import { paintGreekText } from './textLadder';

withTextPainter();

const node = {
  id: 't', kind: 'mark', layer: 'main', parent: null,
  pose: { x: 0, y: 0, width: 200, height: 60 },
  data: { text: 'Hello\nworld', style: { fontSize: 20 }, fill: DEFAULT_TEXT_FILL },
} as unknown as Node<TextNodeData, string, RectPose>;

const view = (s: number) => ({ x: 0, y: 0, scale: { x: s, y: s } });

/** The rung chosen at `scale`, and what `defaultDrawOne` draws for it. */
function drawnAt(scale: number) {
  const walk = createLodWalk<typeof node, RectPose>({ dpr: 1 });
  const pick = walk.pick(node, node.pose, view(scale));
  const cmds = defaultDrawOne(node, node.pose, view(scale), { rung: pick?.rung, pixelScale: scale });
  return { rung: pick?.rung, kinds: JSON.stringify(cmds).match(/"kind":"(text|path|group)"/g) ?? [] };
}

describe('kit:text ladder', () => {
  it('draws no lines below 3 px of font size, bars to 6, and glyphs from there', () => {
    expect(drawnAt(0.1)).toEqual({ rung: 'backdrop', kinds: [] });
    const greek = drawnAt(0.2);
    expect(greek.rung).toBe('greek');
    expect(greek.kinds).not.toContain('"kind":"text"');
    expect(greek.kinds.filter((k) => k === '"kind":"path"')).toHaveLength(2);
    const full = drawnAt(1);
    expect(full.rung).toBe('full');
    expect(full.kinds).toContain('"kind":"text"');
  });

  it('keeps a sticky note\'s background below 3 px of font size, without its lines', () => {
    const note = { ...node, data: { ...node.data, background: { paint: { kind: 'solid', color: '#ffe680' } } } } as typeof node;
    const walk = createLodWalk<typeof note, RectPose>({ dpr: 1 });
    const pick = walk.pick(note, note.pose, view(0.1));
    expect(pick?.rung).toBe('backdrop');
    const cmds = defaultDrawOne(note, note.pose, view(0.1), { rung: pick?.rung, pixelScale: 0.1 });
    expect(JSON.stringify(cmds).match(/"kind":"(text|path|group)"/g)).toEqual(['"kind":"path"']);
  });

  it('keeps its rung through a zoom parked on a threshold', () => {
    const state = createLodState();
    const rungs = new Set<string | undefined>();
    for (let f = 0; f < 100; f++) {
      const walk = createLodWalk<typeof node, RectPose>({ dpr: 1, state });
      // 20 units × 0.3 = 6 px, ±10%.
      rungs.add(walk.pick(node, node.pose, view(0.3 * (f % 2 === 0 ? 1.1 : 0.9)))?.rung);
      walk.end();
    }
    expect(rungs).toEqual(new Set(['full']));
  });

  it('keeps text sized in screen pixels in full at every zoom', () => {
    const px = { ...node, data: { ...node.data, style: { fontSize: { px: 12 } } } } as typeof node;
    const walk = createLodWalk<typeof node, RectPose>({ dpr: 1 });
    expect(walk.pick(px, px.pose, view(0.01))?.rung ?? 'full').toBe('full');
  });
});

describe('paintGreekText', () => {
  const solid = (color: string) => ({ fill: { paint: { kind: 'solid' as const, color } }, stroke: null });
  const barColors = (cmds: unknown) => JSON.stringify(cmds).match(/"color":"[^"]+"/g);

  it('repaints its bars when the paint it inherits changes', () => {
    const n = { data: { text: 'Hi', fill: INHERIT } };
    const pose = { x: 0, y: 0, width: 100, height: 40 };
    expect(barColors(paintGreekText(n, pose, solid('#ff0000')))).toEqual(['"color":"#ff0000"']);
    expect(barColors(paintGreekText(n, pose, solid('#0000ff')))).toEqual(['"color":"#0000ff"']);
  });
});

describe('paintGreekText paint', () => {
  const pose = { x: 0, y: 0, width: 100, height: 40 };
  const red = { paint: { kind: 'solid' as const, color: '#ff0000' } };
  const blue = { paint: { kind: 'solid' as const, color: '#0000ff' } };
  const bars = (data: Partial<TextNodeData>) => {
    const group = paintGreekText({ data: { text: 'abcd', style: { fontSize: 10 }, ...data } }, pose).find((c) => c.kind === 'group');
    return (group?.kind === 'group' ? group.children : []).map((c) => (
      c.kind === 'path' && c.path.kind === 'rect' && isSolidPaint(c.fill?.paint ?? null) ? [(c.fill!.paint as SolidPaint).color, c.path.x, c.path.width] : null));
  };

  it('fills the bars of unfilled text with its stroke, and draws none for text that paints nothing', () => {
    expect(bars({ fill: null, stroke: solidStroke('#ff0000', 1) })).toEqual([['#ff0000', 0, 20]]);
    expect(bars({ fill: null })).toEqual([]);
    expect(bars({})).toEqual([]);
  });

  it("draws each run's stretch of a line in the run's own paint", () => {
    expect(bars({ runs: [{ text: 'a', fill: red }, { text: 'bc' }, { text: 'd', fill: blue }] })).toEqual([['#ff0000', 0, 5], ['#0000ff', 15, 5]]);
    expect(bars({ fill: red, runs: [{ text: 'a' }, { text: 'b', bold: true }, { text: 'cd', fill: null }] })).toEqual([['#ff0000', 0, 10]]);
  });

  it('runs its stretches from the right in a right-to-left line', () => {
    expect(bars({ style: { fontSize: 10, align: 'start', direction: 'rtl' }, fill: red, runs: [{ text: 'a' }, { text: 'bcd', fill: blue }] }))
      .toEqual([['#ff0000', 95, 5], ['#0000ff', 80, 15]]);
  });
});

describe('paintGreekText frame', () => {
  it('draws the shadow and edge the full rung draws under its lines', () => {
    const d = {
      text: 'Hi', fill: DEFAULT_TEXT_FILL, background: { paint: { kind: 'solid' as const, color: '#ffe680' } },
      edge: { width: 2, shade: 0.2 }, shadow: { x: 0, y: 4, blur: 8, alpha: 0.3 },
    };
    const pose = { x: 0, y: 0, width: 100, height: 100 };
    const cmds = paintGreekText({ data: d }, pose);
    expect(cmds.some((c) => c.kind === 'path' && c.stroke !== undefined)).toBe(true);
    expect(cmds[0]!.kind).toBe('group');
    expect(cmds).toHaveLength(4);
  });
});

describe('paintGreekText placement', () => {
  const pose = { x: 0, y: 0, width: 100, height: 100 };
  const bars = (data: Partial<TextNodeData>) => {
    const cmds = paintGreekText({ data: { text: 'one\ntwo', style: { fontSize: 10, lineHeight: 1 }, fill: DEFAULT_TEXT_FILL, ...data } }, pose);
    const group = cmds.find((c) => c.kind === 'group');
    return (group && group.kind === 'group' ? group.children : []).map((c) => (c.kind === 'path' && c.path.kind === 'rect' ? c.path : null)!);
  };

  it('centers its lines in the box as verticalAlign center lays them out', () => {
    const [first, second] = bars({ verticalAlign: 'center' });
    expect(first!.y + (second!.y + second!.height - first!.y) / 2).toBeCloseTo(50);
  });

  it('cuts its lines to the box when overflow is clip', () => {
    const lines = Array.from({ length: 30 }, () => 'line').join('\n');
    const cut = bars({ text: lines, overflow: 'clip' });
    expect(Math.max(...cut.map((r) => r.y + r.height))).toBeLessThanOrEqual(100);
    const shown = bars({ text: lines });
    expect(shown).toHaveLength(30);
  });

  // Twenty characters at half of 10: 100 wide, in a 40-wide box.
  const long = { text: 'x'.repeat(20), padding: 30 };
  const spans = (data: Partial<TextNodeData>) => bars({ ...long, ...data }).map((r) => [r.x, r.x + r.width]);
  const aligned = (align: 'left' | 'center' | 'right') => ({ fontSize: 10, lineHeight: 1, align });

  it('runs a line wider than its box past it, on the side its alignment leaves', () => {
    expect(spans({ style: aligned('left') })).toEqual([[30, 130]]);
    expect(spans({ style: aligned('center') })).toEqual([[0, 100]]);
    expect(spans({ style: aligned('right') })).toEqual([[-30, 70]]);
  });

  it('cuts a line at the pose box, not the padding, when overflow is clip', () => {
    expect(spans({ style: aligned('left'), overflow: 'clip' })).toEqual([[30, 100]]);
    expect(spans({ style: aligned('center'), overflow: 'clip' })).toEqual([[0, 100]]);
    expect(spans({ style: aligned('right'), overflow: 'clip' })).toEqual([[0, 70]]);
  });

  it('sets its lines at the shrunk size when fit is shrink', () => {
    const lines = Array.from({ length: 20 }, () => 'x').join('\n');
    const shrunk = bars({ text: lines, fit: 'shrink' });
    expect(shrunk).toHaveLength(20);
    expect(shrunk[19]!.y + shrunk[19]!.height).toBeLessThanOrEqual(100);
  });
});
