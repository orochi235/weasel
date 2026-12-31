/**
 * The route edits that are not drags: a double-click on a route handle, and
 * the Reset route command.
 */
import { hitAffordanceRegions } from '@weasel-js/core';
import {
  ActionDisabledReason, defineAction, type Action, type ActionDeps, type InvocationCtx,
} from '@weasel-js/routing';
import type { Point as Vec2 } from '@weasel-js/geom';
import { createEdgeEnds } from './edgeEndLayer';
import { diagramEdgeOf } from './edgeTrait';
import { commitRouteToScene, type RouteEdit, type RouteEditOptions } from './waypointAction';
import { createWaypointAffordance, routeStateOf, waypointScratchOf, type EdgeRouteState, type WaypointScratch } from './waypointLayer';
import { avoid } from './edge';
import { offersPorts } from './portAffordance';
import { removeSegment, removeWaypoint, unpinSegment, type RouteHandle } from './waypoints';
import type {} from './actionParamSchema';

/** The action that removes a waypoint, straightens a segment, or unpins an
 *  `avoid` connector's segment, on a double-click of its handle. */
export const REMOVE_WAYPOINT_ACTION_ID = 'diagram.removeWaypoint';
/** The command that clears the selected edges' waypoints. */
export const RESET_ROUTE_ACTION_ID = 'diagram.resetRoute';

const NO_MODIFIERS = { alt: false, shift: false, meta: false, ctrl: false };

/** The waypoints left once `handle` is double-clicked away; null where it removes nothing, as for a stop the router
 *  made rather than the author, which comes straight back. */
function removalOf(route: EdgeRouteState, handle: RouteHandle): Vec2[] | null {
  if (handle.kind === 'vertex') return route.authored ? removeWaypoint(route.stops, handle.index) : null;
  if (handle.kind === 'segment') {
    if (route.router !== avoid) return removeSegment(route.drawn, handle.index);
    return route.authored ? unpinSegment(route.drawn, route.stops, handle.index) : null;
  }
  return null;
}

/** The `diagram.removeWaypoint` action: a double-click on a waypoint's dot
 *  removes it, and on a segment's bar straightens that jog away. Where it
 *  would remove nothing it declines, so the double-click reaches whatever is
 *  under the handle, an edge's label editing among them. */
export function createRemoveWaypointAction<TPose>(opts: RouteEditOptions<TPose>): Action {
  const { commit = commitRouteToScene } = opts;
  const endsOf = createEdgeEnds(opts.participants, opts);
  /** The route of `edgeId`, where its handles are offered: not where the edge
   *  is hidden, locked or on a layer the view does not paint, as the layer
   *  draws none there. */
  const routeOf = (edgeId: string, deps: ActionDeps | undefined) => {
    const ends = endsOf(edgeId);
    if (ends === null || !offersPorts(ends.edge, deps?.view) || deps?.scene?.isLocked(edgeId as never) === true) return null;
    return routeStateOf(ends as never);
  };
  const editFor = (deps: ActionDeps | undefined, pressed: WaypointScratch | null): RouteEdit | null => {
    if (pressed === null) return null;
    const route = routeOf(pressed.edgeId, deps);
    const waypoints = route === null ? null : removalOf(route, pressed.handle);
    return waypoints === null ? null : { edgeId: pressed.edgeId, waypoints };
  };
  const removalAt = (deps: ActionDeps | undefined, at: Vec2): RouteEdit | null => {
    const selected = () => opts.selected().filter((id) => deps?.scene?.isLocked(id as never) !== true);
    const affordance = createWaypointAffordance(opts.participants, selected, { ...opts, sizePx: 0 });
    const view = deps?.view?.get() ?? { x: 0, y: 0, scale: { x: 1, y: 1 } };
    const hit = hitAffordanceRegions([affordance], at.x, at.y, {
      selection: [],
      multiActive: false,
      boundsOf: () => null,
      unionBounds: null,
      modifiers: NO_MODIFIERS,
      layerIsPainted: (id) => deps?.view?.layerIsPainted?.(id) !== false,
    }, view);
    return editFor(deps, waypointScratchOf({ payload: hit?.binding.initialScratch }));
  };
  return defineAction({
    id: REMOVE_WAYPOINT_ACTION_ID,
    label: 'Remove waypoint',
    group: 'diagram',
    requires: ['scene', 'view'],
    invoker: {
      timing: 'immediate',
      run(deps, params) {
        const world = params?.press ?? params?.world;
        if (!world) return;
        const edit = params?.affordance == null
          ? removalAt(deps, world)
          : editFor(deps, waypointScratchOf(params.affordance));
        if (edit !== null) commit(edit, { world, modifiers: NO_MODIFIERS, deps } as InvocationCtx);
      },
    },
    enabled: (deps, at) => (at !== undefined && removalAt(deps, at) !== null ? true : ActionDisabledReason.NotApplicable),
  });
}

/** The selected edges that have waypoints of their own, or `'locked'` where
 *  one of them is locked, on its own, by its layer, or in `scene`. */
function routedEdges<TPose>(opts: RouteEditOptions<TPose>, scene: ActionDeps['scene']): string[] | 'locked' {
  const ids = new Set(opts.selected());
  if (ids.size === 0) return [];
  const out: string[] = [];
  for (const p of opts.participants()) {
    if (!ids.has(p.node.id) || (diagramEdgeOf(p.node)?.waypoints ?? []).length === 0) continue;
    if (p.locked === true || scene?.isLocked(p.node.id as never) === true) return 'locked';
    out.push(p.node.id);
  }
  return out;
}

/** The `diagram.resetRoute` command: clears the selected edges' waypoints,
 *  in one history entry when they commit to the scene. Disabled where it
 *  would clear a locked one, as the set-router commands are. */
export function createResetRouteAction<TPose>(opts: RouteEditOptions<TPose>): Action {
  const { commit = commitRouteToScene } = opts;
  return {
    id: RESET_ROUTE_ACTION_ID,
    label: 'Reset route',
    group: 'diagram',
    requires: ['scene'],
    invoker: {
      timing: 'immediate',
      run(deps) {
        const edges = routedEdges(opts, deps.scene);
        if (edges === 'locked') return;
        const ctx = { world: { x: 0, y: 0 }, modifiers: NO_MODIFIERS, deps } as InvocationCtx;
        const all = () => { for (const edgeId of edges) commit({ edgeId, waypoints: [] }, ctx); };
        if (deps.scene === undefined) all();
        else deps.scene.batch('Reset route', all);
      },
    },
    enabled: (deps) => {
      const edges = routedEdges(opts, deps?.scene);
      if (edges === 'locked') return ActionDisabledReason.Locked;
      return edges.length > 0 ? true : ActionDisabledReason.NotApplicable;
    },
  };
}
