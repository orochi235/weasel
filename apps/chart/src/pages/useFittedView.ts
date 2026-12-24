import { HOME_VIEW, fitViewToBounds, placedPagesOf, usePlacedPages, type View } from '@weasel-js/core';
import { useCallback, useMemo, useState } from 'react';
import { CHART_PAGE, type ChartScene } from '../chartDocument';
import { PAGE_FIT } from './useChartPages';

const FALLBACK_PAGE = { id: null, x: 0, y: 0, ...CHART_PAGE };

/** Where the chart's view is: where it was moved to, or fitted to a page. */
export interface ViewPlace {
  /** The view as it was moved, or `null` while it follows the workspace's size. */
  moved: View | null;
  /** The page last fitted, kept by id so a reorder doesn't fit another in its place. `null` with no pages. */
  pageId: string | null;
  move: (view: View) => void;
  fitTo: (id: string | null) => void;
}

interface StoredPlace { chart: number; moved: View | null; pageId: string | null }

/** The view's place in `scene`'s chart, for whatever outlives the workspace to hold. Each time `replaced` counts
 *  another chart it starts over, fitted to that chart's first page. */
export function useViewPlace(scene: ChartScene, replaced: number): ViewPlace {
  const first = usePlacedPages(scene)[0]?.id ?? null;
  const [stored, setStored] = useState<StoredPlace>({ chart: replaced, moved: null, pageId: first });
  let now = stored.chart === replaced ? stored : { chart: replaced, moved: null, pageId: first };
  if (now.pageId === null && first !== null) now = { ...now, pageId: first };
  if (now !== stored) setStored(now);
  const move = useCallback((view: View) => setStored((s) => ({ ...s, moved: view })), []);
  const fitTo = useCallback((id: string | null) => setStored((s) => ({ ...s, moved: null, pageId: id })), []);
  const { moved, pageId } = now;
  return useMemo(() => ({ moved, pageId, move, fitTo }), [moved, pageId, move, fitTo]);
}

export interface FittedView {
  view: View;
  /** Moves the view, which stops it following the workspace's size. */
  setView: (view: View) => void;
  /** Fits page `id`, or the first page, and follows the workspace's size again. */
  fitTo: (id: string | null) => void;
}

/**
 * The chart's view: a page fitted to the workspace, worked out from the workspace's size in the render that size
 * arrives in, until the view is moved. The toolbar's palette fills in after the first fit and shrinks the
 * workspace, and a fit set from an effect would reach the canvas a render after its new size.
 */
export function useFittedView(scene: ChartScene, dims: { width: number; height: number }, place: ViewPlace): FittedView {
  const { moved, pageId, move, fitTo } = place;
  const placed = placedPagesOf(scene);
  const page = placed.find((p) => p.id === pageId) ?? placed[0] ?? FALLBACK_PAGE;
  const { x, y, width, height } = page;
  const { width: w, height: h } = dims;
  const fit = useMemo(
    () => (w > 0 && h > 0
      ? fitViewToBounds({ x, y, width, height }, { width: w, height: h }, HOME_VIEW, PAGE_FIT) ?? HOME_VIEW
      : HOME_VIEW),
    [x, y, width, height, w, h],
  );
  return { view: moved ?? fit, setView: move, fitTo };
}
