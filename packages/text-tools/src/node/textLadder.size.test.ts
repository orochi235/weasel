/** `kit:text` picks its rung, and sizes its bars, from the font sizes it actually sets: its runs', shrunk by `fit`. */
import { describe, expect, it } from 'vitest';
import { createLodWalk, type SceneNode as Node } from '@weasel-js/core';
import type { RectPose } from '@weasel-js/core';
import { withTextPainter } from '../testing/textPainter';
import type { TextNodeData } from './textPainter';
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
    const [head, body] = barHeights(paintGreekText({ data: heading }, { x: 0, y: 0, width: 400, height: 200 }));
    expect(head).toBeCloseTo(60 * 0.6);
    expect(body).toBeCloseTo(16 * 0.6);
  });
});
