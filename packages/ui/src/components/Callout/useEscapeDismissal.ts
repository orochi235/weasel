import { type ContextType, useCallback, useEffect, useMemo, useRef } from 'react';
import { useLatest } from '@weasel-js/react';
import type { OverlayTriggerStateContext } from 'react-aria-components';

/** What `Callout` wires in: the trigger state to hand its popover, the close report, and the dialog's ref. */
export interface EscapeDismissal {
  watched: ContextType<typeof OverlayTriggerStateContext>;
  closedByEscape: () => void;
  dialogRef: (node: HTMLElement | null) => void;
}

/** Reports a callout closed by Escape through `onDismiss`. `trigger` is the `CalloutTrigger` state its popover runs
 *  on, or null when the popover holds its own. */
export function useEscapeDismissal(
  onDismiss: (() => void) | undefined,
  trigger: ContextType<typeof OverlayTriggerStateContext>,
): EscapeDismissal {
  // An Escape that closes the callout is a dismissal like the close button is.
  // The key alone is not the signal: RAC's overlay stack leaves the callout up
  // when a menu inside it is open. So the listener marks the event, and the
  // close RAC makes while that event is still being dispatched reports it.
  // It can't ride on a React `onKeyDown`: RAC's Dialog runs its props through
  // filterDOMProps, which drops handlers it doesn't know.
  const onDismissRef = useLatest(onDismiss);
  const escaping = useRef(false);
  const escapeListener = useRef((e: KeyboardEvent) => {
    if (e.key !== 'Escape') return;
    escaping.current = true;
    setTimeout(() => {
      escaping.current = false;
    }, 0);
  });
  const closedByEscape = useCallback(() => {
    if (!escaping.current) return;
    escaping.current = false;
    onDismissRef.current?.();
  }, [onDismissRef]);
  // Under `CalloutTrigger` the popover closes through the trigger's state and
  // never calls its own `onOpenChange`, so the report rides on that state.
  const watched = useMemo(
    () =>
      trigger && {
        ...trigger,
        close: () => {
          closedByEscape();
          trigger.close();
        },
      },
    [trigger, closedByEscape],
  );
  const listeningTo = useRef<HTMLElement | null>(null);
  const dialogRef = useCallback((node: HTMLElement | null) => {
    listeningTo.current?.removeEventListener('keydown', escapeListener.current);
    listeningTo.current = node;
    node?.addEventListener('keydown', escapeListener.current);
  }, []);
  return { watched, closedByEscape, dialogRef };
}

/** Reports a `CalloutTrigger`'s state opening or closing through `onOpenChange`, which React Aria's popover never
 *  calls while it runs on that state: so Escape, an outside click, and the trigger itself report as the close button
 *  does. `isOpen` is that state's, or undefined when the popover holds its own. */
export function useTriggerOpenChange(isOpen: boolean | undefined, onOpenChange: ((open: boolean) => void) | undefined): void {
  const latest = useLatest(onOpenChange);
  const reported = useRef(isOpen);
  useEffect(() => {
    if (isOpen === undefined || isOpen === reported.current) return;
    reported.current = isOpen;
    latest.current?.(isOpen);
  }, [isOpen, latest]);
}
