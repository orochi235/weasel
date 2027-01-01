import {
  composedParentOf,
  type FixedSeat,
  fixedSeatIn,
  nearestPortalHost,
  showInTopLayer,
  topLayerSeatIn,
} from '@weasel-js/gestures';

/** The `data-wzl-*` attributes a lens carries from a themed element it could not be seated in, by name. */
export type CarriedTheme = ReadonlyMap<string, string>;

/** Where a lite lens outside a lab is seated. */
export interface LiteSeat extends Pick<FixedSeat, 'host' | 'scale' | 'toLocal'> {
  /** Whether the lens is to be shown in the browser's top layer, which `scale` and `toLocal` then describe. */
  topLayer: boolean;
  carried: CarriedTheme;
}

const THEME_PREFIX = 'data-wzl-';
const PORTAL_HOST = 'data-wzl-portal-host';

/** Whether an attribute called `name` is one a lens can carry, so a change to it re-places the lens. */
export const isCarried = (name: string | null): boolean =>
  !!name?.startsWith(THEME_PREFIX) && name !== PORTAL_HOST;

/** What the themed elements from `from` out to `seat` say, the innermost first. `seat` is the nearest one that draws
 *  its children, so there are any only where `from` or something around it is a canvas or the like. */
export function carriedFrom(from: Element, seat: Element): CarriedTheme {
  const carried = new Map<string, string>();
  for (let el: Element | null = from; el && el !== seat; el = composedParentOf(el)) {
    if (!['theme', 'mode', 'portal-host'].some((axis) => el?.hasAttribute(THEME_PREFIX + axis)))
      continue;
    for (const { name, value } of el.attributes)
      if (isCarried(name) && !carried.has(name)) carried.set(name, value);
  }
  return carried;
}

export const litePortalHost = (host: HTMLElement): HTMLElement =>
  nearestPortalHost(host) ?? host.ownerDocument.body;

/** Rechecks placement at the next commit when an ancestor's theme attributes change. */
export function watchPlacementTheme(host: HTMLElement, changed: () => void): () => void {
  const Observer = host.ownerDocument.defaultView?.MutationObserver;
  if (!Observer) return () => {};
  const observer = new Observer((records) => {
    if (
      records.some(({ attributeName }) => isCarried(attributeName) || attributeName === PORTAL_HOST)
    )
      changed();
  });
  for (let el: Element | null = host; el; el = composedParentOf(el)) {
    observer.observe(el, { attributes: true });
  }
  return () => observer.disconnect();
}

/**
 * Where a lite lens over `host` outside a lab is seated: in the nearest portal host, so it inherits every theme axis
 * there, and in the browser's top layer, where no ancestor clips or transforms it. There only CSS `zoom` still scales
 * it. Where the browser has no top layer or `refused` to show the lens there, it is `fixedSeat`'s.
 */
export function liteSeatOf(host: HTMLElement, refused = false): LiteSeat {
  const into = litePortalHost(host);
  const carried = carriedFrom(host, into);
  if (refused || typeof into.showPopover !== 'function') {
    const { scale, toLocal } = fixedSeatIn(into);
    return { host: into, scale, toLocal, topLayer: false, carried };
  }
  return { ...topLayerSeatIn(into), topLayer: true, carried };
}

export { showInTopLayer };
