import { describe, expect, it } from 'vitest';
import type { DiagramData } from '@weasel-js/diagram';
import type { DiagramDocument, ExportResult } from '../document';
import { asGraph } from '../testing/asGraph';
import { DIAGRAM_MERMAID } from './format';

const write = (data: DiagramData, notation?: string): ExportResult => DIAGRAM_MERMAID.write!({
  pages: [{ kind: 'graph', id: 'p', width: 400, height: 300, data, ...(notation !== undefined ? { notation } : {}) }], theme: 'paper',
});
const back = (data: DiagramData, notation?: string) =>
  asGraph((DIAGRAM_MERMAID.read!(write(data, notation).text) as { document: DiagramDocument }).document.pages[0]!).data;
const AB = [{ id: 'a' }, { id: 'b' }];

describe('what a Mermaid writer lost without a word', () => {
  it.each(['state', 'requirement'])('a %s diagram warns of end labels, ports, and line colors', (kind) => {
    const { warnings } = write({ nodes: AB, edges: [{ from: 'a', to: 'b', fromPort: 'n', endLabels: { to: '*' }, colors: { stroke: '#f00' } }] }, kind);
    expect(warnings).toEqual(expect.arrayContaining([
      'Mermaid has no ports; connectors\' ports were dropped.',
      `Mermaid ${kind} diagrams have no labels at a connector's ends; they were dropped.`,
      `Mermaid ${kind} diagram connectors hold no line colors, label colors, or widths; they were dropped.`,
    ]));
  });

  it('keeps a composite state\'s colors', () => {
    const data: DiagramData = { nodes: AB, edges: [], containers: [{ id: 'k', role: 'container', members: ['a'], colors: { fill: '#ff0000' } }] };
    expect(back(data, 'state').containers![0]!.colors).toEqual({ fill: '#ff0000' });
  });

  it.each(['class', 'state', 'er', 'requirement', 'block'])('writes the colors of a shape\'s theme role in a %s diagram', (kind) => {
    const { colors } = back({ nodes: [{ id: 'a', lines: ['a'], style: 'negative' }], edges: [] }, kind).nodes[0]!;
    expect(colors).toMatchObject({ fill: '#fdecec', stroke: '#d14343' });
  });

  it('gives a shape of two classes their colors beside one whose class is named with both', () => {
    const text = 'flowchart TB\nclassDef x fill:#ff0000\nclassDef y stroke:#0000ff\nb\na\nclass b x y\nclass a x\nclass a y';
    const { nodes } = asGraph((DIAGRAM_MERMAID.read!(text) as { document: DiagramDocument }).document.pages[0]!).data;
    expect(nodes.find((n) => n.id === 'a')!.colors).toEqual({ fill: '#ff0000', stroke: '#0000ff' });
  });

  it('says nothing of connectors on an empty mind map', () => {
    expect(write({ nodes: [], edges: [] }, 'mindmap').warnings).toEqual([]);
  });

  it('says nothing of how a shape with no text spaces it, or of a least size its text outgrows', () => {
    const quiet = { nodes: [{ id: 'a', lines: [''], verticalAlign: 'top' as const, padding: 20 }, { id: 'b', lines: ['Begin'], width: 36, height: 36 }], edges: [] };
    expect(write(quiet).warnings).toEqual([]);
    expect(write({ nodes: [{ id: 'b', lines: [], width: 36 }], edges: [] }).warnings).toEqual(['Mermaid sizes a shape to its text; shapes\' own sizes were dropped.']);
    expect(write({ nodes: [{ id: 'a', lines: ['A'], padding: 20 }], edges: [] }).warnings).toHaveLength(1);
  });

  it('writes a group\'s heading rows under its title in a flowchart', () => {
    const data: DiagramData = { nodes: AB, edges: [], clusters: [{ id: 'g', label: 'Group', rows: [{ kind: 'field', label: 'n', value: '3' }], members: ['a'] }] };
    expect(back(data).containers![0]!.label).toBe('Group\nn: 3');
  });
});
