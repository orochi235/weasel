import type { Vec2 } from '@weasel-js/core/math';
import type { ElkNode } from 'elkjs/lib/elk-api.js';
import { describe, expect, it } from 'vitest';
import { siteToward, type Graph, type GraphNode } from '@weasel-js/diagram/layout';
import { elkPlan, type ElkPlan, type ElkRunner } from './elkPlan';
import { graphOf, node } from './elkGraph.fixture';
import { portPoints, portSites } from './toElk';

/** An ELK that puts each footprint at `at`, in the graph's node order, and routes every edge along `route`. */
function laidAs(at: Vec2[], route: Vec2[]): ElkRunner {
  return {
    layout: (root: ElkNode) => {
      const [first, ...rest] = route;
      return Promise.resolve({
        ...root,
        children: root.children!.map((n, i) => ({ ...n, ...at[i]! })),
        edges: root.edges!.map((e) => ({ ...e, sections: [{ id: 's', startPoint: first!, bendPoints: rest.slice(0, -1), endPoint: rest.at(-1)! }] })),
      });
    },
  } as ElkRunner;
}

/** Each routed edge as the applied plan draws it: from the port it names at its node's new box, through its
 *  waypoints, to the port at the other end. */
function drawn(graph: Graph, plan: ElkPlan, edge: string): Vec2[] {
  const e = graph.edges.find((x) => x.id === edge)!;
  const portAt = (id: string, port: string) => {
    const n = graph.node(id)!;
    return portPoints(n, plan.moves.get(id) ?? n.bounds).find((p) => p.id === port)!.point;
  };
  const ports = plan.ports!.get(edge)!;
  return [portAt(e.from, ports.from!), ...(plan.waypoints?.get(edge) ?? []), portAt(e.to, ports.to!)];
}

const square = (route: readonly Vec2[]) => route.slice(1).every((p, i) => p.x === route[i]!.x || p.y === route[i]!.y);

/** Whether the segment `a`–`b` runs through the inside of `box`, not just along its edge. */
function crosses(a: Vec2, b: Vec2, box: GraphNode['bounds']): boolean {
  for (let t = 0.05; t < 1; t += 0.05) {
    const p = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    if (p.x > box.x + 1e-6 && p.x < box.x + box.width - 1e-6 && p.y > box.y + 1e-6 && p.y < box.y + box.height - 1e-6) return true;
  }
  return false;
}

function expectDrawnAsRouted(graph: Graph, plan: ElkPlan, orthogonal: boolean): void {
  for (const [id, route] of plan.routes) {
    expect(drawn(graph, plan, id), id).toEqual(route);
    if (orthogonal) expect(square(route), id).toBe(true);
  }
}

describe('elkPlan routes as the applied plan draws them', () => {
  it('a fan-out from one box, with and without margins', async () => {
    for (const margin of [undefined, { top: 10, right: 30, bottom: 20, left: 5 }]) {
      const wide = node('a', { bounds: { x: 0, y: 0, width: 600, height: 40 }, ...(margin ? { margin } : {}) });
      const graph = graphOf([wide, node('b'), node('c', margin ? { margin } : {}), node('d'), node('e')],
        ['b', 'c', 'd', 'e'].map((to) => ({ id: `a${to}`, from: 'a', to })));
      const plan = await elkPlan(graph);
      expectDrawnAsRouted(graph, plan, true);
      for (const id of ['ab', 'ac', 'ad', 'ae']) expect(plan.ports!.get(id)!.from).toBe('s');
    }
  });

  it('a node left where it is because its move is under the tolerance', async () => {
    const graph = graphOf([node('a'), node('b', { bounds: { x: 0, y: 200, width: 80, height: 40 } })], [{ id: 'ab', from: 'a', to: 'b' }]);
    const elk = laidAs([{ x: 0, y: 0 }, { x: 8, y: 200 }], [{ x: 40, y: 40 }, { x: 40, y: 120 }, { x: 48, y: 120 }, { x: 48, y: 200 }]);
    const plan = await elkPlan(graph, { elk, tolerance: 12 });
    expect(plan.moves.has('b')).toBe(false);
    expectDrawnAsRouted(graph, plan, true);
  });

  it('a pin held within the tolerance still counts as moved when ELK put it elsewhere', async () => {
    const graph = graphOf([node('a', { pinned: true }), node('b', { pinned: true, bounds: { x: 0, y: 200, width: 80, height: 40 } })], [{ id: 'ab', from: 'a', to: 'b' }]);
    const plan = await elkPlan(graph, { elk: laidAs([{ x: 0, y: 0 }, { x: 8, y: 200 }], [{ x: 40, y: 40 }, { x: 48, y: 200 }]), tolerance: 12 });
    expect([...plan.unheld]).toEqual(['b']);
  });

  it('a horizontal approach into the corner of a margin node takes its side port', async () => {
    const graph = graphOf([node('a'), node('b', { margin: { top: 30, right: 0, bottom: 0, left: 40 } })], [{ id: 'ab', from: 'a', to: 'b' }]);
    const plan = await elkPlan(graph, { elk: laidAs([{ x: 0, y: 0 }, { x: 300, y: 0 }], [{ x: 80, y: 10 }, { x: 300, y: 10 }]) });
    expect(plan.ports!.get('ab')!.to).toBe('w');
    expectDrawnAsRouted(graph, plan, true);
  });

  it('an approach to the one face with no port goes around the box to the port', async () => {
    const graph = graphOf([node('a'), node('b', { ports: [{ id: 'west', at: { u: 0, v: 0.5 } }] })], [{ id: 'ab', from: 'a', to: 'b' }]);
    const plan = await elkPlan(graph, { elk: laidAs([{ x: 200, y: 0 }, { x: 0, y: 0 }], [{ x: 200, y: 20 }, { x: 80, y: 20 }]) });
    expect(plan.ports!.get('ab')!.to).toBe('west');
    expectDrawnAsRouted(graph, plan, true);
    const route = plan.routes.get('ab')!;
    const b = { ...graph.node('b')!.bounds, ...plan.moves.get('b') };
    expect(route.slice(1).some((p, i) => crosses(route[i]!, p, b))).toBe(false);
  });

  it('an exit with two places leaves each edge by the one facing where it goes', async () => {
    const ports = [{ id: 'in', at: { u: 0.25, v: 0 } }, { id: 'x', at: { u: 0.5, v: 0 }, sites: [{ u: 0.5, v: 1 }] }];
    const graph = graphOf([node('s'), node('d', { ports }), node('l'), node('r')], [
      { id: 'sd', from: 's', to: 'd', toPort: 'in' },
      { id: 'dl', from: 'd', to: 'l', fromPort: 'x' },
      { id: 'dr', from: 'd', to: 'r', fromPort: 'x' },
      { id: 'ds', from: 'd', to: 's', fromPort: 'x' },
    ]);
    const plan = await elkPlan(graph);
    const d = graph.node('d')!;
    const sites = portSites(d, plan.moves.get('d') ?? d.bounds, 'x');
    for (const id of ['dl', 'dr', 'ds']) {
      const route = plan.routes.get(id)!;
      expect(route[0], id).toEqual(siteToward(sites, route[1]!)!.point);
      expect(square(route), id).toBe(true);
    }
    // Both targets sit in the rank below, so their edges leave by the bottom.
    for (const id of ['dl', 'dr']) expect(plan.routes.get(id)![0], id).toEqual(sites[1]!.point);
  });
});
