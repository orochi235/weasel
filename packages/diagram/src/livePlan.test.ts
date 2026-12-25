import { describe, expect, it } from 'vitest';
import { graphOf, type GraphEdge, type GraphNode } from './graph';
import { sameGraph, shapeOf } from './livePlan';

const box = { x: 0, y: 0, width: 10, height: 10 };
const nodes = [{ id: 'a', bounds: box, pinned: false }, { id: 'b', bounds: box, pinned: false }];
const ab = (edge: Partial<GraphEdge> = {}, a: Partial<GraphNode> = {}) =>
  graphOf([{ ...nodes[0]!, ...a }, nodes[1]!], [{ id: 'e', from: 'a', to: 'b', ...edge }]);

describe('sameGraph', () => {
  it('reads a connector replaced by another between the same ends as a different graph', () => {
    expect(sameGraph(ab(), ab({ id: 'f' }))).toBe(false);
  });

  it('reads a connector that names other ports as a different graph', () => {
    expect(sameGraph(ab({ fromPort: 'e' }), ab({ fromPort: 'w' }))).toBe(false);
    expect(sameGraph(ab({ toPort: 'n' }), ab({ toPort: 'n' }))).toBe(true);
  });

  it('reads a participant pinned since as a different graph', () => {
    expect(sameGraph(ab(), ab({}, { pinned: true }))).toBe(false);
  });

  it('reads a port moved on its node, under the same name, as a different graph', () => {
    const port = (u: number) => ({ ports: [{ id: 'p', at: { u, v: 0.5 } }] });
    expect(sameGraph(ab({}, port(1)), ab({}, port(0)))).toBe(false);
    expect(sameGraph(ab({}, port(1)), ab({}, port(1)))).toBe(true);
  });

  it('reads an outline held in a typed array by its numbers', () => {
    const outline = (y: number) => ({ outline: { coords: new Float64Array([0, 0, 10, y]) } as never });
    expect(sameGraph(ab({}, outline(5)), ab({}, outline(5)))).toBe(true);
    expect(sameGraph(ab({}, outline(5)), ab({}, outline(6)))).toBe(false);
  });
});

describe('shapeOf', () => {
  it('changes when a connector is replaced by another between the same ends', () => {
    expect(shapeOf(ab({ id: 'f' }))).not.toBe(shapeOf(ab()));
  });

  it('keeps to what appears and disappears: a box moved or a port renamed leaves it', () => {
    expect(shapeOf(ab({ fromPort: 'w' }, { bounds: { ...box, x: 40 } }))).toBe(shapeOf(ab()));
  });
});
