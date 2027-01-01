import { useLatest } from '@weasel-js/react';
import { contentBoxOf, drawnRectOf } from '@weasel-js/routing';
import { type RefObject, useCallback, useEffect, useRef } from 'react';
import type { Box } from '../../surface/rect';
import { useSurfaceOptional } from '../../surface/useSurfaceTile';
import type { LoupeLens } from './types';

/** The lens's box in client px, at whatever scale `host`, whose own px it is in, is shown. */
function clientBoxOf(host: HTMLElement, lens: LoupeLens): Box {
  const at = contentBoxOf(host);
  // As drawn: a reflected host draws the lens's own left edge on its right.
  return drawnRectOf({
    left: at.left + (lens.center.x - lens.width / 2) * at.scale.x,
    top: at.top + (lens.center.y - lens.height / 2) * at.scale.y,
    width: lens.width,
    height: lens.height,
    scale: at.scale,
  });
}

/** A lens box as drawn: in the px of the host it was drawn over, and in client px when it was. */
interface Drawn {
  lens: LoupeLens;
  host: HTMLElement;
  at: Box;
}

const sameBox = (a: Box, b: Box): boolean =>
  a.left === b.left && a.top === b.top && a.width === b.width && a.height === b.height;

/** Redraws the tiles under each drawn lens box; false, redrawing nothing, with no damage to report to. A host that has
 *  moved since may have carried the tiles along, as in one scroller, or slid over them, so both the client box the lens
 *  was drawn in and the one its host gives it now redraw. */
function invalidate(
  damage: { readonly current: { invalidateBox: (box: Box) => void } | null },
  drawn: readonly (Drawn | null)[],
): boolean {
  const to = damage.current;
  if (!to) return false;
  for (const d of drawn) {
    if (!d) continue;
    to.invalidateBox(d.at);
    const now = d.host.isConnected ? clientBoxOf(d.host, d.lens) : d.at;
    if (!sameBox(now, d.at)) to.invalidateBox(now);
  }
  return true;
}

/** `lens` as drawn over `host` now, or null with either missing. */
const drawnOf = (lens: LoupeLens | null, host: HTMLElement | null): Drawn | null =>
  lens && host ? { lens, host, at: clientBoxOf(host, lens) } : null;

/** Redraws the box `was` holds and `lens`'s over the host `host` holds now, and keeps `lens`'s in `was`, while there
 *  is damage to report to. */
function moveDrawn(
  damage: Parameters<typeof invalidate>[0],
  was: { current: Drawn | null },
  host: RefObject<RefObject<HTMLElement | null>>,
  lens: LoupeLens | null,
): void {
  const now = drawnOf(lens, host.current.current);
  if (invalidate(damage, [was.current, now])) was.current = now;
}

/**
 * The `onLens` a loupe reports through: the host's own, and for a hollow lens on a tiled surface, the damage each move
 * does — the host draws a hollow lens into the tiles under it, so the tiles it left and landed on both redraw.
 */
export function useLensDamage(
  hollow: boolean | undefined,
  onLens: ((lens: LoupeLens | null) => void) | undefined,
  host: RefObject<RefObject<HTMLElement | null>>,
) {
  const tiles = useSurfaceOptional();
  // With the host it was drawn over, which may have moved since, been replaced by another, or been detached from its ref
  // by an unmount.
  const was = useRef<Drawn | null>(null);
  // Every report is heard even while solid, so a lens turned hollow where it stands knows where it is.
  const last = useRef<LoupeLens | null>(null);
  const damage = hollow ? tiles : null;
  const damageLatest = useLatest(damage);
  // A new `onLens` is a new report, so the loupe tells the one it replaced null and the new one the lens that shows.
  const report = useCallback(
    (lens: LoupeLens | null) => {
      onLens?.(lens);
      last.current = lens;
      moveDrawn(damageLatest, was, host, lens);
    },
    [onLens, damageLatest, host],
  );
  // Turning hollow on or off, or gaining or losing the surface, leaves the tiles under the lens showing the other
  // drawing unless they redraw now.
  useEffect(() => {
    if (!damage) return;
    const redraw = () => invalidate({ current: damage }, [was.current]);
    was.current = drawnOf(last.current, host.current.current);
    redraw();
    return () => {
      redraw();
      was.current = null;
    };
  }, [damage, host]);
  const moved = useCallback(() => {
    const previous = was.current;
    if (!previous) return;
    const now = drawnOf(last.current, host.current.current);
    if (!now || (previous.host === now.host && sameBox(previous.at, now.at))) return;
    if (invalidate(damageLatest, [previous, now])) was.current = now;
  }, [damageLatest, host]);
  return { report, moved, tracking: damage !== null && damage !== undefined };
}
