import type { Point as Vec2 } from '@weasel-js/geom';
import type { Graph, GraphCluster, GraphEdge, GraphNode } from '@weasel-js/diagram/layout';
import type { ElkNode } from 'elkjs/lib/elk-api.js';
import type { ElkRunner } from './elkPlan';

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

/** An ELK that puts each footprint at `at`, in the graph's node order, and routes every edge along `route`. */
export function laidAs(at: Vec2[], route: Vec2[]): ElkRunner {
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
