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
});
