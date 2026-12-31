import { adjacentPage, fitViewToPage, pageInView, type PlacedPage } from '@weasel-js/core';
import type { View } from '@weasel-js/geom';

type Size = { width: number; height: number };

// --8<-- [start:page-views]
/** The page a view shows most of, or the first page when it shows none. `null` in a document with no pages. */
export function shownPage(pages: readonly PlacedPage[], view: View, canvas: Size): PlacedPage | null {
  return pageInView(pages, view, canvas) ?? adjacentPage(pages, null, 1);
}

/** The view that shows `page` whole in a canvas of this size, or `view` itself when there is no page to show. */
export function viewForPage(page: PlacedPage | null, canvas: Size, view: View): View {
  return (page && fitViewToPage(page, canvas, view)) ?? view;
}
// --8<-- [end:page-views]
