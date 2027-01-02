/**
 * Clusters in the `chain` layout: each cluster's members hang in one stretch of
 * columns, nothing else hangs among them, and the gaps along the line leave
 * room for its box.
 *
 * The gaps between levels of hung nodes, across the line, leave room for
 * boxes the same way.
 *
 * The line's order is the signal's order, so a cluster whose line members a
 * non-member splits keeps its box over that non-member, though not over what
 * hangs on it.
 */
import { maxOf, minOf } from '@weasel-js/geom';
import type { Hanging } from './chainRoutes';
import { rankGaps, rankInset } from './cluster';
import type { Graph, GraphCluster, GraphNode } from './graph';
import { extent, type LayoutAxes, type Slot } from './layout';

function depths(clusters: readonly GraphCluster[]): Map<string, number> {
  const byId = new Map(clusters.map((g) => [g.id, g]));
  const depth = new Map<string, number>();
  const of = (g: GraphCluster): number => {
    if (!depth.has(g.id)) {
      const parent = g.parent === undefined ? undefined : byId.get(g.parent);
      depth.set(g.id, parent === undefined ? 0 : of(parent) + 1);
    }
    return depth.get(g.id)!;
  };
  clusters.forEach(of);
  return depth;
}

const deepestFirst = (clusters: readonly GraphCluster[]): GraphCluster[] => {
  const depth = depths(clusters);
  return [...clusters].sort((p, q) => depth.get(q.id)! - depth.get(p.id)!);
};

/**
 * Re-hang `hanging` so clusters stay together. A hung member moves to the line
 * member of its own cluster (or the nearest enclosing one that has any) nearest
 * along the line to where it first hung. A cluster with no line member hangs
 * all its members on the owner most of them had, ties going to the earliest
 * on the line. A non-member hung in a column a cluster's box spans moves out
 * past that cluster's deepest member, keeping its order.
 */
export function clusterHanging(graph: Graph, line: readonly GraphNode[], hanging: Hanging): Hanging {
  const clusters = graph.clusters ?? [];
  if (clusters.length === 0) return hanging;
  const index = new Map(line.map((n, i) => [n.id, i]));
  const byId = new Map(clusters.map((g) => [g.id, g]));
  const onLine = new Map(clusters.map((g) => [g.id, g.members.filter((m) => index.has(m))]));
  const owner = new Map(hanging.owner);

  for (const node of graph.nodes) {
    if (index.has(node.id)) continue;
    const first = index.get(hanging.owner.get(node.id)!)!;
    for (let g = node.cluster === undefined ? undefined : byId.get(node.cluster); g !== undefined;
      g = g.parent === undefined ? undefined : byId.get(g.parent)) {
      const members = onLine.get(g.id)!;
      if (members.length === 0) continue;
      owner.set(node.id, nearest(members, first, index));
      break;
    }
  }
  // Deepest first, so an enclosing cluster with no line member settles last.
  const ordered = deepestFirst(clusters);
  for (const g of ordered) {
    if (onLine.get(g.id)!.length > 0) continue;
    const hung = g.members.filter((m) => owner.has(m));
    if (hung.length === 0) continue;
    const counts = new Map<string, number>();
    for (const m of hung) counts.set(owner.get(m)!, (counts.get(owner.get(m)!) ?? 0) + 1);
    let best = owner.get(hung[0]!)!;
    for (const [id, n] of counts) {
      const lead = counts.get(best)!;
      if (n > lead || (n === lead && index.get(id)! < index.get(best)!)) best = id;
    }
    for (const m of hung) owner.set(m, best);
  }
  return { owner, level: clearColumns(graph, ordered, index, owner, hanging.level) };
}

function nearest(members: readonly string[], from: number, index: ReadonlyMap<string, number>): string {
  let best = members[0]!;
  for (const m of members) {
    const d = Math.abs(index.get(m)! - from);
    const lead = Math.abs(index.get(best)! - from);
    if (d < lead || (d === lead && index.get(m)! < index.get(best)!)) best = m;
  }
  return best;
}

/** Move what hangs under each cluster's box, and is not in it, out past its
 *  deepest member. The box is one rectangle over every column from its first
 *  member's to its last. Clusters with a line member go last, since a box that
 *  starts at the line has to come first, and nothing moves the members of one
 *  but a cluster inside it: two such boxes over one column overlap whatever
 *  hangs where. */
function clearColumns(
  graph: Graph,
  ordered: readonly GraphCluster[],
  index: ReadonlyMap<string, number>,
  owner: ReadonlyMap<string, string>,
  start: ReadonlyMap<string, number>,
): Map<string, number> {
  const level = new Map(start);
  const columns: string[][] = Array.from(index, () => []);
  const columnOf = (id: string): number => index.get(owner.get(id)!)!;
  for (const node of graph.nodes) if (!index.has(node.id)) columns[columnOf(node.id)]!.push(node.id);

  const atLine = ordered.filter((g) => g.members.some((m) => index.has(m)));
  const offLine = ordered.filter((g) => !atLine.includes(g));
  const enclosing = enclosingIds(ordered);
  for (const g of [...offLine, ...atLine]) {
    const placed = g.members.filter((m) => owner.has(m));
    if (placed.length === 0) continue;
    const members = new Set(g.members);
    const fixed = new Set(atLine.filter((h) => h !== g && !enclosing(g).has(h.id)).flatMap((h) => h.members));
    const low = minOf(placed, (m) => level.get(m)!);
    const deep = maxOf(placed, (m) => level.get(m)!);
    for (const hung of columns.slice(minOf(placed, columnOf), maxOf(placed, columnOf) + 1)) {
      clearColumn(hung.filter((id) => !members.has(id) && !fixed.has(id) && level.get(id)! >= low), deep, level);
    }
  }
  return level;
}

/** Move `movers` out past level `deep`, keeping their order, when any of them hangs no deeper than it. */
function clearColumn(movers: readonly string[], deep: number, level: Map<string, number>): void {
  if (!movers.some((id) => level.get(id)! <= deep)) return;
  const steps = [...new Set(movers.map((id) => level.get(id)!))].sort((p, q) => p - q);
  for (const id of movers) level.set(id, deep + 1 + steps.indexOf(level.get(id)!));
}

/** Answers the ids of the clusters a cluster is nested in, all the way up. */
function enclosingIds(clusters: readonly GraphCluster[]): (g: GraphCluster) => ReadonlySet<string> {
  const byId = new Map(clusters.map((g) => [g.id, g]));
  return (g) => {
    const out = new Set<string>();
    for (let at = g.parent; at !== undefined && !out.has(at); at = byId.get(at)?.parent) out.add(at);
    return out;
  };
}

/** The gap after each line node but the last, widened for cluster boxes as
 *  {@link bandGaps} widens them. `packed` is every node's slot with all gaps
 *  zero. */
export function lineGaps(
  graph: Graph,
  line: readonly GraphNode[],
  hanging: Hanging,
  rankGap: number,
  axes: LayoutAxes,
  packed: ReadonlyMap<string, Slot>,
): number[] {
  const index = new Map(line.map((n, i) => [n.id, i]));
  const columns = line.map((n) => [n]);
  for (const node of graph.nodes) {
    if (!index.has(node.id)) columns[index.get(hanging.owner.get(node.id)!)!]!.push(node);
  }
  return bandGaps(graph, columns, axes, columns.slice(1).map(() => rankGap), (id) => packed.get(id)?.rank);
}

/**
 * The gap after each level of hung nodes but the last, the line being level 0:
 * `base`, widened for cluster boxes as {@link bandGaps} widens them, so a box
 * holding a column's deeper members keeps its inset clear of the outsiders
 * hung past it. `levelSize` is each level's depth across the line, and
 * `before` hangs them on the low side.
 */
export function levelGaps(
  graph: Graph,
  hanging: Hanging,
  levelSize: readonly number[],
  axes: LayoutAxes,
  before: boolean,
  base: readonly number[],
): number[] {
  const levels: GraphNode[][] = Array.from(levelSize, () => []);
  for (const node of graph.nodes) (levels[hanging.level.get(node.id)!] ??= []).push(node);
  const outward: LayoutAxes = { rank: axes.cross, cross: axes.rank, sign: before ? -1 : 1 };
  const from: number[] = [0];
  for (let k = 1; k < levelSize.length; k++) from[k] = from[k - 1]! + (levelSize[k - 1] ?? 0);
  return bandGaps(graph, levels, outward, base, (id) => {
    const node = graph.node(id);
    const at = hanging.level.get(id);
    if (node === undefined || at === undefined) return undefined;
    // A line node is centered in its band; a hung one sits against the edge facing the line.
    return at === 0 ? (levelSize[0]! - extent(node.bounds, outward.rank)) / 2 : from[at]!;
  });
}

/**
 * The gap after each rank but the last, `rankGap` widened for cluster boxes as {@link bandGaps}
 * widens them, each node centered in its rank's band, as layered and tree layouts place them.
 */
export function rankedGaps(graph: Graph, rows: readonly (readonly GraphNode[])[], axes: LayoutAxes, rankGap: number): number[] {
  const depth = rows.map((row) => maxOf(row, (n) => extent(n.bounds, axes.rank)));
  const from: number[] = [0];
  for (let k = 1; k < rows.length; k++) from[k] = from[k - 1]! + depth[k - 1]!;
  const start = new Map<string, number>();
  rows.forEach((row, k) => row.forEach((n) => start.set(n.id, from[k]! + (depth[k]! - extent(n.bounds, axes.rank)) / 2)));
  return bandGaps(graph, rows, axes, rows.slice(1).map(() => rankGap), (id) => start.get(id));
}

/**
 * `gaps`, the gap after each band of nodes but the last, widened by the
 * insets of the clusters that end at the band before it or start at the one
 * after, the way `rankGaps` widens a layered layout's ranks. Then, where the
 * bands follow one another along x, each cluster's gaps on either side widen by
 * half of what its box falls short of its `minWidth`. `axes.rank` is the axis
 * the bands follow one another along, `axes.sign` which way, and `start` is
 * where a node starts along it with every gap zero.
 */
export function bandGaps(
  graph: Graph,
  bands: readonly (readonly GraphNode[])[],
  axes: LayoutAxes,
  gaps: readonly number[],
  start: (id: string) => number | undefined,
): number[] {
  const insets = rankGaps(graph, bands, axes, 0);
  const out = gaps.map((gap, i) => gap + (insets[i] ?? 0));
  const clusters = graph.clusters ?? [];
  if (axes.rank !== 0 || !clusters.some((g) => g.minWidth !== undefined)) return out;

  const bandOf = new Map<string, number>();
  bands.forEach((band, i) => band.forEach((n) => bandOf.set(n.id, i)));
  const children = new Map<string, string[]>();
  for (const g of clusters) if (g.parent !== undefined) children.set(g.parent, [...(children.get(g.parent) ?? []), g.id]);
  const byId = new Map(clusters.map((g) => [g.id, g]));
  const span = (id: string, now: readonly number[]) => {
    let [lo, hi] = [Infinity, -Infinity];
    for (const m of byId.get(id)!.members) {
      const at = start(m);
      const band = bandOf.get(m);
      const node = graph.node(m);
      if (at === undefined || band === undefined || node === undefined) continue;
      const from = at + now.slice(0, band).reduce((s, gap) => s + gap, 0);
      [lo, hi] = [Math.min(lo, from), Math.max(hi, from + extent(node.bounds, axes.rank))];
    }
    return { lo, hi };
  };
  widenForMinWidth(deepestFirst(clusters).map((g) => {
    const placed = g.members.flatMap((id) => (bandOf.has(id) && start(id) !== undefined ? [bandOf.get(id)!] : []));
    return {
      id: g.id,
      ...(g.minWidth !== undefined ? { minWidth: g.minWidth } : {}),
      inset: rankInset(g.inset, axes),
      children: children.get(g.id) ?? [],
      before: placed.length === 0 ? -1 : minOf(placed) - 1,
      after: placed.length === 0 ? -1 : maxOf(placed),
    };
  }), out, span);
  return out;
}

/** A cluster as {@link widenForMinWidth} reads it. */
export interface MinWidthCluster {
  id: string;
  minWidth?: number;
  /** Its box's inset before and after along the rank. */
  inset: { lo: number; hi: number };
  /** The clusters nested directly in it. */
  children: readonly string[];
  /** The index in the gaps of the gap before its first member and after its
   *  last; one out of range has no gap to widen. */
  before: number;
  after: number;
}

/**
 * Widen `gaps` in place so each cluster's box reaches its `minWidth`, half the
 * shortfall either side, with the box drawn as `boxAround` draws it: what its
 * members span, its children's boxes, grown by its inset, then widened evenly.
 * `clusters` runs deepest first, so a box sees its children already widened.
 * `span` is where a cluster's members start and end along the rank at the gaps
 * as they stand; `lo > hi` for a cluster with none placed.
 */
export function widenForMinWidth(
  clusters: readonly MinWidthCluster[],
  gaps: number[],
  span: (id: string, gaps: readonly number[]) => { lo: number; hi: number },
): void {
  const byId = new Map(clusters.map((g) => [g.id, g]));
  for (const g of clusters) {
    if (g.minWidth === undefined) continue;
    const box = rankBoxOf(byId, g, 0, (id) => span(id, gaps));
    if (!(box.lo <= box.hi)) continue;
    const half = Math.max(0, g.minWidth - (box.hi - box.lo)) / 2;
    if (g.before >= 0 && g.before < gaps.length) gaps[g.before]! += half;
    if (g.after >= 0 && g.after < gaps.length) gaps[g.after]! += half;
  }
}

/**
 * Where cluster `g`'s box starts and ends along the rank, drawn as `boxAround` draws it: what its members `span`,
 * its children's boxes (each widened to its own `minWidth`), grown by its inset, then widened evenly to `minWidth`.
 * `lo > hi` for a cluster with nothing placed.
 */
export function rankBoxOf(
  byId: ReadonlyMap<string, MinWidthCluster>,
  g: MinWidthCluster,
  minWidth: number,
  span: (id: string) => { lo: number; hi: number },
): { lo: number; hi: number } {
  let { lo, hi } = span(g.id);
  [lo, hi] = [lo - g.inset.lo, hi + g.inset.hi];
  for (const id of g.children) {
    const child = byId.get(id);
    if (child === undefined) continue;
    const box = rankBoxOf(byId, child, child.minWidth ?? 0, span);
    [lo, hi] = [Math.min(lo, box.lo - g.inset.lo), Math.max(hi, box.hi + g.inset.hi)];
  }
  const grow = Math.max(0, minWidth - (hi - lo)) / 2;
  return { lo: lo - grow, hi: hi + grow };
}
