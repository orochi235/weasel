import { describe, expect, it } from 'vitest';
import { dataNodeSize, type MeasureRowText } from '@weasel-js/diagram';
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

  it('centers a node its label grows on its pos, given a measure', () => {
    const measure: MeasureRowText = (text) => ({ width: text.length * 10, height: 12 });
    const { document } = readDot('digraph { a [pos="1,1", label="a fairly long label"]; b [pos="4,1"] }', { measure });
    const [a, b] = (document.pages[0] as GraphPage).data.nodes;
    const centerOf = (n: typeof a) => n!.at!.x + dataNodeSize(n!, { measure }).width / 2;
    expect(dataNodeSize(a!, { measure }).width).toBeGreaterThan(a!.width!);
    expect(centerOf(b) - centerOf(a)).toBeCloseTo(3 * 72, 3);
  });

  it('refuses a pos with an empty coordinate and lays the page out', () => {
    for (const pos of ['1,', ',2']) {
      const { document, warnings } = readDot(`digraph { a [pos="${pos}"] }`);
      expect((document.pages[0] as GraphPage).data.nodes[0]!.at).toBeUndefined();
      expect(warnings).toContain('DOT attributes a diagram does not hold were dropped: pos.');
    }
  });

  it('reads pos in inches under an empty bb, as with no bb', () => {
    const p = page('digraph { bb=""; a [pos="1,1", width=1, height=1]; b [pos="2,1", width=1, height=1] }');
    expect(p.width).toBe(144);
    expect(p.data.nodes.map((n) => n.at)).toEqual([{ x: 0, y: 0 }, { x: 72, y: 0 }]);
  });

  it('ignores a bb with an empty entry', () => {
    const p = page('digraph { bb="0,0,,100"; a [pos="50,50", width=1, height=1] }');
    expect(p.width).toBe(72);
  });

  it('reads a circle, a doublecircle, a square and a regular node with equal width and height', () => {
    const nodes = page(`digraph {
      a [shape=circle, width=1, height=0.5]; b [shape=doublecircle, height=2]; c [shape=square, width=0.5, height=1];
      d [shape=circle]; e [shape=box, regular=true, width=1, height=0.5]; f [shape=box, regular=false, width=1, height=0.5]
    }`).data.nodes;
    expect(nodes.map((n) => [n.id, n.width, n.height])).toEqual([
      ['a', 72, 72], ['b', 144, 144], ['c', 72, 72], ['d', 36, 36], ['e', 72, 72], ['f', 72, 36],
    ]);
  });

  it('writes a double ellipse as an ellipse with two rings, so it keeps its size and outline', () => {
    const doc: DiagramDocument = {
      pages: [{ kind: 'graph', id: 'p', width: 400, height: 300, data: { nodes: [{ id: 'a', outline: 'doubleEllipse', width: 100, height: 60 }], edges: [] } }],
      theme: 'paper',
    };
    const { text } = writeDot(doc);
    expect(text).toContain('shape=ellipse, peripheries=2');
    expect(page(text).data.nodes[0]).toMatchObject({ outline: 'doubleEllipse', width: 100, height: 60 });
    expect(page('digraph { a [shape=doublecircle] }').data.nodes[0]!.outline).toBe('doubleEllipse');
    expect(readDot('digraph { a [shape=box, peripheries=2] }').warnings).toContain('DOT attributes a diagram does not hold were dropped: peripheries.');
  });

  it('reads the drawn ring count, and warns when the outline draws a different one', () => {
    const dropped = 'DOT attributes a diagram does not hold were dropped: peripheries.';
    expect(page('digraph { a [shape=doublecircle, peripheries=1] }').data.nodes[0]!.outline).toBe('ellipse');
    expect(readDot('digraph { a [shape=ellipse, peripheries=3] }').warnings).toContain(dropped);
    expect(readDot('digraph { a [shape=doublecircle, peripheries=3] }').warnings).toContain(dropped);
    expect(readDot('digraph { a [shape=doublecircle] }').warnings).not.toContain(dropped);
    expect(readDot('digraph { a [shape=ellipse, peripheries=2] }').warnings).not.toContain(dropped);
  });

  it('reads peripheries=0 as no outline, keeping the fill', () => {
    const text = 'digraph { a [shape=box, style=filled, fillcolor=red, peripheries=0] }';
    expect(page(text).data.nodes[0]).toMatchObject({ outline: 'rect', colors: { fill: 'red', stroke: 'transparent' } });
    expect(readDot(text).warnings).not.toContain('DOT attributes a diagram does not hold were dropped: peripheries.');
  });
});
