import { forwardRef, useCallback, useContext, useEffect, useMemo, useRef } from 'react';
import { mergeRefs } from 'react-aria';
import { OverlayTriggerStateContext, Popover as RACPopover, type PopoverProps as RACPopoverProps } from 'react-aria-components';
import { useLatest } from '@weasel-js/react';
import { targetInBlockUnits } from '../../overlays/blockFrame';
import { boundaryInFrame, frameBoundary, targetInFrame } from '../../overlays/overlayFrame';
import { useOverlayTarget, withPortalTarget } from '../../overlays/portalHost';
import { useOverlayFrame } from '../../overlays/useOverlayFrame';
import { useInBarLane } from '../Bar/fold/barOnce';

/** Props for {@link Popover}: React Aria's, with `open` for its `isOpen`. */
export type PopoverProps = Omit<RACPopoverProps, 'isOpen'> & {
  /** Whether the popover is open, controlled; unset, an enclosing trigger's state holds it. */
  open?: boolean;
};

/**
 * React Aria's `Popover`, placed correctly inside a positioned container and inside a box drawn at another size.
 *
 * Portaled into a positioned container, React Aria shifts a popover sideways as though the viewport's corner sat at
 * the container's. Under a `transform: scale(f)` or a `zoom` it also measures in client px while writing the
 * popover's `top` and `left` in px of its containing block, which differ by `f`. In either case the popover is
 * placed in an overlay frame (`overlays/overlayFrame.ts`) that hands React Aria the trigger and the viewport both
 * in the container's own px, so the popover sits against its trigger, flips, shifts and limits its height against
 * the viewport as it would at 1× from the body, and is drawn at the container's scale.
 *
 * Used bare, outside any weasel overlay, it portals into the nearest themed ancestor of where it is rendered, as the
 * other overlays do, so it draws in that root's theme rather than the page's.
 *
 * Every weasel popover is one of these; use it in place of React Aria's for the same reason. A
 * `getTargetRect` of the caller's is read first and converted the same way, and so is a `boundaryElement` of the
 * caller's, or its absence. React Aria's own fallback to an opening point, used only by its preview trigger, is not
 * kept.
 */
export const Popover = forwardRef<HTMLElement, PopoverProps>(function Popover(props, ref) {
  return <LayeredPopover {...props} ref={ref} />;
});

/** An element of the opener's that a popover portals into, and the ref that takes it into the popover's container. */
export interface PopoverLayer {
  element: HTMLElement;
  hold: (container: Element | null) => void;
}

/** A {@link Popover} that portals into `layer`, itself put in the container a `Popover` would portal into while it is
 *  open. */
export const LayeredPopover = forwardRef<HTMLElement, PopoverProps & { layer?: PopoverLayer }>(function LayeredPopover(
  { getTargetRect, boundaryElement, open, layer, ...props },
  ref,
) {
  const own = useRef<HTMLElement | null>(null);
  const { anchor, container, ready } = useOverlayTarget(props);
  const { frame, hold } = useOverlayFrame(container, boundaryElement);
  const targetRect = useCallback(
    (target: Element) => {
      const supplied = getTargetRect?.(target);
      const rect = supplied ?? target.getBoundingClientRect();
      return frame ? targetInFrame(rect, target, frame, supplied == null) : targetInBlockUnits(rect, own.current);
    },
    [getTargetRect, frame],
  );
  // A bar folding the trigger away keeps it mounted, out of sight, where nothing can be anchored to it.
  const trigger = useContext(OverlayTriggerStateContext);
  const folded = useInBarLane();
  const shut = useLatest(open !== undefined ? props.onOpenChange : trigger?.setOpen);
  const foldedOpen = folded && (open ?? trigger?.isOpen) === true;
  useEffect(() => {
    if (foldedOpen) shut.current?.(false);
  }, [foldedOpen, shut]);
  const holdLayer = layer?.hold;
  const into = frame ?? container;
  const holdLayered = useCallback((el: HTMLElement | null) => {
    hold(el);
    holdLayer?.(el && (into ?? document.body));
  }, [hold, holdLayer, into]);
  const merged = useMemo(() => mergeRefs<HTMLElement>(own, ref, holdLayered), [ref, holdLayered]);
  return (
    <>
      {anchor}
      {ready && (
        <RACPopover
          {...withPortalTarget(props, layer?.element ?? into)}
          {...(open !== undefined ? { isOpen: open } : {})}
          ref={merged}
          boundaryElement={frame ? (boundaryElement ? boundaryInFrame(boundaryElement, frame) : frameBoundary(frame)) : boundaryElement}
          getTargetRect={targetRect}
        />
      )}
    </>
  );
});
