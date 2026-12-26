import type { Claim, Claims } from '@weasel-js/registry';
import { useLayoutEffect, useRef, useState } from 'react';
import { useOnRemoval } from './useOnRemoval';

/** Options for {@link useClaim}. */
export interface UseClaimOptions {
  /** A new value makes this owner the newest, for a slot that shows whoever wrote last. */
  raise?: boolean;
}

/**
 * Holds a claim on `claims` (registry's `createClaims`) while mounted, which a component a Suspense boundary or an
 * Activity hides still is: it keeps its claim and its place, and is shown again without taking the slot. A new `value` changes the claim where it
 * stands, so an owner that re-renders does not take the slot from a newer one; with `raise` it becomes the newest.
 * `claims` of `null` claims nothing.
 */
export function useClaim<T>(claims: Claims<T> | null, value: T, options?: UseClaimOptions): void {
  const raise = options?.raise ?? false;
  const held = useRef<{ claims: Claims<T>; claim: Claim<T>; value: T } | null>(null);
  const [release] = useState(() => () => {
    const mine = held.current;
    held.current = null;
    mine?.claim.release();
  });
  useOnRemoval(release);
  // Apart from the update below, so a new value never gives up this owner's place. The value is the render's that
  // brought these `claims`, which is the one to claim with. No cleanup: a hide would run it, and a reveal claim again.
  useLayoutEffect(() => {
    if (held.current && held.current.claims === claims) return;
    release();
    if (claims) held.current = { claims, claim: claims.claim(value), value };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [claims]);
  useLayoutEffect(() => {
    const mine = held.current;
    if (!mine || Object.is(mine.value, value)) return;
    mine.value = value;
    mine.claim.set(value);
    if (raise) mine.claim.raise();
  }, [value, raise]);
}
