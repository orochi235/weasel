import {
  composedParentOf,
  type FixedSeat,
  fixedSeat,
  nearestPortalHost,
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
function carriedFrom(from: Element, seat: Element): CarriedTheme {
  const carried = new Map<string, string>();
  for (let el: Element | null = from; el && el !== seat; el = composedParentOf(el)) {
    if (!['theme', 'mode', 'portal-host'].some((axis) => el?.hasAttribute(THEME_PREFIX + axis)))
      continue;
    for (const { name, value } of el.attributes)
      if (isCarried(name) && !carried.has(name)) carried.set(name, value);
  }
  return carried;
}

/** Whether `el` can be shown in the browser's top layer. */
const hasTopLayer = (el: HTMLElement): boolean => typeof el.showPopover === 'function';

/**
 * Where a lite lens over `host` outside a lab is seated: in the nearest portal host, so it inherits every theme axis
 * there, and in the browser's top layer, where no ancestor clips or transforms it. There only CSS `zoom` still scales
 * it. Where the browser has no top layer or `refused` to show the lens there, it is `fixedSeat`'s.
 */
export function liteSeatOf(host: HTMLElement, refused = false): LiteSeat {
  const into = nearestPortalHost(host) ?? host.ownerDocument.body;
  const carried = carriedFrom(host, into);
  if (refused || !hasTopLayer(into)) {
    const { scale, toLocal } = fixedSeat(into);
    return { host: into, scale, toLocal, topLayer: false, carried };
  }
  const zoom = into.currentCSSZoom || 1;
  return {
    host: into,
    scale: { x: zoom, y: zoom },
    toLocal: (x, y) => ({ x: x / zoom, y: y / zoom }),
    topLayer: true,
    carried,
  };
}

/** Shows `el` in the browser's top layer as a manual popover, or answers false where the browser or the page
 *  refuses, leaving it as it was. */
export function showInTopLayer(el: HTMLElement): boolean {
  el.setAttribute('popover', 'manual');
  try {
    if (!el.matches(':popover-open')) el.showPopover();
    if (el.matches(':popover-open')) return true;
  } catch (error) {
    if ((error as Partial<DOMException> | null)?.name !== 'InvalidStateError') throw error;
  }
  el.removeAttribute('popover');
  return false;
}
