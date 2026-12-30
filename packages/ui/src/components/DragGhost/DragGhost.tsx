import { useCallback, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { fixedSeatIn, nearestPortalHost, showInTopLayer, topLayerFrameStyle, topLayerSeatIn } from '@weasel-js/gestures';
import s from './DragGhost.module.css';

/** Props for `<DragGhost>`. */
export interface DragGhostProps {
  /** The ghost's top-left in client space, and its width — `useReorderDragList`'s `state.ghost` is one. With no
   *  width it is as wide as what it holds. */
  at: { left: number; top: number; width?: number };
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
  const seat = topLayer ? topLayerSeatIn(host) : fixedSeatIn(host);
  const reflectedX = !centered && seat.scale.x < 0;
  const reflectedY = !centered && seat.scale.y < 0;
  const left = at.left + (reflectedX ? at.width ?? 0 : 0);
  const shiftX = reflectedX && at.width === undefined;
  const local = seat.toLocal(left, at.top);
  const { direction, fontFamily } = getComputedStyle(from);
  const style: CSSProperties = {
    left: local.x,
    top: local.y,
    width: at.width === undefined ? undefined : at.width / Math.abs(seat.scale.x),
    translate: shiftX || reflectedY ? `${shiftX ? '-100%' : '0'} ${reflectedY ? '-100%' : '0'}` : undefined,
    fontFamily,
  };
  const ghost = (
    <div className={[s.ghost, centered && s.centered, bare && s.bare].filter(Boolean).join(' ')} style={style} dir={direction} aria-hidden="true" inert>
      {children}
    </div>
  );
  return createPortal(topLayer ? <div ref={show} style={topLayerFrameStyle} inert>{ghost}</div> : ghost, host);
}
