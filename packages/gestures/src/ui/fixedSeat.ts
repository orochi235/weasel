import { createEmitter, type Emitter } from '@weasel-js/registry';
import type { Point } from '../recognizer/multiTouch';
import { composedParentOf, drawsHtmlChildren } from './domNode';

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
 * or `null` when there is none and the body is the only answer. An element
 * that draws no HTML children, such as a themed canvas, is passed over. The walk goes
 * as the page is drawn: out of a shadow root to its host, and from slotted
 * content into its slot.
 */
export function nearestPortalHost(from: Element | null | undefined): HTMLElement | null {
  let crossed: ShadowRoot | null = null;
  for (let el = from ?? null; el; ) {
    if (el.matches(HOST_SELECTOR) && drawsHtmlChildren(el, crossed ?? el.shadowRoot))
      return el as HTMLElement;
    const parent = el.parentNode;
    const next = composedParentOf(el);
    crossed = parent?.nodeType === 11 && (parent as ShadowRoot).host === next
      ? parent as ShadowRoot
      : null;
    el = next;
  }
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
 * client-space point its `left: 0; top: 0` lands on, and how an ancestor
 * transform or zoom draws its CSS px there. Place a client point with
 * {@link FixedSeat.toLocal}: under a rotation or skew, a client move along one
 * axis is a local move along both.
 */
export interface FixedSeat {
  host: HTMLElement;
  left: number;
  top: number;
  /** Where one CSS px along `left` and along `top` is drawn, in client px: the linear part of the host's transform. */
  axes: { x: Point; y: Point };
  /** The length of each of `axes`, the client px a CSS px is drawn at along it, negative on an axis a reflection
   *  (`scaleX(-1)`) runs backward. For a width or height, not for placing a point. */
  scale: { x: number; y: number };
  /** The `left` and `top`, in CSS px, at which a fixed box in `host` is drawn at client point (`x`, `y`). */
  toLocal(x: number, y: number): Point;
}

/** How far, in layout px on each axis, `fixedSeat` places its probes from the origin. */
const PROBE_SPAN = 100;

/** An axis the probes cannot measure, as with no layout or a flattened transform, reads as unscaled. */
function axisOf(origin: Point, far: Point, unit: Point): Point {
  const v = { x: (far.x - origin.x) / PROBE_SPAN, y: (far.y - origin.y) / PROBE_SPAN };
  return Number.isFinite(v.x) && Number.isFinite(v.y) && (v.x !== 0 || v.y !== 0) ? v : unit;
}

const UNIT_X: Point = { x: 1, y: 0 };
const UNIT_Y: Point = { x: 0, y: 1 };

/**
 * Where a `position: fixed` box placed at each of `at`'s offsets inside `host` is drawn, in client px. The browser
 * resolves the containing block, its transforms, zoom, border, scroll, and any reflection.
 */
function probeFixed(host: HTMLElement, at: readonly Point[]): Point[] {
  const probes = at.map(({ x, y }) => {
    const probe = host.ownerDocument.createElement('wzl-seat-probe');
    // Measuring needs these exact values on the probe, whatever the page's stylesheets say about its parent's
    // children, even with `!important`: an inline important declaration outranks a stylesheet's.
    probe.style.cssText = ['all: initial', 'position: fixed', `left: ${x}px`, `top: ${y}px`, 'width: 0', 'height: 0',
      'margin: 0', 'visibility: hidden', 'pointer-events: none'].map((d) => `${d} !important`).join('; ');
    host.appendChild(probe);
    return probe;
  });
  try {
    return probes.map((probe) => {
      const { left, top } = probe.getBoundingClientRect();
      return { x: left, y: top };
    });
  } finally {
    for (const probe of probes) probe.remove();
  }
}

/** The seat at client `origin` with linear map `axes`, read as unscaled where the map cannot be inverted. */
function seatOf(host: HTMLElement, origin: Point, measured: { x: Point; y: Point }): FixedSeat {
  const det0 = measured.x.x * measured.y.y - measured.y.x * measured.x.y;
  const invertible = Number.isFinite(det0) && Math.abs(det0) > 1e-9;
  const axes = invertible ? measured : { x: UNIT_X, y: UNIT_Y };
  const det = invertible ? det0 : 1;
  const { x: ax, y: ay } = axes;
  const length = (v: Point, diagonal: number) => Math.hypot(v.x, v.y) * (diagonal < 0 ? -1 : 1);
  return {
    host,
    left: origin.x,
    top: origin.y,
    axes,
    scale: { x: length(ax, ax.x), y: length(ay, ay.y) },
    toLocal(x, y) {
      const dx = x - origin.x;
      const dy = y - origin.y;
      return { x: (ay.y * dx - ay.x * dy) / det, y: (ax.x * dy - ax.y * dx) / det };
    },
  };
}

/**
 * The seat for something drawn at a client-space point on behalf of `from`, a
 * drag ghost above all: the nearest portal host, so it resolves the theme
 * `from` is drawn in, or the body. Measured by placing three hidden fixed boxes
 * in the host for the length of the call. A perspective transform is not
 * linear, and is read as the map at the host's origin.
 */
export function fixedSeat(from: Element | null | undefined): FixedSeat {
  const doc = from?.ownerDocument ?? document;
  return fixedSeatIn(nearestPortalHost(from) ?? doc.body);
}

/** Measure the fixed containing block of an already chosen portal host. */
export function fixedSeatIn(host: HTMLElement): FixedSeat {
  const [origin, alongX, alongY] = probeFixed(host, [{ x: 0, y: 0 }, { x: PROBE_SPAN, y: 0 }, { x: 0, y: PROBE_SPAN }]);
  return seatOf(host, origin, { x: axisOf(origin, alongX, UNIT_X), y: axisOf(origin, alongY, UNIT_Y) });
}
