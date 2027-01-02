/**
 * Routes for `chain`'s side edges: each edge between a chain node and a node
 * hung one step out from it runs through a track of its own in the gap
 * between them, so a fan of them into one node's ports never crosses itself.
 */
import type { Vec2 } from '@weasel-js/core/math';
import { maxOf, minOf, type Rect } from '@weasel-js/geom';
import { boxAround } from './cluster';
import type { Graph, GraphEdge, GraphNode } from './graph';
import { tracksOf } from './chainTracks';
import { coordOf, extent, pointOn, type LayoutAxes, type LayoutResult, type PlaneAxis } from './layout';

/** Which chain node each node hangs on, and how many steps out. */
export interface Hanging {
  owner: ReadonlyMap<string, string>;
  level: ReadonlyMap<string, number>;
}

/** One side edge, in the frame of the line: positions along it (`rank`) and
 *  across it (`cross`). */
interface Side {
  edge: GraphEdge;
  /** Whether the edge's `from` end is the chain node. */
  lineFirst: boolean;
  port: number;
  hung: number;
  /** Across the line, where the chain node's port sits and where the hung node's does. */
  lineEdge: number;
  hungEdge: number;
}

const portOf = (node: GraphNode, id: string | undefined) => (id === undefined ? undefined : node.ports?.find((p) => p.id === id));

/** A port's place along `axis` within `bounds` at `at`. */
function coord(node: GraphNode, at: Vec2, id: string | undefined, axis: PlaneAxis): { along: number; anchor: number } | undefined {
  const spec = portOf(node, id);
  if (spec === undefined) return undefined;
  const anchor = axis === 0 ? spec.at.u : spec.at.v;
  return { along: coordOf(at, axis) + anchor * extent(node.bounds, axis), anchor };
}

/** The side edges of the graph, where both ends name ports on the edges of
 *  their nodes that face each other. An authored route takes no track. */
function sidesOf(graph: Graph, hanging: Hanging, moves: LayoutResult, axes: LayoutAxes, before: boolean): Map<string, Side[]> {
  const at = (node: GraphNode): Vec2 => moves.get(node.id) ?? node.bounds;
  const byLine = new Map<string, Side[]>();
  for (const edge of graph.edges) {
    if (edge.authored) continue;
    const lineFirst = hanging.level.get(edge.from) === 0;
    const [lineId, hungId] = lineFirst ? [edge.from, edge.to] : [edge.to, edge.from];
    if (hanging.level.get(lineId) !== 0 || hanging.level.get(hungId) !== 1 || hanging.owner.get(hungId) !== lineId) continue;
    const line = graph.node(lineId)!;
    const hung = graph.node(hungId)!;
    const [linePort, hungPort] = lineFirst ? [edge.fromPort, edge.toPort] : [edge.toPort, edge.fromPort];
    const lineCross = coord(line, at(line), linePort, axes.cross);
    const hungCross = coord(hung, at(hung), hungPort, axes.cross);
    if (lineCross?.anchor !== (before ? 0 : 1) || hungCross?.anchor !== (before ? 1 : 0)) continue;
    const side: Side = {
      edge, lineFirst,
      port: coord(line, at(line), linePort, axes.rank)!.along,
      hung: coord(hung, at(hung), hungPort, axes.rank)!.along,
      lineEdge: lineCross.along,
      hungEdge: hungCross.along,
    };
    const list = byLine.get(lineId);
    if (list === undefined) byLine.set(lineId, [side]);
    else list.push(side);
  }
  return byLine;
}

/** The least room between two side tracks, and between a track and the edge
 *  of either node it runs beside. A turn onto a track rounds within that room,
 *  so this is also the tightest corner radius: six widths of a 2px edge. */
export const SIDE_TRACK_GAP = 12;

const sideways = (sides: readonly Side[]): Side[] => sides.filter((s) => Math.abs(s.hung - s.port) > 0.5);

/** The most tracks any chain node's side edges need. */
export function tracksNeeded(graph: Graph, hanging: Hanging, moves: LayoutResult, axes: LayoutAxes, before: boolean): number {
  let most = 0;
  for (const sides of sidesOf(graph, hanging, moves, axes, before).values()) {
    most = Math.max(most, tracksOf(sideways(sides)).count);
  }
  return most;
}

/**
 * The waypoints of every side edge that has to run sideways to reach its port.
 *
 * {@link tracksOf} gives each a track, so no two run on top of each other and
 * two cross only where their ends leave no way round it.
 */
export function sideRoutes(
  graph: Graph,
  hanging: Hanging,
  moves: LayoutResult,
  axes: LayoutAxes,
  before: boolean,
): Map<string, Vec2[]> {
  const out = new Map<string, Vec2[]>();
  for (const sides of sidesOf(graph, hanging, moves, axes, before).values()) {
    const runs = sideways(sides);
    const { tracks, count } = tracksOf(runs);
    const lineEdge = sides[0]!.lineEdge;
    const hungEdge = before ? maxOf(sides, (s) => s.hungEdge) : minOf(sides, (s) => s.hungEdge);
    const step = (hungEdge - lineEdge) / (count + 1);
    runs.forEach((s, i) => {
      const track = lineEdge + step * tracks[i]!;
      const dir = Math.sign(s.hung - s.port);
      const half = Math.abs(s.hung - s.port) / 2;
      const turns = [
        { rank: s.port + dir * Math.min(Math.abs(track - s.lineEdge), half), cross: track },
        { rank: s.hung - dir * Math.min(Math.abs(s.hungEdge - track), half), cross: track },
      ];
      const points = turns.map((t) => pointOn(axes.rank, t.rank, t.cross));
      out.set(s.edge.id, s.lineFirst ? points : points.reverse());
    });
  }
  return out;
}

function occupiedBoxes(graph: Graph, moves: LayoutResult): Rect[] {
  const boxes = new Map(graph.nodes.map((node) => [node.id, { ...node.bounds, ...moves.get(node.id) }]));
  const groups = new Map((graph.clusters ?? []).map((group) => [group.id, group]));
  const groupBox = (id: string): Rect | undefined => {
    const known = boxes.get(id);
    if (known !== undefined) return known;
    const group = groups.get(id);
    if (group === undefined) return undefined;
    const members = group.members.flatMap((member) => boxes.get(member) ?? []);
    for (const child of groups.values()) {
      if (child.parent === id) {
        const box = groupBox(child.id);
        if (box !== undefined) members.push(box);
      }
    }
    if (members.length === 0) return undefined;
    const x = minOf(members, (box) => box.x);
    const y = minOf(members, (box) => box.y);
    const box = boxAround({
      x, y,
      width: maxOf(members, (r) => r.x + r.width) - x,
      height: maxOf(members, (r) => r.y + r.height) - y,
    }, group);
    boxes.set(id, box);
    return box;
  };
  for (const id of groups.keys()) groupBox(id);
  return [...boxes.values()];
}

/** A port's way out onto a track: a run straight out from it, where there is room for one, then a turn `along` the
 *  line within the last `rise` before the track. Turned right over the port, or turned the whole way out from it, a
 *  curved route would swing out past the port. */
function turnOnto(port: number, along: number, edge: number, track: number, rise: number): { rank: number; cross: number }[] {
  const from = track - rise;
  const turn = { rank: port + along, cross: track };
  if (Math.abs(from - edge) < 0.5) return [turn];
  return [{ rank: port, cross: (edge + from) / 2 }, { rank: port, cross: from }, turn];
}

/** Line-to-line wires facing away from the hung side run outside the boxes they pass. */
export function bypassRoutes(
  graph: Graph, line: readonly GraphNode[], moves: LayoutResult, axes: LayoutAxes, before: boolean,
): Map<string, Vec2[]> {
  const out = new Map<string, Vec2[]>();
  const indices = new Map(line.map((node, i) => [node.id, i]));
  const far = before ? 1 : 0;
  const runs = graph.edges.flatMap((edge) => {
    const a = indices.get(edge.from);
    const b = indices.get(edge.to);
    if (edge.authored || a === undefined || b === undefined || a === b) return [];
    const from = line[a]!;
    const to = line[b]!;
    const fromAt = moves.get(from.id) ?? from.bounds;
    const toAt = moves.get(to.id) ?? to.bounds;
    const fromCross = coord(from, fromAt, edge.fromPort, axes.cross);
    const toCross = coord(to, toAt, edge.toPort, axes.cross);
    if (fromCross?.anchor !== far || toCross?.anchor !== far) return [];
    const port = coord(from, fromAt, edge.fromPort, axes.rank)!.along;
    const hung = coord(to, toAt, edge.toPort, axes.rank)!.along;
    return [{ edge, port, hung, portEdge: fromCross.along, hungEdge: toCross.along }];
  });
  if (runs.length === 0) return out;
  const { tracks } = tracksOf(runs);
  const boxes = occupiedBoxes(graph, moves);
  const crossOf = (box: Rect) => coordOf(box, axes.cross) + (far ? extent(box, axes.cross) : 0);
  const dir = far ? 1 : -1;
  const spans = runs.map((run, i) => ({
    ...run, track: tracks[i]!, lo: Math.min(run.port, run.hung), hi: Math.max(run.port, run.hung),
  })).sort((a, b) => a.track - b.track);
  const placed: { lo: number; hi: number; cross: number }[] = [];
  for (const run of spans) {
    const { lo, hi } = run;
    const passed = boxes.filter((box) => coordOf(box, axes.rank) <= hi && coordOf(box, axes.rank) + extent(box, axes.rank) >= lo);
    const nearer = placed.filter((other) => other.lo < hi && other.hi > lo);
    const cross = Math.max(maxOf(passed, (box) => dir * crossOf(box)), maxOf(nearer, (other) => other.cross)) + SIDE_TRACK_GAP;
    placed.push({ lo, hi, cross });
    const track = dir * cross;
    const radius = Math.min(SIDE_TRACK_GAP, (hi - lo) / 2);
    const inward = Math.sign(run.hung - run.port);
    const leave = turnOnto(run.port, inward * radius, run.portEdge, track, dir * radius);
    const arrive = turnOnto(run.hung, -inward * radius, run.hungEdge, track, dir * radius).reverse();
    out.set(run.edge.id, [...leave, ...arrive].map((t) => pointOn(axes.rank, t.rank, t.cross)));
  }
  return out;
}

/** The order along the line of the nodes hung one step out from `lineId`:
 *  by where the ports they meet sit on it. A node meeting no port keeps its place. */
export function inPortOrder(graph: Graph, lineId: string, row: readonly GraphNode[], axes: LayoutAxes): GraphNode[] {
  const line = graph.node(lineId)!;
  const keyOf = (node: GraphNode): number | undefined => {
    const anchors = [...graph.outgoing(node.id).filter((e) => e.to === lineId).map((e) => e.toPort),
      ...graph.incoming(node.id).filter((e) => e.from === lineId).map((e) => e.fromPort)]
      .flatMap((id) => {
        const spec = portOf(line, id);
        return spec === undefined ? [] : [axes.rank === 0 ? spec.at.u : spec.at.v];
      });
    return anchors.length === 0 ? undefined : (axes.sign * anchors.reduce((a, b) => a + b, 0)) / anchors.length;
  };
  const keyed = row.map((node) => ({ node, key: keyOf(node) }));
  const slots = keyed.flatMap((k, i) => (k.key === undefined ? [] : [i]));
  const sorted = keyed.filter((k) => k.key !== undefined).sort((a, b) => a.key! - b.key!);
  const out = [...row];
  slots.forEach((i, j) => { out[i] = sorted[j]!.node; });
  return out;
}
