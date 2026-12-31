import { changedDiagramIds } from '../editSummary';
/**
 * Line jumps on a live scene: an edit pass that recomputes the hops an edit
 * disturbed, in that edit's own history entry, while the document's
 * line-jump setting is on.
 */
import type { Scene, SceneEditSummary, TransformFollower } from '@weasel-js/core';
import type { Point as Vec2 } from '@weasel-js/geom';
import type { EdgeRouteOptions } from '../edge';
import { DIAGRAM_PASS_ORDER } from '../passOrder';
import { samePoints } from '../edgeTrait';
import { edgeHops } from './crossings';
import { hopFollower } from './follower';
import { edgePolylines, hopDataOps, placedByChildren, reroutedBy, sceneEdges, type AnyScene, type SceneEdge } from './sceneEdges';
import { HOPS_DOC_KEY, type EdgeHop, type HopsDocValue } from './types';

/** Options for {@link installHops} and `useHops`: how a connector routes whose
 *  `derivePath` is not one `edgeDerivePath` made. One it made always routes by
 *  the options it was made with, so its hops lie on the route drawn. */
export type HopsOptions<TPose> = EdgeRouteOptions<TPose>;

/** Line jumps installed on a scene. */
export interface Hops {
  /** The drag half, for the `transformFollowers` dep (`useTransformFollower`). */
  follower: TransformFollower;
  /** Remove the edit pass. */
  dispose(): void;
}

interface Box { x0: number; y0: number; x1: number; y1: number }

function boxOf(points: readonly Vec2[], pad: number): Box {
  const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (const p of points) {
    b.x0 = Math.min(b.x0, p.x - pad);
    b.y0 = Math.min(b.y0, p.y - pad);
    b.x1 = Math.max(b.x1, p.x + pad);
    b.y1 = Math.max(b.y1, p.y + pad);
  }
  return b;
}

const meets = (a: Box, b: Box): boolean => a.x0 <= b.x1 && b.x0 <= a.x1 && a.y0 <= b.y1 && b.y0 <= a.y1;

/** Whether the ids `before` and `now` share stand in a different order. */
function reordered(before: readonly string[], now: readonly string[]): boolean {
  const was = new Set(before);
  const is = new Set(now);
  const a = before.filter((id) => is.has(id));
  const b = now.filter((id) => was.has(id));
  return a.some((id, i) => id !== b[i]);
}

/** What the pass holds between edits: each drawn connector's last route and
 *  the hops computed for it, and the order and radius it computed against. */
interface Held {
  polylines: Map<string, Vec2[]>;
  /** Locked connectors included: what each should store once it can be written. */
  hops: Map<string, readonly EdgeHop[]>;
  order: string[];
  r: number;
}

/** Every connector's route, by id. */
function allPolylines(edges: readonly SceneEdge[], polylineOf: (e: SceneEdge) => Vec2[] | null): Map<string, Vec2[]> {
  const out = new Map<string, Vec2[]>();
  for (const e of edges) {
    const p = polylineOf(e);
    if (p !== null) out.set(e.node.id, p);
  }
  return out;
}

/** The connectors an edit may have rerouted: new, or rerouted by what it
 *  changed (`reroutedBy`). The summary names a child that left or changed
 *  order but not the container it was in, so such an edit takes in every
 *  connector whose ends a container's children place. */
function candidates(sc: AnyScene, edges: readonly SceneEdge[], held: Held, s: SceneEditSummary): SceneEdge[] {
  const changed = changedDiagramIds(s);
  const childrenChanged = s.removed.size > 0 || s.reparented.size > 0 || s.reordered.size > 0;
  return edges.filter((e) => !held.polylines.has(e.node.id) || reroutedBy(sc, e, changed) || (childrenChanged && placedByChildren(sc, e)));
}

function computeAll(edges: readonly SceneEdge[], polylineOf: (e: SceneEdge) => Vec2[] | null, r: number): Held {
  const order = edges.map((e) => e.node.id);
  const polylines = allPolylines(edges, polylineOf);
  return { polylines, hops: edgeHops(polylines, order, r), order, r };
}

/** Bring `held` up to `edges` as they stand, recomputing the hops of the
 *  `rerouted` ones and of those whose routes meet theirs. */
function refresh(held: Held, edges: readonly SceneEdge[], rerouted: readonly SceneEdge[], polylineOf: (e: SceneEdge) => Vec2[] | null): void {
  const { polylines, hops, r } = held;
  const boxes: Box[] = [];
  const affected = new Set<string>();
  for (const e of rerouted) {
    const id = e.node.id;
    const was = polylines.get(id);
    const now = polylineOf(e);
    if (was === undefined && now === null) {
      hops.set(id, []);
      continue;
    }
    if (was !== undefined && now !== null && samePoints(was, now)) continue;
    affected.add(id);
    if (was !== undefined) boxes.push(boxOf(was, r));
    if (now === null) polylines.delete(id);
    else {
      boxes.push(boxOf(now, r));
      polylines.set(id, now);
    }
  }
  held.order = edges.map((e) => e.node.id);
  const present = new Set<string>(held.order);
  for (const [id, was] of polylines) {
    if (present.has(id)) continue;
    boxes.push(boxOf(was, r));
    polylines.delete(id);
  }
  for (const id of hops.keys()) if (!present.has(id)) hops.delete(id);
  if (boxes.length === 0) return;
  for (const [id, points] of polylines) {
    if (affected.has(id)) continue;
    const box = boxOf(points, 0);
    if (boxes.some((b) => meets(box, b))) affected.add(id);
  }
  for (const [id, list] of edgeHops(polylines, held.order, r, affected)) hops.set(id, list);
}

/**
 * Hop `scene`'s crossing connectors while its `HOPS_DOC_KEY` value is set.
 * Turning the value on or off, or changing its size, recomputes or clears
 * every connector in that same entry; any other edit recomputes the
 * connectors it rerouted and those whose routes meet theirs, and corrects any
 * other whose stored hops are not the ones it should have: pasted, replaced,
 * unlocked, or written with no pass to hear it. A locked connector is left
 * until the edit that unlocks it. Installing writes nothing. A host without
 * React calls this; a component calls `useHops`.
 */
export function installHops<TPose>(scene: Scene<unknown, string, TPose>, opts: HopsOptions<TPose> = {}): Hops {
  const sc = scene as unknown as AnyScene;
  const polylineOf = edgePolylines(sc, opts);
  let held: Held | null = null;

  const pass = (summary: SceneEditSummary) => {
    passed = true;
    const value = sc.doc.get<HopsDocValue>(HOPS_DOC_KEY);
    const all = sceneEdges(sc);
    let due: ReadonlyMap<string, readonly EdgeHop[]>;
    if (value === undefined) {
      held = null;
      due = new Map(all.filter((e) => (e.trait.hops?.length ?? 0) > 0).map((e) => [e.node.id, []]));
    } else {
      // A hidden connector, or one on a hidden layer, neither hops nor is hopped over.
      const edges = all.filter((e) => !sc.isHidden(e.node.id));
      if (held === null || held.r !== value.size || reordered(held.order, edges.map((e) => e.node.id))) {
        held = computeAll(edges, polylineOf, value.size);
      } else refresh(held, edges, candidates(sc, edges, held, summary), polylineOf);
      due = held.hops;
    }
    const ops = hopDataOps(sc, due);
    return ops.length === 0 ? null : ops;
  };

  // Undo, redo, a replay, `loadState` and untracked writes change the scene with no pass to hear
  // them, so whatever `held` says after one is a guess: drop it, and the next pass starts over.
  let passed = false;
  let version = scene.getContentVersion();
  const unsubscribe = scene.subscribe(() => {
    const now = scene.getContentVersion();
    if (now !== version && !passed) held = null;
    version = now;
    passed = false;
  });
  const removePass = scene.addEditPass(pass, { order: DIAGRAM_PASS_ORDER.hops });
  const dispose = () => {
    removePass();
    unsubscribe();
  };
  return { follower: hopFollower(scene), dispose };
}
