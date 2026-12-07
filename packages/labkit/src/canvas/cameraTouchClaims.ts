import { useLatest } from '@weasel-js/core';
import { type RefObject, useEffect } from 'react';

/** What {@link useTouchClaims} keeps from the browser. */
export interface TouchClaims {
  /** Whether the host's touch policy lets a finger scroll the page: a camera that takes no drag. */
  scrolls: boolean;
  /** Whether two fingers are the camera's pinch. */
  pinch: boolean;
}

/**
 * Keep the touches a camera owns from the browser where its touch policy lets the page scroll: `touch-action` can
 * only allow or refuse a pan for the element as a whole, and a two-finger gesture whose midpoint moves may start a
 * pan, which cancels the camera's pinch.
 */
export function useTouchClaims(hostRef: RefObject<HTMLElement | null>, claims: TouchClaims): void {
  const { scrolls, pinch } = claims;
  const live = useLatest({ pinch });
  useEffect(() => {
    const el = hostRef.current;
    if (!el || !scrolls) return;
    const onTouch = (e: TouchEvent) => {
      if (!e.cancelable) return;
      if (live.current.pinch && e.touches.length >= 2) e.preventDefault();
    };
    el.addEventListener('touchstart', onTouch, { passive: false });
    el.addEventListener('touchmove', onTouch, { passive: false });
    return () => {
      el.removeEventListener('touchstart', onTouch);
      el.removeEventListener('touchmove', onTouch);
    };
  }, [hostRef, scrolls, live]);
}
