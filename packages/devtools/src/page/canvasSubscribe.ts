/** How a canvas root hears its canvas change, through an inspection that may publish after the canvas attaches. */
import type { AnyScene, CanvasExtensionApi, CanvasInspection, ContributionDepReader } from '@weasel-js/core';
import type { InspectionHandoff } from './inspectionHandoff';
import type { DevtoolsArea } from './protocol';

/** What `get-registry` reports of the dep registry, as one comparable string; null for one that cannot list itself. */
function depListingKey(deps: ReturnType<CanvasInspection['deps']>): string | null {
  return deps.list?.().map((d) => `${d.name}:${d.depth}:${d.stacked}`).join('\u0000') ?? null;
}

/** Hear `inspection`'s changes as devtools areas. Returns the unsubscribe. */
function subscribeInspection(i: CanvasInspection, listener: (area: DevtoolsArea) => void): () => void {
  const actions = i.actions(), registry = i.deps();
  // The dep registry also notifies when a source's value changes, as every selection does; only the listing is
  // ours. A registry that cannot list itself never announces a listing change.
  let listed = depListingKey(registry);
  const onDeps = (): void => {
    const next = depListingKey(registry);
    if (next === listed) return;
    listed = next;
    listener('registry');
  };
  const offs = [
    i.subscribe((change) => { if (change !== 'label') listener(change); }),
    actions?.subscribe(() => listener('registry')),
    registry.subscribe?.(onDeps),
  ];
  return () => { for (const off of offs) off?.(); };
}

/** What another inspection, or none, may answer differently. */
const INSPECTED_AREAS = ['scene', 'selection', 'tool', 'registry'] as const satisfies readonly DevtoolsArea[];

/** Hear a canvas's view, and its inspection's changes while one is published. Returns the unsubscribe. */
export function subscribeCanvas(
  api: CanvasExtensionApi,
  handoff: InspectionHandoff,
  listener: (area: DevtoolsArea) => void,
): () => void {
  const offView = api.subscribeView(() => listener('view'));
  const offInspection = handoff.attach((i) => subscribeInspection(i, listener), () => {
    for (const area of INSPECTED_AREAS) listener(area);
  });
  return () => { offView(); offInspection(); };
}

/** Whether `r` may change the name `el` is listed under: a label attribute on it or an ancestor, or a move that
 *  gives it other ancestors. */
const touchesLabel = (r: MutationRecord, el: Node): boolean => (r.type === 'attributes'
  ? r.target.contains(el)
  : Array.prototype.some.call(r.addedNodes, (n: Node) => n.contains(el)));

/** Call `listener` whenever the name `el` is listed under may have changed: an `aria-label` or `id` on it or an
 *  ancestor, or `el` moved under other ancestors. Returns the stop. */
function watchLabelAttributes(el: HTMLElement | null, listener: () => void): () => void {
  if (!el || typeof MutationObserver === 'undefined') return () => {};
  const observer = new MutationObserver((records) => {
    if (records.some((r) => touchesLabel(r, el))) listener();
  });
  observer.observe(el.ownerDocument.documentElement, {
    subtree: true, childList: true, attributes: true, attributeFilter: ['aria-label', 'id'],
  });
  return () => observer.disconnect();
}

/** What a canvas's dimension is read from. */
export interface DimensionSource {
  scene(): AnyScene | null;
  dimension(): '2d' | '3d';
}

/** Hear the dimension `read` answers change: through a dep (a 3D camera, a scene) or the scene's own content. */
function watchDimension(read: DimensionSource, deps: ContributionDepReader, listener: () => void) {
  let dimension = read.dimension();
  let watched: AnyScene | null = null;
  let offScene: (() => void) | null = null;
  const check = (): void => {
    const next = read.dimension();
    if (next === dimension) return;
    dimension = next;
    listener();
  };
  const changed = (): void => {
    const s = read.scene();
    if (s !== watched) {
      offScene?.();
      watched = s;
      offScene = s ? s.subscribe(check) : null;
    }
    check();
  };
  changed();
  const offDeps = deps.subscribe?.(changed);
  return {
    changed,
    stop: () => { offDeps?.(); offScene?.(); },
  };
}

/** Hear that a canvas's label or dimension may have changed. Returns the unsubscribe. */
export function subscribeCanvasInfo(
  api: CanvasExtensionApi,
  handoff: InspectionHandoff,
  deps: ContributionDepReader,
  read: DimensionSource,
  listener: () => void,
): () => void {
  const dimension = watchDimension(read, deps, listener);
  const offs = [
    handoff.attach((i) => i.subscribe((change) => {
      if (change === 'label') listener();
      else if (change === 'scene') dimension.changed();
    }), () => {
      dimension.changed();
      listener();
    }),
    watchLabelAttributes(api.element, listener),
  ];
  return () => {
    for (const off of offs) off?.();
    dimension.stop();
  };
}
