import { useCallback, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import {
  fixedSeatIn, nearestPortalHost, showInTopLayer, shownLayoutOf, topLayerFrameStyle, topLayerSeatIn,
} from '@weasel-js/gestures';
import { useLatest, watchResize } from '@weasel-js/react';
import s from './DragGhost.module.css';

/** The axes of a seat no transform turns. */
const UPRIGHT = { x: { x: 1, y: 0 }, y: { x: 0, y: 1 } };

/** Props for `<DragGhost>`. */
export interface DragGhostProps {
  /** The ghost's top-left in client space, and its width — `useReorderDragList`'s `state.ghost` is one. With no
   *  width it is as wide as what it holds. A layout width, when known, takes precedence over the client width. */
  at: { left: number; top: number; width?: number; layoutWidth?: number };
  /** An element inside the list being dragged from. The ghost portals to its nearest themed ancestor, so it resolves
   *  the list's tokens without being clipped by the list's panel, and uses this element's font family and direction. */
  from: Element;
  /** What to draw: copies of the dragged items, or any stand-in for them. */
  children: ReactNode;
  /** `at` is the ghost's center rather than its top-left: for a thing that lands centered on the pointer. */
  centered?: boolean;
  /** Draw `children` alone, with no surface under them: for a stand-in that is already the shape it drops. */
  bare?: boolean;
}

/**
 * What follows the pointer during a drag while the dragged items hold their place: `children` on a raised surface at
 * a client-space point. Hidden from assistive tech and from the pointer, so it never becomes the drop target, and
 * inert, so a control copied into it never takes focus.
 */
export function DragGhost({ at, from, children, centered, bare }: DragGhostProps) {
  const host = useMemo(() => nearestPortalHost(from) ?? from.ownerDocument.body, [from]);
  const [refused, setRefused] = useState<HTMLElement | null>(null);
  const topLayer = refused !== host && typeof host.showPopover === 'function';
  const show = useCallback((frame: HTMLDivElement | null) => {
    if (frame && !showInTopLayer(frame)) setRefused(host);
  }, [host]);
  // The top layer draws the ghost clear of the host's transforms, so only a ghost fixed in the host has to undo them.
  const fixed = topLayer ? null : fixedSeatIn(host);
  const seat = fixed ?? topLayerSeatIn(host);
  const ghost = useRef<HTMLDivElement>(null);
  const committedSeat = useLatest(fixed);
  const local = seat.toLocal(at.left, at.top);
  const { x: { x: xx, y: xy }, y: { x: yx, y: yy } } = fixed?.axes ?? UPRIGHT;
  const needsOffset = !centered && (xx < 0 || xy < 0 || yx < 0 || yy < 0);
  useLayoutEffect(() => {
    const el = ghost.current;
    if (!el) return;
    if (!needsOffset) {
      el.style.removeProperty('translate');
      return;
    }
    const place = () => {
      if (!committedSeat.current) return;
      const { width, height } = shownLayoutOf(el);
      const { left, top, toLocal } = committedSeat.current;
      // How far each unit of the ghost's width and of its height moves it. An axis takes its own size as a percentage,
      // which the browser resolves exactly, where a measured one comes rounded.
      const perWidth = toLocal(left - Math.min(0, xx), top - Math.min(0, xy));
      const perHeight = toLocal(left - Math.min(0, yx), top - Math.min(0, yy));
      el.style.translate = `calc(${perWidth.x * 100}% + ${perHeight.x * height}px) calc(${perHeight.y * 100}% + ${perWidth.y * width}px)`;
    };
    place();
    return watchResize(el, place, { box: 'border-box' });
  }, [committedSeat, needsOffset, host, xx, xy, yx, yy]);
  const { direction, fontFamily } = getComputedStyle(from);
  // A layout width is in the host's px, which the top layer does not draw at the host's scale.
  const clientWidth = at.layoutWidth === undefined ? at.width : at.layoutWidth * Math.abs((fixed ?? fixedSeatIn(host)).scale.x);
  const style: CSSProperties = {
    left: local.x,
    top: local.y,
    width: clientWidth === undefined ? undefined : clientWidth / Math.abs(seat.scale.x),
    fontFamily,
  };
  const drawn = (
    <div ref={ghost} className={[s.ghost, centered && s.centered, bare && s.bare].filter(Boolean).join(' ')} style={style} dir={direction} aria-hidden="true" inert>
      {children}
    </div>
  );
  return createPortal(topLayer ? <div ref={show} style={topLayerFrameStyle} inert>{drawn}</div> : drawn, host);
}
