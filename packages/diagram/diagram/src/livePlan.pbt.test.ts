/**
 * `sameGraph` against a plain model of a graph: the same set of nodes, the same edges by id and ends, and every
 * node in the same box. Ids draw on the characters a string key would join with, so a spelling that confuses two
 * graphs shows.
 */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { graphOf, type Graph, type GraphCluster, type GraphEdge, type GraphNode } from './graph';
import { sameGraph } from './livePlan';
import { runs, tally, timeoutFor } from './pbt.fixture';

const RUNS = 400;

const ID = fc.constantFrom('a', 'b', 'c', 'a,b', 'b,c', 'a>b', 'b>c', 'a|b', '|', ',', '>', '');
const BOX = fc.record({ x: fc.integer({ min: 0, max: 2 }), y: fc.constant(0), width: fc.constant(10), height: fc.constant(10) });

const graphArb: fc.Arbitrary<Graph> = fc.uniqueArray(ID, { maxLength: 6 }).chain((ids) => fc.tuple(
  fc.tuple(...ids.map((id) => BOX.map((bounds): GraphNode => ({ id, bounds, pinned: false })))),
  ids.length === 0 ? fc.constant([]) : fc.array(fc.tuple(fc.constantFrom(...ids), fc.constantFrom(...ids)), { maxLength: 4 }),
)).map(([nodes, ends]) => graphOf(nodes, ends.map(([from, to], i): GraphEdge => ({ id: `e${i}`, from, to }))));

function modelSame(a: Graph, b: Graph): boolean {
  if (a.nodes.length !== b.nodes.length) return false;
  for (const n of a.nodes) {
    const m = b.node(n.id);
    if (m === undefined || JSON.stringify(m.bounds) !== JSON.stringify(n.bounds)) return false;
  }
  const ends = (g: Graph) => g.edges.map((e) => JSON.stringify([e.id, e.from, e.to])).sort();
  return JSON.stringify(ends(a)) === JSON.stringify(ends(b));
}

/** `g` with its nodes and edges in another order. */
const shuffled = (g: Graph, seed: number): Graph => {
  const turn = <T,>(xs: readonly T[]) => xs.map((x, i) => ({ x, k: (i * 7919 + seed) % 101 })).sort((p, q) => p.k - q.k).map(({ x }) => x);
  return graphOf(turn(g.nodes), turn(g.edges), turn(g.clusters ?? []));
};

/** Two graphs: drawn apart, or one drawn and the other its nodes with an edge redrawn or a box moved. */
const pairArb: fc.Arbitrary<[Graph, Graph]> = fc.oneof(
  fc.tuple(graphArb, graphArb),
  graphArb.chain((a) => fc.tuple(
    fc.constant(a),
    fc.record({
      edge: a.nodes.length === 0 ? fc.constant(null) : fc.tuple(fc.nat(), fc.constantFrom(...a.nodes.map((n) => n.id)), fc.constantFrom(...a.nodes.map((n) => n.id))),
      move: fc.option(fc.nat(), { nil: null }),
      seed: fc.nat(),
    }).map(({ edge, move, seed }) => {
      const nodes = a.nodes.map((n, i) => (move !== null && i === move % a.nodes.length ? { ...n, bounds: { ...n.bounds, x: n.bounds.x + 1 } } : n));
      const edges = a.edges.map((e, i) => (edge !== null && i === edge[0] % a.edges.length ? { ...e, from: edge[1], to: edge[2] } : e));
      return shuffled(graphOf(nodes, edges), seed);
    }),
  )),
);

describe('sameGraph', () => {
  it('answers whether two graphs hold the same nodes, edges, and boxes', async () => {
    const seen = tally();
    await fc.assert(fc.property(pairArb, ([a, b]) => {
      const want = modelSame(a, b);
      seen.count(want ? 'same' : 'different');
      expect(sameGraph(a, b)).toBe(want);
    }), runs(RUNS));
    seen.atLeast('same', RUNS / 10);
    seen.atLeast('different', RUNS / 4);
  }, timeoutFor(RUNS, 1));

  it('reads a graph as itself in any order', async () => {
    await fc.assert(fc.property(graphArb, fc.nat(), (g, seed) => {
      expect(sameGraph(g, shuffled(g, seed))).toBe(true);
    }), runs(RUNS));
  }, timeoutFor(RUNS, 1));

  it('reads a graph with any one field of one node, edge, or cluster changed as a different graph', async () => {
    const node = (id: string): GraphNode => ({ id, bounds: { x: 0, y: 0, width: 10, height: 10 }, pinned: false });
    const base = () => graphOf(
      [{ ...node('a'), cluster: 'k', margin: { top: 1, right: 1, bottom: 1, left: 1 }, ports: [{ id: 'p', at: { u: 1, v: 0.5 } }] }, node('b')],
      [{ id: 'e', from: 'a', to: 'b', fromPort: 'p', label: { width: 20, height: 8 }, waypoints: [{ x: 5, y: 5 }] }],
      [{ id: 'k', members: ['a'], inset: { top: 2, right: 2, bottom: 2, left: 2 } }],
    );
    type Change = (g: { nodes: GraphNode[]; edges: GraphEdge[]; clusters: GraphCluster[] }) => void;
    const changes: Record<string, Change> = {
      'bounds.y': (g) => { g.nodes[0] = { ...g.nodes[0]!, bounds: { ...g.nodes[0]!.bounds, y: 1 } }; },
      'bounds.width': (g) => { g.nodes[1] = { ...g.nodes[1]!, bounds: { ...g.nodes[1]!.bounds, width: 11 } }; },
      pinned: (g) => { g.nodes[1] = { ...g.nodes[1]!, pinned: true }; },
      cluster: (g) => { const { cluster: _c, ...rest } = g.nodes[0]!; g.nodes[0] = rest; },
      margin: (g) => { g.nodes[0] = { ...g.nodes[0]!, margin: { top: 2, right: 1, bottom: 1, left: 1 } }; },
      'port place': (g) => { g.nodes[0] = { ...g.nodes[0]!, ports: [{ id: 'p', at: { u: 0, v: 0.5 } }] }; },
      'port name': (g) => { g.nodes[0] = { ...g.nodes[0]!, ports: [{ id: 'q', at: { u: 1, v: 0.5 } }] }; },
      'edge id': (g) => { g.edges[0] = { ...g.edges[0]!, id: 'f' }; },
      'edge ends': (g) => { g.edges[0] = { ...g.edges[0]!, from: 'b', to: 'a' }; },
      toPort: (g) => { g.edges[0] = { ...g.edges[0]!, toPort: 'p' }; },
      'label room': (g) => { g.edges[0] = { ...g.edges[0]!, label: { width: 21, height: 8 } }; },
      waypoints: (g) => { g.edges[0] = { ...g.edges[0]!, waypoints: [{ x: 5, y: 6 }] }; },
      authored: (g) => { g.edges[0] = { ...g.edges[0]!, authored: true }; },
      'cluster inset': (g) => { g.clusters[0] = { ...g.clusters[0]!, inset: { top: 3, right: 2, bottom: 2, left: 2 } }; },
      'cluster members': (g) => { g.clusters[0] = { ...g.clusters[0]!, members: ['a', 'b'] }; },
    };
    await fc.assert(fc.property(fc.constantFrom(...Object.keys(changes)), fc.nat(), (name, seed) => {
      const g = base();
      const parts = { nodes: [...g.nodes], edges: [...g.edges], clusters: [...g.clusters ?? []] };
      changes[name]!(parts);
      expect(sameGraph(g, shuffled(graphOf(parts.nodes, parts.edges, parts.clusters), seed))).toBe(false);
      expect(sameGraph(g, base())).toBe(true);
    }), runs(RUNS / 4));
  }, timeoutFor(RUNS / 4, 1));
});

