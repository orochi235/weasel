/** The SVG flavor the Toolbar's copy writes: the selection exported, with the weasel payload embedded in it. */
import { describe, expect, it } from 'vitest';
import { asNodeId } from '@weasel-js/core';
import {
  buildWeaselClipboardText, clipboardSnapshotRootIds, extractWeaselClipboardFromSvg,
} from '@weasel-js/editing';
import { solid } from '@weasel-js/paint';
import { exportDocumentSvg, parseSvg } from '@weasel-js/svg';
import { clipboardSvgOf } from './clipboardSvg';
import { drawScene } from './testScenes';

function scene() {
  const s = drawScene();
  s.add({
    kind: 'mark', layer: 'default', id: asNodeId('a'), pose: { x: 0, y: 0, width: 10, height: 10 },
    data: { path: { kind: 'rect', x: 0, y: 0, width: 10, height: 10 }, fill: { paint: solid('#ff0000') }, label: 'my label' },
  });
  return s;
}

// A field the SVG drawing drops (label) is what the embedded payload is for.
const ITEMS = [{ id: 'a', parent: null, pose: { x: 0, y: 0, width: 10, height: 10 }, data: { fill: { paint: solid('#ff0000') }, label: 'my label' } }];

/** The flavor as the Toolbar builds it from a snapshot of `ITEMS`. */
async function flavor(): Promise<{ json: string; svg: string }> {
  const json = buildWeaselClipboardText(ITEMS);
  const svg = await clipboardSvgOf(scene(), clipboardSnapshotRootIds(ITEMS), json);
  return { json, svg };
}

describe('the SVG clipboard flavor', () => {
  it('embeds the weasel payload extractably, byte-equal to the JSON flavor text', async () => {
    const { json, svg } = await flavor();
    expect(extractWeaselClipboardFromSvg(svg)).toBe(json);
  });

  it('parses as the plain selection export does, so another app reads the same shapes', async () => {
    const plain = parseSvg(await exportDocumentSvg(scene(), { roots: ['a'] }));
    const withMeta = parseSvg((await flavor()).svg);
    expect(withMeta.warnings).toEqual(plain.warnings);
    expect(withMeta.nodes).toEqual(plain.nodes);
    expect(withMeta.nodes).toHaveLength(1);
    expect(withMeta.viewBox).toEqual(plain.viewBox);
  });

  it('tells its caller what the SVG cannot carry, as a saved file does', async () => {
    const s = drawScene();
    s.add({
      kind: 'mark', layer: 'default', id: asNodeId('v'), pose: { x: 0, y: 0, width: 10, height: 10 },
      data: {
        path: { kind: 'rect', x: 0, y: 0, width: 10, height: 10 },
        stroke: { paint: solid('#000000'), width: 2, vertexColors: [0, 0, 0, 1, 1, 0, 0, 1] },
      },
    });
    const warnings: string[] = [];
    await clipboardSvgOf(s, ['v'], '{}', (w) => warnings.push(w));
    expect(warnings.join('\n')).toMatch(/vertex colors/);
  });
});
