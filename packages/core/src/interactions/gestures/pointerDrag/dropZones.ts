import { containsComposed, deepElementAt } from '@weasel-js/routing';
import { createHolds, type Holds } from '@weasel-js/registry';
import type { DragPayload } from './pointerDrag';

/** An element registered to take drops, and what it is told. */
export interface DropZone {
  el: HTMLElement;
  accepts: (kind: string) => boolean;
  onDrop: (payload: DragPayload, clientX: number, clientY: number) => void;
  onOver?: (active: boolean) => void;
  onMove?: (payload: DragPayload, clientX: number, clientY: number) => void;
}

const closedByHost = new WeakMap<Element, ShadowRoot>();
const heldRoots = createHolds<ShadowRoot>((root) => {
  closedByHost.set(root.host, root);
  return () => { closedByHost.delete(root.host); };
});
const closedRootOf = (host: Element) => closedByHost.get(host);

/** Retain closed roots accessible through the zone's mounted element. */
export function holdDropZoneRoots(element: Element): () => void {
  const releases: (() => void)[] = [];
  for (let el: Element | undefined = element; el;) {
    const root = el.getRootNode() as Partial<ShadowRoot>;
    if (root.mode === 'closed') releases.push(heldRoots.hold(root as ShadowRoot));
    el = root.host;
  }
  return () => { for (const release of releases) release(); };
}

/** Call one of a drop zone's callbacks. A callback that throws is reported and costs only itself, never the
 *  teardown of the drag, which gates every later one. */
export function zoneCall(name: string, fn: () => void): void {
  try {
    fn();
  } catch (err) {
    console.error(`weasel pointerDrag: drop zone ${name} threw`, err);
  }
}

function zoneAccepts(zone: DropZone, kind: string): boolean {
  let ok = false;
  zoneCall('accepts', () => { ok = zone.accepts(kind); });
  return ok;
}

/** The innermost of `zones` under the client point in `doc` that accepts `kind`. */
export function findZone(
  zones: Holds<DropZone>, doc: Document, x: number, y: number, kind: string,
): DropZone | null {
  const at = deepElementAt(doc, x, y, closedRootOf);
  if (!at) return null;
  // The zones holding one element nest, so they sort innermost first; of those on one element, the last registered.
  const holding = [...zones.keys()].filter((z) => containsComposed(z.el, at)).reverse()
    .sort((a, b) => (a.el === b.el ? 0 : containsComposed(a.el, b.el) ? 1 : -1));
  // An `accepts` may unregister any zone, its own included.
  return holding.find((z) => zones.has(z) && zoneAccepts(z, kind) && zones.has(z)) ?? null;
}
