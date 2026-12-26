/**
 * `publishPreviews` — what in-flight handles propose, published to the scene.
 *
 * A handle answering `previewPose` / `previewData` shows its proposal in the
 * preview ghost, which nothing else reads. Publishing it as the scene's pose
 * and data overrides is what lets the scene's other readers see it: a path
 * effect over a path whose anchors are being dragged, text laid along it, a
 * second view of the same scene.
 */
import { isPlainObject, getOwn, setOwn } from '@weasel-js/registry';
import type { Dispatcher, OngoingHandle, ProposedNode } from '@weasel-js/routing';
import type { NodeId, Scene, ShownOverride } from 'core/scene/types';

type Fields = Record<string, unknown>;

/** One id's previewed data and the function showing it, kept while the handle answers the same data. */
interface ShownData<TData> {
  /** What the handle's data was worked out from: what the node stored when its preview began, with each field the
   *  handle has read back since. */
  origin: unknown;
  value: unknown;
  data: (stored: TData) => TData;
}

/**
 * Publish every in-flight handle's `previewPose`, `previewData` and
 * `previewAdds` to `scene`'s overrides each time `dispatcher` notifies, through one hold, and
 * release them when the handles end. Returns the unsubscribe, which also
 * releases what is still published.
 *
 * Previewed data is shown as the fields it changes from what the node stored
 * when its preview began, laid over what the node stores now: a write made
 * mid-gesture, or its undo, shows through, as it will be kept when the edit
 * commits against the node as it then stands, and so does one the handle's data carries. Data that is not a plain
 * object is shown as it is.
 *
 * A node a handle's `previewRemoves` names is shown hidden, as its commit will leave it gone.
 *
 * A handle with `previewHidesSource: false` previews a copy rather than its
 * source, so its poses, data and removals are left out. On an id another writer's override already holds —
 * a transform's own frame, a live route — the preview is a ply over it, so a
 * field the handle does not propose shows what that writer says. The dispatcher
 * notifies after a handle's `onEnd`, so a commit has landed before its preview
 * goes.
 */
export function publishPreviews<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  dispatcher: Pick<Dispatcher, 'inFlight' | 'subscribe'>,
): () => void {
  const hold = scene.overrides.hold();
  // By handle, so a preview another one hides keeps the baseline it began from.
  let shownData = new Map<OngoingHandle, Map<NodeId, ShownData<TData>>>();
  const nextData = (held: ShownData<TData> | undefined, id: NodeId, value: unknown): ShownData<TData> => {
    if (held !== undefined && held.value === value) return held;
    const now = scene.get(id)?.data;
    const origin = held === undefined ? now : withReadBack(held.origin, held.value, value, now);
    return { origin, value, data: changesOver(origin, value) as (stored: TData) => TData };
  };

  const publish = (): void => {
    const frame = new Map<NodeId, ShownOverride<TPose, TData>>();
    const proposed: ProposedNode[] = [];
    const shown: typeof shownData = new Map();
    for (const handle of dispatcher.inFlight().values()) {
      const adds = handle.previewAdds?.();
      if (adds) proposed.push(...adds);
      if (handle.previewHidesSource === false) continue;
      const before = shownData.get(handle);
      const own = new Map<NodeId, ShownData<TData>>();
      collect(handle, frame, (id) => scene.get(id) !== undefined, (id, value) => {
        const next = nextData(before?.get(id), id, value);
        own.set(id, next);
        return next.data;
      });
      if (own.size > 0) shown.set(handle, own);
      for (const raw of handle.previewRemoves?.() ?? []) {
        const id = raw as NodeId;
        if (scene.get(id) !== undefined) frame.set(id, { ...frame.get(id), hidden: true });
      }
    }
    shownData = shown;
    if (frame.size === 0 && proposed.length === 0) hold.drop();
    else hold.show(frame, proposed);
  };

  const unsubscribe = dispatcher.subscribe(publish);
  publish();
  return () => {
    unsubscribe();
    hold.drop();
    shownData = new Map();
  };
}

const sameField = (a: Fields, b: Fields, key: string): boolean =>
  Object.hasOwn(a, key) === Object.hasOwn(b, key) && getOwn(a, key) === getOwn(b, key);

/** `key` of `out` as `from` holds it, or gone where `from` has none. */
function takeField(out: Fields, from: Fields, key: string): void {
  if (Object.hasOwn(from, key)) setOwn(out, key, getOwn(from, key));
  else delete out[key];
}

const changedFields = (a: Fields, b: Fields): string[] =>
  [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((key) => !sameField(a, b, key));

/** `origin` with each field `value` changes to what the node stores `now`, where the handle's value for it moved there
 *  since `previous`: a write made mid-gesture that the handle read back. A field `previous` already held at that value
 *  is one the handle was proposing, and a write that happens to match it does not make it a read-back. */
function withReadBack(origin: unknown, previous: unknown, value: unknown, now: unknown): unknown {
  if (now === origin || !isPlainObject(origin) || !isPlainObject(value) || !isPlainObject(now)) return origin;
  const was = isPlainObject(previous) ? previous : undefined;
  const read = changedFields(origin, value)
    .filter((key) => sameField(now, value, key) && (was === undefined || !sameField(was, value, key)));
  if (read.length === 0) return origin;
  const out: Fields = { ...origin };
  for (const key of read) takeField(out, now, key);
  return out;
}

/** `value`'s changes from `origin`, laid over what the node stores. */
function changesOver(origin: unknown, value: unknown): (stored: unknown) => unknown {
  if (!isPlainObject(origin) || !isPlainObject(value)) return () => value;
  const changed = changedFields(origin, value);
  return (stored) => {
    if (stored === origin || !isPlainObject(stored)) return value;
    const out: Fields = { ...stored };
    for (const key of changed) takeField(out, value, key);
    return out;
  };
}

/** `handle`'s proposals into `frame`, each field of an id from the first handle that gives it, as the preview ghost
 *  takes them (`resolvePreviews`): one handle's pose and another's data show together. */
function collect<TPose, TData>(
  handle: OngoingHandle,
  frame: Map<NodeId, ShownOverride<TPose, TData>>,
  exists: (id: NodeId) => boolean,
  dataFor: (id: NodeId, value: unknown) => (stored: TData) => TData,
): void {
  const ids = handle.previewIds?.();
  if (!ids) return;
  for (const raw of ids) {
    const id = raw as NodeId;
    if (!exists(id)) continue;
    // Asked even where an earlier handle gave the data, so this handle keeps the baseline it began from.
    const value = handle.previewData?.(raw);
    const data = value === undefined ? undefined : dataFor(id, value);
    const held = frame.get(id);
    if (held?.pose !== undefined && held.data !== undefined) continue;
    const pose = held?.pose !== undefined ? undefined : handle.previewPose?.(raw);
    const addsPose = pose != null;
    const addsData = data !== undefined && held?.data === undefined;
    if (!addsPose && !addsData) continue;
    frame.set(id, {
      ...held,
      ...(addsPose ? { pose: pose as TPose } : {}),
      ...(addsData ? { data } : {}),
    });
  }
}
