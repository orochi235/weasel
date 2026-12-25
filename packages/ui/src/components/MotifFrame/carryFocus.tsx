import { type ReactNode, type RefObject, useLayoutEffect, useRef } from 'react';

/** Whether the twisty a frame drew last held keyboard focus as it went, so the one it draws next takes it. */
export type FocusCarry = RefObject<boolean>;

const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

/**
 * Wraps a frame's twisty so focus survives a move between the heading's ends. A motif draws the two ends in
 * different places, so moving the twisty mounts a new one: as the old one goes, while it is still in the document,
 * it records whether it held focus, and the new one takes focus on mounting. The wrapper draws no box.
 */
export function CarriedFocus({ carry, children }: { carry: FocusCarry; children: ReactNode }) {
  const own = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = own.current;
    if (carry.current && el) {
      carry.current = false;
      (el.matches(FOCUSABLE) ? el : el.querySelector<HTMLElement>(FOCUSABLE))?.focus();
    }
    return () => {
      if (el?.contains(document.activeElement)) carry.current = true;
    };
  }, [carry]);
  return (
    <span ref={own} style={{ display: 'contents' }}>
      {children}
    </span>
  );
}
