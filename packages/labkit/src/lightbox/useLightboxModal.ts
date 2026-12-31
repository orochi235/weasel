import { useLatest } from '@weasel-js/react';
import { createClaims, createPart } from '@weasel-js/registry';
import { type RefObject, useEffect, useLayoutEffect, useRef } from 'react';
import type { SurfaceScope } from '../surface/measureTiles';
import { useSurfaceOptional } from '../surface/useSurfaceTile';
import type { SurfaceHandle } from '../surface/useTiledSurface';
import { useLightboxLayers } from './LightboxLayers';
import { liftStack, raise } from './modal';
import { type LightboxOrder, type OpenLightbox, openOrderOf } from './openOrder';

/** The scopes open lightboxes set on each surface, raised in step with the document's order. A surface has
 *  one scope slot, so closing a lightbox hands it to the highest one still open rather than clearing it. */
const scopesOf = createPart((surface: SurfaceHandle) => {
  const scopes = createClaims<SurfaceScope>();
  scopes.subscribe(() => surface.scope(scopes.current() ?? null));
  return scopes;
});

/**
 * While `expanded`, make the root a modal: lift it and the `<LightboxLayers>` around it into the top layer,
 * make the rest of the page inert, scope a labkit surface above to it, focus `focusOnOpen`, and close on
 * Escape through `set`. Of the lightboxes open in a document, the newest is on top, except that one always
 * ranks above a lightbox holding it; only the one on top takes focus, hears Escape, and decides what is inert.
 * Closing returns focus to wherever it was, or into the lightbox now on top when that place is inert.
 */
export function useLightboxModal(
  expanded: boolean,
  rootRef: RefObject<HTMLElement | null>,
  focusOnOpen: RefObject<HTMLElement | null>,
  set: (expanded: boolean) => void,
): void {
  const layers = useLightboxLayers();
  const surface = useSurfaceOptional();
  // Read through a ref: a new `set` must not re-register this lightbox.
  const setRef = useLatest(set);
  const entry = useRef<OpenLightbox | null>(null);
  // What had focus when the last lift came down, for a re-lift to give it back.
  const refocus = useRef<Element | null>(null);
  // Where focus goes once a closing lightbox is down.
  const pending = useRef<{
    returnTo: Element | null;
    order: LightboxOrder;
    wasTop: boolean;
  } | null>(null);
  const unmounting = useRef(false);
  useLayoutEffect(() => {
    unmounting.current = false;
    return () => {
      unmounting.current = true;
    };
  }, []);

  // Focus returns in the setup of the closing render: React's commit puts back
  // whatever was focused before it, undoing a move made in a cleanup.
  const back = (): void => {
    const to = pending.current;
    pending.current = null;
    if (!to) return;
    // One closing beneath another leaves focus alone while it is somewhere live.
    const active = to.order.top()?.root.ownerDocument.activeElement;
    if (!to.wasTop && active?.isConnected && !active.closest('[inert]')) return;
    const target = to.returnTo;
    if (focusable(target) && target.isConnected && !target.closest('[inert]'))
      target.focus({ preventScroll: true });
    else to.order.top()?.focusTarget()?.focus({ preventScroll: true });
  };
  const backRef = useLatest(back);

  // Register on the opening edge, noting where focus was before the lift or
  // anything inside, such as an `autofocus`, moves it.
  useLayoutEffect(() => {
    const el = rootRef.current;
    // Reads the latest `back` when called, the cleanup's included.
    const backNow = () => backRef.current();
    if (!expanded || !el) return backNow();
    const order = openOrderOf(el.ownerDocument);
    // Lightboxes already open inside this one were opened from where this one returns to;
    // closing them now leaves focus in this one.
    const inside = order.all().filter((other) => el.contains(other.root));
    const me: OpenLightbox = {
      root: el,
      keep: [],
      raise: () => {},
      focusTarget: () => focusOnOpen.current,
      returnTo: inside[0]?.returnTo ?? el.ownerDocument.activeElement,
    };
    for (const other of inside) other.returnTo = null;
    refocus.current = null;
    const registration = order.open(me);
    entry.current = me;
    return () => {
      entry.current = null;
      const wasTop = order.top() === me;
      registration.release();
      pending.current = { returnTo: me.returnTo, order, wasTop };
      // Unmounting while open: nothing renders closed after this.
      if (unmounting.current) backNow();
    };
  }, [expanded, rootRef, focusOnOpen, backRef]);

  // Lift and trap before paint, so the first frame is already the expanded
  // one. The popover attribute is set here rather than rendered: a closed
  // popover is `display: none`, which would hide the tile. New layers while
  // open re-lift without moving focus: whatever had it inside gets it back.
  useLayoutEffect(() => {
    const el = rootRef.current;
    const me = entry.current;
    if (!expanded || !el || !me) return;
    const order = openOrderOf(el.ownerDocument);
    const stack = [...layers.below, el, ...layers.above].filter(
      (layer): layer is HTMLElement => layer !== null,
    );
    const restore = refocus.current;
    refocus.current = null;
    const unlift = liftStack(stack, el);
    me.keep = stack;
    order.settle();
    // A shared buffer lifted with this one must stop painting every other tile
    // over it. A tile inside a lifted layer came along too, so it stays.
    const scope = surface && scopesOf(surface).claim(stack);
    const mine = stack.slice(stack.indexOf(el));
    me.raise = () => {
      for (const layer of mine) raise(layer);
      scope?.raise();
    };
    // One open inside this one, registered first, still goes over it.
    for (const other of order.above(me)) other.raise();
    if (focusable(restore) && restore !== el.ownerDocument.activeElement && restore.isConnected)
      restore.focus({ preventScroll: true });
    return () => {
      refocus.current = el.ownerDocument.activeElement;
      me.raise = () => {};
      scope?.release();
      unlift();
    };
  }, [expanded, layers, surface, rootRef]);

  // Declared after the lift, so focus moves once the stack is up. One that
  // opens beneath another, holding it, leaves focus where it is.
  useLayoutEffect(() => {
    const me = entry.current;
    if (!expanded || !me || openOrderOf(me.root.ownerDocument).top() !== me) return;
    focusOnOpen.current?.focus({ preventScroll: true });
  }, [expanded, focusOnOpen]);

  useEffect(() => {
    const doc = entry.current?.root.ownerDocument;
    if (!expanded || !doc) return;
    const order = openOrderOf(doc);
    const onKey = (e: KeyboardEvent): void => {
      const me = entry.current;
      if (e.key !== 'Escape' || e.defaultPrevented || !me || order.top() !== me) return;
      e.preventDefault();
      setRef.current(false);
    };
    doc.addEventListener('keydown', onKey);
    return () => doc.removeEventListener('keydown', onKey);
  }, [expanded, setRef]);
}

/** Whether `node` takes focus, from any document: `instanceof HTMLElement` answers false for one in a frame. */
function focusable(node: Element | null | undefined): node is HTMLElement | SVGElement {
  return node != null && typeof (node as Partial<HTMLElement>).focus === 'function';
}
