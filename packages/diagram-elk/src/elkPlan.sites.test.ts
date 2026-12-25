import { describe, expect, it } from 'vitest';
import { graphOf, laidAs, node } from './elkGraph.fixture';
import { drawnByDiagram } from './drawnRoute.fixture';
import { elkPlan } from './elkPlan';

describe('elkPlan ends at a port with more than one place', () => {
  it('leaves an end that names no port by the place of a port on the face its route meets', async () => {
    const ports = [{ id: 'w', at: { u: 0, v: 0.5 } }, { id: 'x', at: { u: 0.5, v: 0 }, sites: [{ u: 0.5, v: 1 }] }];
    const graph = graphOf([node('d', { ports }), node('t')], [{ id: 'dt', from: 'd', to: 't' }]);
    const plan = await elkPlan(graph);
    const d = plan.moves.get('d') ?? graph.node('d')!.bounds;
    expect(plan.ports!.get('dt')!.from).toBe('x');
    expect(plan.routes.get('dt')![0]).toEqual({ x: d.x + 40, y: d.y + 40 });
    expect(drawnByDiagram(graph, plan, graph.edges[0]!)).toEqual(plan.routes.get('dt'));
  });

  it('keeps a straight route\'s ends at its places as the diagram draws them, with a waypoint on its line', async () => {
    const ports = [{ id: 'x', at: { u: 0.5, v: 1 }, sites: [{ u: 1, v: 0.5 }] }];
    const graph = graphOf([
      node('d', { pinned: true, ports }),
      node('w', { bounds: { x: 0, y: 176, width: 600, height: 40 }, ports: [{ id: 'p', at: { u: 40 / 600, v: 0 } }] }),
    ], [{ id: 'dw', from: 'd', to: 'w', fromPort: 'x', toPort: 'p' }]);
    const plan = await elkPlan(graph, { elk: laidAs([{ x: 0, y: 0 }, { x: 0, y: 176 }], [{ x: 40, y: 40 }, { x: 40, y: 176 }]) });
    expect(plan.routes.get('dw')).toEqual([{ x: 40, y: 40 }, { x: 40, y: 108 }, { x: 40, y: 176 }]);
    expect(drawnByDiagram(graph, plan, graph.edges[0]!)).toEqual(plan.routes.get('dw'));
  });

  it('adds no waypoint where the diagram draws a straight route\'s ends where it runs', async () => {
    const graph = graphOf([node('a', { pinned: true }), node('b')], [{ id: 'ab', from: 'a', to: 'b' }]);
    const plan = await elkPlan(graph, { elk: laidAs([{ x: 0, y: 0 }, { x: 0, y: 200 }], [{ x: 40, y: 40 }, { x: 40, y: 200 }]) });
    expect(plan.waypoints?.get('ab')).toBeUndefined();
    expect(drawnByDiagram(graph, plan, graph.edges[0]!)).toEqual(plan.routes.get('ab'));
  });
});
