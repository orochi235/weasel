/** Last-hovered NodeId for chrome-caps rules. */

import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useLatest } from '@weasel-js/react';
import type { NodeId } from '../../core/scene/types';

/** Options for `useHoverTracking`. */
export interface UseHoverTrackingArgs {
  /** Topmost id under a client point, or null. */
  nodeAtClientPoint: (clientX: number, clientY: number) => { id: NodeId } | null;
  enabled?: boolean;
  /** Called when the hovered id changes, `null` once the pointer is over no node or has left. */
  onChange?: (id: NodeId | null) => void;
  /** Subscribe to changes that can move what is under a still pointer: the scene's, the camera's.
   *  Each one repicks the last pointer position and reports a change through `onChange`.
   *  Returns the unsubscribe; a new function subscribes afresh. */
  subscribeChanges?: (changed: () => void) => () => void;
}

/** What `useHoverTracking` returns. Both members keep their identity. */
export interface HoverTracking {
  /** The node the pointer is over, or null. */
  getHover: () => NodeId | null;
  /** Hand it the element to track, or null to stop: a callback ref, so an
   *  element that mounts after the hook is tracked from the moment it arrives. */
  canvasRef: (element: HTMLElement | null) => void;
}

/** Track which node the pointer is over. Returns a getter rather than state,
 *  so a pointer move does not re-render the component. Cleared on
 *  `pointerleave`. */
export function useHoverTracking(args: UseHoverTrackingArgs): HoverTracking {
  const { nodeAtClientPoint, enabled = true } = args;
  const hoverRef = useRef<NodeId | null>(null);
  const position = useRef<{ x: number; y: number } | null>(null);
  const nodeAtRef = useLatest(nodeAtClientPoint);
  const onChangeRef = useLatest(args.onChange);
  const picking = useRef(false);
  const currentTarget = useCallback(() => {
    const at = position.current;
    if (!at) return null;
    // Picking itself can read the chrome rules, which read hover.
    if (picking.current) return hoverRef.current;
    picking.current = true;
    try {
      return nodeAtRef.current(at.x, at.y)?.id ?? null;
    } finally {
      picking.current = false;
    }
  }, [nodeAtRef]);
  const elementRef = useRef<HTMLElement | null>(null);
  const enabledRef = useRef(enabled);
  const detachRef = useRef<(() => void) | null>(null);

  const hover = useCallback((id: NodeId | null) => {
    if (hoverRef.current === id) return;
    hoverRef.current = id;
    onChangeRef.current?.(id);
  }, [onChangeRef]);

  const sync = useCallback(() => {
    detachRef.current?.();
    detachRef.current = null;
    position.current = null;
    hover(null);
    const el = elementRef.current;
    if (!el || !enabledRef.current) return;
    const onMove = (e: PointerEvent) => {
      position.current = { x: e.clientX, y: e.clientY };
      hover(currentTarget());
    };
    const onLeave = () => {
      position.current = null;
      hover(null);
    };
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerleave', onLeave);
    detachRef.current = () => {
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerleave', onLeave);
    };
  }, [currentTarget, hover]);

  useEffect(() => {
    enabledRef.current = enabled;
    sync();
    return () => {
      detachRef.current?.();
      detachRef.current = null;
      position.current = null;
      hover(null);
    };
  }, [enabled, sync, hover]);

  const { subscribeChanges } = args;
  useEffect(() => subscribeChanges?.(() => {
    if (position.current) hover(currentTarget());
  }), [subscribeChanges, currentTarget, hover]);

  const canvasRef = useCallback((element: HTMLElement | null) => {
    if (elementRef.current === element) return;
    elementRef.current = element;
    sync();
  }, [sync]);
  return useMemo(() => ({ getHover: currentTarget, canvasRef }), [currentTarget, canvasRef]);
}
