/**
 * NodeShape — the **shape trait's** lookups: the per-kind `paint` + `silhouette` used by
 * `defaultDrawOne`, clipping, non-rect hit-testing, and lasso/area-select. Teaching the kit
 * about a new kind of shape goes through this registry rather than by overriding `drawOne`.
 *
 * The first entry whose `matches` predicate returns true paints the node: `'high'` entries
 * first, then the built-ins, then `'normal'` ones, in registration order within a tier, and
 * last `kit:path-pose` and `kit:rect-fallback`, which take any `Path`-posed or rect-posed node
 * nothing else claimed. Every other built-in but `kit:derived` requires a rect-shaped pose — a
 * scene whose poses are some other shape matches none of them, and paints through a consumer
 * painter or not at all.
 *
 * Every lookup asks a registry (`nodeShapeRegistry.ts`): the scene's own, `nodeShapesOf(scene)`,
 * where the caller draws or picks for a scene, and `defaultNodeShapes` where it passes none.
 */
import { boundsOfPath, boundsOfPaths, pathThroughPoseFrame, poseFrameOf, type Path } from '@weasel-js/geom';
import { createPart, deepEqual } from '@weasel-js/registry';
import { strokeTrimKey, type Stroke, type StrokeTrim } from '@weasel-js/paint';
import { createNodeMemoScope, nodeMemo, type NodeMemoScope } from 'core/scene/nodeState/nodeMemo';
import { setDepOutlineReader } from 'core/scene/derived/booleanOfChildren';
import { noteOutsideRead } from 'core/scene/derived/outsideReads';
import type { Node } from 'core/scene/types';
import { positiveBox } from 'core/geometry/unionBounds';
import type { Bounds } from 'core/viewport/fitViewToBounds';
import type { PickSlop } from 'core/viewport/screenSlop';
import { derivedPartsOf } from 'core/scene/derived/derivedParts';
import { DERIVED_PAINTER, partsCover, partsStrokeRegions } from '../nodeShapes/derivedPainter';
import { PATH_PAINTER } from '../nodeShapes/pathPainter';
import {
  copiedHeadsCover, dashedInkCovers, dashedRegion, dashRegionGeneration, dashScaleOf, headRegions, inkCovers, inkReaches, sameDashScale, trimmedOutline, type DashScale, type TrimmedOutline,
} from '../nodeShapes/pickOutline';
import { claimsPathPose, derivesPath } from 'core/scene/derived/builtInOutlines';
import { NO_OVERFLOW, paintsPose } from '../nodeShapes/poseBox';
import type { NodeShapeEntry, NodeInk, NodeSilhouetteCtx, NodeInkCtx } from './nodeShapeTypes';
import {
  defaultNodeShapes, effectiveShapes, ensureBuiltInShapes, evaluationOrder, hasOwnShapes, nodeShapesChanged, nodeShapesOf,
  resetNodeShapesForTests, type NodeShapes,
} from './nodeShapeRegistry';
export {
  createNodeShapes, defaultNodeShapes, nodeShapesOf, subscribeNodeShapes,
  type NodeShapes, type RegisterNodeShapeOptions,
} from './nodeShapeRegistry';
import type { RegisterNodeShapeOptions } from './nodeShapeRegistry';
export type { NodePaintCtx, SceneViewDrawOne, NodeShapeEntry, NodeInk, NodeSilhouetteCtx, NodeInkCtx } from './nodeShapeTypes';
export type { InheritedPaint } from 'core/scene/nodeFields/inheritedPaint';

/** What a painter that declares no `ink` is assumed to do. */
export const DEFAULT_INK: Readonly<NodeInk> = Object.freeze({ filled: true, outset: 0, inset: 0 });

/** Register a painter in {@link defaultNodeShapes}, for every scene. A painter only some scenes
 *  should paint with goes in theirs: `nodeShapesOf(scene).register`, or a preset's `shapes`.
 *  Returns a disposer that removes this registration, and only it. */
export function registerNodeShape<TData, TPose>(
  painter: NodeShapeEntry<TData, TPose>,
  opts: RegisterNodeShapeOptions = {},
): () => void {
  return defaultNodeShapes.register(painter, opts);
}

/**
 * Tell the kit that something a registered painter reads besides the node has changed — a
 * table of named outlines, say — so every node's painter, silhouette and ink are read again,
 * and every mounted canvas repaints.
 */
export function refreshNodeShapes(): void {
  nodeShapesChanged();
}

/**
 * Slot names for what picking asks per node per pointer move: which painter matches, and that
 * painter's silhouette path. Both go through {@link nodeMemo}, so they invalidate on `data`
 * (and, for the silhouette, `pose`) reference changes and on a painter registration.
 *
 * Separate slots rather than one entry: they mostly invalidate together, but not always, and a
 * shared entry would force the stricter key on both.
 */
const PAINTER_SLOT = 'shape:painter';
const PAINTER_SLOT_NONRECT = 'shape:painter:nonrect';
const PAINTER_SLOT_PATH = 'shape:painter:path';
const PAINTER_SLOT_DERIVED = 'shape:painter:derived';
const PAINTER_SLOT_DERIVED_NONRECT = 'shape:painter:derived:nonrect';
const SILHOUETTE_SLOT = 'shape:silhouette';
const VARYING_SILHOUETTE_SLOT = 'shape:silhouette:varying';

/** A silhouette and the painter's `geometryGeneration` and `silhouetteKey` it was built under. */
interface VaryingSilhouette { generation: number; key: number; path: Path | null }
const TRIM_PICK_SLOT = 'shape:trim-pick';
interface TrimmedPick { sil: Path; outline: TrimmedOutline }
const STROKE_PICK_SLOT = 'shape:stroke-pick';
interface StrokePick { sil: Path; stroke: Stroke; scale: DashScale; generation: number; region: Path }

const shapeMemoScopes = createPart((_shapes: NodeShapes) => new Map<string, NodeMemoScope>());

function shapeMemoSlot(slot: string, registry: NodeShapes): string | NodeMemoScope {
  if (registry === defaultNodeShapes) return slot;
  const scopes = shapeMemoScopes(registry);
  let scope = scopes.get(slot);
  if (scope === undefined) {
    scope = createNodeMemoScope();
    scopes.set(slot, scope);
  }
  return scope;
}

/** The painter that will render `node` — first match in priority order in `shapes` — or
 *  undefined if none accepts it. */
export function findNodeShape<TData, TPose>(
  node: Node<TData, string, TPose>,
  shapes: NodeShapes = defaultNodeShapes,
): NodeShapeEntry<TData, TPose> | undefined {
  const registry = effectiveShapes(shapes);
  const pose = node.pose;
  const custom = hasOwnShapes(registry);
  // Only built-in predicates can key by pose category alone.
  const rect = custom || paintsPose(pose);
  const slot = derivesPath(node)
    ? (rect ? PAINTER_SLOT_DERIVED : PAINTER_SLOT_DERIVED_NONRECT)
    : rect ? PAINTER_SLOT : claimsPathPose(node) ? PAINTER_SLOT_PATH : PAINTER_SLOT_NONRECT;
  // `kind` is what most painters' `matches` read, and an op can change it without replacing `data`.
  const key = shapeMemoSlot(slot, registry);
  return nodeMemo(node as { data?: unknown }, key, custom ? pose : undefined, () =>
    matchNodeShape(node, registry), node.kind);
}

function matchNodeShape<TData, TPose>(
  node: Node<TData, string, TPose>,
  shapes: NodeShapes,
): NodeShapeEntry<TData, TPose> | undefined {
  for (const { entry } of evaluationOrder(effectiveShapes(shapes))) {
    if (entry.matches(node as Node<unknown, string, unknown>)) return entry as NodeShapeEntry<TData, TPose>;
  }
  return undefined;
}

/** The silhouette path of `node`, in **world** coords, or null if no painter matches or the
 *  matching painter has none.
 *
 *  Painters return their silhouette in the pose's local (unrotated) frame;
 *  this bakes the pose's frame (`poseFrameOf`: its rotation and `transform`)
 *  on top, so clips/area-select of a turned or skewed node use the boundary
 *  the renderer draws. */
export function findShapeSilhouette<TData, TPose>(
  node: Node<TData, string, TPose>,
  pose: TPose,
  ctx?: NodeSilhouetteCtx,
): Path | null {
  const shapes = ctx?.shapes ?? defaultNodeShapes;
  const entry = findNodeShape(node, shapes);
  if (entry?.geometryGeneration) noteOutsideRead();
  const build = (): Path | null => {
    const sil = entry?.silhouette?.(node, pose, ctx) ?? null;
    return sil && pathThroughPoseFrame(sil.kind === 'rect' ? positiveBox(sil) : sil, pose);
  };
  // `SILHOUETTE_SLOT`'s key is (node, pose, data) and cannot see
  // `ctx.derivedPath` — the same reason `kit:derived` skips the paint memo.
  // Memoizing here would serve one caller's silhouette to a caller that
  // passed a different path or the empty result of a derivation.
  if (ctx?.derivedPath !== undefined) return build();
  // A painter whose outline moves with something the node does not show — faces landing, the
  // view scale — has its silhouette checked against each as it was built.
  if (entry?.geometryGeneration || entry?.silhouetteKey) {
    const generation = entry.geometryGeneration?.() ?? 0;
    const key = entry.silhouetteKey?.(node, ctx) ?? 0;
    const held = nodeMemo(node as { data?: unknown }, shapeMemoSlot(VARYING_SILHOUETTE_SLOT, effectiveShapes(shapes)), pose,
      (): VaryingSilhouette => ({ generation, key, path: build() }), entry);
    if (held.generation !== generation || held.key !== key) {
      held.path = build();
      held.generation = generation; held.key = key;
    }
    return held.path;
  }
  return nodeMemo(node as { data?: unknown }, shapeMemoSlot(SILHOUETTE_SLOT, effectiveShapes(shapes)), pose, build, entry);
}

/** The silhouette `node`'s painter returns, in the pose's local frame: what its stroke is drawn along. */
function localSilhouette<TData, TPose>(node: Node<TData, string, TPose>, pose: TPose, ctx?: NodeSilhouetteCtx): Path | null {
  return findNodeShape(node, ctx?.shapes)?.silhouette?.(node, pose, ctx) ?? null;
}

// A boolean group's operands are its children's outlines.
setDepOutlineReader((dep) => dep.path ?? findShapeSilhouette(dep.node, dep.pose, {
  ...(dep.scene ? { shapes: nodeShapesOf(dep.scene) } : {}),
}));

/** Find the painter for `node` and ask how it inks its silhouette. Returns
 *  the painter's declared {@link NodeInk}, or `null` when no painter matches
 *  or it declares none — callers substitute {@link DEFAULT_INK}. */
export function findShapeInk<TData, TPose>(
  node: Node<TData, string, TPose>,
  pose: TPose,
  ctx?: NodeInkCtx,
): NodeInk | null {
  return findNodeShape(node, ctx?.shapes)?.ink?.(node, pose, ctx) ?? null;
}

/** Whether `painter`'s silhouette can reach past a node's pose box: one that declares where
 *  ({@link NodeShapeEntry.overflowBounds}), or has a silhouette and does not say. */
export const mayOverflow = (painter: Pick<NodeShapeEntry<never, never>, 'overflowBounds' | 'silhouette'> | undefined): boolean =>
  painter !== undefined && painter.overflowBounds !== NO_OVERFLOW && (painter.overflowBounds !== undefined || painter.silhouette !== undefined);

/** Where `node`'s silhouette can reach past its pose box, in world: a box no smaller than it, or `null` where
 *  the pose box holds it. What the painter's {@link NodeShapeEntry.overflowBounds} says, or the silhouette's own
 *  box where it declares none. For a pick's pre-filter, which the pose box alone would get wrong. */
export function findShapeOverflow<TData, TPose>(
  node: Node<TData, string, TPose>,
  pose: TPose,
  ctx?: NodeSilhouetteCtx,
): Bounds | null {
  if (node.kind === 'group' || ctx?.derivedPath !== undefined) return null;
  const painter = findNodeShape(node, ctx?.shapes);
  if (!mayOverflow(painter)) return null;
  if (painter!.overflowBounds === undefined) {
    const sil = findShapeSilhouette(node, pose, ctx);
    return sil === null || (sil.kind !== 'rect' && sil.commands.length === 0) ? null : boundsOfPath(sil);
  }
  const local = painter!.overflowBounds(node, pose, ctx);
  if (local === null || poseFrameOf(pose) === null) return local;
  return boundsOfPath(pathThroughPoseFrame({ kind: 'rect', x: local.x, y: local.y, width: local.width, height: local.height }, pose));
}

/** {@link findShapeOverflow}'s box where it meets `box`, else `null`. */
export function overflowMeeting<TData, TPose>(
  node: Node<TData, string, TPose>, pose: TPose, ctx: NodeSilhouetteCtx | undefined, box: Bounds,
): Bounds | null {
  const over = findShapeOverflow(node, pose, ctx);
  return over !== null && boxesTouch(over, box) ? over : null;
}

const boxesTouch = (a: Bounds, b: Bounds): boolean =>
  a.x <= b.x + b.width && b.x <= a.x + a.width && a.y <= b.y + b.height && b.y <= a.y + a.height;

/** World bounds of a derived path in the frame its painter uses. */
export function derivedWorldBounds(path: Path, pose: unknown) {
  return boundsOfPaths([pathThroughPoseFrame(path, pose)]);
}

/** How far in world ink reaching `outset` past a silhouette in `pose`'s own frame can reach past its box there: no less,
 *  since a frame that stretches carries the ink with it. */
export function outsetInWorld(pose: unknown, outset: number): number {
  const f = outset > 0 ? poseFrameOf(pose) : null;
  return f === null ? outset : outset * Math.hypot(f[0], f[1], f[2], f[3]);
}

/** Find the painter for `node` and ask for the box its paint fits in. `null`
 *  when no painter matches, or the one that does cannot say — see
 *  {@link NodeShapeEntry.bounds}. */
export function findShapeBounds<TData, TPose>(
  node: Node<TData, string, TPose>,
  pose: TPose,
  ctx?: NodeInkCtx,
): Bounds | null {
  return findNodeShape(node, ctx?.shapes)?.bounds?.(node, pose, ctx) ?? null;
}

/** Options for {@link shapeCoversPoint}. */
export interface ShapeCoversPointOptions {
  /** Extra grab distance around the outline: **world** units as a number,
   *  or screen pixels under a view scale (`{ px, scale }`), which is measured
   *  on screen and so stays exact under non-uniform zoom. Defaults to `0`,
   *  where a hairline is too thin a target to hit. */
  tolerance?: PickSlop;
  /** View scale, passed to the painter's `ink`, and what a screen reach is
   *  read at under a world `tolerance`. Defaults to 1. */
  scale?: number;
  /** The node's derived path — see {@link NodeSilhouetteCtx.derivedPath}.
   *  Without it a derived node reports no silhouette and this answers `true`
   *  everywhere, which degrades picking to the caller's AABB: for an edge,
   *  a zero-sized pose. */
  derivedPath?: Path | null;
  /** See {@link NodeInkCtx.inherited}. Without it an `'inherit'` field is
   *  read as none. */
  inherited?: NodeInkCtx['inherited'];
  /** The painters to ask: the scene's, `nodeShapesOf(scene)`. Default `defaultNodeShapes`. */
  shapes?: NodeShapes;
}

/** Multipart ink belongs to the built-in painters that draw overrides part by part. */
export function paintedPartsOf<TData, TPose>(
  node: Node<TData, string, TPose>, path: Path | null | undefined, shapes?: NodeShapes,
) {
  const parts = derivedPartsOf(path);
  if (parts === undefined) return undefined;
  const painter: object | undefined = findNodeShape(node, shapes);
  return painter === DERIVED_PAINTER || painter === PATH_PAINTER ? parts : undefined;
}

/**
 * Does the shape `node` actually paints cover the world point? Asks the painter's silhouette,
 * the same boundary used for clipping and area-select, rather than the pose rect.
 *
 * The ink counts too: a shape whose interior isn't filled is grabbable along its outline and
 * not through its empty middle. The outline's grab width is the stroke's half-width plus
 * `tolerance`.
 *
 * A painter with no `silhouette`, or one that returns `null` for this node, reports `true` —
 * "no opinion" — so callers should keep their own AABB test as a pre-filter.
 */
export function shapeCoversPoint<TData, TPose>(
  node: Node<TData, string, TPose>,
  pose: TPose,
  x: number,
  y: number,
  opts: ShapeCoversPointOptions = {},
): boolean {
  // A group paints nothing, so its interior is its box, which the caller's pre-filter tested.
  if (node.kind === 'group') return true;
  const shapes = opts.shapes;
  const sil = findShapeSilhouette(node, pose, { derivedPath: opts.derivedPath, scale: opts.scale, shapes });
  if (sil === null) return true;
  const parts = paintedPartsOf(node, opts.derivedPath, shapes);
  if (parts !== undefined) return partsCover(node, parts, pose, x, y, opts);
  const ink = findShapeInk(node, pose, { derivedPath: opts.derivedPath, scale: opts.scale, inherited: opts.inherited, shapes }) ?? DEFAULT_INK;
  const stroke = ink.stroke;
  if (stroke && stroke.paint == null && typeof opts.tolerance === 'object' && opts.tolerance.toScreen) {
    const local = localSilhouette(node, pose, { derivedPath: opts.derivedPath, scale: opts.scale, shapes });
    if (local !== null) return copiedHeadsCover(local, pose, stroke, ink, x, y, opts);
  }
  if (stroke?.paint != null && stroke.dash?.length) {
    const local = localSilhouette(node, pose, { derivedPath: opts.derivedPath, scale: opts.scale, shapes });
    if (local !== null) {
      const region = () => strokeRegionIn(node, pose, sil, local, stroke, dashScaleOf(opts), opts, shapes ?? defaultNodeShapes);
      return dashedInkCovers(region, sil, ink, x, y, opts);
    }
  }
  const trim = stroke?.trim;
  const trimmed = trim === undefined ? undefined : trimmedOutlineOf(node, pose, sil, trim, opts.derivedPath, shapes ?? defaultNodeShapes, opts.scale);
  return inkCovers(sil, ink, trimmed, x, y, opts);
}

/** {@link trimmedOutline} for `node`'s silhouette `sil`, memoized as the silhouette is. */
function trimmedOutlineOf<TData, TPose>(
  node: Node<TData, string, TPose>, pose: TPose, sil: Path, trim: StrokeTrim, derivedPath: Path | null | undefined,
  shapes: NodeShapes, scale: number | undefined,
): TrimmedOutline {
  const build = (): TrimmedOutline => {
    // The painter's own rect, unnormalized: a flipped rect's stroke starts at its stored corner, turned or not.
    const local = localSilhouette(node, pose, { derivedPath, scale, shapes }) ?? sil;
    return trimmedOutline(local, sil, pose, trim);
  };
  // The trim may be inherited, rebuilt per query, so its value keys the memo beside the node;
  // see `findShapeSilhouette` for the derived path.
  if (derivedPath != null) return build();
  // `sil` is rebuilt when a varying painter's generation or key moves, so the outline follows it.
  const held = nodeMemo(node as { data?: unknown }, shapeMemoSlot(TRIM_PICK_SLOT, effectiveShapes(shapes)), pose,
    (): TrimmedPick => ({ sil, outline: build() }), strokeTrimKey(trim));
  if (held.sil !== sil) { held.outline = build(); held.sil = sil; }
  return held.outline;
}

/**
 * The world region `node`'s stroke paints, memoized as its silhouette is: building it walks every dash, and
 * a hover picks once per pointer move. The region also depends on the supplied stroke, scale, and current silhouette.
 */
function strokeRegionIn<TData, TPose>(
  node: Node<TData, string, TPose>, pose: TPose, sil: Path, local: Path, stroke: Stroke, scale: DashScale,
  opts: ShapeCoversPointOptions, shapes: NodeShapes,
): Path {
  const build = () => dashedRegion(local, pose, stroke, scale);
  if (opts.derivedPath != null) return build();
  const generation = dashRegionGeneration();
  const held = nodeMemo(node as { data?: unknown }, shapeMemoSlot(STROKE_PICK_SLOT, effectiveShapes(shapes)), pose,
    (): StrokePick => ({ sil, stroke, scale, generation, region: build() }), opts.inherited);
  if (held.sil !== sil || held.generation !== generation || !sameDashScale(held.scale, scale)
    || (held.stroke !== stroke && !deepEqual(held.stroke, stroke))) {
    Object.assign(held, { sil, stroke, scale, generation, region: build() });
  }
  return held.region;
}

/** How far in world `ink` can reach past the box of what it is drawn along, at the view scale `scale`: no less. */
export function inkReachInWorld(ink: NodeInk, pose: unknown, scale = 1): number {
  const px = ink.outsetPx ?? 0;
  return outsetInWorld(pose, Math.max(0, ink.outset)) + (px > 0 ? px / Math.abs(scale) : 0);
}

/** The world regions `node`'s stroke paints, as the canvas draws it: for an area pick, whose region can meet the ink
 *  and miss the outline it is drawn along. Empty for a node with no painted stroke, or whose painter names none. */
export function shapeStrokeRegions<TData, TPose>(
  node: Node<TData, string, TPose>, pose: TPose, ink: NodeInk, opts: Omit<ShapeCoversPointOptions, 'tolerance'>, strokeScale: DashScale = opts.scale,
): readonly Path[] {
  if (node.kind === 'group' || !inkReaches(ink)) return [];
  const { shapes, scale, derivedPath } = opts;
  const parts = paintedPartsOf(node, derivedPath, shapes);
  if (parts !== undefined) return partsStrokeRegions(node, parts, pose, strokeScale, opts.inherited);
  const { stroke } = ink;
  if (stroke === undefined) return [];
  const local = localSilhouette(node, pose, { derivedPath, scale, shapes });
  const sil = findShapeSilhouette(node, pose, { derivedPath, scale, shapes });
  if (local === null || sil === null) return [];
  if (stroke.paint == null) return headRegions(local, pose, stroke, strokeScale);
  return [strokeRegionIn(node, pose, sil, local, stroke, strokeScale, opts, shapes ?? defaultNodeShapes)];
}

/** The painters `shapes` resolves, in evaluation order: `'high'` painters (nearest registry
 *  first), the kit built-ins, `'normal'` painters (nearest first), then the path-pose and rect
 *  fallbacks. Default `defaultNodeShapes`. */
export function nodeShapeEntries(shapes: NodeShapes = defaultNodeShapes): readonly NodeShapeEntry[] {
  return shapes.entries();
}

/** Test-only: clear the default registry and re-register the built-ins. */
export function _resetShapePaintersForTests(): void {
  resetNodeShapesForTests();
  ensureBuiltInShapes();
  nodeShapesChanged();
}
