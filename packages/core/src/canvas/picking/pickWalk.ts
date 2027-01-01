/**
 * The one hit-test walk. Everything that decides whether a node *can* be hit lives here; a
 * query supplies only the shape test and the clip predicate for its own region.
 *
 * The gates, in the order the walk applies them:
 *   1. groups, when the query does not want them
 *   2. the node is painted at all — not hidden in the scene (`nodeGates`),
 *      and on a layer the asking view's `layerVisibility` / `layerOrder` paints
 *   3. painted alpha is above zero
 *   4. the node is not locked, unless the query asks for locked nodes
 *   5. the query's own shape test
 *   6. every ancestor clip admits the query region, and for a query with an
 *      extent so does their common part
 *   7. level of detail drew the node, and no ancestor in its place
 *
 * 2, 3, 6 and 7 are all "the renderer did not put this on screen". A pick path
 * that skips one answers for a node the user cannot see. 4 is the other axis:
 * a locked node is on screen and still out of reach.
 */

import { invert, type Affine, type Path, type Rect } from '@weasel-js/geom';
import { pathIntersect } from '@weasel-js/geom/booleans';
import type { CopiesFromPoseFn } from 'core/scene/types';
import { DRAWS_STAND_IN, drawnParts, partsAtRung } from 'core/scene/nodeFields/drawnParts';
import { ownCopiesOf } from '../bounds/copiesAbove';
import { ownClipOf, type ClipBearing } from '../nodeDraw/ownClip';
import { inheritedPaintOf, inheritsPaint, type InheritedPaint } from 'core/scene/nodeFields/inheritedPaint';
import { rectToPlane, type PlaneMap } from 'core/viewport/parallax';
import { clipCarrier, copyCarrier } from './planeClips';
import type { NodeShapes } from '../shapeTrait/nodeShapeRegistry';
import { inPaintOrder, paintedLater, type PaintPlace } from './paintPlace';
import { paintedOverAt } from './overPaintReach';
import { AS_AUTHORED, reaches } from './pickReach';
import type { LodState } from '../lod/lodState';

/** The subset of a node the walk itself reads. Deliberately structural: a
 *  bare adapter's node satisfies it as readily as a `SceneNode`. */
export interface PickCandidate<TPose> extends ClipBearing<TPose> {
  id: string;
  kind?: string;
  layer?: string;
  pose: TPose;
  /** `false` makes the node transparent to the walk — see `SceneNode.pickable`. */
  pickable?: boolean;
  /** Read for an `'inherit'` fill or stroke, which takes its containers'. */
  data?: unknown;
  copiesFromPose?: CopiesFromPoseFn<TPose>;
  /** It draws itself in place of its children, so it draws no copies of them. */
  consumesChildren?: boolean;
}

/**
 * Everything the walk reads that a **view** owns.
 *
 * A layer must not hold state a view owns, so none of these are closed over
 * at construction — each is asked per walk, of the view being dispatched to.
 */
export interface PickSource<TPose> {
  /** Candidates in paint order, back-to-front. Containers included; the
   *  query decides whether they can be hit. */
  order(): readonly PickCandidate<TPose>[];
  /** The pose the renderer draws — override-aware. Not `node.pose`, which is
   *  how the render and pick paths came to disagree about where a node is. */
  poseOf(node: PickCandidate<TPose>): TPose;
  /** Ancestors, innermost first. Only walked for candidates that already
   *  passed their own shape test. */
  parentsOf(node: PickCandidate<TPose>): readonly PickCandidate<TPose>[];
  /** Painted alpha for the asking view: the view's `alphaFor` times any
   *  per-node override alpha. Omit when the source has no alpha concept. */
  alphaOf?(id: string): number;
  /** Whether this layer reaches the screen in the asking view. Omit for a
   *  source with no layers. */
  layerIsPainted?(layer: string): boolean;
  /** Where the asking view paints each layer: see {@link ViewPickGates.layerRanks}. */
  layerRanks?(): ReadonlyMap<string, number> | null;
  /** Whether the node is locked — painted, but not something a pointer can
   *  take. Omit for a source with no lock concept. */
  isLocked?(node: PickCandidate<TPose>): boolean;
  /** Whether the source hides the node, so nothing of it is on screen. Omit
   *  for a source that hides nothing. */
  isHidden?(node: PickCandidate<TPose>): boolean;
  /** The path a node computes from its dependencies, in the unturned box of `pose`, the pose it is
   *  picked at; without one, in its own box. `null` when it derives one and has nothing to draw,
   *  `undefined` when it derives none. */
  derivedPathOf?(node: PickCandidate<TPose>, pose?: TPose): Path | null | undefined;
  /** The painters its nodes are drawn with — a scene's `nodeShapesOf(scene)` — which every shape
   *  test of the walk asks. Omit for `defaultNodeShapes`. */
  shapes?: NodeShapes;
  /** How the asking view's world maps into a parallax layer's, or null for a
   *  layer that moves with the camera. Omit for a source with no planes. */
  planeOf?(layer: string): PlaneMap | null;
  /**
   * The candidates a query with these broad boxes can hit, back-to-front: a
   * subset of `order()` that drops only nodes no query inside the box could
   * hit. `broadFor(layer)` is the box for that layer's query: `null` for a
   * layer it cannot reach, `undefined` for one with no box, which makes this
   * answer `null` and the walk visit `order()`. Omit for a source with no index.
   */
  candidates?(
    broadFor: (layer: string | undefined) => PickBroad | null | undefined,
  ): readonly PickCandidate<TPose>[] | null;
  /** After {@link PickSource.candidates} answered: whether any node of the source draws copies, where the index
   *  knows; `undefined` where it does not, and the walk looks. */
  copies?(): boolean | undefined;
  /** What the asking view drew each node as last frame. A node drawn at `'none'` or inside a
   *  subtree drawn as one rung cannot be hit; the group drawn as that rung is one item even to a
   *  query that excludes groups. Omit for a view with no level of detail. */
  lod?: Pick<LodState, 'rungOf' | 'skips' | 'collapsedAbove' | 'paintedOver' | 'overPaints'>;
  /** The world regions `node` paints over its children, or null for none: a query landing on one hits the node and
   *  ranks it above them. With `broad`, the box the query cannot hit outside of, a source may answer null for paint
   *  that misses it. Omit for a source that cannot say. */
  overOf?(node: PickCandidate<TPose>, broad?: PickBroad): readonly Path[] | null;
}

/** The box a query cannot hit outside of, for a source's index to look up. */
export interface PickBroad {
  /** World box, already grown by the query's own slop. */
  box: Rect;
  /** Screen px per world unit at the asking view (least axis); grows the box
   *  by the largest `outsetPx` the index holds. Omit for a query whose test
   *  reads no `outsetPx`. */
  pxPerWorld?: number;
}

/** `broad` carried into a plane's world, as `inPlane` carries the query. */
export function broadInPlane(broad: PickBroad, m: PlaneMap): PickBroad {
  const box = rectToPlane(m, broad.box);
  if (broad.pxPerWorld === undefined) return { box };
  // A plane's pixel is the same on screen, so its world unit holds fewer of them.
  const k = Math.max(Math.abs(m.scale.x), Math.abs(m.scale.y));
  return { box, pxPerWorld: broad.pxPerWorld / k };
}

/** One hit-test question: what region, and what counts as covering it. */
export interface PickQuery<TPose> {
  /** Default `true`. The area walks exclude groups so a marquee does not
   *  return a group and its members both. */
  includeGroups?: boolean;
  /** Default `false`. Every selecting or editing query passes over locked
   *  nodes; one that only samples what is painted can take them back. */
  includeLocked?: boolean;
  /** Default `false`. A query that looks for what is painted at the region rather than what a press takes, such as
   *  the text to edit there, sets it to be asked about `pickable: false` nodes too. */
  includeUnpickable?: boolean;
  /** Default `false`. A query with an extent sets it: a node under several
   *  clips is drawn only where they all cover, and each clip meeting the
   *  region does not mean their common part does, so the walk asks
   *  `clipAdmits` once more of that part. A point in every clip is in it. */
  intersectClips?: boolean;
  /** Default `false`. A query that judges a node as a whole, such as whether a region encloses it, sets it: landing on
   *  what a container paints over its children then ranks a container already hit, and is no hit by itself. */
  wholeNode?: boolean;
  /** The same question asked of a region of paint: each candidate's pose is then the world path itself. Omit for a
   *  query that reads a path for a pose as it is. */
  ofPaint?(): PickQuery<unknown>;
  /** Where the query can hit at all, for a source with an index. `inPlane`
   *  carries it with the query; without it the walk visits every node. */
  broad?: PickBroad;
  /** The asking view's scale in this query's world, which a container's
   *  `{ px }` text outline is clipped at. Absent is 1. */
  scale?: number;
  /** Does this node, drawn at this pose, cover the query region? `derived`
   *  is the node's resolved path when it has one — a derived node's pose is a
   *  placeholder, so a region test that reads only the pose answers for the
   *  wrong box. `inherited` is what its `'inherit'` fields take from its
   *  containers, for the ink it is tested against; absent when it inherits
   *  nothing. */
  hits(node: PickCandidate<TPose>, pose: TPose, derived?: Path | null, inherited?: InheritedPaint, shapes?: NodeShapes): boolean;
  /**
   * Does an ancestor's clip leave anything of `node` for this query to hit?
   *
   * A point query asks point-in-clip and ignores the node. An area query has
   * to ask about the node as well: the clip and the area can overlap where
   * the node is not, and the node and the clip can overlap where the area is
   * not, and only the two terms together reject both. `inherited` is as `hits` takes it.
   */
  clipAdmits(
    clip: Path,
    node: PickCandidate<TPose>,
    pose: TPose,
    derived?: Path | null,
    shapes?: NodeShapes,
    inherited?: InheritedPaint,
  ): boolean;
  /** The same question asked in a parallax plane's world: the region carried
   *  through `map`, and any screen-pixel slop re-derived at the plane's scale.
   *  A query without it cannot reach nodes on a plane — it would test them
   *  where their poses sit rather than where they are painted. */
  inPlane?(map: PlaneMap): PickQuery<TPose>;
  /** The same question carried by `m`, an affine from world into the source
   *  frame of a copy a container draws. A query without it cannot reach
   *  copies — see `NodeBase.copiesFromPose`. Undefined skips that copy, as for one collapsed to nothing. */
  inCopy?(m: Affine): PickQuery<TPose> | undefined;
}

/** The common part of each run of clips met, one level per clip. */
interface CommonMemo { path?: Path; next: Map<Path, CommonMemo> }

/**
 * Collect every candidate the query hits, back-to-front — the last element is
 * the topmost, which is the order `topmostOf` expects. Under a container that draws copies, a
 * node ranks where the last of it the query lands on was painted. Under a view that moves its layers, the
 * layers' order there comes first.
 */
export function pickWalk<TPose>(src: PickSource<TPose>, q: PickQuery<TPose>): string[] {
  return walkHits(src, q, false);
}

/** The final hit, stopping early when paint order follows the source order. */
export function pickTopmost<TPose>(src: PickSource<TPose>, q: PickQuery<TPose>): string | undefined {
  return walkHits(src, q, true)[0];
}

function walkHits<TPose>(src: PickSource<TPose>, q: PickQuery<TPose>, topmostOnly: boolean): string[] {
  const includeGroups = q.includeGroups ?? true;
  const out: string[] = [];

  // Resolving a container's clip is the expensive half, so the *path* is memoized per
  // container for the walk. The predicate re-runs per candidate: caching its answer per
  // container would answer the wrong question for an area query.
  const clipPath = new Map<string, Path | null>();
  // A clip is in its container's plane; the query is in the candidate's.
  const carry = clipCarrier(src.planeOf ?? null);

  const clipOf = (ancestor: PickCandidate<TPose>): Path | null => {
    const cached = clipPath.get(ancestor.id);
    if (cached !== undefined) return cached;
    // Drawn in its own layer's plane, so sized at the scale the view reaches it with.
    const at = src.poseOf(ancestor);
    const resolved = ownClipOf(
      ancestor, at, () => src.derivedPathOf?.(ancestor, at), src.shapes,
      (queryFor(ancestor.layer) ?? q).scale,
    );
    clipPath.set(ancestor.id, resolved);
    return resolved;
  };

  const copyMaps = new Map<string, readonly Affine[]>();
  const copiesOf = (ancestor: PickCandidate<TPose>): readonly Affine[] => {
    let found = copyMaps.get(ancestor.id);
    if (found === undefined) {
      found = ancestor.copiesFromPose === undefined ? []
        : ownCopiesOf(ancestor, src.poseOf(ancestor)).map(invert).filter((m): m is Affine => m !== null);
      copyMaps.set(ancestor.id, found);
    }
    return found;
  };

  // One reprojected query per plane per walk; `null` marks a plane this
  // query cannot reach.
  const planeQueries = new Map<string, PickQuery<TPose> | null>();
  const queryFor = (layer: string | undefined): PickQuery<TPose> | null => {
    if (layer === undefined || src.planeOf === undefined) return q;
    let found = planeQueries.get(layer);
    if (found === undefined) {
      const map = src.planeOf(layer);
      found = map === null ? q : (q.inPlane?.(map) ?? null);
      planeQueries.set(layer, found);
    }
    return found;
  };

  // Keyed by the clips themselves, which `clipOf` and `carry` hand out once each per walk.
  const commons: CommonMemo = { next: new Map() };
  const common = (clips: readonly Path[]): Path => {
    let at = commons;
    for (const clip of clips) {
      let next = at.next.get(clip);
      if (next === undefined) at.next.set(clip, next = { next: new Map() });
      at = next;
    }
    return at.path ??= pathIntersect(...clips);
  };

  const lookups = { clipOf, copiesOf, carry, carryCopy: copyCarrier(src.planeOf ?? null), common };
  const parentsOf = (node: PickCandidate<TPose>) => src.parentsOf(node);
  const order = src.order();
  const visit = (q.broad !== undefined ? src.candidates?.((layer) => {
    const query = queryFor(layer);
    return query === null ? null : query.broad;
  }) : null) ?? order;
  const copying = src.copies?.() ?? anyCopies(order);
  const { lod, overOf } = src;
  // Only what tree order does not place: null while it places every hit.
  let places: Map<string, PaintPlace> | null = null;
  const ranks = src.layerRanks?.() ?? null;
  const layers = new Map<string, string | undefined>();
  const reverse = topmostOnly && !copying && overOf === undefined && ranks === null;
  const start = reverse ? visit.length - 1 : 0;
  const end = reverse ? -1 : visit.length;
  const step = reverse ? -1 : 1;
  for (let i = start; i !== end; i += step) {
    const node = visit[i]!;
    if (!includeGroups && node.kind === 'group' && lod?.skips(node.id) !== true) continue;
    if (!passesPickGates(src, node, q.includeLocked === true, q.includeUnpickable === true)) continue;

    const query = queryFor(node.layer);
    if (query === null) continue;
    const pose = src.poseOf(node);
    const derived = src.derivedPathOf?.(node, pose);
    const inherited = inheritsPaint(node) ? inheritedPaintOf(node, src.parentsOf(node)) : undefined;
    const standIn = node.copiesFromPose !== undefined && lod !== undefined && standsIn(node, lod);
    const passes = reaches(node, pose, derived, inherited, query, parentsOf, copying, lookups, src.shapes, standIn);
    const over = overOf === undefined || (passes === null && query.wholeNode === true) ? null
      : paintedOverAt(node, overOf(node, copying ? undefined : query.broad), query, parentsOf, copying, lookups, src.shapes, standIn);
    if (passes === null && over === null) continue;
    // Not drawn, or drawn as part of a collapsed ancestor, which answers for it as its own candidate.
    if (lod !== undefined && (lod.rungOf(node.id) === 'none' || lod.collapsedAbove(src.parentsOf(node)) !== null)) continue;
    if (reverse) return [node.id];
    out.push(node.id);
    if (ranks !== null) layers.set(node.id, node.layer);
    if (over !== null && (passes === null || paintedLater(over, passes))) (places ??= new Map()).set(node.id, { passes: over, over: true });
    else if (passes !== AS_AUTHORED) (places ??= new Map()).set(node.id, { passes: passes!, over: false });
  }

  const hits = places === null ? out : inPaintOrder(out, visit, places, parentsOf);
  if (ranks !== null) {
    const rankOf = (id: string): number => ranks.get(layers.get(id) ?? '') ?? Infinity;
    hits.sort((a, b) => rankOf(a) - rankOf(b));
  }
  return topmostOnly ? hits.slice(-1) : hits;
}

/** Whether any of `nodes` draws copies. A plain loop: it runs over the whole scene. */
function anyCopies<TPose>(nodes: readonly PickCandidate<TPose>[]): boolean {
  for (let i = 0; i < nodes.length; i++) if (nodes[i]!.copiesFromPose !== undefined) return true;
  return false;
}

/** Whether `node` was drawn in place of its children, and so in each copy it draws. */
function standsIn<TPose>(node: PickCandidate<TPose>, lod: NonNullable<PickSource<TPose>['lod']>): boolean {
  const rung = lod.rungOf(node.id);
  if (rung === undefined) return false;
  return (partsAtRung(drawnParts(node as { consumesChildren?: boolean }, true), { rung, skip: lod.skips(node.id) }) & DRAWS_STAND_IN) !== 0;
}

/**
 * Gates 2 to 4 of the walk, and `pickable`: whether `src` puts `node` within a
 * pointer's reach at all, before any shape test. A pick that reads what was
 * painted rather than walking asks this of each node it finds.
 */
export function passesPickGates<TPose>(
  src: PickSource<TPose>,
  node: PickCandidate<TPose>,
  includeLocked = false,
  includeUnpickable = false,
): boolean {
  // Transparent to picking: the click belongs to whatever is behind it,
  // which for a label inside a box is the box.
  if (node.pickable === false && !includeUnpickable) return false;
  if (src.isHidden?.(node) === true) return false;
  if (node.layer !== undefined && src.layerIsPainted?.(node.layer) === false) return false;
  if (src.alphaOf !== undefined && src.alphaOf(node.id) <= 0) return false;
  return includeLocked || src.isLocked?.(node) !== true;
}

/**
 * The answers a pick needs from the view it is asked for rather than from
 * the data behind it: how that view paints a node, whether it paints a
 * layer at all, and in what order. A scene and a bare adapter take the same ones.
 */
export interface ViewPickGates {
  /** Painted alpha: the view's `alphaFor` times any per-node override alpha.
   *  A node painted at alpha 0 cannot be hit. */
  alphaOf?: (id: string) => number;
  /** Whether a node's `layer` reaches the screen in the asking view. */
  layerIsPainted?: (layer: string) => boolean;
  /** Where the asking view paints each layer, higher being later, so nearer the top; asked once per pick.
   *  Null, or left out, where it paints them in the document's order. */
  layerRanks?: () => ReadonlyMap<string, number> | null;
}

/** The gates a bare adapter takes from its view, plus how that view's camera
 *  maps into each parallax layer — see `createLayerPlaneLookup`. */
export interface AdapterPickGates extends ViewPickGates {
  planeOf?: (layer: string) => PlaneMap | null;
}

export { scenePickSource, createLayerPlaneLookup, type ScenePickSourceOptions } from './scenePickSource';
export { adapterPickSource } from './adapterPickSource';
