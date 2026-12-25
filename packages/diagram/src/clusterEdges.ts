/**
 * Edges that end at a cluster, resolved to the member nodes a layout can rank.
 */
import type { GraphCluster, GraphEdge } from './graph';

/** The members of a cluster an edge into it arrives at, and those one out of it leaves from. */
interface Boundary {
  entries: readonly string[];
  exits: readonly string[];
}

/** Resolves an edge to the nodes at each of its ends, or `null` for one between a cluster and something inside it. */
function endResolver(
  edges: readonly GraphEdge[],
  byId: ReadonlyMap<string, GraphCluster>,
): (edge: GraphEdge) => { froms: readonly string[]; tos: readonly string[] } | null {
  const membersOf = new Map([...byId.values()].map((g) => [g.id, new Set(g.members)]));
  /** Whether `id`, a node or a cluster, is `cluster` or somewhere inside it. */
  const within = (id: string, cluster: string): boolean => {
    if (!byId.has(id)) return membersOf.get(cluster)!.has(id);
    for (let at: string | undefined = id; at !== undefined; at = byId.get(at)?.parent) {
      if (at === cluster) return true;
    }
    return false;
  };

  const boundaries = new Map<string, Boundary>();
  const boundaryOf = (g: GraphCluster): Boundary => {
    const known = boundaries.get(g.id);
    if (known !== undefined) return known;
    const inside = (id: string) => id !== g.id && within(id, g.id);
    const pointedAt = new Set<string>();
    const pointing = new Set<string>();
    for (const e of edges) {
      if (e.from === e.to || !inside(e.from) || !inside(e.to)) continue;
      const ends = endsOf(e);
      ends?.froms.forEach((id) => pointing.add(id));
      ends?.tos.forEach((id) => pointedAt.add(id));
    }
    const entries = g.members.filter((m) => !pointedAt.has(m));
    const exits = g.members.filter((m) => !pointing.has(m));
    const boundary = { entries: entries.length > 0 ? entries : g.members, exits: exits.length > 0 ? exits : g.members };
    boundaries.set(g.id, boundary);
    return boundary;
  };
  const endsOf = (e: GraphEdge) => {
    const from = byId.get(e.from);
    const to = byId.get(e.to);
    if ((from !== undefined && within(e.to, from.id)) || (to !== undefined && within(e.from, to.id))) return null;
    return {
      froms: from !== undefined ? boundaryOf(from).exits : [e.from],
      tos: to !== undefined ? boundaryOf(to).entries : [e.to],
    };
  };
  return endsOf;
}

/**
 * Edges as a layout should rank by: one into a cluster arrives at its entry
 * members — those no other member points at, itself or through a nested cluster —
 * and one out of it leaves from its exit members. A cluster with no such member, a pure cycle, is all entries and
 * all exits. An edge between a cluster and something inside it, a member or a
 * nested cluster, is that cluster's internal business and ranks nothing beyond
 * what its member-to-member edges already do.
 */
export function expandClusterEdges(
  edges: readonly GraphEdge[],
  clusters: readonly GraphCluster[],
): GraphEdge[] {
  const byId = new Map(clusters.map((g) => [g.id, g]));
  if (byId.size === 0) return [...edges];
  const endsOf = endResolver(edges, byId);
  const taken = new Set(edges.map((e) => e.id));

  const out: GraphEdge[] = [];
  for (const e of edges) {
    const fromNode = !byId.has(e.from);
    const toNode = !byId.has(e.to);
    if (fromNode && toNode) {
      out.push(e);
      continue;
    }
    const ends = endsOf(e);
    if (ends === null) continue;
    let k = 0;
    const nextId = (): string => {
      let id = `${e.id}#${k++}`;
      while (taken.has(id)) id = `${e.id}#${k++}`;
      taken.add(id);
      return id;
    };
    // A port names a place on a node, so only a node end keeps its own.
    const ports = {
      ...(fromNode && e.fromPort !== undefined ? { fromPort: e.fromPort } : {}),
      ...(toNode && e.toPort !== undefined ? { toPort: e.toPort } : {}),
      ...(e.label !== undefined ? { label: e.label } : {}),
      ...(e.labelId !== undefined ? { labelId: e.labelId } : {}),
      ...(e.regionEndpoint ? { regionEndpoint: true as const } : {}),
      ...(e.waypoints !== undefined ? { waypoints: e.waypoints } : {}),
      ...(e.authored ? { authored: true } : {}),
    };
    // A port named at a cluster end is the cluster box's, which the edge as drawn is drawn to.
    const origin = {
      id: e.id,
      from: e.from,
      to: e.to,
      ...(!fromNode && e.fromPort !== undefined ? { fromPort: e.fromPort } : {}),
      ...(!toNode && e.toPort !== undefined ? { toPort: e.toPort } : {}),
    };
    for (const from of ends.froms) {
      for (const to of ends.tos) out.push({ id: nextId(), from, to, ...ports, origin });
    }
  }
  return out;
}
