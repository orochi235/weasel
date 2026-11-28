import { describe, expect, it } from 'vitest';
import type { DiagramDocument, GraphPage } from '../document';
import { readDot } from './read';
import { writeDot } from './write';

const page = (text: string) => readDot(text).document.pages[0] as GraphPage;

describe('reading DOT places and sizes', () => {
  it('reads back a placed node at the places it was written to', () => {
    const doc: DiagramDocument = {
      pages: [{
        kind: 'graph', id: 'p', width: 400, height: 300,
        data: { nodes: [{ id: 'a', at: { x: 10.004, y: 20.0071 }, width: 50.0022, height: 30.004 }], edges: [] },
      }],
      theme: 'paper',
    };
    const node = page(writeDot(doc).text).data.nodes[0]!;
    expect(node.at).toEqual({ x: 10.004, y: 20.0071 });
    expect([node.width, node.height]).toEqual([50.0022, 30.004]);
  });

  it('refuses a pos with an empty coordinate and lays the page out', () => {
    for (const pos of ['1,', ',2']) {
      const { document, warnings } = readDot(`digraph { a [pos="${pos}"] }`);
      expect((document.pages[0] as GraphPage).data.nodes[0]!.at).toBeUndefined();
      expect(warnings).toContain('DOT attributes a diagram does not hold were dropped: pos.');
    }
  });

  it('ignores a bb with an empty entry', () => {
    const p = page('digraph { bb="0,0,,100"; a [pos="50,50", width=1, height=1] }');
    expect(p.width).toBe(72);
  });
});
