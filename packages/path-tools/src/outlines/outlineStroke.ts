/**
 * Outline Stroke: replace each selected stroked path, or stroked outline (a
 * text node's glyphs), with
 * the region its stroke covers, as a path filled in the stroke's paint. A node
 * that is also filled keeps its fill as a path of its own underneath. One
 * undoable batch; the replacement takes the node's slot.
 */
import { resolveFill, resolveStroke } from '@weasel-js/paint';
import type { NodeId } from '@weasel-js/core';
import type { CreateOutlinesAdapter } from './createOutlines';
import type { ActionDisabledReason } from '@weasel-js/routing';
import { planOutlines, replaceWithPaths } from './replaceWithPaths';
import { hasStroke, NodeOutlineError, strokeRegion, type PaintedPath, type StrokeRegionOptions } from '@weasel-js/core';

/** Outcome of {@link applyOutlineStroke}. */
export type OutlineStrokeResult =
  /** `resultIds` are what replaced the stroked nodes at their level — a
   *  path, a container, or a run of flat paths each — and are now selected in
   *  their place. */
  | { kind: 'applied'; resultIds: string[] }
  /** Nothing selected is a path or outline with a stroke that has width, or
   *  every node that is one is `held`: see `CreateOutlinesReads.getScene`. */
  | { kind: 'noop'; reason: 'no-stroke' | 'held' }
  /** Some selected stroked outline could not be built; nothing was changed. */
  | { kind: 'failed'; reason: 'outlines'; error: NodeOutlineError };

/** What the adapter knows of `id` as painted world paths: a path node's one,
 *  or a stroked outline's parts. Throws as `NodeOutline.parts` does. */
function paintedPaths(adapter: CreateOutlinesAdapter, id: NodeId): PaintedPath[] {
  const path = adapter.getWorldPath?.(id);
  if (path) {
    const paint = adapter.getPaint?.(id);
    return paint ? [{ path, ...paint }] : [];
  }
  const outline = adapter.getOutline(id);
  // An unstroked node stays as it is: its outline is not built, so a text
  // face without outlines fails only the text this would convert.
  if (!outline?.stroked) return [];
  return [...outline.parts()];
}

/** Whether Outline Stroke has a stroke of `id`'s to outline, read as {@link applyOutlineStroke} reads it but without
 *  building an outline: a path node's world path and inked stroke, or else an outline that is stroked. */
export function hasOutlinableStroke(adapter: CreateOutlinesAdapter, id: NodeId): boolean {
  if (adapter.getWorldPath?.(id)) return hasStroke(adapter.getPaint?.(id)?.stroke);
  return adapter.getOutline(id)?.stroked === true;
}

/** The paths outlining `id`'s stroke makes, or null where it has none to outline. Throws as `NodeOutline.parts` does. */
function outlinedPaths(adapter: CreateOutlinesAdapter, id: NodeId, opts: StrokeRegionOptions): PaintedPath[] | null {
  const frame = adapter.getStrokeFrame?.(id);
  const paths: PaintedPath[] = [];
  let outlined = false;
  for (const { path, fill, stroke } of paintedPaths(adapter, id)) {
    const painted = resolveStroke(stroke);
    const outline = painted?.paint == null ? null : strokeRegion(path, painted, frame, opts);
    if (!outline || outline.commands.length === 0) {
      paths.push(stroke ? { path, fill, stroke } : { path, fill });
      continue;
    }
    outlined = true;
    if (resolveFill(fill) !== null) paths.push({ path, fill });
    paths.push({ path: outline, fill: { paint: painted!.paint } });
  }
  return outlined ? paths : null;
}

/** Why {@link applyOutlineStroke} would outline none of `ids`, or null where it would outline one. */
export function outlineStrokeDisabledReason(adapter: CreateOutlinesAdapter, ids: readonly NodeId[]): ActionDisabledReason | null {
  const found = ids.filter((id) => hasOutlinableStroke(adapter, id));
  return planOutlines(adapter, found.map((id) => ({ id, count: () => outlinedPaths(adapter, id, {})?.length ?? 0 }))).reason;
}

/**
 * Outline the stroke of every stroked path and stroked outline among `ids` (the selection, when not given),
 * as one batch labeled "Outline Stroke". Other selected nodes are left alone
 * and stay selected. Each stroke is outlined in the frame it is drawn in: see
 * {@link strokeRegion}. All or nothing: if a stroked outline cannot be
 * built the scene is untouched and the error comes back.
 */
export function applyOutlineStroke(
  adapter: CreateOutlinesAdapter,
  opts: StrokeRegionOptions = {},
  ids?: readonly NodeId[],
): OutlineStrokeResult {
  const sel = [...adapter.getSelection()] as NodeId[];
  const converted: { id: NodeId; paths: PaintedPath[] }[] = [];
  try {
    for (const id of ids ?? sel) {
      const paths = outlinedPaths(adapter, id, opts);
      if (paths) converted.push({ id, paths });
    }
  } catch (err) {
    if (err instanceof NodeOutlineError) return { kind: 'failed', reason: 'outlines', error: err };
    throw err;
  }
  if (converted.length === 0) return { kind: 'noop', reason: 'no-stroke' };
  const plan = planOutlines(adapter, converted.map(({ id, paths }) => ({ id, count: () => paths.length })));
  const free = converted.filter((c) => plan.going.has(c.id));
  if (free.length === 0) return { kind: 'noop', reason: 'held' };
  const replaced = replaceWithPaths(adapter, sel, free, plan, 'Outline Stroke');
  return { kind: 'applied', resultIds: free.flatMap((c) => replaced.get(c.id)!) };
}
