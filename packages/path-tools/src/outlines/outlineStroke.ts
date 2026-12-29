/**
 * Outline Stroke: replace each selected stroked path, or stroked outline (a
 * text node's glyphs), with
 * the region its stroke covers, as a path filled in the stroke's paint. A node
 * that is also filled keeps its fill as a path of its own underneath, and a
 * marker head with a paint of its own becomes paths in it on top. One
 * undoable batch; the replacement takes the node's slot.
 */
import { boundsOfPath, countPathAnchors, type Path, type Rect } from '@weasel-js/geom';
import { resolveFill, resolveStroke } from '@weasel-js/paint';
import type { NodeId } from '@weasel-js/core';
import type { CreateOutlinesAdapter, OutlinePaint } from './createOutlines';
import type { ActionDisabledReason } from '@weasel-js/routing';
import { intoFrameOf, partOnItsBox, turnedPaintOnBox } from './partPaint';
import { convertToPaths, planOutlines } from './replaceWithPaths';
import { hasStroke, NodeOutlineError, strokePartsOfLocal, type PaintedPath, type StrokeRegionOptions } from '@weasel-js/core';

/** Outcome of {@link applyOutlineStroke}. */
export type OutlineStrokeResult =
  /** `resultIds` are what replaced the stroked nodes at their level — a
   *  path, a container, or a run of flat paths each — and are now selected in
   *  their place. */
  | { kind: 'applied'; resultIds: string[] }
  /** Nothing selected is a path or outline with a stroke that has width, or
   *  every node that is one is `held`: see `CreateOutlinesReads.getScene`. */
  | { kind: 'noop'; reason: 'no-stroke' | 'held' | 'refused' }
  /** Some selected stroked outline could not be built; nothing was changed. */
  | { kind: 'failed'; reason: 'outlines'; error: NodeOutlineError };

/** What the adapter knows of `id` as painted world paths: a path node's one,
 *  or a stroked outline's parts. `box` is what their paints are placed on,
 *  absent for each path's own. Throws as `NodeOutline.parts` does. */
function paintedPaths(adapter: CreateOutlinesAdapter, id: NodeId): { parts: readonly (OutlinePaint & { path: Path })[]; box?: Rect } {
  const path = adapter.getWorldPath?.(id);
  if (path) {
    const paint = adapter.getPaint?.(id);
    return { parts: paint ? [{ path, ...paint }] : [] };
  }
  const outline = adapter.getOutline(id);
  // An unstroked node stays as it is: its outline is not built, so a text
  // face without outlines fails only the text this would convert.
  if (!outline?.stroked) return { parts: [] };
  return { parts: outline.parts(), box: outline.paintBox };
}

/** Whether Outline Stroke has a stroke of `id`'s to outline, read as {@link applyOutlineStroke} reads it but without
 *  building an outline: a path node's world path and inked stroke, or else an outline that is stroked. */
export function hasOutlinableStroke(adapter: CreateOutlinesAdapter, id: NodeId): boolean {
  if (adapter.getWorldPath?.(id)) return hasStroke(adapter.getPaint?.(id)?.stroke);
  return adapter.getOutline(id)?.stroked === true;
}

/** A path an outline makes, with the per-anchor fill colors of a fill kept as the source's own path. */
type OutlinedPath = PaintedPath & Pick<OutlinePaint, 'vertexColors'>;

/** The paths outlining `id`'s stroke makes, or null where it has none to outline. Throws as `NodeOutline.parts` does. */
function outlinedPaths(adapter: CreateOutlinesAdapter, id: NodeId, opts: StrokeRegionOptions): OutlinedPath[] | null {
  const frame = adapter.getStrokeFrame?.(id);
  const local = adapter.getWorldPath?.(id) && adapter.getLocalPath?.(id);
  const { parts, box } = paintedPaths(adapter, id);
  const into = intoFrameOf(adapter, id);
  const paths: OutlinedPath[] = [];
  let outlined = false;
  for (const { path, fill, stroke, vertexColors } of parts) {
    const painted = resolveStroke(stroke);
    const own = local ?? into(path);
    const inked = painted?.paint == null ? [] : strokePartsOfLocal(own, painted, frame, opts);
    outlined ||= inked.length > 0;
    // The fill kept is the source's own path, so its per-anchor colors still apply, where the world path has as many
    // anchors as they name: drawing a pose's corners can add some.
    const colors = inked.length > 0 && vertexColors?.length === countPathAnchors(path) * 4 ? { vertexColors } : {};
    const rest: OutlinedPath = stroke && inked.length === 0 ? { path, fill, stroke } : { path, fill, ...colors };
    if (inked.length === 0 || resolveFill(fill) !== null) paths.push(box ? partOnItsBox(rest, box, into) : rest);
    for (const part of inked) {
      paths.push(part.paint === 'line'
        ? partOnItsBox({ path: part.path, fill: { paint: painted!.paint } }, box ?? boundsOfPath(own), into)
        : { path: part.path, fill: { paint: turnedPaintOnBox(part.paint, part.box, part.map, boundsOfPath(into(part.path))) } });
    }
  }
  return outlined ? paths : null;
}

/** Why {@link applyOutlineStroke} would outline none of `ids`, or null where it would outline one. A node counts where
 *  its stroke outlines to paths, as a run reads it, or where its outline is not built yet, which a run waits for or
 *  reports. */
export function outlineStrokeDisabledReason(adapter: CreateOutlinesAdapter, ids: readonly NodeId[]): ActionDisabledReason | null {
  const sources = ids.flatMap((id) => {
    if (!hasOutlinableStroke(adapter, id)) return [];
    try {
      const paths = outlinedPaths(adapter, id, {});
      return paths ? [{ id, count: () => paths.length }] : [];
    } catch (err) {
      if (!(err instanceof NodeOutlineError)) throw err;
      return [{ id, count: (): number => { throw err; } }];
    }
  });
  return planOutlines(adapter, sources).reason;
}

/**
 * Outline the stroke of every stroked path and stroked outline among `ids` (the selection, when not given),
 * as one batch labeled "Outline Stroke". Other selected nodes are left alone
 * and stay selected. Each stroke is outlined in the frame it is drawn in, one
 * path per paint: see {@link strokePartsOfLocal}. All or nothing: if a stroked outline cannot be
 * built the scene is untouched and the error comes back.
 */
export function applyOutlineStroke(
  adapter: CreateOutlinesAdapter,
  opts: StrokeRegionOptions = {},
  ids?: readonly NodeId[],
): OutlineStrokeResult {
  return convertToPaths(adapter, ids, 'Outline Stroke', 'no-stroke', (id) => outlinedPaths(adapter, id, opts));
}
