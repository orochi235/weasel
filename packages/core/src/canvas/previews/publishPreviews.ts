/**
 * `publishPreviews` — what in-flight handles propose, published to the scene.
 *
 * A handle answering `previewPose` / `previewData` shows its proposal in the
 * preview ghost, which nothing else reads. Publishing it as the scene's pose
 * and data overrides is what lets the scene's other readers see it: a path
 * effect over a path whose anchors are being dragged, text laid along it, a
 * second view of the same scene.
 */
import type { Dispatcher, OngoingHandle, PreviewData, ProposedNode } from '@weasel-js/routing';
import type { NodeId, Scene, ShownOverride } from 'core/scene/types';
import { previewRemovedWithParent } from './previewRemovals';
import { samplePreviewData, type DataPreview } from './previewData';

/**
 * Publish every in-flight handle's `previewPose`, `previewData` and
 * `previewAdds` to `scene`'s overrides each time `dispatcher` notifies, through one hold, and
 * release them when the handles end. Returns the unsubscribe, which also
 * releases what is still published.
 *
 * Previewed data is the change from the base supplied by the handle, applied over the data now shown.
 * Data that is not a plain object is shown as it is.
 *
 * A node a handle's `previewRemoves` names is shown hidden, as its commit will leave it gone.
 *
 * A handle with `previewHidesSource: false` previews a copy rather than its
 * source, so its source poses and data are left out. On an id another writer's override already holds —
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
  let previous = new Map<NodeId, DataPreview>();

  const publish = (): void => {
    const frame = new Map<NodeId, ShownOverride<TPose, TData>>();
    let proposed: ProposedNode[] = [];
    let removed: Set<string> | undefined;
    const sampled = new Map<NodeId, DataPreview>();
    const handles = dispatcher.inFlight();
    for (const handle of handles.values()) {
      const adds = handle.previewAdds?.();
      if (adds) for (const add of adds) proposed.push(add);
      for (const id of handle.previewRemoves?.() ?? []) (removed ??= new Set()).add(id);
      if (handle.previewHidesSource === false) continue;
      collect(handle, frame, (id) => scene.get(id) !== undefined, (id, value) => {
        const patch = samplePreviewData(value, previous.get(id));
        sampled.set(id, patch);
        return patch.apply as (stored: TData) => TData;
      });
    }
    if (removed !== undefined) {
      for (const raw of removed) {
        const id = raw as NodeId;
        if (scene.get(id) !== undefined) frame.set(id, { ...frame.get(id), hidden: true });
      }
      if (proposed.length > 0) {
        const parents = new Map<string, string | null>();
        for (const { id, parent } of proposed) if (!parents.has(id)) parents.set(id, parent ?? null);
        const isRemoved = previewRemovedWithParent(removed, (id) => {
          const node = scene.get(id as NodeId);
          return node ? node.parent : parents.get(id);
        });
        proposed = proposed.filter(({ id }) => !isRemoved(id));
      }
    }
    previous = sampled;
    if (frame.size === 0 && proposed.length === 0) hold.drop();
    else hold.show(frame, proposed);
  };

  const unsubscribe = dispatcher.subscribe(publish);
  publish();
  return () => {
    unsubscribe();
    hold.drop();
    previous.clear();
  };
}

/** `handle`'s proposals into `frame`, each field of an id from the first handle that gives it, as the preview ghost
 *  takes them (`resolvePreviews`): one handle's pose and another's data show together. */
function collect<TPose, TData>(
  handle: OngoingHandle,
  frame: Map<NodeId, ShownOverride<TPose, TData>>,
  exists: (id: NodeId) => boolean,
  dataFor: (id: NodeId, value: PreviewData) => (stored: TData) => TData,
): void {
  const ids = handle.previewIds?.();
  if (!ids) return;
  for (const raw of ids) {
    const id = raw as NodeId;
    if (!exists(id)) continue;
    const held = frame.get(id);
    if (held?.pose !== undefined && held.data !== undefined) continue;
    const value = held?.data === undefined ? handle.previewData?.(raw) : undefined;
    const data = value === undefined ? undefined : dataFor(id, value);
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
