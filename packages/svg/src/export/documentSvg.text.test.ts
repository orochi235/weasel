/** A text node's style through `exportDocumentSvg` and back. */
import { describe, expect, it } from 'vitest';
import { solidFill } from '@weasel-js/paint';
import { contentOf, id, pagedScene, reopened, saved } from '../testing/documentScene';

describe('a text node in a saved document', () => {
  it('reopens with every style field it was written with, the line height of a single line included', async () => {
    const style = {
      fontSize: 18, fontFamily: 'Inter, sans-serif', fontWeight: 700, fontStyle: 'italic', align: 'center', lineHeight: 1.4,
    };
    const scene = pagedScene([{ id: 'p1', width: 200, height: 100 }], [{
      id: id('t'), kind: 'mark', layer: 'main', parent: null, pose: { x: 0, y: 0, width: 100, height: 20 },
      data: { text: 'Hi', style, fill: solidFill('#b03030') },
    }]);
    const [node] = contentOf(reopened(await saved(scene)));
    expect(node!.data.style).toEqual(style);
  });
});
