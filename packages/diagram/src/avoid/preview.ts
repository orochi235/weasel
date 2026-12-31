/**
 * One drag frame's reroutes. The router decides what a frame starts from; this
 * routes it, moving each connector's labels to the line the frame shows it on
 * and rerouting what they land on, as a commit does.
 */
import type { Point as Vec2 } from '@weasel-js/geom';
import { fullRoute, holding } from './dirty';
import type { DragFrame } from './dragIndex';
import { routeEdge, type EdgeRouteContext } from './edgeRoute';
import { labelObstacles, stationLabels } from './labels';
import { limitOf, limitWith } from './limit';
import { ObstacleIndex } from './obstacles';
import type { AvoidRoutes } from './router';
import type { AvoidEdge, AvoidInput } from './types';

/** What a frame routes: a {@link DragFrame} less what only the router reads of it. */
export interface PreviewFrame extends Omit<DragFrame, 'changed'> {
  /** The connectors holding no route, tried once the dirty ones and what their labels land on are done: a search
   *  that fails is the dearest there is. */
  unrouted: readonly string[];
}

/** A frame before anything is committed: every connector, around `input` as it stands. */
export function initialPreview(
  input: AvoidInput, routeOf: (edge: AvoidEdge) => Vec2[], previews: AvoidRoutes,
  opts: EdgeRouteContext['options'], spent: () => boolean,
): AvoidRoutes {
  const obstacles = [...input.obstacles, ...labelObstacles(input.edges, routeOf)];
  const index = new ObstacleIndex(obstacles, opts.clearance, opts.labelClearance);
  const byId = new Map(input.edges.map((e) => [e.id, e]));
  const frame: PreviewFrame = {
    index, dirty: [...byId.keys()], unrouted: [], limit: limitOf({ ...input, obstacles }, opts),
    station: (edge, line) => ({ moved: stationLabels(edge, line, index), met: [] }),
  };
  return previewFrame(frame, (id) => byId.get(id), previews, opts, spent);
}

/** Reroute `frame`'s connectors, each found by `edgeOf`, and those their labels
 *  land on, each once, into `previews` and the answer; once `spent`, each left
 *  keeps the route `previews` holds. */
export function previewFrame(
  frame: PreviewFrame,
  edgeOf: (id: string) => AvoidEdge | undefined,
  previews: AvoidRoutes,
  options: EdgeRouteContext['options'],
  spent: () => boolean,
): AvoidRoutes {
  const out: AvoidRoutes = new Map();
  let limit = frame.limit;

  /** Route `edge`, or once spent keep its last preview. Answers the line the frame shows it on. */
  const show = (edge: AvoidEdge): (() => readonly Vec2[]) => {
    if (edge.locked === true) return () => fullRoute(edge);
    const full = spent() ? undefined : routeEdge(edge, { index: frame.index, options, limit });
    const route = full === undefined ? previews.get(edge.id) : full && full.slice(1, -1);
    if (route === undefined) return () => fullRoute(edge);
    previews.set(edge.id, route);
    out.set(edge.id, route);
    return () => full ?? fullRoute(holding(edge, route));
  };

  const queue = new Set(frame.dirty);
  const done = new Set<string>();
  // A set yields what is added to it while it is walked.
  const drain = (): void => {
    for (const id of queue) {
      queue.delete(id);
      if (done.has(id)) continue;
      done.add(id);
      const edge = edgeOf(id);
      if (edge === undefined) continue;
      const line = show(edge);
      if (edge.labels === undefined || edge.labels.length === 0) continue;
      const { moved, met } = frame.station(edge, line());
      limit = limitWith(limit, moved, options);
      for (const other of met) queue.add(other);
    }
  };
  drain();
  for (const id of frame.unrouted) {
    queue.add(id);
    drain();
  }
  return out;
}
