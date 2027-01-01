/**
 * Every rank laid out across again around the pins held so far. A cluster's
 * column (see `packClusters`) moves as one through every rank it spans, so
 * keeping clear of a pin never slides an outsider into a cluster's box or a
 * member out of it. A column holding a pin goes where its first pin puts it,
 * and widens to take in any other.
 */
import { maxOf, minOf } from '@weasel-js/geom';
import type { Graph, GraphCluster } from '../graph';
import { extent, type LayoutAxes } from '../layout';
import { clusterSpans } from './clusterSpans';
import type { Rows } from './types';

/** What {@link settleAcross} reads. */
export interface AcrossInput {
  graph: Graph;
  rows: Rows;
  /** Each node's low corner across the rank with no pins held. */
  preferred: ReadonlyMap<string, number>;
  /** The low corner across of each pin held. */
  held: ReadonlyMap<string, number>;
  axes: LayoutAxes;
  nodeGap: number;
}

/** A node, or a cluster's column, as it sits side by side with others. */
interface Item {
  /** Its low edge across, with its cluster's inset, when nothing is held. */
  pref: number;
  width: number;
  /** Where its low edge must go, when it holds a pin. */
  fixed?: number;
  /** The cluster whose column it is, if it is one. */
  cluster?: GraphCluster;
  /** The nodes it carries. */
  members: string[];
  /** Whether it spans more than one rank. */
  tall: boolean;
}

/** What every level of {@link settleAcross} shares. */
interface Context {
  input: AcrossInput;
  clusters: ReadonlyMap<string, GraphCluster>;
  rankOf: ReadonlyMap<string, number>;
  sizes: ReadonlyMap<string, number>;
  /** The clusters each node is in, outermost first. */
  chains: ReadonlyMap<string, readonly GraphCluster[]>;
}

const EPS = 1e-6;

/**
 * Each node's low corner across, or `undefined` when the held pins leave
 * something nowhere to go: a column too wide for the room between two pins, or
 * a cluster's box over a pin it does not hold.
 */
export function settleAcross(input: AcrossInput): Map<string, number> | undefined {
  const { graph, rows, axes } = input;
  const clusters = new Map((graph.clusters ?? []).map((g) => [g.id, g]));
  const rankOf = new Map<string, number>();
  const sizes = new Map<string, number>();
  const chains = new Map<string, GraphCluster[]>();
  for (const [r, row] of rows.entries()) {
    for (const node of row) {
      rankOf.set(node.id, r);
      sizes.set(node.id, extent(node.bounds, axes.cross));
      const chain: GraphCluster[] = [];
      for (let g = node.cluster === undefined ? undefined : clusters.get(node.cluster); g !== undefined; g = g.parent === undefined ? undefined : clusters.get(g.parent)) chain.unshift(g);
      chains.set(node.id, chain);
    }
  }
  const ctx: Context = { input, clusters, rankOf, sizes, chains };
  const out = new Map(input.preferred);
  return settleLevel(ctx, [...rankOf.keys()], 0, input.preferred, out) ? out : undefined;
}

/**
 * Lay `ids`, the nodes inside one cluster (or all of them, at `depth` 0), out
 * across around the pins among them, writing into `out`. A column holding a
 * pin moves as one to put its first pin in place, and is laid out inside the
 * same way, so a second pin elsewhere widens it.
 */
function settleLevel(ctx: Context, ids: readonly string[], depth: number, pref: ReadonlyMap<string, number>, out: Map<string, number>, ordered?: readonly string[]): boolean {
  const { held, nodeGap: gap } = ctx.input;
  const { items, byRank } = itemsAt(ctx, ids, depth, pref);
  for (const item of items) {
    const pin = item.members.find((id) => held.has(id));
    if (pin === undefined) continue;
    if (item.cluster === undefined) {
      item.fixed = held.get(pin)!;
      continue;
    }
    const shift = held.get(pin)! - pref.get(pin)!;
    const shifted = new Map(pref);
    for (const id of item.members) shifted.set(id, pref.get(id)! + shift);
    if (!settleLevel(ctx, item.members, depth + 1, shifted, out, item.cluster.ordered)) return false;
    Object.assign(item, spanOf(ctx, item.cluster, item.members, out));
    item.fixed = item.pref;
  }
  const xs = items.map((it) => it.fixed ?? it.pref);
  const center = (i: number) => xs[i]! + items[i]!.width / 2;
  const position = new Map(ordered?.map((id, i) => [id, i]));
  const priority = (i: number) => position.get(items[i]!.cluster?.id ?? items[i]!.members[0]!) ?? Infinity;
  const order = byRank.map((list) => [...list].sort((p, q) => (priority(p) - priority(q)) || center(p) - center(q) || p - q));
  squeeze(items, order, xs, gap);
  if (ordered === undefined) {
    placeTall(items, order, xs, gap);
  }
  for (const list of order) {
    if (ordered === undefined && !clear(items, list, xs, gap)) jump(items, list, xs, gap);
    if (!clear(items, list, xs, gap)) return false;
    if (ordered !== undefined && list.some((i, k) => k > 0 && center(i) < center(list[k - 1]!) - EPS)) return false;
  }
  for (const [i, item] of items.entries()) {
    if (item.fixed !== undefined && item.cluster !== undefined) continue;
    for (const id of item.members) out.set(id, item.fixed !== undefined ? item.fixed : pref.get(id)! + xs[i]! - item.pref);
  }
  return true;
}

function placeTall(items: readonly Item[], order: readonly number[][], xs: number[], gap: number): void {
  for (const [i, item] of items.entries()) {
    if (item.fixed !== undefined || !item.tall) continue;
    const neighbors = new Set(order.filter((rank) => rank.includes(i)).flat());
    neighbors.delete(i);
    const blocks = blocksOf(items, [...neighbors], xs, gap);
    const lo = jumpPast(xs[i]!, item.width, blocks, -1);
    const hi = jumpPast(xs[i]!, item.width, blocks, 1);
    xs[i] = Math.abs(lo - item.pref) < Math.abs(hi - item.pref) ? lo : hi;
  }
}

/** Pushed clear of what comes before, then pulled clear of what comes after,
 *  past every held item's far edge rather than only the neighbor's. A column
 *  takes the furthest any of its ranks asks for, so repeat until none moves. */
function squeeze(items: readonly Item[], order: readonly number[][], xs: number[], gap: number): void {
  const free = (i: number) => items[i]!.fixed === undefined;
  for (let moved = true, pass = 0; moved && pass <= items.length; pass++) {
    moved = false;
    for (const list of order) {
      let edge = -Infinity;
      for (const i of list) {
        if (free(i) && xs[i]! < edge - EPS) [xs[i], moved] = [edge, true];
        edge = Math.max(edge, xs[i]! + items[i]!.width + gap);
      }
    }
  }
  for (let moved = true, pass = 0; moved && pass <= items.length; pass++) {
    moved = false;
    for (const list of order) {
      let edge = Infinity;
      for (const i of [...list].reverse()) {
        const most = edge - items[i]!.width - gap;
        if (free(i) && xs[i]! > most + EPS) [xs[i], moved] = [most, true];
        edge = Math.min(edge, xs[i]!);
      }
    }
  }
}

/** The items side by side in each rank among `ids`: a node directly at this
 *  level, or the column of a cluster directly in it, reserved in every rank
 *  from that cluster's first member's to its last. */
function itemsAt(ctx: Context, ids: readonly string[], depth: number, pref: ReadonlyMap<string, number>): { items: Item[]; byRank: number[][] } {
  const items: Item[] = [];
  const byKey = new Map<string, number>();
  const ranks: [number, number][] = [];
  for (const id of ids) {
    const cluster = ctx.chains.get(id)![depth];
    const key = cluster?.id ?? `\u0000node:${id}`;
    const r = ctx.rankOf.get(id)!;
    let i = byKey.get(key);
    if (i === undefined) {
      i = items.length;
      byKey.set(key, i);
      items.push({ pref: 0, width: 0, members: [], tall: false, ...(cluster !== undefined ? { cluster } : {}) });
      ranks.push([r, r]);
    }
    items[i]!.members.push(id);
    ranks[i] = [Math.min(ranks[i]![0], r), Math.max(ranks[i]![1], r)];
  }
  for (const [i, item] of items.entries()) {
    Object.assign(item, spanOf(ctx, item.cluster, item.members, pref));
    item.tall = ranks[i]![0] !== ranks[i]![1];
  }
  const byRank: number[][] = ctx.input.rows.map(() => []);
  for (const [i, [lo, hi]] of ranks.entries()) for (let r = lo; r <= hi; r++) byRank[r]!.push(i);
  return { items, byRank };
}

/** Where `members` reach across at `at`, as `cluster`'s box when they are its. */
function spanOf(ctx: Context, cluster: GraphCluster | undefined, members: readonly string[], at: ReadonlyMap<string, number>): { pref: number; width: number } {
  const nodes = members.map((id) => {
    const x = at.get(id)!;
    return { cluster: ctx.chains.get(id)!.at(-1)?.id, span: [x, x + ctx.sizes.get(id)!] as const };
  });
  const [lo, hi] = cluster === undefined
    ? [minOf(nodes, (n) => n.span[0]), maxOf(nodes, (n) => n.span[1])]
    : clusterSpans([...ctx.clusters.values()], nodes, ctx.input.axes).get(cluster.id)!;
  return { pref: lo, width: hi - lo };
}

/** Whether every two items in a rank, two pins aside, sit `gap` apart. Two
 *  pins may overlap across when they sit at different depths; a column may
 *  not overlap a pin, which would put the pin in its box. */
function clear(items: readonly Item[], list: readonly number[], xs: readonly number[], gap: number): boolean {
  for (const [k, i] of list.entries()) {
    for (const j of list.slice(k + 1)) {
      const pin = (k: number) => items[k]!.fixed !== undefined && items[k]!.cluster === undefined;
      if (pin(i) && pin(j)) continue;
      const apart = xs[j]! >= xs[i]! + items[i]!.width + gap - EPS || xs[i]! >= xs[j]! + items[j]!.width + gap - EPS;
      if (!apart) return false;
    }
  }
  return true;
}

type Block = { lo: number; hi: number };

function blocksOf(items: readonly Item[], indices: readonly number[], xs: readonly number[], gap: number): Block[] {
  return indices.map((i) => ({ lo: xs[i]! - gap, hi: xs[i]! + items[i]!.width + gap }));
}

function jumpPast(start: number, width: number, blocks: readonly Block[], dir: 1 | -1): number {
  let x = start;
  for (let moved = true; moved; ) {
    moved = false;
    for (const b of blocks) {
      if (x < b.hi - EPS && x + width > b.lo + EPS) [x, moved] = [dir === 1 ? b.hi : b.lo - width, true];
    }
  }
  return x;
}

/** Place the free items in this rank past its fixed items and spanning columns. */
function jump(items: readonly Item[], list: readonly number[], xs: number[], gap: number): void {
  const movable = (i: number) => items[i]!.fixed === undefined && !items[i]!.tall;
  const blocks = blocksOf(items, list.filter((i) => !movable(i)), xs, gap);
  const free = list.filter(movable);
  const along = (dir: 1 | -1): number[] => {
    const out: number[] = [];
    let cursor = dir * -Infinity;
    for (const i of dir === 1 ? free : [...free].reverse()) {
      const width = items[i]!.width;
      const start = dir === 1 ? Math.max(items[i]!.pref, cursor) : Math.min(items[i]!.pref, cursor - width);
      const x = jumpPast(start, width, blocks, dir);
      out[i] = x;
      cursor = dir === 1 ? x + width + gap : x - gap;
    }
    return out;
  };
  const cost = (ys: number[]) => free.reduce((sum, i) => sum + Math.abs(ys[i]! - items[i]!.pref), 0);
  const up = along(1);
  const down = along(-1);
  const best = cost(up) <= cost(down) ? up : down;
  for (const i of free) xs[i] = best[i]!;
}
