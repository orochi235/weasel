import type { Graph, GraphCluster, GraphEdge, GraphNode } from '@weasel-js/diagram/layout';

export const INSET = { top: 30, right: 12, bottom: 12, left: 12 };

export function node(id: string, extra: Partial<GraphNode> = {}): GraphNode {
  return { id, bounds: { x: 0, y: 0, width: 80, height: 40 }, pinned: false, ...extra };
}

export function graphOf(nodes: GraphNode[], edges: GraphEdge[], clusters: GraphCluster[] = []): Graph {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  return {
    nodes,
    edges,
    clusters,
    node: (id) => byId.get(id),
    outgoing: (id) => edges.filter((e) => e.from === id),
    incoming: (id) => edges.filter((e) => e.to === id),
  };
}
