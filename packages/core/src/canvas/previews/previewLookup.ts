/**
 * Reading an in-flight gesture's proposed pose and data for a node. A source answers `previewPose` and
 * `previewData` only for the ids in its own `previewIds`: a handle previewing one node may answer the same pose
 * whatever id it is asked about, and must not move a node another handle previews.
 */
import type { GesturePreviewSource } from '../frame/gestureBounds';

/** The ids `source` previews on this lookup. */
export function previewedBy(source: GesturePreviewSource): ReadonlySet<string> | null {
  const ids = source.previewIds?.();
  if (!ids) return null;
  return new Set(ids);
}

/** The first answer `read` gives for `id` from a source in `owners` that previews it, read in order, past each
 *  that `answers` says is none; `none` where no source answers. */
function firstOwned(
  owners: readonly (readonly [GesturePreviewSource, ReadonlySet<string> | null])[],
  id: string,
  read: (source: GesturePreviewSource, id: string) => unknown,
  answers: (value: unknown) => boolean,
  none: null | undefined,
): unknown {
  for (const [source, ids] of owners) {
    if (!ids?.has(id)) continue;
    const value = read(source, id);
    if (answers(value)) return value;
  }
  return none;
}

// A pose is absent as null or undefined; data only as undefined, since null is data a gesture can leave.
const posed = (value: unknown): boolean => value != null;
const given = (value: unknown): boolean => value !== undefined;

const poseOf = (s: GesturePreviewSource, id: string): unknown => s.previewPose?.(id);
const dataOf = (s: GesturePreviewSource, id: string): unknown => s.previewData?.(id);

/** The previews `sources` give, their ids read once: what each id's previewing source proposes for it. */
export interface PreviewLookup {
  /** The first pose a source previewing `id` gives, or null. */
  pose(id: string): unknown;
  /** The first data a source previewing `id` gives, `null` included, or `undefined`. */
  data(id: string): unknown;
}

/** A {@link PreviewLookup} over `sources`, each source's ids read now. */
export function previewLookup(
  sources: readonly GesturePreviewSource[],
  readData: (source: GesturePreviewSource, id: string) => unknown = dataOf,
): PreviewLookup {
  return previewLookupFor(sources.map((s) => [s, previewedBy(s)] as const), readData);
}

export function previewLookupFor(
  owners: readonly (readonly [GesturePreviewSource, ReadonlySet<string> | null])[],
  readData: (source: GesturePreviewSource, id: string) => unknown = dataOf,
): PreviewLookup {
  return {
    pose: (id) => firstOwned(owners, id, poseOf, posed, null),
    data: (id) => firstOwned(owners, id, readData, given, undefined),
  };
}

function readIn(
  sources: readonly GesturePreviewSource[], id: string,
  read: (source: GesturePreviewSource, id: string) => unknown,
  answers: (value: unknown) => boolean, none: null | undefined,
): unknown {
  for (const source of sources) {
    const ids = source.previewIds?.();
    if (!ids || !(ids instanceof Set ? ids.has(id) : Array.isArray(ids) ? ids.includes(id) : new Set(ids).has(id))) continue;
    const value = read(source, id);
    if (answers(value)) return value;
  }
  return none;
}

/** The first `previewPose(id)` from a source among `sources` previewing `id`, or `null`. */
export function previewPoseIn(sources: readonly GesturePreviewSource[], id: string): unknown {
  return readIn(sources, id, poseOf, posed, null);
}

/** The first `previewData(id)` from a source among `sources` previewing `id`, `null` included, or `undefined`. */
export function previewDataIn(sources: readonly GesturePreviewSource[], id: string): unknown {
  return readIn(sources, id, dataOf, given, undefined);
}
