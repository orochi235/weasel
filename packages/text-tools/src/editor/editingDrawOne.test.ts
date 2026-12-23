/** What the canvas keeps of a node whose text an overlay stands in for. */
import { describe, expect, it } from 'vitest';
import { asNodeId, type RectPose, type SceneNode as Node } from '@weasel-js/core';
import { DEFAULT_TEXT_FILL } from '@weasel-js/text';
import type { TextNodeData } from '../node/textPainter';
import { withTextPainter } from '../testing/textPainter';
import { drawOneWithoutEditedText } from './editingDrawOne';

withTextPainter();

const node = {
  id: asNodeId('t'), kind: 'mark', layer: 'main', parent: null, pose: { x: 0, y: 0, width: 100, height: 100 },
  data: {
    text: 'Hi\nyou', fill: DEFAULT_TEXT_FILL, background: { paint: { kind: 'solid', color: '#ffe680' } },
    edge: { width: 2, shade: 0.2 }, shadow: { x: 0, y: 4, blur: 8, alpha: 0.3 },
  },
} as unknown as Node<TextNodeData, string, RectPose>;

const drawn = (editing: string | null, rung: string) =>
  drawOneWithoutEditedText(editing)(node as never, node.pose, { x: 0, y: 0, scale: { x: 1, y: 1 } }, { rung } as never);

describe('drawOneWithoutEditedText', () => {
  it.each(['greek', 'full'])("leaves out the edited node's lines at the %s rung, and keeps its backdrop", (rung) => {
    const backdrop = drawn(null, 'backdrop');
    expect(drawn(null, rung)).toHaveLength(backdrop.length + 1);
    expect(drawn('t', rung)).toEqual(backdrop);
    expect(drawn('other', rung)).toHaveLength(backdrop.length + 1);
  });
});
