/** The SVG flavor the Toolbar's copy writes: the selection exported, with the weasel payload embedded in it. */
import { describe, expect, it } from 'vitest';
import { asNodeId } from '@weasel-js/core';
import {
  buildWeaselClipboardText, clipboardSnapshotRootIds, embedWeaselMetadataInSvg, extractWeaselClipboardFromSvg,
} from '@weasel-js/editing';
import { solid } from '@weasel-js/paint';
import { exportDocumentSvg, parseSvg } from '@weasel-js/svg';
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
  const svg = embedWeaselMetadataInSvg(await exportDocumentSvg(scene(), { roots: clipboardSnapshotRootIds(ITEMS) }), json);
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
});
