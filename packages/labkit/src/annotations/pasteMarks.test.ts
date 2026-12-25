import { buildWeaselClipboardText, parseWeaselClipboardText } from '@weasel-js/editing';
import { expect, it } from 'vitest';
import { pastedMarksReviver } from './pasteMarks';

it("keeps only marks from a paste, moved onto the pane's target", () => {
  const text = buildWeaselClipboardText([
    {
      id: 'r',
      kind: 'mark',
      layer: 'default',
      pose: { x: 0, y: 0, width: 10, height: 10 },
      parent: null,
      data: { path: 'M0 0', fill: '#000' },
    },
    {
      id: 'g',
      kind: 'group',
      layer: 'marks',
      pose: { x: 0, y: 0, width: 10, height: 10 },
      parent: null,
      data: {},
    },
    {
      id: 'm',
      kind: 'mark',
      layer: 'marks',
      pose: { x: 1, y: 2, width: 3, height: 4 },
      parent: 'g',
      data: { target: 'other', kind: 'rect', title: 'edge' },
    },
  ]);
  const nodes = parseWeaselClipboardText(text, pastedMarksReviver('here'));
  expect(nodes).toEqual([
    {
      id: 'm',
      kind: 'mark',
      layer: 'marks',
      pose: { x: 1, y: 2, width: 3, height: 4 },
      parent: null,
      data: { target: 'here', kind: 'rect', title: 'edge' },
    },
  ]);
});

it("drops another app's node whose data happens to name a mark's kind", () => {
  const text = buildWeaselClipboardText([
    {
      id: 'demo',
      kind: 'mark',
      layer: 'default',
      pose: { x: 0, y: 0, width: 10, height: 10 },
      parent: null,
      data: { kind: 'rect', shape: 'rect' },
    },
    {
      id: 'untargeted',
      kind: 'mark',
      layer: 'marks',
      pose: { x: 0, y: 0, width: 10, height: 10 },
      parent: null,
      data: { kind: 'text', text: 'hello' },
    },
  ]);
  expect(parseWeaselClipboardText(text, pastedMarksReviver('here'))).toEqual([]);
});
