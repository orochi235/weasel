/**
 * A node kind's outline as paths: the geometry a node is made of where its silhouette does not
 * carry it — the glyphs a text node sets, whose silhouette is its line boxes. Booleans, Create
 * Outlines, Outline Stroke and the path gestures that convert what they reach read it through
 * {@link NodeShapeEntry.outline}; a kind whose silhouette is its outline declares none.
 */
import type { Path, Rect } from '@weasel-js/geom';
import type { PathPaint } from 'canvas/nodeShapes/nodePaint';
import { inheritedPaintIn, type InheritedPaint } from 'core/scene/nodeFields/inheritedPaint';
import type { Node, Scene } from 'core/scene/types';
import type { NodeId } from '@weasel-js/routing';
import { scenePoseFrame } from 'interactions/actions/transforms/poseFrame';
import { findNodeShape } from './NodeShape';
import { evaluationOrder, nodeShapesOf, type NodeShapes } from './nodeShapeRegistry';

/** A world-space path and the paint it is to wear. */
export interface PaintedPath extends PathPaint {
  path: Path;
}

/** One node's outline, read lazily: building it may need something that has not landed, such as
 *  a face's glyph outlines. */
export interface NodeOutline {
  /** Whether any part wears a stroke that covers anything, read without building the outline. */
  readonly stroked: boolean;
  /** The box the parts' `'bounds'` paints are fractions of, in the frame the node draws in (`poseFrameOf`). Absent,
   *  each part's own bounds. */
  readonly paintBox?: Rect;
  /** The outline as one world-space path, paint ignored; empty when nothing inks. Throws
   *  {@link NodeOutlineError} when it cannot be built. */
  path(): Path;
  /** The outline split by paint, world space, back to front; a paint that inks nothing is left
   *  out. Throws as {@link path} does. */
  parts(): readonly PaintedPath[];
  /** Settles once what {@link path} and {@link parts} read has landed, or failed to. */
  load(): Promise<void>;
}

/** Why a {@link NodeOutline} could not be built. */
export class NodeOutlineError extends Error {
  /** True while what the outline needs is still loading: a later try, after `load()`, may succeed. */
  readonly pending: boolean;
  /** One line for the user: what could not be converted. */
  readonly summary: string;

  constructor(message: string, opts: { summary: string; pending: boolean; cause?: unknown }) {
    super(message, opts.cause === undefined ? undefined : { cause: opts.cause });
    this.name = 'NodeOutlineError';
    this.summary = opts.summary;
    this.pending = opts.pending;
  }
}

/** Per-call context for {@link NodeShapeEntry.outline}. */
export interface NodeOutlineCtx {
  /** What the node's `'inherit'` fill and stroke resolve to; absent for a node inheriting nothing. */
  inherited?: InheritedPaint;
  /** The painters the caller resolves through. Absent, `defaultNodeShapes`. */
  shapes?: NodeShapes;
}

/** The outline `node`'s painter in `ctx.shapes` gives it at `pose`, or `undefined` when it has none. */
export function findNodeOutline<TData, TPose>(
  node: Node<TData, string, TPose>,
  pose: TPose,
  ctx: NodeOutlineCtx = {},
): NodeOutline | undefined {
  return findNodeShape(node, ctx.shapes)?.outline?.(node, pose, ctx) ?? undefined;
}

/** The outline of leaf `id` in `scene` where it is drawn, its stored pose folded through every
 *  container frame above it, its inherited paint resolved and the scene's painters asked: what an
 *  adapter's `getOutline` answers. */
export function sceneNodeOutline<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  id: string,
): NodeOutline | undefined {
  const node = scene.get(id as NodeId);
  if (!node || node.kind !== 'mark') return undefined;
  const inherited = inheritedPaintIn(scene, node);
  const world = scenePoseFrame(scene as unknown as Scene<unknown, string, unknown>).world(node.id) as TPose;
  return findNodeOutline(node, world, { shapes: nodeShapesOf(scene), ...(inherited ? { inherited } : {}) });
}

/** The `data` fields node `id`'s painter draws its content from (`NodeShapeEntry.contentKeys`): what a path made
 *  from its outline drops. Empty for a node whose painter names none. */
export function contentKeysOf<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  id: string,
): readonly string[] {
  const node = scene.get(id as NodeId);
  return (node && findNodeShape(node, nodeShapesOf(scene))?.contentKeys) ?? [];
}

interface GenerationSeen { entries: unknown[]; generations: number[]; value: number }

const generationsSeen = new WeakMap<NodeShapes, GenerationSeen>();
let lastGeneration = 0;

/** A number that moves whenever the painters in `shapes`, or any one's `geometryGeneration`, change, and never
 *  comes back to one it answered before: a cache of outlines read through them keys on it, since it moves
 *  when any kind's outlines change with no edit to the scene. */
export function geometryGenerationOf(shapes: NodeShapes): number {
  const entries: unknown[] = [];
  const generations: number[] = [];
  for (const { entry } of evaluationOrder(shapes)) {
    entries.push(entry);
    generations.push(entry.geometryGeneration?.() ?? 0);
  }
  const seen = generationsSeen.get(shapes);
  if (seen && sameList(seen.entries, entries) && sameList(seen.generations, generations)) return seen.value;
  const value = ++lastGeneration;
  generationsSeen.set(shapes, { entries, generations, value });
  return value;
}

function sameList(a: readonly unknown[], b: readonly unknown[]): boolean {
  return a.length === b.length && a.every((x, i) => x === b[i]);
}
