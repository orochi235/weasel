import { useLatest } from '@weasel-js/core';
import { useCommittedElement } from '@weasel-js/react';
import { type RefObject, useEffect } from 'react';

/** What {@link useTouchClaims} keeps from the browser. */
export interface TouchClaims {
  /** Whether the host's touch policy lets a finger scroll the page: a camera that takes no drag. */
  scrolls: boolean;
  /** Whether two fingers are the camera's pinch. */
  pinch: boolean;
  /** Whether a press at a client point lands on something the camera's contributions drag, as a ruler's guide. */
  claimAt?: (clientX: number, clientY: number) => boolean;
}

/**
 * Keep the touches a camera owns from the browser where its touch policy lets the page scroll: `touch-action` can
 * only allow or refuse a pan for the element as a whole, and a pan the browser starts cancels the pointers. A
 * two-finger gesture whose midpoint moves is the camera's pinch, and a press on a contribution's affordance its
 * drag.
 */
export function useTouchClaims(hostRef: RefObject<HTMLElement | null>, claims: TouchClaims): void {
  const { scrolls, pinch, claimAt } = claims;
  const live = useLatest({ pinch, claimAt });
  const el = useCommittedElement(hostRef);
  useEffect(() => {
    if (!el || !scrolls) return;
    const onTouch = (e: TouchEvent) => {
      if (!e.cancelable) return;
      if (live.current.pinch && e.touches.length >= 2) e.preventDefault();
      else if (e.type === 'touchstart' && e.touches.length === 1) {
        const at = e.changedTouches[0];
        if (at && live.current.claimAt?.(at.clientX, at.clientY)) e.preventDefault();
      }
    };
    el.addEventListener('touchstart', onTouch, { passive: false });
    el.addEventListener('touchmove', onTouch, { passive: false });
    return () => {
      el.removeEventListener('touchstart', onTouch);
      el.removeEventListener('touchmove', onTouch);
    };
  }, [el, scrolls, live]);
}
