/**
 * Create Outlines: replace each selected node that has an outline (its
 * painter's `outline`: a text node's glyphs) with path nodes carrying it,
 * giving up editability for geometry — the destructive conversion every vector
 * editor has. One path per paint the node wears; one undoable batch; the
 * replacement takes the node's slot, so stacking order is unchanged.
 */
import type { Affine, Path, Rect } from '@weasel-js/geom';
import { type AnyScene, NodeOutlineError, type NodeId, type NodeOutline, type PaintedPath, type PathPaint } from '@weasel-js/core';
import type { NodeReplaceCommit } from '@weasel-js/editing';
import type { ActionDisabledReason } from '@weasel-js/routing';
import { intoFrameOf, partOnItsBox } from './partPaint';
import { convertToPaths, planOutlines } from './replaceWithPaths';

/** What a path minted by an outline action must carry — see
 *  {@link CreateOutlinesAdapter.createPathNode}. */
export interface OutlinePathSpec extends PathPaint {
  /** The parent the path goes under: the source's own, or the container
   *  minted to hold a source's several paths. */
  parent: string | null;
  /** The source's per-anchor fill colors, four channels per anchor, on the fill Outline Stroke keeps: that path is the
   *  source's own, its anchors unchanged, so they still apply. Absent on every other path. */
  vertexColors?: readonly number[];
}

/** What {@link CreateOutlinesReads.getPaint} answers: a path node's paint, and its per-anchor fill colors where it has
 *  them. */
export interface OutlinePaint extends PathPaint {
  /** Four channels per anchor of the node's path, as its `data.vertexColors` holds them. */
  vertexColors?: readonly number[];
}

/** What `applyCreateOutlines` and `applyOutlineStroke` read. */
export interface CreateOutlinesReads {
  getSelection(): readonly NodeId[] | readonly string[];
  /** The outline of the node behind `id` — `sceneNodeOutline`, which asks
   *  the node's painter — or `undefined` for a node with none. */
  getOutline(id: NodeId): NodeOutline | undefined;
  /**
   * Optional: the world-space path of the path node behind `id`, and the
   * paint it wears. Outline Stroke reads both, and passes over a node that
   * lacks either.
   */
  getWorldPath?(id: NodeId): Path | undefined;
  getPaint?(id: NodeId): OutlinePaint | undefined;
  /**
   * Optional: the frame the node behind `id` draws its stroke in, as the
   * matrix taking that frame to world (`poseFrameOf`); null or absent for a
   * node drawn straight. Outline Stroke skews and stretches a world-width
   * stroke with it, and a paint in `'bounds'` units is placed on a box in it.
   * Without it every stroke is outlined in world.
   */
  getStrokeFrame?(id: NodeId): Affine | null | undefined;
  /**
   * Optional: the path of `getWorldPath` before `getStrokeFrame`'s frame turns
   * it, as the node's painter strokes it. Outline Stroke outlines along it, so
   * an aligned stroke on a turned rect is built as the rect's is drawn.
   */
  getLocalPath?(id: NodeId): Path | undefined;
  /**
   * Mint one path node of node `sourceId`'s outlines. `path` is in world
   * space. The node must wear `spec`'s fill and stroke — a text whose runs
   * differ in paint gets one path per paint, and a filled node whose stroke
   * is outlined gets one for the fill and one for the stroke — and sit under
   * `spec.parent`. The kit places it; only the consumer knows its data shape,
   * so anything else of the source's `data` worth keeping is the adapter's to
   * copy: onto this path when it stands alone in the source's slot, onto the
   * container when `createContainerNode` minted one.
   */
  createPathNode(path: Path, sourceId: NodeId, spec: OutlinePathSpec): { id: string };
  /**
   * Mint the container that holds one source's several paths, under `parent`.
   * `bounds` is the world envelope of the paths. The kit puts the container in
   * the source's slot and the paths inside it, back to front. Without this,
   * the paths are laid flat in that slot instead.
   */
  createContainerNode?(sourceId: NodeId, spec: { parent: string | null; bounds: Rect }): { id: string };
  /** Full node for `id`, so undo restores the source node whole. */
  getNode(id: string): { id: string } | undefined | null;
  /** The tree: each path is inserted at its source node's index among its
   *  parent's children. */
  getParent(id: string): string | null;
  getChildren(parentId: string | null): string[];
  /**
   * Optional: the scene the nodes are in. With it a replaced node's children
   * stay, lifted out beside its paths, and what derives from it derives from
   * the one path or container standing in its place; a node where that cannot
   * be done, or that would take a locked node with it, is left whole. Without
   * it the replaced node is deleted along with both.
   */
  getScene?(): AnyScene;
}

/** What `applyCreateOutlines` and `applyOutlineStroke` read and write through. */
export type CreateOutlinesAdapter = CreateOutlinesReads & NodeReplaceCommit;

declare module '@weasel-js/routing' {
  interface DepSchema {
    /**
     * Create Outlines adapter — read selection ids, resolve text nodes, and
     * mint the path nodes that replace them. Consumers wire it with
     * `useCreateOutlinesAdapter(adapter)`; the `createOutlines` action reads it
     * in both its `enabled` predicate and its invoker.
     */
    createOutlinesAdapter?: CreateOutlinesAdapter;
  }
}

/** Outcome of {@link applyCreateOutlines}. */
export type CreateOutlinesResult =
  /** `resultIds` are what replaced the converted nodes at their level — a
   *  path, a container, or a run of flat paths each — which is also what is
   *  now selected in their place. */
  | { kind: 'applied'; resultIds: string[] }
  /** Nothing selected has an outline that inks, or every node that has one
   *  is `held`: see {@link CreateOutlinesReads.getScene}. */
  | { kind: 'noop'; reason: 'no-outlines' | 'held' | 'refused' }
  /** Some selected node's outline could not be built; nothing was changed. */
  | { kind: 'failed'; reason: 'outlines'; error: NodeOutlineError };

/**
 * Convert every node among `ids` — the selection, when not given — that has
 * an outline to paths, as one batch labeled "Create Outlines". Other nodes are
 * left alone, and the selection keeps them; a selected node's replacement
 * takes its place there. All or nothing: if any outline cannot be built (a
 * text face with no outlines) the scene is untouched and the error comes back
 * in the result.
 */
export function applyCreateOutlines(adapter: CreateOutlinesAdapter, ids?: readonly NodeId[]): CreateOutlinesResult {
  return convertToPaths(adapter, ids, 'Create Outlines', 'no-outlines', (id) => {
    const parts = inkedPartsOf(adapter, id);
    const from = parts && adapter.getOutline(id)?.paintBox;
    if (!from) return parts;
    const into = intoFrameOf(adapter, id);
    return parts.map((part) => partOnItsBox(part, from, into));
  });
}

/** The parts of node `id`'s outline that ink, or `undefined` when it has none: no outline, or one that inks nothing,
 *  such as an empty text's. Throws as `NodeOutline.parts` does. */
function inkedPartsOf(adapter: Pick<CreateOutlinesAdapter, 'getOutline'>, id: NodeId): readonly PaintedPath[] | undefined {
  const parts = adapter.getOutline(id)?.parts();
  return parts && parts.length > 0 ? parts : undefined;
}

/** Why {@link applyCreateOutlines} would convert none of `ids`, or null where it would convert one. */
export function outlinesDisabledReason(adapter: CreateOutlinesAdapter, ids: readonly NodeId[]): ActionDisabledReason | null {
  const found = ids.filter((id) => hasOutlineToConvert(adapter, id));
  return planOutlines(adapter, found.map((id) => ({ id, count: () => inkedPartsOf(adapter, id)!.length }))).reason;
}

/** Whether {@link applyCreateOutlines} has anything to convert at `id`: an outline that inks, or one that cannot be
 *  built yet, which a run waits for or reports. */
export function hasOutlineToConvert(adapter: Pick<CreateOutlinesAdapter, 'getOutline'>, id: NodeId): boolean {
  try {
    return inkedPartsOf(adapter, id) !== undefined;
  } catch (err) {
    if (err instanceof NodeOutlineError) return true;
    throw err;
  }
}
