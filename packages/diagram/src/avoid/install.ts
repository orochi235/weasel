import { changedDiagramIds } from '../editSummary';
/**
 * Obstacle-avoiding routing on a live scene: a scene edit pass that reroutes
 * whatever an edit disturbed, in that edit's own history entry, and a
 * transform follower that reroutes the connectors near a dragged shape each
 * frame.
 */
import {
  AUTO_POSE_DESCRIPTOR, type PoseDescriptor, type Scene, type SceneEditSummary, type TransformFollower,
  type TransformPreviewNode, type AnyScene,
} from '@weasel-js/core';
import type { Op } from '@weasel-js/history';
import type { Point as Vec2 } from '@weasel-js/geom';
import { diagramEdgeOf, samePoints, type DiagramEdge } from '../edgeTrait';
import { afterHistoryStep } from '../historySteps';
import { DIAGRAM_PASS_ORDER } from '../passOrder';
import { createAvoidRouter, type AvoidRouter, type AvoidRoutes } from './router';
import { avoidSceneInput, type AvoidSceneOptions } from './sceneInput';
import type { AvoidInput, AvoidOptions } from './types';
import * as coreOps from '@weasel-js/core/ops';

/** Options for {@link installAvoidRouting} and `useAvoidRouting`. */
export interface AvoidRoutingOptions<TPose> extends AvoidSceneOptions<TPose>, AvoidOptions {
  /** World units one screen pixel covers now. A drag frame that moves
   *  nothing further than this does no work, unless the scene was edited
   *  since the last. Default 1. */
  pixelSize?: () => number;
  /** Milliseconds one drag frame may spend rerouting. Default 4. */
  frameBudgetMs?: number;
}

/** Routing installed on a scene. */
export interface AvoidRouting {
  router: AvoidRouter;
  /** The drag half, for the `transformFollowers` dep (`useTransformFollower`). */
  follower: TransformFollower;
  /** Remove the edit pass and stop following the history. */
  dispose(): void;
}

/** `data` with its edge trait holding `route`, or no route when null. */
function withRoute(data: unknown, edge: DiagramEdge, route: readonly Vec2[] | null): Record<string, unknown> {
  const { route: _r, ...rest } = edge;
  return { ...(data as Record<string, unknown>), diagram: route === null ? rest : { ...rest, route } };
}

/** The data writes that store `routes` on their edges, skipping any unchanged or locked. */
export function routeDataOps(scene: AnyScene, routes: AvoidRoutes): Op[] {
  const ops: Op[] = [];
  for (const [id, route] of routes) {
    const node = scene.get(id as never);
    const edge = node === undefined ? null : diagramEdgeOf(node);
    if (node === undefined || edge === null || scene.isLocked(id as never)) continue;
    const had = edge.route;
    if (route === null ? had === undefined : had !== undefined && samePoints(had, route)) continue;
    ops.push(coreOps.setData({ id, from: node.data, to: withRoute(node.data, edge, route), label: 'Route' }));
  }
  return ops;
}

const touched = (s: SceneEditSummary): boolean =>
  changedDiagramIds(s).size > 0;

/** Which of `scene`'s layers are locked, as one string to compare. */
const lockedLayers = (scene: AnyScene): string => JSON.stringify(scene.layers.filter((l) => l.locked).map((l) => l.id));

/** Whether `after` moves an edge of `before`'s bounds `px` or further, or turns it: anything that moves its ports. */
function movedFrom(poseDescriptor: PoseDescriptor<unknown>, before: unknown, after: unknown, px: number): boolean {
  const a = poseDescriptor.getBounds(before);
  const b = poseDescriptor.getBounds(after);
  const far = (u: number, v: number) => Math.abs(u - v) >= px;
  if (far(a.x, b.x) || far(a.y, b.y) || far(a.x + a.width, b.x + b.width) || far(a.y + a.height, b.y + b.height)) return true;
  return (poseDescriptor.getRotation?.(before) ?? 0) !== (poseDescriptor.getRotation?.(after) ?? 0);
}

/** `input` with each edge's waypoints where `data`, what the followers before
 *  this one previewed, has them: `waypointFollower`'s carrying, read rather
 *  than worked out again. */
function carried(data: ReadonlyMap<string, unknown>, input: AvoidInput): AvoidInput {
  const edges = input.edges.map((e) => {
    const shown = diagramEdgeOf({ data: data.get(e.id) });
    return shown === null ? e : { ...e, waypoints: shown.waypoints ?? [] };
  });
  return { obstacles: input.obstacles, edges };
}

/** The drag half: each frame previews the reroutes near what moved, through `router`, whose
 *  commits must read the scene as `opts` does for a preview to match its commit. */
export function avoidFollower<TPose>(scene: Scene<unknown, string, TPose>, router: AvoidRouter, opts: AvoidRoutingOptions<TPose>): TransformFollower {
  const sc = scene as unknown as AnyScene;
  const poseDescriptor = (opts.poseDescriptor ?? AUTO_POSE_DESCRIPTOR) as PoseDescriptor<unknown>;
  let last: { version: number; frame: ReadonlyMap<string, unknown>; data: ReadonlyMap<string, unknown>; routes: AvoidRoutes } | null = null;
  const still = (frame: ReadonlyMap<string, unknown>, data: ReadonlyMap<string, unknown>): boolean => {
    if (last === null || last.version !== scene.getContentVersion() || last.frame.size !== frame.size) return false;
    const px = opts.pixelSize?.() ?? 1;
    for (const [id, pose] of frame) {
      const was = last.frame.get(id);
      if (was === undefined || movedFrom(poseDescriptor, was, pose, px)) return false;
    }
    const ids = new Set([...last.data.keys(), ...data.keys()]);
    for (const id of ids) {
      const before = diagramEdgeOf({ data: last.data.get(id) })?.waypoints;
      const after = diagramEdgeOf({ data: data.get(id) })?.waypoints;
      if (before?.length !== after?.length) return false;
      if (after?.some((p, i) => Math.abs(p.x - before![i]!.x) >= px || Math.abs(p.y - before![i]!.y) >= px)) return false;
    }
    return true;
  };
  return {
    begin() {
      last = null;
      router.beginPreview();
    },
    preview(frame, data) {
      if (frame.size === 0) return [];
      if (!still(frame, data)) {
        const input = carried(data, avoidSceneInput(scene, opts, frame as ReadonlyMap<string, TPose>));
        last = { version: scene.getContentVersion(), frame, data, routes: router.update(input, { preview: true, budgetMs: opts.frameBudgetMs ?? 4 }) };
      }
      const routes = last!.routes;
      const out: TransformPreviewNode[] = [];
      for (const [id, route] of routes) {
        const node = sc.get(id as never);
        const shown = data.get(id) ?? node?.data;
        const edge = node === undefined ? null : diagramEdgeOf({ data: shown });
        if (node === undefined || edge === null) continue;
        out.push({ id, data: withRoute(shown, edge, route) });
      }
      return out;
    },
    finish: (ops) => [...ops],
  };
}

/**
 * Route `scene`'s `avoid` connectors around its shapes from now on. Every
 * live edit reroutes what it disturbed, in its own history entry; on install
 * nothing reroutes, and the routes the scene holds stand, as they do after an
 * undo, a redo or a history jump. A host without
 * React calls this; a component calls `useAvoidRouting`.
 */
export function installAvoidRouting<TPose>(
  scene: Scene<unknown, string, TPose>,
  opts: AvoidRoutingOptions<TPose> = {},
): AvoidRouting {
  const sc = scene as unknown as AnyScene;
  const router = createAvoidRouter(opts);
  router.seed(avoidSceneInput(scene, opts));
  // A layer's lock turns with no node changed, and the wires it frees may have been disturbed while locked.
  let locks = lockedLayers(sc);
  const dispose = scene.addEditPass((summary) => {
    const was = locks;
    locks = lockedLayers(sc);
    if (!touched(summary) && was === locks) return null;
    const routes = router.update(avoidSceneInput(scene, opts));
    const ops = routeDataOps(sc, routes);
    return ops.length === 0 ? null : ops;
  }, { order: DIAGRAM_PASS_ORDER.avoid });
  const unfollow = afterHistoryStep(sc, () => {
    locks = lockedLayers(sc);
    router.seed(avoidSceneInput(scene, opts));
  });
  return {
    router,
    follower: avoidFollower(scene, router, opts),
    dispose: () => {
      dispose();
      unfollow();
    },
  };
}
