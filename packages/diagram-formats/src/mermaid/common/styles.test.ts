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
