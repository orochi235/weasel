import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { HOME_VIEW, fitViewToPage, type PlacedPage, type SceneCanvasApi, type View } from '@weasel-js/core';
import { useElementSize } from '@weasel-js/routing/react';

/** The overview's size in CSS pixels where its panel has room: a second canvas on the same scene, showing the page. */
export const OVERVIEW = { width: 240, height: 130 };

/** What the overview canvas takes. */
export interface OverviewFit {
  /** The element around the overview: the room it is measured in. */
  box: RefObject<HTMLDivElement | null>;
  /** The canvas's size: as wide as {@link OVERVIEW} where its panel has room, and as wide as the panel where not. */
  size: { width: number; height: number };
  /** The view showing the whole page at that size. */
  fit: View;
  /** For the canvas's `ref`. */
  ref: (api: SceneCanvasApi | null) => void;
}

/** Sizes the overview to the room its panel leaves, at most {@link OVERVIEW}'s width, and fits the page to it again
 *  whenever that width changes, so a narrow stacked frame shows the whole page with nothing overflowing sideways. */
export function useOverviewFit(page: PlacedPage): OverviewFit {
  const box = useRef<HTMLDivElement>(null);
  const room = useElementSize(box).width;
  // Not measured yet, at 0, it takes the full width.
  const width = room > 0 ? Math.min(OVERVIEW.width, Math.floor(room)) : OVERVIEW.width;
  const size = useMemo(() => ({ width, height: OVERVIEW.height }), [width]);
  const fit = useMemo(() => fitViewToPage(page, size, HOME_VIEW) ?? HOME_VIEW, [page, size]);
  const [api, setApi] = useState<SceneCanvasApi | null>(null);
  useEffect(() => api?.setView(fit), [api, fit]);
  return { box, size, fit, ref: setApi };
}
