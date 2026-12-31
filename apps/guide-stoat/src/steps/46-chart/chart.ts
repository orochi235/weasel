import { pageNodeOf, type AddNodeSpec, type FeaturePreset, type PlacedPage, type Scene } from '@weasel-js/core';
import type { Fill, Stroke } from '@weasel-js/paint';
import type { NodeId } from '@weasel-js/routing';
import {
  createPlotEditingContribution, plotRootOf, plotSpecs, plotThemeFrom,
  type PlotMarkData, type PlotRootData, type PlotSpec, type XyChartData,
} from '@weasel-js/plot';
import { THEMES } from '@weasel-js/theme';
import type { StoatLayer, StoatData } from './model';
import { PAPER } from './document';
import { STOAT_FONT } from '../26-text/fonts';

type StoatScene = Scene<StoatData, StoatLayer>;

// --8<-- [start:chart-root-data]
/** A chart's root: the spec and the theme the plot package keeps, and the panel and border the kit's group painter
 *  draws under the marks. It has no role of Stoat's: `plotRootOf` is what knows it. */
export type ChartRootData = PlotRootData & { role?: undefined; background?: Fill; border?: Stroke };
/** One mark of a chart: what the kit's painters draw it from, and the datum it stands for. */
export type ChartMarkData = PlotMarkData & { role?: undefined };
/** What any node of a chart holds. */
export type ChartData = ChartRootData | ChartMarkData;
// --8<-- [end:chart-root-data]

// --8<-- [start:chart-theme]
/** The colors and face a chart is drawn in: the weasel theme's light mode, since the paper is white in either mode,
 *  and Stoat's family, which is registered. The root keeps it, so it is the document's, as a box's fill is. */
export const CHART_THEME = plotThemeFrom(
  THEMES.weasel.selections['mode=light,density=comfortable'], { fontFamily: STOAT_FONT, fontSize: 11 },
);
// --8<-- [end:chart-theme]

// --8<-- [start:first-chart]
/** The chart "Add chart" puts on a page: one series of bars over five days, its value axis fixed from 0 to 10. */
export const FIRST_CHART: XyChartData = {
  kind: 'xychart',
  title: 'Boxes made',
  x: { kind: 'band', categories: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'] },
  y: { min: 0, max: 10 },
  series: [{ kind: 'bar', name: 'Boxes', values: [3, 5, 4, 7, 2] }],
};
// --8<-- [end:first-chart]

/** A new chart's size, in world units. */
export const CHART_SIZE = { width: 240, height: 160 };

/** Where a new chart sits on `page`: in its middle, in the page's frame. */
export function chartBoxFor(page: PlacedPage) {
  return { x: (page.width - CHART_SIZE.width) / 2, y: (page.height - CHART_SIZE.height) / 2, ...CHART_SIZE };
}

/** A node of the chart as Stoat's scene takes it: the same fields, typed with Stoat's data. */
function stoatSpecOf(spec: PlotSpec<StoatLayer>): AddNodeSpec<StoatData, StoatLayer> {
  const { id, kind, layer, parent, pose, data } = spec;
  return { id, kind, layer, parent, pose, data };
}

/** Whether a chart can go on `page`, or why not: the one answer the command and `addChart` both read. A page ignores
 *  a lock or a hidden flag on the layer it sits on, so the boxes layer, which the chart goes on, is asked about apart.
 *  A chart on a hidden page, or in a hidden layer, would be added out of sight, so those refuse as a lock does. */
export function canAddChart(scene: StoatScene, page: PlacedPage): true | string {
  const node = pageNodeOf(scene, page.id);
  if (node === null) return 'The page is gone';
  if (scene.isLocked(node)) return 'The page is locked';
  const boxes = scene.layers.find((layer) => layer.id === 'boxes');
  if (boxes?.locked) return 'The boxes layer is locked';
  if (boxes?.visible === false) return 'The boxes layer is hidden';
  return !scene.isHidden(node) || 'The page is hidden';
}

// --8<-- [start:add-chart]
/**
 * Adds a chart to the middle of `page`, as one undo entry, and answers its root's id, or `null`, adding nothing, where
 * `canAddChart` refuses the page: one gone, locked, or hidden, or a locked or hidden boxes layer. `plotSpecs` compiles
 * the spec into the nodes a chart is: a group holding the spec, then a mark for each part, under it in its frame. The
 * group goes under the page, in its frame, with a panel in the paper's color so the boxes it covers do not show
 * through.
 */
export function addChart(scene: StoatScene, page: PlacedPage): NodeId | null {
  // The page's node, whose id is not the page's when another node already held that one.
  const parent = pageNodeOf(scene, page.id);
  if (parent === null || canAddChart(scene, page) !== true) return null;
  const id = scene.mintId();
  const [root, ...marks] = plotSpecs<StoatLayer>(FIRST_CHART, {
    id, box: chartBoxFor(page), parent, layer: 'boxes', theme: CHART_THEME,
  });
  const rootData: ChartRootData = {
    plot: plotRootOf(root)!,
    background: { paint: { color: PAPER } },
    border: { paint: { color: CHART_THEME.grid }, width: 1 },
  };
  scene.batch('Add chart', () => {
    scene.add({ ...stoatSpecOf(root), data: rootData });
    for (const mark of marks) scene.add(stoatSpecOf(mark));
  });
  return id;
}
// --8<-- [end:add-chart]

// --8<-- [start:chart-preset]
/** Editing charts by dragging their marks, on every canvas the preset is on. The plot package's contribution reads
 *  the scene it edits, so it is made in `build`, from the canvas it runs on. */
export const chartPreset: FeaturePreset = {
  id: 'stoat.charts',
  label: 'Charts',
  build: (canvas) => ({ contributions: [createPlotEditingContribution({ scene: canvas.scene() })] }),
};
// --8<-- [end:chart-preset]
