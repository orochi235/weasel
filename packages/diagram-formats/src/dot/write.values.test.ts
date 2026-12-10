import { describe, expect, it } from 'vitest';
import { DIAGRAM_THEMES, type DiagramData, type DiagramTheme, type LayoutDirection } from '@weasel-js/diagram';
import type { DiagramDocument, GraphPage } from '../document';
import { readDot } from './read';
import { writeDot } from './write';

const pageOf = (data: DiagramData, extra: Partial<Omit<GraphPage, 'kind'>> = {}): DiagramDocument =>
  ({ pages: [{ kind: 'graph', id: 'p', width: 400, height: 300, data, ...extra }], theme: 'paper' });

describe('writing DOT values', () => {
  it('writes no rankdir for a direction it does not know', () => {
    for (const direction of ['TB', 'constructor', 'toString']) {
      const { text } = writeDot(pageOf({ nodes: [{ id: 'a' }], edges: [] }, { direction: direction as LayoutDirection }));
      expect(text).not.toContain('rankdir');
    }
  });

  it('leaves out a color it cannot read, with a warning', () => {
    const { text, warnings } = writeDot(pageOf({
      nodes: [{ id: 'a', colors: { fill: 'var(--brand)' } }],
      edges: [],
      containers: [{ id: 'k', role: 'container', members: ['a'], colors: { stroke: 'var(--line)' } }],
    }));
    expect(text).not.toContain('var(');
    expect(warnings).toContain('DOT has no form for these colors, which were left out: var(--line), var(--brand).');
  });

  it('writes a node\'s own fill as filled where the theme\'s fill has no DOT form', () => {
    const paper = DIAGRAM_THEMES.paper!;
    const roles = Object.fromEntries(Object.entries(paper.roles).map(([id, r]) => [id, { ...r, fill: 'var(--node)' }]));
    const theme: DiagramTheme = { ...paper, roles };
    const doc: DiagramDocument = { ...pageOf({ nodes: [{ id: 'a', colors: { fill: '#ff0000' } }, { id: 'b' }], edges: [] }), theme };
    const read = readDot(writeDot(doc).text).document.pages[0] as GraphPage;
    expect(read.data.nodes[0]!.colors?.fill).toBe('#ff0000');
    expect(read.data.nodes[1]!.colors?.fill).toBeUndefined();
  });

  it('warns that a routed connector\'s bends were dropped', () => {
    const { warnings } = writeDot(pageOf({
      nodes: [{ id: 'a' }, { id: 'b' }],
      edges: [{ from: 'a', to: 'b', routed: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }] }],
    }));
    expect(warnings).toContain('DOT holds no routes; connectors\' bends were dropped.');
  });

  it('writes no places when a shape has none that is finite, so none reads back as NaN', () => {
    const { text } = writeDot(pageOf({
      nodes: [{ id: 'a', at: { x: Number.NaN, y: 0 }, width: 40, height: 20 }, { id: 'b', at: { x: 0, y: 50 }, width: 40, height: 20 }],
      edges: [],
    }));
    expect(text).not.toContain('NaN');
    expect(text).not.toContain('pos=');
    expect(text).not.toContain('bb=');
  });

  it('warns that a page\'s layout, notation, and connector routers were dropped', () => {
    const { warnings } = writeDot(pageOf({
      nodes: [{ id: 'a' }, { id: 'b' }],
      edges: [{ from: 'a', to: 'b', router: 'orthogonal' }],
    }, { layout: { name: 'tree', options: { nodeGap: 30 } }, notation: 'class' }));
    expect(warnings).toEqual(expect.arrayContaining([
      'DOT has no class diagram; the page was written as a plain graph.',
      'DOT holds no layout settings; the page\'s layout and its options were dropped.',
      'DOT holds no connector routers; connectors read back curved.',
    ]));
  });

  it('writes a layered page with curved connectors without a warning', () => {
    const { warnings } = writeDot(pageOf({
      nodes: [{ id: 'a' }, { id: 'b' }],
      edges: [{ from: 'a', to: 'b', router: 'bezier' }, { from: 'b', to: 'a' }],
    }, { layout: { name: 'layered' } }));
    expect(warnings).toEqual([]);
  });
});
