import { describe, expect, it } from 'vitest';
import { graphOf, type GraphEdge } from './graph';
import { sameGraph } from './livePlan';

const box = { x: 0, y: 0, width: 10, height: 10 };
const nodes = [{ id: 'a', bounds: box, pinned: false }, { id: 'b', bounds: box, pinned: false }];
const ab = (edge: Partial<GraphEdge> = {}) => graphOf(nodes, [{ id: 'e', from: 'a', to: 'b', ...edge }]);

describe('sameGraph', () => {
  it('reads a connector replaced by another between the same ends as a different graph', () => {
    expect(sameGraph(ab(), ab({ id: 'f' }))).toBe(false);
  });

  it('reads a connector that names other ports as a different graph', () => {
    expect(sameGraph(ab({ fromPort: 'e' }), ab({ fromPort: 'w' }))).toBe(false);
    expect(sameGraph(ab({ toPort: 'n' }), ab({ toPort: 'n' }))).toBe(true);
  });
});
