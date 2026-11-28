import { describe, expect, it } from 'vitest';
import type { DiagramData, LayoutDirection } from '@weasel-js/diagram';
import type { DiagramDocument, GraphPage } from '../document';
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
});
