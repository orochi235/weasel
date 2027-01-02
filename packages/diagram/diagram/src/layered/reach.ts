/**
 * How far cluster boxes reach past each rank's band along the rank axis.
 */
import { maxOf, minOf } from '@weasel-js/geom';
import { rankInset } from '../cluster';
import { rankBoxOf, type MinWidthCluster } from '../chainClusters';
import type { Graph, GraphNode } from '../graph';
import { extent, type LayoutAxes, type Slot } from '../layout';

/** What {@link boxReach} reads of where the pass placed things. */
export interface PlacedBands {
  /** Each rank's band, `[start, end]` along the rank axis. */
  bands: readonly (readonly [number, number])[];
  /** Each node's slot, its low corner along the rank axis in `rank`. */
  slots: ReadonlyMap<string, Slot>;
}

/** For each rank, how far before its band (`lo`) and after it (`hi`) the
 *  boxes of the clusters starting or ending there reach. A box is measured as
 *  `boxAround` draws it around where its members were placed, nested boxes
 *  and a `minWidth` along x included, and reaches at least its insets past the
 *  band, nested insets adding to their parents'. */
export function boxReach(
  graph: Pick<Graph, 'clusters' | 'node'>,
  rows: readonly (readonly Pick<GraphNode, 'id'>[])[],
  axes: LayoutAxes,
  placed: PlacedBands,
): { lo: number[]; hi: number[] } {
  const lo = rows.map(() => 0);
  const hi = rows.map(() => 0);
  const clusters = graph.clusters ?? [];
  const byId = new Map(clusters.map((g) => [g.id, g]));
  const rowOf = new Map<string, number>();
  rows.forEach((row, r) => row.forEach((n) => rowOf.set(n.id, r)));
  const span = new Map<string, [number, number]>();
  for (const g of clusters) {
    const rs = g.members.map((m) => rowOf.get(m)).filter((r): r is number => r !== undefined);
    if (rs.length > 0) span.set(g.id, [minOf(rs), maxOf(rs)]);
  }

  const children = new Map<string, string[]>();
  for (const g of clusters) if (g.parent !== undefined) children.set(g.parent, [...(children.get(g.parent) ?? []), g.id]);
  const boxes = new Map<string, MinWidthCluster>(clusters.map((g) => [g.id, {
    id: g.id,
    // `boxAround` widens a box along x only.
    ...(axes.rank === 0 && g.minWidth !== undefined ? { minWidth: g.minWidth } : {}),
    inset: rankInset(g.inset, axes),
    children: children.get(g.id) ?? [],
    before: -1,
    after: -1,
  }]));
  const membersSpan = (id: string) => {
    let [from, to] = [Infinity, -Infinity];
    for (const m of byId.get(id)?.members ?? []) {
      const slot = placed.slots.get(m);
      const node = graph.node(m);
      if (slot === undefined || node === undefined || !rowOf.has(m)) continue;
      [from, to] = [Math.min(from, slot.rank), Math.max(to, slot.rank + extent(node.bounds, axes.rank))];
    }
    return { lo: from, hi: to };
  };

  for (const g of clusters) {
    const own = span.get(g.id);
    if (own === undefined) continue;
    const box = rankBoxOf(boxes, boxes.get(g.id)!, g.minWidth !== undefined && axes.rank === 0 ? g.minWidth : 0, membersSpan);
    const drawn = { lo: placed.bands[own[0]]![0] - box.lo, hi: box.hi - placed.bands[own[1]]![1] };
    for (const [side, out] of [[0, lo], [1, hi]] as const) {
      let reach = 0;
      for (let h = byId.get(g.id); h !== undefined; h = h.parent === undefined ? undefined : byId.get(h.parent)) {
        if (span.get(h.id)?.[side] !== own[side]) break;
        reach += rankInset(h.inset, axes)[side === 0 ? 'lo' : 'hi'];
      }
      const past = side === 0 ? drawn.lo : drawn.hi;
      out[own[side]] = Math.max(out[own[side]]!, reach, Number.isFinite(past) ? past : 0);
    }
  }
  return { lo, hi };
}
