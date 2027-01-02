/**
 * Reading a laid-out ELK graph back into the diagram's terms. The graph went
 * in asking for root coordinates (`elk.json.shapeCoords` and `edgeCoords`), so
 * every position read here is already in one frame, ELK's.
 */
import type { Point as Vec2 } from '@weasel-js/geom';
import type { Bounds } from '@weasel-js/diagram/layout';
import type { ElkEdgeSection, ElkExtendedEdge, ElkNode } from 'elkjs/lib/elk-api.js';
import type { ElkIndex } from './toElk';

/** Everything ELK placed, keyed by the graph's ids, in ELK's frame. */
export interface ElkPlacement {
  /** Each participant's top-left. */
  nodes: Map<string, Vec2>;
  /** Each cluster's box. */
  clusters: Map<string, Bounds>;
  /** Each drawn edge's route, end to end. */
  routes: Map<string, Vec2[]>;
  /** Each labeled edge's label box. */
  labels: Map<string, Bounds>;
}

export function fromElk(root: ElkNode, index: ElkIndex): ElkPlacement {
  const out: ElkPlacement = { nodes: new Map(), clusters: new Map(), routes: new Map(), labels: new Map() };
  const edges: ElkExtendedEdge[] = [];
  const visit = (n: ElkNode) => {
    edges.push(...(n.edges ?? []));
    for (const child of n.children ?? []) {
      const at = placedAt(child);
      const node = index.nodes.get(child.id);
      if (node !== undefined && at !== undefined) out.nodes.set(node.id, at);
      const cluster = index.clusters.get(child.id);
      if (cluster !== undefined && at !== undefined) out.clusters.set(cluster.id, { ...at, width: child.width ?? 0, height: child.height ?? 0 });
      visit(child);
    }
  };
  visit(root);

  for (const e of edges) {
    const drawn = index.edges.get(e.id);
    if (drawn === undefined) continue;
    const route: Vec2[] = [];
    for (const s of sectionOrder(e.sections ?? [])) route.push(s.startPoint, ...(s.bendPoints ?? []), s.endPoint);
    if (route.length > 0) out.routes.set(drawn.id, dedupe(route));
    const label = e.labels?.[0];
    const at = label !== undefined ? placedAt(label) : undefined;
    if (at !== undefined && drawn.label !== undefined) out.labels.set(drawn.id, { ...at, width: label!.width ?? 0, height: label!.height ?? 0 });
  }
  return out;
}

/** Where ELK put a shape's top-left, or nothing where it left the shape unplaced: a runner need not place every one. */
function placedAt(shape: { x?: number; y?: number }): Vec2 | undefined {
  return shape.x !== undefined && shape.y !== undefined ? { x: shape.x, y: shape.y } : undefined;
}

/** An edge's sections from source to target, following the links between them, which ELK need not list in that
 *  order. Sections the links do not chain follow in the order ELK lists them. */
function sectionOrder(sections: readonly ElkEdgeSection[]): ElkEdgeSection[] {
  // ELK may give a link from one side only, so a link is read from whichever of its two sections names it.
  const follows = (a: ElkEdgeSection, b: ElkEdgeSection) =>
    a !== b && ((a.outgoingSections ?? []).includes(b.id) || (b.incomingSections ?? []).includes(a.id));
  const first = sections.find((s) => !sections.some((p) => follows(p, s)));
  const out: ElkEdgeSection[] = [];
  for (let at = first; at !== undefined && !out.includes(at); at = sections.find((s) => follows(at!, s))) out.push(at);
  return [...out, ...sections.filter((s) => !out.includes(s))];
}

/** A route with no point repeated back to back, as where consecutive sections of one edge share their joining point. */
export function dedupe(route: readonly Vec2[]): Vec2[] {
  return route.filter((p, i) => i === 0 || p.x !== route[i - 1]!.x || p.y !== route[i - 1]!.y);
}
