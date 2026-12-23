import { createEmitter, type Emitter } from '@weasel-js/registry';
import { composedParentOf } from './domNode';

/**
 * Elements an overlay may portal into: anything a theme has been stamped on
 * (`applyTheme` / `<ThemeProvider>` write both attributes), plus anything
 * opting in with `data-wzl-portal-host`. The opt-in exists for a styling root
 * that sits *below* the themed element — labkit's `.lk-root` carries element
 * defaults the themed wrapper does not.
 */
const HOST_ATTRIBUTES = ['data-wzl-portal-host', 'data-wzl-theme', 'data-wzl-mode'];
const HOST_SELECTOR = HOST_ATTRIBUTES.map((name) => `[${name}]`).join(',');

/**
 * The nearest element `from` sits inside that can host a portalled overlay,
 * or `null` when there is none and the body is the only answer. The walk goes
 * as the page is drawn: out of a shadow root to its host, and from slotted
 * content into its slot.
 */
export function nearestPortalHost(from: Element | null | undefined): HTMLElement | null {
  for (let el = from ?? null; el; el = composedParentOf(el)) if (el.matches(HOST_SELECTOR)) return el as HTMLElement;
  return null;
}

const HOST_WATCHERS = new WeakMap<Node, { observer: MutationObserver; changed: Emitter }>();

/** Each tree `from`'s {@link nearestPortalHost} walk passes through: its own root, each shadow root it steps out of,
 *  and the document, or the top of a detached tree. */
function rootsOnWalk(from: Element): Set<Node> {
  const roots = new Set<Node>();
  for (let el: Element | null = from; el; el = composedParentOf(el)) roots.add(el.getRootNode());
  return roots;
}

/** Hold the shared watcher of `root`, calling `onChange` on each change it sees. Returns the release. */
function watchRoot(root: Node, onChange: () => void): () => void {
  let watcher = HOST_WATCHERS.get(root);
  if (!watcher) {
    const changed = createEmitter();
    const observer = new MutationObserver(() => changed.emit());
    observer.observe(root, { subtree: true, attributes: true, attributeFilter: HOST_ATTRIBUTES });
    watcher = { observer, changed };
    HOST_WATCHERS.set(root, watcher);
  }
  const { observer, changed } = watcher;
  const unsubscribe = changed.subscribe(onChange);
  return () => {
    unsubscribe();
    if (changed.size > 0) return;
    observer.disconnect();
    // eslint-disable-next-line weasel/release-own-hold -- the emitter counts the owners; the last to leave takes the observer with it
    HOST_WATCHERS.delete(root);
  };
}

/**
 * Calls `onChange` whenever an element gains, loses, or changes an attribute that makes it a portal host, anywhere in
 * the trees `from`'s {@link nearestPortalHost} walk passes through, so an answer kept from before can be asked again.
 * A walk out of shadow roots crosses trees a document's observer does not see into, so each is watched. Returns the
 * unsubscribe. One observer serves every subscriber of a tree.
 */
export function subscribePortalHosts(from: Element, onChange: () => void): () => void {
  const releases = [...rootsOnWalk(from)].map((root) => watchRoot(root, onChange));
  let held = true;
  return () => {
    if (!held) return;
    held = false;
    for (const release of releases) release();
  };
}

/**
 * Where a `position: fixed` element following the pointer mounts: `host`, the
 * client-space point its `left: 0; top: 0` lands on, and the client px per CSS
 * px an ancestor transform or zoom draws it at, negative on an axis a
 * reflection (`scaleX(-1)`) runs backward.
 */
export interface FixedSeat {
  host: HTMLElement;
  left: number;
  top: number;
  scale: { x: number; y: number };
}

/** How far apart, in layout px on each axis, `fixedSeat` places its two probes. */
const PROBE_SPAN = 100;

// An axis the probes cannot measure, as with no layout or a flattened transform, reads as unscaled.
const spanScale = (client: number): number => (client === 0 || !Number.isFinite(client) ? 1 : client / PROBE_SPAN);

/**
 * Where a `position: fixed` box placed at each of `at`'s offsets (as both `left` and `top`) inside `host` is drawn, in
 * client px. The browser resolves the containing block, its transforms, zoom, border, scroll, and any reflection.
 */
function probeFixed(host: HTMLElement, at: readonly number[]): { left: number; top: number }[] {
  const probes = at.map((offset) => {
    const probe = host.ownerDocument.createElement('wzl-seat-probe');
    // Measuring needs these exact values on the probe, whatever the page's stylesheets say about its parent's
    // children, even with `!important`: an inline important declaration outranks a stylesheet's.
    probe.style.cssText = ['all: initial', 'position: fixed', `left: ${offset}px`, `top: ${offset}px`, 'width: 0',
      'height: 0', 'margin: 0', 'visibility: hidden', 'pointer-events: none'].map((d) => `${d} !important`).join('; ');
    host.appendChild(probe);
    return probe;
  });
  try {
    return probes.map((probe) => {
      const { left, top } = probe.getBoundingClientRect();
      return { left, top };
    });
  } finally {
    for (const probe of probes) probe.remove();
  }
}

/**
 * The seat for something drawn at a client-space point on behalf of `from`, a
 * drag ghost above all: the nearest portal host, so it resolves the theme
 * `from` is drawn in, or the body. Subtract `left` and `top` from the client
 * point, and divide by `scale`, to place it. Measured by placing two hidden
 * fixed boxes in the host for the length of the call.
 */
export function fixedSeat(from: Element | null | undefined): FixedSeat {
  const doc = from?.ownerDocument ?? document;
  const host = nearestPortalHost(from) ?? doc.body;
  const [origin, far] = probeFixed(host, [0, PROBE_SPAN]);
  const scale = { x: spanScale(far.left - origin.left), y: spanScale(far.top - origin.top) };
  return { host, left: origin.left, top: origin.top, scale };
}
