import { useLatest } from '@weasel-js/react';
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ContextType } from 'react';
import { OverlayTriggerStateContext } from 'react-aria-components';

export const ModalStateContext = createContext<ContextType<typeof OverlayTriggerStateContext>>(null);

export function useDialogTriggerState() {
  const state = useContext(OverlayTriggerStateContext);
  const modal = useContext(ModalStateContext);
  return state === modal ? null : state;
}

/** What {@link useOpenState} reads: an overlay's open state as its props give it. */
export interface OpenStateProps {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}

/** Open state, controlled by `open` when it is given and held here from `defaultOpen` otherwise, in the shape React
 *  Aria's overlays read their `close` from. Given neither, an enclosing `<DialogTrigger>`'s state, as React Aria's
 *  modal and popover read it; with no trigger either, held here and closed. */
export function useOpenState({ open: controlled, defaultOpen, onOpenChange }: OpenStateProps) {
  const trigger = useDialogTriggerState();
  const [own, setOwn] = useState(defaultOpen ?? false);
  const open = controlled ?? own;
  const local = useMemo(() => {
    const setOpen = (next: boolean) => {
      if (controlled === undefined) setOwn(next);
      if (next !== open) onOpenChange?.(next);
    };
    return {
      isOpen: open,
      setOpen,
      open: () => setOpen(true),
      close: () => setOpen(false),
      toggle: () => setOpen(!open),
      point: null,
      setPoint: () => {},
    };
  }, [open, controlled, onOpenChange]);
  const composed = controlled === undefined && defaultOpen === undefined ? trigger : null;
  useTriggerOpenChange(composed?.isOpen, onOpenChange);
  return composed ?? local;
}

/** Reports changes to a trigger's state while an overlay uses it: so Escape, an outside click, and the trigger itself report as the close button
 *  does. `isOpen` is that state's, or undefined while the popover holds its own; each stretch on the trigger's state
 *  starts from the state it finds, so a change made while the callout held its own is not reported on rejoining. */
export function useTriggerOpenChange(isOpen: boolean | undefined, onOpenChange: ((open: boolean) => void) | undefined): void {
  const latest = useLatest(onOpenChange);
  const reported = useRef(isOpen);
  useEffect(() => {
    if (isOpen === undefined || reported.current === undefined) {
      reported.current = isOpen;
      return;
    }
    if (isOpen === reported.current) return;
    reported.current = isOpen;
    latest.current?.(isOpen);
  }, [isOpen, latest]);
}
