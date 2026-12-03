import { forceCenter, forceCollide, forceLink, forceManyBody } from 'd3-force';
import type { SimulationForce, SimulationNode } from '@weasel-js/simulation';

export interface GraphNode extends SimulationNode {
  id: string;
  group: number;
}
export interface GraphLink {
  source: GraphNode | number | string;
  target: GraphNode | number | string;
}

/** One graph the demo can build: how big, and the forces that keep that many
 *  nodes inside roughly the same canvas. */
export interface GraphSize {
  count: number;
  links: number;
  /** Node radius, world px. */
  radius: number;
  charge: number;
  linkDistance: number;
}

/** The last is past what a diagram with a scene node per edge is sized for,
 *  which is the case the simulation loop and an edge layer exist for. */
export const GRAPH_SIZES: readonly GraphSize[] = [
  { count: 24, links: 30, radius: 8, charge: -80, linkDistance: 60 },
  { count: 400, links: 500, radius: 4, charge: -30, linkDistance: 24 },
  { count: 2000, links: 2500, radius: 2.5, charge: -12, linkDistance: 12 },
];

export const GROUP_COUNT = 5;

/** A random graph of `size`, scattered around the middle of `bounds`. Throws a
 *  RangeError when `size.links` is more than `size.count` nodes have distinct pairs. */
export function makeGraph(
  size: GraphSize,
  bounds: { width: number; height: number },
  random: () => number = Math.random,
): { nodes: GraphNode[]; links: GraphLink[] } {
  const spread = Math.min(bounds.width, bounds.height) / 2;
  const nodes: GraphNode[] = [];
  for (let i = 0; i < size.count; i++) {
    nodes.push({
      id: `n${i}`,
      group: i % GROUP_COUNT,
      x: bounds.width / 2 + (random() - 0.5) * spread,
      y: bounds.height / 2 + (random() - 0.5) * spread,
    });
  }
  const pairs = (size.count * (size.count - 1)) / 2;
  if (size.links > pairs) {
    throw new RangeError(`makeGraph: ${size.count} nodes have ${pairs} distinct pairs, not ${size.links}`);
  }
  const seen = new Set<number>();
  const links: GraphLink[] = [];
  const link = (a: number, b: number): void => {
    const key = Math.min(a, b) * size.count + Math.max(a, b);
    if (a === b || seen.has(key)) return;
    seen.add(key);
    links.push({ source: nodes[a].id, target: nodes[b].id });
  };
  // A random that keeps repeating itself would never finish; past this many
  // draws the rest are taken in order.
  for (let draws = 0; links.length < size.links && draws < size.links * 20 + 100; draws++) {
    link(Math.floor(random() * size.count), Math.floor(random() * size.count));
  }
  for (let a = 0; a < size.count && links.length < size.links; a++) {
    for (let b = a + 1; b < size.count && links.length < size.links; b++) link(a, b);
  }
  return { nodes, links };
}

/** d3-force's own forces for a graph of `size`. `forceLink` resolves each
 *  link's ids to node objects in place, which is what the edge layer reads. */
export function graphForces(
  size: GraphSize,
  links: GraphLink[],
  bounds: { width: number; height: number },
): SimulationForce<GraphNode>[] {
  return [
    forceManyBody<GraphNode>().strength(size.charge),
    forceLink<GraphNode, GraphLink>(links).id((n) => n.id).distance(size.linkDistance).strength(0.5),
    forceCollide<GraphNode>(size.radius + 2),
    forceCenter<GraphNode>(bounds.width / 2, bounds.height / 2),
  ];
}
