import {
  fitViewToBounds,
  type FitViewToBoundsOptions,
  type ViewportDims,
} from '../viewport/fitViewToBounds';
import type { View } from '../viewport/view';
import { viewportWorldRect } from '../viewport/viewportWorldRect';
import { pageOfBounds, type PlacedPage } from './pages';

/** The view that shows one placed page whole: `fitViewToBounds` on its rect, `null` for a page with no extent. */
export function fitViewToPage(
  page: PlacedPage,
  viewportDims: ViewportDims,
  currentView: View,
  options?: FitViewToBoundsOptions,
): View | null {
  const { x, y, width, height } = page;
  return fitViewToBounds({ x, y, width, height }, viewportDims, currentView, options);
}

/** The page the view shows most of: the one overlapping the visible world rect most, or `null` when none shows. */
export function pageInView(
  pages: readonly PlacedPage[],
  view: View,
  viewportDims: ViewportDims,
): PlacedPage | null {
  const bounds = viewportWorldRect(view, viewportDims);
  return bounds.width > 0 && bounds.height > 0 ? pageOfBounds(pages, bounds) : null;
}
