/** Last-hovered NodeId for chrome-caps rules. */

import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useLatest } from '@weasel-js/react';
import type { NodeId } from '../../core/scene/types';
import { over } from '../../input/pointerArbiter';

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
  const positions = useRef(new Map<number, { x: number; y: number }>());
  const activePointer = useRef<number | undefined>(undefined);
  const nodeAtRef = useLatest(nodeAtClientPoint);
  const onChangeRef = useLatest(args.onChange);
  const picking = useRef(false);
  const currentTarget = useCallback(() => {
    const at = activePointer.current === undefined ? undefined : positions.current.get(activePointer.current);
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

  const clear = useCallback(() => {
    detachRef.current?.();
    detachRef.current = null;
    positions.current.clear();
    activePointer.current = undefined;
    hover(null);
  }, [hover]);

  const sync = useCallback(() => {
    clear();
    const el = elementRef.current;
    if (!el || !enabledRef.current) return;
    const onLeave = (e: PointerEvent) => {
      positions.current.delete(e.pointerId);
      if (activePointer.current !== e.pointerId) return;
      activePointer.current = positions.current.keys().next().value;
      hover(currentTarget());
    };
    const onMove = (e: PointerEvent) => {
      const target = e.target;
      if (target instanceof Element && target.hasPointerCapture?.(e.pointerId)) {
        // Where the engine can't hit-test, the captured move counts as over the element.
        if (!over(el, e.clientX, e.clientY, () => true)) {
          onLeave(e);
          return;
        }
      }
      positions.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      activePointer.current = e.pointerId;
      hover(currentTarget());
    };
    el.addEventListener('pointerenter', onMove);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerleave', onLeave);
    // This tracks every hovering pointer, independent of press ownership.
    // eslint-disable-next-line no-restricted-syntax
    el.addEventListener('pointercancel', onLeave);
    detachRef.current = () => {
      el.removeEventListener('pointerenter', onMove);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerleave', onLeave);
      el.removeEventListener('pointercancel', onLeave);
    };
  }, [clear, currentTarget, hover]);

  useEffect(() => {
    enabledRef.current = enabled;
    sync();
    return clear;
  }, [enabled, sync, clear]);

  const repick = useCallback(() => {
    if (activePointer.current !== undefined) hover(currentTarget());
  }, [currentTarget, hover]);
  const { subscribeChanges } = args;
  useEffect(() => subscribeChanges?.(repick), [subscribeChanges, repick]);
  useEffect(() => { repick(); }, [nodeAtClientPoint, repick]);

  const canvasRef = useCallback((element: HTMLElement | null) => {
    if (elementRef.current === element) return;
    elementRef.current = element;
    sync();
  }, [sync]);
  return useMemo(() => ({ getHover: currentTarget, canvasRef }), [currentTarget, canvasRef]);
}
