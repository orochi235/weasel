import {
  type ContextType,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  useEffect,
  useMemo,
  useRef,
} from 'react';
import { isEditableTarget, onPointerEnd } from '@weasel-js/gestures';
import { useLatest, useListenOn } from '@weasel-js/react';
import type { OverlayTriggerStateContext } from 'react-aria-components';

type OverlayTriggerState = NonNullable<ContextType<typeof OverlayTriggerStateContext>>;

/** What {@link useCalloutDismissal} reads. */
export interface CalloutDismissalOptions {
  /** The open state the popover runs on: a `CalloutTrigger`'s, or one the callout holds. */
  state: OverlayTriggerState;
  onDismiss: (() => void) | undefined;
  modal: boolean;
  /** The popover's root, once mounted. */
  popover: HTMLElement | null;
  /** The element it opens from, whose own press toggles it. */
  trigger: RefObject<Element | null> | undefined;
  /** An element used to position a programmatic callout. */
  anchor: RefObject<Element | null> | undefined;
  /** The caller's: Escape leaves the callout up. */
  isKeyboardDismissDisabled: boolean | undefined;
  /** The caller's: an outside press on an element it refuses leaves the callout up. */
  shouldCloseOnInteractOutside: ((element: Element) => boolean) | undefined;
}

/** What `Callout` wires in. */
export interface CalloutDismissal {
  /** The state to hand the popover: `state`, counting its closes. */
  watched: OverlayTriggerState;
  /** Spread on the element of the callout's own that wraps its dialog inside the popover. */
  keysProps: {
    onKeyDown: (e: ReactKeyboardEvent) => void;
    onPointerDownCapture: (e: ReactPointerEvent) => void;
  };
}

/**
 * Closes a callout on Escape, pressed in it or, for a non-modal one, on its trigger, reporting `onDismiss`; and a
 * non-modal one on a press outside it, reporting only through its state. Both are decided where the event is handled,
 * in React's tree, so content the callout portals elsewhere counts as inside it.
 */
export function useCalloutDismissal(options: CalloutDismissalOptions): CalloutDismissal {
  const { state, modal, popover, trigger, anchor } = options;
  const latest = useLatest(options);
  // Every close the popover makes, by any path, so a press whose blur already closed it closes it only once.
  const closes = useRef(0);
  const watched = useMemo(
    () => ({
      ...state,
      close: () => {
        closes.current++;
        state.close();
      },
    }),
    [state],
  );
  const latestWatched = useLatest(watched);
  // The pointerdowns that reached the callout's own React tree: in it, or in an overlay or portal opened from it.
  const inside = useRef(new WeakSet<Event>());

  const keysProps = useMemo(() => ({
    // React Aria's popover keeps its own Escape off, so this one handler both closes and reports. It acts as React
    // Aria's would: not mid-composition or on a repeat, not for an Escape that something inside took (stopping it, or
    // preventing its default as a combo box closing its menu does), and not for one from inside another overlay
    // opened from the callout, which is above it. It stops the event so an enclosing overlay stays up.
    onKeyDown: (e: ReactKeyboardEvent) => {
      const { isKeyboardDismissDisabled, onDismiss, popover: root } = latest.current;
      if (fromAnotherOverlay(e.target, root) || !takesEscape(e.nativeEvent, isKeyboardDismissDisabled)) return;
      e.stopPropagation();
      latestWatched.current.close();
      onDismiss?.();
    },
    onPointerDownCapture: (e: ReactPointerEvent) => {
      inside.current.add(e.nativeEvent);
    },
  }), [latest, latestWatched]);

  const isOpen = state.isOpen;
  useTriggerEscape(trigger ?? anchor, !modal && isOpen && popover !== null, latest, latestWatched);

  // React Aria's non-modal popover closes only as focus leaves it, and the callout leaves focus where it was when it
  // opened; so it hears an outside press itself, in its own document.
  useEffect(() => {
    if (modal || !isOpen || !popover) return;
    const doc = popover.ownerDocument;
    // The stop of each pointer's press in progress, by pointer.
    const presses = new Map<number, () => void>();
    let pending: ReturnType<typeof setTimeout> | undefined;
    const down = (e: PointerEvent) => {
      if (e.button !== 0) return;
      const pressed = { event: e, target: e.composedPath()[0] ?? e.target, closes: closes.current };
      const stop = onPointerEnd(e, (end) => {
        if (presses.get(e.pointerId) === stop) presses.delete(e.pointerId);
        if (end?.type === 'pointerup') release(pressed);
      });
      presses.get(e.pointerId)?.();
      presses.set(e.pointerId, stop);
    };
    // On the press's own release, after React has dispatched the press, so it is known to be in the callout's tree
    // or not. A press canceled, or one whose release the document never saw, closes nothing.
    const release = (pressed: { event: Event; target: EventTarget | null; closes: number }) => {
      if (inside.current.has(pressed.event) || closes.current !== pressed.closes) return;
      const { trigger, anchor, shouldCloseOnInteractOutside } = latest.current;
      const target = pressed.target;
      if (!isElement(target) || popover.contains(target) || trigger?.current?.contains(target)) return;
      if (shouldCloseOnInteractOutside && !shouldCloseOnInteractOutside(target)) return;
      if (anchor?.current?.contains(target)) {
        clearTimeout(pending);
        pending = setTimeout(() => {
          if (latest.current.state.isOpen && closes.current === pressed.closes) latestWatched.current.close();
        }, 0);
      } else {
        latestWatched.current.close();
      }
    };
    doc.addEventListener('pointerdown', down, true);
    return () => {
      doc.removeEventListener('pointerdown', down, true);
      clearTimeout(pending);
      for (const stop of presses.values()) stop();
      presses.clear();
    };
  }, [modal, isOpen, popover, latest, latestWatched]);

  return { watched, keysProps };
}

/** Closes the callout on an Escape pressed on its trigger while `on`: a non-modal callout leaves focus there, outside its
 *  own tree. */
const noTrigger: RefObject<Element | null> = { current: null };

function useTriggerEscape(
  trigger: RefObject<Element | null> | undefined,
  on: boolean,
  latest: { readonly current: CalloutDismissalOptions },
  latestWatched: { readonly current: OverlayTriggerState },
): void {
  useListenOn(trigger ?? noTrigger, on ? (el) => {
    const ownsEscape = (target: EventTarget | null): boolean => {
      if (target === el || !isElement(target)) return false;
      const expanded = target.closest('[aria-expanded="true"]');
      return isEditableTarget(target) || (expanded !== null && expanded !== el && el.contains(expanded));
    };
    const dismiss = (e: Event) => {
      const { isKeyboardDismissDisabled, onDismiss } = latest.current;
      if (!takesEscape(e as KeyboardEvent, isKeyboardDismissDisabled)) return;
      latestWatched.current.close();
      onDismiss?.();
    };
    const onTriggerKey = (e: Event) => {
      if (!ownsEscape(e.target)) dismiss(e);
    };
    const onDocumentKey = (e: Event) => {
      if (isElement(e.target) && el.contains(e.target) && ownsEscape(e.target)) dismiss(e);
    };
    const doc = el.ownerDocument;
    el.addEventListener('keydown', onTriggerKey);
    doc.addEventListener('keydown', onDocumentKey);
    return () => {
      el.removeEventListener('keydown', onTriggerKey);
      doc.removeEventListener('keydown', onDocumentKey);
    };
  } : null);
}

/** Whether the callout takes `e`, an Escape that would dismiss it; a taken one is stopped and its default prevented. */
function takesEscape(e: KeyboardEvent, disabled: boolean | undefined): boolean {
  if (e.key !== 'Escape' || disabled || e.repeat || e.isComposing || e.defaultPrevented) return false;
  e.stopPropagation();
  e.preventDefault();
  return true;
}

function isElement(target: EventTarget | null): target is Element {
  return target !== null && typeof (target as Element).closest === 'function';
}

/** Is `target` inside a kit overlay other than the callout's own popover `root`? */
function fromAnotherOverlay(target: EventTarget, root: HTMLElement | null): boolean {
  if (!isElement(target)) return false;
  const near = target.closest('[data-weasel-overlay]');
  return near !== null && near !== root;
}
