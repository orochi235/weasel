import { describe, expect, it } from 'vitest';
import type { DataNode } from '@weasel-js/diagram';
import { onlyPage } from '../../testing/samePage';
import { readErDiagram } from '../er/read';
import { readFlowchart } from '../flowchart/read';

const er = (text: string) => onlyPage(readErDiagram(text).document);
const flow = (text: string) => onlyPage(readFlowchart(text).document);
const nodeOf = (nodes: readonly DataNode[], id: string) => nodes.find((n) => n.id === id)!;

describe('a style value holding Mermaid\'s escaped comma', () => {
  it('reads `5\\,3` as a two-length dash, and the property after it as its own', () => {
    const text = 'style A stroke-dasharray:5\\,3,stroke:#ff0000';
    expect(nodeOf(er(`erDiagram\nA\n${text}`).data.nodes, 'A').colors).toEqual({ dash: [5, 3], stroke: '#ff0000' });
    expect(nodeOf(flow(`flowchart TD\nA\n${text}`).data.nodes, 'A').colors).toEqual({ dash: [5, 3], stroke: '#ff0000' });
    const link = flow('flowchart TD\nA-->B\nlinkStyle 0 stroke-dasharray:5\\,3,stroke:#ff0000').data.edges[0]!;
    expect(link.colors).toMatchObject({ dash: [5, 3], stroke: '#ff0000' });
  });
});

describe('stroke-dasharray:none', () => {
  it('reads as a solid line over a dashed default class, with no warning', () => {
    const read = readFlowchart('flowchart TD\nclassDef default stroke-dasharray:4 4\nA\nB\nstyle A stroke-dasharray:NONE');
    const { nodes } = onlyPage(read.document).data;
    expect(nodeOf(nodes, 'A').colors).toEqual({ dash: [] });
    expect(nodeOf(nodes, 'B').colors).toEqual({ dash: [4, 4] });
    expect(read.warnings).toEqual([]);
  });

  it('reads as a solid line on a dotted link by linkStyle', () => {
    expect(flow('flowchart TD\nA-.->B\nlinkStyle 0 stroke-dasharray: none').data.edges[0]!.colors).toMatchObject({ dash: [] });
  });
});

describe('lists in class, classDef, style, and :::', () => {
  const colors = (text: string, id: string) => nodeOf(er(`erDiagram\nA\nB\n${text}`).data.nodes, id).colors;

  it('gives every id of `class A, B important` the class', () => {
    const text = 'classDef important fill:#ff0000\nclass A, B important';
    expect(colors(text, 'A')).toEqual({ fill: '#ff0000' });
    expect(colors(text, 'B')).toEqual({ fill: '#ff0000' });
  });

  it('gives an id every class of `class A red,thick`, in order', () => {
    const text = 'classDef red fill:#ff0000,stroke-width:1\nclassDef thick stroke-width:4\nclass A red, thick';
    expect(colors(text, 'A')).toEqual({ fill: '#ff0000', strokeWidth: 4 });
    expect(colors('classDef red fill:#ff0000\nclassDef thick stroke-width:4\nA:::red,thick', 'A')).toEqual({ fill: '#ff0000', strokeWidth: 4 });
  });

  it('defines every name of `classDef a, b` and styles every id of `style A,B`', () => {
    expect(colors('classDef a, b fill:#ff0000\nclass B b', 'B')).toEqual({ fill: '#ff0000' });
    expect(colors('style A,B fill:#ff0000', 'A')).toEqual({ fill: '#ff0000' });
    expect(colors('style A , B fill:#ff0000', 'B')).toEqual({ fill: '#ff0000' });
  });
});
