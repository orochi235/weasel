import { describe, expect, it } from 'vitest';
import { diagramScene } from '../fromData';
import { graphOf, type Graph, type GraphNode } from '../graph';
import { layered, layeredPlan } from '../layered';
import { axesFor, planOf, type LayoutDirection } from '../layout';
import { levelRoutes } from './level';

/** Every node pinned where it is given, and an edge for each pair. */
function pinnedGraph(at: Record<string, { x: number; y: number; height?: number }>, pairs: [string, string][]): Graph {
  const nodes: GraphNode[] = Object.entries(at).map(([id, p]) => ({ id, bounds: { width: 80, height: 30, ...p }, pinned: true }));
  const edges = pairs.map(([from, to]) => ({ id: `${from}${to}`, from, to }));
  const byId = new Map(nodes.map((n) => [n.id, n]));
  return {
    nodes,
    edges,
    node: (id) => byId.get(id),
    outgoing: (id) => edges.filter((e) => e.from === id),
    incoming: (id) => edges.filter((e) => e.to === id),
  };
}

describe('layered, an edge between two nodes level along the rank axis', () => {
  it.each<[LayoutDirection, { x: number; y: number }, { from: string; to: string }]>([
    ['down', { x: 200, y: 0 }, { from: 'e', to: 'w' }],
    ['down', { x: -200, y: 10 }, { from: 'w', to: 'e' }],
    ['up', { x: 200, y: 0 }, { from: 'e', to: 'w' }],
    ['right', { x: 0, y: 100 }, { from: 's', to: 'n' }],
    ['left', { x: 0, y: -100 }, { from: 'n', to: 's' }],
  ])('laid out %s with b at %o, runs straight across between their facing sides', (direction, b, ports) => {
    const plan = layeredPlan(pinnedGraph({ a: { x: 0, y: 0 }, b }, [['a', 'b']]), { direction });
    expect(plan.ports.get('ab')).toEqual(ports);
    expect(plan.waypoints.get('ab')).toBeUndefined();
  });

  it('routes no authored edge, which layout leaves alone, even where the way around is clear', () => {
    const graph = pinnedGraph({ a: { x: 0, y: 0 }, m: { x: 200, y: 0 }, b: { x: 400, y: 0 } }, [['a', 'b']]);
    const edges = [{ ...graph.edges[0]!, authored: true, waypoints: [{ x: 40, y: -60 }, { x: 440, y: -60 }] }];
    const authored: Graph = { ...graph, edges, outgoing: (id) => edges.filter((e) => e.from === id), incoming: (id) => edges.filter((e) => e.to === id) };
    const plan = layeredPlan(authored, { rankGap: 96 });
    expect(plan.waypoints.has('ab')).toBe(false);
    const boxes = new Map(authored.nodes.map((n) => [n.id, n.bounds]));
    const level = levelRoutes({ graph: authored, boxes, axes: axesFor('down'), rankGap: 96 });
    expect(level.ports.has('ab')).toBe(false);
    expect(level.waypoints.has('ab')).toBe(false);
  });

  it('goes around beyond both, by the face toward the next rank, when a node sits between them', () => {
    const graph = pinnedGraph({ a: { x: 0, y: 0 }, m: { x: 200, y: 0 }, b: { x: 400, y: 0 } }, [['a', 'b']]);
    const plan = layeredPlan(graph, { rankGap: 96 });
    expect(plan.ports.get('ab')).toEqual({ from: 's', to: 's' });
    expect(plan.waypoints.get('ab')).toEqual([{ x: 40, y: 78 }, { x: 440, y: 78 }]);
  });

  it('goes around the way up, beyond both, when laid out up', () => {
    const graph = pinnedGraph({ a: { x: 0, y: 0 }, m: { x: 200, y: 0 }, b: { x: 400, y: 0 } }, [['a', 'b']]);
    const plan = layeredPlan(graph, { direction: 'up', rankGap: 96 });
    expect(plan.ports.get('ab')).toEqual({ from: 'n', to: 'n' });
    expect(plan.waypoints.get('ab')).toEqual([{ x: 40, y: -48 }, { x: 440, y: -48 }]);
  });

  it('turns short of a node beyond them that is nearer than half a rank gap', () => {
    const graph = pinnedGraph({ a: { x: 0, y: 0 }, m: { x: 200, y: 0 }, b: { x: 400, y: 0 }, z: { x: 200, y: 50 } }, [['a', 'b']]);
    const plan = layeredPlan(graph, { rankGap: 96 });
    expect(plan.waypoints.get('ab')).toEqual([{ x: 40, y: 40 }, { x: 440, y: 40 }]);
  });

  it('goes around past a node between them that reaches further toward the next rank than either end', () => {
    const graph = pinnedGraph({ a: { x: 0, y: 30, height: 40 }, c: { x: 200, y: 0, height: 140 }, b: { x: 400, y: 30, height: 40 } }, [['a', 'b']]);
    const plan = layeredPlan(graph, { rankGap: 96 });
    expect(plan.waypoints.get('ab')).toEqual([{ x: 40, y: 188 }, { x: 440, y: 188 }]);
  });

  it('goes around a node in the run between the ports the edge names, though clear of the one between their middles', () => {
    const graph = pinnedGraph({ a: { x: 0, y: 0, height: 60 }, m: { x: 200, y: 50, height: 20 }, b: { x: 400, y: 0, height: 60 } }, [['a', 'b']]);
    Object.assign(graph.edges[0]!, { fromPort: 's', toPort: 's' });
    expect(layeredPlan(graph, { rankGap: 96 }).waypoints.get('ab')).toBeDefined();
  });

  it('goes around a cluster box between them that neither end is in', () => {
    const graph = pinnedGraph({ a: { x: 0, y: 0 }, k1: { x: 200, y: -60 }, k2: { x: 200, y: 60 }, b: { x: 400, y: 0 } }, [['a', 'b']]);
    graph.nodes.find((n) => n.id === 'k1')!.cluster = 'K';
    graph.nodes.find((n) => n.id === 'k2')!.cluster = 'K';
    const clustered: Graph = { ...graph, clusters: [{ id: 'K', members: ['k1', 'k2'], inset: { top: 12, right: 12, bottom: 12, left: 12 } }] };
    const plan = layeredPlan(clustered, { rankGap: 96 });
    expect(plan.ports.get('ab')).toEqual({ from: 's', to: 's' });
    expect(plan.waypoints.get('ab')).toEqual([{ x: 40, y: 150 }, { x: 440, y: 150 }]);
  });

  it('runs straight across inside the cluster both ends are in', () => {
    const graph = pinnedGraph({ a: { x: 0, y: 0 }, b: { x: 400, y: 0 } }, [['a', 'b']]);
    for (const n of graph.nodes) n.cluster = 'K';
    const clustered: Graph = { ...graph, clusters: [{ id: 'K', members: ['a', 'b'], inset: { top: 12, right: 12, bottom: 12, left: 12 } }] };
    const plan = layeredPlan(clustered, { rankGap: 96 });
    expect(plan.ports.get('ab')).toEqual({ from: 'e', to: 'w' });
  });

  it('keeps the rank faces for nodes that are not level', () => {
    const plan = layeredPlan(pinnedGraph({ a: { x: 0, y: 0 }, b: { x: 200, y: 200 } }, [['a', 'b']]));
    expect(plan.ports.get('ab')).toEqual({ from: 's', to: 'n' });
  });

  it('names the side ports on the drawn edge', () => {
    const specs = diagramScene({
      nodes: [
        { id: 'a', lines: ['a'], at: { x: 0, y: 0 }, pinned: true },
        { id: 'b', lines: ['b'], at: { x: 300, y: 0 }, pinned: true },
      ],
      edges: [{ from: 'a', to: 'b' }],
    });
    const edge = specs.find((s) => s.id?.startsWith('edge:'))!.data!.diagram as { from: { port?: string }; to: { port?: string } };
    expect([edge.from.port, edge.to.port]).toEqual(['e', 'w']);
  });
});

const node = (id: string, x: number, y: number, width = 80, height = 30): GraphNode =>
  ({ id, bounds: { x, y, width, height }, pinned: true });

const route = (nodes: GraphNode[]) => levelRoutes({
  graph: graphOf(nodes, [{ id: 'ab', from: 'a', to: 'b' }]),
  boxes: new Map(nodes.map((n) => [n.id, n.bounds])),
  axes: axesFor('down'),
  rankGap: 96,
});

describe('level routes', () => {
  it('runs straight when a diagonal segment clears a node inside its bounding rectangle', () => {
    const result = route([node('a', 0, 0), node('b', 400, 20), node('obstacle', 100, 29, 40, 5)]);
    expect(result.ports.get('ab')).toEqual({ from: 'e', to: 'w' });
    expect(result.waypoints.has('ab')).toBe(false);
  });

  it('uses the other rank face when the preferred detour crosses a node on exit', () => {
    const result = route([node('a', 0, 0), node('b', 400, 0), node('middle', 200, 0, 80, 100), node('lower', 0, 50, 80, 140)]);
    expect(result.ports.get('ab')).toEqual({ from: 'n', to: 'n' });
    expect(result.waypoints.get('ab')).toEqual([{ x: 40, y: -48 }, { x: 440, y: -48 }]);
  });
});

it('uses the same margined footprints with either layered layout entry point', () => {
  const graph = pinnedGraph({ a: { x: 0, y: 0 }, b: { x: 100, y: 0 }, c: { x: 300, y: 80 } }, [['a', 'c']]);
  const a = graph.node('a')!;
  a.margin = { top: 0, right: 40, bottom: 10, left: 5 };
  a.cluster = 'C';
  const clustered: Graph = { ...graph, clusters: [{ id: 'C', members: ['a'], inset: { top: 0, right: 0, bottom: 0, left: 0 } }] };
  const direct = layeredPlan(clustered);
  expect(direct.unheld.has('b')).toBe(true);
  expect(direct).toEqual(planOf(layered, clustered));
});

it('detours on the side of the authored ports when the direct segment is blocked', () => {
  const graph = pinnedGraph({ a: { x: 0, y: 0 }, m: { x: 200, y: -10, height: 40 }, b: { x: 400, y: 0 } }, [['a', 'b']]);
  Object.assign(graph.edges[0]!, { fromPort: 'n', toPort: 'n' });
  const boxes = new Map(graph.nodes.map((n) => [n.id, n.bounds]));
  const route = levelRoutes({ graph, boxes, axes: axesFor('down'), rankGap: 96 }).waypoints.get('ab');
  expect(route?.[0]?.y).toBeLessThan(-10);
});

it('detours around a source whose authored port faces away from a level target', () => {
  const graph = pinnedGraph({ a: { x: 0, y: 0 }, b: { x: 400, y: 0 } }, [['a', 'b']]);
  Object.assign(graph.edges[0]!, { fromPort: 'w' });
  const boxes = new Map(graph.nodes.map((n) => [n.id, n.bounds]));
  expect(levelRoutes({ graph, boxes, axes: axesFor('down'), rankGap: 96 }).waypoints.get('ab')?.[0]?.x).toBe(0);
});

it('uses a cluster box as a level edge endpoint', () => {
  const base = pinnedGraph({ a: { x: 0, y: 0 }, b: { x: 400, y: 0 } }, []);
  const graph = graphOf([...base.nodes], [{ id: 'cb', from: 'C', to: 'b' }], [
    { id: 'C', members: ['a'], inset: { top: 12, right: 12, bottom: 12, left: 12 } },
  ]);
  const boxes = new Map(graph.nodes.map((n) => [n.id, n.bounds]));
  expect(levelRoutes({ graph, boxes, axes: axesFor('down'), rankGap: 96 }).ports.get('cb')).toEqual({ from: 'e', to: 'w' });
});

it.each([
  { id: 'custom', at: { u: 1, v: 1 / 6 }, normal: { x: -1, y: 0 }, sites: [{ u: 1, v: 5 / 6, normal: { x: 1, y: 0 } }] },
  { id: 'custom', at: { u: 0.5, v: 1 } },
])('checks the drawn site for a level route from port %o', (port) => {
  const graph = pinnedGraph({ a: { x: 0, y: 0 }, m: { x: 100, y: 23, height: 5 }, b: { x: 400, y: 0 } }, [['a', 'b']]);
  graph.node('a')!.ports = [port];
  if (port.sites) Object.assign(graph.edges[0]!, { fromPort: 'custom' });
  const boxes = new Map(graph.nodes.map((n) => [n.id, n.bounds]));
  const route = levelRoutes({ graph, boxes, axes: axesFor('down'), rankGap: 96 });
  expect(route.waypoints.has('ab')).toBe(true);
});
