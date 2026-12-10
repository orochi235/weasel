/** How a canvas root hears its canvas change, through an inspection that may publish after the canvas attaches. */
import type { CanvasExtensionApi, CanvasInspection, ContributionDepReader } from '@weasel-js/core';
import type { DevtoolsArea } from './protocol';

/**
 * Run `bind` on the canvas's inspection while it is published, again on each that replaces it, until the
 * returned stop. `bind` returns its own teardown. `onReplace` runs when a later inspection takes the place
 * of none or of another.
 */
export function bindInspection(
  deps: ContributionDepReader,
  bind: (inspection: CanvasInspection) => () => void,
  onReplace?: () => void,
): () => void {
  let bound: CanvasInspection | undefined;
  let off: (() => void) | null = null;
  const sync = (): void => {
    const next = deps.get('inspection');
    if (next === bound) return;
    off?.();
    bound = next;
    off = next ? bind(next) : null;
    onReplace?.();
  };
  const next = deps.get('inspection');
  bound = next;
  off = next ? bind(next) : null;
  const offDeps = deps.subscribe?.(sync);
  return () => {
    offDeps?.();
    off?.();
    off = null;
  };
}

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

/** Hear a canvas's view, and its inspection's changes while one is published. Returns the unsubscribe. */
export function subscribeCanvas(
  api: CanvasExtensionApi,
  deps: ContributionDepReader,
  listener: (area: DevtoolsArea) => void,
): () => void {
  const offView = api.subscribeView(() => listener('view'));
  // Another inspection answers the tools and the registry differently.
  const offInspection = bindInspection(deps, (i) => subscribeInspection(i, listener), () => {
    listener('tool');
    listener('registry');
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

/** Hear that a canvas's label or dimension may have changed. Returns the unsubscribe. */
export function subscribeCanvasInfo(
  api: CanvasExtensionApi,
  deps: ContributionDepReader,
  listener: () => void,
): () => void {
  const offs = [
    bindInspection(deps, (i) => i.subscribe((change) => { if (change === 'label') listener(); }), listener),
    // A 3D camera's dep coming or going changes the dimension.
    deps.subscribe?.(listener),
    watchLabelAttributes(api.element, listener),
  ];
  return () => { for (const off of offs) off?.(); };
}
