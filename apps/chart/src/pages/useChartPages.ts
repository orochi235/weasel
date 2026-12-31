import type { View } from '@weasel-js/geom';
import { pageCommandsFor, pageMenuFor, usePages, type DocPages, type MenuRuns } from '@weasel-js/editor';
import type { ChartScene } from '../chartDocument';

/** Chart's page commands' ids, under `chart.page`. */
export const CHART_PAGE_COMMANDS = pageCommandsFor('chart.page');

declare module '@weasel-js/routing' {
  interface ActionParamSchema {
    /** The page's id; the shown page when absent. */
    'chart.page.delete': { page?: string };
    /** The page's id; the shown page when absent. */
    'chart.page.setup': { page?: string };
  }
}

/** Chart mode's Page menu. */
export const PAGE_MENU: MenuRuns = pageMenuFor(CHART_PAGE_COMMANDS, { setup: true });

/** How every fit of the view to a page is made: what it leaves around the page, in screen pixels, and no smallest
 *  zoom, since a custom page can be any size and a fit shows the whole of it. */
export const PAGE_FIT = { padding: 24, minScale: 0 } as const;

/** A chart's pages, which one the view is on, and what can be done to them. */
export type ChartPages = DocPages;

/** The chart's pages, read from its page nodes, with the view following them. */
export function useChartPages(
  scene: ChartScene,
  view: View,
  dims: { width: number; height: number },
  setView: (view: View) => void,
  fitPage: (id: string) => void,
  followPage: boolean,
): ChartPages {
  return usePages(scene, view, dims, setView, { ...PAGE_FIT, fitPage, followPage });
}
