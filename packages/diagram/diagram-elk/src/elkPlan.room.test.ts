import type { Point as Vec2 } from '@weasel-js/geom';
import { describe, expect, it } from 'vitest';
import { DEFAULT_RANK_GAP, type Bounds, type GraphNode } from '@weasel-js/diagram/layout';
import { elkPlan, type ElkPlan } from './elkPlan';
import { graphOf, laidAs, node } from './elkGraph.fixture';

const square = (route: readonly Vec2[]) => route.slice(1).every((p, i) => p.x === route[i]!.x || p.y === route[i]!.y);

/** Whether the segment `a`–`b` runs through the inside of `box`, not just along its edge. */
function crosses(a: Vec2, b: Vec2, box: Bounds): boolean {
  for (let t = 0.01; t < 1; t += 0.01) {
    const p = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    if (p.x > box.x + 1e-6 && p.x < box.x + box.width - 1e-6 && p.y > box.y + 1e-6 && p.y < box.y + box.height - 1e-6) return true;
  }
  return false;
}

/** The routes in `plan` that run through a node they do not join. */
function throughNodes(nodes: readonly GraphNode[], edges: readonly { id: string; from: string; to: string }[], plan: ElkPlan): string[] {
  const boxOf = (n: GraphNode): Bounds => ({ ...n.bounds, ...plan.moves.get(n.id) });
  return [...plan.routes].filter(([id, route]) => {
    const e = edges.find((x) => x.id === id)!;
    return nodes.some((n) => n.id !== e.from && n.id !== e.to && route.slice(1).some((p, i) => crosses(route[i]!, p, boxOf(n))));
  }).map(([id]) => id);
}

describe('elkPlan bringing an end onto its port beside the box', () => {
  it('jogs beside a wide node rather than sliding a bend along a sloped polyline segment', async () => {
    for (const to of [20, 180]) {
      const graph = graphOf([node('a', { pinned: true, bounds: { x: 0, y: 0, width: 600, height: 40 } }), node('b')], [{ id: 'ab', from: 'a', to: 'b', fromPort: 's' }]);
      const elk = laidAs([{ x: 0, y: 0 }, { x: to - 40, y: 150 }], [{ x: 100, y: 40 }, { x: 100, y: 50 }, { x: to, y: 150 }]);
      const plan = await elkPlan(graph, { elk, elkOptions: { 'elk.edgeRouting': 'POLYLINE' } });
      expect(plan.routes.get('ab'), `to ${to}`).toEqual([{ x: 300, y: 40 }, { x: 300, y: 45 }, { x: 100, y: 45 }, { x: 100, y: 50 }, { x: to, y: 150 }]);
    }
  });

  it('jogs rather than slide a bend through a node in the way', async () => {
    const graph = graphOf([
      node('a', { bounds: { x: 0, y: 0, width: 600, height: 40 } }),
      node('b'),
      node('c', { bounds: { x: 260, y: 0, width: 80, height: 20 } }),
    ], [{ id: 'ab', from: 'a', to: 'b', fromPort: 's' }]);
    const elk = laidAs([{ x: 0, y: 0 }, { x: 360, y: 200 }, { x: 260, y: 70 }], [{ x: 100, y: 40 }, { x: 100, y: 100 }, { x: 400, y: 100 }, { x: 400, y: 200 }]);
    const plan = await elkPlan(graph, { elk });
    const route = plan.routes.get('ab')!;
    expect(route.slice(0, 3)).toEqual([{ x: 300, y: 40 }, { x: 300, y: 40 + DEFAULT_RANK_GAP / 4 }, { x: 100, y: 40 + DEFAULT_RANK_GAP / 4 }]);
    expect(square(route)).toBe(true);
  });

  it('still slides the bend of a fan-out where nothing is in the way', async () => {
    const graph = graphOf([node('a', { bounds: { x: 0, y: 0, width: 600, height: 40 } }), node('b')], [{ id: 'ab', from: 'a', to: 'b', fromPort: 's' }]);
    const elk = laidAs([{ x: 0, y: 0 }, { x: 360, y: 200 }], [{ x: 100, y: 40 }, { x: 100, y: 100 }, { x: 400, y: 100 }, { x: 400, y: 200 }]);
    const plan = await elkPlan(graph, { elk });
    expect(plan.routes.get('ab')).toEqual([{ x: 300, y: 40 }, { x: 300, y: 100 }, { x: 400, y: 100 }, { x: 400, y: 200 }]);
  });

  it('runs no wire beside a wide node through the node it passes, under real ELK', async () => {
    const wide = (id: string) => node(id, { bounds: { x: 0, y: 0, width: 240, height: 40 } });
    const nodes = [wide('a'), wide('b'), wide('c')];
    const edges = [{ id: 'ab', from: 'a', to: 'b' }, { id: 'bc', from: 'b', to: 'c' }, { id: 'ac', from: 'a', to: 'c' }];
    const plan = await elkPlan(graphOf(nodes, edges));
    expect(throughNodes(nodes, edges, plan)).toEqual([]);
    for (const [id, route] of plan.routes) expect(square(route), id).toBe(true);
  });

  it('keeps a detour around the box short of ELK\'s next bend, whatever the gaps', async () => {
    // b has one port, on its left, and ELK ends the route on its top face, its last bend 10 above.
    const graph = graphOf([node('a'), node('b', { ports: [{ id: 'w', at: { u: 0, v: 0.5 } }] })], [{ id: 'ab', from: 'a', to: 'b' }]);
    const elk = laidAs([{ x: 0, y: 0 }, { x: 0, y: 200 }], [{ x: 40, y: 40 }, { x: 40, y: 120 }, { x: 60, y: 120 }, { x: 60, y: 190 }, { x: 60, y: 200 }]);
    for (const gaps of [{ nodeGap: 200, rankGap: 30 }, {}]) {
      const plan = await elkPlan(graph, { elk, ...gaps });
      const route = plan.routes.get('ab')!;
      expect(plan.ports!.get('ab')!.to).toBe('w');
      expect(square(route)).toBe(true);
      const i = route.findIndex((p) => p.x === 60 && p.y === 190);
      // Past ELK's bend at y = 190 the route stays between it and the box, and never doubles back above it.
      for (const p of route.slice(i + 1)) expect(p.y, JSON.stringify(gaps)).toBeGreaterThan(190);
    }
  });

  it('keeps room off the face it meets with no node gap at all', async () => {
    const graph = graphOf([node('a'), node('b')], [{ id: 'ab', from: 'a', to: 'b' }]);
    const elk = laidAs([{ x: 0, y: 0 }, { x: 200, y: 200 }], [{ x: 10, y: 40 }, { x: 10, y: 120 }, { x: 260, y: 120 }, { x: 260, y: 200 }]);
    const plan = await elkPlan(graph, { elk, nodeGap: 0 });
    const route = plan.routes.get('ab')!;
    expect(route[1]!.x).toBe(40);
    expect(route[1]!.y).toBeGreaterThan(40);
  });
});

describe('elkPlan taking a route around a box with a wide margin', () => {
  it('ends the detour level with where ELK met the footprint, keeping the route square', async () => {
    const margin = { top: 0, right: 60, bottom: 0, left: 60 };
    const graph = graphOf([node('a', { pinned: true }), node('b', { margin, ports: [{ id: 'e', at: { u: 1, v: 0.5 } }] })], [{ id: 'ab', from: 'a', to: 'b' }]);
    // b's footprint is at (0, 200); its box at (60, 200). ELK enters the footprint's top at x = 20, 40 left of the box.
    const elk = laidAs([{ x: 0, y: 0 }, { x: 0, y: 200 }], [{ x: 40, y: 40 }, { x: 40, y: 120 }, { x: 20, y: 120 }, { x: 20, y: 200 }]);
    const plan = await elkPlan(graph, { elk });
    const route = plan.routes.get('ab')!;
    expect(plan.ports!.get('ab')!.to).toBe('e');
    expect(square(route)).toBe(true);
  });
});
