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

/** Every element a camera listens for touches on, with how many cameras do: a touch belongs to the nearest. */
const cameraHosts = new WeakMap<Element, number>();

function nearestCameraHost(from: Element): Element | null {
  for (let at: Element | null = from; at; at = at.parentElement) if (cameraHosts.has(at)) return at;
  return null;
}

/** Whether `touch` is on `host`'s camera: on an element its touch policy covers, with no camera nested nearer. A
 *  finger on its overlay, elsewhere on the page or on another camera is not. */
function ownsTouch(host: Element, touch: Touch): boolean {
  const target = touch.target;
  if (!(target instanceof Element)) return false;
  const policed = target.closest('[data-lk-touch]');
  return policed !== null && host.contains(policed) && nearestCameraHost(target) === host;
}

/** How many of `touches` are `host`'s camera's. */
function ownedCount(host: Element, touches: TouchList): number {
  let n = 0;
  for (let i = 0; i < touches.length; i++) {
    const t = touches[i];
    if (t && ownsTouch(host, t)) n += 1;
  }
  return n;
}

/**
 * Keep the touches a camera owns from the browser where its touch policy lets the page scroll: `touch-action` can
 * only allow or refuse a pan for the element as a whole, and a pan the browser starts cancels the pointers. A
 * two-finger gesture whose midpoint moves is the camera's pinch, and a press on a contribution's affordance its
 * drag. Only the camera's own fingers count toward a pinch: those on what its touch policy covers, with no camera
 * nested nearer, so one on its overlay, on another camera or elsewhere on the page never makes two.
 */
export function useTouchClaims(hostRef: RefObject<HTMLElement | null>, claims: TouchClaims): void {
  const { scrolls, pinch, claimAt } = claims;
  const live = useLatest({ pinch, claimAt });
  const el = useCommittedElement(hostRef);
  useEffect(() => {
    if (!el) return;
    cameraHosts.set(el, (cameraHosts.get(el) ?? 0) + 1);
    return () => {
      const left = (cameraHosts.get(el) ?? 1) - 1;
      if (left > 0) cameraHosts.set(el, left);
      else cameraHosts.delete(el);
    };
  }, [el]);
  useEffect(() => {
    if (!el || !scrolls) return;
    const onTouch = (e: TouchEvent) => {
      if (!e.cancelable) return;
      if (live.current.pinch && ownedCount(el, e.touches) >= 2) e.preventDefault();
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
