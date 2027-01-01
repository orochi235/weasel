import { composedParentOf } from './domNode';
import type { FixedSeat } from './fixedSeat';

function inheritedZoom(host: HTMLElement): number {
  const view = host.ownerDocument.defaultView;
  if (!view) return 1;
  let zoom = 1;
  for (let el: Element | null = host; el; el = composedParentOf(el)) {
    const value = view.getComputedStyle(el).getPropertyValue('zoom');
    const amount = Number.parseFloat(value);
    if (amount > 0) zoom *= value.endsWith('%') ? amount / 100 : amount;
  }
  return zoom;
}

/** A viewport seat inside a theme host. Only CSS zoom affects its coordinates in the top layer. */
export function topLayerSeatIn(host: HTMLElement): Pick<FixedSeat, 'host' | 'scale' | 'toLocal'> {
  const zoom = host.currentCSSZoom || inheritedZoom(host);
  return { host, scale: { x: zoom, y: zoom }, toLocal: (x, y) => ({ x: x / zoom, y: y / zoom }) };
}

/** An invisible popover frame that establishes a fixed containing block for its contents. */
export const topLayerFrameStyle = {
  position: 'fixed', inset: '0 auto auto 0', width: '100%', height: '100%', margin: 0, padding: 0,
  border: 0, background: 'none', color: 'inherit', overflow: 'visible', contain: 'layout', pointerEvents: 'none',
} as const;

/** Shows `el` in the browser's top layer as a manual popover, or answers false where the browser or the page
 *  refuses, leaving it as it was. */
export function showInTopLayer(el: HTMLElement): boolean {
  if (typeof el.showPopover !== 'function') return false;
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
