import { useLatest } from '@weasel-js/react';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import type { LoupePoint } from '../lens/lensTypes';
import type { LensSource, LensSourceHandle, LensSourceRequest } from '../sources/lensSource';
import type { CarriedTheme } from './liteSeat';

/** What a lite lens asks its source for: its id, where it aims in client px, how far in, its box, how
 *  much the page scales that, and the screen's density. */
export interface LiteRequest {
  lensId: string;
  reticle: LoupePoint;
  factor: number;
  width: number;
  height: number;
  slotScale: LoupePoint;
  dpr: number;
}

/** The request a lite lens sends, the same object until one of its values changes. */
function useRequest(shown: LiteRequest | null) {
  const lensId = shown?.lensId;
  const { factor = 1, width = 0, height = 0, dpr = 1 } = shown ?? {};
  const x = shown?.reticle.x ?? 0,
    y = shown?.reticle.y ?? 0;
  const kx = shown?.slotScale.x ?? 1,
    ky = shown?.slotScale.y ?? 1;
  return useMemo<LensSourceRequest<unknown> | null>(
    () =>
      lensId === undefined
        ? null
        : {
            lensId,
            reticle: { x, y },
            factor,
            size: { width, height },
            slotScale: { x: kx, y: ky },
            conditions: null,
            dpr,
          },
    [lensId, x, y, factor, width, height, kx, ky, dpr],
  );
}

/**
 * Attaches `source` to `slot` while both are there, and sends it each new request. A new source, or a slot gone,
 * detaches the old one first.
 */
export function useLiteSlot(
  slot: HTMLElement | null,
  source: LensSource<unknown> | null,
  shown: LiteRequest | null,
): void {
  const request = useRequest(shown);
  const placed = request !== null;
  const requestRef = useLatest(request);
  const handle = useRef<{ to: LensSourceHandle<unknown>; sent: LensSourceRequest<unknown> } | null>(
    null,
  );
  useEffect(() => {
    if (!slot || !source || !placed) return;
    const sent = requestRef.current;
    if (!sent) return;
    const to = source.attach(slot, sent);
    handle.current = { to, sent };
    return () => {
      handle.current = null;
      to.detach();
    };
  }, [slot, source, placed, requestRef]);
  useEffect(() => {
    const h = handle.current;
    if (!h || !request || h.sent === request) return;
    h.sent = request;
    h.to.update(request);
  }, [request]);
}

/** Stamps `carried` on the lens's own element, and takes off what it carried before. */
export function useCarriedTheme(slot: HTMLElement | null, carried: CarriedTheme | undefined): void {
  // The map is a new one at each placement; what it says seldom changes.
  const key = JSON.stringify([...(carried ?? [])]);
  useLayoutEffect(() => {
    if (!slot) return;
    const stamped = JSON.parse(key) as [string, string][];
    for (const [name, value] of stamped) slot.setAttribute(name, value);
    return () => {
      for (const [name] of stamped) slot.removeAttribute(name);
    };
  }, [slot, key]);
}
