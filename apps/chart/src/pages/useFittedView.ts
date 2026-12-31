import { HOME_VIEW, fitViewToBounds, placedPagesOf, usePlacedPages } from '@weasel-js/core';
import type { View } from '@weasel-js/geom';
import { pageAtPlace, type PageLocation } from '@weasel-js/editor';
import { useCallback, useMemo, useState } from 'react';
import { CHART_PAGE, type ChartScene } from '../chartDocument';
import { PAGE_FIT } from './useChartPages';

const FALLBACK_PAGE = { id: null, x: 0, y: 0, ...CHART_PAGE };

/** Where the chart's view is: where it was moved to, or fitted to a page. */
export interface ViewPlace {
  /** The view as it was moved, or `null` while it follows the workspace's size. */
  moved: View | null;
  /** The page last fitted, kept by id so a reorder doesn't fit another in its place. `null` with no pages. */
  page: PageLocation | null;
  move: (view: View) => void;
  fitTo: (id: string | null) => void;
}

interface StoredPlace { chart: number; moved: View | null; page: PageLocation | null }

/** The view's place in `scene`'s chart, for whatever outlives the workspace to hold. Each time `replaced` counts
 *  another chart it starts over, fitted to that chart's first page. */
export function useViewPlace(scene: ChartScene, replaced: number): ViewPlace {
  const placed = usePlacedPages(scene);
  const first = placed[0] ?? null;
  const [stored, setStored] = useState<StoredPlace>({ chart: replaced, moved: null, page: first });
  let now = stored.chart === replaced ? stored : { chart: replaced, moved: null, page: first };
  const target = now.page === null ? first : placed.find((page) => page.id === now.page?.id);
  if (target && target.index !== now.page?.index) now = { ...now, page: { id: target.id, index: target.index } };
  if (now !== stored) setStored(now);
  const move = useCallback((view: View) => setStored((s) => ({ ...s, moved: view })), []);
  const fitTo = useCallback((id: string | null) => {
    const pages = placedPagesOf(scene);
    const target = id === null ? pages[0] : pages.find((page) => page.id === id);
    const page = target ? { id: target.id, index: target.index } : null;
    setStored((s) => ({ ...s, moved: null, page }));
  }, [scene]);
  const { moved, page } = now;
  return useMemo(() => ({ moved, page, move, fitTo }), [moved, page, move, fitTo]);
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
  const { moved, page: location, move, fitTo } = place;
  const placed = placedPagesOf(scene);
  const page = pageAtPlace(placed, location) ?? placed[0] ?? FALLBACK_PAGE;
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
