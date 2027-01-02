import { useLayoutEffect, useRef } from 'react';
import { heldPointers, isInControlWithin, pressedElementOf, reportsButtons } from '@weasel-js/gestures';
import { landedNestedIn, pressedNestedIn } from '@weasel-js/routing/internal';
import { useLatest } from '@weasel-js/react';

/** What a surface does with the input its element receives. */
export interface SurfaceInputHandlers {
  /** Focus the element on a press, so keys reach it without a click first. */
  focusOnPress: boolean;
  onFocus?: (event: FocusEvent) => void;
  onBlur?: (event: FocusEvent) => void;
  /** The pointer moved over the element with no button held. */
  onHover(element: HTMLElement, event: PointerEvent): void;
  /** The pointer left the element. */
  onLeave(): void;
}

/**
 * Listen on whichever element `elementRef` holds, moving the listeners when
 * it holds another. Handlers are read at event time, so a new set never
 * re-attaches.
 *
 * Hover stands down while a pointer is held on the element, which
 * `heldPointers` answers for this and the gesture dispatcher alike. Everything
 * else about a press is the dispatcher's, which listens on this same element.
 *
 * Suppresses the browser's context menu: right-click is a gesture surface
 * tools may consume.
 */
export function useSurfaceInput(
  elementRef: { readonly current: HTMLElement | null },
  handlers: SurfaceInputHandlers,
): void {
  const live = useLatest(handlers);
  const attached = useRef<{ element: HTMLElement; detach: () => void } | null>(null);

  useLayoutEffect(() => {
    const element = elementRef.current;
    if (attached.current?.element === element) return;
    const previous = attached.current;
    previous?.detach();
    attached.current = element ? { element, detach: listen(element, live) } : null;
    if (previous) live.current.onLeave();
  });
  useLayoutEffect(() => () => {
    attached.current?.detach();
    attached.current = null;
  }, []);
}

function listen(element: HTMLElement, live: { readonly current: SurfaceInputHandlers }): () => void {
  const held = heldPointers(element);
  let hovering = false;
  const listeners: Record<string, (event: Event) => void> = {
    pointerdown: (event) => {
      if (!live.current.focusOnPress) return;
      const target = pressedElementOf(event);
      if (isInControlWithin(target, element) || pressedNestedIn(element, target)) return;
      element.focus({ focusVisible: false });
    },
    pointermove: (event) => {
      const move = event as PointerEvent;
      if (held.count() > 0 || reportsButtons(move) || landedNestedIn(element, move)) {
        if (hovering) {
          hovering = false;
          live.current.onLeave();
        }
        return;
      }
      hovering = true;
      live.current.onHover(element, move);
    },
    pointerleave: () => {
      hovering = false;
      live.current.onLeave();
    },
    contextmenu: (event) => event.preventDefault(),
    focus: (event) => live.current.onFocus?.(event as FocusEvent),
    blur: (event) => live.current.onBlur?.(event as FocusEvent),
  };
  for (const [type, fn] of Object.entries(listeners)) element.addEventListener(type, fn);
  return () => {
    for (const [type, fn] of Object.entries(listeners)) element.removeEventListener(type, fn);
    held.release();
  };
}
