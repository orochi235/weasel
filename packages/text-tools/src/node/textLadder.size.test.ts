/** `kit:text` picks its rung, and sizes its bars, from the font sizes it actually sets: its runs', shrunk by `fit`. */
import { describe, expect, it } from 'vitest';
import { createLodWalk, type SceneNode as Node } from '@weasel-js/core';
import type { RectPose } from '@weasel-js/core';
import { withTextPainter } from '../testing/textPainter';
import type { TextNodeData } from './textPainter';
import { DEFAULT_TEXT_FILL } from '@weasel-js/text';
import { paintGreekText, textFontSizeOf } from './textLadder';

withTextPainter();

const textNode = (data: TextNodeData, pose: RectPose = { x: 0, y: 0, width: 400, height: 200 }) =>
  ({ id: 't', kind: 'mark', layer: 'main', parent: null, pose, data }) as unknown as Node<TextNodeData, string, RectPose>;

const rungAt = (n: Node<TextNodeData, string, RectPose>, s: number) =>
  createLodWalk<typeof n, RectPose>({ dpr: 1 }).pick(n, n.pose, { x: 0, y: 0, scale: { x: s, y: s } })?.rung;

const barHeights = (cmds: ReturnType<typeof paintGreekText>) => {
  const group = cmds.find((c) => c.kind === 'group');
  return (group && group.kind === 'group' ? group.children : [])
    .map((c) => (c.kind === 'path' && c.path.kind === 'rect' ? c.path.height : NaN));
};

describe('kit:text rung size', () => {
  const heading: TextNodeData = { text: 'Head\nbody', style: { fontSize: 16 }, runs: [{ text: 'Head', fontSize: 60 }, { text: '\nbody' }] };

  it('reads the largest size a run sets', () => {
    expect(textFontSizeOf(heading)).toBe(60);
    expect(rungAt(textNode(heading), 0.3)).toBe('full');
  });

  it('reads the size fit shrinks the text to', () => {
    const lines = Array.from({ length: 20 }, () => 'x').join('\n');
    const shrunk = textNode({ text: lines, style: { fontSize: 20, lineHeight: 1 }, fit: 'shrink' }, { x: 0, y: 0, width: 100, height: 100 });
    expect(rungAt(shrunk, 1)).toBe('greek');
  });

  it('sets each bar at the largest size on its line', () => {
    const [head, body] = barHeights(paintGreekText({ data: { ...heading, fill: DEFAULT_TEXT_FILL } }, { x: 0, y: 0, width: 400, height: 200 }));
    expect(head).toBeCloseTo(60 * 0.6);
    expect(body).toBeCloseTo(16 * 0.6);
  });

  it('reads a relative size, a script, and an absolute size over either', () => {
    const sized = (run: object, style = {}) => textFontSizeOf({ style: { fontSize: 10, ...style }, runs: [{ text: 'a', ...run }] });
    expect(sized({ fontScale: 3 })).toBe(30);
    expect(sized({ fontScale: 0.5 })).toBe(5);
    expect(sized({ script: 'super' })).toBeCloseTo(5.83);
    expect(sized({ script: 'super', fontScale: 2 })).toBe(20);
    expect(sized({ fontSize: 12, fontScale: 3, script: 'super' })).toBe(12);
    expect(textFontSizeOf({ style: { fontSize: 10, script: 'sub' } })).toBeCloseTo(5.83);
    expect(rungAt(textNode({ text: 'a', style: { fontSize: 10 }, runs: [{ text: 'a', fontScale: 3 }] }), 0.3)).toBe('full');
  });

  it('sets a relatively sized line at its size, no closer to the next than the node size holds it', () => {
    const tops = (fontScale: number) => {
      const data: TextNodeData = { text: 'a\nb', fill: DEFAULT_TEXT_FILL, style: { fontSize: 10, lineHeight: 1 }, runs: [{ text: 'a', fontScale }, { text: '\nb' }] };
      const cmds = paintGreekText({ data }, { x: 0, y: 0, width: 400, height: 200 });
      const group = cmds.find((c) => c.kind === 'group');
      return { heights: barHeights(cmds), second: group?.kind === 'group' && group.children[1]?.kind === 'path' && group.children[1].path.kind === 'rect' ? group.children[1].path.y : NaN };
    };
    expect(tops(0.5)).toEqual({ heights: [3, 6], second: 12 });
    expect(tops(2)).toEqual({ heights: [12, 6], second: 22 });
  });
});
