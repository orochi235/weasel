import {
  type ContextType,
  type KeyboardEvent as ReactKeyboardEvent,
  useEffect,
  useMemo,
  useRef,
} from 'react';
import { useLatest } from '@weasel-js/react';
import type { OverlayTriggerStateContext } from 'react-aria-components';

type OverlayTriggerState = NonNullable<ContextType<typeof OverlayTriggerStateContext>>;

/** What {@link useCalloutDismissal} reads. */
export interface CalloutDismissalOptions {
  /** The open state the popover runs on: a `CalloutTrigger`'s, or one the callout holds. */
  state: OverlayTriggerState;
  onDismiss: (() => void) | undefined;
  /** The popover's root, once mounted. */
  popover: HTMLElement | null;
  /** The caller's: Escape leaves the callout up. */
  isKeyboardDismissDisabled: boolean | undefined;
}

/** What `Callout` wires in. */
export interface CalloutDismissal {
  /** Spread on the element of the callout's own that wraps its dialog inside the popover. */
  keysProps: {
    onKeyDown: (e: ReactKeyboardEvent) => void;
  };
}

/**
 * Closes a callout on Escape, reporting `onDismiss`. It is decided where the event is handled, in React's tree, so
 * content the callout portals elsewhere counts as inside it.
 */
export function useCalloutDismissal(options: CalloutDismissalOptions): CalloutDismissal {
  const latest = useLatest(options);

  const keysProps = useMemo(() => ({
    // React Aria's popover keeps its own Escape off, so this one handler both closes and reports. It acts as React
    // Aria's would: not mid-composition or on a repeat, not for an Escape that something inside took (stopping it, or
    // preventing its default as a combo box closing its menu does), and not for one from inside another overlay
    // opened from the callout, which is above it. It stops the event so an enclosing overlay stays up.
    onKeyDown: (e: ReactKeyboardEvent) => {
      const { isKeyboardDismissDisabled, onDismiss, popover: root } = latest.current;
      if (e.key !== 'Escape' || isKeyboardDismissDisabled || e.repeat || e.nativeEvent.isComposing) return;
      if (e.defaultPrevented) return;
      if (fromAnotherOverlay(e.target, root)) return;
      e.stopPropagation();
      e.preventDefault();
      latest.current.state.close();
      onDismiss?.();
    },
  }), [latest]);

  return { keysProps };
}

function isElement(target: EventTarget | null): target is Element {
  return target !== null && typeof (target as Element).closest === 'function';
}

/** Is `target` inside a kit overlay other than the callout's own popover `root`? */
function fromAnotherOverlay(target: EventTarget, root: HTMLElement | null): boolean {
  if (!isElement(target) || root?.contains(target)) return false;
  return target.closest('[data-weasel-overlay]') !== null;
}

/** Reports a `CalloutTrigger`'s state opening or closing through `onOpenChange`, which React Aria's popover never
 *  calls while it runs on that state: so Escape, an outside click, and the trigger itself report as the close button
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
