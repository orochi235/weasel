import { useCallback, useEffect, useLayoutEffect, useRef, type RefObject } from 'react';

/** Whether keyboard focus is on the open tooltip's trigger: the element that tooltip, `tooltipId`, describes. With
 *  no id known, as under a tooltip that is not the kit's, any element a tooltip describes. */
function focusOnTrigger(tooltipId: string | undefined): boolean {
  const ids = document.activeElement?.getAttribute('aria-describedby')?.split(' ');
  if (!ids) return false;
  if (tooltipId !== undefined) return ids.includes(tooltipId);
  return ids.some((id) => document.getElementById(id)?.getAttribute('role') === 'tooltip');
}

/** An Escape on its way through the document: the stops made on it there so far, held back. */
interface HeldEscape {
  stops: number;
  stop: () => void;
  restore: () => void;
}

/**
 * While a tooltip is open, react-aria stops every Escape at the document, to close it. For an Escape pressed away
 * from the trigger, this drops that one stop: the tooltip still closes, and the key still reaches where it was
 * pressed. Every other stop made on it holds.
 *
 * React-aria's listener is registered in a passive effect of `TooltipTrigger`'s child, so it falls between one
 * registered in a layout effect here and one in a passive effect here. The first holds back each stop made after
 * it, the second makes them, less the one the trigger's own listener made: that listener closes the tooltip right
 * after its stop, which the returned callback, called as the tooltip closes, counts off.
 */
export function useEscapePassesThrough(open: boolean, tooltipId: RefObject<string | undefined>): () => void {
  const held = useRef<HeldEscape | null>(null);
  // No dependencies: react-aria registers its listener again on every render of its trigger, so the two here are
  // registered again around it.
  useLayoutEffect(() => {
    if (!open) return;
    const before = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || focusOnTrigger(tooltipId.current)) return;
      const own = Object.getOwnPropertyDescriptor(e, 'stopPropagation');
      const pending: HeldEscape = {
        stops: 0,
        stop: e.stopPropagation.bind(e),
        restore: () => {
          if (own) Object.defineProperty(e, 'stopPropagation', own);
          else delete (e as { stopPropagation?: unknown }).stopPropagation;
        },
      };
      e.stopPropagation = () => { pending.stops += 1; };
      held.current = pending;
    };
    document.addEventListener('keydown', before, true);
    return () => document.removeEventListener('keydown', before, true);
  });
  useEffect(() => {
    if (!open) return;
    const after = () => {
      const pending = held.current;
      if (!pending) return;
      held.current = null;
      pending.restore();
      if (pending.stops > 0) pending.stop();
    };
    document.addEventListener('keydown', after, true);
    return () => document.removeEventListener('keydown', after, true);
  });
  return useCallback(() => {
    if (held.current && held.current.stops > 0) held.current.stops -= 1;
  }, []);
}
