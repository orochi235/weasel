/**
 * What a drag frame reroutes against, kept up to date by what moved rather
 * than rebuilt: the committed obstacles in a spatial hash with this frame's
 * moved ones swapped in, the committed routes in a segment index, and which
 * connectors meet each shape. Built at commit and seed, when the router
 * already reads everything.
 */
import type { Point as Vec2 } from '@weasel-js/geom';
import { sameObstacle } from './dirty';
import { stationLabels } from './labels';
import { limitWith, type LimitOptions } from './limit';
import { inflatedBox, ObstacleIndex } from './obstacles';
import { SegmentIndex } from './segments';
import { obstacleKey, type AvoidEdge, type AvoidInput, type AvoidObstacle, type Box } from './types';

/** One drag frame as the router routes it. */
export interface DragFrame {
  index: ObstacleIndex;
  /** The connectors to reroute, those attached to a moved shape first. */
  dirty: string[];
  limit: Box;
  /** Whether any obstacle is off its committed place. */
  changed: boolean;
  /** Stand `edge`'s labels on `line`, where this frame shows it, until the next
   *  frame. Answers those that moved, and the connectors whose committed route
   *  meets one. */
  station(edge: AvoidEdge, line: readonly Vec2[]): { moved: AvoidObstacle[]; met: Iterable<string> };
}

export class DragIndex {
  private readonly committed = new Map<string, AvoidObstacle>();
  /** The obstacles this frame has moved off their committed place, as they now are. */
  private readonly displaced = new Map<string, AvoidObstacle | undefined>();
  private readonly index: ObstacleIndex;
  private readonly segments = new SegmentIndex();
  private readonly attached = new Map<string, string[]>();

  constructor(
    input: AvoidInput,
    routes: ReadonlyMap<string, readonly Vec2[]>,
    private readonly options: LimitOptions,
    private readonly limit: Box,
    private readonly inputIds = new Set(input.obstacles.map(obstacleKey)),
  ) {
    for (const o of input.obstacles) this.committed.set(obstacleKey(o), o);
    this.index = new ObstacleIndex(input.obstacles, options.clearance, options.labelClearance);
    for (const e of input.edges) {
      for (const id of new Set([e.from.node, e.to.node])) {
        const node = obstacleKey({ id });
        const list = this.attached.get(node);
        if (list === undefined) this.attached.set(node, [e.id]);
        else list.push(e.id);
      }
      const route = routes.get(e.id);
      if (route !== undefined) this.segments.add(e.id, route);
    }
  }

  /** Swap this frame's obstacles into the index where they moved, and answer
   *  what it reroutes. Diffs the frame's obstacles against the last frame's;
   *  touches the hash and the connectors only for the ones that moved. */
  frame(obstacles: readonly AvoidObstacle[]): DragFrame {
    const supplied = new Map(obstacles.map((o) => [obstacleKey(o), o]));
    const ids = new Set([...this.inputIds, ...supplied.keys(), ...this.displaced.keys()]);
    for (const id of ids) {
      const base = this.committed.get(id);
      const now = this.index.get(id)?.obstacle;
      const next = supplied.get(id) ?? (this.inputIds.has(id) ? undefined : base);
      if (next !== now && (next === undefined || now === undefined || !sameObstacle(next, now))) {
        if (next === undefined) this.index.delete(id);
        else this.index.replace(next);
      }
      if (next === base || (next !== undefined && base !== undefined && sameObstacle(next, base))) this.displaced.delete(id);
      else this.displaced.set(id, next);
    }
    const first = new Set<string>();
    const meeting = new Set<string>();
    const { clearance, labelClearance } = this.options;
    const moved: AvoidObstacle[] = [];
    for (const [id, o] of this.displaced) {
      for (const e of this.attached.get(id) ?? []) first.add(e);
      const base = this.committed.get(id);
      if (base !== undefined) this.segments.edgesMeeting(inflatedBox(base, clearance, labelClearance), meeting);
      if (o === undefined) continue;
      this.segments.edgesMeeting(inflatedBox(o, clearance, labelClearance), meeting);
      moved.push(o);
    }
    return {
      index: this.index,
      dirty: [...first, ...[...meeting].filter((e) => !first.has(e))],
      limit: limitWith(this.limit, moved, this.options),
      changed: this.displaced.size > 0,
      station: (edge, line) => this.station(edge, line),
    };
  }

  private station(edge: AvoidEdge, line: readonly Vec2[]): { moved: AvoidObstacle[]; met: Set<string> } {
    const moved = stationLabels(edge, line, this.index);
    // Displaced, so the next frame puts each back where it was committed.
    for (const label of edge.labels ?? []) this.displaced.set(obstacleKey(label), this.index.get(obstacleKey(label))?.obstacle);
    const met = new Set<string>();
    for (const o of moved) this.segments.edgesMeeting(inflatedBox(o, this.options.clearance, this.options.labelClearance), met);
    return { moved, met };
  }
}
